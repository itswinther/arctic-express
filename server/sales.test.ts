// Self-check: npx tsx server/sales.test.ts
// CREEM test/live switch (base URL, key, fail closed, webhook secret per mode), product cache keyed by mode, founder
// pre-check grant, and the sales ledger (only outside buyers counted, no email or name in the file).
// Runs in a temp dir with a fake CREEM: touches no real ledger and sends nothing anywhere.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'sales-test-'))
process.chdir(dir) // no .env here; credits.ts keeps its ledger under <cwd>/data/runtime
process.env.NODE_ENV = 'test'
process.env.TERVAS_ENV_FILE = join(dir, 'no.env') // hermetic: never read the repo .env, on any machine
// Clear every CREEM_* variable the shell or an earlier .env load may have set, so each case below sets exactly what it tests.
for (const k of Object.keys(process.env)) if (k.startsWith('CREEM_')) delete process.env[k]

const calls: { url: string; key: string | null; body?: any }[] = []
let balance = 0
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input)
  const body = init?.body ? JSON.parse(String(init.body)) : undefined
  calls.push({ url, key: new Headers(init?.headers).get('x-api-key'), body })
  const json = (d: unknown) => new Response(JSON.stringify(d), { status: 200 })
  const u = new URL(url)
  const mode = u.host.startsWith('test-api') || u.host === 'creem.fake' ? 'test' : 'live'
  if (u.pathname === '/v1/products') return json({ id: `prod_${mode}_${body.external_id}` })
  if (u.pathname === '/v1/customer-credits/accounts') return json(u.search ? { items: [{ id: 'acc_1', name: 'verifications' }] } : { id: 'acc_1' })
  if (url.endsWith('/balance')) return json({ balance: String(balance) })
  if (url.endsWith('/credit')) {
    balance += Number(body.amount)
    return json({ id: 'tx' })
  }
  return new Response('{}', { status: 404 })
}) as typeof fetch

const { creemConfig, creemWebhookSecret, CreemConfigError, CREEM_BASES } = await import('./env.ts')
const credits = await import('./credits.ts')
const sales = await import('../evidence/sales.ts')

try {
  // ---- mode switch ----
  process.env.CREEM_API_KEY_TEST = 'creem_test_k1'
  process.env.CREEM_API_KEY_LIVE = 'creem_live_k2'
  assert.deepEqual(creemConfig(), { mode: 'test', base: CREEM_BASES.test, apiKey: 'creem_test_k1' }, 'default is test')
  process.env.CREEM_MODE = 'live'
  assert.deepEqual(creemConfig(), { mode: 'live', base: 'https://api.creem.io', apiKey: 'creem_live_k2' }, 'server setup: CREEM_MODE=live + CREEM_API_KEY_LIVE')
  process.env.CREEM_API_BASE = 'https://test-api.creem.io'
  assert.equal(creemConfig().base, 'https://api.creem.io', 'live ignores a leftover test CREEM_API_BASE')
  delete process.env.CREEM_API_BASE
  process.env.CREEM_API_KEY_LIVE = 'creem_test_oops'
  assert.throws(() => creemConfig(), CreemConfigError, 'a test key as the live key refuses')
  delete process.env.CREEM_API_KEY_LIVE
  delete process.env.CREEM_API_KEY_TEST
  assert.throws(() => creemConfig(), /no live API key/, 'live without any key refuses')
  process.env.CREEM_API_KEY = 'creem_test_legacy'
  assert.throws(() => creemConfig(), /test key/, 'live with a creem_test_ CREEM_API_KEY refuses')
  const before = calls.length
  await assert.rejects(credits.ensureCreditPackProduct(), CreemConfigError, 'checkout setup fails closed in live without a key')
  assert.equal(calls.length, before, 'nothing is sent to CREEM when live mode has no key')
  try {
    creemConfig()
  } catch (e) {
    assert.ok(!String((e as Error).message).includes('creem_test_legacy'), 'error never carries a key')
  }
  process.env.CREEM_MODE = 'prod'
  assert.throws(() => creemConfig(), /must be "test" or "live"/, 'unknown mode refuses')

  // The server's three-line live .env (owner 10:05): CREEM_API_BASE=https://api.creem.io, CREEM_API_KEY, CREEM_WEBHOOK_SECRET.
  delete process.env.CREEM_MODE
  process.env.CREEM_API_BASE = 'https://api.creem.io/'
  process.env.CREEM_API_KEY = 'creem_livekey'
  process.env.CREEM_WEBHOOK_SECRET = 'whsec_srv'
  assert.deepEqual(creemConfig(), { mode: 'live', base: 'https://api.creem.io', apiKey: 'creem_livekey' }, 'live base infers live mode')
  assert.equal(creemWebhookSecret(), 'whsec_srv')
  process.env.CREEM_API_KEY = 'creem_test_k3'
  assert.throws(() => creemConfig(), CreemConfigError, 'a test key against the live base refuses')
  process.env.CREEM_MODE = 'test'
  assert.throws(() => creemConfig(), /CREEM_MODE=test but CREEM_API_BASE is the live API/, 'explicit test mode with the live base refuses')
  // Existing test-mode setups are unchanged: legacy base + key, and no base at all.
  delete process.env.CREEM_MODE
  process.env.CREEM_API_BASE = 'https://test-api.creem.io'
  assert.deepEqual(creemConfig(), { mode: 'test', base: CREEM_BASES.test, apiKey: 'creem_test_k3' })
  process.env.CREEM_API_BASE = 'http://creem.fake'
  assert.equal(creemConfig().base, 'http://creem.fake')
  delete process.env.CREEM_API_BASE
  delete process.env.CREEM_WEBHOOK_SECRET
  console.log('ok  mode switch: test default, live by CREEM_MODE or by the live base, fails closed')

  // ---- webhook secret per mode ----
  process.env.CREEM_WEBHOOK_SECRET = 'whsec_old'
  process.env.CREEM_WEBHOOK_SECRET_LIVE = 'whsec_live'
  process.env.CREEM_MODE = 'test'
  assert.equal(creemWebhookSecret(), 'whsec_old')
  process.env.CREEM_WEBHOOK_SECRET_TEST = 'whsec_test'
  assert.equal(creemWebhookSecret(), 'whsec_test')
  process.env.CREEM_MODE = 'live'
  assert.equal(creemWebhookSecret(), 'whsec_live')
  delete process.env.CREEM_WEBHOOK_SECRET_LIVE
  assert.equal(creemWebhookSecret(), 'whsec_old', 'live: CREEM_WEBHOOK_SECRET_LIVE ?? CREEM_WEBHOOK_SECRET')
  delete process.env.CREEM_WEBHOOK_SECRET
  assert.equal(creemWebhookSecret(), undefined, 'live never uses CREEM_WEBHOOK_SECRET_TEST')
  console.log('ok  webhook secret per mode')

  // ---- product cache keyed by mode ----
  process.env.CREEM_MODE = 'test'
  const pTest = await credits.ensureCreditPackProduct()
  assert.equal(await credits.ensureCreditPackProduct(), pTest, 'cached within a mode')
  assert.match(credits.runtimeState().productKey ?? '', /^test:/)
  process.env.CREEM_MODE = 'live'
  process.env.CREEM_API_KEY_LIVE = 'creem_live_k2'
  const n = calls.length
  const pLive = await credits.ensureCreditPackProduct()
  assert.notEqual(pLive, pTest, 'live does not reuse the test product id')
  assert.equal(calls[n].url, 'https://api.creem.io/v1/products')
  assert.equal(calls[n].key, 'creem_live_k2')
  assert.match(credits.runtimeState().productKey ?? '', /^live:/)
  console.log(`ok  product cache keyed by mode: ${pTest} / ${pLive}`)

  // ---- founder pre-check ----
  const pre = await credits.ensurePrecheckProduct()
  const preBody = calls.find((c) => c.body?.external_id === credits.FOUNDER_PRECHECK_EXTERNAL_ID)?.body
  assert.equal(preBody.price, 900)
  assert.equal(preBody.name, 'Founder pre-check')
  assert.equal(credits.isFounder('cust_f1'), false)
  const g = await credits.grantForCheckout({ id: 'ch_pre', status: 'completed', customer: 'cust_f1', product: pre, units: 5 } as any)
  assert.equal(g.balance, 1, 'one check, whatever the units')
  assert.equal(credits.isFounder('cust_f1'), true)
  await assert.rejects(credits.grantForCheckout({ id: 'ch_x', status: 'completed', customer: 'cust_f2', product: 'prod_other' } as any), credits.NotCreditPackError)
  assert.equal(credits.isFounder('cust_f2'), false)
  console.log('ok  founder pre-check: EUR 9 product, 1 credit, founder flag')

  // ---- Portfolio Sweep (replaces the Founding pilot) ----
  const { PORTFOLIO_SWEEP } = await import('../shared/contract.ts')
  assert.deepEqual(
    { price: PORTFOLIO_SWEEP.priceEur, credits: PORTFOLIO_SWEEP.credits, domains: PORTFOLIO_SWEEP.batchDomains, h: PORTFOLIO_SWEEP.deliveryHours, days: PORTFOLIO_SWEEP.freeMonitoringDays, call: PORTFOLIO_SWEEP.callMinutes },
    { price: 375, credits: 250, domains: 250, h: 48, days: 30, call: 30 },
  )
  const sweep = await credits.ensureSweepProduct()
  const sweepBody = calls.find((c) => c.body?.external_id === credits.PORTFOLIO_SWEEP_EXTERNAL_ID)?.body
  assert.equal(sweepBody.price, 37500)
  // Named and described as software output, not a service (mik, 2026-12-04; CREEM lists services as restricted).
  assert.equal(sweepBody.name, 'Tervas Portfolio Sweep: up to 250 checks + ranked report')
  assert.match(sweepBody.description, /up to 250 business verifications.*48 hours.*Escalate, Review.*memo.*free for 30 days/)
  assert.equal(credits.isSweep('cust_p1'), false)
  balance = 0
  const gp = await credits.grantForCheckout({ id: 'ch_sweep', status: 'completed', customer: 'cust_p1', product: { id: sweep }, units: 1 } as any)
  assert.equal(gp.balance, 250)
  const creditCall = calls.filter((c) => c.url.endsWith('/credit')).at(-1)!
  assert.equal(creditCall.body.amount, '250')
  assert.match(creditCall.body.reference, /^portfolio sweep ch_sweep/, 'the credits are marked sweep')
  assert.deepEqual({ ...credits.sweepOf('cust_p1'), at: undefined }, { checkoutId: 'ch_sweep', at: undefined, mode: 'live', credits: 250 })
  assert.equal(credits.isFounder('cust_p1'), false, 'a sweep is not a founder pre-check')
  console.log('ok  portfolio sweep: EUR 375 product, 250 sweep credits, sweep flag')

  // ---- a granted checkout is never granted again (replayed confirm / webhook, even if CREEM's idempotency key expired) ----
  const creditCallsBefore = calls.filter((c) => c.url.endsWith('/credit')).length
  const again = await credits.grantForCheckout({ id: 'ch_sweep', status: 'completed', customer: 'cust_p1', product: { id: sweep }, units: 1 } as any)
  assert.equal(calls.filter((c) => c.url.endsWith('/credit')).length, creditCallsBefore, 'no second credit call to CREEM')
  assert.equal(again.customerId, 'cust_p1')
  assert.equal((again as any).sweep, true, 'still reported as a sweep')
  console.log('ok  a granted checkout is not granted twice')

  // ---- sales ledger ----
  const t = (id: string, iso: string, extra: Record<string, unknown> = {}) => ({
    id,
    amount: 900,
    amount_paid: 1116,
    currency: 'EUR',
    status: 'paid',
    created_at: new Date(iso).getTime(),
    mode: 'prod',
    ...extra,
  })
  const transactions = [
    t('tx_out1', '2026-12-04T07:00:00Z', { customer: 'cust_a', product: pre }), // outside by email domain
    t('tx_out2', '2026-12-04T08:00:00Z', { customer: 'cust_b', order: 'ord_b', refunded_amount: 116, status: 'partially_refunded' }), // outside by order id
    t('tx_team', '2026-12-04T09:00:00Z', { customer: 'cust_t' }),
    t('tx_hack', '2026-12-04T09:10:00Z', { customer: 'cust_h' }),
    t('tx_unk', '2026-12-04T09:20:00Z', { customer: 'cust_u' }),
    t('tx_refunded', '2026-12-04T09:30:00Z', { customer: 'cust_a', status: 'refunded', refunded_amount: 1116 }),
    t('tx_early', '2026-12-04T06:19:59Z', { customer: 'cust_a' }), // before 08:20 EET = 06:20Z
    t('tx_sweep', '2026-12-04T09:40:00Z', { customer: 'cust_t', product: sweep, amount: 37500, amount_paid: 46500 }),
  ]
  const classes = sales.parseClasses({ _note: 'comment', 'buyer.fi': 'outside', ord_b: 'outside', cust_t: 'team', 'hackers.dev': 'hacker' })
  const domains = new Map<string, string | null>([
    ['cust_a', sales.emailDomain('Matti.Virtanen@Buyer.fi')],
    ['cust_b', sales.emailDomain('x@gmail.com')],
    ['cust_t', sales.emailDomain('me@tervas.app')],
    ['cust_h', sales.emailDomain('h@hackers.dev')],
    ['cust_u', null],
  ])
  const ledger = sales.buildLedger({
    transactions: transactions as any,
    mode: 'live',
    since: sales.TRAIN_LEFT,
    products: new Map([
      [pre, 'Founder pre-check'],
      [sweep, 'Portfolio Sweep'],
    ]),
    domains,
    classes,
    now: new Date('2026-12-04T10:00:00Z'),
  })
  assert.equal(ledger.excludedBeforeSince, 1, 'sales before the train left are left out')
  assert.equal(ledger.totals.payments, 7)
  assert.deepEqual(
    ledger.rows.filter((r) => r.counted).map((r) => r.creemId),
    ['tx_out1', 'tx_out2'],
    'only outside buyers with a paid payment count',
  )
  assert.deepEqual(ledger.totals.counted.byCurrency.EUR, { paidCents: 2232, netOfRefundsCents: 2116, exTaxCents: 1800 })
  assert.equal(ledger.totals.byClass.team, 2)
  assert.equal(ledger.rows.find((r) => r.creemId === 'tx_sweep')?.product, 'Portfolio Sweep', 'ledger shows the product name')
  assert.equal(ledger.totals.byClass.hacker, 1)
  assert.equal(ledger.totals.byClass.unclassified, 1)
  assert.equal(ledger.rows[0].product, 'Founder pre-check')
  assert.equal(ledger.rows[0].test, false)
  const text = JSON.stringify(ledger)
  assert.ok(!text.includes('@'), 'no email address in the ledger')
  assert.ok(!/matti|virtanen/i.test(text), 'no name in the ledger')
  assert.equal(ledger.rows[0].customerDomain, 'buyer.fi')
  assert.throws(() => sales.parseClasses({ 'x.com': 'friend' }), /allowed/)
  const testLedger = sales.buildLedger({ transactions: [t('tx_t', '2026-12-04T09:00:00Z', { mode: 'test', customer: 'cust_a' })] as any, mode: 'test', since: sales.TRAIN_LEFT, products: new Map(), domains, classes })
  assert.equal(testLedger.rows[0].test, true)
  assert.match(sales.summaryLine(testLedger, 'f.json'), /^\[TEST\] 1 counted/)
  console.log(`ok  sales ledger: ${sales.summaryLine(ledger, 'sales.json')}`)
  console.log('PASS sales')
} finally {
  process.chdir(tmpdir())
  rmSync(dir, { recursive: true, force: true })
}
