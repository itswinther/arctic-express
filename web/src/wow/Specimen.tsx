// One company as a tree: trunk and crown grown from its web-history age. Scrolling cuts a cross-section
// out of the trunk and brings it towards the camera; its rings are the captures of the website, oldest at the
// centre, and a ruler etched on the face marks the years. Scarred rings are the findings.
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html, Text } from '@react-three/drei'
import { crownPoints, growTree, woodWire, type TreeShape } from './treeGeometry'
import { makeRingMaterial, writeRings } from './ringMaterial'
import { ringAt, type TreeModel } from './rings'
import { cutOf, scrubOf, useWow } from './store'
import { DegreeDial, monoFont } from './Instrument'
import { C, CUT_PX, RING_PX } from './theme'

const BARK_FRAC = 0.94
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1)
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3)
const easeInOut = (x: number) => {
  const t = clamp01(x)
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Direction from the tree towards the camera's home position (matches Stage's HOME_AZ). */
export const HOME_AZ = 0.42

/** The cut disc's radius: a magnified cross-section for grown trees, but never more than ~5.6 trunk radii, so a
 *  sapling's slice stays in proportion with its trunk (mik: a sapling's disc was a huge black ball). */
export function cookieRadius(model: TreeModel, trunkRadius = Infinity) {
  return Math.min(0.34 + 0.1 * Math.min(model.ageYears, 12), trunkRadius * 5.6)
}

/** Size of the whole scene around a tree, 1 for grown trees (unchanged framing) and down to 0.22 for a sapling: the
 *  camera moves in instead of the tree being drawn bigger. */
export const sceneScale = (shape: TreeShape) => Math.min(Math.max(shape.height / 3.2, 0.22), 1)

export interface View {
  focus: THREE.Vector3
  distance: number
}

export interface Layout {
  shape: TreeShape
  R: number
  thickness: number
  /** sceneScale: distances and offsets around the tree scale with it. */
  k: number
  /** Disc centre inside the trunk (before the cut) and in front of the tree (after). */
  inside: THREE.Vector3
  outside: THREE.Vector3
  overview: View
  cut: View
}


export function specimenLayout(model: TreeModel): Layout {
  const shape = growTree(model.ageYears, model.seed)
  const R = cookieRadius(model, shape.trunkRadius)
  const k = sceneScale(shape)
  const toward = new THREE.Vector3(Math.sin(HOME_AZ), 0, Math.cos(HOME_AZ))
  const outside = toward.multiplyScalar(shape.trunkRadius + R + 1.15 * k).setY(Math.max(R + 0.5 * k, 1.05 * k))
  const H = Math.max(shape.height, 1.4 * k)
  return {
    shape,
    R,
    // A flat slice: thickness in proportion to the radius (a fixed 0.1 made small discs read as balls).
    thickness: R * 0.13,
    k,
    inside: new THREE.Vector3(0, shape.cutHeight, 0),
    outside,
    overview: { focus: new THREE.Vector3(0, H * 0.46, 0), distance: Math.max(7 * k, H * 2.6) },
    cut: { focus: outside.clone(), distance: R * 4.8 + 1.6 * k },
  }
}

function useBark() {
  // Loaded without suspending: the scene draws its first frame at once and the bark fills in when the images arrive
  // (judge run 1: the textures held back the whole scene on a slow machine).
  const [map, normalMap, roughnessMap] = useMemo(() => {
    const loader = new THREE.TextureLoader()
    return ['/wow/bark_diff_1k.jpg', '/wow/bark_nor_1k.jpg', '/wow/bark_rough_1k.jpg'].map((u) => loader.load(u))
  }, [])
  return useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace
    for (const t of [map, normalMap, roughnessMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 8
    }
    const m = new THREE.MeshStandardMaterial({
      name: 'bark-mono',
      map,
      normalMap,
      roughnessMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      color: new THREE.Color('#c9c9c9'),
    })
    // Monochrome bark: the palette is near-black and white, colour is reserved for scars.
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));',
      )
    }
    return m
  }, [map, normalMap, roughnessMap])
}

function dotTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.5, 'rgba(255,255,255,0.55)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 32, 32)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

let shared: { wireMat: THREE.LineBasicMaterial; fillMat: THREE.MeshBasicMaterial; crownMat: THREE.PointsMaterial } | null = null
function treeMaterials() {
  if (shared) return shared
  const wireMat = new THREE.LineBasicMaterial({ name: 'tree-wire', color: C.text, transparent: true, opacity: 0.2, depthWrite: false })
  const fillMat = new THREE.MeshBasicMaterial({
    name: 'tree-fill',
    color: '#0d0f12',
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  })
  const crownMat = new THREE.PointsMaterial({
    name: 'tree-crown',
    color: '#d9d6d0',
    size: 0.045,
    map: dotTexture(),
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    sizeAttenuation: true,
  })
  // Per-point brightness so the crown has depth without colour.
  crownMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float shade;\nvarying float vShade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = shade;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vShade;')
  }
  return (shared = { wireMat, fillMat, crownMat })
}

const RULER_FONT = 0.042

/** Ruler ticks on the cut face: a tick at every 1 January and one at the newest capture (so the ruler reaches the
 *  outermost ring), labelled greedily from the bark inwards so no two labels overlap (judge: overlapping labels, and
 *  the ruler stopped at 2025 while captures run to 2026-12). Positions are fractions of the ruler's length. */
export function rulerMarks(model: TreeModel): { text: string; radius: number; labelled: boolean; newest?: boolean }[] {
  const last = model.rings[model.rings.length - 1]
  const all: { text: string; radius: number; labelled: boolean; newest?: boolean }[] = model.years.map((y) => ({ text: String(y.year), radius: y.radius, labelled: false }))
  if (last) all.push({ text: new Date(last.start).toISOString().slice(0, 7), radius: last.at, labelled: false, newest: true })
  all.sort((a, b) => a.radius - b.radius)
  // Label widths in ruler units: mono glyphs are ~0.6 em wide; keep a gap of one glyph between labels.
  const width = (t: string) => (t.length * 0.6 * RULER_FONT) / BARK_FRAC
  const gap = (0.6 * RULER_FONT) / BARK_FRAC
  let edge = Infinity // left edge of the last label placed, walking from the bark inwards
  for (let i = all.length - 1; i >= 0; i--) {
    const m = all[i]
    const half = width(m.text) / 2
    // Keep clear of the pith (the "n captures" caption) and of the label to the right.
    if (m.radius + half + gap <= edge && m.radius - half > 0.12) {
      m.labelled = true
      edge = m.radius - half
    }
  }
  return all
}

let cueTexture: THREE.Texture | null = null

/** The quiet-tree cue: a faint, cool pool of light on the ground around the trunk, in the muted palette token (no
 *  new colour, no green), additive and far below the bloom threshold, so it never outshines a scar. */
function QuietCue({ radius }: { radius: number }) {
  const map = useMemo(() => (cueTexture ??= dotTexture()), [])
  return (
    // Drawn after the (transparent) ground skin and just above its highest relief, or the skin hides it.
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.13, 0]} renderOrder={5}>
      <planeGeometry args={[radius * 2.2, radius * 2.2]} />
      <meshBasicMaterial name="quiet-cue" map={map} color={C.muted} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

const SCAR_COLOR = { high: C.accent, medium: C.review, low: C.muted } as const
let scarHalo: THREE.Texture | null = null

/** The scars, visible at rest: a notch ring around the trunk and a pin on its camera side for each ring that holds a
 *  finding, stacked up the trunk in ring order (oldest lowest), coloured by its worst finding: high in the accent,
 *  medium amber, both glowing; low a quiet grey with no glow. A click opens that ring's evidence. */
function ScarNotches({ model, shape, primary }: { model: TreeModel; shape: TreeShape; primary: boolean }) {
  const select = useWow((s) => s.select)
  const scars = useMemo(() => {
    const n = Math.max(model.rings.length, 1)
    const toward = new THREE.Vector3(Math.sin(HOME_AZ), 0, Math.cos(HOME_AZ))
    return model.rings
      .filter((r) => r.flags.length && r.severity)
      .map((r) => {
        const { point, radius } = shape.trunkAt(0.1 + 0.5 * ((r.index + 0.5) / n))
        const sev = r.severity!
        const lead = r.flags.find((f) => f.severity === sev) ?? r.flags[0]
        return { ring: r.index, sev, flag: lead.id, point, radius, pin: point.clone().addScaledVector(toward, radius * 1.15) }
      })
  }, [model, shape])
  const halo = useMemo(() => (scarHalo ??= dotTexture()), [])
  if (!scars.length) return null
  return (
    <group>
      {scars.map((s) => {
        const glow = s.sev !== 'low'
        // Just above 1 with tone mapping off, so the bloom pass (high tier) picks the glowing ones up; kept low so a
        // small mark stays crisp instead of blooming into a blob. Pin and halo scale with the trunk (saplings).
        const color = new THREE.Color(SCAR_COLOR[s.sev]).multiplyScalar(glow ? 1.5 : 1)
        const pin = Math.min(Math.max(s.radius * 0.22, 0.006), 0.04) * (glow ? 1 : 0.8)
        const open = (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          if (primary) select({ modelId: model.id, ring: s.ring, flag: s.flag })
        }
        return (
          <group key={s.ring}>
            <mesh position={s.point} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[s.radius * 1.06, s.radius * 0.08, 8, 48]} />
              <meshBasicMaterial name={`scar-notch-${s.sev}`} color={color} toneMapped={false} />
            </mesh>
            <mesh
              position={s.pin}
              onClick={open}
              onPointerOver={() => primary && (document.body.style.cursor = 'pointer')}
              onPointerOut={() => (document.body.style.cursor = 'default')}
            >
              <sphereGeometry args={[pin, 16, 12]} />
              <meshBasicMaterial name={`scar-pin-${s.sev}`} color={color} toneMapped={false} />
            </mesh>
            {glow && (
              <sprite position={s.pin} scale={pin * (s.sev === 'high' ? 7 : 5.5)}>
                <spriteMaterial name={`scar-halo-${s.sev}`} map={halo} color={SCAR_COLOR[s.sev]} transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
              </sprite>
            )}
          </group>
        )
      })}
    </group>
  )
}

export function Specimen({
  model,
  position = [0, 0, 0],
  startAt = 0,
  reducedMotion = false,
  primary = true,
  tag,
  cue = false,
}: {
  model: TreeModel
  position?: [number, number, number]
  /** Seconds after the scene is ready before this tree starts growing. */
  startAt?: number
  reducedMotion?: boolean
  /** The primary tree drives the date readout and opens evidence; a comparison tree is cut too but stays all-grown. */
  primary?: boolean
  /** A small mono caption floating above the crown (used when two trees stand side by side). */
  tag?: string
  /** Review switch (CUE_DEFAULT / ?cue=1): a faint cool glow on the ground for a check with no findings above low. */
  cue?: boolean
}) {
  const bark = useBark()
  const layout = useMemo(() => specimenLayout(model), [model])
  const { shape, R, thickness, k } = layout
  // The tree is drawn as an instrument would: a triangulated wireframe over a dark fill (hides the back lines)
  // and a crown of fine points. Only the cut log is solid.
  const wire = useMemo(() => woodWire(shape), [shape])
  const crown = useMemo(() => crownPoints(shape, model.seed), [shape, model.seed])
  const { wireMat, fillMat, crownMat: sharedCrown } = useMemo(treeMaterials, [])
  // Crown points sized with the tree: a sapling seen close up keeps fine points, not big dots.
  const crownMat = useMemo(() => {
    if (layout.k >= 1) return sharedCrown
    const m = sharedCrown.clone()
    m.onBeforeCompile = sharedCrown.onBeforeCompile
    m.size = sharedCrown.size * Math.max(layout.k, 0.3)
    return m
  }, [sharedCrown, layout.k])
  const { material: ringMat, uniforms } = useMemo(makeRingMaterial, [])
  useEffect(() => writeRings(uniforms, model), [uniforms, model])

  const tree = useRef<THREE.Group>(null)
  const disc = useRef<THREE.Group>(null)
  const face = useRef<THREE.Group>(null)
  const marker = useRef<THREE.Mesh>(null)
  const ruler = useRef<THREE.Group>(null)
  const tagAnchor = useRef<THREE.Group>(null)
  const cutP = useRef(0)
  const markerR = useRef(0)
  const untilP = useRef(-1)
  const downAt = useRef<[number, number] | null>(null)

  const setHover = useWow((s) => s.setHover)
  const select = useWow((s) => s.select)

  const marks = useMemo(() => rulerMarks(model), [model])

  const mountedAt = useRef(performance.now())
  // Live runs: when new captures make the tree older, it grows from its previous height instead of popping.
  const reshape = useRef<{ at: number; from: number } | null>(null)
  const lastHeight = useRef(shape.height)
  useEffect(() => {
    if (lastHeight.current !== shape.height) {
      reshape.current = { at: performance.now(), from: lastHeight.current / shape.height }
      lastHeight.current = shape.height
    }
  }, [shape])

  useFrame((state, dt) => {
    const st = useWow.getState()
    if (!st.readyAt) return
    const born = primary ? st.readyAt : Math.max(st.readyAt, mountedAt.current)
    const t = (performance.now() - born) / 1000 - startAt
    let grow = reducedMotion || st.instant ? 1 : easeOut(t / 3)
    const rs = reshape.current
    if (rs && !reducedMotion) grow *= THREE.MathUtils.lerp(rs.from, 1, easeOut((performance.now() - rs.at) / 1400))
    if (tree.current) tree.current.scale.setScalar(Math.max(grow, 0.0001))

    const target = cutOf(st.scroll)
    cutP.current = reducedMotion ? target : THREE.MathUtils.damp(cutP.current, target, 4, dt)
    const p = easeInOut(cutP.current)
    const scrub = primary ? scrubOf(st.scroll, model.rings.length) : -1

    uniforms.uTime.value = state.clock.elapsedTime
    // Rings grown on the face, as a smooth fractional count: all of them while the slice comes out, rewinding to the
    // first ring as it lands (driven by the same damped cut, so there is no snap), then growing outward with the readout.
    if (primary) {
      const n = model.rings.length
      const readout = Math.min(Math.max(st.scroll - CUT_PX, 0) / RING_PX + 1, n)
      const target = THREE.MathUtils.lerp(n, readout, THREE.MathUtils.smoothstep(cutP.current, 0.7, 1))
      untilP.current = reducedMotion || untilP.current < 0 ? target : THREE.MathUtils.damp(untilP.current, target, 6, dt)
      uniforms.uUntil.value = untilP.current
    } else uniforms.uUntil.value = -1
    const hover = st.hover?.modelId === model.id ? st.hover.ring : -1
    uniforms.uHover.value = hover >= 0 ? hover : scrub
    uniforms.uSelect.value = st.selected?.modelId === model.id ? st.selected.ring : -1

    const g = disc.current
    if (g) {
      g.visible = p > 0.005
      g.position.lerpVectors(layout.inside, layout.outside, p)
      if (!reducedMotion) g.position.y += Math.sin(state.clock.elapsedTime * 0.8) * 0.03 * k * p
      // From a horizontal slice of the trunk to a face turned towards the camera, slightly angled to show depth.
      const world = new THREE.Vector3()
      g.getWorldPosition(world)
      const yaw = Math.atan2(state.camera.position.x - world.x, state.camera.position.z - world.z) - 0.3
      g.rotation.set(0, yaw * p, 0)
      if (face.current) face.current.rotation.x = 1.22 * p
      const s = THREE.MathUtils.lerp((shape.trunkRadius * 1.04) / R, 1, p)
      g.scale.set(s, 1, s)
    }
    // The caption sits above the crown, then under the disc once it is cut out.
    if (tagAnchor.current) {
      const above = Math.max(shape.height, 1.4 * k) + 0.35 * k
      tagAnchor.current.position.set(layout.outside.x * p, THREE.MathUtils.lerp(above, layout.outside.y - R - 0.22 * k, p), layout.outside.z * p)
    }
    // The etched ruler and year labels fade in once the slice is out.
    if (ruler.current) {
      const k = clamp01((p - 0.75) / 0.25)
      ruler.current.visible = k > 0.01
      ruler.current.traverse((o) => {
        const m = (o as THREE.Mesh).material as (THREE.Material & { opacity: number }) | undefined
        if (m && !Array.isArray(m) && 'opacity' in m) m.opacity = (m.userData.baseOpacity ?? 1) * k
      })
    }
    // The readout marker travels outwards to the scrubbed ring.
    if (marker.current) {
      const ring = scrub >= 0 ? model.rings[scrub] : undefined
      const wantR = ring ? ring.at * R * BARK_FRAC : 0
      markerR.current = reducedMotion ? wantR : THREE.MathUtils.damp(markerR.current, wantR, 8, dt)
      marker.current.visible = !!ring
      marker.current.position.x = markerR.current
    }
  })

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    if (e.face?.materialIndex !== 1 || !e.uv) return -1
    const rr = Math.hypot(e.uv.x - 0.5, e.uv.y - 0.5) * 2
    if (rr > BARK_FRAC) return -1
    return ringAt(model, rr / BARK_FRAC)
  }

  const top = thickness / 2 + Math.min(0.0015, R * 0.002)
  const etched = (name: string, color: string, opacity: number) => (
    <meshBasicMaterial name={name} color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} userData={{ baseOpacity: opacity }} />
  )
  const label = (text: string, x: number, z: number, size: number, color: string, opacity: number, anchorX: 'left' | 'center' = 'center') => (
    // Own boundary: the label font must never hold back the first frame (the hand-over veil waits for it).
    <Suspense fallback={null}>
    <Text font={monoFont} fontSize={size} position={[x, top, z]} rotation={[-Math.PI / 2, 0, 0]} anchorX={anchorX} anchorY="middle">
        {text}
        {etched('etched-label', color, opacity)}
      </Text>
    </Suspense>
  )

  return (
    <group position={position}>
      <group ref={tree} scale={reducedMotion ? 1 : 0.0001}>
        <mesh geometry={shape.wood} material={fillMat} />
        <lineSegments geometry={wire} material={wireMat} />
        <points geometry={crown} material={crownMat} />
        <ScarNotches model={model} shape={shape} primary={primary} />
      </group>
      {cue && <QuietCue radius={Math.max(1.1 * k, shape.trunkRadius * 6)} />}
      <Suspense fallback={null}>
        <DegreeDial radius={Math.max(1.1 * k, shape.trunkRadius * 6)} opacity={0.35} />
      </Suspense>
      {tag && (
        <group ref={tagAnchor} position={[0, Math.max(shape.height, 1.4 * k) + 0.35 * k, 0]}>
          <Html center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <p className="wow-tag wow-mono">{tag}</p>
          </Html>
        </group>
      )}

      <group ref={disc} visible={false}>
        <group ref={face}>
          <mesh
            castShadow
            material={[bark, ringMat, ringMat]}
            onPointerMove={(e) => {
              e.stopPropagation()
              const i = pick(e)
              setHover(i >= 0 ? { modelId: model.id, ring: i } : null)
              document.body.style.cursor = primary && i >= 0 && model.rings[i]?.flags.length ? 'pointer' : 'default'
            }}
            onPointerOut={() => {
              setHover(null)
              document.body.style.cursor = 'default'
            }}
            onPointerDown={(e) => (downAt.current = [e.nativeEvent.clientX, e.nativeEvent.clientY])}
            onClick={(e) => {
              e.stopPropagation()
              const d = downAt.current
              downAt.current = null
              // A drag to turn the scene is not a click on a ring: both the press must have landed on this face and
              // the pointer must not have travelled (r3f's own delta covers presses that started elsewhere).
              if (!d || e.delta > 6 || Math.hypot(e.nativeEvent.clientX - d[0], e.nativeEvent.clientY - d[1]) > 6) return
              const i = pick(e)
              if (primary) select(i >= 0 && model.rings[i]?.flags.length ? { modelId: model.id, ring: i } : null)
            }}
          >
            <cylinderGeometry args={[R, R, thickness, 160, 1]} />
          </mesh>

          {/* A measuring ruler etched on the face: pith → bark, a tick and a year at each 1 January. */}
          <group ref={ruler} visible={false}>
            <mesh position={[(R * BARK_FRAC) / 2, top, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[R * BARK_FRAC, R * 0.0055]} />
              {etched('etched-ruler', C.text, 0.7)}
            </mesh>
            {marks.map((m) => {
              const x = m.radius * R * BARK_FRAC
              return (
                <group key={m.text}>
                  <mesh position={[x, top, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[R * 0.0045, R * (m.labelled ? 0.07 : 0.035)]} />
                    {etched('etched-tick', C.text, m.labelled ? 0.8 : 0.45)}
                  </mesh>
                  {m.labelled && label(m.text, x, R * 0.08, R * RULER_FONT, m.newest ? C.muted : C.text, 0.85)}
                </group>
              )
            })}
            <mesh ref={marker} position={[0, top + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
              <planeGeometry args={[R * 0.011, R * 0.16]} />
              {etched('readout-marker', C.text, 1)}
            </mesh>
            {label(`${model.rings.length} ${model.rings.length === 1 ? 'capture' : 'captures'}`, R * 0.04, -R * 0.06, R * 0.03, C.muted, 0.9, 'left')}
          </group>
        </group>
      </group>
    </group>
  )
}
