// API entry (Core lane). Serves the Api in shared/contract.ts under /api.
import { handleCaseSearch } from './casesearch.ts'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono, type Context } from 'hono'
import { compress } from 'hono/compress'
import { streamSSE } from 'hono/streaming'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CREDITS_PER_VERIFICATION, type AgentEvent, type Verification, CREDIT_PURCHASE } from '../shared/contract.ts'
import * as creem from './clients/creem.ts'
import { detectHistorySource } from './clients/keenable.ts'
import {
  ensureCreditPackProduct,
  ensurePrecheckProduct,
  ensureSweepProduct,
  grantForCheckout,
  InsufficientCreditsError,
  isLocalCustomer,
  LedgerUnreadableError,
  markWebhookEvent,
  NotCreditPackError,
  refundVerification,
  reserveVerification,
  resolveCustomer,
  runIdUsed,
  runtimeState,
  resetLocalCredits,
  LOCAL_CUSTOMER_ID,
  type ChargeResult,
  requestCustomerAllowed,
} from './credits.ts'
import { CreemConfigError, creemWebhookSecret, loadEnv } from './env.ts'
import { checkNow, createForVerification, getMonitor, handleKeenableWebhook, MonitorError, replay, tunnelBlocked, tunnelView, unwatch, viaTunnel } from './monitors.ts'
import { customerForVerification, handleGetCredits, recordCreemEvent, RECORDED_CREEM_EVENTS } from './billing.ts'
import { buyerCookie, buyerFromCookie, checkoutBoundToBrowser, checkoutCookie, newCheckoutNonce } from './session.ts'
import { bodyLimits, clientIp, ID_MAX, safeError, securityHeaders, takeRouteLimit, tooMany, upstreamMessage, validDomainParam, WEBSITE_MAX, trustedIp } from './security.ts'
import { loadVerification, saveVerification } from './persist.ts'
import { loadDecision, loadDecisionHistory, recordDecision } from './decisions.ts'
import { auditOf, evidenceHash } from './audit.ts'
import { PublicRateLimiter, publicCustomerAllowed, publicCustomerFor, publicSiteOn } from './public.ts'
import { visitorSession } from './visitor.ts'
import { loadVerdaPrices, verdaPrice } from './clients/usage.ts'
import { verdaModel } from './clients/verda.ts'
import { InvalidDomainError, makeId, normalizeDomain, verify } from './pipeline.ts'
import { scrubVerification } from './sanitize.ts'
import { getForest } from './forest.ts'
import { getSweepSample, getSweepSampleCsv } from './sweepsample.ts'
import { handleReview, handleWatchEvents, handleWatchlist } from './watchlist.ts'
import { handleCreateBatch, handleGetBatch } from './batch.ts'
import { accountRoutes } from './accounts.ts'
import { accessView, ownershipGuard } from './ownership.ts'
import { ensurePackProduct, packById } from './packs.ts'

loadEnv()
const app = new Hono()
// Compress JSON/HTML before it leaves the laptop: the tunnel's upload is the slow link at the venue. Hono's compressor
// skips text/event-stream, so live progress still streams; webhooks keep their raw request bodies (this is responses only).
app.use('*', compress())
const port = Number(process.env.PORT ?? 8787)

// The Cloudflare tunnel serves the public site (tervas.app) and the webhooks (hooks.tervas.app). Requests through it pass
// the host-aware guard (server/monitors.ts tunnelBlocked), may name only local-demo or a CREEM customer, and POST
// /api/verify is rate limited per IP. Localhost requests (no Cloudflare headers) behave as before.
const publicVerifyLimiter = new PublicRateLimiter()
// Monitors cost Keenable monitor slots (100 per org): stricter than checks.
const publicMonitorLimiter = new PublicRateLimiter(2, 10 * 60_000, 10, 60 * 60_000)
const isTunnel = (c: Context) => viaTunnel((n) => c.req.header(n))
/** The CREEM customer this browser proved it is (signed cookie from /api/credits/confirm), through the tunnel only. */
const cookieBuyer = (c: Context) => buyerFromCookie(c.req.header('cookie'))

/**
 * The customer a request acts for; null = refuse (403). Through the tunnel never another customer (S1, S2): absent ->
 * this browser's proven buyer, else local-public. Locally as before: explicit, else the last CREEM buyer, else local-demo.
 * Throws LedgerUnreadableError when the local ledger cannot be read.
 */
function requestCustomer(c: Context, explicit: unknown): string | null {
  if (typeof explicit === 'string' && explicit.length > ID_MAX) return null
  if (isTunnel(c)) return publicCustomerFor(explicit, cookieBuyer(c))
  if (explicit !== undefined && explicit !== null && explicit !== '' && typeof explicit !== 'string') return null
  // Locally a signed-in account (cookie) acts for itself too; requests without one behave as before.
  const id = (explicit as string | undefined) || cookieBuyer(c) || undefined
  if (!requestCustomerAllowed(id)) return null
  return resolveCustomer(id)
}
// Security pass (server/security.ts): headers on every response, generic 500s, body size / content type on every POST.
app.use('*', securityHeaders)
app.onError(safeError)
app.use('*', bodyLimits)
app.use('*', visitorSession) // per-browser free checks and decisions through the tunnel (server/visitor.ts)
app.use('*', async (c, next) => {
  const header = (n: string) => c.req.header(n)
  if (!viaTunnel(header)) return next()
  if (tunnelBlocked(c.req.method, c.req.path, header)) return c.json({ error: 'not available through the tunnel' }, 403)
  // Per-IP and per-route limits for every public request (webhooks included); local requests are never limited.
  const lim = takeRouteLimit(c.req.method, c.req.path, clientIp(c))
  if (!lim.ok) return tooMany(c, lim.retryAfterS)
  // The owner decides when the site is public (PUBLIC_SITE=on in .env). Until then only signed webhooks get through.
  if (!c.req.path.startsWith('/api/webhooks/') && !publicSiteOn()) {
    return c.req.path.startsWith('/api/')
      ? c.json({ error: 'not public yet' }, 503)
      : c.html('<!doctype html><meta charset="utf-8"><title>Tervas</title><body style="background:#0b0d10;color:#ece8e1;font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0"><p>Tervas is not public yet.</p>', 503)
  }
  // A customer id through the tunnel: local-public, or a cust_ id only with this browser's signed buyer cookie (S2).
  if (!publicCustomerAllowed(c.req.query('customerId'), cookieBuyer(c))) return c.json({ error: 'unknown customer' }, 403)
  if (c.req.method === 'POST' && c.req.path.startsWith('/api/') && !c.req.path.startsWith('/api/webhooks/')) {
    const body = (await c.req.raw.clone().json().catch(() => ({}))) as Record<string, unknown> | null
    if (!publicCustomerAllowed(body?.customerId, cookieBuyer(c))) return c.json({ error: 'unknown customer' }, 403)
    if (c.req.path.startsWith('/api/monitors')) {
      const r = trustedIp(clientIp(c)) ? { ok: true as const } : publicMonitorLimiter.take(clientIp(c))
      if (!r.ok) return tooMany(c, r.retryAfterS)
    }
    if (c.req.path === '/api/verify') {
      const r = trustedIp(clientIp(c)) ? { ok: true as const } : publicVerifyLimiter.take(clientIp(c))
      if (!r.ok) return tooMany(c, r.retryAfterS)
    }
  }
  await next()
})
// Accounts rung 2 (server/ownership.ts): through the tunnel, my checks only; example cases read-only; sign-in to run.
app.use('/api/*', ownershipGuard)
const casesDir = join(process.cwd(), 'data', 'cases')
const SUCCESS_URL = process.env.CREDITS_SUCCESS_URL ?? 'http://localhost:5173/credits/return'
/** Through the tunnel, CREEM sends the buyer back to the public host they came from. */
function successUrl(host: string | undefined, tunnel: boolean): string {
  const h = (host ?? '').toLowerCase()
  if (tunnel && /^(www\.)?tervas\.app$/.test(h)) return `https://${h}/credits/return`
  return SUCCESS_URL
}

function loadCases(): Verification[] {
  if (!existsSync(casesDir)) return []
  return readdirSync(casesDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => scrubVerification(JSON.parse(readFileSync(join(casesDir, f), 'utf8')) as Verification))
}

// ---------- live runs (in memory) ----------

interface Run {
  verification?: Verification
  events: AgentEvent[]
  listeners: Set<(e: AgentEvent | null) => void> // null = finished
  finished: boolean
  finishedAt?: number
}
const runs = new Map<string, Run>()

// Finished runs stay readable for 30 minutes (the screen that started them reads the result), then go; running ones stay.
const RUN_TTL_MS = 30 * 60_000
setInterval(() => {
  const cutoff = Date.now() - RUN_TTL_MS
  for (const [id, r] of runs) if (r.finished && (r.finishedAt ?? 0) < cutoff) runs.delete(id)
}, 60_000).unref()

/** Take a fresh run id synchronously (so parallel POSTs never share one, and never one already charged). */
function claimRun(domain: string): { id: string; run: Run } {
  const base = makeId(domain)
  let id = base
  for (let n = 2; runs.has(id) || runIdUsed(id); n++) id = `${base}_${n}`
  const run: Run = { events: [], listeners: new Set(), finished: false }
  runs.set(id, run)
  return { id, run }
}

function startRun(id: string, run: Run, domain: string, customerId: string, charge: ChargeResult): void {
  ;(async () => {
    const gen = verify(domain, { id, customerId, charge, onStart: (v) => (run.verification = v) })
    for (;;) {
      const r = await gen.next()
      if (r.done) {
        run.verification = r.value
        break
      }
      run.events.push(r.value)
      for (const l of run.listeners) l(r.value)
    }
  })()
    .catch((e) => {
      console.error(`run ${id} crashed`, e)
      if (run.verification) {
        run.verification.status = 'error'
        run.verification.error = (e as Error).message
        run.verification.creditsCharged = 0
      }
      // idempotent: a no-op when the pipeline already refunded
      return refundVerification(id, charge.customerId).catch((re) => console.error(`run ${id}: refund failed`, re))
    })
    .finally(() => {
      // Persist finished runs (data/runtime/verifications/, gitignored) so /cases/<id> opens after the TTL or a restart.
      if (run.verification && (run.verification.status === 'done' || run.verification.status === 'error')) {
        try {
          saveVerification(scrubVerification(run.verification))
        } catch (e) {
          console.error(`run ${id}: could not persist`, (e as Error).message)
        }
      }
      run.finished = true
      run.finishedAt = Date.now()
      for (const l of run.listeners) l(null)
      run.listeners.clear()
    })
}

// ---------- routes ----------

app.get('/api/health', async (c) => c.json({ ok: true as const, historySource: await detectHistorySource() }))
// Accounts (server/accounts.ts): /api/me, /api/auth/google, /api/auth/logout, /api/auth/config.
app.route('/api', accountRoutes)
app.get('/api/cases', (c) => c.json(loadCases()))
// Before /api/cases/:id: the search box on plain /wow (server/casesearch.ts).
app.get('/api/cases/search', handleCaseSearch)
// Route params longer than any id or domain answer 400 before any lookup (A03).
app.use('/api/cases/:id', async (c, next) => (c.req.param('id').length > ID_MAX ? c.json({ error: 'not a valid id' }, 400) : next()))
app.use('/api/verify/:id/*', async (c, next) => (c.req.param('id').length > ID_MAX ? c.json({ error: 'not a valid id' }, 400) : next()))
app.use('/api/verify/:id', async (c, next) => (c.req.param('id').length > ID_MAX ? c.json({ error: 'not a valid id' }, 400) : next()))
app.use('/api/monitors/:domain/*', async (c, next) => (validDomainParam(c.req.param('domain')) ? next() : c.json({ error: 'not a valid domain' }, 400)))
app.use('/api/monitors/:domain', async (c, next) => (validDomainParam(c.req.param('domain')) ? next() : c.json({ error: 'not a valid domain' }, 400)))
app.get('/api/cases/:id', (c) => {
  const id = c.req.param('id')
  const v = loadCases().find((x) => x.id === id) ?? loadVerification(id)
  return v ? c.json(v) : c.json({ error: 'not found' }, 404)
})

app.post('/api/verify', async (c) => {
  const body = await c.req.json<{ url?: string; customerId?: string }>().catch(() => ({}) as { url?: string; customerId?: string })
  if (!body.url) return c.json({ error: 'url is required' }, 400)
  if (typeof body.url !== 'string') return c.json({ error: 'url must be text' }, 400)
  if (body.url.length > WEBSITE_MAX) return c.json({ error: 'not a valid website', reason: `at most ${WEBSITE_MAX} characters` }, 400)
  let domain: string
  try {
    domain = normalizeDomain(body.url)
  } catch (e) {
    // Before any charge: hosts a run id cannot hold (IP literals, underscores) are refused with a short reason (R5).
    return c.json({ error: 'not a valid website', ...(e instanceof InvalidDomainError ? { reason: e.message } : {}) }, 400)
  }
  let customer: string | null
  let claimed: { id: string; run: Run }
  try {
    customer = requestCustomer(c, body.customerId)
    if (!customer) return c.json({ error: 'unknown customer' }, 403)
    // Debit before answering (brief section 7: balance 10 -> 9 at the start). Reservations per customer are serialized,
    // so parallel POSTs with 1 credit left start one run and get 402 for the rest. Every customer is blocked at 0,
    // local-demo included; only local-eval (the evaluation runner) is never blocked in dev (server/credits.ts).
    claimed = claimRun(domain)
  } catch (e) {
    if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503) // fail closed (R3)
    throw e
  }
  const { id, run } = claimed
  let charge: ChargeResult
  try {
    charge = await reserveVerification(id, CREDITS_PER_VERIFICATION, customer)
  } catch (e) {
    runs.delete(id)
    if (e instanceof InsufficientCreditsError) return c.json({ error: 'insufficient_credits', customerId: customer, balance: e.balance }, 402)
    return c.json({ error: 'credits_unavailable', customerId: customer }, 503) // fail closed
  }
  startRun(id, run, domain, customer, charge)
  return c.json({ id })
})

app.get('/api/verify/:id', (c) => {
  const id = c.req.param('id')
  const run = runs.get(id)
  if (run?.verification) return c.json(run.verification)
  const v = loadCases().find((x) => x.id === id) ?? loadVerification(id)
  return v ? c.json(v) : c.json({ error: 'not found' }, 404)
})

// The analyst's decision (finding #16), stored in data/runtime/decisions/. Through the tunnel the frozen cases are
// read-only, so public visitors cannot change what judges see; local requests may always write.
const isFrozenCase = (id: string) => loadCases().some((x) => x.id === id)
const knownVerification = (id: string) => !!runs.get(id)?.verification || isFrozenCase(id) || !!loadVerification(id)
app.get('/api/verify/:id/decision', (c) => {
  const id = c.req.param('id')
  if (!knownVerification(id)) return c.json({ error: 'not found' }, 404)
  return c.json(loadDecision(id))
})
app.post('/api/verify/:id/decision', async (c) => {
  const id = c.req.param('id')
  const body = await c.req.json().catch(() => ({}))
  const frozen = isFrozenCase(id)
  // Through the tunnel a check paid by a CREEM buyer takes decisions only from that buyer's browser (A01).
  if (isTunnel(c) && !frozen && knownVerification(id)) {
    let payer: string
    try {
      payer = customerForVerification(id, { publicRequest: true })
    } catch (e) {
      if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503)
      throw e
    }
    if (payer.startsWith('cust_') && payer !== cookieBuyer(c)) return c.json({ error: 'not your verification' }, 403)
  }
  const r = recordDecision(id, body, {
    exists: frozen || knownVerification(id),
    frozen,
    publicRequest: viaTunnel((n) => c.req.header(n)),
    evidenceHash: currentEvidenceHash(id), // what the analyst saw (server/audit.ts)
  })
  return r.ok ? c.json(r.decision) : c.json({ error: r.error }, r.status)
})
// Tamper-evident audit (server/audit.ts): the evidence fingerprint stored vs recomputed now, and the caller's own
// decisions with the fingerprint each was made against. Same access as the decision GET: through the tunnel an example
// case shows no decisions, a check is readable only by its owner (server/ownership.ts), a browser sees only its own.
const auditedRecord = (id: string): Verification | undefined => runs.get(id)?.verification ?? loadCases().find((x) => x.id === id) ?? loadVerification(id)
const currentEvidenceHash = (id: string): string | undefined => {
  const v = auditedRecord(id)
  return v ? evidenceHash(v) : undefined
}
app.get('/api/verify/:id/audit', (c) => {
  const id = c.req.param('id')
  const v = auditedRecord(id)
  if (!v) return c.json({ error: 'not found' }, 404)
  const { access } = accessView(c, id)
  if (access === 'none') return c.json({ error: 'not found' }, 404)
  return c.json(auditOf(v, access === 'example' ? [] : loadDecisionHistory(id)))
})

app.get('/api/verify/:id/events', (c) => {
  const run = runs.get(c.req.param('id'))
  if (!run) return c.json({ error: 'not found' }, 404)
  return streamSSE(c, async (stream) => {
    const queue: (AgentEvent | null)[] = [...run.events]
    let wake: (() => void) | undefined
    const listener = (e: AgentEvent | null) => {
      queue.push(e)
      wake?.()
    }
    if (run.finished) queue.push(null)
    else run.listeners.add(listener)
    stream.onAbort(() => {
      run.listeners.delete(listener)
      listener(null)
    })
    for (;;) {
      if (!queue.length) await new Promise<void>((r) => (wake = r))
      wake = undefined
      const e = queue.shift()
      if (e === undefined) continue
      if (e === null) {
        await stream.writeSSE({ event: 'end', data: JSON.stringify({ id: c.req.param('id'), status: run.verification?.status }) })
        break
      }
      await stream.writeSSE({ id: String(e.seq), data: JSON.stringify(e) })
    }
  })
})

// Balance plus this month's monitoring usage (CREEM meter; lane B, server/billing.ts).
// Through the tunnel: only this browser's own customer (local-public, or its cookie-proven CREEM buyer).
app.get('/api/credits', (c) => {
  if (!isTunnel(c)) return handleGetCredits(c, c.req.query('customerId') ? undefined : cookieBuyer(c))
  const id = publicCustomerFor(c.req.query('customerId'), cookieBuyer(c))
  if (!id) return c.json({ error: 'unknown customer' }, 403)
  return handleGetCredits(c, id)
})

// Dev only: demo reset (brief section 7). Restores the local demo ledger to one pack; never touches CREEM.
app.post('/api/credits/reset', async (c) => {
  if (process.env.NODE_ENV === 'production') return c.json({ error: 'not available' }, 404)
  const body = await c.req.json<{ customerId?: string }>().catch(() => ({}) as { customerId?: string })
  try {
    return c.json(resetLocalCredits(body.customerId ?? LOCAL_CUSTOMER_ID))
  } catch (e) {
    if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503)
    return c.json({ error: (e as Error).message }, 400)
  }
})

app.post('/api/credits/checkout', async (c) => {
  const body = await c.req.json<{ customerId?: string; credits?: number; pack?: string }>().catch(() => ({}) as { customerId?: string; credits?: number; pack?: string })
  // pack: 'team' | 'growth' buys that pack's own product (server/packs.ts); otherwise checks one by one (credits = units).
  const pack = body.pack === undefined ? undefined : packById(body.pack)
  if (body.pack !== undefined && !pack) return c.json({ error: 'unknown pack' }, 400)
  const credits = body.credits ?? CREDIT_PURCHASE.defaultCredits
  if (!pack && (!Number.isInteger(credits) || credits < CREDIT_PURCHASE.minCredits || credits > CREDIT_PURCHASE.maxCredits))
    return c.json({ error: `credits must be a whole number from ${CREDIT_PURCHASE.minCredits} to ${CREDIT_PURCHASE.maxCredits}` }, 400)
  // Through the tunnel: only this browser's own CREEM customer (cookie) is passed on; locally the body's, as before.
  let buyer = body.customerId ?? cookieBuyer(c) // locally: the signed-in account when the body names none
  if (buyer !== undefined && (typeof buyer !== 'string' || buyer.length > ID_MAX)) return c.json({ error: 'unknown customer' }, 403)
  // Through the tunnel the checkout is bound to this browser: a signed nonce cookie, sent back as CREEM's request_id.
  const nonce = isTunnel(c) ? newCheckoutNonce() : `pack-${Date.now()}`
  if (isTunnel(c)) {
    // Accounts: buying needs a signed-in account, so CREEM attaches the order and the credits to it (customer.id).
    const signedIn = cookieBuyer(c)
    if (!signedIn) return c.json({ error: 'sign_in_required' }, 401)
    const id = publicCustomerFor(body.customerId, signedIn)
    if (!id) return c.json({ error: 'unknown customer' }, 403)
    buyer = id.startsWith('cust_') ? id : undefined
  }
  try {
    const productId = pack ? await ensurePackProduct(pack) : await ensureCreditPackProduct()
    const ch = await creem.createCheckout({
      product_id: productId,
      units: pack ? 1 : credits,
      success_url: successUrl(c.req.header('host'), isTunnel(c)),
      request_id: nonce,
      ...(buyer?.startsWith('cust_') ? { customer: { id: buyer } } : {}),
      metadata: buyer ? { customerId: buyer } : undefined,
    })
    if (!ch.checkout_url) throw new Error('CREEM returned no checkout_url')
    if (isTunnel(c)) c.header('Set-Cookie', checkoutCookie(nonce))
    return c.json({ checkoutUrl: ch.checkout_url })
  } catch (e) {
    if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503)
    return c.json({ error: upstreamMessage(c, e) }, 502)
  }
})

// One-time products (founder pre-check EUR 9, Portfolio Sweep EUR 375): same buyer binding, mode switch and
// confirm/webhook path as the credit checkout; grantForCheckout decides what each product grants.
async function productCheckout(c: Context, ensureProduct: () => Promise<string>, label: string): Promise<Response> {
  const body = await c.req.json<{ customerId?: string }>().catch(() => ({}) as { customerId?: string })
  let buyer = body.customerId ?? cookieBuyer(c) // locally: the signed-in account when the body names none
  if (buyer !== undefined && (typeof buyer !== 'string' || buyer.length > ID_MAX)) return c.json({ error: 'unknown customer' }, 403)
  const nonce = isTunnel(c) ? newCheckoutNonce() : `${label}-${Date.now()}`
  if (isTunnel(c)) {
    // Accounts: a purchase needs a signed-in account, so CREEM attaches the order and the credits to it (customer.id).
    if (!cookieBuyer(c)) return c.json({ error: 'sign_in_required' }, 401)
    const id = publicCustomerFor(body.customerId, cookieBuyer(c))
    if (!id) return c.json({ error: 'unknown customer' }, 403)
    buyer = id.startsWith('cust_') ? id : undefined
  }
  try {
    const ch = await creem.createCheckout({
      product_id: await ensureProduct(),
      units: 1,
      success_url: successUrl(c.req.header('host'), isTunnel(c)),
      request_id: nonce,
      ...(buyer?.startsWith('cust_') ? { customer: { id: buyer } } : {}),
      metadata: { product: label, ...(buyer ? { customerId: buyer } : {}) },
    })
    if (!ch.checkout_url) throw new Error('CREEM returned no checkout_url')
    if (isTunnel(c)) c.header('Set-Cookie', checkoutCookie(nonce))
    return c.json({ checkoutUrl: ch.checkout_url })
  } catch (e) {
    if (e instanceof CreemConfigError) return c.json({ error: 'payments are not configured', detail: isTunnel(c) ? undefined : e.message }, 503)
    if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503)
    return c.json({ error: upstreamMessage(c, e) }, 502)
  }
}
app.post('/api/precheck/checkout', (c) => productCheckout(c, ensurePrecheckProduct, 'founder-precheck'))
app.post('/api/sweep/checkout', (c) => productCheckout(c, ensureSweepProduct, 'portfolio-sweep'))
app.post('/api/pilot/checkout', (c) => productCheckout(c, ensureSweepProduct, 'portfolio-sweep')) // older name, same product

app.post('/api/credits/confirm', async (c) => {
  const body = await c.req.json<{ checkoutId?: string }>().catch(() => ({}) as { checkoutId?: string })
  if (!body.checkoutId) return c.json({ error: 'checkoutId is required' }, 400)
  if (typeof body.checkoutId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(body.checkoutId)) return c.json({ error: 'not a valid checkoutId' }, 400)
  try {
    const checkout = await creem.getCheckout(body.checkoutId)
    if (checkout.status !== 'completed') return c.json({ error: `checkout is ${checkout.status}`, status: checkout.status }, 409)
    const granted = await grantForCheckout(checkout)
    // Through the tunnel the buyer's browser gets the proof it is this CREEM customer (signed, httpOnly; S2).
    // Only the browser that started this checkout (signed nonce = CREEM request_id) gets the cookie; the credits are
    // granted either way (idempotent, to the buyer's own account), so a stranger holding the checkout id gains nothing.
    if (isTunnel(c) && granted.customerId.startsWith('cust_')) {
      if (!checkoutBoundToBrowser(checkout.request_id, c.req.header('cookie'))) return c.json({ error: 'this checkout was started in another browser' }, 403)
      c.header('Set-Cookie', buyerCookie(granted.customerId))
    }
    return c.json(granted)
  } catch (e) {
    if (e instanceof NotCreditPackError) return c.json({ error: e.message }, 409)
    if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503)
    return c.json({ error: upstreamMessage(c, e) }, 502)
  }
})

app.post('/api/webhooks/creem', async (c) => {
  const raw = await c.req.text()
  // Fail closed: without a secret we cannot verify CREEM sent this.
  const secret = creemWebhookSecret() // per CREEM_MODE: CREEM_WEBHOOK_SECRET_LIVE / _TEST
  if (!secret) return c.json({ error: 'webhook secret not configured' }, 503)
  const sig = Buffer.from(c.req.header('creem-signature') ?? '', 'utf8')
  const expected = Buffer.from(createHmac('sha256', secret).update(raw).digest('hex'), 'utf8')
  if (sig.length !== expected.length || !timingSafeEqual(sig, expected)) return c.json({ error: 'bad signature' }, 401)
  let event: any
  try {
    event = JSON.parse(raw)
  } catch {
    return c.json({ error: 'bad json' }, 400)
  }
  const eventId = String(event.id ?? '')
  if (eventId && runtimeState().webhookEvents[eventId]) return c.json({ ok: true, duplicate: true })
  try {
    let result: Record<string, unknown> = { ok: true, ignored: event.eventType ?? 'unknown' }
    if (event.eventType === 'checkout.completed' && typeof event.object?.id === 'string') {
      // Never trust the body for amounts or customer: re-fetch the checkout from CREEM (same path as /confirm).
      const checkout = await creem.getCheckout(event.object.id)
      if (checkout.status !== 'completed') return c.json({ error: `checkout is ${checkout.status}` }, 409)
      try {
        result = { ok: true, granted: await grantForCheckout(checkout) }
      } catch (e) {
        // Another product (the Platform plan, an old pack): no credits, acknowledged so CREEM does not retry it (S4).
        if (!(e instanceof NotCreditPackError)) throw e
        console.warn(e.message)
        result = { ok: true, ignored: 'not the credit pack' }
      }
    }
    // credits.*, refund.created and similar: recorded only (lane B), after the same signature check.
    if (RECORDED_CREEM_EVENTS.has(event.eventType)) result = { ok: true, recorded: recordCreemEvent(event).type }
    if (eventId) markWebhookEvent(eventId) // only after success, so CREEM's retry can complete a failed grant
    return c.json(result)
  } catch (e) {
    console.error('creem webhook failed', (e as Error).message)
    return c.json({ error: 'apply failed' }, 500) // CREEM retries; the event id is marked only after success
  }
})

// ---------- Keenable Monitors (after Approve) ----------

function monitorError(c: any, e: unknown) {
  if (e instanceof MonitorError) return c.json({ error: e.message }, e.status as 404)
  if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503)
  return c.json({ error: upstreamMessage(c, e) }, 502)
}

app.post('/api/monitors', async (c) => {
  const body = await c.req.json<{ verificationId?: string }>().catch(() => ({}) as { verificationId?: string })
  if (!body.verificationId) return c.json({ error: 'verificationId is required' }, 400)
  if (typeof body.verificationId !== 'string' || body.verificationId.length > ID_MAX) return c.json({ error: 'not a valid verificationId' }, 400)
  const tunnel = isTunnel(c)
  try {
    // Live run, frozen case, or a finished run persisted on disk (older than the 30-min TTL or before a restart; R4).
    const find = (id: string) => runs.get(id)?.verification ?? loadCases().find((x) => x.id === id) ?? loadVerification(id)
    if (tunnel) {
      // Monitoring bills whoever paid for the check: through the tunnel only that buyer may approve it (S2).
      const payer = customerForVerification(body.verificationId, { publicRequest: true })
      if (!isLocalCustomer(payer) && payer !== cookieBuyer(c)) return c.json({ error: 'not your verification' }, 403)
    }
    const m = await createForVerification(body.verificationId, find, { publicRequest: tunnel })
    return c.json(tunnel ? tunnelView(m) : m)
  } catch (e) {
    return monitorError(c, e)
  }
})

app.get('/api/monitors/:domain', (c) => {
  const m = getMonitor(c.req.param('domain'))
  return c.json((isTunnel(c) ? tunnelView(m) : m) ?? null) // 200 with null when not watched (contract); no billing through the tunnel
})

app.post('/api/monitors/:domain/check', async (c) => {
  try {
    const m = await checkNow(c.req.param('domain'))
    return c.json(isTunnel(c) ? tunnelView(m) : m)
  } catch (e) {
    return monitorError(c, e)
  }
})

// Dev only: a recorded real monitor.page.changed, signed and POSTed through /api/webhooks/keenable (stage fallback).
app.post('/api/monitors/:domain/replay', async (c) => {
  if (process.env.NODE_ENV === 'production') return c.json({ error: 'not available' }, 404)
  try {
    return c.json(await replay(c.req.param('domain'), port))
  } catch (e) {
    return monitorError(c, e)
  }
})

// Dev only: stop watching (deletes the Keenable monitor and the stored one), so a rehearsal starts unwatched. 204 also when not watched.
app.delete('/api/monitors/:domain', async (c) => {
  if (process.env.NODE_ENV === 'production') return c.json({ error: 'not available' }, 404)
  try {
    await unwatch(c.req.param('domain'))
    return c.body(null, 204)
  } catch (e) {
    return monitorError(c, e)
  }
})

// Standard Webhooks signature with the monitor's own secret; fails closed (401/503, nothing applied).
app.post('/api/webhooks/keenable', async (c) => {
  const raw = await c.req.text()
  try {
    const r = await handleKeenableWebhook(raw, (n) => c.req.header(n))
    if (r.status >= 400) console.warn(`keenable webhook refused: ${r.status} ${String(r.body.error ?? '')}`)
    return c.json(r.body, r.status as 200)
  } catch (e) {
    console.error('keenable webhook failed', (e as Error).message)
    return c.json({ error: 'apply failed' }, 500) // Keenable retries; the delivery id is marked only after success
  }
})

// Forest + watchlist (train round; server/forest.ts, server/watchlist.ts).
app.get('/api/forest', (c) => c.json(getForest()))
// Portfolio Sweep sample report (server/sweepsample.ts): public, built from evidence/ files only.
app.get('/api/sweep/sample', (c) => c.json(getSweepSample()))
app.get('/api/sweep/sample.csv', (c) => c.body(getSweepSampleCsv(), 200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="tervas-sweep-sample.csv"' }))
app.get('/api/watchlist', handleWatchlist)
app.get('/api/watchlist/events', handleWatchEvents)
app.post('/api/watchlist/alerts/:id/review', handleReview)
// Batch checks (Founding pilot; server/batch.ts): 1 credit per domain, readable only by the buyer who created it.
app.post('/api/batch', (c) => handleCreateBatch(c, (explicit) => requestCustomer(c, explicit)))
app.get('/api/batch/:id', (c) => handleGetBatch(c, (explicit) => requestCustomer(c, explicit)))

// ---------- lane B routes ----------
// (lane B: two routes go here; the orchestrator wires the handlers. Public ones must also be listed in PUBLIC_GET /
// PUBLIC_POST next to tunnelBlocked in server/monitors.ts, or the tunnel refuses them.)
// ---------- end lane B routes ----------

// ---------- the built web app (npm run build -> dist/) ----------
// Static files, and index.html for any other non-/api GET (SPA fallback). Absent before the first build: dev uses Vite.
const distRoot = ['dist', join('web', 'dist')].find((d) => existsSync(join(process.cwd(), d, 'index.html')))
if (distRoot) {
  // Read per request (small file, OS-cached): a rebuild of dist/ while the API runs must not leave deep links pointing
  // at deleted asset hashes (the SPA fallback once served a startup copy that broke /wow after a rebuild).
  const indexHtml = () => readFileSync(join(process.cwd(), distRoot, 'index.html'), 'utf8')
  const isApi = (p: string) => p === '/api' || p.startsWith('/api/')
  const statics = serveStatic({ root: distRoot })
  app.use('*', async (c, next) => (isApi(c.req.path) ? next() : statics(c, next)))
  app.get('*', (c) => (isApi(c.req.path) ? c.json({ error: 'not found' }, 404) : c.html(indexHtml())))
}

// Tests import the app without listening (TERVAS_NO_LISTEN=1, server/reviewfixes.test.ts).
export { app }
// Loopback only by default: cloudflared reaches localhost:8787, and nothing else on the host's network can skip the tunnel's
// checks (a request without Cloudflare headers counts as the local owner). TERVAS_HOST=0.0.0.0 opts back in (e.g. a container).
const hostname = process.env.TERVAS_HOST || '127.0.0.1'
if (process.env.TERVAS_NO_LISTEN !== '1') serve({ fetch: app.fetch, port, hostname }, () => {
  console.log(`api on http://${hostname}:${port}`)
  detectHistorySource().then((s) => console.log(`history source: ${s}`))
  if (distRoot) console.log(`web app from ${distRoot}/`)
  loadVerdaPrices().then(() => {
    const p = verdaPrice(verdaModel())
    console.log(`verda price ${p.model}: $${p.inputUsdPer1M} in, $${p.cachedInputUsdPer1M} cached in, $${p.outputUsdPer1M} out per 1M tokens (source: ${p.source})`)
  })
})
