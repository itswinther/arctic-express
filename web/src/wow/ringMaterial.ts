// The cross-section ("tree cookie") face: a lit MeshStandardMaterial whose colour is drawn from the ring data.
// Each ring is one capture of the website; a flagged ring is charred and glows in its severity colour (bloom picks it up).
import * as THREE from 'three'
import { MAX_RINGS, SEVERITY_COLOR, type TreeModel } from './rings'

export type RingUniforms = {
  uBounds: { value: number[] }
  uScar: { value: THREE.Vector4[] }
  uCount: { value: number }
  uReveal: { value: number }
  uHover: { value: number }
  uSelect: { value: number }
  uTime: { value: number }
  uSeed: { value: number }
}

export function makeRingMaterial(): { material: THREE.MeshStandardMaterial; uniforms: RingUniforms } {
  const uniforms: RingUniforms = {
    uBounds: { value: new Array(MAX_RINGS).fill(1) },
    uScar: { value: Array.from({ length: MAX_RINGS }, () => new THREE.Vector4()) },
    uCount: { value: 0 },
    uReveal: { value: 1 },
    uHover: { value: -1 },
    uSelect: { value: -1 },
    uTime: { value: 0 },
    uSeed: { value: 0 },
  }
  const material = new THREE.MeshStandardMaterial({ name: 'tree-cookie-rings', roughness: 0.62, metalness: 0 })
  material.defines = { ...(material.defines ?? {}), USE_UV: '' }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform float uBounds[${MAX_RINGS}];
uniform vec4 uScar[${MAX_RINGS}];
uniform int uCount;
uniform float uReveal;
uniform float uHover;
uniform float uSelect;
uniform float uTime;
uniform float uSeed;
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
vec2 q = vUv - 0.5;
float rr = length(q) * 2.0;          // 0 centre → 1 rim of the disc
float ang = atan(q.y, q.x);
vec3 ringEmit = vec3(0.0);
vec3 col;
const float BARK = 0.93;             // outer 7 % of the disc is bark
if (rr > BARK) {
  float n = vnoise(vec2(ang * 18.0 + uSeed, rr * 60.0));
  col = mix(vec3(0.24, 0.15, 0.09), vec3(0.42, 0.29, 0.18), n);
} else {
  // Wood radius in ring space, with a gentle wobble so rings look grown, not drawn.
  float r = rr / BARK;
  r += (0.007 * sin(ang * 5.0 + uSeed) + 0.004 * sin(ang * 13.0 + uSeed * 1.7) + 0.003 * (vnoise(vec2(ang * 9.0, r * 7.0)) - 0.5)) * smoothstep(0.0, 0.25, r);
  r *= uReveal;                      // the disc grows with uReveal; it shows ring space 0..uReveal
  int idx = -1; float inner = 0.0; float outer = 0.0;
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    if (i >= uCount) break;
    if (r <= uBounds[i]) { idx = i; outer = uBounds[i]; break; }
    inner = uBounds[i];
  }
  if (idx < 0) {
    col = vec3(0.90, 0.80, 0.62);    // fresh sapwood beyond the newest capture
  } else {
    float f = clamp((r - inner) / max(outer - inner, 0.0001), 0.0, 1.0);
    vec3 early = vec3(0.86, 0.68, 0.46);
    vec3 late = vec3(0.55, 0.36, 0.21);
    col = mix(early, late, smoothstep(0.55, 0.97, f));
    col *= 0.93 + 0.07 * sin(r * 520.0 + ang * 2.0) + 0.08 * (vnoise(vec2(ang * 40.0, r * 300.0)) - 0.5);
    col *= mix(0.7, 1.0, smoothstep(0.0, 0.05, r));   // darker pith
    float fi = float(idx);
    vec4 s = uScar[idx];
    if (s.w > 0.0) {
      float n = vnoise(vec2(ang * 7.0 + uTime * 0.25, r * 40.0));
      float band = smoothstep(0.0, 0.25, f) * smoothstep(1.0, 0.7, f);
      col = mix(col, vec3(0.07, 0.045, 0.035), 0.72);   // charred
      ringEmit = s.rgb * s.w * band * (0.55 + 0.6 * n) * (0.85 + 0.15 * sin(uTime * 2.2));
    }
    if (abs(fi - uHover) < 0.5) col *= 1.25;
    if (abs(fi - uSelect) < 0.5) {
      float edge = max(smoothstep(0.1, 0.0, f), smoothstep(0.9, 1.0, f));
      ringEmit += vec3(1.0, 0.95, 0.85) * edge * 1.6;
    }
  }
}
diffuseColor.rgb = pow(col, vec3(2.2));   // colours above are sRGB`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = ringEmit;')
  }
  return { material, uniforms }
}

/** Copy a tree model into the uniforms. `reveal` 0..1 grows the rings outwards (newest last). */
export function writeRings(u: RingUniforms, model: TreeModel) {
  const n = Math.min(model.rings.length, MAX_RINGS)
  u.uCount.value = n
  u.uSeed.value = (model.seed % 1000) / 100
  for (let i = 0; i < MAX_RINGS; i++) {
    const ring = model.rings[i]
    u.uBounds.value[i] = ring ? ring.outer : 1
    const v = u.uScar.value[i]
    if (ring?.severity) {
      const c = new THREE.Color(SEVERITY_COLOR[ring.severity])
      v.set(c.r, c.g, c.b, ring.severity === 'high' ? 3.2 : ring.severity === 'medium' ? 1.9 : 1.2)
    } else v.set(0, 0, 0, 0)
  }
}
