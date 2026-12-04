// Scene wrapper (wow-kit section 2), art-directed after the wow reference (nature-beyond.tech): near-black
// ground, a wireframe survey patch, drifting dust, softbox Lightformers, contact shadows, ambient occlusion,
// depth of field that follows what the camera looks at, bloom only on scars, ACES tone mapping, fine grain.
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import { cutOf, useWow } from './store'
import { Dust, WireGround } from './Instrument'
import { Aurora } from './Aurora'
import { HOME_AZ, type View } from './Specimen'
import { C } from './theme'

export type Quality = 'high' | 'low'

export function pickQuality(): Quality {
  const q = new URLSearchParams(location.search).get('quality')
  if (q === 'low' || q === 'high') return q
  if ((navigator.hardwareConcurrency ?? 8) < 4) return 'low'
  // Phones and touch tablets take the light path (no post-processing, DPR 1).
  if (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820) return 'low'
  // Integrated and software GPUs get no post-processing (judge run 1: 4-11 s of loader on an integrated GPU).
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    const gpu = ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    if (/swiftshader|llvmpipe|software|intel|mali|adreno/i.test(gpu)) return 'low'
  } catch {
    /* unknown GPU: keep high */
  }
  return 'high'
}

declare global {
  interface Window {
    __wow?: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }
  }
}

function ReadyWhenDrawn() {
  const setReady = useWow((s) => s.setReady)
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 2) setReady()
  })
  return null
}

/** Hand-over from the forest: velocity decay time constant and the ease to the overview framing (s). */
const HANDOVER_TAU = 0.6
const HANDOVER_EASE = 2
/** Smoothstep with zero speed at both ends, so the camera neither jumps at the seam nor stops abruptly. */
const smooth = (x: number) => {
  const t = Math.min(Math.max(x, 0), 1)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

const ease = (x: number) => {
  const t = Math.min(Math.max(x, 0), 1)
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export interface Views {
  overview: View
  cut: View
  /** The story tree's shape (its full height frames the forest's hand-over pose). */
  shape?: { height: number; wood?: THREE.BufferGeometry }
  /** Both trees side by side (press C), whole and cut. */
  compare?: { overview: View; cut: View }
}

/**
 * The camera: a short intro that rises with the growing tree, a slow breathing drift, and scroll that moves
 * it from the whole tree to the cut cross-section. Drag works within limits; after a few idle seconds the
 * camera eases home. `lookAt` is written every frame for depth of field.
 */
function CameraRig({ views, reducedMotion, lookAt }: { views: Views; reducedMotion: boolean; lookAt: THREE.Vector3 }) {
  const controls = useThree((s) => s.controls) as unknown as
    | (THREE.EventDispatcher<{ start: object; end: object }> & { target: THREE.Vector3 })
    | null
  const camera = useThree((s) => s.camera)
  const lastInput = useRef(-1e9)
  const dragging = useRef(false)
  const cutP = useRef(0)
  const first = useRef(true)

  useEffect(() => {
    if (!controls) return
    const onStart = () => (dragging.current = true)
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
  }, [controls])

  useFrame((state, dt) => {
    if (!controls) return
    const st = useWow.getState()
    const t = st.readyAt ? (performance.now() - st.readyAt) / 1000 : 0
    cutP.current = reducedMotion ? cutOf(st.scroll) : THREE.MathUtils.damp(cutP.current, cutOf(st.scroll), 3.2, dt)
    const p = ease(cutP.current)
    const intro = reducedMotion || st.instant ? 1 : ease(t / 4)

    const v = st.compare && views.compare ? views.compare : views
    const focus = new THREE.Vector3().lerpVectors(v.overview.focus, v.cut.focus, p)
    let distance = THREE.MathUtils.lerp(v.overview.distance, v.cut.distance, p)
    // Hand-over from the forest: start at exactly the forest's last camera (its azimuth, polar, look-at height and the
    // distance at which the tree fills the same share of the viewport), keep orbiting at its angular velocity while
    // that decays (time constant HANDOVER_TAU, ~2 s to rest), and ease distance, look-at and polar to the overview
    // framing over HANDOVER_EASE s. The veil fades over the first 350 ms of this motion.
    const h = st.handover && !st.compare && !reducedMotion ? st.handover : null
    const handAz = h ? h.azimuth + h.azimuthVel * HANDOVER_TAU * (1 - Math.exp(-t / HANDOVER_TAU)) : 0
    const settle = h ? smooth(t / HANDOVER_EASE) : 1
    const handing = !!h && t < HANDOVER_EASE && !dragging.current
    if (h && settle < 1) {
      // The tree as drawn: the top of its wood (branch tips), not the invisible leaf cards above them.
      const wood = views.shape?.wood
      if (wood && !wood.boundingBox) wood.computeBoundingBox()
      const treeH = Math.max(wood?.boundingBox?.max.y ?? views.shape?.height ?? v.overview.focus.y / 0.46, 0.05)
      const d0 = treeH / (Math.max(h.heightFrac, 0.05) * 2 * Math.tan((15 * Math.PI) / 180))
      focus.lerpVectors(new THREE.Vector3(v.overview.focus.x, h.focusY * treeH, v.overview.focus.z), focus, settle)
      distance = THREE.MathUtils.lerp(d0, distance, settle)
    }
    if (st.selected) distance *= 0.92
    // Intro: start lower and closer, rise with the tree.
    focus.y *= 0.55 + 0.45 * intro
    distance *= 0.82 + 0.18 * intro

    const k = first.current || reducedMotion || handing ? 1 : 1 - Math.exp(-3.5 * dt)
    first.current = false
    controls.target.lerp(focus, k)
    lookAt.copy(controls.target)

    const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    sph.radius += (distance - sph.radius) * k
    const idle = !dragging.current && performance.now() - lastInput.current > 2600
    if (idle) {
      const breathe = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.2) * 0.06
      // After a hand-over, home is where the forest's motion came to rest (no swing back to HOME_AZ this visit).
      const home = h ? handAz : HOME_AZ + 0.12
      let wantAz = home - (1 - intro) * 0.35 + breathe * (h ? smooth(t / HANDOVER_EASE) : 1)
      let wantPolar = THREE.MathUtils.lerp(1.3, 1.36, p) - (1 - intro) * 0.12
      if (h && settle < 1) wantPolar = THREE.MathUtils.lerp(h.polar, wantPolar, settle)
      const kk = t < 4 ? 1 : 1 - Math.exp(-1.4 * dt)
      sph.theta += (wantAz - sph.theta) * kk
      sph.phi += (wantPolar - sph.phi) * kk
    }
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph))
    camera.lookAt(controls.target)
    // With the evidence card open on the right, slide the picture left so the disc stays in view.
    const cam = camera as THREE.PerspectiveCamera
    const wantOffset = st.selected && state.size.width > 640 ? cam.filmGauge * 0.17 : 0 // phone: the card is a bottom sheet
    const off = reducedMotion ? wantOffset : THREE.MathUtils.damp(cam.filmOffset, wantOffset, 4, dt)
    if (Math.abs(off - cam.filmOffset) > 1e-4) {
      cam.filmOffset = off
      cam.updateProjectionMatrix()
    }
  })
  return null
}

function Post() {
  // No depth of field: the scene stays sharp. MSAA keeps wire lines and ring lines clean in motion.
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <N8AO aoRadius={0.5} intensity={1.6} distanceFalloff={0.6} quality="medium" />
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.12} intensity={0.5} radius={0.45} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.1} />
      <Vignette offset={0.2} darkness={0.8} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}

export function Stage({
  children,
  views,
  quality,
  reducedMotion,
  onReady,
}: {
  children: ReactNode
  views: Views
  quality: Quality
  reducedMotion: boolean
  onReady?: (ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }) => void
}) {
  const high = quality === 'high'
  const lookAt = useMemo(() => views.overview.focus.clone(), [views])
  useEffect(() => () => void (document.body.style.cursor = 'default'), [])
  const o = views.overview
  return (
    <Canvas
      dpr={high ? [1, 2] : 1}
      camera={{ fov: 30, near: 0.1, far: 80, position: [o.focus.x + 2, o.focus.y, o.focus.z + o.distance] }}
      gl={{ antialias: true, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1
        if (new URLSearchParams(location.search).has('gate')) window.__wow = { renderer: gl, scene }
        onReady?.({ renderer: gl, scene })
      }}
    >
      <color attach="background" args={[C.ground]} />
      <fog attach="fog" args={[C.ground, 10, 30]} />
      {high && <Aurora reducedMotion={reducedMotion} />}

      <spotLight position={[-3.5, 7, 4.5]} angle={0.55} penumbra={1} intensity={120} color="#f4f1ec" decay={2} />
      <directionalLight position={[3, 3.5, -5]} intensity={1.1} color="#e6e9f0" />
      <ambientLight intensity={0.06} />

      {/* No solid floor: the ground is the background colour, and a floor would cut a hard horizon through the aurora. */}
      <WireGround radius={4.4} seed={7} />
      <ContactShadows position={[0, 0.01, 0]} scale={12} resolution={high ? 1024 : 256} blur={2.4} far={6} opacity={0.8} color="#000000" frames={high ? Infinity : 1} />
      {!reducedMotion && <Dust />}

      <Suspense fallback={null}>
        <Environment resolution={256} environmentIntensity={0.5}>
          <Lightformer form="rect" intensity={2} color="#ffffff" position={[-3, 4, 3]} scale={[4, 2.5, 1]} target={[0, 1, 0]} />
          <Lightformer form="rect" intensity={1.1} color="#ffffff" position={[3, 2, 4]} scale={[2, 3, 1]} target={[0, 1, 0]} />
          <Lightformer form="rect" intensity={1.4} color="#eef0f5" position={[0, 3, -5]} scale={[6, 1, 1]} target={[0, 1, 0]} />
        </Environment>
        {children}
        <ReadyWhenDrawn />
      </Suspense>

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.07}
        rotateSpeed={0.55}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.95}
        maxPolarAngle={1.48}
        minAzimuthAngle={HOME_AZ - 1.1}
        maxAzimuthAngle={HOME_AZ + 1.1}
      />
      <CameraRig views={views} reducedMotion={reducedMotion} lookAt={lookAt} />
      {high && <Post />}
    </Canvas>
  )
}
