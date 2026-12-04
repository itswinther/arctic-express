// UI <-> logic derivations (shared/contract.ts `Derivations`). Screens import these and never re-derive.
// All copy that carries meaning (counts, dates, labels) is formatted here once.
import {
  CHECK_ORDER,
  CREDITS_PER_VERIFICATION,
  type AgentStep,
  type CheckName,
  type CheckResult,
  type CheckRow,
  type Derivations,
  type EvalFile,
  type EvalRow,
  type Flag,
  type FlagKind,
  type Layer,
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

export function riskBandLabel(b: RiskBand): 'Nothing above low' | 'Review' | 'Escalate' {
  // Never a bare "No findings" (owner rule): the band says only that nothing rose above low severity.
  return b === 'escalate' ? 'Escalate' : b === 'review' ? 'Review' : 'Nothing above low'
}

// ---------- checks (working view) ----------

/** Which flag kinds feed which check (brief section 5). */
export const CHECK_KINDS: Record<CheckName, FlagKind[]> = {
  'Site age': ['young_site', 'no_history'],
  'Business line': ['business_change', 'no_business'],
  'Company name': ['name_change'],
  Address: ['address_change'],
  'Team page': ['team_removed'],
  'Adverse media': ['adverse_media'],
  'Store policies': ['policies_missing'],
}

/** The pipeline step after which a check with no flag can be called passed (server/pipeline.ts order). 'charge' is the FIRST event since 2a0d98f, so it never counts. */
const DECIDED_AFTER: Record<CheckName, AgentStep[]> = {
  'Site age': ['adverse_media', 'memo', 'done'],
  'Business line': ['adverse_media', 'memo', 'done'],
  'Company name': ['adverse_media', 'memo', 'done'],
  Address: ['adverse_media', 'memo', 'done'],
  'Team page': ['adverse_media', 'memo', 'done'],
  'Store policies': ['adverse_media', 'memo', 'done'],
  'Adverse media': ['register', 'memo', 'done'],
}

/** Checks an `incomplete` entry without a `check` affects, by the step that failed. */
const HISTORY_CHECKS: CheckName[] = ['Site age', 'Business line', 'Company name', 'Address', 'Team page']
const INCOMPLETE_STEP_CHECKS: Partial<Record<AgentStep, CheckName[]>> = {
  history: HISTORY_CHECKS,
  extract: HISTORY_CHECKS.slice(1),
  compare: [...HISTORY_CHECKS, 'Store policies'],
  adverse_media: ['Adverse media'],
}

/** The word on a check row. "Passed" only when the thing was established (first capture dated, search done, policies
 *  read, name on a register); "No change seen" when the captures agree with each other but nothing outside the site
 *  confirms them; "Not checked" when the site gives nothing to compare (no address shown, one capture only). */
export type CheckWord = 'Pending' | 'Passed' | 'No change seen' | 'Not checked' | 'Not applicable' | 'Review' | 'Failed'
export interface ShownCheckRow extends CheckRow {
  word: CheckWord
}

const WORD: Record<CheckResult, CheckWord> = { pending: 'Pending', passed: 'Passed', review: 'Review', failed: 'Failed' }

type Clean = { result: CheckResult; word: CheckWord; message: string }
const passed = (message: string): Clean => ({ result: 'passed', word: 'Passed', message })
const unchanged = (message: string): Clean => ({ result: 'passed', word: 'No change seen', message })
/** Contract: a check whose input is missing is never "Passed"; it reads as Review in the data, "Not checked" on screen. */
const unchecked = (message: string): Clean => ({ result: 'review', word: 'Not checked', message })

const LEGAL_SUFFIX = /\b(ltd|limited|inc|incorporated|llc|plc|gmbh|ag|oy|oyj|ab|sa|sas|srl|bv|nv|as|aps|corp|corporation|co|company)\b\.?/giu
const normName = (s: string) => s.toLowerCase().replace(LEGAL_SUFFIX, '').replace(/[^\p{L}\p{N}]+/gu, '')
/** Same rule as the pipeline's name comparison: equal, or one contains the other (3+ characters). */
function sameName(a: string, b: string): boolean {
  const [x, y] = [normName(a), normName(b)]
  if (x === y) return true
  const [s, l] = x.length < y.length ? [x, y] : [y, x]
  return s.length >= 3 && l.includes(s)
}

/** "in 7 of 8 captures" / "across 8 captures". */
function inCaptures(k: number, n: number): string {
  return k === n ? `across ${fmtCount(n, 'capture')}` : `in ${k} of ${fmtCount(n, 'capture')}`
}

/** A field the site states in some captures: compares the captures that state it; nothing stated = Not checked. */
function fieldRow(
  layers: Layer[],
  get: (l: Layer) => string | string[] | undefined,
  words: { none: string; one: string; same: (inN: string) => string; differ: string; goneSince?: (date: string) => string },
  same: (a: string, b: string) => boolean = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase(),
): Clean {
  const n = layers.length
  const has = (l: Layer) => {
    const x = get(l)
    return Array.isArray(x) ? x.length > 0 : !!x?.trim()
  }
  const withVal = layers.filter(has)
  if (!withVal.length) return unchecked(words.none)
  // The site stopped showing it: what is on the site now cannot be compared with anything.
  const newest = layers[n - 1]
  if (words.goneSince && !has(newest)) {
    const lastWith = withVal[withVal.length - 1]
    const gone = layers.find((l) => l.capturedAt > lastWith.capturedAt)
    if (gone) return unchecked(words.goneSince(fmtDate(gone.capturedAt)))
  }
  if (withVal.length === 1) return unchecked(words.one)
  const vals = withVal.map((l) => {
    const x = get(l)!
    return Array.isArray(x) ? x.join('|') : x
  })
  if (vals.every((x) => same(x, vals[0]))) return unchanged(words.same(inCaptures(withVal.length, n)))
  return unchecked(words.differ)
}

function cleanRow(name: CheckName, v: Verification): Clean {
  const layers = byDate(v.layers)
  switch (name) {
    case 'Site age': {
      if (!v.firstSeenAt) return unchecked('No dated capture of the site')
      const days = daysBetween(v.firstSeenAt, v.completedAt ?? v.requestedAt)
      const years = Math.floor(days / 365.25)
      return passed(years >= 1 ? `First captured ${fmtDate(v.firstSeenAt)}, ${fmtCount(years, 'year')} of history` : `First captured ${fmtDate(v.firstSeenAt)}`)
    }
    case 'Business line':
      return fieldRow(layers, (l) => l.facts.businessCategory, {
        none: 'No capture describes the business',
        one: 'Only one capture describes the business',
        same: (inN) => `Same business line ${inN}`,
        differ: '',
      }, () => true) // the pipeline groups the labels; no business_change flag = one business
    case 'Company name': {
      // Verified only by a register entry for the firm (the agent's register lookup).
      if (v.register?.status === 'authorised') return passed(`Authorised on ${v.register.register}${v.register.entityName ? `: ${v.register.entityName}` : ''}`)
      // PARALLAX-QUESTION: names the pipeline could not compare (e.g. one in Chinese, one in English) and that carry no
      // name_change flag read "Not checked", never "No change seen"; the UI raises no finding of its own.
      return fieldRow(
        layers,
        (l) => l.facts.companyName,
        {
          none: 'No company name on the site',
          one: 'Company name in one capture only',
          same: (inN) => `Same name ${inN}`,
          differ: 'Names differ between captures, not compared',
        },
        sameName,
      )
    }
    case 'Address':
      return fieldRow(layers, (l) => l.facts.address, {
        none: 'No address on the site',
        one: 'Address in one capture only',
        same: (inN) => `No address change ${inN}`,
        differ: '',
        goneSince: (d) => `No address on the site since ${d}`,
      }, () => true) // the pipeline compares addresses (wording is not a move); no address_change flag = no move
    case 'Team page':
      return fieldRow(layers, (l) => l.facts.teamMembers, {
        none: 'No team names on the site',
        one: 'Team names in one capture only',
        same: (inN) => `No team names removed ${inN}`,
        differ: '',
        goneSince: (d) => `No team names on the site since ${d}`,
      }, () => true)
    case 'Adverse media':
      return passed('No adverse media or regulator warnings found')
    case 'Store policies': {
      // A placeholder site (no_business): there is no shop to hold policies, so the check does not apply (never "missing").
      if (v.flags.some((f) => f.kind === 'no_business')) return { result: 'passed', word: 'Not applicable', message: 'No business site' }
      const p = [...layers].reverse().find((l) => l.facts.policies)?.facts.policies
      if (!p) return unchecked('Terms, Privacy Policy and pricing not read')
      return p.terms && p.privacy && p.pricing ? passed('Terms, Privacy Policy and pricing found') : unchecked('Terms, Privacy Policy and pricing not all read')
    }
  }
}

/** What changed, in a few words, for the row: "MBA education → domain for sale", "no Terms", "Regulator warning (fca.org.uk)". */
function changeWords(f: Flag, v: Verification): string {
  switch (f.kind) {
    case 'business_change': {
      const layers = byDate(v.layers)
      const prev = [...layers].reverse().find((l) => l.capturedAt < f.at && l.facts.businessCategory)
      const next = layers.find((l) => l.capturedAt >= f.at && l.facts.businessCategory)
      const m = /from (.+?) to (.+?)\.?$/.exec(f.detail)
      const before = prev ? stateWords(prev) : m && categoryWords(m[1])
      const after = next ? stateWords(next) : m && categoryWords(m[2])
      return before && after ? `${before} → ${after}` : f.title
    }
    case 'young_site': {
      const days = daysBetween(f.at, v.requestedAt)
      return Number.isFinite(days) && days >= 0 ? `first capture, ${fmtCount(days, 'day')} before this check` : f.title
    }
    case 'policies_missing':
      return f.after ? `no ${f.after}` : f.title
    case 'name_change':
    case 'address_change':
      return f.before && f.after && f.before.length <= 32 && f.after.length <= 32 ? `${f.before} → ${f.after}` : f.title
    default:
      return f.title
  }
}

/** One short line for a check with findings, date first (the date is what the decision turns on); full text on expand. */
export function flagLine(flags: Flag[], v: Verification): string {
  const top = flags[0]
  const more = flags.length > 1 ? ` · +${flags.length - 1} more` : ''
  return `${fmtDate(top.at)} · ${changeWords(top, v)}${more}`
}

export function checkRows(v: Verification, opts?: { running?: boolean; reached?: AgentStep[]; checksDone?: CheckName[] }): ShownCheckRow[] {
  const running = opts?.running ?? v.status === 'running'
  const stopped = v.status === 'error'
  const reached = opts?.reached
  // AgentEvent.checksDone (when the server sends it): a check flips the moment its own step ends, one by one.
  const done = opts?.checksDone?.length ? new Set(opts.checksDone) : null
  return CHECK_ORDER.map((name) => {
    const flags = v.flags.filter((f) => CHECK_KINDS[name].includes(f.kind)).sort(byStrength)
    if (flags.length) {
      const result: CheckResult = flags.some((f) => f.severity === 'high') ? 'failed' : 'review'
      return { name, result, word: WORD[result], message: flagLine(flags, v), flags }
    }
    // Input not read (an API failed after retries): never "Passed" (contract: Verification.incomplete).
    const gap = (v.incomplete ?? []).find((g) => (g.check ? g.check === name : INCOMPLETE_STEP_CHECKS[g.step]?.includes(name)))
    if (gap) return { name, result: 'review', word: 'Review', message: `Not completed: ${gap.message}`, flags }
    // No flag of this kind. Passed only once the run has got past this check.
    const decided = !running && !stopped ? true : done?.has(name) || (reached ? DECIDED_AFTER[name].some((s) => reached.includes(s)) : false)
    if (!decided) {
      return { name, result: 'pending', word: stopped ? 'Not checked' : 'Pending', message: stopped ? 'The run stopped before this check' : 'Checking…', flags }
    }
    return { name, ...cleanRow(name, v), flags }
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
/** Acronyms Verda writes in lower case inside a category label. */
const ACRONYMS: Record<string, string> = { mba: 'MBA', it: 'IT', ai: 'AI', saas: 'SaaS', fx: 'FX', cfd: 'CFD', nft: 'NFT', seo: 'SEO', vpn: 'VPN', uk: 'UK', eu: 'EU', us: 'US', p2p: 'P2P', b2b: 'B2B' }

export function businessPhrase(category: string): string {
  let c = category.trim().replace(/\.$/, '')
  if (/^[A-Z][a-z]/.test(c)) c = c[0].toLowerCase() + c.slice(1)
  c = c.replace(/[A-Za-z0-9]+/g, (w) => ACRONYMS[w.toLowerCase()] ?? w)
  if (!NOUN_ENDINGS.test(c)) c = `${c} business`
  const first = c.split(/\s+/)[0]
  // an acronym is read letter by letter: "an MBA", "a CFD"; otherwise by its first vowel
  const an = /^[A-Z0-9]{2,}$/.test(first) ? /^[AEFHILMNORSX8]/.test(first) : /^(a|e|i|o|u)/i.test(c) && !/^(uni|eu|one|use)/i.test(c)
  return `${an ? 'an' : 'a'} ${c}`
}

/**
 * The two businesses of the sentence (brief section 4: oldest vs newest capture): A = the business of the oldest capture
 * that names one, B = the newest. Falls back to the flag's "from X to Y" detail.
 * PARALLAX-QUESTION: the brief says businessDescription; descriptions are full sentences in the site's own words (often
 * not English), so the sentence uses businessCategory (a short label) instead.
 */
function businessChangeSides(v: Verification, f: Flag): { before?: string; after?: string; beforeAt?: string } {
  const layers = [...v.layers].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt)).filter((l) => l.facts.businessCategory)
  const oldest = layers.find((l) => l.capturedAt < f.at)
  const newest = layers[layers.length - 1]
  const m = /from (.+?) to (.+?)\.?$/.exec(f.detail)
  const before = oldest?.facts.businessCategory ?? m?.[1]
  const after = newest && newest.capturedAt >= f.at ? newest.facts.businessCategory : m?.[2]
  return { before, after, beforeAt: oldest?.capturedAt ?? f.sources.find((s) => s.capturedAt)?.capturedAt }
}

const byDate = <T extends { capturedAt: string }>(xs: T[]) => [...xs].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))

/** A parked domain is "a domain for sale", whatever category the extraction gave it (the capture says so in its own words). */
const FOR_SALE = /\b(this )?domain( name)? (is |may be )?for sale\b|\bparked domain\b|\bbuy this domain\b/i
const isForSale = (l: Layer) => FOR_SALE.test(`${l.facts.businessDescription ?? ''} ${l.title ?? ''}`)

/** "mba education" → "MBA education" (no article): the row's short form. */
function categoryWords(category: string): string {
  return businessPhrase(category).replace(/^an? /, '').replace(/ business$/, '')
}
function stateWords(l: Layer): string {
  return isForSale(l) ? 'domain for sale' : categoryWords(l.facts.businessCategory!)
}
function statePhrase(l: Layer): string {
  return isForSale(l) ? 'a domain for sale' : businessPhrase(l.facts.businessCategory!)
}

/**
 * Every business the site described, oldest first, one per business-line change up to `last`: the capture before the
 * first change, then the capture at each change. Consecutive repeats are merged.
 */
function businessStates(v: Verification, last: Flag): { phrase: string; at: string }[] {
  const layers = byDate(v.layers).filter((l) => l.facts.businessCategory)
  const changes = v.flags.filter((f) => f.kind === 'business_change' && f.at <= last.at).sort((a, b) => a.at.localeCompare(b.at))
  if (!changes.length) return []
  const first = [...layers].reverse().find((l) => l.capturedAt < changes[0].at)
  const states: { phrase: string; at: string }[] = []
  for (const l of [first, ...changes.map((f) => layers.find((x) => x.capturedAt >= f.at))]) {
    if (!l) return []
    const phrase = statePhrase(l)
    if (states.at(-1)?.phrase.toLowerCase() !== phrase.toLowerCase()) states.push({ phrase, at: l.capturedAt })
  }
  return states
}

const NBSP = '\u00a0'
/** "June 2026" that never splits across lines. */
const monthYear = (iso?: string) => fmtMonthYear(iso).replace(' ', NBSP)

function weeksPhrase(days: number): string {
  if (days < 14) return fmtCount(Math.max(days, 1), 'day')
  return fmtCount(Math.floor(days / 7), 'week')
}

function supportLine(v: Verification): string {
  const n = v.layers.length
  // Both sponsors in one short line (finding #1): what read the history, and what one check costs.
  const cost = CREDITS_PER_VERIFICATION === 1 ? 'one CREEM credit' : fmtCount(CREDITS_PER_VERIFICATION, 'CREEM credit')
  return v.historySource === 'time-machine'
    ? `Read from ${fmtCount(n, 'capture')} of its website by Keenable Time Machine, for ${cost}.`
    : `Read from ${fmtCount(n, 'dated page')} of its website found by Keenable, for ${cost}.`
}

function storyFor(v: Verification, f: Flag): OpeningStory | null {
  if (f.kind === 'business_change') {
    // Three states when the site changed business twice or more (finding #11): the first, the one before now, and now.
    const states = businessStates(v, f)
    if (states.length >= 3) {
      const [a, b, c] = [states[0], states[states.length - 2], states[states.length - 1]]
      const sentence = `${v.domain} was ${a.phrase} in${NBSP}${fmtYear(a.at)}, ${b.phrase} in${NBSP}${fmtYear(b.at)}, and since ${monthYear(f.at)} ${c.phrase}.`
      return { caseId: v.id, domain: v.domain, kind: 'business_change', sentence, captureCount: v.layers.length, supportLine: supportLine(v) }
    }
    const s = businessChangeSides(v, f)
    if (!s.before || !s.after || s.before.toLowerCase() === s.after.toLowerCase()) return null
    const sentence = `${v.domain} was ${businessPhrase(s.before)} in${NBSP}${fmtYear(s.beforeAt ?? v.firstSeenAt)}. Since ${monthYear(f.at)} it has been ${businessPhrase(s.after)}.`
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
 * then for business_change the most recent change (the switch into the business the site shows now), for young_site the
 * shortest time from first capture to that warning, then the case id (deterministic).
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
        (kind === 'young_site' ? lead(a) - lead(b) : b.f.at.localeCompare(a.f.at)) ||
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
const escalated = (r: EvalRow) => !r.error && r.riskBand === 'escalate'
const counted = (r: EvalRow) => !r.error && !!r.riskBand && !r.incomplete?.length

export function proofSummary(evals: EvalFile | null, cases: Verification[]): ProofSummary {
  const fromEval = !!evals && evals.rows.length > 0
  const rows = fromEval ? evals!.rows : cases.map(rowFromCase).filter((r): r is EvalRow => !!r)
  const side = (label: EvalRow['label']) => {
    const rs = rows.filter((r) => r.label === label && counted(r))
    return { escalated: rs.filter(escalated).length, raised: rs.filter(raised).length, total: rs.length }
  }
  const warned = side('regulator_warning')
  const legitimate = side('legitimate')
  const sentence =
    `${warned.escalated} of ${warned.total} regulator-warned ${warned.total === 1 ? 'firm was' : 'firms were'} escalated for review. ` +
    `${legitimate.escalated} of ${legitimate.total} legitimate ${legitimate.total === 1 ? 'fintech was' : 'fintechs were'}.`
  return {
    source: fromEval ? 'evaluation' : 'cases',
    file: fromEval ? evalFileNames.get(evals!) : undefined,
    warned,
    legitimate,
    errors: rows.filter((r) => r.error || !r.riskBand).length,
    incomplete: rows.filter((r) => !r.error && !!r.riskBand && !!r.incomplete?.length).length,
    rows,
    sentence,
  }
}

/** "Isn't this circular?" The adverse-media search often finds the regulator's own warning page, which is also where the
 *  warned label comes from. Escalate recomputed from the same evaluation rows with adverse-media flags left out:
 *  Escalate = at least one high-severity flag (the pipeline's band rule), same rows as the headline (errors and
 *  incomplete runs left out). */
export function escalateWithoutAdverseMedia(evals: EvalFile | null): {
  file?: string
  warned: { escalated: number; total: number }
  legitimate: { escalated: number; total: number; domains: string[] }
} | null {
  if (!evals?.rows.length) return null
  const side = (label: EvalRow['label']) => {
    const rs = evals.rows.filter((r) => r.label === label && counted(r))
    const esc = rs.filter((r) => r.flags.some((f) => f.kind !== 'adverse_media' && f.severity === 'high'))
    return { escalated: esc.length, total: rs.length, domains: esc.map((r) => r.domain) }
  }
  const w = side('regulator_warning')
  return { file: evalFileNames.get(evals), warned: { escalated: w.escalated, total: w.total }, legitimate: side('legitimate') }
}

/** The control run on young legitimate firms (evidence/control-*.json): how many reach Escalate, and how many on site age alone. */
function loadControlFiles(): Record<string, EvalFile> {
  try {
    return import.meta.glob<EvalFile>('../../../evidence/control-*.json', { eager: true, import: 'default' })
  } catch {
    return {}
  }
}
export function youngControl(files: Record<string, EvalFile> = loadControlFiles()): {
  file: string
  escalated: number
  onAgeAlone: string[]
  total: number
} | null {
  const name = Object.keys(files).filter((n) => files[n]?.finishedAt && Array.isArray(files[n].rows)).sort().pop()
  if (!name) return null
  const rs = files[name].rows.filter(counted)
  const esc = rs.filter(escalated)
  const ageOnly = esc.filter((r) => r.flags.filter((f) => f.severity === 'high').every((f) => f.kind === 'young_site'))
  return { file: `evidence/${name.split('/').pop()}`, escalated: esc.length, onAgeAlone: ageOnly.map((r) => r.domain), total: rs.length }
}

export const derivations: Derivations = { openingStory, checkRows, proofSummary, riskBandLabel }
