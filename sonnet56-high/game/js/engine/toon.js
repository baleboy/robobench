// Cel-shading materials. Every opaque material writes two targets:
//   0: colour (rgb) + glow mask (a)
//   1: view normal (rgb) + object id (a)
// The ink lines are drawn afterwards from depth, normals and ids.
import * as THREE from 'three';

export const world = {
  uLightDir: { value: new THREE.Vector3(.55, .7, .6).normalize() },
  uAmbTint: { value: new THREE.Color(1, 1, 1) },
  uFogColor: { value: new THREE.Color('#c9a2a0') },
  uFog: { value: new THREE.Vector2(120, 700) },
  uRim: { value: new THREE.Color(0, 0, 0) },
  uTime: { value: 0 },
};
export function setLight(x, y, z, amb = '#ffffff', rim = '#000000') {
  world.uLightDir.value.set(x, y, z).normalize();
  world.uAmbTint.value.set(amb);
  world.uRim.value.set(rim);
}
export function setFog(color, near, far) {
  world.uFogColor.value.set(color);
  world.uFog.value.set(near, far);
}

const vert = /* glsl */`
in float aId;
#ifdef VCOL
in vec3 color;
out vec3 vColor;
#endif
out vec3 vN;
out vec3 vV;
out vec3 vWN;
out vec3 vWP;
out vec2 vUv;
flat out float vId;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * wp;
  vN = normalize(normalMatrix * normal);
  vWN = normalize((vec4(vN, 0.0) * viewMatrix).xyz);
  vV = -mv.xyz;
  vWP = wp.xyz;
  vUv = uv;
  vId = aId;
  #ifdef VCOL
  vColor = color;
  #endif
  gl_Position = projectionMatrix * mv;
}`;

const frag = /* glsl */`
precision highp float;
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oNormal;
uniform vec3 uColor, uShade, uHi, uLightDir, uAmbTint, uFogColor, uRim;
uniform vec2 uFog;
uniform float uGlow, uSpec, uUnlit, uTime, uThresh, uFogAmt, uHaze;
uniform vec4 uFlash;
#ifdef USE_MAPT
uniform sampler2D uMap;
uniform vec2 uUvScale;
uniform vec2 uUvOff;
#endif
#ifdef VCOL
in vec3 vColor;
#endif
in vec3 vN; in vec3 vV; in vec3 vWN; in vec3 vWP; in vec2 vUv;
flat in float vId;
void main() {
  vec3 base = uColor, shade = uShade, hi = uHi;
  float glow = uGlow;
  #ifdef VCOL
    base *= vColor; shade *= vColor; hi *= vColor;
  #endif
  #ifdef USE_MAPT
    vec4 tx = texture(uMap, vUv * uUvScale + uUvOff);
    if (tx.a < 0.3) discard;
    base *= tx.rgb; shade *= tx.rgb; hi *= tx.rgb;
  #endif
  vec3 n = normalize(vWN);
  if (!gl_FrontFacing) n = -n;
  vec3 col = base;
  if (uUnlit < 0.5) {
    float ndl = dot(n, uLightDir);
    float aa = fwidth(ndl) * 0.75 + 0.002;
    float lit = smoothstep(uThresh - aa, uThresh + aa, ndl);
    col = mix(shade, base, lit);
    // second, deeper shadow tone on surfaces facing away
    float deep = 1.0 - smoothstep(-0.55 - aa, -0.55 + aa, ndl);
    col = mix(col, shade * vec3(0.72, 0.68, 0.82), deep);
    // hard airbrush-style glint
    vec3 v = normalize(cameraPosition - vWP);
    vec3 h = normalize(uLightDir + v);
    float s = dot(n, h);
    float sa = fwidth(s) * 0.75 + 0.001;
    float sp = smoothstep(0.962 - sa, 0.962 + sa, s) * uSpec;
    col = mix(col, hi, sp);
    float rim = 1.0 - max(dot(n, v), 0.0);
    float ra = fwidth(rim) * 0.75 + 0.002;
    float rm = smoothstep(0.62 - ra, 0.62 + ra, rim) * step(-0.25, n.y);
    col += uRim * rm * step(n.y, 0.9);
  }
  col *= uAmbTint;
  col = mix(col, uFlash.rgb, uFlash.a);
  float dist = length(vV);
  float f = max(smoothstep(uFog.x, uFog.y, dist) * uFogAmt, uHaze);
  col = mix(col, uFogColor, f);
  oColor = vec4(col, glow);
  oNormal = vec4(normalize(vN) * 0.5 + 0.5, vId / 255.0);
}`;

const cache = new Map();
const zeroFlash = { value: new THREE.Vector4(1, 1, 1, 0) };

export function shadeOf(c) {
  const col = new THREE.Color(c);
  return new THREE.Color(col.r * .50, col.g * .42, col.b * .62);
}
function hiOf(c) {
  const col = new THREE.Color(c);
  return col.lerp(new THREE.Color(1, 1, 1), .62);
}

/** opts: shade, hi, spec, glow, unlit, map, uvScale, vcol, flash (shared uniform), side, thresh, fog */
export function toon(color, opts = {}) {
  const key = opts.map || opts.flash || opts.unique ? null : JSON.stringify([color, opts]);
  if (key && cache.has(key)) return cache.get(key);
  // Colours are used as authored (no colour management): cel paint, not PBR.
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: vert,
    fragmentShader: frag,
    defines: { ...(opts.map ? { USE_MAPT: 1 } : {}), ...(opts.vcol ? { VCOL: 1 } : {}) },
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uShade: { value: opts.shade ? new THREE.Color(opts.shade) : shadeOf(color) },
      uHi: { value: opts.hi ? new THREE.Color(opts.hi) : hiOf(color) },
      uGlow: { value: opts.glow ?? 0 },
      uSpec: { value: opts.spec ?? .0 },
      uUnlit: { value: opts.unlit ? 1 : 0 },
      uThresh: { value: opts.thresh ?? .08 },
      uFogAmt: { value: opts.fog ?? .92 },
      uHaze: { value: opts.haze ?? 0 },
      uFlash: opts.flash || zeroFlash,
      uMap: { value: opts.map || null },
      uUvScale: { value: new THREE.Vector2(...(opts.uvScale || [1, 1])) },
      uUvOff: { value: new THREE.Vector2() },
      uLightDir: world.uLightDir, uAmbTint: world.uAmbTint, uFogColor: world.uFogColor,
      uFog: world.uFog, uRim: world.uRim, uTime: world.uTime,
    },
    side: opts.side ?? THREE.FrontSide,
  });
  if (key) cache.set(key, m);
  return m;
}
export const glowMat = (color, glow = 1) => toon(color, { unlit: true, glow, fog: .2 });
