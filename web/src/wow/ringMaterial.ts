// The cross-section face drawn as an instrument scan: graphite wood, one fine light line per capture
// (anti-aliased with fwidth, so no moiré), and scars in the single warm accent. Bloom picks the scars up.
import * as THREE from 'three'
import { C } from './theme'
import { MAX_RINGS, type TreeModel } from './rings'

const MAX_SCARS = 32

export type RingUniforms = {
  uBounds: { value: number[] }
  uAt: { value: number[] } // radius of each capture's date (its line)
  uScarR: { value: number[] } // radius of each finding's own date
  uScarS: { value: number[] } // its severity: 1 low, 2 medium, 3 high
  uScarRing: { value: number[] } // the capture ring it belongs to
  uScarCount: { value: number }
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
    uAt: { value: new Array(MAX_RINGS).fill(1) },
    uScarR: { value: new Array(MAX_SCARS).fill(2) },
    uScarS: { value: new Array(MAX_SCARS).fill(0) },
    uScarRing: { value: new Array(MAX_SCARS).fill(-1) },
    uScarCount: { value: 0 },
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
uniform float uAt[${MAX_RINGS}];
uniform float uScarR[${MAX_SCARS}];
uniform float uScarS[${MAX_SCARS}];
uniform float uScarRing[${MAX_SCARS}];
uniform int uScarCount;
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
    if (abs(fi - uHover) < 0.5) col += vec3(0.012);
    if (abs(fi - uSelect) < 0.5) col += vec3(0.03);
    float w = fwidth(r) * 1.3;
    // Each capture is drawn at its own date (uAt), so lines and scars sit exactly on the ruler's years.
    // A point in this ring's span can be near its own capture (inner side) or the next one (outer side).
    for (int k = 0; k < 2; k++) {
      int j = idx + k;
      if (j >= uCount) break;
      float fj = float(j);
      float at = uAt[j];
      // 0..1: fractional, so a capture (and its scar) fades in as the readout reaches it instead of popping.
      float grown = uUntil < 0.0 ? 1.0 : clamp(uUntil - fj, 0.0, 1.0);
      float d = abs(r - at);
      float line = 1.0 - smoothstep(0.0, w, d);
      col = mix(col, uLine * 0.55, line * mix(0.12, 0.85, grown));
    }
  }
  // Scars: each finding glows at its own date, in the ring of the capture where it was seen.
  float n = vnoise(dir * 3.5 + vec2(uTime * 0.15, r * 10.0));
  for (int k = 0; k < ${MAX_SCARS}; k++) {
    if (k >= uScarCount) break;
    float fj = uScarRing[k];
    float grown = uUntil < 0.0 ? 1.0 : clamp(uUntil - fj, 0.0, 1.0);
    if (grown <= 0.001) continue;
    float d = abs(r - uScarR[k]);
    float band = 1.0 - smoothstep(0.0, 0.02, d);
    if (band <= 0.0) continue;
    float s = uScarS[k];
    float pick = uSelect < 0.0 ? 1.0 : (abs(fj - uSelect) < 0.5 ? 1.7 : 0.45);
    // High: the warm accent; medium: amber; low: a quiet light line, no glow (it never reads as a red flag).
    vec3 tint = s > 2.5 ? uAccent * 1.7 : s > 1.5 ? uReview * 1.05 : uLine * 0.16;
    ringEmit = max(ringEmit, tint * grown * pick * band * (0.72 + 0.28 * n) * (0.92 + 0.08 * sin(uTime * 1.6)));
  }
}
// The bark line: a thin light edge so the slice reads as a flat disc, not a dark ball (mik: saplings).
col = mix(col, uLine * 0.35, 1.0 - smoothstep(0.0, fwidth(rr) * 1.5, abs(rr - BARK)));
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
  const scars = model.scars.slice(0, MAX_SCARS)
  u.uScarCount.value = scars.length
  for (let k = 0; k < MAX_SCARS; k++) {
    u.uScarR.value[k] = scars[k]?.radius ?? 2
    u.uScarS.value[k] = scars[k] ? SCAR[scars[k].severity] : 0
    u.uScarRing.value[k] = scars[k]?.ring ?? -1
  }
  for (let i = 0; i < MAX_RINGS; i++) {
    const ring = model.rings[i]
    u.uBounds.value[i] = ring ? ring.outer : 1
    u.uAt.value[i] = ring ? ring.at : 1
    u.uScar.value[i] = ring?.severity ? SCAR[ring.severity] : 0
  }
}
