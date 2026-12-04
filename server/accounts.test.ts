// Self-check: npx tsx server/accounts.test.ts   (fake CREEM and Google keys, temp dir, no network)
// Accounts spec acceptance: 0 Google token checks and one account per email; 1 a new email makes one CREEM customer and
// the welcome credits once; plus /api/me and logout. Checkout and ownership tests join here as the rungs land.
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign as rsaSign } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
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
})
delete process.env.WELCOME_CHECKS

// ---------- fakes: Google keys, CREEM customers + credits ----------
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const other = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk = { ...(publicKey.export({ format: 'jwk' }) as object), kid: 'k1', alg: 'RS256', use: 'sig' }
const customers = new Map<string, { id: string; email: string }>()
const created: string[] = []
const balances: Record<string, number> = {}
const txKeys = new Set<string>()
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
assert.equal(me1.balance, 10, '10 welcome checks')
assert.equal(me1.created, true)
const cust = buyerFromCookie(cookieOf(r1))
assert.equal(cust, me1.customerId)
assert.match(r1.headers.get('set-cookie') ?? '', /HttpOnly; Secure; SameSite=Lax/)
const r2 = await post('/api/auth/google', { credential: token({ email: 'ANA@buyer.example' }) })
const me2 = (await r2.json()) as any
assert.equal(me2.customerId, cust, 'same customer on the second sign-in (email case ignored)')
assert.equal(me2.balance, 10, 'welcome credits not granted twice')
assert.equal(me2.welcomed, 0)
assert.deepEqual(created, ['ana@buyer.example'], 'customer created once')
ok('1: new email -> one CREEM customer + 10 welcome credits; second sign-in same cust_, no second grant')

// A lost local cache (or another server) still never grants twice: CREEM idempotency_key welcome-<cust>.
const { rmSync } = await import('node:fs')
rmSync(process.env.TERVAS_ACCOUNTS_FILE!, { force: true })
const again = await signIn('ana@buyer.example', { via: 'email' })
assert.equal(again.customerId, cust)
assert.equal(balances[`acc_${cust!.replace(/^cust_/, '')}`], 10, 'still 10 after a lost cache')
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
assert.equal(meOk.balance, 10)
const out = await post('/api/auth/logout', {}, cookieOf(r1))
assert.match(out.headers.get('set-cookie') ?? '', /^tervas_buyer=; Path=\/; Max-Age=0/)
const cfg = (await (await app.request('/api/auth/config')).json()) as any
assert.equal(cfg.googleClientId, CLIENT_ID)
assert.equal(cfg.welcomeChecks, 10)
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

console.log(`PASS ${passed} accounts checks`)
