// Self-check: npx tsx server/accounts.test.ts   (fake CREEM and Google keys, temp dir, no network)
// Accounts spec acceptance: 0 Google token checks and one account per email; 1 a new email makes one CREEM customer and
// the welcome credits once; plus /api/me and logout. Checkout and ownership tests join here as the rungs land.
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign as rsaSign } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'tervas-accounts-'))
process.chdir(dir)
const CLIENT_ID = 'test-client.apps.googleusercontent.com'
Object.assign(process.env, {
  NODE_ENV: 'test',
  TERVAS_NO_LISTEN: '1',
  TERVAS_COOKIE_SECRET: 'test-secret-0123456789abcdef',
  TERVAS_ACCOUNTS_FILE: join(dir, 'accounts.json'),
  CREEM_API_BASE: 'http://creem.fake',
  CREEM_API_KEY: 'fake',
  GOOGLE_CLIENT_ID: CLIENT_ID,
  TERVAS_ENV_FILE: join(dir, 'test.env'),
  TERVAS_VERIFICATIONS_DIR: join(dir, 'verifications'),
  MONITORS_STORE_FILE: join(dir, 'monitors.json'),
  BILLING_STORE_FILE: join(dir, 'billing.json'),
  KEENABLE_API_BASE: 'http://keenable.fake/v1',
  KEENABLE_API_KEY: 'test',
  VERDA_INFERENCE_BASE: 'http://verda.fake/v1',
  VERDA_INFERENCE_API_KEY: 'test',
  CREEM_WEBHOOK_SECRET: 'whsec_test',
  TERVAS_SWEEPS_FILE: join(dir, 'sweeps.jsonl'),
  TERVAS_PACKS_FILE: join(dir, 'packs.json'),
  TERVAS_AUTH_FILE: join(dir, 'auth.json'),
})
writeFileSync(join(dir, 'test.env'), 'PUBLIC_SITE=on\n')
delete process.env.WELCOME_CHECKS

// ---------- fakes: Google keys, CREEM customers + credits ----------
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const other = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk = { ...(publicKey.export({ format: 'jwk' }) as object), kid: 'k1', alg: 'RS256', use: 'sig' }
const customers = new Map<string, { id: string; email: string }>()
const created: string[] = []
const balances: Record<string, number> = {}
const txKeys = new Set<string>()
const checkouts: Record<string, any> = {}
let certFetches = 0
globalThis.fetch = (async (input: any, init?: any) => {
  const u = new URL(String(input))
  const json = (status: number, d: unknown) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } })
  const body = init?.body ? JSON.parse(init.body) : undefined
  if (u.href === 'https://www.googleapis.com/oauth2/v3/certs') {
    certFetches++
    return json(200, { keys: [jwk] })
  }
  if (u.host === 'creem.fake') {
    if (u.pathname === '/v1/customers' && init?.method === 'POST') {
      let c = customers.get(body.email)
      if (!c) {
        c = { id: `cust_t${customers.size + 1}abcd`, email: body.email }
        customers.set(body.email, c)
        created.push(body.email)
      }
      return json(200, c)
    }
    if (u.pathname === '/v1/customers') {
      const email = u.searchParams.get('email')
      const id = u.searchParams.get('customer_id')
      const c = [...customers.values()].find((x) => x.email === email || x.id === id)
      return c ? json(200, c) : json(404, { message: ['Customer not found'] })
    }
    if (u.pathname === '/v1/products') return json(200, { id: `prod_${body.external_id}` })
    if (u.pathname === '/v1/checkouts' && (init?.method ?? 'GET') === 'GET') {
      const ch = checkouts[u.searchParams.get('checkout_id') ?? '']
      return ch ? json(200, ch) : json(404, { message: ['not found'] })
    }
    if (u.pathname === '/v1/customers/billing') return json(200, { customer_portal_link: `https://creem.io/test/portal/${body.customer_id}` })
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
  }
  throw new Error(`unexpected fetch ${u.href}`)
}) as typeof fetch

const { accountRoutes, verifyGoogleIdToken, AuthError, signIn, _resetGoogleKeys } = await import('./accounts.ts')
const { buyerFromCookie } = await import('./session.ts')
const { Hono } = await import('hono')
const app = new Hono()
app.route('/api', accountRoutes)

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
function token(claims: Record<string, unknown> = {}, opts: { kid?: string; key?: typeof privateKey; alg?: string } = {}): string {
  const now = Math.floor(Date.now() / 1000)
  const head = b64({ alg: opts.alg ?? 'RS256', kid: opts.kid ?? 'k1', typ: 'JWT' })
  const body = b64({ iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: '123', email: 'ana@buyer.example', email_verified: true, name: 'Ana', iat: now, exp: now + 3600, ...claims })
  const sig = rsaSign('RSA-SHA256', Buffer.from(`${head}.${body}`), opts.key ?? privateKey).toString('base64url')
  return `${head}.${body}.${sig}`
}
const post = (path: string, body: unknown, cookie?: string) =>
  app.request(path, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) })
const cookieOf = (r: Response) => (r.headers.get('set-cookie') ?? '').split(';')[0]
let passed = 0
const ok = (name: string) => {
  passed++
  console.log(`ok  ${name}`)
}

// ---------- 0. Google token checks ----------
const rejects = async (t: unknown, why: string) => {
  await assert.rejects(verifyGoogleIdToken(t), (e: unknown) => e instanceof AuthError, why)
  const r = await post('/api/auth/google', { credential: t })
  assert.equal(r.status, 401, why)
  assert.equal(r.headers.get('set-cookie'), null, `${why}: no cookie`)
}
await rejects(token({ aud: 'someone-else.apps.googleusercontent.com' }), 'wrong aud')
await rejects(token({ exp: Math.floor(Date.now() / 1000) - 3600 }), 'expired')
await rejects(token({ email_verified: false }), 'email not verified')
await rejects(token({ iss: 'https://evil.example' }), 'wrong issuer')
await rejects(token({}, { key: other.privateKey }), 'signed by another key')
await rejects(token({}, { alg: 'none' }), 'alg none')
await rejects(token({}, { kid: 'unknown' }), 'unknown key id')
await rejects('not.a.jwt', 'garbage')
await rejects(undefined, 'missing')
const tampered = token().split('.')
tampered[1] = b64({ ...JSON.parse(Buffer.from(tampered[1], 'base64url').toString()), email: 'mallory@x.example' })
await rejects(tampered.join('.'), 'tampered payload')
assert.equal(customers.size, 0, 'no customer made by a rejected token')
ok('0: wrong aud, expired, unverified, wrong issuer/key/alg, tampered -> 401, no cookie, no customer')

// ---------- 1. new email -> one customer, welcome credits once; second sign-in finds the same ----------
const r1 = await post('/api/auth/google', { credential: token() })
assert.equal(r1.status, 200)
const me1 = (await r1.json()) as any
assert.equal(me1.email, 'ana@buyer.example')
assert.equal(me1.balance, 1, '1 welcome check')
assert.equal(me1.created, true)
const cust = buyerFromCookie(cookieOf(r1))
assert.equal(cust, me1.customerId)
assert.match(r1.headers.get('set-cookie') ?? '', /HttpOnly; Secure; SameSite=Lax/)
const r2 = await post('/api/auth/google', { credential: token({ email: 'ANA@buyer.example' }) })
const me2 = (await r2.json()) as any
assert.equal(me2.customerId, cust, 'same customer on the second sign-in (email case ignored)')
assert.equal(me2.balance, 1, 'welcome credits not granted twice')
assert.equal(me2.welcomed, 0)
assert.deepEqual(created, ['ana@buyer.example'], 'customer created once')
ok('1: new email -> one CREEM customer + 1 welcome credit; second sign-in same cust_, no second grant')

// A lost local cache (or another server) still never grants twice: CREEM idempotency_key welcome-<cust>.
const { rmSync } = await import('node:fs')
rmSync(process.env.TERVAS_ACCOUNTS_FILE!, { force: true })
const again = await signIn('ana@buyer.example', { via: 'email' })
assert.equal(again.customerId, cust)
assert.equal(balances[`acc_${cust!.replace(/^cust_/, '')}`], 1, 'still 1 after a lost cache')
ok('1b: lost cache -> CREEM finds the customer, idempotency key blocks a second welcome grant')

// Same email through the email link later -> same account (both prove the email).
const viaEmail = await signIn('ana@buyer.example', { via: 'email' })
assert.equal(viaEmail.customerId, cust)
ok('0b: the same email by Google and by email link -> the same cust_')

// ---------- /api/me, logout ----------
const meNone = await app.request('/api/me')
assert.equal(await meNone.json(), null)
const meForged = await app.request('/api/me', { headers: { cookie: `tervas_buyer=${cust}.forged` } })
assert.equal(await meForged.json(), null, 'forged cookie -> signed out')
const meOk = (await (await app.request('/api/me', { headers: { cookie: cookieOf(r1) } })).json()) as any
assert.equal(meOk.email, 'ana@buyer.example')
assert.equal(meOk.balance, 1)
const out = await post('/api/auth/logout', {}, cookieOf(r1))
assert.match(out.headers.get('set-cookie') ?? '', /^tervas_buyer=; Path=\/; Max-Age=0/)
const cfg = (await (await app.request('/api/auth/config')).json()) as any
assert.equal(cfg.googleClientId, CLIENT_ID)
assert.equal(cfg.welcomeChecks, 1)
ok('/api/me: null signed out or forged, email + balance signed in; logout clears the cookie; config gives the client id')

// Keys are cached: one certs fetch per hour, plus at most one forced refetch a minute for an unknown kid.
_resetGoogleKeys()
certFetches = 0
await verifyGoogleIdToken(token())
await verifyGoogleIdToken(token())
assert.equal(certFetches, 1)
ok('Google keys cached')

// Not configured -> 401 (never accepts a token for any audience).
delete process.env.GOOGLE_CLIENT_ID
assert.equal((await post('/api/auth/google', { credential: token() })).status, 401)
process.env.GOOGLE_CLIENT_ID = CLIENT_ID
ok('no GOOGLE_CLIENT_ID -> 401')

// ---------- rung 2: my checks only (through the tunnel) ----------
const { app: full } = await import('./index.ts')
const { buyerCookie } = await import('./session.ts')
const runV = (id: string, domain: string) => ({ id, domain, requestedAt: '2026-12-04T10:00:00Z', status: 'done', historySource: 'time_machine', layers: [], flags: [], riskBand: 'review', memo: '', model: 'm', economics: {}, creditsCharged: 1 })
mkdirSync(join(dir, 'data', 'cases'), { recursive: true })
writeFileSync(join(dir, 'data', 'cases', 'v_example.com_202612031000.json'), JSON.stringify(runV('v_example.com_202612031000', 'example.com')))
mkdirSync(join(dir, 'verifications'), { recursive: true })
const A_RUN = 'v_shop-a.com_202612041000'
const EVAL_RUN = 'v_eval.com_202612031100'
writeFileSync(join(dir, 'verifications', `${A_RUN}.json`), JSON.stringify(runV(A_RUN, 'shop-a.com')))
writeFileSync(join(dir, 'verifications', `${EVAL_RUN}.json`), JSON.stringify(runV(EVAL_RUN, 'eval.com')))
mkdirSync(join(dir, 'data', 'runtime'), { recursive: true })
writeFileSync(
  join(dir, 'data', 'runtime', 'credits.json'),
  JSON.stringify({
    accounts: {},
    grantedCheckouts: {},
    webhookEvents: {},
    creemCharges: { [A_RUN]: { customerId: 'cust_aaaa1', credits: 1, at: '2026-12-04T10:00:00Z' } },
    localLedger: [{ at: '2026-12-03T11:00:00Z', customerId: 'local-eval', delta: -1, reason: 'verification', ref: EVAL_RUN }],
  }),
)
const PUB = { 'cf-ray': 'abc', 'cf-connecting-ip': '203.0.113.50', host: 'tervas.app' }
const A = buyerCookie('cust_aaaa1').split(';')[0]
const B = buyerCookie('cust_bbbb2').split(';')[0]
const get = (path: string, cookie?: string, headers: Record<string, string> = PUB) => full.request(path, { headers: { ...headers, ...(cookie ? { cookie } : {}) } })
const postF = (path: string, body: unknown, cookie?: string) =>
  full.request(path, { method: 'POST', headers: { ...PUB, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) })

// 3. Signed out: running a check needs an account; example cases still open, read-only.
const anonRun = await postF('/api/verify', { url: 'shop.com' })
assert.equal(anonRun.status, 401)
assert.equal(((await anonRun.json()) as any).error, 'sign_in_required')
assert.equal((await get('/api/credits')).status, 401, 'no shared local-public wallet on the public site')
assert.equal((await get('/api/cases')).status, 200)
assert.equal((await get('/api/cases/v_example.com_202612031000')).status, 200)
assert.equal((await get('/api/verify/v_example.com_202612031000')).status, 200)
assert.equal(await (await get('/api/verify/v_example.com_202612031000/decision')).json(), null, 'no Approve shown on an example')
assert.equal((await postF('/api/verify/v_example.com_202612031000/decision', { decision: 'approve' }, A)).status, 403, 'examples are read-only')
assert.equal((await get(`/api/verify/${EVAL_RUN}`)).status, 200, 'evaluation runs are examples too (proof, forest)')
assert.deepEqual(await (await get('/api/access/v_example.com_202612031000', A)).json(), { access: 'example', canDecide: false })
ok('3: signed out -> POST /api/verify 401, /api/credits 401; example and evaluation cases open, read-only, no decision shown')

// 4. Browser B can't see, approve or watch browser A's check (404, so its existence does not leak).
for (const who of [B, undefined]) {
  assert.equal((await get(`/api/verify/${A_RUN}`, who)).status, 404)
  assert.equal((await get(`/api/cases/${A_RUN}`, who)).status, 404)
  assert.equal((await get(`/api/verify/${A_RUN}/events`, who)).status, 404)
  assert.equal((await get(`/api/verify/${A_RUN}/decision`, who)).status, 404)
  assert.equal((await postF(`/api/verify/${A_RUN}/decision`, { decision: 'approve' }, who)).status, 404)
  assert.equal((await postF('/api/monitors', { verificationId: A_RUN }, who)).status, 404)
  assert.equal((await get(`/api/access/${A_RUN}`, who)).status, 404)
}
assert.equal((await get(`/api/verify/${A_RUN}`, A)).status, 200, 'the owner reads it')
assert.equal((await get(`/api/verify/${A_RUN}/decision`, A)).status, 200)
assert.deepEqual(await (await get(`/api/access/${A_RUN}`, A)).json(), { access: 'mine', canDecide: true })
assert.equal((await get(`/api/verify/${A_RUN}`, undefined, { host: 'localhost:8787' })).status, 200, 'local requests unchanged')
const listA = (await (await get('/api/account/checks', A)).json()) as any[]
assert.deepEqual(listA.map((x) => [x.id, x.domain, x.status]), [[A_RUN, 'shop-a.com', 'done']])
assert.deepEqual(await (await get('/api/account/checks', B)).json(), [])
assert.equal((await get('/api/account/checks')).status, 401)
ok("4: B and signed-out get 404 on A's check (read, events, decision, approve, watch); A reads it; my checks lists only mine")

// search. GET /api/cases/search (the search box on plain /wow): public cases + the buyer's own checks, never another buyer's.
const search = async (q: string, cookie?: string) => ((await (await get(`/api/cases/search?q=${encodeURIComponent(q)}`, cookie)).json()) as any[])
assert.deepEqual((await search('shop-a', A)).map((h) => h.id), [A_RUN], 'A finds its own check')
assert.deepEqual(await search('shop-a', B), [], "B never finds A's check")
assert.deepEqual(await search('shop-a'), [], 'signed out never finds a buyer check')
assert.deepEqual(await search(''), [])
assert.ok((await search('a')).length <= 8, 'at most 8')
for (const h of await search('a')) assert.deepEqual(Object.keys(h).sort().filter((k) => k !== 'companyName'), ['domain', 'id'])
assert.equal((await get(`/api/cases/search?q=${'x'.repeat(101)}`)).status, 400)
ok("search: case search: the buyer's own checks only for that buyer; at most 8; {id, domain, companyName}")

// ---------- rung 3 ----------
const { createHmac } = await import('node:crypto')
const { readFileSync, existsSync } = await import('node:fs')
const { makeLoginToken, LINK_TTL_MS, _resetLinkLimits } = await import('./accounts.ts')
const LOCAL = { host: 'localhost:8787' }

// 2. Email link: start logs the link locally (no RESEND_API_KEY); verify signs in once; reused, tampered or expired -> 400.
delete process.env.RESEND_API_KEY
_resetLinkLimits()
const logged: string[] = []
const realLog = console.log
console.log = (...a: unknown[]) => void logged.push(a.join(' '))
const st = await full.request('/api/auth/start', { method: 'POST', headers: { ...LOCAL, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'Bo@Shop.example' }) })
console.log = realLog
assert.equal(st.status, 200)
const link = logged.join('\n').match(/http:\/\/localhost:5173\/api\/auth\/verify\?t=(\S+)/)
assert.ok(link, 'link printed in the server log')
const t = decodeURIComponent(link![1])
const custBefore = customers.size
const bad = async (tok: string, why: string) => {
  const r = await full.request(`/api/auth/verify?t=${encodeURIComponent(tok)}`, { headers: LOCAL })
  assert.equal(r.status, 400, why)
  assert.equal(r.headers.get('set-cookie'), null, `${why}: no cookie`)
}
await bad(t.slice(0, -2) + (t.endsWith('AA') ? 'BB' : 'AA'), 'tampered signature')
const [pl, sig] = t.split('.')
const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(pl, 'base64url').toString()), e: 'mallory@x.example' })).toString('base64url')
await bad(`${forged}.${sig}`, 'tampered email')
await bad(makeLoginToken('old@shop.example', Date.now() - LINK_TTL_MS - 1000), 'expired')
await bad('garbage', 'garbage')
assert.equal(customers.size, custBefore, 'no customer from a bad link')
const v1 = await full.request(`/api/auth/verify?t=${encodeURIComponent(t)}`, { headers: LOCAL })
assert.equal(v1.status, 303)
assert.match(v1.headers.get('location') ?? '', /^\/account/)
const boCookie = cookieOf(v1)
const bo = buyerFromCookie(boCookie)!
assert.equal(customers.get('bo@shop.example')?.id, bo, 'the CREEM customer of that email')
await bad(t, 'reused link')
for (let i = 0; i < 9; i++) await full.request('/api/auth/start', { method: 'POST', headers: { ...LOCAL, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'flood@shop.example' }) })
assert.equal((await full.request('/api/auth/start', { method: 'POST', headers: { ...LOCAL, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'x@shop.example' }) })).status, 429, '10 per IP an hour')
const pubStart = await full.request('/api/auth/start', { method: 'POST', headers: { ...PUB, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'p@shop.example' }) })
assert.equal(pubStart.status, 503, 'public site without Resend: email sign-in unavailable, never a silent log')
ok('2: email link logged locally; verify signs in once (303 + cookie, same CREEM customer); reused, tampered, expired -> 400, no cookie, no customer; rate limited')

// 5. Buying lands on the signed-in customer once, even when the webhook and /confirm both arrive (packs and the sweep).
const { ensurePackProduct, PACKS } = await import('./packs.ts')
const { ensureSweepProduct } = await import('./credits.ts')
const teamProd = await ensurePackProduct(PACKS.find((p) => p.id === 'team')!)
const sweepProd = await ensureSweepProduct()
const accBo = `acc_${bo.replace(/^cust_/, '')}`
const before5 = balances[accBo] ?? 0
const webhook = (id: string, evt: string) => {
  const raw = JSON.stringify({ id: evt, eventType: 'checkout.completed', object: { id } })
  return full.request('/api/webhooks/creem', { method: 'POST', headers: { ...LOCAL, 'content-type': 'application/json', 'creem-signature': createHmac('sha256', 'whsec_test').update(raw).digest('hex') }, body: raw })
}
const confirm = (id: string) => full.request('/api/credits/confirm', { method: 'POST', headers: { ...LOCAL, 'content-type': 'application/json' }, body: JSON.stringify({ checkoutId: id }) })
checkouts.ch_t1 = { id: 'ch_t1', status: 'completed', customer: { id: bo, email: 'bo@shop.example' }, product: teamProd, units: 1 }
assert.equal((await webhook('ch_t1', 'evt_1')).status, 200)
assert.equal((await confirm('ch_t1')).status, 200)
assert.equal((await webhook('ch_t1', 'evt_1b')).status, 200) // CREEM retry with a new event id
assert.equal(balances[accBo], before5 + 100, 'Team pack: 100 credits once')
checkouts.ch_s1 = { id: 'ch_s1', status: 'completed', customer: { id: bo, email: 'bo@shop.example' }, product: sweepProd, units: 1 }
assert.equal((await confirm('ch_s1')).status, 200)
assert.equal((await webhook('ch_s1', 'evt_2')).status, 200)
assert.equal(balances[accBo], before5 + 350, 'sweep: 250 credits once')
const sweepLines = existsSync(process.env.TERVAS_SWEEPS_FILE!) ? readFileSync(process.env.TERVAS_SWEEPS_FILE!, 'utf8').trim().split('\n') : []
assert.equal(sweepLines.length, 1)
assert.equal(JSON.parse(sweepLines[0]).customerId, bo)
const meBo = (await (await full.request('/api/me', { headers: { ...LOCAL, cookie: boCookie } })).json()) as any
assert.equal(meBo.balance, balances[accBo])
ok('5: checkout.completed webhook and /confirm grant once (Team 100, sweep 250 + one sweeps.jsonl line) on the signed-in customer')

// 6. The billing portal opens for the signed-in customer only (a body naming another customer is ignored).
assert.equal((await full.request('/api/account/portal', { method: 'POST', headers: { ...PUB, 'content-type': 'application/json' }, body: '{}' })).status, 401)
const otherPortal = await full.request('/api/account/portal', { method: 'POST', headers: { ...PUB, 'content-type': 'application/json', cookie: A }, body: JSON.stringify({ customerId: bo }) })
assert.equal(otherPortal.status, 403, 'naming another customer is refused')
const portal = await full.request('/api/account/portal', { method: 'POST', headers: { ...PUB, 'content-type': 'application/json', cookie: A }, body: '{}' })
assert.equal(portal.status, 200)
assert.equal(((await portal.json()) as any).url, 'https://creem.io/test/portal/cust_aaaa1')
ok('6: portal link only for the signed-in customer (401 signed out, 403 naming another customer)')

console.log(`PASS ${passed} accounts checks`)
