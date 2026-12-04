// WORLD lane: the forest. Every checked company is a tree: height from its web-history age, one ring per capture,
// scars where its site changed (high = accent, medium = amber, low = a quiet grey line). Watched merchants stand
// in front, open cases next, evaluated firms in groves behind. Live scars grow as new glowing rings on top.
// Values, never verdicts: trees differ only in size and scars.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Billboard, OrbitControls, Text } from '@react-three/drei'
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import type { ForestTree } from '../../../../../shared/contract'
import { Aurora } from '../../Aurora'
import { Dust, monoFont, WireGround } from '../../Instrument'
import { C } from '../../theme'
import { useForest } from '../store'
import { HANDOVER_KEY, type ForestWorldProps, type Handover, type LiveScar } from '../types'
import { buildForest, pickTree, PIN_AZ, type ForestMeshes } from './build'
import { layoutForest, liveRingAt, type ForestLayout } from './layout'
import { branchMaterial, crownMaterial, makeShared, ringMaterial, scarMaterial, trunkMaterial, watchMaterial } from './materials'
import type { Placed } from './layout'

const FOV = 32
const HOME_AZ = PIN_AZ
const HOME_POLAR = 1.12
const GROW_S = 1.1
const FLY_S = 1.4
const LEAVE_FADE_S = 0.7
const LEAVE_CAM_S = 1.0
/** Azimuth drift carried through the hand-over (rad/s); /wow keeps it going. */
const HANDOVER_DRIFT = 0.08
/** When this module's forest mounted: a `leaving` older than that is stale (the user came back), never dissolve on it. */
let mountedAt = 0
/** The hand-over in progress, if it started after this mount. */
function activeLeaving() {
  const l = useForest.getState().leaving
  return l && l.at >= mountedAt ? l : null
}

const ease = (x: number) => {
  const t = Math.min(Math.max(x, 0), 1)
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Dev/test aids: ?forestTile=200 tiles the trees to ~200 (perf check); ?livetest adds a live scar after 4 s. */
function tiled(trees: ForestTree[]): ForestTree[] {
  const want = Number(new URLSearchParams(location.search).get('forestTile') ?? 0)
  if (!want || !trees.length) return trees
  const out: ForestTree[] = [...trees]
  for (let k = 1; out.length < want; k++)
    for (const t of trees) {
      if (out.length >= want) break
      if (t.group === 'watching') continue
      out.push({ ...t, domain: `${t.domain}~${k}` })
    }
  return out
}

type Pose = { target: THREE.Vector3; r: number; theta: number; phi: number }

/** Pixels INTERACTION's HUD covers at desktop widths: the company list on the left, the alert rail / card on the right. */
export function hudInsets(width: number) {
  return width >= 1000 ? { left: 380, right: 450 } : { left: 0, right: 0 }
}
/** Fraction of the width left free by the HUD, and the free area's horizontal range in NDC. */
function freeArea(width: number) {
  const w = Math.max(width, 1)
  const { left, right } = hudInsets(w)
  return { frac: (w - left - right) / w, x0: -1 + (2 * left) / w, x1: 1 - (2 * right) / w, shift: (right - left) / 2 / w }
}

function homePose(layout: ForestLayout, aspect: number, freeFrac = 1): Pose {
  const b = layout.bounds
  const W = b.maxX - b.minX + 1.5
  const D = b.maxZ - b.minZ
  const narrow = aspect < 1
  const vf = THREE.MathUtils.degToRad(FOV) / 2
  // Fit the forest into the part of the view the HUD leaves free.
  const hf = Math.atan(Math.tan(vf) * aspect * freeFrac)
  const fitW = ((narrow ? Math.min(W, 9) : W) / 2) / Math.tan(hf)
  const fitH = (b.maxH * 1.4) / Math.tan(vf)
  const r = Math.max(fitW * 0.84 + D * 0.1, fitH, 9)
  const target = new THREE.Vector3((b.minX + b.maxX) / 2, b.maxH * (narrow ? 0.2 : 0.32), THREE.MathUtils.lerp(b.maxZ, b.minZ, narrow ? 0.12 : 0.34))
  return { target, r, theta: HOME_AZ, phi: HOME_POLAR }
}

function treePose(layout: ForestLayout, domain: string): Pose | null {
  const t = layout.byDomain.get(domain)
  if (!t) return null
  // Whole tree in view, base to crown, with some forest around it: ~1.6x its height fills the view's height.
  const vf = THREE.MathUtils.degToRad(FOV) / 2
  const r = Math.max((t.height * 0.85) / Math.tan(vf), 7) + t.crownRadius * 1.5
  // The film offset (see CameraRig) already keeps the tree left of INTERACTION's card.
  // A little from above, so the neighbours in front cover less of it.
  return { target: new THREE.Vector3(t.x, t.height * 0.5, t.z), r, theta: HOME_AZ, phi: 1.1 }
}

/**
 * Hand-over pose: keeps the viewer's direction (current azimuth plus the drift it will carry), eases the polar angle
 * a little toward 1.2 rad, and dollies in so the whole tree fills ~58 % of the view height, centred on its axis.
 */
function handoverPose(layout: ForestLayout, domain: string, from: Pose, drift: number): Pose | null {
  const t = layout.byDomain.get(domain)
  if (!t) return null
  const vf = THREE.MathUtils.degToRad(FOV) / 2
  // 0.62 on the level lands at ~0.58 of the view from this slightly raised angle (measured).
  const r = Math.max(t.height / (0.62 * 2 * Math.tan(vf)), 3)
  return { target: new THREE.Vector3(t.x, t.height * 0.46, t.z), r, theta: from.theta + drift * LEAVE_CAM_S * 0.5, phi: from.phi + (1.2 - from.phi) * 0.5 }
}

/** Pose as a vector [tx, ty, tz, r, theta, phi] so flights and springs can carry velocity. */
type PV = number[]
const toPV = (p: Pose): PV => [p.target.x, p.target.y, p.target.z, p.r, p.theta, p.phi]
const fromPV = (v: PV): Pose => ({ target: new THREE.Vector3(v[0], v[1], v[2]), r: v[3], theta: v[4], phi: v[5] })
type Flight = { p0: PV; v0: PV; p1: PV; v1: PV; start: number; dur: number; done?: () => void }
/** Cubic Hermite position and velocity (per second) of a flight at time `now`. */
function sampleFlight(f: Flight, now: number) {
  const T = f.dur
  const s = Math.min(Math.max((now - f.start) / (T * 1000), 0), 1)
  const s2 = s * s
  const s3 = s2 * s
  const pos = f.p0.map((p0, k) => (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * T * f.v0[k] + (-2 * s3 + 3 * s2) * f.p1[k] + (s3 - s2) * T * f.v1[k])
  const vel = f.p0.map((p0, k) => ((6 * s2 - 6 * s) * p0 + (-6 * s2 + 6 * s) * f.p1[k]) / T + (3 * s2 - 4 * s + 1) * f.v0[k] + (3 * s2 - 2 * s) * f.v1[k])
  return { pos, vel, s }
}
/** Shortest signed angle from a to b. */
const dAng = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

type Ctl = THREE.EventDispatcher<{ start: object; end: object }> & { target: THREE.Vector3; enabled: boolean; maxDistance: number }

/** Opening move, damped orbit with limits, idle drift, fly-to on select (then arrive), fly home on deselect. */
function CameraRig({ layout, reducedMotion }: { layout: ForestLayout; reducedMotion: boolean }) {
  const controls = useThree((s) => s.controls) as unknown as Ctl | null
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const aspect = size.width / Math.max(size.height, 1)
  const area = freeArea(size.width)
  const free = area.frac
  const shift = area.shift
  const home = useMemo(() => homePose(layout, aspect, free), [layout, aspect, free])
  // Shift the picture so its centre sits in the middle of the area the HUD leaves free; during the hand-over the
  // shift eases out with the camera so the tree ends centred, like /wow.
  const filmFor = (f: number) => f * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect * camera.getFilmWidth()
  /**
   * Flights are cubic Hermite curves in pose space: they start with the camera's measured velocity and end with a
   * chosen one (zero for a fly-in, the drift for the hand-over), so a new target mid-flight bends the path instead
   * of restarting it: no snap, no kink.
   */
  const fly = useRef<Flight | null>(null)
  const vel = useRef<PV>([0, 0, 0, 0, 0, 0])
  const prev = useRef<PV | null>(null)
  const driftAfter = useRef(0)
  const lastInput = useRef(-1e9)
  const started = useRef(false)
  const dragging = useRef(false)
  const panning = useRef<string | null>(null)
  const handoverDomain = useRef<string | null>(null)
  const leaveFilm0 = useRef(0)

  const current = (): Pose => {
    const target = controls?.target.clone() ?? home.target.clone()
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target))
    return { target, r: s.radius, theta: s.theta, phi: s.phi }
  }
  const apply = (p: Pose) => {
    controls?.target.copy(p.target)
    camera.position.copy(p.target).add(new THREE.Vector3().setFromSpherical(new THREE.Spherical(p.r, p.phi, p.theta)))
    camera.lookAt(p.target)
  }
  const flyTo = (to: Pose, dur: number, done?: () => void, endVel: PV = [0, 0, 0, 0, 0, 0]) => {
    if (reducedMotion) {
      apply(to)
      fly.current = null
      done?.()
      return
    }
    const now = performance.now()
    // Mid-flight: start exactly where the running curve is now, with its exact velocity (not the measured one).
    const running = fly.current ? sampleFlight(fly.current, now) : null
    const p0 = running ? running.pos : toPV(current())
    const v0 = running ? running.vel : [...vel.current]
    const p1 = toPV(to)
    p1[4] = p0[4] + dAng(p0[4], p1[4]) // never the long way round
    fly.current = { p0, v0, p1, v1: endVel, start: now, dur, done }
  }

  useEffect(() => {
    if (!controls) return
    controls.maxDistance = home.r * 1.6
    const onStart = () => {
      dragging.current = true
      lastInput.current = performance.now()
    }
    const onEnd = () => {
      dragging.current = false
      lastInput.current = performance.now()
    }
    controls.addEventListener('start', onStart)
    controls.addEventListener('end', onEnd)
    return () => {
      controls.removeEventListener('start', onStart)
      controls.removeEventListener('end', onEnd)
    }
  }, [controls, home])

  // Selection: glide to the tree from wherever the camera is (also mid-flight), then tell INTERACTION it arrived.
  useEffect(
    () =>
      useForest.subscribe((s, prev) => {
        // select() of the tree that is already selected clears `arrived`: hand it straight back.
        if (s.selected && s.selected === prev.selected && prev.arrived && !s.arrived && !fly.current) return s.arrive(s.selected)
        if (s.selected === prev.selected) return
        const domain = s.selected
        if (activeLeaving()) return
        if (!domain) return flyTo(home, FLY_S)
        const pose = treePose(layout, domain)
        if (!pose) return
        flyTo(pose, FLY_S, () => {
          if (useForest.getState().selected === domain) useForest.getState().arrive(domain)
        })
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, home, reducedMotion],
  )

  // Hand-over: keep the viewer's direction and its drift, dolly in, centre; input stays off from here on.
  useEffect(
    () =>
      useForest.subscribe((s, prev) => {
        if (!s.leaving || s.leaving === prev.leaving) return
        handoverDomain.current = s.leaving.domain
        leaveFilm0.current = camera.filmOffset
        const v = vel.current[4]
        const sign = Math.abs(v) > 0.005 ? Math.sign(v) : 1
        const drift = reducedMotion ? 0 : sign * HANDOVER_DRIFT
        driftAfter.current = drift
        const pose = handoverPose(layout, s.leaving.domain, current(), drift)
        if (pose) flyTo(pose, LEAVE_CAM_S, undefined, [0, 0, 0, 0, drift, 0])
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, reducedMotion, controls],
  )

  // The record /wow starts from: measured from the real camera against the tree's trunk axis.
  const writeHandover = (domain: string) => {
    const t = layout.byDomain.get(domain)
    if (!t || !controls) return
    const rel = camera.position.clone().sub(new THREE.Vector3(t.x, controls.target.y, t.z))
    const sph = new THREE.Spherical().setFromVector3(rel)
    const base = new THREE.Vector3(t.x, 0, t.z).project(camera)
    const top = new THREE.Vector3(t.x, t.height, t.z).project(camera)
    const rec: Handover = {
      verificationId: t.tree.verificationId,
      azimuth: sph.theta,
      polar: sph.phi,
      focusY: controls.target.y / t.height,
      heightFrac: Math.abs(top.y - base.y) / 2,
      // The curve's own velocity (exact), or the drift once the flight has landed.
      azimuthVel: fly.current ? sampleFlight(fly.current, performance.now()).vel[4] : driftAfter.current,
      at: Date.now(),
    }
    try {
      sessionStorage.setItem(HANDOVER_KEY, JSON.stringify(rec))
    } catch {
      /* private mode or storage blocked: /wow falls back to its own opening */
    }
    ;(window as unknown as { __forestHandover?: Handover }).__forestHandover = rec
  }

  useFrame((state, dt) => {
    if (!controls) return
    const now = performance.now()
    const leaving = activeLeaving()
    // Film offset: the HUD shift, eased out over the hand-over from wherever it was.
    const lp = leaving ? (reducedMotion ? 1 : ease((now - leaving.at) / (LEAVE_CAM_S * 1000))) : 0
    const film = leaving ? THREE.MathUtils.lerp(leaveFilm0.current, 0, lp) : filmFor(shift)
    if (Math.abs(camera.filmOffset - film) > 1e-4) {
      camera.filmOffset = film
      camera.updateProjectionMatrix()
    }
    if (!started.current) {
      started.current = true
      // Opening move: from high and to the side, settling on the whole forest in ~3 s.
      const sel = useForest.getState().selected
      const end = (sel && treePose(layout, sel)) || home
      if (reducedMotion) apply(end)
      else {
        apply({ target: end.target.clone().setY(end.target.y * 0.4), r: end.r * 1.4, theta: end.theta + 0.75, phi: end.phi - 0.4 })
        flyTo(end, 3)
      }
    }
    step(state.clock.elapsedTime, Math.min(dt, 0.05), leaving !== null)
    // Measured pose velocity (lightly smoothed), the start velocity of the next flight.
    const pv = toPV(current())
    if (prev.current && dt > 0) {
      const d = pv.map((x, k) => (k === 4 ? dAng(prev.current![4], x) : x - prev.current![k]) / dt)
      vel.current = vel.current.map((v, k) => v + (d[k] - v) * 0.5)
    }
    prev.current = pv
    // At the end of the dissolve, and every frame after it until the page hands over, write the record.
    if (leaving && now - leaving.at >= LEAVE_FADE_S * 1000) writeHandover(leaving.domain)
  })

  const step = (time: number, dt: number, leaving: boolean) => {
    if (!controls) return
    const f = fly.current
    if (f) {
      controls.enabled = false
      const { pos, s } = sampleFlight(f, performance.now())
      apply(fromPV(pos))
      if (s >= 1) {
        fly.current = null
        controls.enabled = !leaving
        lastInput.current = performance.now()
        f.done?.()
      }
      return
    }
    controls.enabled = !leaving
    if (leaving) {
      // After the hand-over flight, keep orbiting at the drift until the page navigates.
      const cur = current()
      cur.theta += driftAfter.current * dt
      apply(cur)
      return
    }
    const st = useForest.getState()
    const cur = toPV(current())
    // A critically damped spring toward a wanted pose: starts from the current velocity, settles without overshoot.
    const springTo = (want: PV, omega: number) => {
      const v = vel.current
      const next = cur.map((x, k) => {
        const diff = k === 4 ? dAng(x, want[k]) : want[k] - x
        const a = omega * omega * diff - 2 * omega * v[k]
        return x + (v[k] + a * dt) * dt
      })
      apply(fromPV(next))
    }
    // Focus (arrow keys, sidebar): glide the target (and the camera with it) until the tree is well inside the view.
    const ft = st.focus && !st.selected ? layout.byDomain.get(st.focus) : undefined
    if (ft && !dragging.current) {
      const ndc = new THREE.Vector3(ft.x, ft.height * 0.5, ft.z).project(camera)
      const { x0, x1 } = freeArea(size.width)
      const cx = (x0 + x1) / 2 // centre of the area the HUD leaves free, in NDC
      const outside = ndc.x < x0 + 0.08 || ndc.x > x1 - 0.08 || Math.abs(ndc.y) > 0.75 || ndc.z > 1
      if (outside) panning.current = st.focus
      else if (Math.abs(ndc.x - cx) < 0.25 && Math.abs(ndc.y) < 0.45) panning.current = null
      if (panning.current === st.focus) {
        if (reducedMotion) apply(fromPV([ft.x, cur[1], ft.z, cur[3], cur[4], cur[5]]))
        else springTo([ft.x, cur[1], ft.z, cur[3], cur[4], cur[5]], 2.6)
        return
      }
      // Coming to rest: bleed the remaining velocity out smoothly.
      if (!reducedMotion) springTo([...cur.slice(0, 3).map((x, k) => x + vel.current[k] / 2.6), cur[3], cur[4], cur[5]], 2.6)
      return
    }
    // Idle drift: after a few still seconds, glide back to the resting pose with a slow sway.
    if (reducedMotion || dragging.current || performance.now() - lastInput.current < 5000) return
    const sel = st.selected
    const want = (sel && treePose(layout, sel)) || home
    const sway = sel ? 0 : Math.sin(time * 0.11) * 0.09
    const w = toPV(want)
    w[4] += sway
    springTo(w, 0.9)
  }

  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.07}
      rotateSpeed={0.5}
      enablePan={false}
      enableZoom
      zoomSpeed={0.6}
      minDistance={2.5}
      maxDistance={home.r * 1.6}
      minPolarAngle={0.8}
      maxPolarAngle={1.42}
      minAzimuthAngle={HOME_AZ - 1.25}
      maxAzimuthAngle={HOME_AZ + 1.25}
    />
  )
}

function Trees({ trees, quality, reducedMotion, onReady }: ForestWorldProps) {
  const high = quality === 'high'
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const layout = useMemo(() => layoutForest(tiled(trees)), [trees])
  const n = layout.trees.length

  const state = useMemo(() => {
    const w = Math.max(n, 1)
    const tex = new THREE.DataTexture(new Float32Array(w * 2 * 4), w, 2, THREE.RGBAFormat, THREE.FloatType)
    tex.magFilter = tex.minFilter = THREE.NearestFilter
    layout.trees.forEach((t, i) => {
      tex.image.data![(w + i) * 4] = t.x
      tex.image.data![(w + i) * 4 + 1] = t.z
      tex.image.data![i * 4 + 2] = 1
    })
    tex.needsUpdate = true
    return { tex, w, growth: new Float32Array(w), hover: new Float32Array(w), dim: new Float32Array(w) }
  }, [layout, n])

  const shared = useMemo(() => makeShared(state.tex), [state])
  const mats = useMemo(
    () => ({
      trunk: trunkMaterial(shared),
      ring: ringMaterial(shared),
      band: scarMaterial(shared, 'forest-scar-band', high ? 1.3 : 1),
      pin: scarMaterial(shared, 'forest-scar-pin', high ? 1.4 : 1),
      branch: branchMaterial(shared),
      watch: watchMaterial(shared, !reducedMotion),
      crown: crownMaterial(shared),
    }),
    [shared, high, reducedMotion],
  )
  const meshes: ForestMeshes = useMemo(() => buildForest(layout, mats), [layout, mats])
  useEffect(() => () => meshes.dispose(), [meshes])
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])
  useEffect(() => () => state.tex.dispose(), [state])

  useEffect(() => useForest.getState().setPlacements(layout.placements), [layout])

  // Live scars: each new one grows as a glowing ring above the tree's newest ring.
  const seen = useRef(new Set<string>())
  useEffect(() => {
    seen.current = new Set()
    const perTree = new Map<string, number>()
    const addAll = (list: LiveScar[]) => {
      for (const s of list) {
        if (seen.current.has(s.alertId)) continue
        seen.current.add(s.alertId)
        const t = layout.byDomain.get(s.domain)
        if (!t) continue
        const k = perTree.get(s.domain) ?? 0
        perTree.set(s.domain, k + 1)
        meshes.scars.add({ tree: layout.trees.indexOf(t), mark: liveRingAt(t, k), severity: s.severity, start: s.arrivedAt / 1000 })
      }
    }
    addAll(useForest.getState().liveScars)
    return useForest.subscribe((s, prev) => s.liveScars !== prev.liveScars && addAll(s.liveScars))
  }, [layout, meshes])

  // ?livetest: one high scar on the first watched tree, 4 s after start. Exposes the store for console tests.
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (!params.has('livetest')) return
    Object.assign(window, { __forest: useForest, __forestCamera: camera })
    const first = layout.trees.find((t) => t.tree.group === 'watching') ?? layout.trees[0]
    if (!first) return
    const id = setTimeout(() => {
      useForest.getState().addLiveScar({
        alertId: `livetest-${first.tree.domain}`,
        domain: first.tree.domain,
        at: new Date().toISOString(),
        severity: (params.get('livetest') as 'high' | 'medium' | 'low') || 'high',
        arrivedAt: performance.now(),
      })
    }, 4000)
    return () => clearTimeout(id)
  }, [layout, camera])

  // Picking: our own ray test against each tree's standing cylinder (cheap for hundreds of trees).
  const hoverIdx = useRef(-1)
  useEffect(() => {
    const el = gl.domElement
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let down: [number, number] | null = null
    const hit = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      return pickTree(ray.ray, layout.trees, state.growth)
    }
    const setHover = (i: number, e?: PointerEvent) => {
      const st = useForest.getState()
      if (i < 0) {
        if (hoverIdx.current >= 0 || st.hover) st.setHover(null)
      } else st.setHover({ domain: layout.trees[i].tree.domain, x: e!.clientX, y: e!.clientY })
      hoverIdx.current = i
      el.style.cursor = i >= 0 ? 'pointer' : 'grab'
    }
    const move = (e: PointerEvent) => {
      if (activeLeaving()) return
      if (e.buttons && down) return setHover(-1)
      setHover(hit(e), e)
    }
    const leave = () => setHover(-1)
    const pdown = (e: PointerEvent) => (down = [e.clientX, e.clientY])
    const up = (e: PointerEvent) => {
      if (!down || activeLeaving()) return (down = null)
      const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1])
      down = null
      if (moved > 6) return
      const i = hit(e)
      // A click on any part of a tree selects it; the selected tree stays selected; empty ground does nothing
      // (Esc and the card's Back deselect, through INTERACTION).
      if (i < 0) return
      const domain = layout.trees[i].tree.domain
      if (useForest.getState().selected !== domain) useForest.getState().select(domain)
      if (e.pointerType !== 'mouse') setHover(-1)
    }
    const dbl = (e: MouseEvent) => {
      if (activeLeaving()) return
      const i = hit(e)
      if (i >= 0) useForest.getState().requestOpen(layout.trees[i].tree.domain)
    }
    el.addEventListener('dblclick', dbl)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('pointerdown', pdown)
    el.addEventListener('pointerup', up)
    el.style.cursor = 'grab'
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('pointerdown', pdown)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('dblclick', dbl)
      el.style.cursor = ''
    }
  }, [gl, camera, layout, state])

  const t0 = useRef<number | null>(null)
  const frames = useRef(0)
  const readySent = useRef(false)
  const size = useThree((s) => s.size)
  const homeR = useMemo(() => homePose(layout, size.width / Math.max(size.height, 1), freeArea(size.width).frac).r, [layout, size])

  useFrame(() => {
    if (++frames.current === 1) onReady?.({ renderer: gl, scene })
    const now = performance.now()
    if (t0.current === null) t0.current = now
    const t = (now - t0.current) / 1000
    shared.uNow.value = now / 1000
    // Hand-over: every other tree dissolves over ~0.7 s (also under reduced motion: a fade, not a camera move).
    const leaving = activeLeaving()
    const li = leaving ? layout.trees.findIndex((p) => p.tree.domain === leaving.domain) : -1
    shared.uLeaveTree.value = li
    shared.uLeave.value = leaving ? ease((now - leaving.at) / (LEAVE_FADE_S * 1000)) : 0
    shared.uPx.value = (gl.domElement.height || 900) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV) / 2)
    shared.uFog.value.set(homeR * 1.05, homeR * 2.3)

    const { selected: sel, focus } = useForest.getState()
    const data = state.tex.image.data as Float32Array
    let dirty = false
    const cam = camera.position
    // With a tree selected, the others step back: those between the camera and it most, the rest a little.
    const selTree = sel ? layout.byDomain.get(sel) : undefined
    const selD = selTree ? Math.hypot(cam.x - selTree.x, cam.y - selTree.height * 0.4, cam.z - selTree.z) : 0
    const near = Math.max(16, homeR * 1.05)
    for (let i = 0; i < n; i++) {
      const tr = layout.trees[i]
      const g = reducedMotion ? 1 : ease((t - tr.delay) / GROW_S)
      const want = i === hoverIdx.current || tr.tree.domain === sel || tr.tree.domain === focus ? 1 : 0
      const h = state.hover[i] + (want - state.hover[i]) * 0.18
      const d = Math.hypot(cam.x - tr.x, cam.y - tr.height * 0.4, cam.z - tr.z)
      const dimWant = !selTree || tr === selTree ? 0 : d < selD - 0.3 ? 0.8 : 0.45
      const dm = reducedMotion ? dimWant : state.dim[i] + (dimWant - state.dim[i]) * 0.12
      state.dim[i] = dm
      const lod = 1 - THREE.MathUtils.smoothstep(d, near, near * 1.5)
      if (Math.abs(data[i * 4] - g) > 1e-4 || Math.abs(data[i * 4 + 1] - h) > 1e-3 || Math.abs(data[i * 4 + 2] - lod) > 1e-2 || Math.abs(data[i * 4 + 3] - dm) > 1e-3) {
        data[i * 4] = g
        data[i * 4 + 1] = h
        data[i * 4 + 2] = lod
        data[i * 4 + 3] = dm
        dirty = true
      }
      state.growth[i] = g
      state.hover[i] = h
    }
    if (dirty) state.tex.needsUpdate = true
    // Ready as soon as the first frames are drawn: the grow-in plays in view.
    if (!readySent.current && frames.current >= 2) {
      readySent.current = true
      useForest.getState().setReady()
    }
  })

  const b = layout.bounds
  const cx = (b.minX + b.maxX) / 2
  const cz = (b.minZ + b.maxZ) / 2
  const groundR = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.72 + 4
  return (
    <>
      <group position={[cx, -0.02, cz]}>
        <WireGround radius={groundR} seed={7} />
      </group>
      {!reducedMotion && (
        <group position={[cx, 0, cz]}>
          <Dust count={high ? 700 : 300} size={[groundR * 1.6, 6, groundR * 1.4]} />
        </group>
      )}
      <primitive object={meshes.trunks} />
      <primitive object={meshes.rings} />
      <primitive object={meshes.branches} />
      <primitive object={meshes.watch} />
      <GroupLabels layout={layout} />
      <FocusRing layout={layout} reducedMotion={reducedMotion} />
      <primitive object={meshes.crowns} />
      <primitive object={meshes.scars.bands} />
      <primitive object={meshes.scars.pins} />
      <CameraRig layout={layout} reducedMotion={reducedMotion} />
    </>
  )
}

const LABELS: { key: string; text: string; of: (p: Placed) => boolean; above: boolean }[] = [
  { key: 'watching', text: 'Watching', of: (p) => p.tree.group === 'watching', above: false },
  { key: 'case', text: 'Open cases', of: (p) => p.tree.group === 'case', above: false },
  { key: 'licensed', text: 'Licensed firms', of: (p) => p.tree.group === 'licensed' || p.tree.group === 'young_licensed', above: true },
  { key: 'warned', text: 'On a regulator warning list', of: (p) => p.tree.group === 'warned', above: true },
]

/** Small mono captions: the front rows labelled on the ground in front, the groves above their crowns. */
/** A white ground ring under the focused tree (keyboard / list cursor). Neutral white, never a trust colour. */
function FocusRing({ layout, reducedMotion }: { layout: ForestLayout; reducedMotion: boolean }) {
  const ref = useRef<THREE.LineLoop>(null)
  const { geo, mat } = useMemo(() => {
    const pts: number[] = []
    for (let i = 0; i < 128; i++) {
      const a = (i / 128) * Math.PI * 2
      pts.push(Math.cos(a), 0, Math.sin(a))
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    const mat = new THREE.LineBasicMaterial({ name: 'forest-focus-ring', color: C.text, transparent: true, opacity: 0, depthWrite: false, fog: false })
    return { geo, mat }
  }, [])
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  useFrame((state, dt) => {
    const m = ref.current
    if (!m) return
    const f = useForest.getState().focus
    const t = f ? layout.byDomain.get(f) : undefined
    if (t) {
      const R = Math.max(t.crownRadius * 1.05, 0.85) * (reducedMotion ? 1 : 1 + 0.03 * Math.sin(state.clock.elapsedTime * 3))
      m.position.set(t.x, 0.05, t.z)
      m.scale.set(R, 1, R)
    }
    const want = t && !activeLeaving() ? 0.9 : 0
    mat.opacity = reducedMotion ? want : mat.opacity + (want - mat.opacity) * (1 - Math.exp(-10 * dt))
    m.visible = mat.opacity > 0.01
  })
  return <lineLoop ref={ref} geometry={geo} material={mat} renderOrder={5} />
}

function GroupLabels({ layout }: { layout: ForestLayout }) {
  // Phones frame the front rows only: the grove captions would sit under the HUD there.
  const narrow = useThree((s) => s.size.width < s.size.height)
  const items = useMemo(
    () =>
      LABELS.flatMap((l) => {
        const ts = layout.trees.filter(l.of)
        if (!ts.length || (narrow && l.above)) return []
        const minX = Math.min(...ts.map((t) => t.x - t.crownRadius))
        const maxX = Math.max(...ts.map((t) => t.x + t.crownRadius))
        const midZ = ts.reduce((s, t) => s + t.z, 0) / ts.length
        const maxH = Math.max(...ts.map((t) => t.height))
        // Rows: to the left of the row, at trunk height. Groves: above the crowns; the right-hand grove's
        // caption sits left of centre so it never runs under the alert rail.
        const right = l.key === 'warned'
        const pos: [number, number, number] = l.above ? [right ? minX + (maxX - minX) * 0.35 : (minX + maxX) / 2, maxH + 1.1, midZ] : [minX - 0.35, 0.35, midZ]
        const anchorX: 'left' | 'center' | 'right' = l.above ? 'center' : 'right'
        return [{ ...l, pos, anchorX, px: l.above ? 13 : 12, ts }]
      }),
    [layout, narrow],
  )
  // Hidden while a tree is selected: the close-up would blow the captions up under the nav and the card.
  const group = useRef<THREE.Group>(null)
  const boards = useRef<(THREE.Group | null)[]>([])
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    if (!group.current) return
    group.current.visible = !useForest.getState().selected && !activeLeaving()
    // Constant size on screen (fontSize 1, scaled by distance): readable at every distance and angle.
    const cam = camera as THREE.PerspectiveCamera
    const perPx = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / Math.max(size.height, 1)
    const placed: { x: number; y: number; halfW: number }[] = []
    items.forEach((it, i) => {
      const b = boards.current[i]
      if (!b) return
      if (it.above) {
        // Grove captions: kept inside the strip the HUD leaves free (slid along the camera's right axis), then lifted
        // in screen space until they clear every crown under them and every caption already placed.
        const [x, y0, z] = it.pos
        const lx0 = v.set(x, y0, z).project(cam).x
        const halfW = ((it.text.length * 0.62 * it.px) / 2 + 12) * (2 / Math.max(size.width, 1))
        const { x0, x1 } = freeArea(size.width)
        const over = Math.max(0, lx0 + halfW - (x1 - 0.02)) - Math.max(0, x0 + 0.02 - (lx0 - halfW))
        const lx = lx0 - over
        let top = -Infinity
        for (const t of layout.trees) {
          const c = v.set(t.x, t.height * 1.02, t.z).project(cam)
          if (c.z < 1 && (it.ts.includes(t) || Math.abs(c.x - lx) < halfW + 0.02)) top = Math.max(top, c.y)
        }
        let want = top + 0.03
        const hN = ((it.px * 1.6) / Math.max(size.height, 1)) * 2
        for (const p of placed) if (Math.abs(p.x - lx) < p.halfW + halfW && Math.abs(p.y - want) < hN) want = p.y + hN
        placed.push({ x: lx, y: want, halfW })
        let y = Math.max(b.position.y, y0)
        for (let k = 0; k < 4; k++) {
          const f = v.set(x, y, z).project(cam).y
          const df = v.set(x, y + 1, z).project(cam).y - f
          if (Math.abs(df) < 1e-5) break
          y = THREE.MathUtils.clamp(y + (want - f) / df, y0, y0 + 25)
        }
        const dist = v.set(x, y, z).distanceTo(cam.position)
        const ndcToWorld = dist * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect
        const right = v.setFromMatrixColumn(cam.matrixWorld, 0)
        b.position.set(x - right.x * over * ndcToWorld, y, z - right.z * over * ndcToWorld)
      } else {
        // Row captions end left of their row: on a narrow frame they could run off either edge, so they slide
        // along the camera's right axis until the whole caption is inside.
        const [x, y, z] = it.pos
        const lx = v.set(x, y, z).project(cam).x
        const w = (it.text.length * 0.62 * it.px + 16) * (2 / Math.max(size.width, 1))
        const over = Math.max(0, -0.96 - (lx - w)) - Math.max(0, lx - 0.96)
        const dist = v.set(x, y, z).distanceTo(cam.position)
        const ndcToWorld = dist * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect
        const right = v.setFromMatrixColumn(cam.matrixWorld, 0)
        b.position.set(x + right.x * over * ndcToWorld, y, z + right.z * over * ndcToWorld)
      }
      b.scale.setScalar(it.px * perPx * b.getWorldPosition(v).distanceTo(cam.position))
    })
    // troika derives its own glyph and outline materials (with depth test on): force every caption mesh to draw
    // last and on top of trunks, branch lines and crown points, from every angle.
    group.current.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.renderOrder = 1000
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (m && (m.depthTest || m.depthWrite || !m.transparent)) {
          m.depthTest = false
          m.depthWrite = false
          m.transparent = true
          m.needsUpdate = true
        }
      }
    })
  })
  return (
    <group ref={group}>
      {items.map((it, i) => (
        // Billboarded and drawn over everything (no depth test), with a dark outline as a backing: readable from
        // every allowed camera angle, never hidden by trees or the ground.
        <Billboard key={it.key} position={it.pos} ref={(el) => void (boards.current[i] = el)}>
          <Text
            font={monoFont}
            fontSize={1}
            letterSpacing={0.06}
            anchorX={it.anchorX}
            anchorY="bottom"
            renderOrder={20}
            outlineWidth="18%"
            outlineColor={C.ground}
            outlineOpacity={0.85}
            outlineBlur="30%"
          >
            {it.text}
            <meshBasicMaterial name="forest-group-label" color={C.muted} transparent depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
          </Text>
        </Billboard>
      ))}
    </group>
  )
}

function Post() {
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.12} intensity={0.7} radius={0.5} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.1} />
      <Vignette offset={0.2} darkness={0.75} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}

export default function ForestWorld(props: ForestWorldProps) {
  const high = props.quality === 'high'
  // A fresh mount (also coming back from /wow) never inherits a dissolve from an earlier hand-over.
  useState(() => (mountedAt = performance.now()))
  return (
    <Canvas
      style={{ position: 'absolute', inset: 0 }}
      dpr={high ? [1, 2] : [1, 1.5]}
      camera={{ fov: FOV, near: 0.1, far: 220, position: [0, 8, 30] }}
      gl={{ antialias: true, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1
      }}
    >
      <color attach="background" args={[C.ground]} />
      <fog attach="fog" args={[C.ground, 25, 70]} />
      {high && <Aurora reducedMotion={props.reducedMotion} />}
      <ambientLight intensity={0.2} />
      <Trees {...props} />
      {high && <Post />}
    </Canvas>
  )
}
