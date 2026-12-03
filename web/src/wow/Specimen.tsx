// One company as a tree: trunk and crown grown from its web-history age. Scrolling cuts a cross-section
// out of the trunk and brings it towards the camera; its rings are the captures of the website, oldest at the
// centre, and a ruler etched on the face marks the years. Scarred rings are the findings.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useLoader, type ThreeEvent } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { growTree, leafTexture, rng, type TreeShape } from './treeGeometry'
import { makeRingMaterial, writeRings } from './ringMaterial'
import { ringAt, type TreeModel } from './rings'
import { cutOf, scrubOf, useWow } from './store'
import { DegreeDial, monoFont } from './Instrument'
import { C } from './theme'

const BARK_FRAC = 0.94
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1)
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3)
const easeInOut = (x: number) => {
  const t = clamp01(x)
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Direction from the tree towards the camera's home position (matches Stage's HOME_AZ). */
export const HOME_AZ = 0.42

export function cookieRadius(model: TreeModel) {
  return 0.34 + 0.1 * Math.min(model.ageYears, 12)
}

export interface View {
  focus: THREE.Vector3
  distance: number
}

export interface Layout {
  shape: TreeShape
  R: number
  thickness: number
  /** Disc centre inside the trunk (before the cut) and in front of the tree (after). */
  inside: THREE.Vector3
  outside: THREE.Vector3
  overview: View
  cut: View
}

export function specimenLayout(model: TreeModel): Layout {
  const shape = growTree(model.ageYears, model.seed)
  const R = cookieRadius(model)
  const toward = new THREE.Vector3(Math.sin(HOME_AZ), 0, Math.cos(HOME_AZ))
  const outside = toward.multiplyScalar(shape.trunkRadius + R + 1.15).setY(Math.max(R + 0.5, 1.05))
  const H = Math.max(shape.height, 1.4)
  return {
    shape,
    R,
    thickness: 0.1 + R * 0.06,
    inside: new THREE.Vector3(0, shape.cutHeight, 0),
    outside,
    overview: { focus: new THREE.Vector3(0, H * 0.46, 0), distance: Math.max(7, H * 2.6) },
    cut: { focus: outside.clone(), distance: R * 4.8 + 1.6 },
  }
}

function useBark() {
  const [map, normalMap, roughnessMap] = useLoader(THREE.TextureLoader, [
    '/wow/bark_diff_1k.jpg',
    '/wow/bark_nor_1k.jpg',
    '/wow/bark_rough_1k.jpg',
  ])
  return useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace
    for (const t of [map, normalMap, roughnessMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 8
      t.needsUpdate = true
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

export function Specimen({
  model,
  position = [0, 0, 0],
  startAt = 0,
  reducedMotion = false,
  primary = true,
}: {
  model: TreeModel
  position?: [number, number, number]
  /** Seconds after the scene is ready before this tree starts growing. */
  startAt?: number
  reducedMotion?: boolean
  /** Only the primary tree is cut by scroll; a comparison tree stays whole. */
  primary?: boolean
}) {
  const bark = useBark()
  const layout = useMemo(() => specimenLayout(model), [model])
  const { shape, R, thickness } = layout
  const leafMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        name: 'leaf-mono',
        map: leafTexture(),
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness: 0.85,
      }),
    [],
  )
  const { material: ringMat, uniforms } = useMemo(makeRingMaterial, [])
  useEffect(() => writeRings(uniforms, model), [uniforms, model])

  const leaves = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = leaves.current
    if (!m) return
    const rand = rng(model.seed + 7)
    const c = new THREE.Color()
    shape.leaves.forEach((mat, i) => {
      m.setMatrixAt(i, mat)
      // Grey-white foliage like the reference; it never encodes trust.
      c.setHSL(0.1, 0.02, 0.34 + rand() * 0.26)
      m.setColorAt(i, c)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [shape, model.seed])

  const tree = useRef<THREE.Group>(null)
  const disc = useRef<THREE.Group>(null)
  const face = useRef<THREE.Group>(null)
  const marker = useRef<THREE.Mesh>(null)
  const ruler = useRef<THREE.Group>(null)
  const cutP = useRef(0)
  const markerR = useRef(0)
  const downAt = useRef<[number, number] | null>(null)

  const setHover = useWow((s) => s.setHover)
  const select = useWow((s) => s.select)

  const yearStep = Math.max(1, Math.ceil(model.years.length / 5))
  // Every n-th year, and never two labels closer than ~9 % of the radius (rings crowd near the bark).
  const years = model.years.filter((y, i, all) => {
    if (i % yearStep !== 0) return false
    const next = all.slice(i + 1).find((_, j) => (i + 1 + j) % yearStep === 0)
    return !next || next.radius - y.radius > 0.09
  })

  useFrame((state, dt) => {
    const st = useWow.getState()
    if (!st.readyAt) return
    const t = (performance.now() - st.readyAt) / 1000 - startAt
    const grow = reducedMotion ? 1 : easeOut(t / 3)
    if (tree.current) tree.current.scale.setScalar(Math.max(grow, 0.0001))

    const target = primary ? cutOf(st.scroll) : 0
    cutP.current = reducedMotion ? target : THREE.MathUtils.damp(cutP.current, target, 4, dt)
    const p = easeInOut(cutP.current)
    const scrub = primary ? scrubOf(st.scroll, model.rings.length) : -1

    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uUntil.value = scrub
    const hover = st.hover?.modelId === model.id ? st.hover.ring : -1
    uniforms.uHover.value = hover >= 0 ? hover : scrub
    uniforms.uSelect.value = st.selected?.modelId === model.id ? st.selected.ring : -1

    const g = disc.current
    if (g) {
      g.visible = p > 0.005
      g.position.lerpVectors(layout.inside, layout.outside, p)
      if (!reducedMotion) g.position.y += Math.sin(state.clock.elapsedTime * 0.8) * 0.03 * p
      // From a horizontal slice of the trunk to a face turned towards the camera, slightly angled to show depth.
      const world = new THREE.Vector3()
      g.getWorldPosition(world)
      const yaw = Math.atan2(state.camera.position.x - world.x, state.camera.position.z - world.z) - 0.3
      g.rotation.set(0, yaw * p, 0)
      if (face.current) face.current.rotation.x = 1.22 * p
      const s = THREE.MathUtils.lerp((shape.trunkRadius * 1.04) / R, 1, p)
      g.scale.set(s, 1, s)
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
      const wantR = ring ? ring.outer * R * BARK_FRAC : 0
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

  const top = thickness / 2 + 0.003
  const etched = (name: string, color: string, opacity: number) => (
    <meshBasicMaterial name={name} color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} userData={{ baseOpacity: opacity }} />
  )
  const label = (text: string, x: number, z: number, size: number, color: string, opacity: number, anchorX: 'left' | 'center' = 'center') => (
    <Text font={monoFont} fontSize={size} position={[x, top, z]} rotation={[-Math.PI / 2, 0, 0]} anchorX={anchorX} anchorY="middle">
      {text}
      {etched('etched-label', color, opacity)}
    </Text>
  )

  return (
    <group position={position}>
      <group ref={tree} scale={reducedMotion ? 1 : 0.0001}>
        <mesh geometry={shape.wood} material={bark} castShadow receiveShadow />
        <instancedMesh ref={leaves} args={[undefined, undefined, shape.leaves.length]} material={leafMat} castShadow>
          <planeGeometry args={[0.13, 0.13]} />
        </instancedMesh>
      </group>
      <DegreeDial radius={Math.max(1.1, shape.trunkRadius * 6)} opacity={0.35} />

      <group ref={disc} visible={false}>
        <group ref={face}>
          <mesh
            castShadow
            material={[bark, ringMat, ringMat]}
            onPointerMove={(e) => {
              e.stopPropagation()
              const i = pick(e)
              setHover(i >= 0 ? { modelId: model.id, ring: i } : null)
              document.body.style.cursor = i >= 0 && model.rings[i]?.flags.length ? 'pointer' : 'default'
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
              // A drag to turn the scene is not a click on a ring.
              if (!d || Math.hypot(e.nativeEvent.clientX - d[0], e.nativeEvent.clientY - d[1]) > 6) return
              const i = pick(e)
              select(i >= 0 && model.rings[i]?.flags.length ? { modelId: model.id, ring: i } : null)
            }}
          >
            <cylinderGeometry args={[R, R, thickness, 160, 1]} />
          </mesh>

          {/* A measuring ruler etched on the face: pith → bark, a tick and a year at each 1 January. */}
          <group ref={ruler} visible={false}>
            <mesh position={[(R * BARK_FRAC) / 2, top, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[R * BARK_FRAC, 0.006]} />
              {etched('etched-ruler', C.text, 0.7)}
            </mesh>
            {years.map((y) => {
              const x = y.radius * R * BARK_FRAC
              return (
                <group key={y.year}>
                  <mesh position={[x, top, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[0.005, R * 0.07]} />
                    {etched('etched-tick', C.text, 0.8)}
                  </mesh>
                  {label(String(y.year), x, R * 0.08, R * 0.042, C.text, 0.85)}
                </group>
              )
            })}
            <mesh ref={marker} position={[0, top + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
              <planeGeometry args={[0.012, R * 0.16]} />
              {etched('readout-marker', C.text, 1)}
            </mesh>
            {label(`${model.rings.length} captures`, R * 0.04, -R * 0.06, R * 0.03, C.muted, 0.9, 'left')}
          </group>
        </group>
      </group>
    </group>
  )
}
