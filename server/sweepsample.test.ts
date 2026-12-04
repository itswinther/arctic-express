// Self-check: npx tsx server/sweepsample.test.ts   (repo data: evidence/eval-202612031100.json and evidence/runs/)
// The public Sweep sample: band counts equal the evaluation file's, ranking Escalate > Review > the rest, every firm
// either a row or counted as left out, CSV header + one line per row, no verdict words on any row, and the two routes.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Hono } from 'hono'
import { SWEEP_SAMPLE_CSV_COLUMNS, type EvalFile, type RiskBand, type SweepSample } from '../shared/contract.ts'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const dir = mkdtempSync(join(tmpdir(), 'tervas-sweepsample-'))
Object.assign(process.env, { TERVAS_ROOT: repo, TERVAS_ENV_FILE: join(dir, 'no.env'), MONITORS_STORE_FILE: join(dir, 'monitors.json') })
const { SAMPLE_EVAL_FILE, buildSweepSample, getSweepSample, getSweepSampleCsv, rowTitle, sweepSampleCsv, _clearSweepSampleCache } = await import('./sweepsample.ts')
const ev = JSON.parse(readFileSync(join(repo, 'evidence', SAMPLE_EVAL_FILE), 'utf8')) as EvalFile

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

const s = buildSweepSample()

await test('every firm of the evaluation is a row or counted as left out', () => {
  assert.equal(s.evaluation.firms, ev.rows.length)
  assert.equal(s.rows.length + s.leftOut.length, ev.rows.length)
  assert.equal(s.evaluation.warned, ev.rows.filter((r) => r.label === 'regulator_warning').length)
  assert.equal(s.evaluation.licensed, ev.rows.filter((r) => r.label === 'legitimate').length)
  assert.equal(s.evaluation.warned + s.evaluation.licensed, s.evaluation.firms)
  assert.equal(new Set(s.rows.map((r) => r.domain)).size, s.rows.length, 'one row per firm')
})

await test('band counts match the evaluation file', () => {
  const expected: Record<RiskBand, number> = { escalate: 0, review: 0, no_findings: 0 }
  const left = new Set(s.leftOut.map((l) => l.domain))
  for (const r of ev.rows) if (!left.has(r.domain) && r.riskBand) expected[r.riskBand]++
  assert.deepEqual(s.counts, expected)
  assert.equal(s.counts.escalate + s.counts.review + s.counts.no_findings, s.rows.length)
  for (const r of s.rows.filter((x) => x.label === 'regulator_warning')) assert.equal(r.riskBand, ev.rows.find((e) => e.domain === r.domain)?.riskBand, `${r.domain} band`)
  console.log(`      counts: ${JSON.stringify(s.counts)}, left out ${s.leftOut.length}, firms ${s.evaluation.firms} (${s.evaluation.warned} warned, ${s.evaluation.licensed} licensed)`)
})

await test('ranked Escalate > Review > nothing above low; ranks 1..n', () => {
  const order: RiskBand[] = ['escalate', 'review', 'no_findings']
  for (let i = 1; i < s.rows.length; i++) assert.ok(order.indexOf(s.rows[i - 1].riskBand) <= order.indexOf(s.rows[i].riskBand), `row ${i}`)
  assert.deepEqual(
    s.rows.map((r) => r.rank),
    s.rows.map((_, i) => i + 1),
  )
})

await test('each row: its run in evidence/runs, 1-2 dated top findings, most severe first', () => {
  const rank = { high: 3, medium: 2, low: 1 }
  for (const r of s.rows.filter((x) => x.label === 'regulator_warning')) {
    const run = JSON.parse(readFileSync(join(repo, 'evidence', 'runs', `${r.verificationId}.json`), 'utf8')) as { domain: string; flags: unknown[]; status: string }
    assert.equal(run.domain, r.domain)
    assert.equal(run.status, 'done')
    assert.equal(r.flags.length, run.flags.length, `${r.domain} keeps every finding`)
    assert.ok(r.topFindings.length <= 2)
    if (r.riskBand !== 'no_findings') assert.ok(r.topFindings.length >= 1, `${r.domain} has a finding`)
    for (const f of r.topFindings) assert.ok(Number.isFinite(Date.parse(f.at)), `${r.domain} finding date`)
    if (r.topFindings.length === 2) assert.ok(rank[r.topFindings[0].severity] >= rank[r.topFindings[1].severity])
  }
})

await test('licensed firms: name, domain, run id and sources withheld on the public page', () => {
  const lic = s.rows.filter((r) => r.label === 'legitimate')
  assert.equal(lic.length, ev.rows.filter((r) => r.label === 'legitimate').length)
  for (const [i, r] of lic.entries()) {
    const real = ev.rows.filter((e) => e.label === 'legitimate')
    assert.match(r.domain, /^Licensed firm \d+$/)
    assert.equal(r.companyName, undefined)
    assert.ok(r.verificationId.startsWith('withheld-'))
    assert.ok(r.flags.every((f) => f.sources.length === 0))
    for (const e of real) assert.ok(!JSON.stringify(r).toLowerCase().includes(e.domain.toLowerCase()), `row ${i} leaks ${e.domain}`)
  }
})

await test('no row text contains fraud/scam/clean', () => {
  for (const r of s.rows) {
    const text = [r.domain, r.companyName ?? '', r.riskBand, ...r.topFindings.map((f) => f.title)].join(' ')
    assert.doesNotMatch(text, /fraud|scam|clean/i, r.domain)
  }
  assert.doesNotMatch(sweepSampleCsv(s), /fraud|scam|clean/i)
  assert.equal(rowTitle({ title: 'Fraud allegation (scamadviser.com)', kind: 'adverse_media' }), 'Watchdog site mention')
  assert.equal(rowTitle({ title: 'Regulator warning reported (scammers.com)', kind: 'adverse_media' }), 'Regulator warning reported')
  assert.equal(rowTitle({ title: 'Regulator warning (fca.org.uk)', kind: 'adverse_media' }), 'Regulator warning (fca.org.uk)')
})

await test('CSV: header + one line per row', () => {
  const lines = sweepSampleCsv(s).trimEnd().split('\r\n')
  assert.equal(lines[0], SWEEP_SAMPLE_CSV_COLUMNS.join(','))
  assert.equal(lines.length, s.rows.length + 1)
  assert.match(lines[1], /^1,/)
  assert.match(lines[1], /,Escalate,/)
})

const app = new Hono()
app.get('/api/sweep/sample', (c) => c.json(getSweepSample()))
app.get('/api/sweep/sample.csv', (c) => c.body(getSweepSampleCsv(), 200, { 'content-type': 'text/csv; charset=utf-8' }))

await test('routes: JSON and CSV, cached until a file changes', async () => {
  _clearSweepSampleCache()
  const j = (await (await app.request('/api/sweep/sample')).json()) as SweepSample
  assert.deepEqual(j.counts, s.counts)
  assert.equal(getSweepSample(), getSweepSample(), 'second read comes from the cache')
  const r = await app.request('/api/sweep/sample.csv')
  assert.match(r.headers.get('content-type') ?? '', /text\/csv/)
  assert.equal((await r.text()).trimEnd().split('\r\n').length, s.rows.length + 1)
})

await test('public through the tunnel (PUBLIC_GET)', async () => {
  const { tunnelBlocked } = await import('./monitors.ts')
  const via = (n: string) => (n === 'cf-connecting-ip' ? '203.0.113.9' : n === 'host' ? 'tervas.app' : undefined)
  assert.equal(tunnelBlocked('GET', '/api/sweep/sample', via), false)
  assert.equal(tunnelBlocked('GET', '/api/sweep/sample.csv', via), false)
  assert.equal(tunnelBlocked('GET', '/api/sweep/sample/x', via), true)
})

console.log(failed ? `FAIL ${failed}` : 'PASS')
process.exit(failed ? 1 : 0)
