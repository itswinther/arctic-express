// The scientific-instrument surroundings from the wow reference (nature-beyond.tech):
// a low-poly wireframe ground patch, a degree ellipse around the trunk, and drifting dust.
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import monoFont from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff?url'
import { rng } from './treeGeometry'
import { C } from './theme'

export { monoFont }

/** A faceted ground patch: jittered grid, triangulated, drawn as fading white lines over a solid dark skin. */
export function WireGround({ radius = 4.2, seed = 1 }: { radius?: number; seed?: number }) {
  const { lines, skin } = useMemo(() => {
    const rand = rng(seed)
    const N = 16
    const size = radius * 2
    const g = new THREE.PlaneGeometry(size, size, N, N)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const z = p.getZ(i)
      const edge = Math.hypot(x, z) / radius
      // Jitter the grid so the facets look surveyed, not ruled; lift a gentle relief that sinks at the rim.
      const jx = (rand() - 0.5) * (size / N) * 0.7
      const jz = (rand() - 0.5) * (size / N) * 0.7
      const h = (rand() - 0.5) * 0.16 * Math.max(0, 1 - edge) + 0.04 * Math.max(0, 1 - edge * 1.4)
      p.setXYZ(i, x + jx, edge > 1 ? -0.4 : h, z + jz)
    }
    g.computeVertexNormals()
    const wire = new THREE.WireframeGeometry(g)
    // Fade lines out towards the rim with a per-vertex alpha.
    const wp = wire.attributes.position as THREE.BufferAttribute
    const alpha = new Float32Array(wp.count)
    for (let i = 0; i < wp.count; i++) alpha[i] = Math.max(0, 1 - Math.hypot(wp.getX(i), wp.getZ(i)) / radius) ** 1.3
    wire.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1))
    return { lines: wire, skin: g }
  }, [radius, seed])

  const lineMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        name: 'wire-ground',
        transparent: true,
        depthWrite: false,
        uniforms: { uColor: { value: new THREE.Color(C.text) }, uOpacity: { value: 0.32 } },
        vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying float vA; void main(){ gl_FragColor = vec4(uColor, vA * uOpacity); }',
      }),
    [],
  )
  return (
    <group>
      <mesh geometry={skin} receiveShadow>
        <meshStandardMaterial name="ground-skin" color={C.ground} roughness={1} transparent opacity={0.92} />
      </mesh>
      <lineSegments geometry={lines} material={lineMat} position={[0, 0.003, 0]} />
    </group>
  )
}

/** A thin ellipse with degree ticks every 10° and mono labels every 30°, like a survey instrument's dial. */
export function DegreeDial({ radius, y = 0.02, opacity = 0.5 }: { radius: number; y?: number; opacity?: number }) {
  const geo = useMemo(() => {
    const pts: number[] = []
    const seg = 180
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2
      const a1 = ((i + 1) / seg) * Math.PI * 2
      pts.push(Math.cos(a0) * radius, 0, Math.sin(a0) * radius, Math.cos(a1) * radius, 0, Math.sin(a1) * radius)
    }
    for (let d = 0; d < 360; d += 10) {
      const a = (d / 180) * Math.PI
      const len = (d % 30 === 0 ? 0.12 : 0.05) * Math.min(1, radius / 1.1)
      pts.push(Math.cos(a) * radius, 0, Math.sin(a) * radius, Math.cos(a) * (radius + len), 0, Math.sin(a) * (radius + len))
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [radius])
  return (
    <group position={[0, y, 0]}>
      <lineSegments geometry={geo}>
        <lineBasicMaterial name="degree-dial" color={C.text} transparent opacity={opacity} depthWrite={false} />
      </lineSegments>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180
        const r = radius + 0.26 * Math.min(1, radius / 1.1)
        return (
          <Text
            key={i}
            font={monoFont}
            fontSize={Math.min(0.085, radius * 0.077)}
            position={[Math.cos(a) * r, 0.002, Math.sin(a) * r]}
            rotation={[-Math.PI / 2, 0, 0]}
            anchorX="center"
            anchorY="middle"
          >
            {String((360 - i * 30) % 360)}
            <meshBasicMaterial name="dial-label" color={C.muted} transparent opacity={opacity * 1.4} depthWrite={false} />
          </Text>
        )
      })}
    </group>
  )
}

/** Slow dust in the light: a few hundred motes drifting up and sideways, wrapping around a box. */
export function Dust({ count = 380, size = [10, 6, 8] as [number, number, number] }) {
  const ref = useRef<THREE.Points>(null)
  const { geo, speeds } = useMemo(() => {
    const rand = rng(99)
    const pos = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * size[0]
      pos[i * 3 + 1] = rand() * size[1]
      pos[i * 3 + 2] = (rand() - 0.5) * size[2]
      speeds[i] = 0.03 + rand() * 0.07
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return { geo, speeds }
  }, [count, size])
  useFrame((state, dt) => {
    const p = geo.attributes.position as THREE.BufferAttribute
    const t = state.clock.elapsedTime
    for (let i = 0; i < count; i++) {
      let y = p.getY(i) + speeds[i] * dt
      if (y > size[1]) y = 0
      p.setY(i, y)
      p.setX(i, p.getX(i) + Math.sin(t * 0.3 + i) * 0.0015)
    }
    p.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial name="dust" color={C.text} size={0.018} sizeAttenuation transparent opacity={0.45} depthWrite={false} />
    </points>
  )
}
