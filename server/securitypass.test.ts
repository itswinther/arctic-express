// Self-check: npx tsx server/securitypass.test.ts   (fake CREEM, temp dir, no network, no credits)
// Security pass before tervas.app goes public: per-route rate limits with Retry-After, body size and content type
// (413/415), text field limits, security headers (CSP, HSTS public only, AI opt-out), robots.txt, SSRF-safe website box,
// generic upstream errors through the tunnel, and the checkout bound to the browser that started it.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const repo = process.cwd()
const dir = mkdtempSync(join(tmpdir(), 'tervas-security-'))
process.chdir(dir)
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
  TERVAS_DECISIONS_DIR: join(dir, 'decisions'),
})

let checkout: Record<string, unknown> = {}
let creemDown = false
let lastRequestId: string | undefined
let lastCheckoutCustomer: string | undefined
globalThis.fetch = (async (input: any, init?: any) => {
  const u = new URL(String(input))
  const json = (status: number, d: unknown) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } })
  const body = init?.body ? JSON.parse(init.body) : undefined
  if (u.host === 'creem.fake') {
    if (creemDown) return json(500, { message: 'internal detail /v1/secret-path key=abc' })
    if (u.pathname === '/v1/products') return json(201, { id: 'prod_pack_current' })
    if (u.pathname === '/v1/checkouts' && init?.method === 'POST') {
      lastRequestId = body.request_id
      lastCheckoutCustomer = body.customer?.id
      return json(200, { id: 'ch_new', checkout_url: 'https://checkout.creem.fake/ch_new' })
    }
    if (u.pathname === '/v1/checkouts') return json(200, checkout)
    if (u.pathname === '/v1/customer-credits/accounts') return json(200, { items: [{ id: 'acc_b', name: 'verifications', customer_id: u.searchParams.get('customer_id') }] })
    if (/accounts\/[^/]+\/balance$/.test(u.pathname)) return json(200, { balance: '10' })
    if (/accounts\/[^/]+\/(credit|debit)$/.test(u.pathname)) return json(200, { id: `tx_${body.idempotency_key}` })
  }
  return json(404, { message: 'not faked' })
}) as typeof fetch
console.warn = () => {}
console.error = () => {}

const runtime = join(dir, 'data', 'runtime')
mkdirSync(runtime, { recursive: true })
writeFileSync(join(runtime, 'credits.json'), JSON.stringify({ accounts: {}, grantedCheckouts: {}, webhookEvents: {}, localLedger: [], creemCharges: {} }))

const { app } = await import('./index.ts')
const sec = await import('./security.ts')
const { normalizeDomain, InvalidDomainError } = await import('./pipeline.ts')
const { checkoutCookie, checkoutBoundToBrowser, buyerCookie } = await import('./session.ts')
const { recordDecision } = await import('./decisions.ts')

let n = 0
const ok = (m: string) => (n++, console.log(`ok    ${m}`))
let ipN = 0
const pub = (ip = `198.51.100.${++ipN}`) => ({ 'cf-ray': 'abc', 'cf-connecting-ip': ip, host: 'tervas.app' })
const LOCAL = { host: 'localhost:8787' }
const req = (path: string, headers: Record<string, string>, init: { method?: string; body?: unknown; raw?: string; type?: string } = {}) =>
  app.request(path, {
    method: init.method ?? 'GET',
    headers: {
      ...headers,
      ...(init.body !== undefined || init.raw !== undefined ? { 'content-type': init.type ?? 'application/json' } : {}),
    },
    body: init.raw ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
  })

// 1) per-route limits through the tunnel, with Retry-After; local never limited
{
  let t = 1_000_000
  sec._resetRouteLimits(() => t)
  const H = pub('203.0.113.50')
  const id = 'v_nothere.example_202612030900'
  let last: Response | undefined
  for (let i = 0; i < 20; i++) {
    last = await req(`/api/verify/${id}/decision`, H, { method: 'POST', body: { decision: 'approve' } })
    assert.notEqual(last.status, 429, `decision ${i + 1} of 20 allowed`)
  }
  last = await req(`/api/verify/${id}/decision`, H, { method: 'POST', body: { decision: 'approve' } })
  assert.equal(last.status, 429)
  assert.ok(Number(last.headers.get('retry-after')) > 0, 'Retry-After on 429')
  // another IP is not affected; after the window the same IP is allowed again
  assert.notEqual((await req(`/api/verify/${id}/decision`, pub('203.0.113.51'), { method: 'POST', body: { decision: 'approve' } })).status, 429)
  t += 10 * 60_000 + 1
  assert.notEqual((await req(`/api/verify/${id}/decision`, H, { method: 'POST', body: { decision: 'approve' } })).status, 429)
  // checkout 5 / 10 min, confirm 10 / 10 min
  const C = pub('203.0.113.60')
  for (let i = 0; i < 5; i++) assert.notEqual((await req('/api/credits/checkout', C, { method: 'POST', body: {} })).status, 429)
  assert.equal((await req('/api/credits/checkout', C, { method: 'POST', body: {} })).status, 429)
  checkout = { id: 'ch_x', status: 'pending' }
  for (let i = 0; i < 10; i++) assert.notEqual((await req('/api/credits/confirm', C, { method: 'POST', body: { checkoutId: 'ch_x' } })).status, 429)
  assert.equal((await req('/api/credits/confirm', C, { method: 'POST', body: { checkoutId: 'ch_x' } })).status, 429)
  // GETs 120 / min
  const G = pub('203.0.113.70')
  for (let i = 0; i < 120; i++) assert.equal((await req('/api/cases', G)).status, 200)
  const g = await req('/api/cases', G)
  assert.equal(g.status, 429)
  assert.ok(g.headers.get('retry-after'))
  // existing POST /api/verify limit still 3 per 10 min per IP
  const V = pub('203.0.113.80')
  for (let i = 0; i < 3; i++) assert.notEqual((await req('/api/verify', V, { method: 'POST', body: { url: 'not a site!' } })).status, 429)
  assert.equal((await req('/api/verify', V, { method: 'POST', body: { url: 'not a site!' } })).status, 429)
  // local: never limited
  for (let i = 0; i < 150; i++) assert.equal((await req('/api/cases', LOCAL)).status, 200)
  sec._resetRouteLimits()
  ok('rate limits: decision 20/10 min, checkout 5, confirm 10, GET 120/min, verify 3 (kept); 429 with Retry-After; per IP; local unlimited')
}

// 2) body size and content type
{
  const big = JSON.stringify({ url: 'example.com', pad: 'x'.repeat(17 * 1024) })
  assert.equal((await req('/api/verify', LOCAL, { method: 'POST', raw: big })).status, 413)
  assert.equal((await req('/api/verify', pub(), { method: 'POST', raw: big })).status, 413)
  assert.equal((await req('/api/verify', LOCAL, { method: 'POST', raw: 'url=example.com', type: 'application/x-www-form-urlencoded' })).status, 415)
  assert.equal((await req('/api/verify', LOCAL, { method: 'POST', raw: '{"url":"example.com"}', type: 'text/plain' })).status, 415)
  // webhooks: 256 KB cap (raw body for the HMAC), a 100 KB body is not refused for size
  const hook100k = JSON.stringify({ data: { monitor_id: 'mon_none' }, pad: 'x'.repeat(100 * 1024) })
  assert.notEqual((await req('/api/webhooks/keenable', LOCAL, { method: 'POST', raw: hook100k })).status, 413)
  const hook300k = JSON.stringify({ pad: 'x'.repeat(300 * 1024) })
  assert.equal((await req('/api/webhooks/keenable', LOCAL, { method: 'POST', raw: hook300k })).status, 413)
  // a POST with no body (curl -X POST .../check) still works
  assert.equal((await req('/api/monitors/example.com/check', LOCAL, { method: 'POST' })).status, 404) // not watched
  ok('body: over 16 KB -> 413 (webhooks 256 KB), non-JSON -> 415, empty POST allowed')
}

// 3) text fields and params
{
  const long = 'a'.repeat(250) + '.com'
  const r = await req('/api/verify', LOCAL, { method: 'POST', body: { url: long } })
  assert.equal(r.status, 400)
  assert.equal((await req('/api/verify', LOCAL, { method: 'POST', body: { url: 42 } })).status, 400)
  assert.equal((await req('/api/credits/confirm', LOCAL, { method: 'POST', body: { checkoutId: '../../v1/products' } })).status, 400)
  assert.equal((await req('/api/monitors', LOCAL, { method: 'POST', body: { verificationId: 'x'.repeat(400) } })).status, 400)
  assert.equal((await req(`/api/cases/${'x'.repeat(400)}`, LOCAL)).status, 400)
  assert.equal((await req('/api/monitors/__proto__', LOCAL)).status, 400)
  assert.equal((await req('/api/monitors/a..b', LOCAL)).status, 400)
  const d = recordDecision('v_example.com_202612030900', { decision: 'approve', note: 'x'.repeat(1001) }, { exists: true, frozen: false, publicRequest: false })
  assert.equal(d.ok, false)
  // the website box in the UI has the same limit
  const ui = readFileSync(join(repo, 'web', 'src', 'screens', 'NewCheck.tsx'), 'utf8')
  assert.match(ui, new RegExp(`maxLength=\\{${sec.WEBSITE_MAX}\\}`))
  ok('text: website <= 253 (server and <input maxLength>), note <= 1000, ids and checkoutId checked, domain params checked')
}

// 4) SSRF: the website box only takes public http(s) domain names
{
  for (const bad of ['localhost', 'http://localhost:8787/api', 'intranet', 'printer.local', 'db.internal', 'x.localhost', 'file:///etc/passwd', 'ftp://example.com', 'javascript:alert(1)', 'http://user:pw@example.com', 'http://2130706433/', 'http://0x7f.0.0.1/', 'http://[::1]/', 'http://169.254.169.254/latest/meta-data'])
    assert.throws(() => normalizeDomain(bad), (e: unknown) => e instanceof InvalidDomainError || e instanceof TypeError, bad)
  assert.equal(normalizeDomain('https://www.Example.com/path?q=1'), 'example.com')
  ok('SSRF: localhost, private and reserved names, IPs in any notation, non-http schemes and credentials are refused')
}

// 5) security headers
{
  const html = await req('/', pub())
  const api = await req('/api/cases', pub())
  const local = await req('/api/cases', LOCAL)
  for (const r of [api, local]) {
    assert.equal(r.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"), true)
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(r.headers.get('x-frame-options'), 'DENY')
    assert.equal(r.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
    assert.match(r.headers.get('permissions-policy') ?? '', /camera=\(\).*microphone=\(\).*geolocation=\(\)/)
    assert.equal(r.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups') // Google sign-in popup
    assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow')
  }
  assert.equal(api.headers.get('strict-transport-security'), 'max-age=15552000; includeSubDomains')
  assert.equal(local.headers.get('strict-transport-security'), null, 'no HSTS on localhost')
  assert.equal(api.headers.get('access-control-allow-origin'), null, 'no CORS')
  const csp = api.headers.get('content-security-policy')!
  for (const d of ["script-src 'self'", "object-src 'none'", "base-uri 'self'", "connect-src 'self'", "img-src 'self' data: blob:"]) assert.ok(csp.includes(d), d)
  assert.ok(!csp.includes('unsafe-eval'))
  // Sign in with Google: only the GIS paths, nothing wider on accounts.google.com.
  for (const d of ['script-src \'self\' blob: https://accounts.google.com/gsi/client;', 'frame-src https://accounts.google.com/gsi/;', 'https://accounts.google.com/gsi/style']) assert.ok(csp.includes(d), d)
  // headers also on refusals (403/429/413)
  const refused = await req('/api/credits/reset', pub(), { method: 'POST', body: {} })
  assert.equal(refused.status, 403)
  assert.equal(refused.headers.get('x-frame-options'), 'DENY')
  // HTML gets the AI opt-out (the SPA fallback when dist/ exists; the 503 page otherwise)
  writeFileSync(envFile, 'PUBLIC_SITE=off\n')
  await new Promise((r) => setTimeout(r, 2100)) // the .env switch is cached ~2 s
  const off = await req('/', pub())
  assert.equal(off.status, 503)
  assert.equal(off.headers.get('x-robots-tag'), 'noai, noimageai')
  writeFileSync(envFile, 'PUBLIC_SITE=on\n')
  await new Promise((r) => setTimeout(r, 2100))
  void html
  ok('headers: CSP (no unsafe-eval), nosniff, DENY, referrer, permissions, COOP, HSTS public only, noindex on /api, noai on HTML, no CORS')
}

// 6) robots.txt
{
  const robots = readFileSync(join(repo, 'web', 'public', 'robots.txt'), 'utf8')
  for (const bot of ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-Web', 'anthropic-ai', 'CCBot', 'Google-Extended', 'PerplexityBot', 'Bytespider', 'Amazonbot', 'Applebot-Extended', 'meta-externalagent', 'FacebookBot', 'Diffbot', 'cohere-ai', 'ImagesiftBot', 'Omgilibot', 'YouBot'])
    assert.ok(robots.includes(`User-agent: ${bot}\n`), bot)
  assert.match(robots, /User-agent: \*\nDisallow: \/api\//)
  ok('robots.txt: 19+ AI crawlers disallowed, /api/ disallowed for all')
}

// 7) upstream errors are generic through the tunnel, full locally
{
  creemDown = true
  const signedIn = buyerCookie('cust_bound1').split(';')[0]
  const p = await req('/api/credits/checkout', { ...pub(), cookie: signedIn }, { method: 'POST', body: {} })
  assert.equal(p.status, 502)
  const pb = await p.text()
  assert.ok(!pb.includes('secret-path') && !pb.includes('creem.fake'), pb)
  const l = await req('/api/credits/checkout', LOCAL, { method: 'POST', body: {} })
  assert.ok((await l.text()).includes('CREEM'))
  creemDown = false
  ok('errors: CREEM/Keenable error text never reaches a public visitor')
}

// 8) a public checkout is bound to the browser that started it
{
  // Accounts: a public checkout needs a signed-in account (signed buyer cookie); without one, 401 and no CREEM call.
  const anon = await req('/api/credits/checkout', pub(), { method: 'POST', body: {} })
  assert.equal(anon.status, 401)
  assert.equal((await anon.json()).error, 'sign_in_required')
  const start = await req('/api/credits/checkout', { ...pub(), cookie: buyerCookie('cust_bound1').split(';')[0] }, { method: 'POST', body: {} })
  assert.equal(start.status, 200)
  const setCookie = start.headers.get('set-cookie') ?? ''
  assert.match(setCookie, /^tervas_checkout=pack-pub-[a-f0-9]{32}\./)
  assert.match(setCookie, /HttpOnly; Secure; SameSite=Lax/)
  assert.match(lastRequestId ?? '', /^pack-pub-/)
  assert.equal(lastCheckoutCustomer, 'cust_bound1', 'CREEM gets the signed-in customer.id')
  const mine = setCookie.split(';')[0]
  checkout = { id: 'ch_bound', status: 'completed', request_id: lastRequestId, customer: { id: 'cust_bound1' }, product: 'prod_pack_current', order: { id: 'ord_1' } }
  const stranger = await req('/api/credits/confirm', pub(), { method: 'POST', body: { checkoutId: 'ch_bound' } })
  assert.equal(stranger.status, 403)
  assert.ok(!/tervas_buyer=/.test(stranger.headers.get('set-cookie') ?? ''), 'no buyer cookie (a visitor cookie is fine)')
  const owner = await app.request('/api/credits/confirm', { method: 'POST', headers: { ...pub(), 'content-type': 'application/json', cookie: mine }, body: JSON.stringify({ checkoutId: 'ch_bound' }) })
  assert.equal(owner.status, 200, await owner.clone().text())
  assert.match(owner.headers.get('set-cookie') ?? '', /^tervas_buyer=cust_bound1\./)
  // unit: forged or other nonces
  assert.equal(checkoutBoundToBrowser(lastRequestId, `tervas_checkout=${lastRequestId}.forged`), false)
  assert.equal(checkoutBoundToBrowser(lastRequestId, checkoutCookie(`pack-pub-${'0'.repeat(32)}`).split(';')[0]), false)
  assert.equal(checkoutBoundToBrowser('pack-123', undefined), true, 'local/older checkouts keep their behaviour')
  ok('checkout binding: only the browser holding the signed nonce gets the buyer cookie')
}

{
  const { trustedIp } = await import('./security.ts')
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`trustedIp: expected ${b}, got ${a}`) }
  eq(trustedIp('203.0.113.5', '198.51.100.1, 203.0.113.5'), true)
  eq(trustedIp('203.0.113.6', '198.51.100.1, 203.0.113.5'), false)
  eq(trustedIp('unknown', 'unknown'), false)
  eq(trustedIp('203.0.113.5', undefined), false)
  console.log('ok    trusted IPs skip per-IP limits only when listed')
}

console.log(`${n} security checks passed`)
process.exit(0)
