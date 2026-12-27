// Render pipeline: cel MRT pass -> ink line composite -> FX layer -> bloom -> film look.
import * as THREE from 'three';
import { G, lightDirW, NOISE } from './materials.js';

export const LAYER_CEL = 0, LAYER_FX = 1;

const FS_VERT = `precision highp float; in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.,1.); }`;

function fsMat(frag, uniforms) {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
}

const INK_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D tColor, tNormal, tId; uniform vec2 uRes; uniform float uW, uTime, uBoil; uniform vec3 uInkCol;
${NOISE}
void main(){
  vec2 px = 1./uRes;
  vec2 uv = vUv;
  // line boil: lines wobble slightly, re-drawn at 8fps
  float tt = floor(uTime*8.);
  vec2 wob = vec2(vnoise(vUv*uRes/26.+tt*7.3), vnoise(vUv*uRes/26.+tt*3.1+40.))-0.5;
  uv += wob*px*uBoil;
  vec4 c = texture(tColor, vUv);
  vec4 n0 = texture(tNormal, uv);
  vec4 i0 = texture(tId, uv);
  float edge = 0.;
  // two radii: outer for silhouettes (depth), inner for creases / colour separations
  for(int k=0;k<2;k++){
    float w = k==0 ? uW : uW*0.62;
    vec2 d1 = px*w, d2 = px*vec2(-w,w);
    vec4 nA = texture(tNormal, uv+d1), nB = texture(tNormal, uv-d1), nC = texture(tNormal, uv+d2), nD = texture(tNormal, uv-d2);
    vec4 iA = texture(tId, uv+d1), iB = texture(tId, uv-d1), iC = texture(tId, uv+d2), iD = texture(tId, uv-d2);
    float flag = max(max(max(iA.a,iB.a),max(iC.a,iD.a)), i0.a);
    float mn = min(min(nA.a,nB.a),min(nC.a,nD.a));
    float dd = (abs(nA.a-nB.a)+abs(nC.a-nD.a))/max(mn,0.01);
    float graze = clamp(abs(n0.z),0.15,1.);
    float eD = smoothstep(0.035, 0.07, dd*graze);
    float e = eD;
    if(k==1){
      float nd = (1.-dot(normalize(nA.xyz),normalize(nB.xyz))) + (1.-dot(normalize(nC.xyz),normalize(nD.xyz)));
      float eN = smoothstep(0.35, 0.7, nd);
      float idd = length(iA.rgb-iB.rgb)+length(iC.rgb-iD.rgb);
      float eI = smoothstep(0.06, 0.16, idd);
      // only cel surfaces get interior lines
      float inner = min(min(iA.a,iB.a),min(iC.a,iD.a));
      e = max(eD, max(eN,eI)*step(0.5,inner));
    }
    edge = max(edge, e*step(0.5,flag));
  }
  o = vec4(mix(c.rgb, uInkCol, edge), 1.);
}`;

const BRIGHT_FRAG = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tColor; uniform vec2 uRes;
void main(){
  vec2 px = 1./uRes; vec3 s = vec3(0.);
  s += texture(tColor, vUv+px*vec2(-1,-1)).rgb; s += texture(tColor, vUv+px*vec2(1,-1)).rgb;
  s += texture(tColor, vUv+px*vec2(-1,1)).rgb; s += texture(tColor, vUv+px*vec2(1,1)).rgb;
  s *= 0.25;
  o = vec4(max(s-1.0, 0.), 1.);
}`;
const BLUR_FRAG = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tColor; uniform vec2 uDir;
void main(){
  vec3 s = texture(tColor, vUv).rgb*0.227;
  s += (texture(tColor, vUv+uDir*1.385).rgb + texture(tColor, vUv-uDir*1.385).rgb)*0.316;
  s += (texture(tColor, vUv+uDir*3.231).rgb + texture(tColor, vUv-uDir*3.231).rgb)*0.070;
  o = vec4(s,1.);
}`;

const FILM_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D tColor, tBloom, tBloom2; uniform vec2 uRes;
uniform float uTime, uGrain, uImpact, uFade, uWhite, uBloom, uSat, uVig, uWeave, uSoft, uBars;
uniform vec3 uFadeCol, uImpA, uImpB;
${NOISE}
void main(){
  vec2 px = 1./uRes;
  float t12 = floor(uTime*12.);
  // gate weave
  vec2 uv = vUv + (vec2(vnoise(vec2(t12*0.37,1.)), vnoise(vec2(t12*0.41,7.)))-0.5)*px*uWeave;
  // soft optical print + slight chroma bleed
  vec3 c0 = texture(tColor, uv).rgb;
  vec3 cl = texture(tColor, uv-vec2(px.x*uSoft*1.6,0.)).rgb, cr = texture(tColor, uv+vec2(px.x*uSoft*1.6,0.)).rgb;
  vec3 cu = texture(tColor, uv+vec2(0.,px.y*uSoft)).rgb, cd = texture(tColor, uv-vec2(0.,px.y*uSoft)).rgb;
  vec3 col = c0*0.44 + (cl+cr)*0.17 + (cu+cd)*0.11;
  col.r = mix(col.r, cl.r, 0.25); col.b = mix(col.b, cr.b, 0.25);
  vec3 bloom = texture(tBloom, uv).rgb*0.6 + texture(tBloom2, uv).rgb*0.35;
  col += bloom*uBloom;
  // impact frames
  if(uImpact>0.5){
    float l = dot(min(col,1.), vec3(0.3,0.55,0.15));
    if(uImpact<1.5) col = vec3(1.-smoothstep(0.30,0.34,l));
    else if(uImpact<2.5) col = mix(uImpA, uImpB, smoothstep(0.30,0.34,l));
    else col = mix(uImpB, uImpA, smoothstep(0.42,0.46,l));
  }
  col = min(col, 1.35);
  // film response: soft shoulder, lifted blacks, warm base
  col = col/(1.+max(col-0.85,0.)*0.9);
  float l = dot(col, vec3(0.3,0.59,0.11));
  col = mix(vec3(l), col, uSat);
  col = col*vec3(0.985,0.965,0.93) + vec3(0.035,0.027,0.045);
  // vignette
  vec2 q = vUv-0.5; float v = 1.-dot(q,q)*uVig;
  col *= v;
  // grain
  float g = hash21(vUv*uRes*0.5 + t12*17.13) - 0.5;
  col += g*uGrain*(0.6+0.8*(1.-l));
  // sparse dust / scratches
  float sx = hash11(t12*3.7);
  float scratch = step(0.97, hash11(t12*1.3))*step(abs(vUv.x-sx), 0.0006)*step(0.2,hash21(vec2(floor(vUv.y*40.),t12)));
  col += scratch*0.25;
  vec2 dp = vec2(hash11(t12*5.1), hash11(t12*9.7));
  float dust = step(0.9, hash11(t12*2.9))*smoothstep(0.004,0.002,length((vUv-dp)*vec2(1.33,1.)));
  col -= dust*0.5;
  col = mix(col, vec3(1.), uWhite);
  col = mix(col, uFadeCol, uFade);
  // cinematic bars (used in cutscenes)
  float bar = step(vUv.y, uBars*0.075) + step(1.-uBars*0.075, vUv.y);
  col = mix(col, vec3(0.02,0.015,0.03), clamp(bar,0.,1.));
  o = vec4(col,1.);
}`;

export class Pipeline {
  constructor(canvas) {
    THREE.ColorManagement.enabled = false;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false;
    r.setClearColor(0x000000, 1);
    r.debug.checkShaderErrors = true;
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
    this.quad.frustumCulled = false;
    this.qscene = new THREE.Scene(); this.qscene.add(this.quad);
    this.qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false });
    this.ink = fsMat(INK_FRAG, { tColor: { value: null }, tNormal: { value: null }, tId: { value: null }, uRes: { value: new THREE.Vector2() }, uW: { value: 1.5 }, uTime: G.uTime, uBoil: { value: 0.9 }, uInkCol: { value: new THREE.Color(0x15101c) } });
    this.bright = fsMat(BRIGHT_FRAG, { tColor: { value: null }, uRes: { value: new THREE.Vector2() } });
    this.blur = fsMat(BLUR_FRAG, { tColor: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.film = fsMat(FILM_FRAG, {
      tColor: { value: null }, tBloom: { value: null }, tBloom2: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: G.uTime,
      uGrain: { value: 0.036 }, uImpact: { value: 0 }, uFade: { value: 0 }, uWhite: { value: 0 }, uBloom: { value: 1.0 }, uSat: { value: 1.06 }, uVig: { value: 0.55 },
      uWeave: { value: 1.2 }, uSoft: { value: 0.9 }, uBars: { value: 0 },
      uFadeCol: { value: new THREE.Color(0x000000) }, uImpA: { value: new THREE.Color(0xd01818) }, uImpB: { value: new THREE.Color(0xffe23a) },
    });
    this.fx = this.film.uniforms;
    this._v = new THREE.Vector3();
    this.w = 0; this.h = 0;
  }
  setSize(w, h, dpr) {
    const W = Math.max(8, Math.round(w * dpr)), H = Math.max(8, Math.round(h * dpr));
    if (W === this.w && H === this.h) return;
    this.w = W; this.h = H;
    const r = this.renderer;
    r.setPixelRatio(1); r.setSize(W, H, false);
    for (const t of [this.rtA, this.rtB, this.rtH, this.rtQ1, this.rtQ2, this.rtE1, this.rtE2]) t && t.dispose();
    const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rtA = new THREE.WebGLRenderTarget(W, H, { ...opt, count: 3, samples: 4, depthBuffer: true });
    this.rtB = new THREE.WebGLRenderTarget(W, H, { ...opt, depthBuffer: true, samples: 0 });
    this.rtH = new THREE.WebGLRenderTarget(W >> 1, H >> 1, opt);
    this.rtQ1 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, opt);
    this.rtQ2 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, opt);
    this.rtE1 = new THREE.WebGLRenderTarget(W >> 3, H >> 3, opt);
    this.rtE2 = new THREE.WebGLRenderTarget(W >> 3, H >> 3, opt);
    this.ink.uniforms.uRes.value.set(W, H);
    this.ink.uniforms.uW.value = Math.max(1.0, H / 620);
    this.film.uniforms.uRes.value.set(W, H);
  }
  _pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.qscene, this.qcam);
  }
  render(scene, camera) {
    const r = this.renderer;
    camera.updateMatrixWorld();
    G.uLightDirV.value.copy(lightDirW).transformDirection(camera.matrixWorldInverse);
    // 1. cel layer -> MRT
    camera.layers.set(LAYER_CEL); camera.layers.enable(2);
    r.setRenderTarget(this.rtA);
    r.clear();
    r.render(scene, camera);
    // 2. ink composite -> rtB
    r.setRenderTarget(this.rtB); r.clear();
    const iu = this.ink.uniforms;
    iu.tColor.value = this.rtA.textures[0]; iu.tNormal.value = this.rtA.textures[1]; iu.tId.value = this.rtA.textures[2];
    this._pass(this.ink, this.rtB);
    // 3. depth prepass + FX layer
    r.setRenderTarget(this.rtB);
    camera.layers.set(LAYER_CEL);
    scene.overrideMaterial = this.depthMat;
    r.render(scene, camera);
    scene.overrideMaterial = null;
    camera.layers.set(LAYER_FX);
    r.render(scene, camera);
    camera.layers.set(LAYER_CEL); camera.layers.enable(2);
    // 4. bloom
    this.bright.uniforms.tColor.value = this.rtB.texture; this.bright.uniforms.uRes.value.set(this.w, this.h);
    this._pass(this.bright, this.rtH);
    const bu = this.blur.uniforms;
    bu.tColor.value = this.rtH.texture; bu.uDir.value.set(2 / this.w, 0); this._pass(this.blur, this.rtQ1);
    bu.tColor.value = this.rtQ1.texture; bu.uDir.value.set(0, 4 / this.h); this._pass(this.blur, this.rtQ2);
    bu.tColor.value = this.rtQ2.texture; bu.uDir.value.set(6 / this.w, 0); this._pass(this.blur, this.rtQ1);
    bu.tColor.value = this.rtQ1.texture; bu.uDir.value.set(0, 6 / this.h); this._pass(this.blur, this.rtQ2);
    // wider halo
    bu.tColor.value = this.rtQ2.texture; bu.uDir.value.set(8 / this.w, 0); this._pass(this.blur, this.rtE1);
    bu.tColor.value = this.rtE1.texture; bu.uDir.value.set(0, 12 / this.h); this._pass(this.blur, this.rtE2);
    bu.tColor.value = this.rtE2.texture; bu.uDir.value.set(16 / this.w, 0); this._pass(this.blur, this.rtE1);
    bu.tColor.value = this.rtE1.texture; bu.uDir.value.set(0, 16 / this.h); this._pass(this.blur, this.rtE2);
    // 5. film
    const fu = this.film.uniforms;
    fu.tColor.value = this.rtB.texture; fu.tBloom.value = this.rtQ2.texture; fu.tBloom2.value = this.rtE2.texture;
    this._pass(this.film, null);
  }
}
