// GET /api/forest (train round 2026-12-04): every checked company as a tree, built from files only.
//   watching       = domains with an active Keenable monitor, drawn from the approved case's verification
//   case           = frozen cases (data/cases/*.json), then finished live runs persisted in data/runtime/verifications
//   warned/licensed/young_licensed = the newest finished evaluation run per domain (evidence/runs/*.json)
// One tree per domain, priority watching > case > the rest. Values only, never verdicts.
// Cached in memory; rebuilt when any source file changes or after 60 s.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Flag, Forest, ForestRing, ForestTree, MerchantMonitor, Severity, TreeGroup, Verification } from '../shared/contract.ts'
import { loadVerification, verificationsDir } from './persist.ts'
import { isShowcaseDomain, listAlerts, listShowcaseWatched } from './watchlist.ts'
import { sharedIdsFor } from './network.ts'

const RANK: Record<Severity, number> = { low: 1, medium: 2, high: 3 }
const GROUP_ORDER: TreeGroup[] = ['watching', 'case', 'warned', 'young_licensed', 'licensed']
const CACHE_MS = 60_000

const root = () => process.env.TERVAS_ROOT ?? process.cwd()
const casesDir = () => join(root(), 'data', 'cases')
const runsDir = () => join(root(), 'evidence', 'runs')
const evidenceDir = () => join(root(), 'evidence')
const labelledDir = () => join(root(), 'data', 'labelled')
const monitorsFile = () => process.env.MONITORS_STORE_FILE ?? join(root(), 'data', 'runtime', 'monitors.json')
const reviewsFile = () => process.env.WATCH_REVIEWS_FILE ?? join(root(), 'data', 'runtime', 'watch-reviews.json')

function readJson<T>(file: string): T | undefined {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T
  } catch {
    return undefined
  }
}

function jsonFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => join(dir, f))
}

const worst = (flags: Flag[]): Severity | null => flags.reduce<Severity | null>((w, f) => (!w || RANK[f.severity] > RANK[w] ? f.severity : w), null)
const ms = (iso: string | undefined) => (iso ? Date.parse(iso) : NaN)

/** One ring per capture, oldest first. A ring's severity is its layer's flags, plus any flag without a layer placed on
 *  the ring whose dates hold the flag's own `at` (before the first capture -> first ring; after -> last ring). Same rule
 *  as web/src/wow/rings.ts. `extra` are flags raised after approval (monitor findings). */
export function ringsFor(v: Verification, extra: Flag[] = []): ForestRing[] {
  const layers = [...v.layers].sort((a, b) => ms(a.capturedAt) - ms(b.capturedAt))
  if (!layers.length) return []
  const all = [...v.flags, ...extra]
  const byId = new Map(all.map((f) => [f.id, f]))
  const ringFlags: Flag[][] = layers.map((l) => l.flagIds.map((id) => byId.get(id)).filter((f): f is Flag => !!f))
  const placed = new Set(ringFlags.flat().map((f) => f.id))
  for (const f of all) {
    if (placed.has(f.id)) continue
    const at = ms(f.at)
    let i = layers.length - 1
    if (Number.isFinite(at)) {
      if (at < ms(layers[0].capturedAt)) i = 0
      else {
        const found = layers.findIndex((l, k) => at >= ms(l.capturedAt) && (k + 1 >= layers.length || at < ms(layers[k + 1].capturedAt)))
        if (found >= 0) i = found
      }
    }
    ringFlags[i].push(f)
    placed.add(f.id)
  }
  return layers.map((l, i) => ({ at: l.capturedAt, severity: worst(ringFlags[i]) }))
}

/** At most 3, most severe first; ties: newest first. */
export function topFlagsOf(flags: Flag[]): ForestTree['topFlags'] {
  return [...flags]
    .sort((a, b) => RANK[b.severity] - RANK[a.severity] || (ms(b.at) || 0) - (ms(a.at) || 0))
    .slice(0, 3)
    .map((f) => ({ kind: f.kind, severity: f.severity, at: f.at, title: f.title }))
}

function treeOf(v: Verification, group: TreeGroup, monitor?: MerchantMonitor, openAlerts = 0): ForestTree {
  const extra = monitor?.findings ?? []
  const layers = [...v.layers].sort((a, b) => ms(a.capturedAt) - ms(b.capturedAt))
  const t: ForestTree = {
    domain: v.domain,
    verificationId: v.id,
    ...(v.companyName ? { companyName: v.companyName } : {}),
    group,
    ...(v.firstSeenAt ?? layers[0]?.capturedAt ? { firstSeenAt: v.firstSeenAt ?? layers[0].capturedAt } : {}),
    ...(layers.length ? { lastCapturedAt: layers[layers.length - 1].capturedAt } : {}),
    rings: ringsFor(v, extra),
    riskBand: v.riskBand,
    topFlags: topFlagsOf([...v.flags, ...extra]),
    sharedIds: sharedIdsFor(v.domain), // evidence/network-*.json (server/network.ts)
  }
  if (monitor) {
    const last = monitor.checks.map((c) => c.at).sort().at(-1)
    t.monitor = { since: monitor.since, ...(last ? { lastCheckAt: last } : {}), openAlerts }
  }
  return t
}

const finished = (v: Verification | undefined): v is Verification => !!v && v.status === 'done' && Array.isArray(v.layers) && Array.isArray(v.flags)
/** A run where part of the check failed is not drawn as an evaluation tree (it would read as fewer findings than it had). */
const complete = (v: Verification) => !v.incomplete?.length
const runTime = (v: Verification) => v.completedAt ?? v.requestedAt ?? ''

/** Newest finished, complete run per domain. */
function newestPerDomain(vs: Verification[]): Map<string, Verification> {
  const out = new Map<string, Verification>()
  for (const v of vs) {
    if (!finished(v) || !complete(v)) continue
    const cur = out.get(v.domain)
    if (!cur || runTime(v) > runTime(cur)) out.set(v.domain, v)
  }
  return out
}

/** Evaluation labels by domain: the label in the run file wins; else evidence/eval-*.json and control-*.json rows.
 *  Young legitimate control firms: evidence/control-*.json rows and data/labelled/firms-young.json. */
function labels(): { byDomain: Map<string, 'regulator_warning' | 'legitimate'>; young: Set<string> } {
  const byDomain = new Map<string, 'regulator_warning' | 'legitimate'>()
  const young = new Set<string>()
  for (const f of jsonFiles(evidenceDir())) {
    const name = f.split(/[\\/]/).pop() ?? ''
    const isEval = name.startsWith('eval-')
    const isControl = name.startsWith('control-')
    if (!isEval && !isControl) continue
    const rows = readJson<{ rows?: { domain: string; label?: string }[] }>(f)?.rows ?? []
    for (const r of rows) {
      if (r.label === 'regulator_warning' || r.label === 'legitimate') byDomain.set(r.domain, r.label)
      if (isControl && r.label === 'legitimate') young.add(r.domain)
    }
  }
  for (const r of readJson<{ firms?: { domain: string; label?: string }[] }>(join(labelledDir(), 'firms-young.json'))?.firms ?? []) {
    if (r.label === 'legitimate') young.add(r.domain)
  }
  return { byDomain, young }
}

/** Find a verification by id wherever it lives: frozen case, persisted live run, evaluation run. */
function findVerification(id: string): Verification | undefined {
  if (!/^v_[a-z0-9.-]+_\d{12}(_\d{1,4})?$/.test(id)) return undefined
  for (const f of [join(casesDir(), `${id}.json`), join(runsDir(), `${id}.json`)]) {
    if (existsSync(f)) return readJson<Verification>(f)
  }
  return loadVerification(id)
}

export function buildForest(now: Date = new Date()): Forest {
  const trees = new Map<string, ForestTree>()
  const alerts = listAlerts()
  // watching
  for (const m of listShowcaseWatched()) {
    if (m.status !== 'active' || trees.has(m.domain)) continue
    const v = findVerification(m.verificationId)
    // PARALLAX-QUESTION: a watched domain whose approved verification is on no disk here has no rings to draw; it is
    // left out of the forest (it is still listed by GET /api/watchlist).
    if (!finished(v)) continue
    const open = alerts.filter((a) => a.domain === m.domain && a.status === 'open').length
    trees.set(m.domain, treeOf(v, 'watching', m, open))
  }
  // case: frozen cases first, then finished persisted live runs (newest per domain)
  const frozen = jsonFiles(casesDir()).map((f) => readJson<Verification>(f)).filter(finished)
  for (const v of newestPerDomain(frozen).values()) if (!trees.has(v.domain)) trees.set(v.domain, treeOf(v, 'case'))
  const live = jsonFiles(verificationsDir()).map((f) => readJson<Verification>(f)).filter(finished)
  // live runs are buyers' own checks: only showcase domains reach the public forest
  for (const v of newestPerDomain(live).values()) if (!trees.has(v.domain) && isShowcaseDomain(v.domain)) trees.set(v.domain, treeOf(v, 'case'))
  // evaluation runs
  const { byDomain, young } = labels()
  const runs = jsonFiles(runsDir()).map((f) => readJson<Verification>(f)).filter(finished)
  for (const v of newestPerDomain(runs).values()) {
    if (trees.has(v.domain)) continue
    const label = v.label ?? byDomain.get(v.domain)
    if (!label) continue // unlabelled: not part of the evaluation forest
    const group: TreeGroup = label === 'regulator_warning' ? 'warned' : young.has(v.domain) ? 'young_licensed' : 'licensed'
    trees.set(v.domain, treeOf(v, group))
  }
  const list = [...trees.values()].sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.domain.localeCompare(b.domain))
  return { generatedAt: now.toISOString(), trees: list }
}

// ---------- cache ----------

/** Names, sizes and modification times of every source file: a change in any of them rebuilds the forest. */
function signature(): string {
  const parts: string[] = []
  const add = (f: string) => {
    try {
      const s = statSync(f)
      parts.push(`${f}:${s.size}:${s.mtimeMs}`)
    } catch {
      parts.push(`${f}:-`)
    }
  }
  for (const d of [casesDir(), runsDir(), evidenceDir(), labelledDir(), verificationsDir()]) for (const f of jsonFiles(d)) add(f)
  add(monitorsFile())
  add(reviewsFile())
  return parts.join('|')
}

let cache: { at: number; sig: string; forest: Forest } | undefined

export function getForest(now: () => number = Date.now): Forest {
  const sig = signature()
  if (cache && cache.sig === sig && now() - cache.at < CACHE_MS) return cache.forest
  const forest = buildForest(new Date(now()))
  cache = { at: now(), sig, forest }
  return forest
}

/** Tests only. */
export function _clearForestCache(): void {
  cache = undefined
}
