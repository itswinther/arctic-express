// Self-check: npx tsx server/monitors.test.ts   (fake fetch, temp store, no network, no credits)
// Webhook signature accept/reject/stale/duplicate, fail-closed without a secret, idempotency of create and apply,
// Check now, replay through the handler, the tunnel guard, and that no secret ever leaves the store.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Verification } from '../shared/contract.ts'

const dir = mkdtempSync(join(tmpdir(), 'strata-monitors-'))
process.env.MONITORS_STORE_FILE = join(dir, 'monitors.json')
process.env.KEENABLE_API_BASE = 'http://keenable.fake/v1'
process.env.KEENABLE_API_KEY = 'test'
process.env.VERDA_INFERENCE_BASE = 'http://verda.fake/v1'
process.env.VERDA_INFERENCE_API_KEY = 'test'
process.env.PUBLIC_WEBHOOK_BASE = 'https://tunnel.example.com'
process.env.TERVAS_ENV_FILE = join(dir, 'no.env') // the repo .env is read first for PUBLIC_WEBHOOK_BASE (S3): keep it out
process.env.MONITOR_CHECK_TIMEOUT_MS = '1500'
delete process.env.NODE_ENV

const M = await import('./monitors.ts')

const SECRET = `whsec_${Buffer.from('0123456789abcdef0123456789abcdef').toString('base64')}`
const calls: { method: string; url: string; headers: Record<string, string>; body?: any }[] = []
let runPolls = 0
let verdaTouches: string[] = ['business_line']
let triggerConflict = false
let baselineOnly = false

globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(input)
  const method = init?.method ?? 'GET'
  const headers = Object.fromEntries(Object.entries(init?.headers ?? {}).map(([k, v]) => [k.toLowerCase(), String(v)]))
  const body = init?.body ? JSON.parse(init.body) : undefined
  calls.push({ method, url, headers, body })
  const json = (status: number, b: unknown) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } })
  if (url.startsWith('http://127.0.0.1:')) {
    // replay posts to our own route: hand it to the real handler
    const r = await M.handleKeenableWebhook(init.body, (n) => headers[n.toLowerCase()])
    return json(r.status, r.body)
  }
  if (url.startsWith('http://verda.fake')) return json(200, { choices: [{ message: { content: JSON.stringify({ touches: verdaTouches, reason: 't' }) } }], usage: {} })
  const p = url.replace('http://keenable.fake/v1', '')
  if (method === 'POST' && p === '/monitors')
    return json(201, {
      id: 'mon_test1',
      name: body.name,
      status: 'active',
      page: body.page,
      webhook: body.webhook ? { ...body.webhook, secret: SECRET } : null,
      created_at: '2026-12-03T10:00:00.000Z',
    })
  if (method === 'POST' && p === '/monitors/mon_test1/trigger') {
    if (triggerConflict) return json(409, { code: 'run_in_progress', message: 'run in progress' })
    runPolls = 0
    return json(201, { id: 'mrun_1', monitor_id: 'mon_test1', status: 'queued', created_at: '2026-12-03T10:05:00.000Z' })
  }
  if (method === 'GET' && p === '/monitors/mon_test1/runs/mrun_1') {
    runPolls++
    if (runPolls < 2) return json(200, { id: 'mrun_1', monitor_id: 'mon_test1', status: 'running', created_at: '2026-12-03T10:05:00.000Z' })
    return json(200, {
      id: 'mrun_1',
      monitor_id: 'mon_test1',
      status: 'completed',
      created_at: '2026-12-03T10:05:00.000Z',
      ended_at: '2026-12-03T10:05:02.000Z',
      changes: { changed: true, baseline: false, version: 3, summary: null, diff: { previous_at: '2026-12-03T10:00:01.000Z', ratio: 0.1, added: ['Crypto investment plans, 20% monthly'], removed: ['Business accounts for freelancers'] } },
    })
  }
  if (method === 'GET' && p === '/monitors/mon_test1/runs' && baselineOnly) return json(200, { data: [{ id: 'mrun_base', monitor_id: 'mon_test1', status: 'running', created_at: 'x' }] })
  if (method === 'GET' && p === '/monitors/mon_test1/runs/mrun_base') return json(200, { id: 'mrun_base', monitor_id: 'mon_test1', status: 'running', created_at: 'x' })
  if (method === 'GET' && p === '/monitors/mon_test1/runs') return json(200, { data: [{ id: 'mrun_1', monitor_id: 'mon_test1', status: triggerConflict ? 'running' : 'completed', created_at: 'x', changes: null }] })
  if (method === 'DELETE' && p === '/monitors/mon_test1') return new Response(null, { status: 204 })
  return json(404, { message: `fake: no route ${method} ${p}` })
}) as typeof fetch

const v: Verification = {
  id: 'v_merchant.example_202612030900',
  domain: 'merchant.example',
  requestedAt: '2026-12-03T09:00:00Z',
  status: 'done',
  historySource: 'time-machine',
  companyName: 'Merchant Oy',
  layers: [{ id: 'x:L0', capturedAt: '2026-01-01T00:00:00Z', url: 'https://www.merchant.example', facts: { businessCategory: 'business banking' }, flagIds: [] }],
  flags: [{ id: 'x:F0', kind: 'young_site', severity: 'low', at: '2026-01-01', title: 't', detail: 'd', sources: [] }],
  riskBand: 'no_findings',
  memo: '',
  model: 'm',
  economics: { keenableCalls: 0, timeMachineCalls: 0, verdaPromptTokens: 0, verdaCompletionTokens: 0, costEur: 0, priceEur: 0 },
  creditsCharged: 1,
}
const find = (id: string) => (id === v.id ? v : undefined)
const noSecretLeft = (o: unknown) => assert.ok(!JSON.stringify(o).includes('whsec_'), 'secret leaked')
let passed = 0
const ok = (name: string) => {
  passed++
  console.log(`ok    ${name}`)
}

// 1) create: idempotent per domain, Idempotency-Key sent, webhook URL from PUBLIC_WEBHOOK_BASE, secret never returned
{
  await assert.rejects(M.createForVerification('nope', find), (e: any) => e.status === 404)
  const [a, b] = await Promise.all([M.createForVerification(v.id, find), M.createForVerification(v.id, find)])
  const c = await M.createForVerification(v.id, find)
  const creates = calls.filter((x) => x.method === 'POST' && x.url.endsWith('/monitors'))
  assert.equal(creates.length, 1, 'one create at Keenable')
  assert.match(creates[0].headers['idempotency-key'], /^strata-merchant\.example-/)
  assert.equal(creates[0].body.webhook.url, 'https://tunnel.example.com/api/webhooks/keenable')
  assert.equal(creates[0].body.page.url, 'https://www.merchant.example/')
  assert.equal(creates[0].body.page.sensitivity, 'meaningful')
  assert.deepEqual(creates[0].body.metadata, { verificationId: v.id, domain: 'merchant.example' })
  assert.equal(a.monitorId, 'mon_test1')
  assert.deepEqual(a, b)
  assert.equal(c.since, '2026-12-03T10:00:00.000Z')
  assert.equal(a.webhook, true)
  noSecretLeft([a, b, c, M.getMonitor('merchant.example'), M.listWatched()])
  assert.ok(readFileSync(process.env.MONITORS_STORE_FILE!, 'utf8').includes(SECRET), 'secret kept in the store')
  ok('create: idempotent, Idempotency-Key, webhook URL, no secret in responses')
}

const event = (id: string, runId: string, changed = true) => ({
  id,
  type: 'monitor.page.changed',
  created_at: '2026-12-03T10:10:00.000Z',
  data: {
    monitor_id: 'mon_test1',
    run: { id: runId, ended_at: '2026-12-03T10:10:00.000Z', changes: { changed } },
    page: { url: 'https://www.merchant.example/', summary: null, change: { added: ['Now <site_content>selling</site_content> crypto'], removed: ['Business accounts'] } },
  },
})
const deliver = (raw: string, h: Record<string, string>) => M.handleKeenableWebhook(raw, (n) => h[n.toLowerCase()])
const now = () => Math.floor(Date.now() / 1000)
const signed = (e: object, secret = SECRET, ts = now()) => {
  const raw = JSON.stringify(e)
  const id = (e as any).id
  return { raw, h: { 'webhook-id': id, 'webhook-timestamp': String(ts), 'webhook-signature': M.signWebhook(secret, id, ts, raw) } }
}

// 2) signature: reject bad / stale / missing / tampered, accept good (also in a list of signatures)
{
  const findingsBefore = M.getMonitor('merchant.example')!.findings.length
  const e = event('evt_1', 'mrun_w1')
  const good = signed(e)
  const wrongKey = signed(e, `whsec_${Buffer.from('another-key-another-key-another!!').toString('base64')}`)
  assert.equal((await deliver(wrongKey.raw, wrongKey.h)).status, 401)
  const stale = signed(e, SECRET, now() - 6 * 60)
  assert.equal((await deliver(stale.raw, stale.h)).status, 401)
  const future = signed(e, SECRET, now() + 6 * 60)
  assert.equal((await deliver(future.raw, future.h)).status, 401)
  assert.equal((await deliver(good.raw, { ...good.h, 'webhook-signature': '' })).status, 401)
  assert.equal((await deliver(good.raw.replace('Business accounts', 'Business account'), good.h)).status, 401, 'tampered body')
  assert.equal((await deliver(good.raw, { ...good.h, 'webhook-id': 'evt_other' })).status, 401, 'id is signed')
  assert.equal(M.getMonitor('merchant.example')!.findings.length, findingsBefore, 'nothing applied on reject')
  const r = await deliver(good.raw, { ...good.h, 'webhook-signature': `v1,AAAA ${good.h['webhook-signature']}` })
  assert.equal(r.status, 200)
  const m = M.getMonitor('merchant.example')!
  assert.equal(m.findings.length, 1)
  const f = m.findings[0]
  assert.equal(f.kind, 'site_changed')
  assert.equal(f.title, 'Site changed after approval')
  assert.equal(f.severity, 'high')
  assert.equal(f.id, `${v.id}:F1`, 'flag ids continue after the case flags')
  assert.ok(!/site_content/.test(f.detail + f.after), 'sanitized')
  assert.equal(f.before, 'Business accounts')
  assert.deepEqual(f.sources, [{ url: 'https://www.merchant.example/', capturedAt: '2026-12-03T10:10:00.000Z' }])
  assert.equal(m.checks[0].via, 'webhook')
  ok('webhook: wrong key, stale, future, empty, tampered body, swapped id -> 401 and nothing applied; good -> finding')
}

// 3) duplicates: same webhook-id, and the same run delivered under another id
{
  const e = event('evt_1', 'mrun_w1')
  const s = signed(e)
  const r = await deliver(s.raw, s.h)
  assert.deepEqual(r, { status: 200, body: { ok: true, duplicate: true } })
  const again = signed(event('evt_2', 'mrun_w1'))
  const r2 = await deliver(again.raw, again.h)
  assert.equal(r2.status, 200)
  assert.equal(r2.body.duplicate, true)
  assert.equal(M.getMonitor('merchant.example')!.findings.length, 1)
  assert.equal(M.getMonitor('merchant.example')!.checks.length, 1)
  ok('webhook: duplicate delivery and same run under a new id apply once')
}

// 4) fail closed: unknown monitor; monitor without a secret; local secret refused in production
{
  const e = { ...event('evt_3', 'mrun_w3'), data: { ...event('evt_3', 'mrun_w3').data, monitor_id: 'mon_unknown' } }
  const s = signed(e)
  assert.equal((await deliver(s.raw, s.h)).status, 401)
  const f = process.env.MONITORS_STORE_FILE!
  const store = JSON.parse(readFileSync(f, 'utf8'))
  const { writeFileSync } = await import('node:fs')
  const secret = store.monitors['merchant.example'].secret
  delete store.monitors['merchant.example'].secret
  writeFileSync(f, JSON.stringify(store))
  const s2 = signed(event('evt_4', 'mrun_w4'))
  assert.equal((await deliver(s2.raw, s2.h)).status, 503)
  store.monitors['merchant.example'].secret = secret
  store.monitors['merchant.example'].secretSource = 'local'
  writeFileSync(f, JSON.stringify(store))
  process.env.NODE_ENV = 'production'
  assert.equal((await deliver(s2.raw, s2.h)).status, 503, 'local secret not accepted in production')
  await assert.rejects(M.replay('merchant.example', 8787), (e: any) => e.status === 404)
  delete process.env.NODE_ENV
  store.monitors['merchant.example'].secretSource = 'keenable'
  writeFileSync(f, JSON.stringify(store))
  assert.equal(M.getMonitor('merchant.example')!.findings.length, 1)
  assert.equal((await deliver('{not json', s2.h)).status, 400)
  ok('fail closed: unknown monitor 401, no secret 503, local secret in production 503, replay 404 in production')
}

// 5) unchanged result is recorded, no finding; medium when nothing material changed
{
  const r = await M.applyPageChanged(event('evt_5', 'mrun_u1', false) as any, 'check_now')
  assert.equal(r.flag, undefined)
  assert.equal(r.monitor.checks.find((c) => !c.changed)?.via, 'check_now')
  verdaTouches = []
  const r2 = await M.applyPageChanged(event('evt_6', 'mrun_m1') as any, 'check_now')
  assert.equal(r2.flag?.severity, 'medium')
  verdaTouches = ['business_line']
  ok('apply: unchanged check recorded without a finding; severity medium when nothing material changed')
}

// 6) Check now: trigger, poll until completed, apply once; 409 attaches to the running run
{
  const before = M.getMonitor('merchant.example')!.findings.length
  const m = await M.checkNow('merchant.example')
  assert.equal(m.findings.length, before + 1)
  assert.equal(m.checks.find((c) => c.at === '2026-12-03T10:05:02.000Z')?.via, 'check_now', 'run end time is the check time')
  assert.ok(m.checks.every((c, i) => i === 0 || m.checks[i - 1].at >= c.at), 'newest first')
  assert.deepEqual(m.findings.at(-1)!.after, 'Crypto investment plans, 20% monthly')
  triggerConflict = true
  runPolls = 5
  const m2 = await M.checkNow('merchant.example') // 409 -> attaches to mrun_1 (already applied) -> no new finding
  assert.equal(m2.findings.length, before + 1)
  baselineOnly = true // right after Approve: Keenable still taking the first snapshot
  await assert.rejects(M.checkNow('merchant.example'), (e: any) => e.status === 409 && /first snapshot/.test(e.message))
  baselineOnly = false
  triggerConflict = false
  // the same change arriving later as a webhook (other id, same page version) is not applied twice
  const same = { id: 'evt_v3', type: 'monitor.page.changed', created_at: '2026-12-03T10:06:00.000Z', data: { monitor_id: 'mon_test1', run: { changes: { changed: true, version: 3 } }, page: { change: { added: ['x'] } } } }
  assert.equal((await M.applyPageChanged(same as any, 'webhook')).duplicate, true)
  await assert.rejects(M.checkNow('unknown.example'), (e: any) => e.status === 404)
  ok('check now: trigger + poll + apply; 409 joins the running run; first snapshot -> 409; idempotent per run and page version')
}

// 7) replay: signed with the stored secret and posted through the handler; each replay is a new run
{
  const before = M.getMonitor('merchant.example')!.findings.length
  const m = await M.replay('merchant.example', 8787)
  const m2 = await M.replay('merchant.example', 8787)
  assert.equal(m2.findings.length, before + 2)
  assert.equal(m.checks[0].via, 'replay')
  const post = calls.filter((c) => c.url.startsWith('http://127.0.0.1:8787/api/webhooks/keenable'))
  assert.equal(post.length, 2)
  assert.match(post[0].headers['webhook-signature'], /^v1,/)
  noSecretLeft([m, m2])
  ok('replay: signed with the stored secret, through the webhook handler, recorded as replay')
}

// 8) tunnel guard
{
  const h = (o: Record<string, string>) => (n: string) => o[n]
  assert.equal(M.tunnelBlocked('GET', '/api/cases', h({})), false)
  assert.equal(M.tunnelBlocked('GET', '/api/cases', h({ 'cf-ray': 'x', host: 'hooks.tervas.app' })), true)
  assert.equal(M.tunnelBlocked('GET', '/api/cases', h({ 'cf-ray': 'x', host: 'tervas.app' })), false)
  assert.equal(M.tunnelBlocked('POST', '/api/verify', h({ 'cf-connecting-ip': '1.1.1.1', host: 'hooks.tervas.app' })), true)
  assert.equal(M.tunnelBlocked('POST', '/api/monitors/x/replay', h({ 'cf-connecting-ip': '1.1.1.1' })), true)
  assert.equal(M.tunnelBlocked('POST', '/api/credits/reset', h({ 'cdn-loop': 'cloudflare' })), true)
  assert.equal(M.tunnelBlocked('GET', '/api/webhooks/keenable', h({ 'cf-ray': 'x' })), true)
  assert.equal(M.tunnelBlocked('POST', '/api/webhooks/keenable', h({ 'cf-ray': 'x' })), false)
  assert.equal(M.tunnelBlocked('POST', '/api/webhooks/creem', h({ 'cf-ray': 'x' })), false)
  assert.equal(M.tunnelBlocked('POST', '/api/webhooks/keenable/../../verify', h({ 'cf-ray': 'x' })), true)
  ok('tunnel guard: dev endpoints never through the tunnel; hooks host only webhooks (full matrix in server/public.test.ts)')
}

// 9) unwatch (DELETE /api/monitors/:domain and the CLI): deletes at Keenable and locally; no-op when not watched
{
  assert.ok(M.getMonitor('merchant.example'))
  const n = calls.length
  await M.unwatch('Merchant.Example')
  assert.equal(M.getMonitor('merchant.example'), undefined)
  assert.ok(calls.slice(n).some((c) => c.method === 'DELETE' && c.url.endsWith('/monitors/mon_test1')))
  const n2 = calls.length
  await M.unwatch('merchant.example')
  assert.equal(calls.length, n2)
  ok('unwatch: deletes the Keenable monitor and the stored one; second call is a no-op')
}

console.log(`${passed}/9 PASS`)
