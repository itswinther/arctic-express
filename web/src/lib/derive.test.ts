// Run: npx tsx web/src/lib/derive.test.ts   (no test framework; node:assert)
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CHECK_ORDER, type EvalFile, type Verification } from '../../../shared/contract.ts'
import { applyEvent } from './api.ts'
import { businessPhrase, checkRows, latestEval, openingStory, proofSummary, riskBandLabel } from './derive.ts'
import { fmtCount, fmtDate, fmtMonthYear } from './format.ts'

const dir = join(process.cwd(), 'data', 'cases')
const cases: Verification[] = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
let passed = 0
const test = (name: string, fn: () => void) => {
  fn()
  passed++
  console.log(`ok  ${name}`)
}

test('format', () => {
  assert.equal(fmtDate('2021-03-04T00:07:16Z'), '2021-03-04')
  assert.equal(fmtMonthYear('2021-03-04T00:07:16Z'), 'March 2021')
  assert.equal(fmtCount(1, 'capture'), '1 capture')
  assert.equal(fmtCount(1204, 'capture'), '1,204 captures')
  assert.equal(riskBandLabel('no_findings'), 'No findings')
  assert.equal(businessPhrase('crypto exchange'), 'a crypto exchange')
  assert.equal(businessPhrase('furniture retail'), 'a furniture retail business')
  assert.equal(businessPhrase('investment platform'), 'an investment platform')
})

test(`checkRows on all ${cases.length} frozen cases`, () => {
  for (const v of cases) {
    const rows = checkRows(v)
    assert.deepEqual(rows.map((r) => r.name), CHECK_ORDER, v.id)
    for (const r of rows) {
      assert.notEqual(r.result, 'pending', `${v.id} ${r.name} pending on a finished case`)
      assert.ok(r.message.length > 0)
      if (r.flags.length === 0) assert.equal(r.result, 'passed')
      else assert.equal(r.result, r.flags.some((f) => f.severity === 'high') ? 'failed' : 'review')
      for (let i = 1; i < r.flags.length; i++) {
        const rank = { high: 3, medium: 2, low: 1 }
        assert.ok(rank[r.flags[i - 1].severity] >= rank[r.flags[i].severity], 'strongest first')
      }
    }
    // every flag lands in exactly one row
    assert.equal(rows.reduce((a, r) => a + r.flags.length, 0), v.flags.length, v.id)
    // a warned case with a high flag has a Failed check; risk band agrees
    if (v.riskBand === 'escalate') assert.ok(rows.some((r) => r.result === 'failed'), v.id)
  }
  const holvi = cases.find((c) => c.domain === 'holvi.com')
  if (holvi) {
    const rows = checkRows(holvi)
    assert.equal(rows.find((r) => r.name === 'Business line')!.result, 'passed')
    assert.equal(rows.find((r) => r.name === 'Adverse media')!.result, 'review') // three low complaints
  }
})

test('checkRows: row message is date-first and short (finding #5)', () => {
  for (const v of cases) for (const r of checkRows(v)) if (r.flags.length) assert.match(r.message, /^\d{4}-\d{2}-\d{2} · /, `${v.id} ${r.name}`)
  const shumba = cases.find((c) => c.domain === 'shumbazs.com')
  if (shumba) {
    const bl = checkRows(shumba).find((r) => r.name === 'Business line')!
    assert.equal(bl.message, '2024-11-03 · MBA education → domain for sale · +1 more')
  }
  for (const v of cases) for (const r of checkRows(v)) if (r.flags.length) console.log(`    ${v.domain} ${r.name}: ${r.message}`)
})

test('checkRows while running: checksDone flips a check before its step group ends', () => {
  const v = cases[0]
  const live: Verification = { ...v, status: 'running', flags: [] }
  const rows = checkRows(live, { running: true, reached: ['history'], checksDone: ['Site age'] })
  assert.equal(rows.find((r) => r.name === 'Site age')!.result, 'passed')
  assert.equal(rows.find((r) => r.name === 'Address')!.result, 'pending')
})

test('checkRows while running: pending until reached, flags show immediately', () => {
  const v = cases.find((c) => c.flags.some((f) => f.kind === 'adverse_media'))!
  const live: Verification = { ...v, status: 'running', flags: [] }
  const r0 = checkRows(live, { running: true, reached: ['history', 'extract'] })
  assert.ok(r0.every((r) => r.result === 'pending'))
  const withFlag = { ...live, flags: v.flags.filter((f) => f.kind === 'adverse_media') }
  const r1 = checkRows(withFlag, { running: true, reached: ['history', 'extract', 'compare', 'adverse_media'] })
  assert.equal(r1.find((r) => r.name === 'Business line')!.result, 'passed')
  assert.notEqual(r1.find((r) => r.name === 'Adverse media')!.result, 'pending')
  const errored = { ...live, status: 'error' as const }
  assert.ok(checkRows(errored).every((r) => r.result === 'pending'), 'a failed run never shows Passed')
})

test('checkRows: an incomplete check is Review, never Passed', () => {
  const v = cases.find((c) => c.domain === 'holvi.com') ?? cases[0]
  const gap: Verification = { ...v, flags: [], incomplete: [{ step: 'extract', check: 'Address', message: 'Verda 429' }, { step: 'adverse_media', message: 'Keenable 503' }] }
  const rows = checkRows(gap)
  assert.equal(rows.find((r) => r.name === 'Address')!.result, 'review')
  assert.equal(rows.find((r) => r.name === 'Adverse media')!.result, 'review')
  assert.equal(rows.find((r) => r.name === 'Business line')!.result, 'passed')
})

test('applyEvent assembles a live verification', () => {
  const v = cases[0]
  let live: Verification = { ...v, layers: [], flags: [], status: 'running' }
  for (const [i, l] of v.layers.entries()) live = applyEvent(live, { verificationId: v.id, seq: i, at: l.capturedAt, step: 'extract', message: '', layer: { ...l, flagIds: [] } })
  for (const [i, f] of v.flags.entries()) live = applyEvent(live, { verificationId: v.id, seq: 100 + i, at: f.at, step: 'compare', message: '', flag: f })
  live = applyEvent(live, { verificationId: v.id, seq: 999, at: '', step: 'compare', message: '', flag: v.flags[0] }) // duplicate ignored
  assert.equal(live.layers.length, v.layers.length)
  assert.equal(live.flags.length, v.flags.length)
  assert.equal(live.firstSeenAt, v.layers[0]?.capturedAt)
})

test('openingStory', () => {
  const s = openingStory(cases)
  assert.ok(s, 'a story exists')
  console.log(`    opening: [${s!.kind}] ${s!.sentence}  |  ${s!.supportLine}  (${s!.caseId})`)
  assert.ok(cases.find((c) => c.id === s!.caseId)!.label === 'regulator_warning')
  assert.ok(!/undefined|NaN|\bnull\b/.test(s!.sentence + s!.supportLine))
  // every warned case, alone, gives a natural sentence
  for (const v of cases) {
    const one = openingStory([v])
    if (v.label !== 'regulator_warning') {
      assert.equal(one, null, `${v.id} is not regulator-warned`)
      continue
    }
    assert.ok(one, v.id)
    assert.ok(!/undefined|NaN|\bnull\b/.test(one!.sentence), one!.sentence)
    console.log(`    ${v.domain}: [${one!.kind}] ${one!.sentence}`)
  }
  assert.equal(openingStory([]), null)
})

test('proofSummary', () => {
  const fromCases = proofSummary(null, cases)
  assert.equal(fromCases.source, 'cases')
  const warned = cases.filter((c) => c.label === 'regulator_warning').length
  assert.equal(fromCases.warned.total, warned)
  console.log(`    cases: ${fromCases.sentence}`)
  const ev: EvalFile = {
    startedAt: '2026-12-03T12:00:00Z',
    finishedAt: '2026-12-03T13:00:00Z',
    rows: [
      { domain: 'a.com', label: 'regulator_warning', labelSource: 'x', riskBand: 'escalate', flags: [], captures: 3 },
      { domain: 'b.com', label: 'regulator_warning', labelSource: 'x', riskBand: 'no_findings', flags: [], captures: 3 },
      { domain: 'c.com', label: 'regulator_warning', labelSource: 'x', flags: [], captures: 0, error: 'Keenable 503' },
      { domain: 'd.com', label: 'legitimate', labelSource: 'x', riskBand: 'review', flags: [], captures: 20 },
      { domain: 'e.com', label: 'legitimate', labelSource: 'x', riskBand: 'no_findings', flags: [], captures: 20 },
      { domain: 'f.com', label: 'legitimate', labelSource: 'x', riskBand: 'review', flags: [], captures: 4, incomplete: [{ step: 'history', message: '429' }] },
    ],
  }
  const p = proofSummary(ev, cases)
  assert.equal(p.source, 'evaluation')
  assert.deepEqual(p.warned, { escalated: 1, raised: 1, total: 2 })
  assert.deepEqual(p.legitimate, { escalated: 0, raised: 1, total: 2 })
  assert.equal(p.errors, 1)
  assert.equal(p.incomplete, 1, 'an incomplete run is left out of both counts')
  assert.equal(p.rows.length, 6)
  assert.equal(p.sentence, '1 of 2 regulator-warned firms were escalated for review. 0 of 2 legitimate fintechs were.')
  const latest = latestEval({ '../../../evidence/eval-202612031200.json': ev, '../../../evidence/eval-202612031300.json': { startedAt: 'x', rows: [] } })
  assert.equal(latest, ev, 'prefers the newest finished file')
  assert.equal(proofSummary(latest, cases).file, 'evidence/eval-202612031200.json')
})

console.log(`\n${passed} tests passed`)
