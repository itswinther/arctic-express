// One company as a tree: the trunk and crown grown from its web-history age, and beside it the cross-section
// ("tree cookie") whose rings are the captures of its website. Scarred rings are the flags.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useLoader, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { growTree, leafTexture, rng } from './treeGeometry'
import { makeRingMaterial, writeRings } from './ringMaterial'
import { ringAt, type TreeModel } from './rings'
import { useWow } from './store'

const BARK_FRAC = 0.93
const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3)

export function cookieRadius(model: TreeModel) {
  return 0.34 + 0.1 * Math.min(model.ageYears, 12)
}

/** Where the cookie floats relative to the tree, and a good point for the camera to look at. */
export function specimenLayout(model: TreeModel) {
  const shape = growTree(model.ageYears, model.seed)
  const R = cookieRadius(model)
  const cookie = new THREE.Vector3(shape.trunkRadius + R + 0.45, Math.max(0.95, R + 0.4), 0.5)
  const focus = new THREE.Vector3(cookie.x * 0.6, Math.max(1.0, Math.min(shape.height * 0.4, 1.9)), 0)
  return { cookie, focus, height: shape.height, R }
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
    return new THREE.MeshStandardMaterial({
      name: 'bark-brown-02',
      map,
      normalMap,
      roughnessMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      color: new THREE.Color('#d9c8b4'),
    })
  }, [map, normalMap, roughnessMap])
}

export function Specimen({
  model,
  position = [0, 0, 0],
  startAt = 0,
  reducedMotion = false,
  live = false,
}: {
  model: TreeModel
  position?: [number, number, number]
  /** Seconds after mount before this tree starts growing (staggers two trees). */
  startAt?: number
  reducedMotion?: boolean
  /** Live run: rings arrive as events, so the disc is always fully revealed. */
  live?: boolean
}) {
  const bark = useBark()
  const shape = useMemo(() => growTree(model.ageYears, model.seed), [model.ageYears, model.seed])
  const leafMat = useMemo(
    () => new THREE.MeshStandardMaterial({ name: 'leaf-card', map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }),
    [],
  )
  const { material: ringMat, uniforms } = useMemo(makeRingMaterial, [])
  const R = cookieRadius(model)
  const layout = useMemo(() => specimenLayout(model), [model])
  const thickness = 0.12 + R * 0.06

  useEffect(() => writeRings(uniforms, model), [uniforms, model])

  const leaves = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = leaves.current
    if (!m) return
    const rand = rng(model.seed + 7)
    const c = new THREE.Color()
    shape.leaves.forEach((mat, i) => {
      m.setMatrixAt(i, mat)
      // Natural variation only; foliage colour never encodes trust.
      c.setHSL(0.2 + rand() * 0.06, 0.38 + rand() * 0.15, 0.32 + rand() * 0.14)
      m.setColorAt(i, c)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [shape, model.seed])

  const tree = useRef<THREE.Group>(null)
  const cookie = useRef<THREE.Group>(null)
  const disc = useRef<THREE.Mesh>(null)
  const clock = useRef<number | null>(null)
  const reveal = useRef(reducedMotion || live ? 1 : 0)
  const labels = useRef<HTMLDivElement[]>([])

  const hover = useWow((s) => (s.hover?.modelId === model.id ? s.hover.ring : -1))
  const selected = useWow((s) => (s.selected?.modelId === model.id ? s.selected.ring : -1))
  const scrub = useWow((s) => s.scrub[model.id] ?? -1)
  const setHover = useWow((s) => s.setHover)
  const select = useWow((s) => s.select)
  const ready = useWow((s) => s.ready)

  useFrame((state, dt) => {
    if (!ready) return
    if (clock.current === null) clock.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - clock.current - startAt
    const grow = reducedMotion ? 1 : easeOut((t - 0.1) / 2.4)
    reveal.current = reducedMotion || live ? 1 : easeOut((t - 1.4) / 5.2)
    if (tree.current) tree.current.scale.setScalar(Math.max(grow, 0.0001))
    uniforms.uReveal.value = Math.max(reveal.current, 0.0001)
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uHover.value = hover >= 0 ? hover : scrub
    uniforms.uSelect.value = selected
    if (disc.current) {
      const s = Math.max(reveal.current, 0.04)
      disc.current.scale.set(s, 1, s)
    }
    if (cookie.current) {
      // Float, and turn the face towards the camera so the rings stay readable while the camera orbits.
      const g = cookie.current
      const world = new THREE.Vector3()
      g.getWorldPosition(world)
      const yaw = Math.atan2(state.camera.position.x - world.x, state.camera.position.z - world.z)
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, yaw, 3, dt)
      g.position.y = layout.cookie.y + (reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.8 + model.seed) * 0.04)
      const appear = reducedMotion ? 1 : easeOut((t - 0.9) / 1.2)
      g.scale.setScalar(Math.max(appear, 0.0001))
    }
    // Year labels appear as the rings reach them.
    model.years.forEach((y, i) => {
      const el = labels.current[i]
      if (el) el.style.opacity = reveal.current >= y.radius ? '1' : '0'
    })
  })

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    if (e.face?.materialIndex !== 1 || !e.uv) return -1
    const rr = Math.hypot(e.uv.x - 0.5, e.uv.y - 0.5) * 2
    if (rr > BARK_FRAC) return -1
    return ringAt(model, (rr / BARK_FRAC) * reveal.current)
  }

  // Show at most six year labels so they never crowd the disc.
  const step = Math.max(1, Math.ceil(model.years.length / 5))
  const LABEL_ANGLE = -1.2

  return (
    <group position={position}>
      <group ref={tree} scale={reducedMotion ? 1 : 0.0001}>
        <mesh geometry={shape.wood} material={bark} castShadow receiveShadow />
        <instancedMesh ref={leaves} args={[undefined, undefined, shape.leaves.length]} material={leafMat} castShadow>
          <planeGeometry args={[0.2, 0.2]} />
        </instancedMesh>
        {/* Where the cross-section was taken: a pale band on the trunk. */}
        <mesh position={[0, shape.cutHeight, 0]} rotation={[0, 0, 0]}>
          <cylinderGeometry args={[shape.trunkRadius * 1.04, shape.trunkRadius * 1.04, 0.025, 24, 1, true]} />
          <meshStandardMaterial name="cut-band" color="#d9b98a" emissive="#ffcf8a" emissiveIntensity={0.25} />
        </mesh>
      </group>

      <group ref={cookie} position={layout.cookie} scale={reducedMotion ? 1 : 0.0001}>
        <group rotation={[1.05, 0, 0]}>
          <mesh
            ref={disc}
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
            onClick={(e) => {
              e.stopPropagation()
              const i = pick(e)
              select(i >= 0 ? { modelId: model.id, ring: i } : null)
            }}
          >
            <cylinderGeometry args={[R, R, thickness, 128, 1]} />
          </mesh>
          {model.years.map((y, i) =>
            i % step === 0 || i === model.years.length - 1 ? (
              <Html
                key={y.year}
                position={[
                  Math.cos(LABEL_ANGLE + i * 0.55) * R * BARK_FRAC * y.radius,
                  thickness / 2 + 0.01,
                  Math.sin(LABEL_ANGLE + i * 0.55) * R * BARK_FRAC * y.radius,
                ]}
                center
                zIndexRange={[10, 0]}
                style={{ pointerEvents: 'none' }}
              >
                <div
                  ref={(el) => {
                    if (el) labels.current[i] = el
                  }}
                  className="wow-year"
                  style={{ opacity: 0 }}
                >
                  {y.year}
                </div>
              </Html>
            ) : null,
          )}
        </group>
      </group>

      <Html position={[0, Math.max(shape.height, 1.2) + 0.45, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className="wow-tag">
          <strong>{model.name}</strong>
          <span>{model.domain}</span>
          <span>
            {model.rings.length === 0
              ? 'No web history found'
              : `First seen ${new Date(model.rings[0].start).getUTCFullYear()}, ${model.rings.length} captures`}
          </span>
        </div>
      </Html>
    </group>
  )
}
