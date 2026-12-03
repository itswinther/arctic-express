// Public site through the Cloudflare tunnel: host-aware guard, customer check, per-IP limiter, persisted verifications,
// and the Verda price source. Run: npx tsx server/public.test.ts
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { tunnelBlocked, viaTunnel } from './monitors.ts'
import { PublicRateLimiter, publicCustomerAllowed, publicSiteOn } from './public.ts'
import { loadVerification, saveVerification, validRunId } from './persist.ts'
import { _setVerdaPrices, modelIdFromName, parsePricingPage, Usage, verdaPrice } from './clients/usage.ts'
import type { Verification } from '../shared/contract.ts'

let n = 0
const ok = (m: string) => (n++, console.log(`ok    ${m}`))
const h = (o: Record<string, string>) => (k: string) => o[k]
const cf = (host: string) => h({ 'cf-ray': 'abc', 'cf-connecting-ip': '203.0.113.7', host })

// 1) localhost is never blocked by the guard
{
  assert.equal(viaTunnel(h({ host: 'localhost:8787' })), false)
  for (const [m, p] of [['POST', '/api/credits/reset'], ['DELETE', '/api/monitors/x.com'], ['POST', '/api/monitors/x.com/replay'], ['GET', '/api/cases']])
    assert.equal(tunnelBlocked(m, p, h({ host: 'localhost:8787' })), false)
  ok('localhost: unchanged (no Cloudflare headers, nothing blocked)')
}

// 2) hooks.tervas.app: only the two webhooks, POST only
{
  const H = cf('hooks.tervas.app')
  assert.equal(tunnelBlocked('POST', '/api/webhooks/keenable', H), false)
  assert.equal(tunnelBlocked('POST', '/api/webhooks/creem', H), false)
  assert.equal(tunnelBlocked('GET', '/api/webhooks/creem', H), true)
  assert.equal(tunnelBlocked('POST', '/api/webhooks/other', H), true)
  assert.equal(tunnelBlocked('POST', '/api/webhooks/keenable/../../verify', H), true)
  assert.equal(tunnelBlocked('GET', '/api/cases', H), true)
  assert.equal(tunnelBlocked('GET', '/', H), true)
  assert.equal(tunnelBlocked('POST', '/api/verify', H), true)
  ok('hooks.tervas.app: only POST /api/webhooks/(keenable|creem)')
}

// 3) tervas.app / www: web app, read API, public actions; never dev endpoints
{
  for (const host of ['tervas.app', 'www.tervas.app', 'something-else.example']) {
    const H = cf(host)
    for (const p of ['/', '/proof', '/wow', '/cases/v_x.com_202612031019', '/assets/index-abc.js'])
      assert.equal(tunnelBlocked('GET', p, H), false, `${host} GET ${p}`)
    for (const p of ['/api/health', '/api/cases', '/api/cases/v_a.com_202612031019', '/api/verify/v_a.com_202612031019', '/api/verify/v_a.com_202612031019/events', '/api/credits', '/api/monitors/a.com'])
      assert.equal(tunnelBlocked('GET', p, H), false, `${host} GET ${p}`)
    for (const p of ['/api/verify', '/api/credits/checkout', '/api/credits/confirm', '/api/monitors', '/api/monitors/a.com/check', '/api/webhooks/creem', '/api/webhooks/keenable'])
      assert.equal(tunnelBlocked('POST', p, H), false, `${host} POST ${p}`)
    assert.equal(tunnelBlocked('POST', '/api/credits/reset', H), true)
    assert.equal(tunnelBlocked('POST', '/api/monitors/a.com/replay', H), true)
    assert.equal(tunnelBlocked('DELETE', '/api/monitors/a.com', H), true)
    assert.equal(tunnelBlocked('PUT', '/api/monitors/a.com', H), true)
    assert.equal(tunnelBlocked('POST', '/', H), true)
    assert.equal(tunnelBlocked('GET', '/api/unknown', H), true)
    assert.equal(tunnelBlocked('GET', '/api/cases/../credits/reset', H), true)
    assert.equal(tunnelBlocked('POST', '/api/verify/x', H), true)
  }
  assert.equal(tunnelBlocked('POST', '/api/credits/reset', h({ 'cdn-loop': 'cloudflare', host: 'tervas.app' })), true)
  ok('tervas.app: web app + read API + public actions; dev endpoints and anything unlisted refused')
}

// 4) customer ids through the tunnel
{
  assert.equal(publicCustomerAllowed(undefined), true)
  assert.equal(publicCustomerAllowed('local-public'), true)
  assert.equal(publicCustomerAllowed('local-demo'), false, 'the owner demo ledger is not for public visitors')
  assert.equal(publicCustomerAllowed('cust_4uQ2abcdEF'), false, 'a CREEM id needs the buyer cookie')
  assert.equal(publicCustomerAllowed('cust_4uQ2abcdEF', 'cust_4uQ2abcdEF'), true)
  assert.equal(publicCustomerAllowed('cust_4uQ2abcdEF', 'cust_other1234'), false)
  assert.equal(publicCustomerAllowed('local-eval'), false)
  assert.equal(publicCustomerAllowed('local-anything'), false)
  assert.equal(publicCustomerAllowed('someone'), false)
  assert.equal(publicCustomerAllowed('cust_../x'), false)
  assert.equal(publicCustomerAllowed(42), false)
  ok('customerId: only local-public or the cookie-proven CREEM customer through the tunnel')
}

// 5) limiter: 3 per 10 min per IP, 30 per hour global
{
  let t = 1_000_000
  const L = new PublicRateLimiter(3, 10 * 60_000, 30, 60 * 60_000, () => t)
  for (let i = 0; i < 3; i++) assert.deepEqual(L.take('a'), { ok: true })
  const r = L.take('a')
  assert.equal(r.ok, false)
  assert.equal(!r.ok && r.retryAfterS, 600)
  assert.deepEqual(L.take('b'), { ok: true }) // other IPs unaffected
  t += 10 * 60_000 + 1
  assert.deepEqual(L.take('a'), { ok: true }) // window slid
  let ip = 0
  while (L.take(`ip${ip}`).ok) ip++
  assert.equal(ip, 30 - 5) // 5 already taken this hour
  const g = L.take('fresh')
  assert.equal(g.ok, false)
  assert.ok(!g.ok && g.retryAfterS > 0 && g.retryAfterS <= 3600)
  ok('limiter: 3 per 10 min per IP (429 retryAfterS 600), 30 per hour global')
}

// 6) persisted verifications
{
  process.env.TERVAS_VERIFICATIONS_DIR = mkdtempSync(join(tmpdir(), 'tervas-ver-'))
  assert.equal(validRunId('v_shumbazs.com_202612031019'), true)
  assert.equal(validRunId('v_shumbazs.com_202612031019_2'), true)
  for (const bad of ['../x', 'v_../../etc_202612031019', 'v_a.com_2026', 'v_a/b.com_202612031019', 'v_a.com_202612031019.json', 'v_..com_202612031019', 'v_A.com_202612031019'])
    assert.equal(validRunId(bad), false, bad)
  const v = { id: 'v_example.com_202612031300', domain: 'example.com', status: 'done' } as unknown as Verification
  assert.equal(saveVerification(v), true)
  assert.deepEqual(loadVerification(v.id), v)
  assert.equal(loadVerification('v_missing.com_202612031300'), undefined)
  assert.equal(loadVerification('../../package'), undefined)
  assert.equal(saveVerification({ ...v, id: '../evil' }), false)
  ok('persisted verifications: saved on finish, read back by id, strict id (no traversal)')
}

// 7) Verda price source: pricing-page parser, assumed fallback labelled
{
  assert.equal(modelIdFromName('DeepSeek V4.1 Flash 1017'), 'deepseek-4-1-flash-1017')
  assert.equal(modelIdFromName('Kimi K3.1 Pro'), 'kimi-k3-1-pro')
  assert.equal(modelIdFromName('GLM 5.4'), 'glm-5-4')
  const offer = (name: string, price: number) =>
    `{"@type":"Offer","name":"${name}","description":"x","url":"https://verda.com/pricing","price":${price},"priceCurrency":"USD","priceSpecification":{"price":${price}}}`
  const html = [offer('DeepSeek V4.1 Flash 1017 standard input', 0.075), offer('DeepSeek V4.1 Flash 1017 standard cached input', 0.003), offer('DeepSeek V4.1 Flash 1017 standard output', 0.3)].join(',')
  const m = parsePricingPage(html, '2026-12-03T12:00:00Z')
  assert.deepEqual(m.get('deepseek-4-1-flash-1017'), { model: 'deepseek-4-1-flash-1017', inputUsdPer1M: 0.075, cachedInputUsdPer1M: 0.003, outputUsdPer1M: 0.3, source: 'list-price', fetchedAt: '2026-12-03T12:00:00Z' })
  _setVerdaPrices(undefined)
  assert.equal(verdaPrice('deepseek-4-1-flash-1017').source, 'assumed')
  _setVerdaPrices(m)
  const u = new Usage()
  u.verdaPromptTokens = 1_000_000
  u.verdaCachedPromptTokens = 0
  u.verdaCompletionTokens = 1_000_000
  assert.equal(u.verdaPriceSource(), 'list-price')
  assert.ok(Math.abs(u.verdaUsd() - 0.375) < 1e-9)
  _setVerdaPrices(undefined)
  ok('Verda price: parsed from the public price list; the constant is labelled assumed')
}

{
  // 8) the owner's switch: off unless PUBLIC_SITE=on (.env read first and fresh, cached ~2 s; env only without one)
  const keep = process.env.PUBLIC_SITE
  const none = join(mkdtempSync(join(tmpdir(), 'tervas-env-')), 'no.env')
  process.env.PUBLIC_SITE = 'off'
  assert.equal(publicSiteOn(1e12, none), false)
  process.env.PUBLIC_SITE = 'on'
  assert.equal(publicSiteOn(1e12 + 5000, none), true)
  process.env.PUBLIC_SITE = 'yes'
  assert.equal(publicSiteOn(1e12 + 10000, none), false, 'only the exact word on opens the site')
  if (keep === undefined) delete process.env.PUBLIC_SITE
  else process.env.PUBLIC_SITE = keep
  n++
  console.log('ok  public site switch: closed unless PUBLIC_SITE=on')
}

console.log(`${n}/8 PASS`)
