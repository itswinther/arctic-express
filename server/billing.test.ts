// Self-check: npx tsx server/billing.test.ts   (fake CREEM, temp dir, no network)
// Monitoring meter: one event per (customer, domain, month), idempotent; local-* customers never reach CREEM;
// a CREEM failure is pending (not counted) and is retried with the same event_id; GET /api/credits carries monitoring.
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'billing-test-'))
process.chdir(dir) // credits.ts reads <cwd>/data/runtime/credits.json
process.env.BILLING_STORE_FILE = join(dir, 'billing.json')
process.env.NODE_ENV = 'test'
process.env.CREEM_API_BASE = 'http://creem.fake'
process.env.CREEM_API_KEY = 'fake'

const calls: { method: string; path: string; body?: any }[] = []
const ingested = new Map<string, any>() // event_id -> event (CREEM dedupes on event_id)
let creemDown = false
globalThis.fetch = (async (input: any, init?: any) => {
  const u = new URL(String(input))
  const body = init?.body ? JSON.parse(init.body) : undefined
  calls.push({ method: init?.method ?? 'GET', path: u.pathname, body })
  const json = (status: number, d: unknown) => new Response(JSON.stringify(d), { status })
  if (creemDown) return json(503, { message: 'unavailable' })
  if (u.pathname === '/v1/meters') return json(201, { id: 'mtr_test', external_id: body.external_id })
  if (u.pathname === '/v1/products') return json(201, { id: 'prod_platform', usage_prices: body.usage_prices })
  if (u.pathname === '/v1/events/ingest') {
    for (const e of body.events) if (!ingested.has(e.event_id)) ingested.set(e.event_id, e)
    return json(202, { accepted: body.events.length, event_ids: body.events.map((e: any) => e.event_id) })
  }
  if (u.pathname.includes('/customer-credits/accounts') && u.search.includes('customer_id')) return json(200, { items: [{ id: 'acc_1', name: 'verifications' }] })
  if (u.pathname.endsWith('/balance')) return json(200, { balance: '7' })
  return json(404, {})
}) as typeof fetch

const B = await import('./billing.ts')
const { MONITORING_PRICE_EUR } = await import('../shared/contract.ts')
const ok = (m: string) => console.log(`ok    ${m}`)
const ingestCalls = () => calls.filter((c) => c.path === '/v1/events/ingest')
const dec = new Date('2026-12-03T10:00:00Z')
const jan = new Date('2027-01-02T10:00:00Z')

// 1) local customer: local meter, nothing sent to CREEM, idempotent per domain+month
{
  const a = await B.billMonitoredMerchant({ customerId: 'local-demo', domain: 'Shop.Example', now: dec })
  const b = await B.billMonitoredMerchant({ customerId: 'local-demo', domain: 'shop.example', now: dec })
  assert.equal(a.meter, 'local')
  assert.equal(a.priceEur, MONITORING_PRICE_EUR)
  assert.deepEqual(a, b)
  assert.equal(calls.length, 0, 'a local customer never reaches CREEM')
  const u = B.monitoringUsage('local-demo', dec)
  assert.deepEqual(u, { merchants: 1, priceEurPerMerchantMonth: MONITORING_PRICE_EUR, meter: 'local', lastEventAt: a.at })
  ok('local: local meter, no CREEM call, idempotent per domain and month')
}

// 2) CREEM customer: meter upserted once, one event per domain+month; a new month is a new event
{
  const [a, b] = await Promise.all([
    B.billMonitoredMerchant({ customerId: 'cust_1', domain: 'shop.example', now: dec }),
    B.billMonitoredMerchant({ customerId: 'cust_1', domain: 'shop.example', now: dec }),
  ])
  assert.deepEqual(a, b)
  assert.equal(a.meter, 'creem')
  assert.equal(a.eventId, 'tervas-mon:cust_1:shop.example:2026-12')
  assert.equal(ingestCalls().length, 1, 'parallel approvals of one merchant send one event')
  const sent = ingestCalls()[0].body.events[0]
  assert.equal(sent.name, B.METER_EVENT_NAME)
  assert.equal(sent.customer_id, 'cust_1')
  assert.equal(sent.event_id, a.eventId)
  assert.equal(calls.filter((c) => c.path === '/v1/meters').length, 1)
  assert.equal(calls.find((c) => c.path === '/v1/meters')!.body.external_id, B.METER_EXTERNAL_ID)
  await B.billMonitoredMerchant({ customerId: 'cust_1', domain: 'other.example', now: dec })
  const j = await B.billMonitoredMerchant({ customerId: 'cust_1', domain: 'shop.example', now: jan })
  assert.notEqual(j.eventId, a.eventId)
  assert.equal(calls.filter((c) => c.path === '/v1/meters').length, 1, 'meter id cached')
  const u = B.monitoringUsage('cust_1', dec)
  assert.equal(u.merchants, 2)
  assert.equal(u.meter, 'creem')
  assert.equal(u.meterId, 'mtr_test')
  assert.equal(B.monitoringUsage('cust_1', jan).merchants, 1)
  ok('creem: meter upserted once, one event per (customer, domain, month), new month = new event')
}

// 3) CREEM down: throws, event pending and not counted; retry sends the same event_id once
{
  creemDown = true
  await assert.rejects(B.billMonitoredMerchant({ customerId: 'cust_2', domain: 'late.example', now: dec }))
  assert.equal(B.monitoringUsage('cust_2', dec).merchants, 0, 'an event CREEM did not accept is not billed')
  assert.equal(B.pendingEvents('cust_2'), 1)
  creemDown = false
  assert.equal(await B.retryPending('cust_2'), 1)
  assert.equal(await B.retryPending('cust_2'), 0)
  assert.equal(B.monitoringUsage('cust_2', dec).merchants, 1)
  assert.ok(ingested.has('tervas-mon:cust_2:late.example:2026-12'))
  ok('creem failure: pending, not counted, retried with the same event_id')
}

// 4) unwatch rehearsal: forgets only local-meter events
{
  assert.equal(await B.forgetLocalMonitoring('shop.example', dec), 1)
  assert.equal(B.monitoringUsage('local-demo', dec).merchants, 0)
  assert.equal(B.monitoringUsage('cust_1', dec).merchants, 2, 'CREEM events are never removed')
  ok('unwatch: local meter forgets the domain for this month; CREEM usage stays')
}

// 5) Platform product: usage price on the meter at MONITORING_PRICE_EUR per merchant, 1,000 included, postpaid
{
  assert.equal(await B.ensurePlatformProduct(), 'prod_platform')
  const p = calls.find((c) => c.path === '/v1/products')!.body
  assert.equal(p.billing_type, 'recurring')
  assert.deepEqual(p.usage_prices, [{ meter_external_id: B.METER_EXTERNAL_ID, unit_price: MONITORING_PRICE_EUR * 100, free_allowance: 1000, settlement_mode: 'postpaid' }])
  await B.ensurePlatformProduct()
  assert.equal(calls.filter((c) => c.path === '/v1/products').length, 1)
  ok('platform product: EUR 0.50 per merchant over 1,000 included, postpaid, upserted once')
}

// 6) GET /api/credits handler carries monitoring; webhook records
{
  const res = await B.handleGetCredits({ req: { query: () => 'local-demo' }, json: (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s }) } as any)
  const body = await res.json()
  assert.equal(res.status, 200)
  assert.equal(body.monitoring.meter, 'local')
  assert.equal(body.monitoring.priceEurPerMerchantMonth, MONITORING_PRICE_EUR)
  const r = B.recordCreemEvent({ id: 'evt_1', eventType: 'refund.created', object: { id: 'ref_1', customer: { id: 'cust_1' } } })
  assert.equal(r.customerId, 'cust_1')
  assert.equal(B.recordedCreemEvents().at(-1)?.type, 'refund.created')
  assert.ok(B.RECORDED_CREEM_EVENTS.has('credits.consumed'))
  ok('GET /api/credits: balance + monitoring; CREEM refund/credits webhooks recorded')
}

process.chdir(tmpdir())
console.log('6/6 PASS')
