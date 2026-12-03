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
      const len = d % 30 === 0 ? 0.12 : 0.05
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
        const r = radius + 0.26
        return (
          <Text
            key={i}
            font={monoFont}
            fontSize={0.085}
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

/**
 * A very faint aurora low in the night sky: background candy only, never competing with the tree or the scars.
 * Drawn on a sky dome centred on the camera and fixed in world directions (reads as infinitely far away), additive, below the bloom threshold,
 * desaturated teal fading to violet at the top of the curtain. Motion is a slow drift; still with reduced motion.
 */
export function Aurora({ strength = 0.2, reducedMotion = false }: { strength?: number; reducedMotion?: boolean }) {
  const mesh = useRef<THREE.Mesh>(null)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        name: 'aurora',
        side: THREE.BackSide,
        // Behind everything: drawn first in the opaque pass (renderOrder) and depth-tested, so the tree, the disc and
        // the ground always cover it; it never writes depth. Additive blending still applies when not transparent.
        transparent: false,
        depthWrite: false,
        depthTest: true,
        fog: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uStrength: { value: strength } },
        vertexShader: /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
        fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uStrength;
varying vec3 vDir;
float h(float n){ return fract(sin(n) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(h(i), h(i+1.0), f); }
void main() {
  vec3 d = normalize(vDir);
  // Fixed in world directions, so it behaves as infinitely far away (the dome also follows the camera: no
  // parallax). The camera always looks 13-22 degrees down, so the band sits just below the true horizon, where
  // every view (overview, cut, compare) still sees it above the scene.
  float el = d.y + 0.17;
  float az = atan(d.z, d.x);
  float t = uTime;
  // the curtain's lower edge waves slowly along the horizon
  float base = 0.0 + 0.03 * sin(az * 2.0 + t * 0.035) + 0.025 * (n1(az * 4.0 - t * 0.05) - 0.5);
  float above = el - base;
  // bright lower edge, long soft fade upwards, nothing below the edge
  float curtain = smoothstep(-0.015, 0.02, above) * exp(-max(above, 0.0) / 0.075);
  // fine vertical rays that shimmer and drift
  float rays = 0.55 + 0.45 * n1(az * 38.0 + 3.0 * sin(az * 3.0 + t * 0.06) + t * 0.12);
  // only some stretches of the sky, so it never reads as a ring around the scene
  // a few short, separate glows: only the peaks of a slow noise along the horizon
  float patches = smoothstep(0.72, 0.95, n1(az * 3.2 + t * 0.01 + 2.0));
  float k = curtain * rays * patches * uStrength;
  vec3 teal = vec3(0.30, 0.95, 0.72);
  vec3 violet = vec3(0.55, 0.40, 0.95);
  vec3 col = mix(teal, violet, smoothstep(0.02, 0.16, above));
  gl_FragColor = vec4(col * k, 1.0);
}`,
      }),
    [strength],
  )
  useFrame((state) => {
    if (mesh.current) mesh.current.position.copy(state.camera.position)
    if (!reducedMotion) material.uniforms.uTime.value = state.clock.elapsedTime
  })
  return (
    <mesh ref={mesh} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[40, 64, 32]} />
    </mesh>
  )
}
