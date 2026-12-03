// UI <-> logic derivations (shared/contract.ts `Derivations`). Screens import these and never re-derive.
// All copy that carries meaning (counts, dates, labels) is formatted here once.
import {
  CHECK_ORDER,
  type AgentStep,
  type CheckName,
  type CheckResult,
  type CheckRow,
  type Derivations,
  type EvalFile,
  type EvalRow,
  type Flag,
  type FlagKind,
  type OpeningStory,
  type ProofSummary,
  type RiskBand,
  type Severity,
  type Verification,
} from '../../../shared/contract.ts'
import { daysBetween, fmtCount, fmtDate, fmtMonthYear, fmtYear } from './format.ts'

// ---------- shared helpers ----------

const SEV_RANK: Record<Severity, number> = { high: 3, medium: 2, low: 1 }

/** Strongest first: severity, then earliest seen, then id (stable). */
export function byStrength(a: Flag, b: Flag): number {
  return SEV_RANK[b.severity] - SEV_RANK[a.severity] || a.at.localeCompare(b.at) || a.id.localeCompare(b.id)
}

export function riskBandLabel(b: RiskBand): 'No findings' | 'Review' | 'Escalate' {
  return b === 'escalate' ? 'Escalate' : b === 'review' ? 'Review' : 'No findings'
}

// ---------- checks (working view) ----------

/** Which flag kinds feed which check (brief section 5). */
export const CHECK_KINDS: Record<CheckName, FlagKind[]> = {
  'Site age': ['young_site', 'no_history'],
  'Business line': ['business_change'],
  'Company name': ['name_change'],
  Address: ['address_change'],
  'Team page': ['team_removed'],
  'Adverse media': ['adverse_media'],
  'Store policies': ['policies_missing'],
}

/** The pipeline step after which a check with no flag can be called passed (server/pipeline.ts order). */
const DECIDED_AFTER: Record<CheckName, AgentStep[]> = {
  'Site age': ['adverse_media', 'memo', 'charge', 'done'],
  'Business line': ['adverse_media', 'memo', 'charge', 'done'],
  'Company name': ['adverse_media', 'memo', 'charge', 'done'],
  Address: ['adverse_media', 'memo', 'charge', 'done'],
  'Team page': ['adverse_media', 'memo', 'charge', 'done'],
  'Store policies': ['adverse_media', 'memo', 'charge', 'done'],
  'Adverse media': ['memo', 'charge', 'done'],
}

function passedLine(name: CheckName, v: Verification): string {
  const n = v.layers.length
  const across = n > 1 ? `across ${fmtCount(n, 'capture')}` : n === 1 ? 'in the one capture' : 'in the captures'
  switch (name) {
    case 'Site age': {
      if (!v.firstSeenAt) return 'Site age could not be read'
      const days = daysBetween(v.firstSeenAt, v.completedAt ?? v.requestedAt)
      const years = Math.floor(days / 365.25)
      return years >= 1 ? `First captured ${fmtDate(v.firstSeenAt)}, ${fmtCount(years, 'year')} of history` : `First captured ${fmtDate(v.firstSeenAt)}`
    }
    case 'Business line':
      return `Same business line ${across}`
    case 'Company name':
      return `Same company name ${across}`
    case 'Address':
      return `No address change ${across}`
    case 'Team page':
      return `No team names removed ${across}`
    case 'Adverse media':
      return 'No adverse media or regulator warnings found'
    case 'Store policies':
      return 'Terms, Privacy Policy and pricing found'
  }
}

export function checkRows(v: Verification, opts?: { running?: boolean; reached?: AgentStep[] }): CheckRow[] {
  const running = opts?.running ?? v.status === 'running'
  const stopped = v.status === 'error'
  const reached = opts?.reached
  return CHECK_ORDER.map((name) => {
    const flags = v.flags.filter((f) => CHECK_KINDS[name].includes(f.kind)).sort(byStrength)
    if (flags.length) {
      const top = flags[0]
      const result: CheckResult = flags.some((f) => f.severity === 'high') ? 'failed' : 'review'
      return { name, result, message: `${top.title}: ${top.detail}`, flags }
    }
    // No flag of this kind. Passed only once the run has got past this check.
    const decided = reached ? DECIDED_AFTER[name].some((s) => reached.includes(s)) : !running && !stopped
    if (!decided) {
      return { name, result: 'pending', message: stopped ? 'Not checked: the run stopped before this check' : 'Checking…', flags }
    }
    return { name, result: 'passed', message: passedLine(name, v), flags }
  })
}

// ---------- opening sentence ----------

/** Regulators whose warning pages the adverse-media search cites, by host. */
const REGULATORS: [RegExp, string][] = [
  [/(^|\.)fca\.org\.uk$/, 'the FCA'],
  [/(^|\.)afm\.nl$/, 'the AFM'],
  [/(^|\.)bafin\.de$/, 'BaFin'],
  [/(^|\.)amf-france\.org$/, 'the AMF'],
  [/(^|\.)consob\.it$/, 'CONSOB'],
  [/(^|\.)cnmv\.es$/, 'the CNMV'],
  [/(^|\.)centralbank\.ie$/, 'the Central Bank of Ireland'],
  [/(^|\.)fi\.se$/, 'Finansinspektionen'],
  [/(^|\.)finanssivalvonta\.fi$/, 'the Finnish FSA'],
  [/(^|\.)finma\.ch$/, 'FINMA'],
  [/(^|\.)sec\.gov$/, 'the SEC'],
  [/(^|\.)asic\.gov\.au$/, 'ASIC'],
  [/(^|\.)iosco\.org$/, 'IOSCO'],
]

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** The earliest dated regulator warning in a case (adverse_media flag citing a regulator's own site). */
export function regulatorWarning(v: Verification): { who: string; at: string; flag: Flag } | null {
  let best: { who: string; at: string; flag: Flag; rank: number } | null = null
  for (const f of v.flags) {
    if (f.kind !== 'adverse_media') continue
    for (const s of f.sources) {
      const host = hostOf(s.url)
      const idx = REGULATORS.findIndex(([re]) => re.test(host))
      if (idx < 0) continue
      const at = s.publishedAt ?? f.at
      // IOSCO mostly republishes national warnings: prefer a national regulator, then the earliest date.
      const rank = REGULATORS[idx][1] === 'IOSCO' ? 1 : 0
      if (!best || rank < best.rank || (rank === best.rank && at < best.at)) best = { who: REGULATORS[idx][1], at, flag: f, rank }
    }
  }
  return best ? { who: best.who, at: best.at, flag: best.flag } : null
}

const NOUN_ENDINGS =
  /\b(site|website|shop|store|exchange|platform|broker|brokerage|bank|app|agency|company|firm|marketplace|blog|portal|service|provider|network|consultancy|fund|wallet|casino|forum|directory|magazine|newsletter|studio|school|restaurant|hotel|retailer|manufacturer|lender|processor|startup|business|page|tool|club|community|outlet|reseller|distributor|consultant|advisor|adviser|manager|trader|dealer|aggregator|tracker|exchanger)s?$/i

/** "crypto exchange" → "a crypto exchange"; "furniture retail" → "a furniture retail business". */
export function businessPhrase(category: string): string {
  let c = category.trim().replace(/\.$/, '')
  if (/^[A-Z][a-z]/.test(c)) c = c[0].toLowerCase() + c.slice(1)
  if (!NOUN_ENDINGS.test(c)) c = `${c} business`
  const article = /^(a|e|i|o|u)/i.test(c) && !/^(uni|eu|one|use)/i.test(c) ? 'an' : 'a'
  return `${article} ${c}`
}

/** Categories either side of a business_change flag, from the layers (or the flag's "from X to Y" detail). */
function businessChangeSides(v: Verification, f: Flag): { before?: string; after?: string; beforeAt?: string } {
  const layers = [...v.layers].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
  const flagged = layers.find((l) => l.flagIds.includes(f.id)) ?? layers.find((l) => l.capturedAt >= f.at)
  const prior = layers.filter((l) => l.capturedAt < (flagged?.capturedAt ?? f.at))
  const beforeCat = [...prior].reverse().find((l) => l.facts.businessCategory)?.facts.businessCategory
  // "was A in <year>": the first capture that already shows business A
  const firstA = prior.find((l) => l.facts.businessCategory === beforeCat) ?? prior[0]
  const m = /from (.+?) to (.+?)\.?$/.exec(f.detail)
  return {
    before: beforeCat ?? m?.[1],
    after: flagged?.facts.businessCategory ?? m?.[2],
    beforeAt: firstA?.capturedAt ?? f.sources.find((s) => s.capturedAt)?.capturedAt,
  }
}

function weeksPhrase(days: number): string {
  if (days < 14) return fmtCount(Math.max(days, 1), 'day')
  return fmtCount(Math.floor(days / 7), 'week')
}

function supportLine(v: Verification): string {
  const n = v.layers.length
  return v.historySource === 'time-machine'
    ? `Read from ${fmtCount(n, 'capture')} of its website by Keenable Time Machine.`
    : `Read from ${fmtCount(n, 'dated page')} of its website found by Keenable.`
}

function storyFor(v: Verification, f: Flag): OpeningStory | null {
  if (f.kind === 'business_change') {
    const s = businessChangeSides(v, f)
    if (!s.before || !s.after) return null
    const sentence = `${v.domain} was ${businessPhrase(s.before)} in ${fmtYear(s.beforeAt ?? v.firstSeenAt)}. Since ${fmtMonthYear(f.at)} it has been ${businessPhrase(s.after)}.`
    return { caseId: v.id, domain: v.domain, kind: 'business_change', sentence, captureCount: v.layers.length, supportLine: supportLine(v) }
  }
  const first = v.firstSeenAt ?? f.at
  const warn = regulatorWarning(v)
  let sentence: string
  if (warn && daysBetween(first, warn.at) > 0) {
    sentence = `${v.domain} appeared on the web ${weeksPhrase(daysBetween(first, warn.at))} before ${warn.who} warned about it.`
  } else {
    // no dated regulator warning after the first capture: measure to this check
    sentence = `${v.domain} appeared on the web ${weeksPhrase(daysBetween(first, v.requestedAt))} before this check.`
  }
  return { caseId: v.id, domain: v.domain, kind: 'young_site', sentence, captureCount: v.layers.length, supportLine: supportLine(v) }
}

/**
 * Opening case (brief section 4, row 1): among cases labelled regulator_warning, the highest-severity business_change
 * flag; if there is none, the highest-severity young_site flag. Ties: a case with a dated regulator warning first,
 * then the shortest time from first capture to that warning, then the case id (deterministic).
 */
export function openingStory(cases: Verification[]): OpeningStory | null {
  const warned = cases.filter((c) => c.label === 'regulator_warning' && c.status === 'done')
  for (const kind of ['business_change', 'young_site'] as const) {
    const cands = warned.flatMap((v) => v.flags.filter((f) => f.kind === kind).map((f) => ({ v, f })))
    const lead = (x: { v: Verification }) => {
      const w = regulatorWarning(x.v)
      return w && x.v.firstSeenAt ? daysBetween(x.v.firstSeenAt, w.at) : Infinity
    }
    cands.sort(
      (a, b) =>
        SEV_RANK[b.f.severity] - SEV_RANK[a.f.severity] ||
        (regulatorWarning(b.v) ? 1 : 0) - (regulatorWarning(a.v) ? 1 : 0) ||
        (kind === 'young_site' ? lead(a) - lead(b) : 0) ||
        a.v.id.localeCompare(b.v.id),
    )
    for (const c of cands) {
      const s = storyFor(c.v, c.f)
      if (s) return s
    }
  }
  return null
}

// ---------- proof ----------

/** Evaluation files, newest last. Vite inlines them at build time; outside Vite (tests) this is empty. */
function loadEvalFiles(): Record<string, EvalFile> {
  try {
    return import.meta.glob<EvalFile>('../../../evidence/eval-*.json', { eager: true, import: 'default' })
  } catch {
    return {}
  }
}

const evalFileNames = new WeakMap<EvalFile, string>()

/** The newest finished evidence/eval-*.json (or the newest one, if none has finished). */
export function latestEval(files: Record<string, EvalFile> = loadEvalFiles()): EvalFile | null {
  const names = Object.keys(files).sort()
  if (!names.length) return null
  const finished = names.filter((n) => files[n]?.finishedAt)
  const name = (finished.length ? finished : names)[(finished.length ? finished : names).length - 1]
  const file = files[name]
  if (!file || !Array.isArray(file.rows)) return null
  evalFileNames.set(file, `evidence/${name.split('/').pop()}`)
  return file
}

export function rowFromCase(v: Verification): EvalRow | null {
  if (!v.label) return null
  return {
    domain: v.domain,
    label: v.label,
    labelSource: 'data/cases (frozen run)',
    verificationId: v.id,
    riskBand: v.status === 'done' ? v.riskBand : undefined,
    flags: v.flags.map((f) => ({ kind: f.kind, severity: f.severity, at: f.at })),
    captures: v.layers.length,
    firstSeenAt: v.firstSeenAt,
    error: v.status === 'error' ? (v.error ?? 'run failed') : undefined,
  }
}

const raised = (r: EvalRow) => !r.error && !!r.riskBand && r.riskBand !== 'no_findings'
const counted = (r: EvalRow) => !r.error && !!r.riskBand

export function proofSummary(evals: EvalFile | null, cases: Verification[]): ProofSummary {
  const fromEval = !!evals && evals.rows.length > 0
  const rows = fromEval ? evals!.rows : cases.map(rowFromCase).filter((r): r is EvalRow => !!r)
  const side = (label: EvalRow['label']) => {
    const rs = rows.filter((r) => r.label === label && counted(r))
    return { raised: rs.filter(raised).length, total: rs.length }
  }
  const warned = side('regulator_warning')
  const legitimate = side('legitimate')
  const sentence =
    `${warned.raised} of ${warned.total} regulator-warned ${warned.total === 1 ? 'firm' : 'firms'} raised a finding. ` +
    `${legitimate.raised} of ${legitimate.total} legitimate ${legitimate.total === 1 ? 'fintech' : 'fintechs'} did.`
  return {
    source: fromEval ? 'evaluation' : 'cases',
    file: fromEval ? evalFileNames.get(evals!) : undefined,
    warned,
    legitimate,
    errors: rows.filter((r) => !counted(r)).length,
    rows,
    sentence,
  }
}

export const derivations: Derivations = { openingStory, checkRows, proofSummary, riskBandLabel }
