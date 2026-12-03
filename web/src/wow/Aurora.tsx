// Northern lights as a sky, not as drawn shapes: a dome that travels with the camera (so it reads as infinitely
// far away) and, per pixel, a short raymarch through a thin layer of flowing noise above the horizon. Each sample
// is averaged into the next, so the light is one soft volume with natural folds and fine vertical streaks, and it
// never stacks on itself. Depth-tested and never writing depth: the tree, the log and the ground always draw over
// it. Technique after nimitz's "Auroras" (Shadertoy, 2017); colours tuned to the Arctic Express poster, kept faint.
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { HOME_AZ } from './Specimen'

const vertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const fragment = /* glsl */ `
uniform float uTime;
uniform float uStrength;
uniform float uHorizon; // elevation (rad) where the sky starts: the camera looks slightly down, so it sits low
uniform float uYaw;     // turns the brightest part of the sky to sit behind the tree
varying vec3 vDir;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float tri(float x) { return clamp(abs(fract(x) - 0.5), 0.01, 0.49); }
vec2 tri2(vec2 p) { return vec2(tri(p.x) + tri(p.y), tri(p.y + tri(p.x))); }
float hash21(vec2 n) { return fract(sin(dot(n, vec2(12.9898, 4.1414))) * 43758.5453); }

// Flowing triangle noise: smooth bands that bend and drift, the shape of auroral curtains seen from below.
float triNoise2d(vec2 p, float spd) {
  float z = 1.8, z2 = 2.5, rz = 0.0;
  p *= rot(p.x * 0.06);
  vec2 bp = p;
  for (int i = 0; i < 5; i++) {
    vec2 dg = tri2(bp * 1.85) * 0.75;
    dg *= rot(uTime * spd);
    p -= dg / z2;
    bp *= 1.3; z2 *= 0.45; z *= 0.42;
    p *= 1.21 + (rz - 1.0) * 0.02;
    rz += tri(p.x + tri(p.y)) * z;
    p *= -mat2(0.95534, 0.29552, -0.29552, 0.95534);
  }
  return clamp(1.0 / pow(rz * 29.0, 1.3), 0.0, 0.55);
}

vec3 aurora(vec3 rd) {
  vec3 ro = vec3(0.0, 0.0, -6.7);
  vec4 col = vec4(0.0);
  vec4 avg = vec4(0.0);
  float dither = 0.006 * hash21(gl_FragCoord.xy);
  for (int i = 0; i < 36; i++) {
    float fi = float(i);
    float of = dither * smoothstep(0.0, 15.0, fi);
    // Height of this slice of the layer: lower slices are the bright feet, higher ones the faint streaks.
    float pt = ((0.8 + pow(fi, 1.4) * 0.002) - ro.y) / (rd.y * 2.0 + 0.4);
    pt -= of;
    vec3 bpos = ro + pt * rd;
    float rzt = triNoise2d(bpos.zx, 0.06);
    // Teal at the foot, blue higher up (poster palette).
    vec3 tint = mix(vec3(0.16, 0.95, 0.72), vec3(0.22, 0.42, 1.0), smoothstep(4.0, 34.0, fi));
    vec4 c2 = vec4(tint * rzt, rzt);
    avg = mix(avg, c2, 0.5);
    col += avg * exp2(-fi * 0.065 - 2.5) * smoothstep(0.0, 5.0, fi);
  }
  return col.rgb * 1.8;
}

void main() {
  vec3 d = normalize(vDir);
  // Re-map elevations so the band just above uHorizon becomes the sky (there is no visible horizon line: the
  // ground is the background colour).
  float el = asin(clamp(d.y, -1.0, 1.0));
  float skyEl = (el - uHorizon) / (1.5707963 - uHorizon) * 1.5707963;
  if (skyEl <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec2 h = normalize(d.xz + 1e-5) * rot(uYaw);
  vec3 rd = vec3(h.x * cos(skyEl), sin(skyEl), h.y * cos(skyEl));
  vec3 a = aurora(rd);
  // Soft rise from the horizon, soft fade overhead: no edges anywhere.
  float fade = smoothstep(0.0, 0.35, rd.y) * (1.0 - smoothstep(0.75, 1.0, rd.y));
  gl_FragColor = vec4(a * fade * uStrength, 1.0);
}`

export function Aurora({ reducedMotion = false, strength = 0.09 }: { reducedMotion?: boolean; strength?: number }) {
  const mesh = useRef<THREE.Mesh>(null)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        name: 'aurora-sky',
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uTime: { value: 0 },
          uStrength: { value: strength },
          uHorizon: { value: -0.24 },
          // Brightest region behind the tree as seen from the home camera.
          uYaw: { value: -(HOME_AZ + Math.PI) },
        },
        side: THREE.BackSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        fog: false,
        toneMapped: false,
      }),
    [strength],
  )
  useFrame((state) => {
    if (!reducedMotion) material.uniforms.uTime.value = state.clock.elapsedTime * 0.6
    mesh.current?.position.copy(state.camera.position)
  })
  return (
    <mesh ref={mesh} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[70, 48, 24]} />
    </mesh>
  )
}
