// GET /api/sweep/sample and /api/sweep/sample.csv (train round 2026-12-04): a public sample of the Portfolio Sweep
// deliverable, built from files only. The firms are the rows of the evaluation file SAMPLE_EVAL_FILE (63 firms: UK FCA
// warning list + licensed); each row's full record is the run that row names in evidence/runs/ (finished and complete),
// else the newest finished, complete run of that domain there (same rule as server/forest.ts). A firm with neither is
// left out and counted, never shown as "no findings". Bands only, never a verdict on a firm.
// Cached in memory; rebuilt when the evaluation file or any run file changes.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  SWEEP_SAMPLE_CSV_COLUMNS,
  type EvalFile,
  type Flag,
  type RiskBand,
  type Severity,
  type SweepSample,
  type SweepSampleRow,
  type Verification,
} from '../shared/contract.ts'
import { scrubVerification } from './sanitize.ts'

export const SAMPLE_EVAL_FILE = 'eval-202612031100.json'

const root = () => process.env.TERVAS_ROOT ?? process.cwd()
const evalPath = () => join(root(), 'evidence', SAMPLE_EVAL_FILE)
const runsDir = () => join(root(), 'evidence', 'runs')

const RANK: Record<Severity, number> = { high: 3, medium: 2, low: 1 }
const BAND_ORDER: RiskBand[] = ['escalate', 'review', 'no_findings']
export const SAMPLE_BAND_LABEL: Record<RiskBand, string> = { escalate: 'Escalate', review: 'Review', no_findings: 'Nothing above low' }
const ms = (iso: string | undefined) => (iso ? Date.parse(iso) || 0 : 0)

function readJson<T>(file: string): T | undefined {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T
  } catch {
    return undefined
  }
}

function runFiles(): string[] {
  if (!existsSync(runsDir())) return []
  return readdirSync(runsDir())
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => join(runsDir(), f))
}

const finished = (v: Verification | undefined): v is Verification => !!v && v.status === 'done' && Array.isArray(v.layers) && Array.isArray(v.flags)
const complete = (v: Verification) => !v.incomplete?.length
const runTime = (v: Verification) => v.completedAt ?? v.requestedAt ?? ''

/** Words the sample never puts on a row (owner rule: no verdict on a named firm). Third-party titles keep them only in
 *  the full record, attributed to their source. */
const VERDICT_WORDS = /fraud|scam|clean/i

/** The row's wording of a finding: the record's title, except that a "(source host)" tail naming a scam-watch site is
 *  dropped (the host stays in the record's sources) and a scam-watch or fraud-allegation title reads as what it is,
 *  a watchdog site's mention. */
export function rowTitle(f: Pick<Flag, 'title' | 'kind'>): string {
  let t = f.title.trim()
  const host = t.match(/\s*\(([^)]*)\)$/)
  if (host && VERDICT_WORDS.test(host[1])) t = t.slice(0, host.index).trim()
  if (/^(fraud allegation|scam-watch mention)/i.test(t)) t = 'Watchdog site mention'
  if (VERDICT_WORDS.test(t) || !t) t = f.kind === 'adverse_media' ? 'Adverse media' : 'Finding'
  return t
}

/** Top 1-2: most severe first, then the newest (same rule as the forest's topFlags). */
function topFindings(flags: Flag[]): SweepSampleRow['topFindings'] {
  return [...flags]
    .sort((a, b) => RANK[b.severity] - RANK[a.severity] || ms(b.at) - ms(a.at))
    .slice(0, 2)
    .map((f) => ({ title: rowTitle(f), at: f.at, severity: f.severity }))
}

export function buildSweepSample(now: Date = new Date()): SweepSample {
  const ev = readJson<EvalFile>(evalPath())
  if (!ev || !Array.isArray(ev.rows)) throw new Error(`evaluation file missing or unreadable: evidence/${SAMPLE_EVAL_FILE}`)
  const runs = runFiles()
    .map((f) => readJson<Verification>(f))
    .filter(finished)
    .filter(complete)
  const byId = new Map(runs.map((v) => [v.id, v]))
  const newest = new Map<string, Verification>()
  for (const v of runs) {
    const cur = newest.get(v.domain)
    if (!cur || runTime(v) > runTime(cur)) newest.set(v.domain, v)
  }

  const rows: SweepSampleRow[] = []
  const leftOut: SweepSample['leftOut'] = []
  for (const r of ev.rows) {
    if (r.error || r.incomplete?.length) {
      leftOut.push({ domain: r.domain, reason: r.error ? `the check failed: ${r.error}` : 'part of the check could not be completed' })
      continue
    }
    const raw = (r.verificationId ? byId.get(r.verificationId) : undefined) ?? newest.get(r.domain)
    if (!raw) {
      leftOut.push({ domain: r.domain, reason: 'no finished, complete record of this check in evidence/runs' })
      continue
    }
    const v = scrubVerification(structuredClone(raw))
    const counts: Record<Severity, number> = { high: 0, medium: 0, low: 0 }
    for (const f of v.flags) counts[f.severity]++
    const layers = [...v.layers].sort((a, b) => ms(a.capturedAt) - ms(b.capturedAt))
    rows.push({
      rank: 0,
      domain: v.domain,
      ...(v.companyName && !VERDICT_WORDS.test(v.companyName) ? { companyName: v.companyName } : {}),
      verificationId: v.id,
      riskBand: v.riskBand,
      label: r.label,
      labelSource: r.labelSource,
      ...(v.firstSeenAt ?? layers[0]?.capturedAt ? { firstSeenAt: v.firstSeenAt ?? layers[0].capturedAt } : {}),
      captures: v.layers.length,
      checkedAt: runTime(v),
      flagCounts: counts,
      topFindings: topFindings(v.flags),
      memo: v.memo ?? '',
      model: v.model ?? '',
      // the full dated record, oldest finding first; captured layers are not needed for the memo view
      flags: [...v.flags].sort((a, b) => ms(a.at) - ms(b.at)),
    })
  }

  // Escalate, then Review, then nothing above low; within a band: more high, then more medium, then more low findings.
  rows.sort(
    (a, b) =>
      BAND_ORDER.indexOf(a.riskBand) - BAND_ORDER.indexOf(b.riskBand) ||
      b.flagCounts.high - a.flagCounts.high ||
      b.flagCounts.medium - a.flagCounts.medium ||
      b.flagCounts.low - a.flagCounts.low ||
      a.domain.localeCompare(b.domain),
  )
  rows.forEach((r, i) => (r.rank = i + 1))
  // Licensed firms are not on any public warning list: on this public page their names are withheld (judge 4: a named
  // licensed firm under "Escalate" reads as a verdict on it). The record stays complete in evidence/runs for the jury.
  let k = 0
  for (const [i, r] of rows.entries()) if (r.label === 'legitimate') rows[i] = withheld(r, ++k)

  const counts: Record<RiskBand, number> = { escalate: 0, review: 0, no_findings: 0 }
  for (const r of rows) counts[r.riskBand]++
  return {
    generatedAt: now.toISOString(),
    evaluation: {
      file: `evidence/${SAMPLE_EVAL_FILE}`,
      startedAt: ev.startedAt,
      ...(ev.finishedAt ? { finishedAt: ev.finishedAt } : {}),
      firms: ev.rows.length,
      warned: ev.rows.filter((r) => r.label === 'regulator_warning').length,
      licensed: ev.rows.filter((r) => r.label === 'legitimate').length,
    },
    counts,
    leftOut,
    rows,
  }
}

/** A licensed firm's row with its name, domain and sources withheld; findings and memo keep their dates and wording. */
export function withheld(r: SweepSampleRow, k: number): SweepSampleRow {
  const alias = `Licensed firm ${k}`
  const names = [r.domain, r.domain.replace(/^www\./, ''), r.companyName, r.domain.split('.')[0]]
    .filter((n): n is string => !!n && n.length >= 3)
    .sort((a, b) => b.length - a.length)
  const esc = (n: string) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(names.map(esc).join('|'), 'gi')
  const out = JSON.parse(JSON.stringify(r).replace(re, alias)) as SweepSampleRow
  out.domain = alias
  delete out.companyName
  delete out.labelSource
  out.verificationId = `withheld-${k}`
  out.flags = out.flags.map((f) => ({ ...f, sources: [] }))
  return out
}

// ---------- CSV ----------

/** One cell: quoted when needed; a leading = + - @ is defused so a spreadsheet never runs it as a formula. */
function cell(v: string | number): string {
  const s0 = String(v)
  const s = /^[=+\-@\t\r]/.test(s0) ? `'${s0}` : s0
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function sweepSampleCsv(s: SweepSample): string {
  const lines = [SWEEP_SAMPLE_CSV_COLUMNS.join(',')]
  for (const r of s.rows) {
    const [f1, f2] = r.topFindings
    lines.push(
      [
        r.rank,
        r.domain,
        r.companyName ?? '',
        SAMPLE_BAND_LABEL[r.riskBand],
        f1?.title ?? '',
        f1?.at.slice(0, 10) ?? '',
        f2?.title ?? '',
        f2?.at.slice(0, 10) ?? '',
        r.flagCounts.high,
        r.flagCounts.medium,
        r.flagCounts.low,
        r.firstSeenAt?.slice(0, 10) ?? '',
        r.captures,
        r.checkedAt.slice(0, 10),
        r.verificationId,
        r.label === 'regulator_warning' ? 'UK FCA warning list' : 'Licensed',
      ]
        .map(cell)
        .join(','),
    )
  }
  return lines.join('\r\n') + '\r\n'
}

// ---------- cache ----------

/** Names, sizes and modification times of the evaluation file and every run file. */
function signature(): string {
  const parts: string[] = []
  for (const f of [evalPath(), ...runFiles()]) {
    try {
      const st = statSync(f)
      parts.push(`${f}:${st.size}:${st.mtimeMs}`)
    } catch {
      parts.push(`${f}:-`)
    }
  }
  return parts.join('|')
}

let cache: { sig: string; sample: SweepSample; csv: string } | undefined

function cached(): { sample: SweepSample; csv: string } {
  const sig = signature()
  if (cache && cache.sig === sig) return cache
  const sample = buildSweepSample()
  cache = { sig, sample, csv: sweepSampleCsv(sample) }
  return cache
}

export const getSweepSample = (): SweepSample => cached().sample
export const getSweepSampleCsv = (): string => cached().csv

/** Tests only. */
export function _clearSweepSampleCache(): void {
  cache = undefined
}
