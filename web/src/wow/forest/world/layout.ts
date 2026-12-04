// WORLD lane: pure layout of the forest (no three.js scene objects). Tree size from web-history age and capture
// count, deterministic positions seeded by domain, grouped front to back by TreeGroup.
import type { ForestTree, Severity, TreeGroup } from '../../../../../shared/contract'
import { rng } from '../../treeGeometry'
import type { TreePlacement } from '../types'

const YEAR_MS = 365.25 * 24 * 3600 * 1000

export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export interface RingMark {
  /** Height on the trunk, world units above the ground. */
  y: number
  /** Trunk radius at that height. */
  r: number
  severity: Severity | null
}

export interface TreeDims {
  tree: ForestTree
  index: number
  years: number
  /** Full height including the crown. */
  height: number
  trunkHeight: number
  trunkRadius: number
  crownRadius: number
  rings: RingMark[]
  /** Spacing between ring marks, used to stack live rings on top. */
  ringStep: number
  seed: number
}

export interface Placed extends TreeDims {
  x: number
  z: number
  /** Seconds after start before this tree begins to rise. */
  delay: number
}

/** Trunk taper (yn = 0 at the ground, 1 at the trunk top); shared by the trunk geometry and the ring marks. */
export const taper = (yn: number) => (1 - 0.55 * yn) * (1 + 0.35 * Math.exp(-12 * yn))

function spanYears(t: ForestTree): number {
  const first = Date.parse(t.firstSeenAt ?? t.rings[0]?.at ?? '')
  const last = Date.parse(t.lastCapturedAt ?? t.rings[t.rings.length - 1]?.at ?? '')
  if (!isFinite(first) || !isFinite(last) || t.rings.length <= 1) return 0
  return Math.max(0, (last - first) / YEAR_MS)
}

export function dimsOf(tree: ForestTree, index: number): TreeDims {
  const n = tree.rings.length
  const years = spanYears(tree)
  // sqrt growth: a 10-year site is about 5x a one-capture sapling, never 20x.
  const height = n === 0 ? 0.75 : 0.95 + 1.15 * Math.sqrt(Math.min(years, 16))
  const trunkHeight = height * 0.8
  const trunkRadius = 0.05 + 0.075 * Math.sqrt(Math.min(n, 48) / 12)
  const crownRadius = 0.28 + 0.21 * height
  const lo = 0.08
  const hi = n > 6 ? 0.74 : 0.6
  const ringStep = n > 1 ? ((hi - lo) * trunkHeight) / (n - 1) : 0.12 * trunkHeight
  const rings: RingMark[] = tree.rings.map((ring, i) => {
    const yn = n === 1 ? (lo + hi) / 2 : lo + ((hi - lo) * i) / (n - 1)
    return { y: yn * trunkHeight, r: trunkRadius * taper(yn), severity: ring.severity }
  })
  return { tree, index, years, height, trunkHeight, trunkRadius, crownRadius, rings, ringStep, seed: hash(tree.domain) }
}

/** Where the k-th live ring (k = 0 first) sits on a tree: stacked above its newest ring. */
export function liveRingAt(d: TreeDims, k: number): RingMark {
  const top = d.rings.length ? d.rings[d.rings.length - 1].y : 0.3 * d.trunkHeight
  const step = Math.min(Math.max(d.ringStep, 0.07), 0.3)
  const y = Math.min(top + step * (k + 1), 0.94 * d.trunkHeight)
  return { y, r: d.trunkRadius * taper(y / d.trunkHeight), severity: null }
}

/** Grove ellipse: a little deeper than wide, so the forest fits the strip the HUD leaves free and uses its height. */
const GX = 0.95
const GZ = 1.1

const EVALUATED: TreeGroup[] = ['young_licensed', 'licensed', 'warned']

/** Scatter trees in an ellipse around (cx, cz) without overlaps, seeded by each domain. */
function grove(items: TreeDims[], cx: number, cz: number, out: Placed[], delayBase: number) {
  if (!items.length) return
  const sorted = [...items].sort((a, b) => b.height - a.height || a.tree.domain.localeCompare(b.tree.domain))
  const area = sorted.reduce((s, d) => s + Math.PI * (d.crownRadius * 0.9 + 0.35) ** 2, 0)
  let R = Math.sqrt(area / Math.PI) * 1.35 + 0.6
  const local: Placed[] = []
  for (const d of sorted) {
    const rand = rng(d.seed)
    let placed: Placed | null = null
    for (let attempt = 0; attempt < 400 && !placed; attempt++) {
      if (attempt && attempt % 40 === 0) R *= 1.08
      const a = rand() * Math.PI * 2
      const rr = Math.sqrt(rand()) * R
      const x = cx + Math.cos(a) * rr * GX
      const z = cz + Math.sin(a) * rr * GZ
      const ok = [...out, ...local].every((o) => Math.hypot(o.x - x, o.z - z) > (o.crownRadius + d.crownRadius) * 0.85 + 0.25)
      if (ok) placed = { ...d, x, z, delay: delayBase + rand() * 0.3 }
    }
    local.push(placed ?? { ...d, x: cx + R * 1.3, z: cz - R, delay: delayBase })
  }
  out.push(...local)
}

/** A row of trees centred on x = 0 at depth z, wrapping onto further rows when long. */
function row(items: TreeDims[], z: number, out: Placed[], delayBase: number, jitter: number): number {
  if (!items.length) return z
  const perRow = 7
  let zz = z
  for (let start = 0; start < items.length; start += perRow) {
    const chunk = items.slice(start, start + perRow)
    const widths = chunk.map((d) => Math.max(d.crownRadius * 2 + 0.9, 2.4))
    const total = widths.reduce((s, w) => s + w, 0)
    let x = -total / 2
    chunk.forEach((d, i) => {
      const rand = rng(d.seed)
      const cx = x + widths[i] / 2
      out.push({ ...d, x: cx + (rand() - 0.5) * jitter, z: zz + (rand() - 0.5) * jitter, delay: delayBase + Math.min(i * 0.05, 0.3) })
      x += widths[i]
    })
    zz -= 2.6
  }
  return zz + 2.6
}

export interface ForestLayout {
  trees: Placed[]
  byDomain: Map<string, Placed>
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number; maxH: number }
  frontZ: number
  placements: Record<string, TreePlacement>
}

export function layoutForest(input: ForestTree[]): ForestLayout {
  const dims = input.map(dimsOf)
  const of = (g: TreeGroup) => dims.filter((d) => d.tree.group === g)
  const out: Placed[] = []
  const frontZ = 6
  const lastWatch = row(of('watching'), frontZ, out, 0, 0.5)
  const caseZ = lastWatch - (of('watching').length ? 3.4 : 0)
  const lastCase = row(of('case'), caseZ, out, 0.1, 0.9)

  const left = [...of('young_licensed'), ...of('licensed')]
  const right = of('warned')
  const rOf = (xs: TreeDims[]) => Math.sqrt(xs.reduce((s, d) => s + Math.PI * (d.crownRadius * 0.9 + 0.35) ** 2, 0) / Math.PI) * 1.35 + 0.6
  const rl = rOf(left)
  const rr = rOf(right)
  const back = lastCase - (of('case').length ? 3.2 : 0) - Math.max(rl, rr) * GZ
  if (left.length && right.length) {
    grove(left, -(rl * GX + 0.5), back, out, 0.25)
    grove(right, rr * GX + 0.5, back, out, 0.3)
  } else grove(left.length ? left : right, 0, back, out, 0.25)
  // Any group not in GROUP_ORDER (future values) still gets a place, far back.
  const known = new Set(out.map((p) => p.tree.domain))
  const rest = dims.filter((d) => !known.has(d.tree.domain) && !EVALUATED.includes(d.tree.group))
  grove(rest, 0, back - Math.max(rl, rr) - 4, out, 0.4)

  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, maxH: 1 }
  for (const p of out) {
    bounds.minX = Math.min(bounds.minX, p.x - p.crownRadius)
    bounds.maxX = Math.max(bounds.maxX, p.x + p.crownRadius)
    bounds.minZ = Math.min(bounds.minZ, p.z - p.crownRadius)
    bounds.maxZ = Math.max(bounds.maxZ, p.z + p.crownRadius)
    bounds.maxH = Math.max(bounds.maxH, p.height)
  }
  if (!out.length) Object.assign(bounds, { minX: -4, maxX: 4, minZ: -4, maxZ: 4 })
  const placements: Record<string, TreePlacement> = {}
  for (const p of out)
    placements[p.tree.domain] = { domain: p.tree.domain, group: p.tree.group, position: [p.x, 0, p.z], height: p.height, radius: p.crownRadius }
  return { trees: out, byDomain: new Map(out.map((p) => [p.tree.domain, p])), bounds, frontZ, placements }
}
