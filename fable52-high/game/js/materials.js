// Cel + painted materials (MRT: color / normal+depth / id+inkflag) and the backdrop.
import * as THREE from 'three';

// Shared global uniforms
export const G = {
  uLightDirV: { value: new THREE.Vector3(0.4, 0.7, 0.6).normalize() },
  uTint: { value: new THREE.Color(1, 1, 1) },
  uShadeTint: { value: new THREE.Color(1, 1, 1) },
  uHaze: { value: new THREE.Color(0xbcd3ea) },
  uHazeK: { value: 0.0009 },
  uTime: { value: 0 },
};
export const lightDirW = new THREE.Vector3(-0.45, 0.72, 0.55).normalize();

const NOISE = /* glsl */ `
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash31(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x), mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x), mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float a=0.5, s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s; }
float fbm3(vec3 p){ float a=0.5, s=0.; for(int i=0;i<4;i++){ s+=a*vnoise3(p); p=p*2.03+vec3(17.1,9.2,5.5); a*=0.5; } return s; }
`;
export { NOISE };

const VERT = /* glsl */ `
precision highp float;
in vec3 position; in vec3 normal; in vec2 uv;
#ifdef USE_VCOL
in vec3 color; out vec3 vCol;
#endif
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform mat3 normalMatrix;
out vec3 vN; out vec3 vVP; out vec3 vWP; out vec3 vOP; out vec2 vUv; out vec3 vWN;
void main(){
  vec4 wp = modelMatrix*vec4(position,1.);
  vec4 vp = viewMatrix*wp;
  vN = normalMatrix*normal; vVP = vp.xyz; vWP = wp.xyz; vOP = position; vUv = uv;
  vWN = mat3(modelMatrix)*normal;
#ifdef USE_VCOL
  vCol = color;
#endif
  gl_Position = projectionMatrix*vp;
}`;

const CEL_FRAG = /* glsl */ `
precision highp float;
in vec3 vN; in vec3 vVP; in vec3 vWP; in vec3 vOP; in vec2 vUv;
uniform vec3 uColor, uShade, uSpecCol, uEmissive, uFlashCol, uSilCol;
uniform float uSpec, uThresh, uFlash, uSil, uInk, uUnlit;
uniform vec3 uLightDirV, uTint, uShadeTint, uHaze; uniform float uHazeK;
layout(location=0) out vec4 oColor; layout(location=1) out vec4 oNormal; layout(location=2) out vec4 oId;
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  float ndl = dot(n, uLightDirV);
  float aa = fwidth(ndl)*0.7+0.0005;
  float lit = smoothstep(uThresh-aa, uThresh+aa, ndl);
  lit = max(lit, uUnlit);
  vec3 col = mix(uShade*uShadeTint, uColor, lit);
  if(uSpec>0.){
    vec3 v = normalize(-vVP); vec3 h = normalize(uLightDirV+v);
    float s = pow(max(dot(n,h),0.), uSpec); float sa = fwidth(s)*0.7+0.0005;
    col = mix(col, uSpecCol, smoothstep(0.5-sa,0.5+sa,s)*lit);
  }
  col *= uTint;
  col += uEmissive;
  float dist = -vVP.z;
  col = mix(col, uHaze, (1.-exp(-dist*uHazeK))*(1.-uUnlit));
  col = mix(col, uSilCol, uSil);
  col = mix(col, uFlashCol, uFlash);
  oColor = vec4(col,1.);
  oNormal = vec4(n, dist);
  oId = vec4(uColor*0.8+uEmissive*0.2, uInk);
}`;

const PAINT_FRAG = /* glsl */ `
precision highp float;
in vec3 vN; in vec3 vVP; in vec3 vWP; in vec3 vOP; in vec2 vUv; in vec3 vWN;
#ifdef USE_VCOL
in vec3 vCol;
#endif
uniform vec3 uColor, uColor2, uShade, uEmissive, uFlashCol;
uniform float uNoise, uNoiseAmt, uWin, uInk, uSoft, uFlash, uStripe, uHazeMul, uLitWin;
uniform vec3 uStretch;
uniform vec3 uLightDirV, uTint, uShadeTint, uHaze; uniform float uHazeK, uTime;
layout(location=0) out vec4 oColor; layout(location=1) out vec4 oNormal; layout(location=2) out vec4 oId;
${NOISE}
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  vec3 base = uColor;
#ifdef USE_VCOL
  base *= vCol;
#endif
  // gouache mottling: two octaves of stretched brush noise
  vec3 np = vWP*uStretch*uNoise;
  float m = fbm3(np);
  float m2 = vnoise3(np*4.7+11.);
  float brush = (m-0.5)*1.6 + (m2-0.5)*0.5;
  base = mix(base, base*uColor2*1.0, clamp(0.5+brush*uNoiseAmt,0.,1.));
  // windows on vertical faces (uv in meters)
  if(uWin>0.5 && abs(normalize(vWN).y)<0.5){
    vec2 g = vUv/vec2(3.2,3.6); vec2 c = floor(g), f = fract(g);
    float w = step(0.22,f.x)*step(f.x,0.78)*step(0.3,f.y)*step(f.y,0.78);
    float h = hash21(c+floor(vWP.xz*0.013));
    vec3 glass = mix(vec3(0.20,0.27,0.40), vec3(0.55,0.68,0.80), step(0.55,h));
    glass = mix(glass, vec3(1.0,0.86,0.45), step(1.0-uLitWin,h));
    base = mix(base, glass, w*0.92);
  }
  if(uStripe>0.5){
    float s = step(0.5, fract((vOP.x+vOP.y)*uStripe*0.1));
    base = mix(base, vec3(0.08,0.07,0.09), s);
  }
  float ndl = dot(n, uLightDirV)*0.5+0.5;
  ndl += (m2-0.5)*0.12;
  float lit = smoothstep(0.5-uSoft, 0.5+uSoft, ndl);
  vec3 col = mix(base*uShade*uShadeTint, base, lit);
  col *= uTint;
  col += uEmissive;
  float dist = -vVP.z;
  col = mix(col, uHaze, clamp((1.-exp(-dist*uHazeK*uHazeMul)),0.,1.));
  col = mix(col, uFlashCol, uFlash);
  oColor = vec4(col,1.);
  oNormal = vec4(n, dist);
  oId = vec4(uColor*0.3*uInk, uInk);
}`;

const col3 = (c) => (c instanceof THREE.Color ? c.clone() : new THREE.Color(c));

// derive an anime-style shadow tone: darker, cooler, slightly more saturated
export function shadeOf(c, amt = 0.58) {
  const col = col3(c);
  const hsl = {}; col.getHSL(hsl);
  const out = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.08 + 0.03), hsl.l * amt);
  // push toward blue-violet
  out.r *= 0.92; out.g *= 0.92; out.b = Math.min(1, out.b * 1.08 + 0.03);
  return out;
}

// A set of materials for one model sharing flash/silhouette uniforms.
export class MatSet {
  constructor() {
    this.uFlash = { value: 0 };
    this.uFlashCol = { value: new THREE.Color(1, 1, 1) };
    this.uSil = { value: 0 };
    this.uSilCol = { value: new THREE.Color(0x0a0810) };
    this.cache = new Map();
    this.all = [];
  }
  cel(color, o = {}) {
    const key = 'c' + color + JSON.stringify(o);
    if (this.cache.has(key)) return this.cache.get(key);
    const c = col3(color);
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT, fragmentShader: CEL_FRAG,
      side: o.double ? THREE.DoubleSide : THREE.FrontSide,
      uniforms: {
        uColor: { value: c },
        uShade: { value: o.shade !== undefined ? col3(o.shade) : shadeOf(c, o.shadeAmt ?? 0.58) },
        uSpecCol: { value: col3(o.specCol ?? 0xffffff) },
        uEmissive: { value: col3(o.emissive ?? 0x000000) },
        uSpec: { value: o.spec ?? 0 },
        uThresh: { value: o.thresh ?? 0.12 },
        uInk: { value: o.ink ?? 1 },
        uUnlit: { value: o.unlit ? 1 : 0 },
        uFlash: this.uFlash, uFlashCol: this.uFlashCol, uSil: this.uSil, uSilCol: this.uSilCol,
        uLightDirV: G.uLightDirV, uTint: G.uTint, uShadeTint: G.uShadeTint, uHaze: G.uHaze,
        uHazeK: o.noHaze ? { value: 0 } : G.uHazeK,
      },
    });
    this.cache.set(key, m); this.all.push(m);
    return m;
  }
  paint(color, o = {}) {
    const key = 'p' + color + JSON.stringify(o);
    if (this.cache.has(key)) return this.cache.get(key);
    const c = col3(color);
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT, fragmentShader: PAINT_FRAG,
      defines: o.vcol ? { USE_VCOL: 1 } : {},
      side: o.double ? THREE.DoubleSide : o.back ? THREE.BackSide : THREE.FrontSide,
      uniforms: {
        uColor: { value: c },
        uColor2: { value: col3(o.color2 ?? 0xb8b0c8) },
        uShade: { value: col3(o.shade ?? 0x6f6f9a) },
        uEmissive: { value: col3(o.emissive ?? 0x000000) },
        uNoise: { value: o.noise ?? 0.08 },
        uNoiseAmt: { value: o.noiseAmt ?? 0.9 },
        uStretch: { value: new THREE.Vector3(...(o.stretch ?? [1, 1, 1])) },
        uWin: { value: o.win ? 1 : 0 },
        uLitWin: { value: o.litWin ?? 0.12 },
        uStripe: { value: o.stripe ?? 0 },
        uInk: { value: o.ink ?? 0 },
        uSoft: { value: o.soft ?? 0.06 },
        uHazeMul: { value: o.hazeMul ?? 1 },
        uFlash: this.uFlash, uFlashCol: this.uFlashCol,
        uLightDirV: G.uLightDirV, uTint: G.uTint, uShadeTint: G.uShadeTint, uHaze: G.uHaze, uHazeK: G.uHazeK, uTime: G.uTime,
      },
    });
    this.cache.set(key, m); this.all.push(m);
    return m;
  }
}

// ------------------------------------------------------------------
// Backdrop: painted sky / speed lines / radial focus lines / swirl.
// ------------------------------------------------------------------
const BACK_FRAG = /* glsl */ `
precision highp float;
in vec2 vNdc;
uniform mat4 uInvProj, uCamWorld;
uniform float uMode, uTime, uAspect, uAngle, uSpeed, uDensity, uCloud, uStars;
uniform vec2 uCenter;
uniform vec3 uZenith, uHorizon, uGround, uSunDir, uSunCol, uCloudLit, uCloudShade;
uniform vec3 uColA, uColB, uColC;
uniform vec3 uTint;
layout(location=0) out vec4 oColor; layout(location=1) out vec4 oNormal; layout(location=2) out vec4 oId;
${NOISE}
vec3 sky(vec3 d){
  float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h*1.15,0.,1.), 0.55));
  col = mix(col, uGround, smoothstep(0.0,-0.08,h));
  // sun
  float sd = dot(d, uSunDir);
  col += uSunCol*pow(max(sd,0.),6.)*0.22;
  col += uSunCol*pow(max(sd,0.),40.)*0.35;
  col = mix(col, uSunCol*1.25+0.1, smoothstep(0.9972,0.9978,sd));
  if(uStars>0.){
    vec2 sp = vec2(atan(d.z,d.x)*70., d.y*100.);
    vec2 cell = floor(sp), fr = fract(sp)-0.5;
    float rnd = hash21(cell);
    vec2 off = (vec2(hash21(cell+3.1), hash21(cell+7.7))-0.5)*0.6;
    float rad = 0.07+0.1*hash21(cell+11.3);
    float st = step(0.93, rnd)*smoothstep(rad, rad*0.5, length(fr-off))*step(0.05,h);
    col += st*uStars*1.6*(0.65+0.35*sin(uTime*3.+cell.x));
  }
  if(uCloud>0.){
    float az = atan(d.z, d.x);
    // towering cumulus hugging the horizon
    float az2 = az*2.4;
    float prof = fbm(vec2(az2*1.3+3., 0.5))*0.30 + fbm(vec2(az2*4.+9., 2.))*0.10 - 0.085;
    float bump = fbm(vec2(az2*9., h*26.))*0.10;
    float c1 = smoothstep(0.0, 0.012, prof + bump - h) * step(-0.02,h);
    // tone: lit top / shade base with brushy boundary
    float tone = (prof + bump - h);
    float lightSide = fbm(vec2(az2*7.+1.7, h*18.+4.));
    float t1 = smoothstep(0.03, 0.06, tone - lightSide*0.07);
    vec3 cc = mix(uCloudLit, mix(uCloudLit,uCloudShade,0.55), t1);
    float t2 = smoothstep(0.09, 0.13, tone - lightSide*0.05);
    cc = mix(cc, uCloudShade, t2);
    cc = mix(cc, uHorizon, smoothstep(0.06,-0.01,h)*0.6);
    col = mix(col, cc, c1*uCloud);
    // high drifting clouds
    vec2 p = d.xz/(max(h,0.0)+0.22)*1.3 + vec2(uTime*0.006, 0.);
    float f = fbm(p*1.1+5.);
    float f2 = fbm(p*1.1+5.+vec2(0.12,0.05));
    float c2 = smoothstep(0.56, 0.60, f)*smoothstep(0.02,0.2,h);
    vec3 hc = mix(uCloudLit, mix(uCloudLit,uCloudShade,0.7), smoothstep(0.0,0.05,f2-f+0.02));
    col = mix(col, hc, c2*uCloud*0.92);
  }
  return col;
}
vec3 lines(vec2 uv){
  float ca = cos(uAngle), sa = sin(uAngle);
  float a = uv.x*ca + uv.y*sa;       // along
  float p = -uv.x*sa + uv.y*ca;      // across
  vec3 col = uColA;
  for(int i=0;i<3;i++){
    float fi = float(i);
    float dens = uDensity*(1.+fi*1.7);
    float id = floor(p*dens + fi*7.3);
    float n = hash11(id*1.37+fi*19.);
    float seg = vnoise(vec2(a*(0.7+fi*0.5) - uTime*uSpeed*(1.+n*1.5) + n*90., id));
    float on = step(0.52, n)*step(0.42, seg);
    float fr = fract(p*dens + fi*7.3);
    float thick = step(abs(fr-0.5), 0.5*(0.25+0.75*hash11(id*3.1)));
    vec3 lc = mix(uColB, uColC, step(0.5, hash11(id*5.7+fi)));
    col = mix(col, lc, on*thick);
  }
  return col;
}
vec3 radial(vec2 uv){
  vec2 q = uv - uCenter;
  float r = length(q); float th = atan(q.y,q.x);
  vec3 col = mix(uColA, uColB, smoothstep(0.0,1.3,r));
  float tt = floor(uTime*12.);
  for(int i=0;i<2;i++){
    float fi=float(i);
    float N = uDensity*(40.+fi*37.);
    float x = th/6.28318*N;
    float id = floor(x);
    float hh = hash21(vec2(id, tt+fi*13.));
    float r0 = 0.28 + 0.55*hh;
    float w = 0.5*clamp((r-r0)/(1.6-r0),0.,1.)*(0.35+0.9*hash11(id+tt*1.3));
    float on = step(abs(fract(x)-0.5), w)*step(0.35,hh);
    col = mix(col, uColC, on);
  }
  return col;
}
vec3 swirl(vec2 uv){
  vec2 q = uv - uCenter;
  float r = length(q); float th = atan(q.y,q.x);
  float v = sin(th*3. + r*9. - uTime*uSpeed*2.) + sin(th*5. - r*6. + uTime*uSpeed*1.3)*0.6 + fbm(q*3.+uTime*0.3)*1.2;
  vec3 col = mix(uColA, uColB, smoothstep(-0.2,0.0,v));
  col = mix(col, uColC, smoothstep(0.9,1.0,v));
  return col;
}
void main(){
  vec3 col;
  vec2 uv = vNdc*vec2(uAspect,1.);
  if(uMode<0.5){
    vec4 v = uInvProj*vec4(vNdc,1.,1.);
    vec3 d = normalize((uCamWorld*vec4(v.xyz/v.w,0.)).xyz);
    col = sky(d)*uTint;
  } else if(uMode<1.5) col = lines(uv);
  else if(uMode<2.5) col = radial(uv);
  else if(uMode<3.5) col = swirl(uv);
  else col = mix(uColA, uColB, vNdc.y*0.5+0.5);
  oColor = vec4(col,1.);
  oNormal = vec4(0.,0.,1., 100000.);
  oId = vec4(0.);
}`;

export const SKIES = {
  day: { zenith: 0x2f6fd0, horizon: 0xbfe0f4, ground: 0x9fc4dc, sun: 0xfff4d0, cloudLit: 0xffffff, cloudShade: 0x93a8d6, haze: 0xbcd6ee, tint: 0xffffff, shadeTint: 0xffffff, hazeK: 0.0009, stars: 0 },
  afternoon: { zenith: 0x3565c0, horizon: 0xf3dcae, ground: 0xdcc8a0, sun: 0xfff0b8, cloudLit: 0xfff6e0, cloudShade: 0xa593bd, haze: 0xdcccc0, tint: 0xfff6ea, shadeTint: 0xf4eaff, hazeK: 0.0009, stars: 0 },
  sunset: { zenith: 0x5a3f9a, horizon: 0xff9a3c, ground: 0xe0703a, sun: 0xffe070, cloudLit: 0xffc878, cloudShade: 0x8d4a8a, haze: 0xf09a5a, tint: 0xffd9b0, shadeTint: 0xe6b8e0, hazeK: 0.0011, stars: 0 },
  dusk: { zenith: 0x1b1f5a, horizon: 0xe2506a, ground: 0x7a3060, sun: 0xff8a50, cloudLit: 0xf08a70, cloudShade: 0x4a2a6a, haze: 0x9a4a78, tint: 0xe6b8c8, shadeTint: 0xc8a0e0, hazeK: 0.0011, stars: 0.5 },
  storm: { zenith: 0x23253f, horizon: 0x8a7a9a, ground: 0x5a506a, sun: 0xd0c0e0, cloudLit: 0x9a94b4, cloudShade: 0x3f3a5c, haze: 0x6f6888, tint: 0xd4cce6, shadeTint: 0xc0b8e8, hazeK: 0.0013, stars: 0 },
};

export class Backdrop {
  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.u = {
      uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
      uMode: { value: 0 }, uTime: G.uTime, uAspect: { value: 4 / 3 }, uAngle: { value: 0 }, uSpeed: { value: 6 }, uDensity: { value: 9 },
      uCloud: { value: 1 }, uStars: { value: 0 },
      uCenter: { value: new THREE.Vector2(0, 0) },
      uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGround: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(-0.5, 0.35, -0.8).normalize() }, uSunCol: { value: new THREE.Color() },
      uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
      uColA: { value: new THREE.Color(0x1a2a8a) }, uColB: { value: new THREE.Color(0x4a7af0) }, uColC: { value: new THREE.Color(0xffffff) },
      uTint: { value: new THREE.Color(1, 1, 1) },
    };
    const mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: this.u,
      vertexShader: `precision highp float; in vec3 position; out vec2 vNdc; void main(){ vNdc = position.xy; gl_Position = vec4(position.xy,1.,1.); }`,
      fragmentShader: BACK_FRAG,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -1000;
    this.sky = {};
    this.setSky('day');
  }
  // set (or blend between) sky palettes
  setSky(a, b, t = 0) {
    const A = SKIES[a], B = b ? SKIES[b] : A;
    const mix = (k, target) => target.set(A[k]).lerp(new THREE.Color(B[k]), t);
    mix('zenith', this.u.uZenith.value); mix('horizon', this.u.uHorizon.value); mix('ground', this.u.uGround.value);
    mix('sun', this.u.uSunCol.value); mix('cloudLit', this.u.uCloudLit.value); mix('cloudShade', this.u.uCloudShade.value);
    mix('haze', G.uHaze.value); mix('tint', G.uTint.value); mix('shadeTint', G.uShadeTint.value);
    G.uHazeK.value = A.hazeK + (B.hazeK - A.hazeK) * t;
    this.u.uStars.value = A.stars + (B.stars - A.stars) * t;
    this.skyName = t > 0.5 && b ? b : a;
  }
  mode(m, o = {}) {
    const M = { sky: 0, lines: 1, radial: 2, swirl: 3, flat: 4 }[m];
    this.u.uMode.value = M;
    if (o.a !== undefined) this.u.uColA.value.set(o.a);
    if (o.b !== undefined) this.u.uColB.value.set(o.b);
    if (o.c !== undefined) this.u.uColC.value.set(o.c);
    this.u.uAngle.value = o.angle ?? 0;
    this.u.uSpeed.value = o.speed ?? 6;
    this.u.uDensity.value = o.density ?? (M === 2 ? 1 : 9);
    this.u.uCenter.value.set(...(o.center ?? [0, 0]));
  }
  update(camera) {
    this.u.uInvProj.value.copy(camera.projectionMatrixInverse);
    this.u.uCamWorld.value.copy(camera.matrixWorld);
    this.u.uAspect.value = camera.aspect;
  }
}
