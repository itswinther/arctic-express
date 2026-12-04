// Run: npx tsx web/src/lib/derive.test.ts   (no test framework; node:assert)
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CHECK_ORDER, type EvalFile, type Verification } from '../../../shared/contract.ts'
import { applyEvent } from './api.ts'
import { businessPhrase, checkRows, escalateWithoutAdverseMedia, latestEval, openingStory, proofSummary, riskBandLabel, youngControl } from './derive.ts'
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
  assert.equal(riskBandLabel('no_findings'), 'Nothing above low')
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
      if (r.flags.length === 0) {
        // no finding: Passed / No change seen (result passed), or Not checked (result review, never the Passed word)
        assert.ok(r.result === 'passed' || (r.result === 'review' && r.word === 'Not checked'), `${v.id} ${r.name} ${r.result} ${r.word}`)
        assert.equal(r.word === 'Passed' || r.word === 'No change seen' || r.word === 'Not applicable', r.result === 'passed')
        // captures agreeing with each other verify nothing: never "Passed" for the history comparisons
        if (['Business line', 'Address', 'Team page'].includes(r.name) || (r.name === 'Company name' && v.register?.status !== 'authorised'))
          assert.notEqual(r.word, 'Passed', `${v.id} ${r.name}`)
      } else assert.equal(r.result, r.flags.some((f) => f.severity === 'high') ? 'failed' : 'review')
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
    assert.equal(rows.find((r) => r.name === 'Business line')!.word, 'No change seen')
    assert.equal(rows.find((r) => r.name === 'Site age')!.word, 'Passed')
    assert.equal(rows.find((r) => r.name === 'Adverse media')!.result, 'review') // three low complaints
  }
})

test('checkRows: Passed only when verified (critic, shumbazs.com)', () => {
  const shumba = cases.find((c) => c.domain === 'shumbazs.com')
  if (!shumba) return
  const row = (v: Verification, n: string) => checkRows(v).find((r) => r.name === n)!
  // 2018 Chinese name vs "Shumba Capital Ltd" since 2026: not comparable, so not "same name across 8 captures"
  assert.deepEqual([row(shumba, 'Company name').word, row(shumba, 'Company name').message], ['Not checked', 'Names differ between captures, not compared'])
  // an address only in the 2018 capture: nothing to compare now
  assert.deepEqual([row(shumba, 'Address').word, row(shumba, 'Address').message], ['Not checked', 'No address on the site since 2024-11-03'])
  assert.deepEqual([row(shumba, 'Team page').word, row(shumba, 'Team page').message], ['Not checked', 'No team names on the site'])
  // the same name in every capture is "No change seen"; a register entry makes it "Passed"
  const same: Verification = { ...shumba, flags: [], layers: shumba.layers.filter((l) => l.facts.companyName === 'Shumba Capital Ltd') }
  assert.equal(row(same, 'Company name').word, 'No change seen')
  assert.equal(row(same, 'Company name').message, 'Same name across 6 captures')
  const reg: Verification = { ...same, register: { register: 'UK FCA Financial Services Register', jurisdiction: 'GB', status: 'authorised', summary: '', checkedAt: '', sources: [], entityName: 'Shumba Capital Ltd' } }
  assert.equal(row(reg, 'Company name').word, 'Passed')
  // a field in some captures only: "in k of n"
  const part: Verification = { ...same, layers: [...same.layers, { ...same.layers[0], id: 'x', capturedAt: '2026-12-02T00:00:00Z', facts: { businessCategory: 'crypto investment trading' } }] }
  assert.equal(row(part, 'Business line').message, 'Same business line across 7 captures')
  assert.equal(row(part, 'Company name').message, 'Same name in 6 of 7 captures')
})

test('checkRows: a placeholder site (no_business) is a Business line finding; Store policies do not apply', () => {
  const v = cases[0]
  const nb = { id: `${v.id}:F99`, kind: 'no_business' as const, severity: 'medium' as const, at: '2026-12-01T00:00:00Z', title: 'No operating business on the site today', detail: 'x', after: 'Domain for sale', sources: [] }
  const rows = checkRows({ ...v, flags: [nb] })
  const bl = rows.find((r) => r.name === 'Business line')!
  assert.equal(bl.result, 'review')
  assert.deepEqual(bl.flags.map((f) => f.kind), ['no_business'])
  assert.match(bl.message, /^2026-12-01 · No operating business on the site today$/)
  const sp = rows.find((r) => r.name === 'Store policies')!
  assert.deepEqual([sp.word, sp.message, sp.flags.length], ['Not applicable', 'No business site', 0])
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

test('proof: Escalate without adverse media, and the young-firm control (from the evidence files)', () => {
  const evidence = join(process.cwd(), 'evidence')
  const read = (f: string) => JSON.parse(readFileSync(join(evidence, f), 'utf8')) as EvalFile
  const files = (re: RegExp) => Object.fromEntries(readdirSync(evidence).filter((f) => re.test(f)).map((f) => [`../../../evidence/${f}`, read(f)]))
  const latest = latestEval(files(/^eval-.*\.json$/))
  const w = escalateWithoutAdverseMedia(latest)!
  console.log(`    ${w.file}: without adverse media ${w.warned.escalated}/${w.warned.total} warned, ${w.legitimate.escalated}/${w.legitimate.total} legitimate (${w.legitimate.domains.join(', ')})`)
  assert.ok(w.warned.escalated <= proofSummary(latest, cases).warned.escalated)
  assert.ok(w.legitimate.escalated <= proofSummary(latest, cases).legitimate.escalated)
  const c = youngControl(files(/^control-.*\.json$/))
  if (c) {
    console.log(`    ${c.file}: ${c.escalated}/${c.total} young legitimate escalated, ${c.onAgeAlone.length} on site age alone`)
    assert.ok(c.onAgeAlone.length <= c.escalated)
  }
  assert.equal(escalateWithoutAdverseMedia(null), null)
})

console.log(`\n${passed} tests passed`)
