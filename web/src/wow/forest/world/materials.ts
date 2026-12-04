// WORLD lane: the forest's shaders. Every tree reads its live state (growth, hover, ring LOD, base position) from
// one small float texture, so 200 trees grow, highlight and drop detail with a handful of draw calls.
// Look after the single-tree view: graphite wood drawn as a faceted wireframe, a crown of fine points, light lines
// for captures, and colour only on scars (high = accent, medium = amber, low = a quiet grey line).
import * as THREE from 'three'
import { C } from '../../theme'

export type Shared = {
  uState: { value: THREE.DataTexture }
  uNow: { value: number }
  uFog: { value: THREE.Vector2 }
  uGround: { value: THREE.Color }
  uLine: { value: THREE.Color }
  uPx: { value: number }
  /** Hand-over to the single tree view: 0..1 dissolve of every tree except uLeaveTree. */
  uLeave: { value: number }
  uLeaveTree: { value: number }
}

export function makeShared(state: THREE.DataTexture): Shared {
  return {
    uState: { value: state },
    uNow: { value: 0 },
    uFog: { value: new THREE.Vector2(20, 60) },
    uGround: { value: new THREE.Color(C.ground) },
    uLine: { value: new THREE.Color(C.text) },
    uPx: { value: 450 },
    uLeave: { value: 0 },
    uLeaveTree: { value: -1 },
  }
}

const head = /* glsl */ `
uniform sampler2D uState;
uniform float uNow;
uniform vec2 uFog;
uniform float uLeave;
uniform float uLeaveTree;
attribute float aTree;
varying float vDepth;
varying vec4 vState;
varying float vGone;
// Row 0: growth, hover, ring detail, dim (others step back while one tree is selected); row 1: base x, base z.
vec3 grow(vec3 wp) {
  vState = texelFetch(uState, ivec2(int(aTree + 0.5), 0), 0);
  vec4 b = texelFetch(uState, ivec2(int(aTree + 0.5), 1), 0);
  float g = vState.r;
  // Leaving: the other trees sink and draw in as they dissolve.
  vGone = abs(aTree - uLeaveTree) > 0.5 ? uLeave : 0.0;
  wp.y *= g * (1.0 - 0.3 * vGone);
  wp.xz = b.xy + (wp.xz - b.xy) * mix(0.25, 1.0, g) * (1.0 - 0.3 * vGone);
  return wp;
}
vec4 project(vec3 wp) {
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  vDepth = -mv.z;
  return projectionMatrix * mv;
}`

const fragHead = /* glsl */ `
uniform vec2 uFog;
uniform vec3 uGround;
uniform vec3 uLine;
uniform float uNow;
varying float vDepth;
varying vec4 vState;
varying float vGone;
// Dithered dissolve: fragments drop out in noise order as vGone rises, so crowns break up into points.
float dhash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void dissolve() { if (vGone > 0.0 && dhash(floor(gl_FragCoord.xy)) < vGone * 1.02) discard; }
float fogF() { return smoothstep(uFog.x, uFog.y, vDepth); }
float gridLine(float x) { float w = fwidth(x) * 1.1; return 1.0 - smoothstep(0.0, w, abs(fract(x - 0.5) - 0.5)); }`

const out = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>`

function mat(name: string, shared: Shared, vertexShader: string, fragmentShader: string, extra: Partial<THREE.ShaderMaterialParameters> = {}) {
  const m = new THREE.ShaderMaterial({
    name,
    uniforms: shared as unknown as Record<string, THREE.IUniform>,
    vertexShader,
    fragmentShader: fragmentShader.replace('void main() {', 'void main() {\n  dissolve();'),
    ...extra,
  })
  return m
}

/** Trunks: a dark graphite fill with a faceted wireframe drawn procedurally (edges, rungs and diagonals). */
export function trunkMaterial(shared: Shared) {
  return mat(
    'forest-trunk-wire',
    shared,
    /* glsl */ `${head}
varying vec2 vUv; varying float vWy; varying float vShade;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec3 wp = grow(w.xyz);
  vUv = uv; vWy = wp.y;
  vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);
  vShade = 0.5 + 0.5 * dot(n, normalize(vec3(-0.5, 0.6, 0.7)));
  gl_Position = project(wp);
}`,
    /* glsl */ `${fragHead}
varying vec2 vUv; varying float vWy; varying float vShade;
void main() {
  float u = vUv.x * 7.0; float yy = vWy / 0.32;
  float wire = max(gridLine(u), max(gridLine(yy) * 0.55, gridLine(u + yy) * 0.45));
  vec3 fill = vec3(0.016, 0.017, 0.02) * (0.55 + 0.9 * vShade);
  float hov = vState.g;
  vec3 col = mix(fill, uLine, wire * (0.2 + 0.4 * hov) + 0.02 * hov);
  col = mix(col, uGround, max(fogF(), vState.a * 0.85));
  gl_FragColor = vec4(col, 1.0);
  ${out}
}`,
  )
}

/** One light band per capture; fades out on far trees (LOD). */
export function ringMaterial(shared: Shared) {
  return mat(
    'forest-capture-ring',
    shared,
    /* glsl */ `${head}
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = project(grow(w.xyz));
}`,
    /* glsl */ `${fragHead}
void main() {
  float a = (0.42 + 0.4 * vState.g) * vState.b * (1.0 - fogF()) * (1.0 - vState.a);
  if (a < 0.01) discard;
  gl_FragColor = vec4(uLine * 0.8, a);
  ${out}
}`,
    { transparent: true, depthWrite: false },
  )
}

/** Scar bands and pins. aStart >= 0 marks a live scar: it closes in on the bark and pulses ~2 s, then settles. */
export function scarMaterial(shared: Shared, name: string, bloom: number) {
  return mat(
    name,
    { ...shared, uBloom: { value: bloom } } as unknown as Shared,
    /* glsl */ `${head}
attribute vec3 aColor; attribute float aStart;
varying vec3 vColor; varying float vPulse; varying float vShow;
void main() {
  float age = aStart < 0.0 ? 99.0 : uNow - aStart;
  vShow = smoothstep(0.0, 0.35, age);
  float swell = aStart < 0.0 ? 0.0 : exp(-age * 2.2);
  vPulse = 1.0 + 1.6 * (1.0 - smoothstep(0.0, 2.2, age)) * (0.6 + 0.4 * cos(age * 8.0));
  vColor = aColor;
  vec3 p = position; p.xz *= 1.0 + 1.6 * swell; p.y *= 1.0 + 2.0 * swell;
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  gl_Position = project(grow(w.xyz));
}`,
    /* glsl */ `${fragHead}
uniform float uBloom;
varying vec3 vColor; varying float vPulse; varying float vShow;
void main() {
  if (vShow < 0.01) discard;
  // aColor carries its own strength (high > 1 so bloom catches it, low stays a dim line).
  vec3 col = vColor * mix(1.0, uBloom, step(1.2, max(vColor.r, max(vColor.g, vColor.b)))) * vPulse * (1.0 + 0.35 * vState.g);
  // Capped: very bright values shift hue under the film-grain blend.
  col = min(col, vec3(3.0));
  col = mix(col, uGround, max(fogF() * 0.7, vState.a * 0.6));
  gl_FragColor = vec4(col * vShow, 1.0);
  ${out}
}`,
  )
}

/** Branches: thin light lines. */
export function branchMaterial(shared: Shared) {
  return mat(
    'forest-branch-wire',
    shared,
    /* glsl */ `${head}
void main() { gl_Position = project(grow((modelMatrix * vec4(position, 1.0)).xyz)); }`,
    /* glsl */ `${fragHead}
void main() {
  float a = (0.26 + 0.4 * vState.g) * (1.0 - fogF()) * (1.0 - 0.85 * vState.a);
  gl_FragColor = vec4(uLine, a);
  ${out}
}`,
    { transparent: true, depthWrite: false },
  )
}

/** Survey circles around watched merchants; an open alert adds a faint accent pulse (static tint under reduced motion). */
export function watchMaterial(shared: Shared, motion: boolean) {
  return mat(
    'forest-watch-circle',
    { ...shared, uAccent: { value: new THREE.Color(C.accent) }, uMotion: { value: motion ? 1 : 0 } } as unknown as Shared,
    /* glsl */ `${head}
attribute float aAlert;
varying float vAlert;
void main() { vAlert = aAlert; gl_Position = project(grow((modelMatrix * vec4(position, 1.0)).xyz)); }`,
    /* glsl */ `${fragHead}
uniform vec3 uAccent;
uniform float uMotion;
varying float vAlert;
uniform float uLeave;
void main() {
  float pulse = mix(0.55, 0.5 + 0.5 * sin(uNow * 2.4), uMotion);
  vec3 col = mix(uLine, uAccent * 1.15, vAlert * (0.35 + 0.5 * pulse));
  float a = (0.62 + 0.3 * vState.g + vAlert * 0.25 * pulse) * (1.0 - fogF()) * (1.0 - uLeave);
  gl_FragColor = vec4(col, a);
  ${out}
}`,
    { transparent: true, depthWrite: false },
  )
}

/** Crowns: soft points with per-point shade, no colour. */
export function crownMaterial(shared: Shared) {
  return mat(
    'forest-crown-points',
    shared,
    /* glsl */ `${head}
uniform float uPx;
attribute float shade;
varying float vShade;
void main() {
  vec3 wp = grow((modelMatrix * vec4(position, 1.0)).xyz);
  gl_Position = project(wp);
  vShade = shade * smoothstep(0.3, 1.0, vState.r);
  gl_PointSize = max(0.055 * uPx / max(vDepth, 0.1), 1.6);
}`,
    /* glsl */ `${fragHead}
varying float vShade;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.35, 1.0, d)) * vShade * (0.62 + 0.3 * vState.g) * (1.0 - fogF()) * (1.0 - 0.85 * vState.a);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.85, 0.84, 0.82), a);
  ${out}
}`,
    { transparent: true, depthWrite: false },
  )
}

/** Linear colours with strength baked in (> 1 glows under bloom). */
export const SCAR_RGB = {
  high: new THREE.Color(C.accent).multiplyScalar(1.9),
  medium: new THREE.Color(C.review).multiplyScalar(0.95),
  low: new THREE.Color(C.muted).multiplyScalar(0.55),
} as const
export const PIN_RGB = {
  high: new THREE.Color(C.accent).multiplyScalar(2.6),
  medium: new THREE.Color(C.review).multiplyScalar(1.1),
} as const
