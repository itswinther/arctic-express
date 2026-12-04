// WORLD lane: the forest. Every checked company is a tree: height from its web-history age, one ring per capture,
// scars where its site changed (high = accent, medium = amber, low = a quiet grey line). Watched merchants stand
// in front, open cases next, evaluated firms in groves behind. Live scars grow as new glowing rings on top.
// Values, never verdicts: trees differ only in size and scars.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Text } from '@react-three/drei'
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import type { ForestTree } from '../../../../../shared/contract'
import { Aurora } from '../../Aurora'
import { Dust, monoFont, WireGround } from '../../Instrument'
import { C } from '../../theme'
import { useForest } from '../store'
import type { ForestWorldProps, LiveScar } from '../types'
import { buildForest, pickTree, PIN_AZ, type ForestMeshes } from './build'
import { layoutForest, liveRingAt, type ForestLayout } from './layout'
import { branchMaterial, crownMaterial, makeShared, ringMaterial, scarMaterial, trunkMaterial, watchMaterial } from './materials'
import type { Placed } from './layout'

const FOV = 32
const HOME_AZ = PIN_AZ
const HOME_POLAR = 1.25
const GROW_S = 1.1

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

/** Pixels kept free on the right for INTERACTION's alert rail (desktop widths only). */
export function railPx(width: number) {
  return width >= 1000 ? 450 : 0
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
  const target = new THREE.Vector3((b.minX + b.maxX) / 2, b.maxH * 0.32, THREE.MathUtils.lerp(b.maxZ, b.minZ, narrow ? 0.3 : 0.34))
  return { target, r, theta: HOME_AZ, phi: HOME_POLAR }
}

function treePose(layout: ForestLayout, domain: string): Pose | null {
  const t = layout.byDomain.get(domain)
  if (!t) return null
  const r = Math.max(t.height * 2.3, 5.2) + t.crownRadius
  // The film offset (see CameraRig) already keeps the tree left of INTERACTION's card.
  return { target: new THREE.Vector3(t.x, t.height * 0.45, t.z), r, theta: HOME_AZ, phi: 1.22 }
}

type Ctl = THREE.EventDispatcher<{ start: object; end: object }> & { target: THREE.Vector3; enabled: boolean; maxDistance: number }

/** Opening move, damped orbit with limits, idle drift, fly-to on select (then arrive), fly home on deselect. */
function CameraRig({ layout, reducedMotion }: { layout: ForestLayout; reducedMotion: boolean }) {
  const controls = useThree((s) => s.controls) as unknown as Ctl | null
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const aspect = size.width / Math.max(size.height, 1)
  const free = 1 - railPx(size.width) / Math.max(size.width, 1)
  const home = useMemo(() => homePose(layout, aspect, free), [layout, aspect, free])
  // Shift the picture left so its centre sits in the middle of the area left of the alert rail.
  useEffect(() => {
    const f = (1 - free) / 2
    const vf = THREE.MathUtils.degToRad(camera.fov) / 2
    // three shifts the frustum by near * filmOffset / filmWidth; we want f of the frustum width.
    camera.filmOffset = f * 2 * Math.tan(vf) * camera.aspect * camera.getFilmWidth()
    camera.updateProjectionMatrix()
  }, [camera, free, aspect])
  const fly = useRef<{ from: Pose; to: Pose; start: number; dur: number; done?: () => void } | null>(null)
  const lastInput = useRef(-1e9)
  const started = useRef(false)
  const dragging = useRef(false)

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
  const flyTo = (to: Pose, dur: number, done?: () => void) => {
    if (reducedMotion) {
      apply(to)
      fly.current = null
      done?.()
      return
    }
    fly.current = { from: current(), to, start: performance.now(), dur, done }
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

  // Selection: fly to the tree (~1.2 s), then tell INTERACTION it arrived; null flies home.
  useEffect(
    () =>
      useForest.subscribe((s, prev) => {
        if (s.selected === prev.selected) return
        const domain = s.selected
        if (!domain) return flyTo(home, 1.2)
        const pose = treePose(layout, domain)
        if (!pose) return
        flyTo(pose, 1.2, () => {
          if (useForest.getState().selected === domain) useForest.getState().arrive(domain)
        })
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, home, reducedMotion],
  )

  useFrame((state, dt) => {
    if (!controls) return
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
    const f = fly.current
    if (f) {
      controls.enabled = false
      const p = ease((performance.now() - f.start) / (f.dur * 1000))
      apply({
        target: f.from.target.clone().lerp(f.to.target, p),
        r: THREE.MathUtils.lerp(f.from.r, f.to.r, p),
        theta: THREE.MathUtils.lerp(f.from.theta, f.to.theta, p),
        phi: THREE.MathUtils.lerp(f.from.phi, f.to.phi, p),
      })
      if (p >= 1) {
        fly.current = null
        controls.enabled = true
        lastInput.current = performance.now()
        f.done?.()
      }
      return
    }
    controls.enabled = true
    // Idle drift: after a few still seconds, ease back to the resting pose with a slow sway.
    if (reducedMotion || dragging.current || performance.now() - lastInput.current < 5000) return
    const sel = useForest.getState().selected
    const want = (sel && treePose(layout, sel)) || home
    const cur = current()
    const k = 1 - Math.exp(-0.6 * dt)
    const sway = sel ? 0 : Math.sin(state.clock.elapsedTime * 0.11) * 0.09
    apply({
      target: cur.target.lerp(want.target, k),
      r: cur.r + (want.r - cur.r) * k,
      theta: cur.theta + (want.theta + sway - cur.theta) * k,
      phi: cur.phi + (want.phi - cur.phi) * k,
    })
  })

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
      minPolarAngle={0.45}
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
    return { tex, w, growth: new Float32Array(w), hover: new Float32Array(w) }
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
    ;(window as unknown as { __forest?: typeof useForest }).__forest = useForest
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
  }, [layout])

  // Picking: our own ray test against each tree's standing cylinder (cheap for hundreds of trees).
  const hoverIdx = useRef(-1)
  useEffect(() => {
    const el = gl.domElement
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let down: [number, number] | null = null
    const hit = (e: PointerEvent) => {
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
      if (e.buttons && down) return setHover(-1)
      setHover(hit(e), e)
    }
    const leave = () => setHover(-1)
    const pdown = (e: PointerEvent) => (down = [e.clientX, e.clientY])
    const up = (e: PointerEvent) => {
      if (!down) return
      const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1])
      down = null
      if (moved > 6) return
      const i = hit(e)
      if (i >= 0) {
        useForest.getState().select(layout.trees[i].tree.domain)
        if (e.pointerType !== 'mouse') setHover(-1)
      }
    }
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
      el.style.cursor = ''
    }
  }, [gl, camera, layout, state])

  const t0 = useRef<number | null>(null)
  const frames = useRef(0)
  const readySent = useRef(false)
  const size = useThree((s) => s.size)
  const homeR = useMemo(() => homePose(layout, size.width / Math.max(size.height, 1), 1 - railPx(size.width) / Math.max(size.width, 1)).r, [layout, size])

  useFrame(() => {
    if (++frames.current === 1) onReady?.({ renderer: gl, scene })
    const now = performance.now()
    if (t0.current === null) t0.current = now
    const t = (now - t0.current) / 1000
    shared.uNow.value = now / 1000
    shared.uPx.value = (gl.domElement.height || 900) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV) / 2)
    shared.uFog.value.set(homeR * 1.05, homeR * 2.3)

    const sel = useForest.getState().selected
    const data = state.tex.image.data as Float32Array
    let dirty = false
    const cam = camera.position
    const near = Math.max(16, homeR * 1.05)
    for (let i = 0; i < n; i++) {
      const tr = layout.trees[i]
      const g = reducedMotion ? 1 : ease((t - tr.delay) / GROW_S)
      const want = i === hoverIdx.current || tr.tree.domain === sel ? 1 : 0
      const h = state.hover[i] + (want - state.hover[i]) * 0.18
      const d = Math.hypot(cam.x - tr.x, cam.y - tr.height * 0.4, cam.z - tr.z)
      const lod = 1 - THREE.MathUtils.smoothstep(d, near, near * 1.5)
      if (Math.abs(data[i * 4] - g) > 1e-4 || Math.abs(data[i * 4 + 1] - h) > 1e-3 || Math.abs(data[i * 4 + 2] - lod) > 1e-2) {
        data[i * 4] = g
        data[i * 4 + 1] = h
        data[i * 4 + 2] = lod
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
        // caption starts at its left edge so it never runs under the alert rail.
        const right = l.key === 'warned'
        const pos: [number, number, number] = l.above ? [right ? minX + 0.3 : (minX + maxX) / 2, maxH + 0.6, midZ] : [minX - 0.35, 0.35, midZ]
        const anchorX: 'left' | 'center' | 'right' = l.above ? (right ? 'left' : 'center') : 'right'
        return [{ ...l, pos, anchorX, size: l.above ? (right ? 0.38 : 0.44) : 0.3 }]
      }),
    [layout, narrow],
  )
  return (
    <>
      {items.map((it) => (
        <Text
          key={it.key}
          font={monoFont}
          fontSize={it.size}
          letterSpacing={0.06}
          position={it.pos}
          rotation={[0, HOME_AZ, 0]}
          anchorX={it.anchorX}
          anchorY="bottom"
        >
          {it.text}
          <meshBasicMaterial name="forest-group-label" color={C.muted} transparent opacity={0.9} depthWrite={false} fog={false} toneMapped={false} />
        </Text>
      ))}
    </>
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
