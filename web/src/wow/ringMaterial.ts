// The cross-section face drawn as an instrument scan: graphite wood, one fine light line per capture
// (anti-aliased with fwidth, so no moiré), and scars in the single warm accent. Bloom picks the scars up.
import * as THREE from 'three'
import { C } from './theme'
import { MAX_RINGS, type TreeModel } from './rings'

export type RingUniforms = {
  uBounds: { value: number[] }
  uScar: { value: number[] } // worst severity per ring: 0 none, 1 low, 2 medium, 3 high
  uCount: { value: number }
  uHover: { value: number }
  uSelect: { value: number }
  uUntil: { value: number } // how many rings are "grown" on the scrubbed date, fractional so rings fade in (-1 = all grown)
  uTime: { value: number }
  uSeed: { value: number }
  uAccent: { value: THREE.Color }
  uReview: { value: THREE.Color }
  uLine: { value: THREE.Color }
}

export function makeRingMaterial(): { material: THREE.MeshStandardMaterial; uniforms: RingUniforms } {
  const uniforms: RingUniforms = {
    uBounds: { value: new Array(MAX_RINGS).fill(1) },
    uScar: { value: new Array(MAX_RINGS).fill(0) },
    uCount: { value: 0 },
    uHover: { value: -1 },
    uSelect: { value: -1 },
    uUntil: { value: -1 },
    uTime: { value: 0 },
    uSeed: { value: 0 },
    uAccent: { value: new THREE.Color(C.accent) },
    uReview: { value: new THREE.Color(C.review) },
    uLine: { value: new THREE.Color(C.text) },
  }
  const material = new THREE.MeshStandardMaterial({ name: 'cross-section-scan', roughness: 0.55, metalness: 0.05 })
  material.defines = { ...(material.defines ?? {}), USE_UV: '' }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform float uBounds[${MAX_RINGS}];
uniform float uScar[${MAX_RINGS}];
uniform int uCount;
uniform float uHover;
uniform float uSelect;
uniform float uUntil;
uniform float uTime;
uniform float uSeed;
uniform vec3 uAccent;
uniform vec3 uReview;
uniform vec3 uLine;
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
vec2 q = vUv - 0.5;
float rr = length(q) * 2.0;
vec2 dir = q / max(length(q), 1e-5);
float ang = atan(q.y, q.x);
vec3 ringEmit = vec3(0.0);
vec3 col;
const float BARK = 0.94;
if (rr > BARK) {
  float n = vnoise(dir * 12.0 + vec2(uSeed, rr * 20.0));
  col = mix(vec3(0.010, 0.010, 0.012), vec3(0.040, 0.040, 0.044), n);
} else {
  float r = rr / BARK;
  r += (0.006 * sin(ang * 5.0 + uSeed) + 0.004 * sin(ang * 11.0 + uSeed * 1.7) + 0.004 * (vnoise(dir * 5.0 + r * 6.0) - 0.5)) * smoothstep(0.0, 0.3, r);
  int idx = -1; float inner = 0.0; float outer = 1.0;
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    if (i >= uCount) break;
    if (r <= uBounds[i]) { idx = i; outer = uBounds[i]; break; }
    inner = uBounds[i];
  }
  // Graphite wood with a faint grain (linear colour).
  float grain = vnoise(dir * 14.0 + vec2(r * 26.0, 0.0));
  col = mix(vec3(0.0075, 0.008, 0.009), vec3(0.022, 0.023, 0.026), grain * 0.7 + 0.3 * smoothstep(0.0, 0.08, r));
  if (idx >= 0) {
    float fi = float(idx);
    // 0..1: fractional, so a ring (and its scar) fades in as the readout reaches it instead of popping.
    float grown = uUntil < 0.0 ? 1.0 : clamp(uUntil - fi, 0.0, 1.0);
    // One crisp light line at the outer edge of each ring (one capture).
    float w = fwidth(r) * 1.3;
    float line = 1.0 - smoothstep(0.0, w, abs(r - outer));
    col = mix(col, uLine * 0.55, line * mix(0.12, 0.85, grown));
    float f = clamp((r - inner) / max(outer - inner, 1e-4), 0.0, 1.0);
    if (abs(fi - uHover) < 0.5) col += vec3(0.012);
    if (abs(fi - uSelect) < 0.5) col += vec3(0.03);
    float s = uScar[idx];
    if (s > 0.0 && grown > 0.001) {
      float n = vnoise(dir * 3.5 + vec2(uTime * 0.15, r * 10.0));
      // A fixed-width glow in the middle of the ring, so wide rings (few captures) do not turn into broad bands.
      float d = abs(r - 0.5 * (inner + outer));
      float band = (1.0 - smoothstep(0.0, min(0.022, 0.32 * (outer - inner)), d));
      float pick = uSelect < 0.0 ? 1.0 : (abs(fi - uSelect) < 0.5 ? 1.7 : 0.45);
      // High: the warm accent; medium: amber; low: a quiet light line, no glow (it never reads as a red flag).
      vec3 tint = s > 2.5 ? uAccent * 1.7 : s > 1.5 ? uReview * 1.05 : uLine * 0.16;
      ringEmit = tint * grown * pick * band * (0.72 + 0.28 * n) * (0.92 + 0.08 * sin(uTime * 1.6));
    }
  }
}
diffuseColor.rgb = col;`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = ringEmit;')
  }
  return { material, uniforms }
}

const SCAR = { high: 3, medium: 2, low: 1 } as const

export function writeRings(u: RingUniforms, model: TreeModel) {
  const n = Math.min(model.rings.length, MAX_RINGS)
  u.uCount.value = n
  u.uSeed.value = (model.seed % 1000) / 100
  for (let i = 0; i < MAX_RINGS; i++) {
    const ring = model.rings[i]
    u.uBounds.value[i] = ring ? ring.outer : 1
    u.uScar.value[i] = ring?.severity ? SCAR[ring.severity] : 0
  }
}
