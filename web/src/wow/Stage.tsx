// Scene wrapper (wow-kit section 2): camera and damped controls, ACES tone mapping, Poly Haven HDRI,
// soft shadows, bloom only on what glows (scar rings), DPR capped at 2, quality tier, ?gate hook.
import { Suspense, useEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useWow } from './store'

export type Quality = 'high' | 'low'

export function pickQuality(): Quality {
  const q = new URLSearchParams(location.search).get('quality')
  if (q === 'low' || q === 'high') return q
  // The demo laptop is high tier; very small machines fall back to no post-processing and no shadows.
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

/** Eases the orbit target and distance when the framing changes (single tree, comparison, focused seam). */
function CameraRig({ focus, distance, reducedMotion }: { focus: THREE.Vector3; distance: number; reducedMotion: boolean }) {
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null
  const camera = useThree((s) => s.camera)
  const first = useRef(true)
  useFrame((_, dt) => {
    if (!controls) return
    const k = reducedMotion || first.current ? 1 : 1 - Math.exp(-2.2 * dt)
    controls.target.lerp(focus, k)
    const offset = camera.position.clone().sub(controls.target)
    const d = offset.length()
    offset.setLength(d + (distance - d) * k)
    camera.position.copy(controls.target).add(offset)
    first.current = false
  })
  return null
}

export function Stage({
  children,
  focus,
  distance,
  quality,
  reducedMotion,
  autoRotate = true,
  onReady,
}: {
  children: ReactNode
  focus: THREE.Vector3
  distance: number
  quality: Quality
  reducedMotion: boolean
  autoRotate?: boolean
  onReady?: (ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }) => void
}) {
  const high = quality === 'high'
  useEffect(() => () => void (document.body.style.cursor = 'default'), [])
  return (
    <Canvas
      shadows={high ? 'soft' : false}
      dpr={[1, 2]}
      camera={{ fov: 34, near: 0.1, far: 120, position: [focus.x + 1.6, focus.y + 1.1, focus.z + distance] }}
      gl={{ antialias: !high, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        if (new URLSearchParams(location.search).has('gate')) window.__wow = { renderer: gl, scene }
        onReady?.({ renderer: gl, scene })
      }}
    >
      <color attach="background" args={['#0d0e12']} />
      <fog attach="fog" args={['#0d0e12', 13, 36]} />

      <hemisphereLight args={['#a9b4d6', '#2a1f16', 0.35]} />
      <directionalLight
        position={[-5, 7, 4]}
        intensity={2.1}
        color="#ffd2a1"
        castShadow={high}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
      />
      {/* Cool rim light from behind so trunks and the disc edge separate from the dark. */}
      <directionalLight position={[4, 3, -6]} intensity={1.1} color="#8fa6ff" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial name="forest-floor" color="#1a1611" roughness={1} />
      </mesh>

      <Suspense fallback={null}>
        <Environment files="/wow/dusk_1k.hdr" environmentIntensity={0.5} />
        {children}
        <ReadyWhenDrawn />
      </Suspense>

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.35}
        maxPolarAngle={1.42}
        autoRotate={autoRotate && !reducedMotion}
        autoRotateSpeed={0.35}
      />
      <CameraRig focus={focus} distance={distance} reducedMotion={reducedMotion} />

      {high && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={1.1} radius={0.72} />
          <Vignette offset={0.28} darkness={0.75} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
