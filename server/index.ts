// API entry (Core lane). Serves the Api in shared/contract.ts under /api.
import { serve } from '@hono/node-server'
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
  getBalance,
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
import { checkNow, createForVerification, getMonitor, handleKeenableWebhook, MonitorError, replay, tunnelBlocked, unwatch } from './monitors.ts'
import { makeId, normalizeDomain, verify } from './pipeline.ts'
import { scrubVerification } from './sanitize.ts'

loadEnv()
const app = new Hono()
const port = Number(process.env.PORT ?? 8787)

// A Cloudflare quick tunnel exposes this port for Keenable webhooks only: anything else that arrives through it is refused.
app.use('*', async (c, next) => {
  if (tunnelBlocked(c.req.method, c.req.path, (n) => c.req.header(n))) return c.json({ error: 'not available through the tunnel' }, 403)
  await next()
})
const casesDir = join(process.cwd(), 'data', 'cases')
const SUCCESS_URL = process.env.CREDITS_SUCCESS_URL ?? 'http://localhost:5173/credits/return'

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
  const v = loadCases().find((x) => x.id === c.req.param('id'))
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
  const v = loadCases().find((x) => x.id === id)
  return v ? c.json(v) : c.json({ error: 'not found' }, 404)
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

app.get('/api/credits', async (c) => {
  try {
    return c.json(await getBalance(c.req.query('customerId')))
  } catch (e) {
    return c.json({ error: (e as Error).message }, 502)
  }
})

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
      success_url: SUCCESS_URL,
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

serve({ fetch: app.fetch, port }, () => {
  console.log(`api on http://localhost:${port}`)
  detectHistorySource().then((s) => console.log(`history source: ${s}`))
})
