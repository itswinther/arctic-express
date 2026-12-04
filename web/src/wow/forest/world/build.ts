// WORLD lane: turns the laid-out forest into a few big draw calls: instanced trunks, capture rings, scar bands and
// pins; merged branch lines and crown points. Each vertex or instance carries `aTree` (the tree's index into the
// state texture). Scar meshes keep spare capacity for live scars.
import * as THREE from 'three'
import type { Severity } from '../../../../../shared/contract'
import { rng } from '../../treeGeometry'
import { taper, type ForestLayout, type Placed, type RingMark } from './layout'
import { PIN_RGB, SCAR_RGB } from './materials'

export const LIVE_CAPACITY = 64
/** Pins face the home camera (a little right of straight on). */
export const PIN_AZ = 0.22

function trunkGeometry() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 7, 10, true)
  g.translate(0, 0.5, 0)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const s = taper(p.getY(i))
    p.setXYZ(i, p.getX(i) * s, p.getY(i), p.getZ(i) * s)
  }
  g.computeVertexNormals()
  return g
}

function setTree(geo: THREE.BufferGeometry, ids: number[]) {
  geo.setAttribute('aTree', new THREE.InstancedBufferAttribute(new Float32Array(ids), 1))
}

export interface ScarSlot {
  tree: number
  mark: RingMark
  severity: Severity
  start: number // seconds (performance.now()/1000), -1 for a static scar
}

export class ScarMeshes {
  bands: THREE.InstancedMesh
  pins: THREE.InstancedMesh
  private bandCount = 0
  private pinCount = 0
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()

  constructor(
    capacity: number,
    bandMat: THREE.Material,
    pinMat: THREE.Material,
    private trees: Placed[],
  ) {
    const bandGeo = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true)
    const pinGeo = new THREE.OctahedronGeometry(1, 0)
    for (const g of [bandGeo, pinGeo]) {
      g.setAttribute('aTree', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1))
      g.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3))
      g.setAttribute('aStart', new THREE.InstancedBufferAttribute(new Float32Array(capacity).fill(-1), 1))
    }
    this.bands = new THREE.InstancedMesh(bandGeo, bandMat, capacity)
    this.pins = new THREE.InstancedMesh(pinGeo, pinMat, capacity)
    for (const mesh of [this.bands, this.pins]) {
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    }
    this.bands.name = 'forest-scar-bands'
    this.pins.name = 'forest-scar-pins'
  }

  private write(mesh: THREE.InstancedMesh, i: number, tree: number, color: THREE.Color, start: number) {
    const g = mesh.geometry
    ;(g.attributes.aTree as THREE.BufferAttribute).setX(i, tree)
    ;(g.attributes.aColor as THREE.BufferAttribute).setXYZ(i, color.r, color.g, color.b)
    ;(g.attributes.aStart as THREE.BufferAttribute).setX(i, start)
    for (const k of ['aTree', 'aColor', 'aStart']) g.attributes[k].needsUpdate = true
    mesh.instanceMatrix.needsUpdate = true
  }

  add(s: ScarSlot): boolean {
    if (this.bandCount >= this.bands.instanceMatrix.count) return false
    const t = this.trees[s.tree]
    const thick = s.severity === 'high' ? 0.085 : s.severity === 'medium' ? 0.06 : 0.028
    const grow = s.severity === 'low' ? 1.04 : 1.1
    this.m.compose(new THREE.Vector3(t.x, s.mark.y, t.z), this.q.identity(), new THREE.Vector3(s.mark.r * grow, thick, s.mark.r * grow))
    this.bands.setMatrixAt(this.bandCount, this.m)
    this.write(this.bands, this.bandCount, s.tree, SCAR_RGB[s.severity], s.start)
    this.bands.count = ++this.bandCount
    if (s.severity !== 'low') {
      const size = s.severity === 'high' ? 0.06 : 0.045
      const d = s.mark.r * 1.1 + size * 0.7
      const pos = new THREE.Vector3(t.x + Math.sin(PIN_AZ) * d, s.mark.y, t.z + Math.cos(PIN_AZ) * d)
      this.m.compose(pos, this.q.setFromEuler(new THREE.Euler(0, PIN_AZ, 0)), new THREE.Vector3(size * 0.8, size * 1.3, size * 0.8))
      this.pins.setMatrixAt(this.pinCount, this.m)
      this.write(this.pins, this.pinCount, s.tree, PIN_RGB[s.severity], s.start)
      this.pins.count = ++this.pinCount
    }
    return true
  }

  dispose() {
    this.bands.geometry.dispose()
    this.pins.geometry.dispose()
  }
}

export interface ForestMeshes {
  trunks: THREE.InstancedMesh
  rings: THREE.InstancedMesh
  scars: ScarMeshes
  branches: THREE.LineSegments
  watch: THREE.LineSegments
  crowns: THREE.Points
  dispose: () => void
}

export function buildForest(layout: ForestLayout, mats: { trunk: THREE.Material; ring: THREE.Material; band: THREE.Material; pin: THREE.Material; branch: THREE.Material; watch: THREE.Material; crown: THREE.Material }): ForestMeshes {
  const trees = layout.trees
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()

  // Trunks.
  const trunkGeo = trunkGeometry()
  setTree(trunkGeo, trees.map((_, i) => i))
  const trunks = new THREE.InstancedMesh(trunkGeo, mats.trunk, Math.max(trees.length, 1))
  trunks.count = trees.length
  trees.forEach((t, i) => trunks.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, 0, t.z), q, new THREE.Vector3(t.trunkRadius, t.trunkHeight, t.trunkRadius))))
  trunks.name = 'forest-trunks'

  // Capture rings with nothing found (scar rings get their own band).
  const plain: { tree: number; mark: RingMark }[] = []
  trees.forEach((t, i) => t.rings.forEach((mark) => !mark.severity && plain.push({ tree: i, mark })))
  const ringGeo = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true)
  setTree(ringGeo, plain.map((p) => p.tree))
  const rings = new THREE.InstancedMesh(ringGeo, mats.ring, Math.max(plain.length, 1))
  rings.count = plain.length
  plain.forEach((p, i) => {
    const t = trees[p.tree]
    rings.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, p.mark.y, t.z), q, new THREE.Vector3(p.mark.r * 1.035, 0.018, p.mark.r * 1.035)))
  })
  rings.name = 'forest-capture-rings'

  // Scars.
  const statics: ScarSlot[] = []
  trees.forEach((t, i) => t.rings.forEach((mark) => mark.severity && statics.push({ tree: i, mark, severity: mark.severity, start: -1 })))
  const scars = new ScarMeshes(statics.length + LIVE_CAPACITY, mats.band, mats.pin, trees)
  statics.forEach((s) => scars.add(s))

  // Branches and crowns, merged, seeded by domain.
  const lp: number[] = []
  const lt: number[] = []
  const pp: number[] = []
  const pt: number[] = []
  const ps: number[] = []
  const wp: number[] = []
  const wt: number[] = []
  const wa: number[] = []
  const v = new THREE.Vector3()
  trees.forEach((t, i) => {
    const rand = rng(t.seed ^ 0x9e3779b9)
    const base = new THREE.Vector3(t.x, 0, t.z)
    const seg = (a: THREE.Vector3, b: THREE.Vector3) => {
      lp.push(a.x, a.y, a.z, b.x, b.y, b.z)
      lt.push(i, i)
    }
    const puff = (c: THREE.Vector3, r: number, n: number) => {
      for (let k = 0; k < n; k++) {
        v.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(r * Math.cbrt(rand()))
        pp.push(c.x + v.x, c.y + v.y * 0.75, c.z + v.z)
        pt.push(i)
        ps.push(0.45 + rand() * 0.55)
      }
    }
    const limb = (from: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number) => {
      let p = from.clone()
      const d = dir.clone()
      for (let s = 0; s < 3; s++) {
        d.add(new THREE.Vector3((rand() - 0.5) * 0.4, 0.18, (rand() - 0.5) * 0.4)).normalize()
        const n = p.clone().addScaledVector(d, len / 3)
        seg(p, n)
        if (s === 1 && depth > 0) {
          const side = new THREE.Vector3(-d.z, 0.2, d.x).multiplyScalar(rand() < 0.5 ? 1 : -1).add(d).normalize()
          limb(n, side, len * 0.5, depth - 1)
        }
        p = n
      }
      puff(p, Math.max(0.12, len * 0.42), Math.round(10 + len * 22))
    }
    const top = base.clone().setY(t.trunkHeight)
    const sapling = t.tree.rings.length <= 1
    const k = sapling ? 2 : Math.min(9, Math.max(3, 2 + Math.floor(t.years * 0.9)))
    for (let b = 0; b < k; b++) {
      const yn = sapling ? 0.7 + 0.2 * b : 0.5 + (0.45 * b) / Math.max(k - 1, 1) + (rand() - 0.5) * 0.05
      const a = b * 2.39996 + rand() * 0.6
      const el = 0.45 + rand() * 0.45
      const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el))
      const len = t.crownRadius * (0.75 + rand() * 0.3) * (1 - (0.35 * b) / k)
      limb(base.clone().setY(yn * t.trunkHeight), dir, len, sapling ? 0 : 1)
    }
    // Watched merchants stand in a survey circle with ticks (the monitored front row reads at a glance).
    if (t.tree.group === 'watching') {
      const alert = (t.tree.monitor?.openAlerts ?? 0) > 0 ? 1 : 0
      const R = Math.max(t.crownRadius * 0.95, 0.75)
      const at = (a: number, r: number) => new THREE.Vector3(t.x + Math.cos(a) * r, 0.03, t.z + Math.sin(a) * r)
      const wseg = (a: THREE.Vector3, b: THREE.Vector3) => {
        wp.push(a.x, a.y, a.z, b.x, b.y, b.z)
        wt.push(i, i)
        wa.push(alert, alert)
      }
      for (let s = 0; s < 96; s++) {
        const a0 = (s / 96) * Math.PI * 2
        const a1 = ((s + 1) / 96) * Math.PI * 2
        wseg(at(a0, R), at(a1, R))
        if (s % 2 === 0) wseg(at(a0, R + 0.09), at(a1, R + 0.09))
        if (s % 8 === 0) wseg(at(a0, R), at(a0, R + 0.2))
      }
    }
    // The leader carries the trunk to the full height.
    const crownTop = base.clone().setY(t.height)
    seg(top, crownTop)
    puff(crownTop.clone().setY(t.height - t.crownRadius * 0.3), t.crownRadius * 0.45, Math.round(12 + t.crownRadius * 30))
  })
  const branchGeo = new THREE.BufferGeometry()
  branchGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3))
  branchGeo.setAttribute('aTree', new THREE.Float32BufferAttribute(lt, 1))
  const branches = new THREE.LineSegments(branchGeo, mats.branch)
  branches.frustumCulled = false
  branches.name = 'forest-branches'
  const watchGeo = new THREE.BufferGeometry()
  watchGeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3))
  watchGeo.setAttribute('aTree', new THREE.Float32BufferAttribute(wt, 1))
  watchGeo.setAttribute('aAlert', new THREE.Float32BufferAttribute(wa, 1))
  const watch = new THREE.LineSegments(watchGeo, mats.watch)
  watch.frustumCulled = false
  watch.name = 'forest-watch-circles'
  const crownGeo = new THREE.BufferGeometry()
  crownGeo.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3))
  crownGeo.setAttribute('aTree', new THREE.Float32BufferAttribute(pt, 1))
  crownGeo.setAttribute('shade', new THREE.Float32BufferAttribute(ps, 1))
  const crowns = new THREE.Points(crownGeo, mats.crown)
  crowns.frustumCulled = false
  crowns.name = 'forest-crowns'
  for (const mesh of [trunks, rings]) mesh.frustumCulled = false

  return {
    trunks,
    rings,
    scars,
    branches,
    watch,
    crowns,
    dispose: () => {
      trunkGeo.dispose()
      ringGeo.dispose()
      branchGeo.dispose()
      watchGeo.dispose()
      crownGeo.dispose()
      scars.dispose()
    },
  }
}

/** Nearest hit of a ray on a vertical cylinder (x, z, radius R, y from y0 to y1), or Infinity. */
function hitCylinder(o: THREE.Vector3, d: THREE.Vector3, x: number, z: number, R: number, y0: number, y1: number): number {
  const a = d.x * d.x + d.z * d.z
  if (a < 1e-9) return Infinity
  const ox = o.x - x
  const oz = o.z - z
  const b = 2 * (ox * d.x + oz * d.z)
  const c = ox * ox + oz * oz - R * R
  const disc = b * b - 4 * a * c
  if (disc < 0) return Infinity
  const sq = Math.sqrt(disc)
  for (const t of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
    if (t <= 0) continue
    const y = o.y + d.y * t
    if (y >= y0 && y <= y1) return t
  }
  return Infinity
}

/**
 * The tree under a ray, or -1. The trunk (with its bands and pins) wins over any crown, so a click on a scar band
 * always lands on that band's tree; otherwise the nearest crown.
 */
export function pickTree(ray: THREE.Ray, trees: Placed[], growth: Float32Array): number {
  let trunk = -1
  let trunkT = Infinity
  let crown = -1
  let crownT = Infinity
  for (let i = 0; i < trees.length; i++) {
    const t = trees[i]
    const g = growth[i]
    const tt = hitCylinder(ray.origin, ray.direction, t.x, t.z, Math.max(t.trunkRadius * 1.9, 0.14), 0, t.trunkHeight * g * 1.02)
    if (tt < trunkT) {
      trunkT = tt
      trunk = i
    }
    const ct = hitCylinder(ray.origin, ray.direction, t.x, t.z, Math.max(t.crownRadius * 0.7, 0.32), t.trunkHeight * 0.4 * g, t.height * g * 1.03)
    if (ct < crownT) {
      crownT = ct
      crown = i
    }
  }
  return trunk >= 0 ? trunk : crown
}
