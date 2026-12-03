// API entry (Core lane). Serves the Api in shared/contract.ts under /api.
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CREDITS_PER_VERIFICATION, type AgentEvent, type Verification } from '../shared/contract.ts'
import * as creem from './clients/creem.ts'
import { detectHistorySource } from './clients/keenable.ts'
import {
  ensureCreditPackProduct,
  grantForCheckout,
  InsufficientCreditsError,
  markWebhookEvent,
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
import { envOptional, loadEnv } from './env.ts'
import { checkNow, createForVerification, getMonitor, handleKeenableWebhook, MonitorError, replay, tunnelBlocked, unwatch, viaTunnel } from './monitors.ts'
import { handleGetCredits, recordCreemEvent, RECORDED_CREEM_EVENTS } from './billing.ts'
import { loadVerification, saveVerification } from './persist.ts'
import { loadDecision, recordDecision } from './decisions.ts'
import { PublicRateLimiter, publicCustomerAllowed, publicSiteOn } from './public.ts'
import { loadVerdaPrices, verdaPrice } from './clients/usage.ts'
import { verdaModel } from './clients/verda.ts'
import { makeId, normalizeDomain, verify } from './pipeline.ts'
import { scrubVerification } from './sanitize.ts'

loadEnv()
const app = new Hono()
const port = Number(process.env.PORT ?? 8787)

// The Cloudflare tunnel serves the public site (tervas.app) and the webhooks (hooks.tervas.app). Requests through it pass
// the host-aware guard (server/monitors.ts tunnelBlocked), may name only local-demo or a CREEM customer, and POST
// /api/verify is rate limited per IP. Localhost requests (no Cloudflare headers) behave as before.
const publicVerifyLimiter = new PublicRateLimiter()
// Monitors cost Keenable monitor slots (100 per org): stricter than checks.
const publicMonitorLimiter = new PublicRateLimiter(2, 10 * 60_000, 10, 60 * 60_000)
app.use('*', async (c, next) => {
  const header = (n: string) => c.req.header(n)
  if (!viaTunnel(header)) return next()
  if (tunnelBlocked(c.req.method, c.req.path, header)) return c.json({ error: 'not available through the tunnel' }, 403)
  // The owner decides when the site is public (PUBLIC_SITE=on in .env). Until then only signed webhooks get through.
  if (!c.req.path.startsWith('/api/webhooks/') && !publicSiteOn()) {
    return c.req.path.startsWith('/api/')
      ? c.json({ error: 'not public yet' }, 503)
      : c.html('<!doctype html><meta charset="utf-8"><title>Tervas</title><body style="background:#0b0d10;color:#ece8e1;font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0"><p>Tervas is not public yet.</p>', 503)
  }
  if (!publicCustomerAllowed(c.req.query('customerId'))) return c.json({ error: 'unknown customer' }, 403)
  if (c.req.method === 'POST' && c.req.path.startsWith('/api/') && !c.req.path.startsWith('/api/webhooks/')) {
    const body = (await c.req.raw.clone().json().catch(() => ({}))) as Record<string, unknown> | null
    if (!publicCustomerAllowed(body?.customerId)) return c.json({ error: 'unknown customer' }, 403)
    if (c.req.path.startsWith('/api/monitors')) {
      const r = publicMonitorLimiter.take(c.req.header('cf-connecting-ip') ?? 'unknown')
      if (!r.ok) {
        c.header('Retry-After', String(r.retryAfterS))
        return c.json({ error: 'rate_limited', retryAfterS: r.retryAfterS }, 429)
      }
    }
    if (c.req.path === '/api/verify') {
      const r = publicVerifyLimiter.take(c.req.header('cf-connecting-ip') ?? 'unknown')
      if (!r.ok) {
        c.header('Retry-After', String(r.retryAfterS))
        return c.json({ error: 'rate_limited', retryAfterS: r.retryAfterS }, 429)
      }
    }
  }
  await next()
})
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
app.get('/api/cases', (c) => c.json(loadCases()))
app.get('/api/cases/:id', (c) => {
  const id = c.req.param('id')
  const v = loadCases().find((x) => x.id === id) ?? loadVerification(id)
  return v ? c.json(v) : c.json({ error: 'not found' }, 404)
})

app.post('/api/verify', async (c) => {
  const body = await c.req.json<{ url?: string; customerId?: string }>().catch(() => ({}) as { url?: string; customerId?: string })
  if (!body.url) return c.json({ error: 'url is required' }, 400)
  let domain: string
  try {
    domain = normalizeDomain(body.url)
  } catch {
    return c.json({ error: 'not a valid website' }, 400)
  }
  if (!requestCustomerAllowed(body.customerId)) return c.json({ error: 'unknown customer' }, 403)
  const customer = resolveCustomer(body.customerId)
  // Debit before answering (brief section 7: balance 10 -> 9 at the start). Reservations per customer are serialized,
  // so parallel POSTs with 1 credit left start one run and get 402 for the rest. Every customer is blocked at 0,
  // local-demo included; only local-eval (the evaluation runner) is never blocked in dev (server/credits.ts).
  const { id, run } = claimRun(domain)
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
  const r = recordDecision(id, body, {
    exists: frozen || knownVerification(id),
    frozen,
    publicRequest: viaTunnel((n) => c.req.header(n)),
  })
  return r.ok ? c.json(r.decision) : c.json({ error: r.error }, r.status)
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
app.get('/api/credits', handleGetCredits)

// Dev only: demo reset (brief section 7). Restores the local demo ledger to one pack; never touches CREEM.
app.post('/api/credits/reset', async (c) => {
  if (process.env.NODE_ENV === 'production') return c.json({ error: 'not available' }, 404)
  const body = await c.req.json<{ customerId?: string }>().catch(() => ({}) as { customerId?: string })
  try {
    return c.json(resetLocalCredits(body.customerId ?? LOCAL_CUSTOMER_ID))
  } catch (e) {
    return c.json({ error: (e as Error).message }, 400)
  }
})

app.post('/api/credits/checkout', async (c) => {
  const body = await c.req.json<{ customerId?: string }>().catch(() => ({}) as { customerId?: string })
  try {
    const productId = await ensureCreditPackProduct()
    const ch = await creem.createCheckout({
      product_id: productId,
      success_url: successUrl(c.req.header('host'), viaTunnel((n) => c.req.header(n))),
      request_id: `pack-${Date.now()}`,
      ...(body.customerId?.startsWith('cust_') ? { customer: { id: body.customerId } } : {}),
      metadata: body.customerId ? { customerId: body.customerId } : undefined,
    })
    if (!ch.checkout_url) throw new Error('CREEM returned no checkout_url')
    return c.json({ checkoutUrl: ch.checkout_url })
  } catch (e) {
    return c.json({ error: (e as Error).message }, 502)
  }
})

app.post('/api/credits/confirm', async (c) => {
  const body = await c.req.json<{ checkoutId?: string }>().catch(() => ({}) as { checkoutId?: string })
  if (!body.checkoutId) return c.json({ error: 'checkoutId is required' }, 400)
  try {
    const checkout = await creem.getCheckout(body.checkoutId)
    if (checkout.status !== 'completed') return c.json({ error: `checkout is ${checkout.status}`, status: checkout.status }, 409)
    return c.json(await grantForCheckout(checkout))
  } catch (e) {
    return c.json({ error: (e as Error).message }, 502)
  }
})

app.post('/api/webhooks/creem', async (c) => {
  const raw = await c.req.text()
  // Fail closed: without a secret we cannot verify CREEM sent this.
  const secret = envOptional('CREEM_WEBHOOK_SECRET')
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
      result = { ok: true, granted: await grantForCheckout(checkout) }
    }
    // credits.*, refund.created and similar: recorded only (lane B), after the same signature check.
    if (RECORDED_CREEM_EVENTS.has(event.eventType)) result = { ok: true, recorded: recordCreemEvent(event).type }
    if (eventId) markWebhookEvent(eventId) // only after success, so CREEM's retry can complete a failed grant
    return c.json(result)
  } catch (e) {
    return c.json({ error: (e as Error).message }, 500)
  }
})

// ---------- Keenable Monitors (after Approve) ----------

function monitorError(c: any, e: unknown) {
  if (e instanceof MonitorError) return c.json({ error: e.message }, e.status as 404)
  return c.json({ error: (e as Error).message }, 502)
}

app.post('/api/monitors', async (c) => {
  const body = await c.req.json<{ verificationId?: string }>().catch(() => ({}) as { verificationId?: string })
  if (!body.verificationId) return c.json({ error: 'verificationId is required' }, 400)
  try {
    const find = (id: string) => runs.get(id)?.verification ?? loadCases().find((x) => x.id === id)
    return c.json(await createForVerification(body.verificationId, find))
  } catch (e) {
    return monitorError(c, e)
  }
})

app.get('/api/monitors/:domain', (c) => {
  const m = getMonitor(c.req.param('domain'))
  return c.json(m ?? null) // 200 with null when not watched (contract)
})

app.post('/api/monitors/:domain/check', async (c) => {
  try {
    return c.json(await checkNow(c.req.param('domain')))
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

// ---------- lane B routes ----------
// (lane B: two routes go here; the orchestrator wires the handlers. Public ones must also be listed in PUBLIC_GET /
// PUBLIC_POST next to tunnelBlocked in server/monitors.ts, or the tunnel refuses them.)
// ---------- end lane B routes ----------

// ---------- the built web app (npm run build -> dist/) ----------
// Static files, and index.html for any other non-/api GET (SPA fallback). Absent before the first build: dev uses Vite.
const distRoot = ['dist', join('web', 'dist')].find((d) => existsSync(join(process.cwd(), d, 'index.html')))
if (distRoot) {
  const indexHtml = readFileSync(join(process.cwd(), distRoot, 'index.html'), 'utf8')
  const isApi = (p: string) => p === '/api' || p.startsWith('/api/')
  const statics = serveStatic({ root: distRoot })
  app.use('*', async (c, next) => (isApi(c.req.path) ? next() : statics(c, next)))
  app.get('*', (c) => (isApi(c.req.path) ? c.json({ error: 'not found' }, 404) : c.html(indexHtml)))
}

serve({ fetch: app.fetch, port }, () => {
  console.log(`api on http://localhost:${port}`)
  detectHistorySource().then((s) => console.log(`history source: ${s}`))
  if (distRoot) console.log(`web app from ${distRoot}/`)
  loadVerdaPrices().then(() => {
    const p = verdaPrice(verdaModel())
    console.log(`verda price ${p.model}: $${p.inputUsdPer1M} in, $${p.cachedInputUsdPer1M} cached in, $${p.outputUsdPer1M} out per 1M tokens (source: ${p.source})`)
  })
})
