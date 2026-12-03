// Northern lights after the Arctic Express poster: teal-to-blue curtains of fine vertical rays with soft, wispy
// folds, far behind the scene. Fixed in the world (not on the camera), beyond the floor and the fog, depth-tested
// and never writing depth, so the tree, the log and the ground always draw in front of it.
import { useMemo } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { HOME_AZ } from './Specimen'

const vertex = /* glsl */ `
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  float x = uv.x;
  // Folds: the curtain's foot waves up and down along the arc, slowly drifting.
  p.y += (sin(x * 9.0 + uSeed + uTime * 0.05) * 1.1 + sin(x * 23.0 - uSeed * 1.7 - uTime * 0.08) * 0.45) * (0.4 + uv.y);
  // A little depth wobble so neighbouring folds overlap like real curtains.
  float r = 1.0 + 0.04 * sin(x * 13.0 + uSeed * 2.3 + uTime * 0.04);
  p.xz *= r;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`

const fragment = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uStrength;
uniform vec3 uLow;
uniform vec3 uHigh;
varying vec2 vUv;
float hash(float n) { return fract(sin(n) * 43758.5453); }
float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
float fbm(float x) { float v = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { v += a * noise(x); x *= 2.03; a *= 0.5; } return v; }
void main() {
  float x = vUv.x, y = vUv.y;
  float t = uTime;
  vec3 sum = vec3(0.0);
  // Two ribbons that swing up and down across the sky in big S-curves (the poster's swirls).
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float sd = uSeed + fk * 3.7;
    float c = 0.22 + fk * 0.2 + 0.16 * sin(x * 6.0 + sd + t * 0.03) + 0.07 * sin(x * 15.0 - sd * 1.3 - t * 0.05);
    float d = y - c;
    // Sharp bright foot, long soft rays upwards, nothing below the foot.
    float len = 0.18 + 0.22 * noise(x * 24.0 + sd * 5.0);
    float prof = smoothstep(-0.012, 0.01, d) * exp(-max(d, 0.0) / len);
    // Fine vertical rays, slightly slanted, drifting sideways.
    float rx = x * 520.0 + d * 30.0 + sd * 10.0 + t * 0.5;
    float rays = 0.3 + 0.7 * pow(noise(rx), 2.2);
    rays *= 0.55 + 0.45 * noise(x * 110.0 - t * 0.2 + sd);
    // Breaks along the ribbon so it reads as wisps, not one even band.
    float wisps = smoothstep(0.3, 0.7, fbm(x * 4.0 + sd + t * 0.015));
    vec3 col = mix(uLow, uHigh, smoothstep(0.0, 0.35, d));
    col += vec3(0.35, 0.45, 0.4) * smoothstep(0.03, 0.0, abs(d)) * 0.5; // pale, almost white foot
    sum += col * prof * rays * wisps * (k == 0 ? 1.0 : 0.7);
  }
  float ends = smoothstep(0.0, 0.16, x) * smoothstep(1.0, 0.84, x);
  float fadeTop = 1.0 - smoothstep(0.75, 1.0, y);
  gl_FragColor = vec4(sum * ends * fadeTop * uStrength, 1.0);
}`

function Curtain({ radius, base, height, arc, seed, strength, reducedMotion }: {
  radius: number
  base: number
  height: number
  arc: number
  seed: number
  strength: number
  reducedMotion: boolean
}) {
  const geometry = useMemo(() => {
    // Centred behind the tree as seen from the camera's home direction.
    const behind = HOME_AZ + Math.PI
    const g = new THREE.CylinderGeometry(radius, radius, height, 384, 24, true, behind - arc / 2, arc)
    g.translate(0, base + height / 2, 0)
    return g
  }, [radius, base, height, arc])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        name: 'aurora',
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: seed },
          uStrength: { value: strength },
          uLow: { value: new THREE.Color('#2fe3b8') },
          uHigh: { value: new THREE.Color('#2a5fd6') },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    [seed, strength],
  )
  useFrame((state) => {
    if (!reducedMotion) material.uniforms.uTime.value = state.clock.elapsedTime
  })
  return <mesh geometry={geometry} material={material} renderOrder={-10} frustumCulled={false} />
}

/** Two curtains at different depths and heights, far behind everything else. */
export function Aurora({ reducedMotion = false }: { reducedMotion?: boolean }) {
  return (
    <group>
      <Curtain radius={58} base={-16} height={34} arc={2.4} seed={1.3} strength={0.1} reducedMotion={reducedMotion} />
      <Curtain radius={66} base={-14} height={40} arc={2.0} seed={5.9} strength={0.06} reducedMotion={reducedMotion} />
    </group>
  )
}
