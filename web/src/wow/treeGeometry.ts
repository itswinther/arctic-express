// Procedural tree from a company's web-history age: older site → taller, thicker, more branched tree.
// Built once per company with a seeded random generator, so the same domain always grows the same tree.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A tube whose radius follows `radiusAt(t)`, with UVs scaled to world length so the bark texture keeps its size. */
function taperedTube(curve: THREE.Curve<THREE.Vector3>, radiusAt: (t: number) => number, lengthSegs: number, radialSegs: number) {
  const frames = curve.computeFrenetFrames(lengthSegs, false)
  const length = curve.getLength()
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs
    curve.getPointAt(t, p)
    const r = radiusAt(t)
    const N = frames.normals[i]
    const B = frames.binormals[i]
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2
      n.set(0, 0, 0).addScaledVector(N, Math.cos(a)).addScaledVector(B, Math.sin(a)).normalize()
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r)
      nor.push(n.x, n.y, n.z)
      // Around: texture wraps ~once per 0.6 m of circumference; along: once per 0.8 m.
      uv.push((j / radialSegs) * Math.max(1, Math.round((2 * Math.PI * r) / 0.6)), (t * length) / 0.8)
    }
  }
  for (let i = 0; i < lengthSegs; i++)
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j
      const b = a + radialSegs + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

export interface TreeShape {
  wood: THREE.BufferGeometry
  leaves: THREE.Matrix4[]
  height: number
  trunkRadius: number
  /** Height on the trunk where the cross-section was "cut". */
  cutHeight: number
  /** The trunk's centre line and radius, t = 0 at the root to 1 where the leader starts (scar notches sit on it). */
  trunkAt: (t: number) => { point: THREE.Vector3; radius: number }
}

const cache = new Map<string, TreeShape>()

/** Cached: the same company always gets the same tree, and the geometry is built once. */
export function growTree(ageYears: number, seed: number): TreeShape {
  const key = `${seed}:${ageYears.toFixed(3)}`
  let shape = cache.get(key)
  if (!shape) cache.set(key, (shape = buildTree(ageYears, seed)))
  return shape
}

function buildTree(ageYears: number, seed: number): TreeShape {
  const rand = rng(seed)
  const years = Math.min(Math.max(ageYears, 0.05), 14)
  const trunkLength = Math.min(0.5 + 0.25 * years, 3.4)
  const trunkRadius = Math.min(0.025 + 0.022 * years, 0.3)
  const depth = years < 0.6 ? 1 : years < 2.5 ? 2 : years < 6 ? 3 : 4
  const parts: THREE.BufferGeometry[] = []
  const leaves: THREE.Matrix4[] = []
  const up = new THREE.Vector3(0, 1, 0)
  let top = 0
  let trunkAt: TreeShape['trunkAt'] = (t) => ({ point: new THREE.Vector3(0, t * trunkLength, 0), radius: trunkRadius })

  const branch = (start: THREE.Vector3, dir: THREE.Vector3, length: number, r0: number, level: number, isTrunk: boolean) => {
    // A gently bent curve: three control points drift sideways and lift towards the light.
    const pts = [start.clone()]
    const d = dir.clone()
    for (let k = 1; k <= 3; k++) {
      d.add(new THREE.Vector3(rand() - 0.5, isTrunk ? 0 : 0.25, rand() - 0.5).multiplyScalar(isTrunk ? 0.18 : 0.45)).normalize()
      pts.push(pts[k - 1].clone().addScaledVector(d, length / 3))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const r1 = r0 * (level === 0 ? 0.25 : 0.5)
    const radiusAt = (t: number) => {
      const base = THREE.MathUtils.lerp(r0, r1, t)
      return isTrunk ? base * (1 + 0.45 * Math.exp(-t * 14)) : base
    }
    if (isTrunk) trunkAt = (t) => ({ point: curve.getPointAt(t), radius: radiusAt(t) })
    parts.push(taperedTube(curve, radiusAt, isTrunk ? 18 : level > 1 ? 7 : 5, isTrunk ? 14 : level > 1 ? 8 : 5))
    const end = pts[3]
    top = Math.max(top, end.y)

    if (level === 0) {
      // Leaf cluster around the tip.
      const count = years < 0.6 ? 10 : 30
      const spread = 0.18 + 0.05 * Math.min(years, 6)
      for (let i = 0; i < count; i++) {
        const p = end.clone().add(new THREE.Vector3(rand() - 0.5, rand() * 0.8 - 0.2, rand() - 0.5).multiplyScalar(spread * 2))
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI))
        const s = 0.7 + rand() * 0.6
        leaves.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s)))
        top = Math.max(top, p.y)
      }
      return
    }
    const children = isTrunk ? 4 : 3
    for (let c = 0; c < children; c++) {
      const t = isTrunk ? 0.55 + (c / children) * 0.4 : 0.45 + rand() * 0.5
      const at = curve.getPointAt(t)
      const tangent = curve.getTangentAt(t)
      const axis = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(rand() - 0.5, 0, rand() - 0.5)).normalize()
      const around = (c / children) * Math.PI * 2 + rand() * 0.8
      const childDir = tangent.clone().applyAxisAngle(axis, 0.6 + rand() * 0.45).applyAxisAngle(up, around).normalize()
      childDir.y = Math.max(childDir.y, 0.15)
      branch(at, childDir.normalize(), length * (isTrunk ? 0.55 : 0.68), radiusAt(t) * 0.62, level - 1, false)
    }
    if (isTrunk) {
      // The leader carries on upwards so the crown has a top.
      branch(end, dir.clone().add(new THREE.Vector3(0, 0.6, 0)).normalize(), length * 0.42, r1, level - 1, false)
    }
  }

  branch(new THREE.Vector3(0, -0.05, 0), up.clone(), trunkLength, trunkRadius, depth, true)
  const wood = mergeGeometries(parts)!
  parts.forEach((p) => p.dispose())
  return { wood, leaves, height: top, trunkRadius, cutHeight: Math.min(trunkLength * 0.3, 0.9), trunkAt }
}

/** A leaf card drawn on a canvas: an alpha-tested oval leaf with a midrib. */
/** The crown as a point cloud: a few points scattered around every leaf position (wireframe-instrument look). */
export function crownPoints(shape: TreeShape, seed: number): THREE.BufferGeometry {
  const key = shape
  const hit = crownCache.get(key)
  if (hit) return hit
  const rand = rng(seed + 11)
  const pos: number[] = []
  const shade: number[] = []
  const p = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const sc = new THREE.Vector3()
  for (const m of shape.leaves) {
    m.decompose(p, q, sc)
    for (let k = 0; k < 4; k++) {
      pos.push(p.x + (rand() - 0.5) * 0.14, p.y + (rand() - 0.5) * 0.12, p.z + (rand() - 0.5) * 0.14)
      shade.push(0.45 + rand() * 0.55)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1))
  crownCache.set(key, g)
  return g
}
const crownCache = new WeakMap<TreeShape, THREE.BufferGeometry>()

/** Wood as a triangulated wireframe, built once per tree. */
export function woodWire(shape: TreeShape): THREE.WireframeGeometry {
  let g = wireCache.get(shape)
  if (!g) wireCache.set(shape, (g = new THREE.WireframeGeometry(shape.wood)))
  return g
}
const wireCache = new WeakMap<TreeShape, THREE.WireframeGeometry>()

export function leafTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.translate(64, 64)
  g.rotate(-Math.PI / 4)
  const grad = g.createLinearGradient(-50, 0, 50, 0)
  grad.addColorStop(0, '#d9d9d9')
  grad.addColorStop(1, '#ffffff')
  g.fillStyle = grad
  g.beginPath()
  g.moveTo(-56, 0)
  g.quadraticCurveTo(0, -34, 56, 0)
  g.quadraticCurveTo(0, 34, -56, 0)
  g.fill()
  g.strokeStyle = 'rgba(90,90,90,0.5)'
  g.lineWidth = 2.5
  g.beginPath()
  g.moveTo(-54, 0)
  g.lineTo(52, 0)
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
