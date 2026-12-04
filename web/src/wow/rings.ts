// Turns a Verification into tree rings: one ring per capture of the company's website, pith = first capture.
// Pure data, no three.js, so it can be tested and reused by the Screens lane.
import type { Flag, Layer, Severity, Verification } from '../../../shared/contract'

export const MAX_RINGS = 96

export interface Ring {
  index: number
  layer: Layer
  start: number // ms, this capture
  end: number // ms, next capture (or the verification time for the outermost ring)
  /** Radius (0..1) of this capture's own date: where its line and any scar are drawn, matching the ruler. */
  at: number
  inner: number // 0..1 radius on the cross-section
  outer: number
  flags: Flag[]
  severity?: Severity // worst flag on this ring
}

export interface YearMark {
  year: number
  radius: number // 0..1
}

export interface TreeModel {
  id: string
  name: string
  domain: string
  ageYears: number // first capture → verification time
  rings: Ring[]
  years: YearMark[]
  flagCount: number
  /** Every finding at the radius of its own date (`flag.at`), with the capture ring it belongs to. */
  scars: { radius: number; severity: Severity; ring: number }[]
  seed: number
}

const SEVERITY_RANK: Record<Severity, number> = { low: 1, medium: 2, high: 3 }

/** Chip colours in the HUD (always shown with their word). On the tree every scar uses the one accent. */
export const SEVERITY_COLOR: Record<Severity, string> = {
  high: '#FF5A36',
  medium: '#E8B341',
  low: '#8A8F98',
}

export function worst(flags: Flag[]): Severity | undefined {
  let best: Severity | undefined
  for (const f of flags) if (!best || SEVERITY_RANK[f.severity] > SEVERITY_RANK[best]) best = f.severity
  return best
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

const YEAR_MS = 365.25 * 24 * 3600 * 1000

/** `layers` lets a live run pass only the layers seen so far. */
export function toTreeModel(v: Verification, layers: Layer[] = v.layers): TreeModel {
  const sorted = [...layers].sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt)).slice(-MAX_RINGS)
  const flagById = new Map(v.flags.map((f) => [f.id, f]))
  const endOfAll = Date.parse(v.completedAt ?? v.requestedAt)
  const first = sorted.length ? Date.parse(sorted[0].capturedAt) : endOfAll
  const live = layers !== v.layers
  const last = sorted.length ? Date.parse(sorted[sorted.length - 1].capturedAt) : endOfAll
  const t0first = first
  // A live run only knows the captures read so far: the tree is as old as they are, plus a sliver for the newest ring.
  const DAY = 24 * 3600 * 1000
  // The face spans the site's own history, first to newest capture plus a sliver for the newest ring, so the outermost
  // capture sits near the bark however short the history is (pass 5: 3 captures crowded the centre of an empty disc).
  // A live run only knows the captures read so far, likewise.
  const t1 = sorted.length
    ? last + Math.max((last - t0first) * (live ? 0.04 : 0.06), live ? 7 * DAY : 3 * DAY)
    : endOfAll
  const tEnd = live ? t1 : Math.max(endOfAll, last)
  // A history shorter than ~2 months (a site first captured days ago) would crush every line and scar into the pith:
  // the face then spans the last 60 days, so its capture(s) and scars sit out towards the bark where they can be seen.
  const MIN_SPAN = 60 * 24 * 3600 * 1000
  const t0 = Math.min(first, t1 - MIN_SPAN)
  const span = Math.max(t1 - t0, 1)
  // A thin pith so the first ring is visible even on a one-capture site.
  const PITH = 0.04
  const toR = (t: number) => PITH + (1 - PITH) * ((t - t0) / span)

  const rings: Ring[] = sorted.map((layer, i) => {
    const start = Date.parse(layer.capturedAt)
    const end = i + 1 < sorted.length ? Date.parse(sorted[i + 1].capturedAt) : t1
    const flags = layer.flagIds.map((id) => flagById.get(id)).filter((f): f is Flag => !!f)
    return { index: i, layer, start, end, at: toR(start), inner: i === 0 ? 0 : toR(start), outer: Math.max(toR(end), toR(start) + 0.012), flags, severity: worst(flags) }
  })
  // Flags not tied to a layer (adverse media, for example) go on the ring whose dates hold the flag's own date.
  const placed = new Set(rings.flatMap((r) => r.flags.map((f) => f.id)))
  for (const f of v.flags) {
    if (placed.has(f.id) || !rings.length) continue
    const at = f.at ? Date.parse(f.at) : t1
    if (live && at > t1) continue
    const ring = rings.find((r) => at >= r.start && at < r.end) ?? (at < rings[0].start ? rings[0] : rings[rings.length - 1])
    ring.flags = [...ring.flags, f]
    ring.severity = worst(ring.flags)
  }

  const years: YearMark[] = []
  const y0 = new Date(t0first).getUTCFullYear() + 1
  const y1 = new Date(t1).getUTCFullYear()
  for (let y = y0; y <= y1; y++) years.push({ year: y, radius: toR(Date.UTC(y, 0, 1)) })

  return {
    id: v.id,
    name: v.companyName ?? sorted[sorted.length - 1]?.facts.companyName ?? v.domain,
    domain: v.domain,
    ageYears: sorted.length ? (tEnd - first) / YEAR_MS : 0,
    rings,
    years,
    flagCount: rings.reduce((n, r) => n + r.flags.length, 0),
    scars: rings.flatMap((r) =>
      r.flags.map((f) => ({
        // On its capture's own line: the disc shows exactly one ring per capture, and a scar only lights a ring that
        // holds a finding (a band per finding date read as extra rings: 7 bands on a 3-capture site). The finding's own
        // date is in the HUD.
        radius: r.at,
        severity: f.severity,
        ring: r.index,
      })),
    ),
    seed: hash(v.domain),
  }
}

/** Ring under a normalised radius (0 centre, 1 bark), or -1. */
/** The capture nearest to radius r (each capture is drawn as a line at its own date). */
export function ringAt(model: TreeModel, r: number): number {
  if (!model.rings.length || r < 0 || r > 1) return -1
  // A click on a glowing scar opens that finding's ring, even when another capture line is closer.
  let scar: TreeModel['scars'][number] | null = null
  for (const sc of model.scars) if (Math.abs(sc.radius - r) < 0.025 && (!scar || Math.abs(sc.radius - r) < Math.abs(scar.radius - r))) scar = sc
  if (scar) return scar.ring
  let best = model.rings[0]
  for (const ring of model.rings) if (Math.abs(ring.at - r) < Math.abs(best.at - r)) best = ring
  return best.index
}

/** The quiet-tree cue applies only to a finished, complete check with captures and nothing above low. A failed,
 *  incomplete or empty check is never shown as "no findings". A fact, not a verdict. */
export function quietCheck(v: Verification): boolean {
  return (
    v.status === 'done' &&
    !v.error &&
    !(v.incomplete?.length) &&
    v.layers.length > 0 &&
    !v.flags.some((f) => f.severity !== 'low')
  )
}
