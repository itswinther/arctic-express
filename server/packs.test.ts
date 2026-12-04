// Self-check: npx tsx server/packs.test.ts   (fake CREEM, temp dir, no network)
// Pricing sheet packs: Team 100 / EUR 130 and Growth 500 / EUR 550 are their own CREEM products; each grants exactly its
// credits, once per checkout; the per-check unit product still grants one credit per unit (Starter = 20); an unknown
// product grants nothing; POST /api/credits/checkout {pack} sells the pack's product, one unit.
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'tervas-packs-'))
process.chdir(dir)
Object.assign(process.env, {
  NODE_ENV: 'test',
  TERVAS_NO_LISTEN: '1',
  TERVAS_COOKIE_SECRET: 'test-secret-0123456789abcdef',
  TERVAS_ENV_FILE: join(dir, 'test.env'),
  TERVAS_PACKS_FILE: join(dir, 'packs.json'),
  TERVAS_SWEEPS_FILE: join(dir, 'sweeps.jsonl'),
  TERVAS_ACCOUNTS_FILE: join(dir, 'accounts.json'),
  TERVAS_VERIFICATIONS_DIR: join(dir, 'verifications'),
  MONITORS_STORE_FILE: join(dir, 'monitors.json'),
  BILLING_STORE_FILE: join(dir, 'billing.json'),
  CREEM_API_BASE: 'http://creem.fake',
  CREEM_API_KEY: 'fake',
  KEENABLE_API_BASE: 'http://keenable.fake/v1',
  KEENABLE_API_KEY: 'test',
  VERDA_INFERENCE_BASE: 'http://verda.fake/v1',
  VERDA_INFERENCE_API_KEY: 'test',
})
delete process.env.CREEM_MODE
writeFileSync(join(dir, 'test.env'), 'PUBLIC_SITE=on\n')

const products: Record<string, { price: number; tax_mode?: string; billing_type: string }> = {}
const balances: Record<string, number> = {}
const txKeys = new Set<string>()
let lastCheckout: any
let productCalls = 0
globalThis.fetch = (async (input: any, init?: any) => {
  const u = new URL(String(input))
  const json = (status: number, d: unknown) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } })
  const body = init?.body ? JSON.parse(init.body) : undefined
  if (u.host !== 'creem.fake') throw new Error(`unexpected fetch ${u.href}`)
  if (u.pathname === '/v1/products') {
    productCalls++
    products[`prod_${body.external_id}`] = body
    return json(200, { id: `prod_${body.external_id}` })
  }
  if (u.pathname === '/v1/checkouts' && init?.method === 'POST') {
    lastCheckout = body
    return json(200, { id: 'ch_new', checkout_url: 'https://creem.io/test/checkout/x' })
  }
  if (u.pathname === '/v1/customers') return json(200, { id: u.searchParams.get('customer_id'), email: 'buyer@risk.example' })
  if (u.pathname === '/v1/customer-credits/accounts') {
    const cust = u.searchParams.get('customer_id') ?? body?.customer_id
    return json(200, { items: [{ id: `acc_${String(cust).replace(/^cust_/, '')}`, name: 'verifications', customer_id: cust }] })
  }
  const m = u.pathname.match(/accounts\/([^/]+)\/(balance|credit|debit)$/)
  if (m) {
    if (m[2] === 'balance') return json(200, { balance: String(balances[m[1]] ?? 0) })
    if (!txKeys.has(body.idempotency_key)) {
      txKeys.add(body.idempotency_key)
      balances[m[1]] = (balances[m[1]] ?? 0) + Number(body.amount) * (m[2] === 'credit' ? 1 : -1)
    }
    return json(200, { id: `tx_${body.idempotency_key}` })
  }
  return json(404, { message: ['no route'] })
}) as typeof fetch

const { PACKS, ensurePackProduct, packExternalId } = await import('./packs.ts')
const credits = await import('./credits.ts')
const { app } = await import('./index.ts')
let n = 0
const ok = (m: string) => (n++, console.log(`ok    ${m}`))

// Products: one per pack, EUR price in cents, VAT on top, one-time; created once (cached).
const team = PACKS.find((p) => p.id === 'team')!
const growth = PACKS.find((p) => p.id === 'growth')!
assert.deepEqual([team.credits, team.priceEur, growth.credits, growth.priceEur], [100, 130, 500, 550])
const teamId = await ensurePackProduct(team)
const growthId = await ensurePackProduct(growth)
assert.equal(products[teamId].price, 13000)
assert.equal(products[growthId].price, 55000)
for (const id of [teamId, growthId]) assert.deepEqual([products[id].tax_mode, products[id].billing_type], ['exclusive', 'onetime'])
const before = productCalls
await ensurePackProduct(team)
assert.equal(productCalls, before, 'cached')
assert.equal(packExternalId(team), 'pack-100-13000c-ex')
ok('Team and Growth are their own one-time CREEM products: EUR 130 / EUR 550, VAT on top, created once')

// Each pack grants exactly its credits, once per checkout (webhook + confirm both arriving).
const grant = (id: string, product: string, cust: string, units = 1) =>
  credits.grantForCheckout({ id, status: 'completed', customer: { id: cust }, product, units } as any)
const accOf = (cust: string) => `acc_${cust.replace(/^cust_/, '')}`
await grant('ch_team', teamId, 'cust_team1', 7) // units on a pack checkout never multiply it
await grant('ch_team', teamId, 'cust_team1', 7)
assert.equal(balances[accOf('cust_team1')], 100)
await grant('ch_growth', growthId, 'cust_grow1')
await grant('ch_growth', growthId, 'cust_grow1')
assert.equal(balances[accOf('cust_grow1')], 500)
const unit = await credits.ensureCreditPackProduct()
await grant('ch_starter', unit, 'cust_start1', 20)
assert.equal(balances[accOf('cust_start1')], 20, 'Starter = 20 units of the per-check product')
ok('each pack grants exactly its credits once (Team 100, Growth 500, Starter 20 units)')

await assert.rejects(grant('ch_other', 'prod_something_else', 'cust_other1'), credits.NotCreditPackError)
assert.equal(balances[accOf('cust_other1')] ?? 0, 0)
ok('an unknown product grants nothing (NotCreditPackError)')

// Checkout: {pack} sells the pack product, one unit; bad pack -> 400; no pack -> the unit product, credits = units.
const post = (body: unknown) => app.request('/api/credits/checkout', { method: 'POST', headers: { 'content-type': 'application/json', host: 'localhost:8787' }, body: JSON.stringify(body) })
assert.equal((await post({ pack: 'team', customerId: 'cust_team1' })).status, 200)
assert.deepEqual([lastCheckout.product_id, lastCheckout.units], [teamId, 1])
assert.equal((await post({ pack: 'growth', customerId: 'cust_team1' })).status, 200)
assert.deepEqual([lastCheckout.product_id, lastCheckout.units], [growthId, 1])
assert.equal((await post({ pack: 'enterprise' })).status, 400)
assert.equal((await post({ credits: 20, customerId: 'cust_team1' })).status, 200)
assert.deepEqual([lastCheckout.product_id, lastCheckout.units], [unit, 20])
ok('POST /api/credits/checkout {pack}: pack product x1; unknown pack 400; otherwise per-check units')

// Portfolio Sweep (mik): its own product, named as software output; 250 credits once per checkout; one sweeps.jsonl line.
const { readFileSync, existsSync } = await import('node:fs')
const sweepId = await credits.ensureSweepProduct()
assert.equal((products[sweepId] as any).name, 'Tervas Portfolio Sweep: up to 250 checks + ranked report')
assert.equal(products[sweepId].price, 37500)
assert.deepEqual([products[sweepId].tax_mode, (products[sweepId] as any).tax_category], ['exclusive', 'saas'])
assert.ok(!/consult/i.test((products[sweepId] as any).description))
const lines = () => (existsSync(process.env.TERVAS_SWEEPS_FILE!) ? readFileSync(process.env.TERVAS_SWEEPS_FILE!, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
const g1 = (await grant('ch_sweep1', sweepId, 'cust_sweep1', 3)) as any
await grant('ch_sweep1', sweepId, 'cust_sweep1', 3) // webhook + confirm
assert.equal(balances[accOf('cust_sweep1')], 250, 'exactly 250 credits, once')
assert.equal(g1.sweep, true, 'confirm tells the return page it was a sweep')
assert.equal(lines().length, 1, 'one line per checkout')
assert.deepEqual(Object.keys(lines()[0]).sort(), ['at', 'checkoutId', 'customerId', 'email'])
assert.deepEqual([lines()[0].customerId, lines()[0].email, lines()[0].checkoutId], ['cust_sweep1', 'buyer@risk.example', 'ch_sweep1'])
await grant('ch_sweep2', sweepId, 'cust_sweep1')
assert.equal(lines().length, 2, 'a second sweep checkout is a second line')
assert.equal(balances[accOf('cust_sweep1')], 500)
assert.equal(((await grant('ch_team2', teamId, 'cust_team9')) as any).sweep, undefined)
assert.equal(lines().length, 2, 'packs write no sweep line')
const sw = await app.request('/api/sweep/checkout', { method: 'POST', headers: { 'content-type': 'application/json', host: 'localhost:8787' }, body: JSON.stringify({ customerId: 'cust_sweep1' }) })
assert.equal(sw.status, 200)
assert.deepEqual([lastCheckout.product_id, lastCheckout.units, lastCheckout.customer?.id], [sweepId, 1, 'cust_sweep1'])
const swPub = await app.request('/api/sweep/checkout', { method: 'POST', headers: { 'content-type': 'application/json', host: 'tervas.app', 'cf-ray': 'x', 'cf-connecting-ip': '203.0.113.9' }, body: '{}' })
assert.equal(swPub.status, 401, 'public sweep checkout needs a signed-in account')
ok('Portfolio Sweep: own product (software output, EUR 375 + VAT); 250 credits once; one sweeps.jsonl line per checkout; checkout passes customer.id; public needs sign-in')

console.log(`PASS ${n} pack checks`)
process.exit(0)
