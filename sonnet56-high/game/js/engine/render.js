// Frame pipeline:
//   G-buffer (cel colour + normals/ids + depth)
//   -> ink lines + painted backdrop
//   -> effects (beams, smoke, sparks) depth-tested against the G-buffer
//   -> bloom ("transmitted light") -> 2D cel layer -> film grade
import * as THREE from 'three';

export const W = 1440, H = 1080;

const quadVert = /* glsl */`
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const noiseGLSL = /* glsl */`
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;

const compositeFrag = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D tColor, tNormal, tDepth, tSky;
uniform vec2 uTexel;
uniform float uNear, uFar, uTime, uLine, uBgMode, uBgSpeed, uBgAngle, uSkyRot, uInk, uSkyDrop;
uniform vec3 uBgA, uBgB, uBgC, uLineColor, uFogColor;
uniform vec2 uFocus, uFog;
uniform mat4 uProjInv, uCamWorld;
${noiseGLSL}

float lin(float d) { return (uNear * uFar) / (uFar - d * (uFar - uNear)); }
float depthAt(vec2 uv) { return texture(tDepth, uv).x; }

vec3 skyColor(vec2 uv) {
  vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize((uCamWorld * vec4(v.xyz / v.w, 0.0)).xyz);
  float u = atan(dir.x, -dir.z) / 6.2831853 + 0.5 + uSkyRot;
  float el = asin(clamp(dir.y, -1.0, 1.0)) / 3.14159265;
  // horizon sits at 30% up the painted plate
  float t = 0.30 + el * 1.45 + uSkyDrop;
  return texture(tSky, vec2(u, clamp(t, 0.002, 0.998))).rgb;
}

vec3 backdrop(vec2 uv) {
  int mode = int(uBgMode + 0.5);
  vec2 p = (uv - uFocus) * vec2(1.333, 1.0);
  float t12 = floor(uTime * 24.0) / 24.0;
  if (mode == 0) return skyColor(uv);
  if (mode == 1) { // streaking speed lines
    float ca = cos(uBgAngle), sa = sin(uBgAngle);
    vec2 q = mat2(ca, -sa, sa, ca) * p;
    vec3 col = mix(uBgB, uBgA, smoothstep(-0.55, 0.55, q.y + noise(vec2(q.y * 9.0, 0.3)) * 0.25));
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float rows = 38.0 + fi * 34.0;
      float row = floor(q.y * rows);
      float r = hash(vec2(row, fi + 3.0));
      float x = q.x * (0.55 + r * 0.6) + t12 * uBgSpeed * (0.8 + r * 1.6) + r * 7.0;
      float s = noise(vec2(x * 2.2, row * 1.37 + fi * 11.0));
      float thick = 1.0 - abs(fract(q.y * rows) - 0.5) * 2.0;
      float m = smoothstep(0.62, 0.72, s) * step(0.25, thick * (0.4 + r));
      vec3 lc = r > 0.72 ? vec3(1.0, 0.98, 0.9) : (r > 0.4 ? uBgC : uBgA * 1.35);
      col = mix(col, lc, m * (0.55 + 0.45 * r));
    }
    return col;
  }
  if (mode == 2) { // sunburst
    float r = length(p), a = atan(p.y, p.x);
    float rays = step(0.0, sin(a * 18.0 + t12 * uBgSpeed));
    vec3 col = mix(uBgA, uBgB, rays);
    float thin = smoothstep(0.93, 0.99, sin(a * 54.0 - t12 * uBgSpeed * 2.0));
    col = mix(col, uBgC, thin * smoothstep(0.1, 0.5, r));
    col = mix(uBgC, col, smoothstep(0.05, 0.42, r));
    col = mix(col, vec3(1.0, 0.98, 0.9), smoothstep(0.24, 0.0, r));
    return col * mix(1.0, 0.55, smoothstep(0.45, 1.0, r));
  }
  if (mode == 3) { // concentration burst
    float r = length(p), a = atan(p.y, p.x) / 6.2831853;
    float n = noise(vec2(a * 140.0, floor(uTime * 14.0) * 3.1));
    float m = noise(vec2(a * 46.0 + 9.0, floor(uTime * 14.0) * 7.7));
    vec3 col = mix(uBgA, uBgB, smoothstep(0.0, 0.8, r));
    col = mix(col, uBgC, smoothstep(0.55, 0.75, n) * smoothstep(0.12, 0.5, r - m * 0.2));
    col = mix(col, vec3(1.0), smoothstep(0.7, 0.8, m) * smoothstep(0.1, 0.35, r));
    return mix(vec3(1.0, 0.97, 0.88), col, smoothstep(0.02, 0.36, r));
  }
  if (mode == 4) { // deep space
    vec2 w = uv * vec2(1.333, 1.0);
    float f = 0.0, amp = 0.5; vec2 q = w * 2.4 + 3.0;
    for (int i = 0; i < 5; i++) { f += noise(q) * amp; q = mat2(1.6, 1.2, -1.2, 1.6) * q; amp *= 0.5; }
    float band = smoothstep(0.55, 0.0, abs(w.y - 0.25 - w.x * 0.45 + (f - 0.5) * 0.5));
    vec3 col = mix(uBgB, uBgA, clamp(uv.y * 0.6 + f * 0.5, 0.0, 1.0));
    col = mix(col, uBgC, band * smoothstep(0.35, 0.75, f) * 0.8);
    col += vec3(0.35, 0.3, 0.55) * band * smoothstep(0.55, 0.8, f) * 0.5;
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? 90.0 : 45.0;
      vec2 g = (uv * vec2(1.333, 1.0) + vec2(uTime * 0.004 * float(i + 1) * uBgSpeed, 0.0)) * s;
      vec2 id = floor(g); vec2 f = fract(g) - 0.5;
      float h = hash(id);
      if (h > 0.94) col += vec3(1.0, 0.95, 0.85) * smoothstep(0.09 + 0.08 * float(i), 0.0, length(f - (vec2(hash(id + 1.0), hash(id + 2.0)) - 0.5) * 0.6));
    }
    return col;
  }
  // mode 5: painted gradient wash
  vec3 col = mix(uBgB, uBgA, smoothstep(0.0, 1.0, uv.y));
  col = mix(col, uBgC, smoothstep(0.55, 0.9, noise(uv * vec2(3.0, 5.0) + noise(uv * 11.0) * 0.5)) * 0.45);
  return col;
}

void main() {
  float d = depthAt(vUv);
  vec4 c = texture(tColor, vUv);
  bool bg = d >= 0.99999;
  vec3 col = bg ? backdrop(vUv) : c.rgb;
  float glow = bg ? 0.0 : c.a;
  float z = bg ? uFar : lin(d);

  // ---- ink lines
  vec4 n0 = texture(tNormal, vUv);
  vec3 nn0 = n0.xyz * 2.0 - 1.0;
  float edge = 0.0, outer = 0.0, nearZ = z;
  vec2 off[4] = vec2[4](vec2(1, 0), vec2(0, 1), vec2(0.707, 0.707), vec2(0.707, -0.707));
  for (int i = 0; i < 4; i++) {
    vec2 o1 = off[i] * uTexel * uLine;
    float da = depthAt(vUv + o1), db = depthAt(vUv - o1);
    float za = da >= 0.99999 ? uFar : lin(da), zb = db >= 0.99999 ? uFar : lin(db);
    nearZ = min(nearZ, min(za, zb));
    vec4 na = texture(tNormal, vUv + o1), nb = texture(tNormal, vUv - o1);
    if (!bg) {
      float lap = (za + zb - 2.0 * z) / z;
      edge = max(edge, smoothstep(0.018, 0.035, lap));
      float idd = max(abs(na.a - n0.a) * step(za, z * 1.02), abs(nb.a - n0.a) * step(zb, z * 1.02));
      edge = max(edge, step(0.5 / 255.0, idd) * 0.95);
      if (da < 0.99999 && abs(na.a - n0.a) < 0.001) edge = max(edge, 1.0 - smoothstep(0.60, 0.72, dot(na.xyz * 2.0 - 1.0, nn0)));
      if (db < 0.99999 && abs(nb.a - n0.a) < 0.001) edge = max(edge, 1.0 - smoothstep(0.60, 0.72, dot(nb.xyz * 2.0 - 1.0, nn0)));
    }
    // heavier silhouette against the painted backdrop
    float da2 = depthAt(vUv + o1 * 1.8), db2 = depthAt(vUv - o1 * 1.8);
    if (bg && (da2 < 0.99999 || db2 < 0.99999)) {
      outer = 1.0;
      nearZ = min(nearZ, lin(min(da2, db2)));
    }
  }
  float fade = 1.0 - smoothstep(uFog.x, uFog.y * 0.9, nearZ) * 0.85;
  float pen = n0.a > 0.505 ? 0.42 : 1.0; // scenery ids sit in the upper half
  float line = max(edge * pen, outer * mix(pen, 1.0, 0.35)) * fade * uInk;
  vec3 inkCol = mix(uLineColor, col * 0.16, 0.45);
  col = mix(col, inkCol, line);
  glow *= 1.0 - line;
  o = vec4(col, glow);
}`;

const blurFrag = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D tMap;
uniform vec2 uDir;
uniform float uExtract;
void main() {
  float w[5] = float[5](0.227, 0.194, 0.122, 0.054, 0.016);
  vec3 sum = vec3(0.0);
  for (int i = -4; i <= 4; i++) {
    vec4 s = texture(tMap, vUv + uDir * float(i) * 1.3);
    vec3 c = uExtract > 0.5 ? s.rgb * clamp(s.a, 0.0, 1.6) : s.rgb;
    sum += c * w[abs(i)];
  }
  o = vec4(sum, 1.0);
}`;

const finalFrag = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D tScene, tB1, tB2, tB3, tOver;
uniform float uTime, uBloom, uImpact, uTome, uFade, uWhite, uGrain, uTv, uRed, uZoom, uSmear;
uniform vec2 uFocus;
uniform vec3 uTint;
${noiseGLSL}

vec3 sceneAt(vec2 uv) {
  vec3 c = texture(tScene, uv).rgb;
  vec3 b = texture(tB1, uv).rgb * 0.55 + texture(tB2, uv).rgb * 0.75 + texture(tB3, uv).rgb * 0.9;
  return c + b * uBloom;
}

void main() {
  float frame = floor(uTime * 12.0);
  // gate weave
  vec2 weave = vec2(hash(vec2(frame, 1.0)) - 0.5, hash(vec2(frame, 2.0)) - 0.5) * 0.0011;
  vec2 uv = (vUv - uFocus) * (1.0 - uZoom) + uFocus + weave;

  // power-on / power-off like a picture tube
  float tvMask = 1.0;
  if (uTv < 0.999) {
    float hy = smoothstep(0.35, 1.0, uTv), wx = smoothstep(0.0, 0.35, uTv);
    vec2 q = vUv - 0.5;
    tvMask = step(abs(q.y), max(0.002, 0.5 * hy)) * step(abs(q.x), 0.5 * wx);
    uv = q / vec2(max(wx, 0.01), max(hy, 0.01)) + 0.5;
  }

  // slight channel misregistration toward the edges
  vec2 off = (vUv - 0.5) * 0.0022;
  vec3 col = vec3(sceneAt(uv + off).r, sceneAt(uv).g, sceneAt(uv - off).b);
  if (uSmear > 0.001) {
    vec2 dir = (uv - uFocus) * uSmear;
    vec3 acc = col;
    for (int i = 1; i < 8; i++) acc += sceneAt(uv - dir * float(i) / 8.0);
    col = acc / 8.0;
  }
  col = min(col, vec3(1.25));

  if (uTome > 0.001) {
    // "harmony" freeze frame: painted tones, hatching, streaks of light
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    float lv = floor(clamp(l, 0.0, 1.0) * 5.0 + noise(vUv * 260.0) * 0.6) / 5.0;
    vec3 warm = mix(vec3(0.12, 0.04, 0.12), vec3(0.78, 0.28, 0.14), smoothstep(0.0, 0.45, lv));
    warm = mix(warm, vec3(1.0, 0.82, 0.42), smoothstep(0.45, 0.75, lv));
    warm = mix(warm, vec3(1.0, 0.97, 0.86), smoothstep(0.75, 1.0, lv));
    vec2 q = vec2(vUv.x * 1.333, vUv.y);
    float hatch = step(0.55, noise(vec2((q.x + q.y) * 330.0, (q.x - q.y) * 14.0)));
    warm *= 1.0 - hatch * (1.0 - smoothstep(0.18, 0.6, l)) * 0.55;
    float streak = smoothstep(0.66, 0.8, noise(vec2((q.x - q.y * 0.55) * 55.0, (q.y + q.x * 0.55) * 2.6)));
    warm = mix(warm, vec3(1.0, 0.95, 0.8), streak * smoothstep(0.3, 0.75, length(vUv - 0.5)) * 0.8);
    col = mix(col, warm, uTome);
  }
  if (uImpact > 0.5) {
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    vec2 p = (vUv - uFocus) * vec2(1.333, 1.0);
    float a = atan(p.y, p.x) / 6.2831853;
    float ray = step(0.6, noise(vec2(a * 90.0, frame * 9.0))) * step(0.16, length(p));
    vec3 hard = l > 0.46 ? vec3(1.0, 0.97, 0.9) : vec3(0.06, 0.02, 0.08);
    if (uImpact > 1.5) hard = l > 0.46 ? vec3(0.1, 0.02, 0.1) : vec3(0.93, 0.2, 0.12);
    col = mix(hard, vec3(1.0, 0.93, 0.6), ray * 0.85);
  }
  col = mix(col, vec3(0.85, 0.07, 0.05), uRed * smoothstep(0.2, 0.75, length(vUv - 0.5)));

  // 2D cel layer (cut-ins, lettering, focus lines)
  vec4 ov = texture(tOver, vUv + weave * 0.6);
  col = col * (1.0 - ov.a) + ov.rgb;

  // film grade: lifted blue blacks, creamy highlights
  col = clamp(col, 0.0, 1.0);
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, 1.07);
  col = col * vec3(0.955, 0.935, 0.90) + vec3(0.030, 0.022, 0.048);
  col *= uTint;
  float g = noise(vUv * vec2(720.0, 540.0) + vec2(hash(vec2(frame, 3.0)), hash(vec2(frame, 4.0))) * 100.0) - 0.5;
  col += g * uGrain;
  col *= 1.0 + (noise(vUv * vec2(14.0, 10.0)) - 0.5) * 0.035;      // paint unevenness
  col *= 1.0 + (hash(vec2(frame, 5.0)) - 0.5) * 0.025;             // projector flicker
  // dust and hair
  vec2 dp = vec2(hash(vec2(frame, 8.0)), hash(vec2(frame, 9.0)));
  if (hash(vec2(frame, 10.0)) > 0.86) col *= 1.0 - 0.6 * smoothstep(0.0035, 0.001, length((vUv - dp) * vec2(1.333, 1.0)));
  if (hash(vec2(floor(uTime * 2.0), 11.0)) > 0.9) col += 0.05 * smoothstep(0.0012, 0.0, abs(vUv.x - dp.x));
  vec2 v = vUv - 0.5;
  col *= 1.0 - 0.42 * pow(dot(v, v) * 2.0, 1.6);
  col = mix(col, vec3(1.0, 0.98, 0.93), uWhite);
  col *= (1.0 - uFade) * tvMask;
  o = vec4(col, 1.0);
}`;

function pass(frag, uniforms) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: quadVert, fragmentShader: frag, uniforms,
    depthTest: false, depthWrite: false,
  });
}

export class Pipeline {
  constructor(canvas) {
    THREE.ColorManagement.enabled = false;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setPixelRatio(1); r.setSize(W, H, false);
    r.autoClear = false;

    const depth = new THREE.DepthTexture(W, H);
    this.g = new THREE.WebGLRenderTarget(W, H, { count: 2, samples: 4, depthTexture: depth });
    const hdr = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    this.c = hdr(W, H);
    this.blur = [2, 4, 8].map(s => [hdr(W / s, H / s), hdr(W / s, H / s)]);

    this.scene = new THREE.Scene();
    this.fxScene = new THREE.Scene();
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    this.over = document.createElement('canvas');
    this.over.width = W; this.over.height = H;
    this.overCtx = this.over.getContext('2d');
    this.overTex = new THREE.CanvasTexture(this.over);
    this.overTex.premultiplyAlpha = true;
    this.overTex.minFilter = THREE.LinearFilter;
    this.overTex.generateMipmaps = false;
    this.overDirty = true;

    const blank = new THREE.DataTexture(new Uint8Array([120, 160, 220, 255]), 1, 1);
    blank.needsUpdate = true;

    this.bg = {
      uBgMode: { value: 0 }, uBgA: { value: new THREE.Color('#3b6fd8') }, uBgB: { value: new THREE.Color('#12163f') },
      uBgC: { value: new THREE.Color('#ffd23f') }, uBgSpeed: { value: 2 }, uBgAngle: { value: 0 },
      uFocus: { value: new THREE.Vector2(.5, .5) }, uSkyRot: { value: 0 }, uSkyDrop: { value: 0 }, tSky: { value: blank },
    };
    this.compMat = pass(compositeFrag, {
      tColor: { value: this.g.textures[0] }, tNormal: { value: this.g.textures[1] }, tDepth: { value: depth },
      uTexel: { value: new THREE.Vector2(1 / W, 1 / H) }, uNear: { value: .2 }, uFar: { value: 4000 }, uTime: { value: 0 },
      uLine: { value: 1.55 }, uInk: { value: 1 }, uLineColor: { value: new THREE.Color('#140a1c') },
      uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
      uFog: { value: new THREE.Vector2(120, 700) }, uFogColor: { value: new THREE.Color() },
      ...this.bg,
    });
    this.blurMat = pass(blurFrag, { tMap: { value: null }, uDir: { value: new THREE.Vector2() }, uExtract: { value: 0 } });
    this.fx = {
      uBloom: { value: 1 }, uImpact: { value: 0 }, uTome: { value: 0 }, uFade: { value: 0 }, uWhite: { value: 0 },
      uGrain: { value: .085 }, uTv: { value: 1 }, uRed: { value: 0 }, uZoom: { value: 0 }, uSmear: { value: 0 },
      uTint: { value: new THREE.Color(1, 1, 1) },
    };
    this.finalMat = pass(finalFrag, {
      tScene: { value: this.c.texture }, tB1: { value: this.blur[0][1].texture }, tB2: { value: this.blur[1][1].texture },
      tB3: { value: this.blur[2][1].texture }, tOver: { value: this.overTex }, uTime: { value: 0 },
      uFocus: this.bg.uFocus, ...this.fx,
    });
    this.depthUniform = { value: depth };
  }

  draw(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  render(camera, time, fog) {
    const r = this.renderer;
    r.setRenderTarget(this.g);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    r.render(this.scene, camera);

    const u = this.compMat.uniforms;
    u.uNear.value = camera.near; u.uFar.value = camera.far; u.uTime.value = time;
    u.uProjInv.value.copy(camera.projectionMatrixInverse);
    u.uCamWorld.value.copy(camera.matrixWorld);
    u.uFog.value.copy(fog.uFog.value);
    this.draw(this.compMat, this.c);

    r.setRenderTarget(this.c);
    r.render(this.fxScene, camera);

    const b = this.blurMat.uniforms;
    let src = this.c.texture;
    this.blur.forEach(([a, c], i) => {
      const s = 2 << i;
      b.tMap.value = src; b.uExtract.value = i === 0 ? 1 : 0;
      b.uDir.value.set(s / W, 0);
      this.draw(this.blurMat, a);
      b.tMap.value = a.texture; b.uExtract.value = 0;
      b.uDir.value.set(0, s / H);
      this.draw(this.blurMat, c);
      src = c.texture;
    });

    if (this.overDirty) { this.overTex.needsUpdate = true; this.overDirty = false; }
    this.finalMat.uniforms.uTime.value = time;
    this.draw(this.finalMat, null);
  }
}
