// Self-check: npx tsx server/reviewfixes.test.ts   (fake CREEM/Keenable/Verda, temp dir, no network, no credits)
// Fixes from docs/parallax/ultrareview-1.md: S1 public requests never resolve to another customer; S2 a cust_ id through
// the tunnel needs the signed buyer cookie, and public monitors carry no billing; S3 the .env switch works both ways;
// S4 only the current credit pack grants credits; R1 a reply in another shape is incomplete, never "no findings";
// R2 a long 429 never stalls the shared limiter, and acquire() has a deadline; R3 the ledger fails closed;
// R4 approve finds a persisted run; R5 hosts a run id cannot hold are refused before any charge.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'tervas-reviewfixes-'))
process.chdir(dir) // credits.ts keeps its ledger under <cwd>/data/runtime
const envFile = join(dir, 'test.env')
writeFileSync(envFile, 'PUBLIC_SITE=on\n')
Object.assign(process.env, {
  NODE_ENV: 'test',
  TERVAS_NO_LISTEN: '1',
  TERVAS_ENV_FILE: envFile,
  TERVAS_COOKIE_SECRET: 'test-secret-0123456789abcdef',
  CREEM_API_BASE: 'http://creem.fake',
  CREEM_API_KEY: 'fake',
  KEENABLE_API_BASE: 'http://keenable.fake/v1',
  KEENABLE_API_KEY: 'test',
  VERDA_INFERENCE_BASE: 'http://verda.fake/v1',
  VERDA_INFERENCE_API_KEY: 'test',
  MONITORS_STORE_FILE: join(dir, 'monitors.json'),
  BILLING_STORE_FILE: join(dir, 'billing.json'),
  TERVAS_VERIFICATIONS_DIR: join(dir, 'verifications'),
})

// ---------- fakes ----------
const balances: Record<string, number> = { acc_buyer1: 7 }
const credited: { acc: string; amount: number }[] = []
let checkout: Record<string, unknown> = {}
let keenable429 = 0 // next n Keenable calls answer 429 asking for 10 minutes
let verda429 = 0
let keenableCalls = 0
globalThis.fetch = (async (input: any, init?: any) => {
  const u = new URL(String(input))
  const json = (status: number, d: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json', ...headers } })
  const body = init?.body ? JSON.parse(init.body) : undefined
  if (u.host === 'creem.fake') {
    if (u.pathname === '/v1/products') return json(201, { id: 'prod_pack_current' })
    if (u.pathname === '/v1/checkouts') return json(200, checkout)
    if (u.pathname === '/v1/customer-credits/accounts') {
      const id = `acc_${(u.searchParams.get('customer_id') ?? '').replace(/^cust_/, '')}`
      return json(200, { items: [{ id, name: 'verifications', customer_id: u.searchParams.get('customer_id') }] })
    }
    const m = u.pathname.match(/accounts\/([^/]+)\/(balance|credit|debit)$/)
    if (m) {
      if (m[2] === 'balance') return json(200, { balance: String(balances[m[1]] ?? 0) })
      const n = Number(body.amount) * (m[2] === 'credit' ? 1 : -1)
      balances[m[1]] = (balances[m[1]] ?? 0) + n
      if (m[2] === 'credit') credited.push({ acc: m[1], amount: Number(body.amount) })
      return json(200, { id: `tx_${body.idempotency_key}` })
    }
  }
  if (u.host === 'keenable.fake') {
    keenableCalls++
    if (keenable429 > 0) {
      keenable429--
      return json(429, { message: 'rate limited', retry_after_seconds: 600 })
    }
    return json(200, { results: [] })
  }
  if (u.host === 'verda.fake') {
    if (verda429 > 0) {
      verda429--
      return json(429, { message: 'slow down' }, { 'retry-after': '600' })
    }
    return json(200, { choices: [{ message: { content: '{"ok":true}' } }], usage: {} })
  }
  return json(404, { message: 'not faked' })
}) as typeof fetch
console.warn = () => {}

const { CREDIT_PACK } = await import('../shared/contract.ts')
const credits = await import('./credits.ts')
const { app } = await import('./index.ts')
const { buyerCookie, buyerFromCookie } = await import('./session.ts')
const { customerForVerification } = await import('./billing.ts')
const { publicSiteOn, publicCustomerFor } = await import('./public.ts')
const { publicWebhookBase, tunnelView } = await import('./monitors.ts')
const { envFileFirst } = await import('./env.ts')
const { normalizeDomain, InvalidDomainError, businessGroups, adverseMedia, uncoveredIndexes } = await import('./pipeline.ts')
const { RateLimiter, RateLimitWaitError } = await import('./clients/ratelimit.ts')
const keenable = await import('./clients/keenable.ts')
const { chat } = await import('./clients/verda.ts')
const { Usage } = await import('./clients/usage.ts')
const { saveVerification } = await import('./persist.ts')

let n = 0
const ok = (m: string) => (n++, console.log(`ok    ${m}`))
const runtime = join(dir, 'data', 'runtime')
const ledgerFile = join(runtime, 'credits.json')
mkdirSync(runtime, { recursive: true })
// The last CREEM buyer is cust_buyer1 (the state S1 is about).
writeFileSync(ledgerFile, JSON.stringify({ defaultCustomerId: 'cust_buyer1', accounts: {}, grantedCheckouts: {}, webhookEvents: {}, localLedger: [], creemCharges: {} }))

const PUBLIC = { 'cf-ray': 'abc', 'cf-connecting-ip': '203.0.113.9', host: 'tervas.app' }
const LOCAL = { host: 'localhost:8787' }
const req = (path: string, headers: Record<string, string>, init: { method?: string; body?: unknown; cookie?: string } = {}) =>
  app.request(path, {
    method: init.method ?? 'GET',
    headers: { ...headers, ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(init.cookie ? { cookie: init.cookie } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
const cookieOf = (setCookie: string) => setCookie.split(';')[0]

// ---------- S1 ----------
{
  assert.equal(credits.PUBLIC_CUSTOMER_ID, 'local-public')
  assert.equal(credits.resolveCustomer(undefined, { publicRequest: true }), 'local-public')
  assert.equal(credits.resolveCustomer(), 'cust_buyer1', 'local requests still default to the last buyer')
  assert.equal(customerForVerification('v_unknown.com_202612031200', { publicRequest: true }), 'local-public')
  assert.equal(customerForVerification('v_unknown.com_202612031200'), 'cust_buyer1')
  // Accounts rung 2: the shared local-public wallet is retired on the public site; signed out answers 401.
  const pub = await req('/api/credits', PUBLIC)
  assert.equal(pub.status, 401)
  assert.equal(((await pub.json()) as any).error, 'sign_in_required')
  const loc = (await (await req('/api/credits', LOCAL)).json()) as any
  assert.equal(loc.customerId, 'cust_buyer1', 'local demo unchanged: the last CREEM buyer')
  assert.equal(loc.balance, 7)
  ok('S1: public requests never resolve to the last CREEM buyer (signed out: 401, accounts rung 2); local unchanged')
}

// ---------- S2 ----------
{
  const set = buyerCookie('cust_buyer1')
  for (const a of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.ok(set.includes(a), a)
  const cookie = cookieOf(set)
  assert.equal(buyerFromCookie(cookie), 'cust_buyer1')
  assert.equal(buyerFromCookie(`other=1; ${cookie}`), 'cust_buyer1')
  assert.equal(buyerFromCookie(cookie.replace('cust_buyer1', 'cust_buyer2')), undefined, 'signature bound to the id')
  assert.equal(buyerFromCookie(`${cookie}x`), undefined)
  assert.equal(buyerFromCookie(undefined), undefined)
  assert.equal(publicCustomerFor('cust_buyer1'), null)
  assert.equal(publicCustomerFor(undefined, 'cust_buyer1'), 'cust_buyer1')

  assert.equal((await req('/api/credits?customerId=cust_buyer1', PUBLIC)).status, 403, 'naming a cust_ id without the cookie')
  assert.equal((await req('/api/credits?customerId=local-demo', PUBLIC)).status, 403, 'the owner demo ledger')
  assert.equal((await req('/api/verify', PUBLIC, { method: 'POST', body: { url: 'example.com', customerId: 'cust_buyer1' } })).status, 403)
  const mine = await req('/api/credits?customerId=cust_buyer1', PUBLIC, { cookie })
  assert.equal(mine.status, 200)
  assert.equal(((await mine.json()) as any).customerId, 'cust_buyer1')
  assert.equal(((await (await req('/api/credits', PUBLIC, { cookie })).json()) as any).customerId, 'cust_buyer1', 'absent id + cookie = this buyer')
  assert.equal((await req('/api/credits?customerId=cust_buyer1', LOCAL)).status, 200, 'local: no cookie needed')

  // /api/credits/confirm through the tunnel sets the cookie for the checkout's buyer; locally it sets none.
  checkout = { id: 'ch_1', status: 'completed', customer: 'cust_buyer3', product: 'prod_pack_current' }
  const conf = await req('/api/credits/confirm', PUBLIC, { method: 'POST', body: { checkoutId: 'ch_1' } })
  assert.equal(conf.status, 200)
  const sc = conf.headers.get('set-cookie') ?? ''
  assert.ok(sc.includes('HttpOnly') && sc.includes('Secure') && sc.includes('SameSite=Lax'), sc)
  assert.equal(buyerFromCookie(cookieOf(sc)), 'cust_buyer3')
  const confLocal = await req('/api/credits/confirm', LOCAL, { method: 'POST', body: { checkoutId: 'ch_1' } })
  assert.equal(confLocal.status, 200)
  assert.equal(confLocal.headers.get('set-cookie'), null)

  // Public monitor view: no billing (its event id names the payer); local requests keep it.
  const billing = { meter: 'creem', eventId: 'tervas-mon:cust_buyer1:shop.com:2026-12', at: '2026-12-03T10:00:00Z', priceEur: 0.5 }
  writeFileSync(
    process.env.MONITORS_STORE_FILE!,
    JSON.stringify({ monitors: { 'shop.com': { monitor: { domain: 'shop.com', verificationId: 'v_shop.com_202612031000', monitorId: 'mon_1', status: 'active', billing }, idempotencyKey: 'k', flagBase: 0, applied: [], context: {} } }, webhookIds: {}, pending: {} }),
  )
  // Accounts rung 2: a watched merchant is shown only to the account whose check it watches (ledger: who paid).
  const led = JSON.parse(readFileSync(ledgerFile, 'utf8'))
  led.creemCharges['v_shop.com_202612031000'] = { customerId: 'cust_buyer1', credits: 1, at: '2026-12-03T10:00:00Z' }
  writeFileSync(ledgerFile, JSON.stringify(led))
  assert.equal(await (await req('/api/monitors/shop.com', PUBLIC)).json(), null, 'a stranger sees no monitor')
  const pm = (await (await req('/api/monitors/shop.com', PUBLIC, { cookie })).json()) as any
  assert.equal(pm.domain, 'shop.com')
  assert.equal(pm.billing, undefined)
  assert.equal(JSON.stringify(pm).includes('cust_'), false)
  const lm = (await (await req('/api/monitors/shop.com', LOCAL)).json()) as any
  assert.equal(lm.billing.eventId, billing.eventId)
  assert.equal(tunnelView(null), null)
  ok('S2: cust_ ids through the tunnel need the signed httpOnly/Secure/Lax cookie from /confirm; public monitors carry no billing')
}

// ---------- S3 ----------
{
  const f = join(dir, 's3.env')
  const keepSite = process.env.PUBLIC_SITE
  const keepBase = process.env.PUBLIC_WEBHOOK_BASE
  process.env.PUBLIC_SITE = 'on' // what loadEnv() copied at startup
  writeFileSync(f, 'PUBLIC_SITE=on\nPUBLIC_WEBHOOK_BASE=https://hooks.one.example\n')
  assert.equal(publicSiteOn(1e12, f), true)
  writeFileSync(f, 'PUBLIC_SITE=off\n')
  assert.equal(publicSiteOn(1e12 + 1000, f), true, 'cached for up to 2 s')
  assert.equal(publicSiteOn(1e12 + 2500, f), false, 'on -> off in .env closes the site although process.env says on')
  process.env.PUBLIC_SITE = 'off'
  writeFileSync(f, 'PUBLIC_SITE=on\n')
  assert.equal(publicSiteOn(1e12 + 5000, f), true, 'off -> on in .env opens it')
  writeFileSync(f, 'OTHER=1\n')
  process.env.PUBLIC_SITE = 'on'
  assert.equal(publicSiteOn(1e12 + 8000, f), true, 'key absent from .env: process.env')
  assert.equal(publicSiteOn(1e12 + 8000, join(dir, 'missing.env')), true, 'no .env: process.env')
  process.env.PUBLIC_WEBHOOK_BASE = 'https://hooks.startup.example'
  writeFileSync(f, 'PUBLIC_WEBHOOK_BASE=https://hooks.two.example/x\n')
  assert.equal(envFileFirst('PUBLIC_WEBHOOK_BASE', { file: f, now: 2e12 }), 'https://hooks.two.example/x')
  assert.equal(publicWebhookBase(join(dir, 'missing.env')), 'https://hooks.startup.example')
  if (keepSite === undefined) delete process.env.PUBLIC_SITE
  else process.env.PUBLIC_SITE = keepSite
  if (keepBase === undefined) delete process.env.PUBLIC_WEBHOOK_BASE
  else process.env.PUBLIC_WEBHOOK_BASE = keepBase

  // The running app: turning it off in .env closes tervas.app within ~2 s, no restart.
  process.env.PUBLIC_SITE = 'on'
  assert.equal((await req('/api/health', PUBLIC)).status, 200)
  writeFileSync(envFile, 'PUBLIC_SITE=off\n')
  await new Promise((r) => setTimeout(r, 2100))
  assert.equal((await req('/api/health', PUBLIC)).status, 503)
  assert.equal((await req('/api/health', LOCAL)).status, 200, 'localhost is never closed')
  writeFileSync(envFile, 'PUBLIC_SITE=on\n')
  await new Promise((r) => setTimeout(r, 2100))
  assert.equal((await req('/api/health', PUBLIC)).status, 200)
  delete process.env.PUBLIC_SITE
  ok('S3: PUBLIC_SITE / PUBLIC_WEBHOOK_BASE read from .env first; on -> off and off -> on both take effect within ~2 s')
}

// ---------- S4 ----------
{
  credited.length = 0
  await assert.rejects(
    credits.grantForCheckout({ id: 'ch_old', status: 'completed', customer: 'cust_buyer4', product: 'prod_old_pack_10' } as any),
    (e: any) => e instanceof credits.NotCreditPackError && /not the current credit pack/.test(e.message),
  )
  await assert.rejects(credits.grantForCheckout({ id: 'ch_none', status: 'completed', customer: 'cust_buyer4' } as any), credits.NotCreditPackError)
  assert.equal(credited.length, 0, 'nothing granted')
  checkout = { id: 'ch_plat', status: 'completed', customer: 'cust_buyer4', product: { id: 'prod_platform' } }
  const r2 = await req('/api/credits/confirm', LOCAL, { method: 'POST', body: { checkoutId: 'ch_plat' } })
  assert.equal(r2.status, 409)
  assert.equal(credited.length, 0)
  const g = await credits.grantForCheckout({ id: 'ch_two', status: 'completed', customer: 'cust_buyer4', product: { id: 'prod_pack_current' }, units: 2 } as any)
  assert.deepEqual(credited, [{ acc: 'acc_buyer4', amount: 2 }])
  assert.equal(g.balance, 2)
  ok('S4: only the current credit product grants credits (one per unit bought); others refused, nothing granted')
}

// ---------- R4 ----------
{
  const id = 'v_old.example_202612030900'
  saveVerification({ id, domain: 'old.example', status: 'error', layers: [], flags: [] } as any)
  const r = await req('/api/monitors', LOCAL, { method: 'POST', body: { verificationId: id } })
  assert.equal(r.status, 409, 'found on disk (not 404): it is just not done')
  assert.equal((await req('/api/monitors', LOCAL, { method: 'POST', body: { verificationId: 'v_none.example_202612030900' } })).status, 404)
  ok('R4: POST /api/monitors finds a persisted run (older than the TTL or before a restart)')
}

// ---------- R1 ----------
{
  const notes: string[] = []
  const note = (_s: unknown, checks: unknown, m: string) => void notes.push(`${String(checks)}: ${m}`)
  const work = [
    { layer: { facts: { businessCategory: 'Furniture', businessDescription: 'Sofas' } } },
    { layer: { facts: { businessCategory: 'Crypto', businessDescription: 'Investment plans' } } },
  ]
  assert.equal(uncoveredIndexes({}, 2), null)
  assert.deepEqual(uncoveredIndexes([{ index: 1 }], 2), [0])
  const g1 = await businessGroups(work as any, new Usage(), note as any, async () => ({ groups: [] }) as any)
  assert.equal(g1.size, 0)
  assert.match(notes.pop()!, /Business line: .*could not be compared.*no items list/)
  const g2 = await businessGroups(work as any, new Usage(), note as any, async () => ({ items: [{ index: 0, businessId: 'A' }] }))
  assert.equal(g2.size, 0)
  assert.match(notes.pop()!, /skipped item 1/)
  const g3 = await businessGroups(work as any, new Usage(), note as any, async () => ({ items: [{ index: 0, businessId: 'A' }, { index: 1, businessId: 'B' }] }))
  assert.deepEqual([...g3.values()], ['A', 'B'])
  assert.equal(notes.length, 0)

  const hits = [
    { url: 'https://news.example/a', title: 'Shop X warning', snippet: 'Regulator warns about Shop X.' },
    { url: 'https://forum.example/b', title: 'Shop X review', snippet: 'Lost money with Shop X.' },
  ]
  const deps = (screen: any) => ({ search: async (q: any) => (q.site ? [] : hits) as any, screen: async () => screen })
  let id = 0
  const nf = () => `F${++id}`
  const a1 = await adverseMedia('Shop X', 'shopx.com', new Usage(), nf, note as any, deps({ results: [] }))
  assert.equal(a1.screened, false)
  assert.equal(a1.flags.length, 0)
  assert.match(notes.pop()!, /Adverse media: .*could not be screened.*no items list/)
  const a2 = await adverseMedia('Shop X', 'shopx.com', new Usage(), nf, note as any, deps({ items: [{ index: 0, relevant: true, kind: 'negative_press', reason: 'warning' }] }))
  assert.equal(a2.screened, false, 'a reply that skips results is not "screened"')
  assert.equal(a2.flags.length, 1, 'the findings it did return stand')
  assert.match(notes.pop()!, /1 of 2 .*not screened/)
  const a3 = await adverseMedia('Shop X', 'shopx.com', new Usage(), nf, note as any, deps({ items: [{ index: 0, relevant: false }, { index: 1, relevant: false }] }))
  assert.equal(a3.screened, true)
  assert.equal(notes.length, 0)
  ok('R1: grouping / adverse-media replies without a full items list are noted incomplete, never "no findings"')
}

// ---------- R3 ----------
{
  writeFileSync(ledgerFile, '{"localLedger": [ {"customerId": "local-de')
  await assert.rejects(credits.getBalance('local-demo'), credits.LedgerUnreadableError)
  assert.equal((await req('/api/credits', LOCAL)).status, 503)
  assert.equal((await req('/api/credits', PUBLIC, { cookie: buyerCookie('cust_buyer1').split(';')[0] })).status, 503)
  assert.equal((await req('/api/verify', LOCAL, { method: 'POST', body: { url: 'example.com' } })).status, 503)
  assert.equal((await req('/api/credits/reset', LOCAL, { method: 'POST', body: {} })).status, 503)
  assert.ok(existsSync(ledgerFile) && !/"local-allowance"/.test(String(await import('node:fs').then((fs) => fs.readFileSync(ledgerFile, 'utf8')))), 'the torn file was not overwritten with an empty ledger')
  const { rmSync } = await import('node:fs')
  rmSync(ledgerFile)
  const b = await credits.getBalance('local-demo')
  assert.equal(b.balance, CREDIT_PACK.credits, 'a missing file is still an empty ledger')
  assert.equal(readdirSync(runtime).filter((f) => f.endsWith('.tmp')).length, 0, 'tmp + rename leaves no temp file')
  ok('R3: credits.json written tmp + rename; a parse error fails closed (503), a missing file is empty')
}

// ---------- R5 ----------
{
  assert.equal(normalizeDomain('https://Example.COM./path'), 'example.com')
  assert.equal(normalizeDomain('www.shop.co.uk.'), 'shop.co.uk')
  for (const bad of ['http://[::1]/', 'https://[2001:db8::1]:8443', '192.168.1.10', 'http://127.0.0.1:8787', 'my_shop.example.com', 'https://a_b.example']) {
    assert.throws(() => normalizeDomain(bad), InvalidDomainError, bad)
  }
  const before = (await credits.getBalance('local-public')).balance
  const r = await req('/api/verify', PUBLIC, { method: 'POST', body: { url: 'http://[2001:db8::1]/' }, cookie: buyerCookie('cust_buyer1').split(';')[0] })
  assert.equal(r.status, 400)
  const body = (await r.json()) as any
  assert.equal(body.error, 'not a valid website')
  assert.match(body.reason, /IP addresses/)
  const r2 = await req('/api/verify', LOCAL, { method: 'POST', body: { url: 'under_score.example.com' } })
  assert.equal(r2.status, 400)
  assert.equal((await credits.getBalance('local-public')).balance, before, 'no credit spent')
  ok('R5: trailing dot stripped; IP literals and underscore hosts refused with a reason, before any charge')
}

// ---------- R2 ----------
{
  const l = new RateLimiter('t', 1, 1000)
  l.pauseUntil(Date.now() + 10_000)
  const t0 = Date.now()
  await assert.rejects(l.acquire(Date.now() + 80), RateLimitWaitError)
  assert.ok(Date.now() - t0 < 1000)
  assert.equal(l.waiting, 0, 'the expired caller left the queue')
  const l2 = new RateLimiter('t2', 5, 1000)
  await l2.acquire(Date.now() + 50) // a free slot is served even with a deadline
  ok('R2: acquire() deadline rejects queued callers and removes them')

  // Keenable 429 asking for 10 minutes: the call fails fast and the next call is not held by a 10-minute pause.
  keenable429 = 1
  const k0 = Date.now()
  await assert.rejects(keenable.search({ query: 'x' }), /gave up|rate limited/)
  assert.ok(Date.now() - k0 < 2000, `failed in ${Date.now() - k0} ms`)
  const k1 = Date.now()
  assert.deepEqual(await keenable.search({ query: 'y' }), [])
  assert.ok(Date.now() - k1 < 2000, `next Keenable call waited ${Date.now() - k1} ms`)

  verda429 = 1
  const v0 = Date.now()
  await assert.rejects(chat([{ role: 'user', content: 'x' }]), /gave up/)
  assert.ok(Date.now() - v0 < 2000)
  const v1 = Date.now()
  assert.equal(await chat([{ role: 'user', content: 'y' }]), '{"ok":true}')
  assert.ok(Date.now() - v1 < 2000, `next Verda call waited ${Date.now() - v1} ms`)
  void keenableCalls
  ok('R2: a 429 that will not be retried pauses nothing; later Keenable and Verda calls run at once')
}

console.log(`${n}/10 PASS`)
process.exit(0)
