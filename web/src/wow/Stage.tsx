// Scene wrapper (wow-kit section 2), art-directed after the wow reference (nature-beyond.tech): near-black
// ground, a wireframe survey patch, drifting dust, softbox Lightformers, contact shadows, ambient occlusion,
// depth of field that follows what the camera looks at, bloom only on scars, ACES tone mapping, fine grain.
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Bloom, DepthOfField, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import { cutOf, useWow } from './store'
import { Dust, WireGround } from './Instrument'
import { HOME_AZ, type View } from './Specimen'
import { C } from './theme'

export type Quality = 'high' | 'low'

export function pickQuality(): Quality {
  const q = new URLSearchParams(location.search).get('quality')
  if (q === 'low' || q === 'high') return q
  return (navigator.hardwareConcurrency ?? 8) < 4 ? 'low' : 'high'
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

const ease = (x: number) => {
  const t = Math.min(Math.max(x, 0), 1)
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export interface Views {
  overview: View
  cut: View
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
    const intro = reducedMotion ? 1 : ease(t / 4)

    const focus = new THREE.Vector3().lerpVectors(views.overview.focus, views.cut.focus, p)
    let distance = THREE.MathUtils.lerp(views.overview.distance, views.cut.distance, p)
    if (st.selected) distance *= 0.92
    // Intro: start lower and closer, rise with the tree.
    focus.y *= 0.55 + 0.45 * intro
    distance *= 0.82 + 0.18 * intro

    const k = first.current || reducedMotion ? 1 : 1 - Math.exp(-3.5 * dt)
    first.current = false
    controls.target.lerp(focus, k)
    lookAt.copy(controls.target)

    const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    sph.radius += (distance - sph.radius) * k
    const idle = !dragging.current && performance.now() - lastInput.current > 2600
    if (idle) {
      const breathe = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.2) * 0.06
      const wantAz = HOME_AZ + 0.12 - (1 - intro) * 0.35 + breathe
      const wantPolar = THREE.MathUtils.lerp(1.3, 1.36, p) - (1 - intro) * 0.12
      const kk = t < 4 ? 1 : 1 - Math.exp(-1.4 * dt)
      sph.theta += (wantAz - sph.theta) * kk
      sph.phi += (wantPolar - sph.phi) * kk
    }
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph))
    camera.lookAt(controls.target)
    // With the evidence card open on the right, slide the picture left so the disc stays in view.
    const cam = camera as THREE.PerspectiveCamera
    const wantOffset = st.selected ? cam.filmGauge * 0.17 : 0
    const off = reducedMotion ? wantOffset : THREE.MathUtils.damp(cam.filmOffset, wantOffset, 4, dt)
    if (Math.abs(off - cam.filmOffset) > 1e-4) {
      cam.filmOffset = off
      cam.updateProjectionMatrix()
    }
  })
  return null
}

function Post({ focusPoint }: { focusPoint: THREE.Vector3 }) {
  // DepthOfField copies its target once; keep it pointed at what the camera looks at.
  // Bokeh fades out as the disc comes forward, so the etched ruler and ring lines stay sharp.
  const dof = useRef<{ target: THREE.Vector3 | null; bokehScale: number } | null>(null)
  const p = useRef(0)
  useFrame((_, dt) => {
    if (!dof.current) return
    dof.current.target = focusPoint
    p.current = THREE.MathUtils.damp(p.current, cutOf(useWow.getState().scroll), 3, dt)
    dof.current.bokehScale = 2 * (1 - Math.min(1, p.current * 1.6))
  })
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO aoRadius={0.5} intensity={2} distanceFalloff={0.6} quality="medium" />
      <DepthOfField ref={dof as never} target={focusPoint} focalLength={0.06} bokehScale={2} />
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.12} intensity={0.5} radius={0.45} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.14} />
      <Vignette offset={0.2} darkness={0.85} />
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
      dpr={[1, 2]}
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

      <spotLight position={[-3.5, 7, 4.5]} angle={0.55} penumbra={1} intensity={120} color="#f4f1ec" decay={2} />
      <directionalLight position={[3, 3.5, -5]} intensity={1.1} color="#e6e9f0" />
      <ambientLight intensity={0.06} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial name="studio-floor" color={C.ground} roughness={1} />
      </mesh>
      <WireGround radius={4.4} seed={7} />
      <ContactShadows position={[0, 0.01, 0]} scale={12} resolution={1024} blur={2.4} far={6} opacity={0.8} color="#000000" frames={Infinity} />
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
      {high && <Post focusPoint={lookAt} />}
    </Canvas>
  )
}
