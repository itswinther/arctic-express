// Monitoring billing (docs/PRICING.md): EUR 0.50 per monitored merchant per month, through a CREEM usage meter.
// One usage event per (customer, domain, UTC month), with an event_id built from those three, so approving the same
// merchant again in a month (or a retried create) never bills twice: CREEM ingest is idempotent on event_id and the
// local record is keyed the same way. local-* customers get the same record on a local meter; nothing goes to CREEM.
// CREEM catalog: meter `tervas-monitored-merchants` (count of `merchant.monitored` events) and, because a CREEM
// usage price needs a subscription with a base price above 0, the Platform plan product carries the EUR 0.50 usage
// price with 1,000 merchants included (docs/PRICING.md, Plans). State: data/runtime/billing.json (next to monitors.json).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Context } from 'hono'
import { MONITORING_PRICE_EUR, type CreditBalance, type MerchantMonitor, type MonitoringUsage } from '../shared/contract.ts'
import { CreemError } from './clients/creem.ts'
import { getBalance, isLocalCustomer, LedgerUnreadableError, resolveCustomer, runtimeState } from './credits.ts'
import { creemConfig } from './env.ts'
import { upstreamMessage } from './security.ts'

export const METER_EXTERNAL_ID = 'tervas-monitored-merchants'
export const METER_EVENT_NAME = 'merchant.monitored'
export const PLATFORM_PRODUCT_EXTERNAL_ID = 'tervas-platform-monthly'
const PLATFORM = { priceEur: 1000, includedMerchants: 1000 } // docs/PRICING.md, Plans

export type Billing = NonNullable<MerchantMonitor['billing']>

interface UsageEvent {
  eventId: string
  customerId: string
  domain: string
  month: string // YYYY-MM, UTC
  meter: 'creem' | 'local'
  at: string // ISO, when the merchant was first monitored this month
  priceEur: number
  status: 'sent' | 'pending' // pending: CREEM did not accept it yet; retried on the next GET /api/credits
  sentAt?: string
  error?: string
}

interface CreemWebhookRecord {
  id: string
  type: string
  at: string
  customerId?: string
  amount?: string
  ref?: string
}

interface BillingState {
  meterId?: string
  meterKey?: string // `${METER_EXTERNAL_ID}:${base}`: a cached meter id is only valid for the CREEM base it came from
  platformProductId?: string
  platformProductKey?: string
  events: Record<string, UsageEvent>
  creemWebhooks: CreemWebhookRecord[] // newest last, bounded
}

function stateFile(): string {
  if (process.env.BILLING_STORE_FILE) return process.env.BILLING_STORE_FILE
  const monitors = process.env.MONITORS_STORE_FILE ?? join(process.cwd(), 'data', 'runtime', 'monitors.json')
  return join(dirname(monitors), 'billing.json')
}

function load(): BillingState {
  const f = stateFile()
  const empty: BillingState = { events: {}, creemWebhooks: [] }
  if (!existsSync(f)) return empty
  try {
    return { ...empty, ...JSON.parse(readFileSync(f, 'utf8')) }
  } catch {
    return empty
  }
}

function save(s: BillingState): void {
  const f = stateFile()
  mkdirSync(dirname(f), { recursive: true })
  const tmp = `${f}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(s, null, 2))
  renameSync(tmp, f)
}

let chain: Promise<unknown> = Promise.resolve()
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const p = chain.then(fn, fn)
  chain = p.catch(() => undefined)
  return p
}

// ---------- CREEM meters and usage events ----------

const creemBase = () => creemConfig().base // per CREEM_MODE (server/env.ts); cached ids below are keyed by it

async function creem<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const res = await fetch(`${creemBase()}${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-api-key': creemConfig().apiKey, 'user-agent': 'kyb-agent/0.1' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  const text = await res.text()
  let data: any
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    data = { message: text.slice(0, 200) }
  }
  if (!res.ok) {
    const m = data?.error?.message ?? data?.message ?? 'error'
    throw new CreemError(res.status, data, `CREEM ${method} ${path} ${res.status}: ${Array.isArray(m) ? m.join('; ') : m}`)
  }
  return { status: res.status, data: data as T }
}

/** Create or find the monitoring meter (upsert by external_id; an unchanged meter writes nothing). Cached per CREEM base. */
export async function ensureMonitoringMeter(): Promise<string> {
  const key = `${METER_EXTERNAL_ID}:${creemBase()}`
  const s = load()
  if (s.meterId && s.meterKey === key) return s.meterId
  const { data } = await creem<{ id: string }>('POST', '/v1/meters', {
    external_id: METER_EXTERNAL_ID,
    name: 'Monitored merchants',
    event_name: METER_EVENT_NAME,
    aggregation: 'count',
    unit_label: 'merchant-months',
  })
  const s2 = load()
  s2.meterId = data.id
  s2.meterKey = key
  save(s2)
  return data.id
}

/**
 * The Platform plan (docs/PRICING.md): EUR 1,000 a month with 1,000 monitored merchants included and
 * MONITORING_PRICE_EUR per merchant over, billed postpaid from the meter at each renewal. Upsert by external_id.
 */
export async function ensurePlatformProduct(): Promise<string> {
  const unitCents = Math.round(MONITORING_PRICE_EUR * 100)
  const key = `${PLATFORM_PRODUCT_EXTERNAL_ID}:${creemBase()}:${PLATFORM.priceEur}:${unitCents}:${PLATFORM.includedMerchants}`
  const s = load()
  if (s.platformProductId && s.platformProductKey === key) return s.platformProductId
  await ensureMonitoringMeter()
  const { data } = await creem<{ id: string }>('POST', '/v1/products', {
    external_id: PLATFORM_PRODUCT_EXTERNAL_ID,
    name: 'Tervas Platform',
    description: `500 checks and ${PLATFORM.includedMerchants.toLocaleString('en')} monitored merchants a month; EUR ${MONITORING_PRICE_EUR.toFixed(2)} per monitored merchant over`,
    price: PLATFORM.priceEur * 100,
    currency: 'EUR',
    billing_type: 'recurring',
    billing_period: 'every-month',
    usage_prices: [{ meter_external_id: METER_EXTERNAL_ID, unit_price: unitCents, free_allowance: PLATFORM.includedMerchants, settlement_mode: 'postpaid' }],
  })
  const s2 = load()
  s2.platformProductId = data.id
  s2.platformProductKey = key
  save(s2)
  return data.id
}

async function ingest(e: UsageEvent): Promise<void> {
  await ensureMonitoringMeter()
  await creem('POST', '/v1/events/ingest', {
    events: [
      {
        name: METER_EVENT_NAME,
        customer_id: e.customerId,
        event_id: e.eventId,
        timestamp: e.at,
        properties: { domain: e.domain, month: e.month },
      },
    ],
  })
}

// ---------- billing one monitored merchant ----------

export const monthOf = (iso: string): string => iso.slice(0, 7) // UTC: ISO strings from toISOString() are Z
export const usageEventId = (customerId: string, domain: string, month: string): string =>
  `tervas-mon:${customerId}:${domain.toLowerCase()}:${month}`

/** Who pays for a monitor: the customer charged for the approved verification, else the current customer (as credits.ts);
 *  for a public request (through the tunnel) that fallback is the public demo customer, never the last CREEM buyer (S1). */
export function customerForVerification(verificationId: string, opts: { publicRequest?: boolean } = {}): string {
  const s = runtimeState()
  const creemCharge = s.creemCharges[verificationId]
  if (creemCharge) return creemCharge.customerId
  const local = s.localLedger.find((e) => e.ref === verificationId && e.delta < 0)
  if (local) return local.customerId
  return resolveCustomer(undefined, opts)
}

const toBilling = (e: UsageEvent): Billing => ({ meter: e.meter, eventId: e.eventId, at: e.at, priceEur: e.priceEur })

/**
 * Record one monitored merchant for this month. Idempotent per (customer, domain, month). For a CREEM customer the
 * event is ingested into the CREEM meter; when CREEM refuses or is down the event stays 'pending' and this throws
 * (the caller decides; GET /api/credits retries pending events with the same event_id).
 */
export function billMonitoredMerchant(input: { customerId: string; domain: string; now?: Date }): Promise<Billing> {
  return locked(async () => {
    const at = (input.now ?? new Date()).toISOString()
    const month = monthOf(at)
    const domain = input.domain.toLowerCase()
    const eventId = usageEventId(input.customerId, domain, month)
    const s = load()
    const existing = s.events[eventId]
    if (existing?.status === 'sent') return toBilling(existing)
    const ev: UsageEvent = existing ?? {
      eventId,
      customerId: input.customerId,
      domain,
      month,
      meter: isLocalCustomer(input.customerId) ? 'local' : 'creem',
      at,
      priceEur: MONITORING_PRICE_EUR,
      status: 'pending',
    }
    if (ev.meter === 'local') {
      ev.status = 'sent'
      ev.sentAt = at
    } else {
      try {
        await ingest(ev)
        ev.status = 'sent'
        ev.sentAt = new Date().toISOString()
        delete ev.error
      } catch (e) {
        ev.error = (e as Error).message
        const s2 = load()
        s2.events[eventId] = ev
        save(s2)
        throw e
      }
    }
    const s2 = load()
    s2.events[eventId] = ev
    save(s2)
    return toBilling(ev)
  })
}

/** Resend CREEM events that did not get through (same event_id, so CREEM counts each once). */
export function retryPending(customerId?: string): Promise<number> {
  return locked(async () => {
    let sent = 0
    for (const ev of Object.values(load().events)) {
      if (ev.status !== 'pending' || ev.meter !== 'creem' || (customerId && ev.customerId !== customerId)) continue
      try {
        await ingest(ev)
        const s = load()
        s.events[ev.eventId] = { ...ev, status: 'sent', sentAt: new Date().toISOString(), error: undefined }
        save(s)
        sent++
      } catch (e) {
        const s = load()
        s.events[ev.eventId] = { ...ev, error: (e as Error).message }
        save(s)
      }
    }
    return sent
  })
}

/** Dev only (rehearsal reset via unwatch): forget this month's local-meter event for a domain. CREEM events are never removed. */
export function forgetLocalMonitoring(domain: string, now: Date = new Date()): Promise<number> {
  return locked(async () => {
    const s = load()
    const month = monthOf(now.toISOString())
    let n = 0
    for (const [id, ev] of Object.entries(s.events)) {
      if (ev.meter === 'local' && ev.domain === domain.toLowerCase() && ev.month === month) {
        delete s.events[id]
        n++
      }
    }
    if (n) save(s)
    return n
  })
}

/** This month's monitoring for one customer: merchants billed (events accepted), price, meter. */
export function monitoringUsage(customerId: string, now: Date = new Date()): MonitoringUsage {
  const month = monthOf(now.toISOString())
  const s = load()
  const mine = Object.values(s.events).filter((e) => e.customerId === customerId && e.month === month && e.status === 'sent')
  const meter: MonitoringUsage['meter'] = isLocalCustomer(customerId) ? 'local' : 'creem'
  const last = mine.map((e) => e.at).sort().at(-1)
  return {
    merchants: new Set(mine.map((e) => e.domain)).size,
    priceEurPerMerchantMonth: MONITORING_PRICE_EUR,
    meter,
    ...(meter === 'creem' && s.meterId ? { meterId: s.meterId } : {}),
    ...(last ? { lastEventAt: last } : {}),
  }
}

/** Pending CREEM events for a customer (not counted in `merchants` until CREEM accepts them). */
export function pendingEvents(customerId: string): number {
  return Object.values(load().events).filter((e) => e.customerId === customerId && e.status === 'pending').length
}

// ---------- GET /api/credits ----------

/**
 * GET /api/credits: the credit balance plus this month's monitoring. A CREEM failure answers 502 and an unreadable local
 * ledger 503, never a made-up balance. `customerId`: the customer the route resolved (through the tunnel: never another
 * customer); without it the query's customerId as before.
 */
export async function handleGetCredits(c: Context, customerId?: string): Promise<Response> {
  try {
    const bal = await getBalance(typeof customerId === 'string' ? customerId : c.req.query('customerId'))
    if (bal.ledger === 'creem') await retryPending(bal.customerId)
    const monitoring = monitoringUsage(bal.customerId)
    const pending = pendingEvents(bal.customerId)
    if (pending) monitoring.pending = pending
    // Usage is invoiced only on the Platform plan (CREEM needs a recurring base price under a usage price); packs are metered only.
    monitoring.invoicedOn = 'metered_only'
    const body: CreditBalance & { ledger: 'creem' | 'local' } = { ...bal, monitoring }
    return c.json(body)
  } catch (e) {
    if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503)
    return c.json({ error: upstreamMessage(c, e) }, 502)
  }
}

// ---------- CREEM webhooks we record but do not act on ----------

export const RECORDED_CREEM_EVENTS = new Set([
  'credits.granted',
  'credits.consumed',
  'credits.reversed',
  'customer_credits.exhausted',
  'refund.created',
  'dispute.created',
])

/**
 * Record a verified CREEM webhook (signature checked by the caller) for the audit trail. Changes no balance: our own
 * ledger writes are the source of truth, and a refund's credit clawback arrives as credits.reversed from CREEM itself.
 */
export function recordCreemEvent(event: any): CreemWebhookRecord {
  const o = event?.object ?? {}
  const rec: CreemWebhookRecord = {
    id: String(event?.id ?? ''),
    type: String(event?.eventType ?? 'unknown'),
    at: new Date().toISOString(),
    ...(typeof (o.customer_id ?? o.customer?.id ?? o.customer) === 'string' ? { customerId: o.customer_id ?? o.customer?.id ?? o.customer } : {}),
    ...(o.amount !== undefined ? { amount: String(o.amount) } : {}),
    ...(typeof (o.reference ?? o.id) === 'string' ? { ref: o.reference ?? o.id } : {}),
  }
  const s = load()
  s.creemWebhooks = [...s.creemWebhooks, rec].slice(-200)
  save(s)
  console.log(`creem webhook ${rec.type} ${rec.id} recorded`)
  return rec
}

export function recordedCreemEvents(): CreemWebhookRecord[] {
  return load().creemWebhooks
}
