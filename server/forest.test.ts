// Self-check: npx tsx server/forest.test.ts   (repo data for cases and runs; temp monitor, review and live-run stores)
// Forest groups, rings oldest first, ring severities for the shumbazs.com case, skipped error runs, watchlist alerts
// (dueBy = at + 72 h, stable ids), review flips status, 404 for an unknown id, and the SSE stream emits a new alert.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Hono } from 'hono'
import type { Flag, MerchantMonitor, Verification } from '../shared/contract.ts'
import { sharedIdsFor } from './network.ts'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const dir = mkdtempSync(join(tmpdir(), 'tervas-forest-'))
const liveDir = join(dir, 'verifications')
mkdirSync(liveDir)
Object.assign(process.env, {
  TERVAS_ROOT: repo,
  MONITORS_STORE_FILE: join(dir, 'monitors.json'),
  WATCH_REVIEWS_FILE: join(dir, 'watch-reviews.json'),
  TERVAS_VERIFICATIONS_DIR: liveDir,
  TERVAS_ENV_FILE: join(dir, 'no.env'),
  PUBLIC_WATCH_DOMAINS: 'example-live.com,example-error.com',
})

const CASE = 'v_holvi.com_202612030936'
const holvi = JSON.parse(readFileSync(join(repo, 'data', 'cases', `${CASE}.json`), 'utf8')) as Verification
const finding: Flag = {
  id: `${CASE}:F${holvi.flags.length}`,
  kind: 'site_changed',
  severity: 'high',
  at: '2026-12-04T09:00:00.000Z',
  title: 'Site changed after approval',
  detail: 'The homepage now offers crypto trading.',
  sources: [{ url: 'https://holvi.com/', capturedAt: '2026-12-04T09:00:00.000Z' }],
}
const monitor: MerchantMonitor = {
  domain: 'holvi.com',
  verificationId: CASE,
  monitorId: 'mon_test',
  url: 'https://holvi.com/',
  since: '2026-12-03T12:00:00.000Z',
  baselineAt: '2026-12-03T12:01:00.000Z',
  status: 'active',
  webhook: false,
  checks: [
    { at: '2026-12-04T09:00:00.000Z', changed: true, via: 'replay' },
    { at: '2026-12-03T18:00:00.000Z', changed: false, via: 'check_now' },
  ],
  findings: [finding],
}
writeFileSync(
  process.env.MONITORS_STORE_FILE!,
  JSON.stringify({ monitors: { 'holvi.com': { monitor, idempotencyKey: 'k', flagBase: holvi.flags.length, applied: [], context: {} } }, webhookIds: {}, pending: {} }),
)
// Persisted live runs: one finished (a 'case' tree), one errored (never drawn).
const liveDone: Verification = { ...holvi, id: 'v_example-live.com_202612041000', domain: 'example-live.com', layers: holvi.layers.map((l) => ({ ...l })), flags: [] }
const liveErr: Verification = { ...liveDone, id: 'v_example-error.com_202612041000', domain: 'example-error.com', status: 'error', error: 'Keenable failed' }
for (const v of [liveDone, liveErr]) writeFileSync(join(liveDir, `${v.id}.json`), JSON.stringify(v))

const { buildForest, getForest, ringsFor, _clearForestCache } = await import('./forest.ts')
const W = await import('./watchlist.ts')
const { monitorEvents } = await import('./monitors.ts')

let failed = 0
async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn()
    console.log(`ok    ${name}`)
  } catch (e) {
    failed++
    console.log(`FAIL  ${name}\n      ${(e as Error).message.split('\n').join('\n      ')}`)
  }
}

const forest = buildForest()
const byDomain = new Map(forest.trees.map((t) => [t.domain, t]))

await test('forest has trees in every group present in the repo data', () => {
  const groups = new Set(forest.trees.map((t) => t.group))
  for (const g of ['watching', 'case', 'warned', 'licensed', 'young_licensed']) assert.ok(groups.has(g as never), `no ${g} tree`)
  const counts = Object.fromEntries([...groups].map((g) => [g, forest.trees.filter((t) => t.group === g).length]))
  console.log(`      groups: ${JSON.stringify(counts)}, ${forest.trees.length} trees`)
})

await test('one tree per domain; priority watching > case > the rest', () => {
  assert.equal(byDomain.size, forest.trees.length)
  assert.equal(byDomain.get('holvi.com')?.group, 'watching') // holvi.com is also a frozen case and an evaluation run
  assert.equal(byDomain.get('shumbazs.com')?.group, 'case') // also in evidence/runs
  assert.equal(byDomain.get('shumbazs.com')?.verificationId, 'v_shumbazs.com_202612031019') // the frozen case, not a run
  assert.equal(byDomain.get('incard.com')?.group, 'young_licensed')
})

await test('persisted live runs: done -> case, error -> left out, private buyer runs never public', () => {
  assert.equal(byDomain.get('example-live.com')?.group, 'case')
  assert.ok(W.isShowcaseDomain('shumbazs.com'), 'frozen case is showcase')
  assert.equal(W.isShowcaseDomain('some-buyers-merchant.com'), false, 'a buyer merchant is private')
  assert.equal(byDomain.has('example-error.com'), false)
})

await test('rings oldest first, one per layer', () => {
  for (const t of forest.trees) {
    for (let i = 1; i < t.rings.length; i++) assert.ok(Date.parse(t.rings[i - 1].at) <= Date.parse(t.rings[i].at), `${t.domain} ring ${i}`)
  }
  assert.equal(byDomain.get('shumbazs.com')?.rings.length, 8)
})

await test('ring severities for v_shumbazs.com_202612031019', () => {
  const rings = byDomain.get('shumbazs.com')!.rings
  // layers: 2018 none; 2024-11 business_change high; 2026-06 business_change high; 07, 09 none;
  // 10-28 holds adverse media 11-21 (medium); 11-23 holds adverse media 11-26 (medium) and 11-30 (high); 12-01 policies (medium)
  assert.deepEqual(
    rings.map((r) => r.severity),
    [null, 'high', 'high', null, null, 'medium', 'high', 'medium'],
  )
  assert.equal(rings[1].at, '2024-11-03T21:24:31Z') // the business-change ring is not null
})

await test('topFlags: at most 3, most severe first; no verdict words', () => {
  for (const t of forest.trees) {
    assert.ok(t.topFlags.length <= 3)
    const rank = { high: 3, medium: 2, low: 1 }
    for (let i = 1; i < t.topFlags.length; i++) assert.ok(rank[t.topFlags[i - 1].severity] >= rank[t.topFlags[i].severity])
  }
  assert.doesNotMatch(JSON.stringify(forest.trees.map(({ group, riskBand }) => ({ group, riskBand }))), /fraud|scam|clean/i)
})

await test('watching tree: monitor summary, finding as a scar on the newest ring', () => {
  const t = byDomain.get('holvi.com')!
  assert.deepEqual(t.monitor, { since: monitor.since, lastCheckAt: '2026-12-04T09:00:00.000Z', openAlerts: 1 })
  assert.equal(t.rings.at(-1)?.severity, 'high')
  assert.equal(t.topFlags[0].title, 'Site changed after approval')
  // roots come from the newest evidence/network-*.json (none -> [])
  assert.deepEqual(t.sharedIds, sharedIdsFor('holvi.com'))
})

await test('ringsFor places a layerless flag before the first capture on the first ring', () => {
  const v = { ...holvi, flags: [{ ...finding, id: 'x:F99', kind: 'adverse_media', severity: 'low', at: '2000-01-01T00:00:00Z' } as Flag] }
  assert.equal(ringsFor(v)[0].severity, 'low')
})

await test('watchlist: alert from the finding, dueBy = at + 72 h, stable id', () => {
  const wl = W.getWatchlist()
  assert.equal(wl.merchants.length, 1)
  assert.equal(wl.alerts.length, 1)
  const a = wl.alerts[0]
  assert.equal(a.id, `al_${CASE}_F${holvi.flags.length}`)
  assert.equal(a.kind, 'site_changed')
  assert.equal(a.status, 'open')
  assert.equal(Date.parse(a.dueBy) - Date.parse(a.at), 72 * 3600 * 1000)
  assert.equal(a.dueBy, '2026-12-07T09:00:00.000Z')
  assert.equal(W.getWatchlist().alerts[0].id, a.id)
})

const app = new Hono()
app.get('/api/forest', (c) => c.json(getForest()))
app.get('/api/watchlist/events', W.handleWatchEvents)
app.post('/api/watchlist/alerts/:id/review', W.handleReview)

await test('review flips status; 404 for an unknown id; forest openAlerts follows', async () => {
  const id = W.listAlerts()[0].id
  const r = await app.request(`/api/watchlist/alerts/${id}/review`, { method: 'POST' })
  assert.equal(r.status, 200)
  assert.equal(((await r.json()) as { status: string }).status, 'reviewed')
  assert.equal(W.getWatchlist().alerts[0].status, 'reviewed')
  const again = await app.request(`/api/watchlist/alerts/${id}/review`, { method: 'POST' })
  assert.equal(again.status, 200)
  const missing = await app.request('/api/watchlist/alerts/al_nope/review', { method: 'POST' })
  assert.equal(missing.status, 404)
  _clearForestCache()
  const f = (await (await app.request('/api/forest')).json()) as { trees: { domain: string; monitor?: { openAlerts: number } }[] }
  assert.equal(f.trees.find((t) => t.domain === 'holvi.com')?.monitor?.openAlerts, 0)
})

await test('SSE: a new finding from monitors.ts reaches the stream as a WatchAlert', async () => {
  const ctrl = new AbortController()
  const res = await app.request('/api/watchlist/events', { signal: ctrl.signal })
  assert.match(res.headers.get('content-type') ?? '', /text\/event-stream/)
  const reader = res.body!.getReader()
  await new Promise((r) => setTimeout(r, 20))
  const f2: Flag = { ...finding, id: `${CASE}:F${holvi.flags.length + 1}`, at: '2026-12-04T10:00:00.000Z' }
  monitorEvents.emit('finding', { ...monitor, findings: [finding, f2] }, f2)
  let text = ''
  while (!text.includes('\n\n')) text += new TextDecoder().decode((await reader.read()).value)
  ctrl.abort()
  await reader.cancel().catch(() => undefined)
  const data = JSON.parse(text.split('\n').find((l) => l.startsWith('data: '))!.slice(6))
  assert.equal(data.id, `al_${CASE}_F${holvi.flags.length + 1}`)
  assert.equal(data.dueBy, '2026-12-07T10:00:00.000Z')
  assert.equal(monitorEvents.listenerCount('finding'), 0)
})

await test('SSE: a buyer\'s private merchant never reaches the public stream; a showcase one does', async () => {
  const ctrl = new AbortController()
  const res = await app.request('/api/watchlist/events', { signal: ctrl.signal })
  const reader = res.body!.getReader()
  await new Promise((r) => setTimeout(r, 20))
  const priv: Flag = { ...finding, id: 'v_some-buyers-merchant.com_202612041200:F1', at: '2026-12-04T11:00:00.000Z' }
  monitorEvents.emit('finding', { ...monitor, domain: 'some-buyers-merchant.com', verificationId: 'v_some-buyers-merchant.com_202612041200', findings: [priv] }, priv)
  const f3: Flag = { ...finding, id: `${CASE}:F${holvi.flags.length + 2}`, at: '2026-12-04T12:00:00.000Z' }
  monitorEvents.emit('finding', { ...monitor, findings: [finding, f3] }, f3)
  let text = ''
  while (!text.includes('\n\n')) text += new TextDecoder().decode((await reader.read()).value)
  ctrl.abort()
  await reader.cancel().catch(() => undefined)
  assert.ok(!text.includes('some-buyers-merchant.com'), 'private merchant leaked to the public stream')
  const data = JSON.parse(text.split('\n').find((l) => l.startsWith('data: '))!.slice(6))
  assert.equal(data.domain, 'holvi.com')
})

await test('SSE: at most SSE_PER_IP open streams per visitor through the tunnel', async () => {
  const hdr = { 'cf-connecting-ip': '203.0.113.9', 'cf-ray': 'x' }
  const ctrls = Array.from({ length: W.SSE_PER_IP }, () => new AbortController())
  const open = await Promise.all(ctrls.map((c) => app.request('/api/watchlist/events', { signal: c.signal, headers: hdr })))
  assert.ok(open.every((r) => r.status === 200))
  const extra = await app.request('/api/watchlist/events', { headers: hdr })
  assert.equal(extra.status, 429)
  for (const c of ctrls) c.abort()
  await Promise.all(open.map((r) => r.body?.cancel().catch(() => undefined)))
  await new Promise((r) => setTimeout(r, 20))
  const again = new AbortController()
  const ok = await app.request('/api/watchlist/events', { signal: again.signal, headers: hdr })
  assert.equal(ok.status, 200, 'slots are released when streams close')
  again.abort()
  await ok.body?.cancel().catch(() => undefined)
})

console.log(failed ? `FAIL ${failed}` : 'PASS')
process.exit(failed ? 1 : 0)
