// Cel + gouache materials. Everything writes two targets:
//   0: rgb paint colour (display-referred), a = "gouache" amount (1 = painted background, 0 = cel)
//   1: rg view normal, b = part id, a = ink weight
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;

export const G = {
  uLight: { value: new THREE.Vector3(0.5, 0.75, 0.55).normalize() },
  uLit: { value: new THREE.Color(1, 1, 1) },
  uShd: { value: new THREE.Color(1, 1, 1) },
  uFog: { value: new THREE.Color(0.6, 0.7, 0.85) },
  uFogR: { value: new THREE.Vector2(400, 4000) },
  uFogMax: { value: 0.85 },
  uTime: { value: 0 },
  uShadowMap: { value: null },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowOn: { value: 0 },
  uShadowTexel: { value: 1 / 2048 },
  uDepth: { value: null },
  uRes: { value: new THREE.Vector2(1, 1) },
  uNearFar: { value: new THREE.Vector2(0.1, 1000) },
};

let nextId = 1;
export const newId = () => { nextId = (nextId * 1) + 1; if (nextId > 2000) nextId = 2; return nextId; };

const VERT = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  attribute float aId;
  varying vec3 vN; varying vec3 vWN; varying vec3 vWP; varying vec2 vUv; varying vec3 vOP; varying float vId; varying float vVD;
  varying vec3 vICol;
  uniform float uTime; uniform float uId; uniform vec2 uUvScroll; uniform vec2 uUvScale;
  VERT_DECL
  void main(){
    vUv = uv * uUvScale + uUvScroll; vId = uId;
    #ifdef HAS_AID
      vId = aId;
    #endif
    vec3 transformed = position; vec3 objectNormal = normal;
    VERT_BODY
    #ifdef USE_SKINNING
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
    #endif
    vOP = transformed;
    mat4 mm = modelMatrix;
    #ifdef USE_INSTANCING
      mm = modelMatrix * instanceMatrix; vId = mod(uId + float(gl_InstanceID) * 7.0, 2000.0);
    #endif
    vICol = vec3(1.);
    #ifdef USE_INSTANCING_COLOR
      vICol = instanceColor.rgb;
    #endif
    vec4 wp = mm * vec4(transformed, 1.0);
    vWP = wp.xyz;
    mat3 nm = mat3(mm);
    // inverse-scale correction for non uniform scale
    vec3 s2 = vec3(dot(nm[0],nm[0]), dot(nm[1],nm[1]), dot(nm[2],nm[2]));
    vWN = normalize(nm * (objectNormal / s2));
    vN = mat3(viewMatrix) * vWN;
    vec4 mv = viewMatrix * wp; vVD = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

const COMMON = /* glsl */`
  layout(location = 1) out vec4 gInfo;
  varying vec3 vN; varying vec3 vWN; varying vec3 vWP; varying vec2 vUv; varying vec3 vOP; varying float vId; varying float vVD; varying vec3 vICol;
  uniform vec3 uLight, uLit, uShd, uFog; uniform vec2 uFogR; uniform float uFogMax, uTime;
  uniform sampler2D uShadowMap; uniform mat4 uShadowMat; uniform float uShadowOn, uShadowTexel;
  uniform vec3 uColor, uShade, uHi; uniform float uLine, uPaint, uEmis, uFlash, uThr, uHiAmt, uCut; uniform vec3 uFlashCol;
  float h21(vec2 p){ p = fract(mod(p,289.)*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
  float shadowAt(vec3 wp, vec3 n){
    if(uShadowOn < .5) return 1.0;
    vec4 sc = uShadowMat * vec4(wp + n*0.12 + uLight*0.10, 1.0); vec3 p = sc.xyz/sc.w*.5+.5;
    if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.0;
    float s=0.; float T=uShadowTexel;
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ vec2 o=vec2(float(x),float(y))*T*1.1; s += step(p.z-0.0006, texture2D(uShadowMap,p.xy+o).r); }
    return smoothstep(.38,.62,s/9.);
  }
  float aa(float e, float v){ float w = max(fwidth(v)*.75, 1e-4); return smoothstep(e-w, e+w, v); }
`;

const CEL_FRAG = /* glsl */`
  ${COMMON}
  #ifdef USE_MAP
  uniform sampler2D uMap;
  #endif
  FRAG_DECL
  void main(){
    vec3 base=uColor, shade=uShade, hi=uHi; float line=uLine; float emis=uEmis; float idk=vId;
    vec3 n = normalize(vN), wn = normalize(vWN);
    #ifdef DOUBLE_SIDED
      if(!gl_FrontFacing){ n=-n; wn=-wn; }
    #endif
    #ifdef USE_MAP
      vec4 t = texture2D(uMap, vUv); if(t.a < .5) discard; base *= t.rgb; shade *= t.rgb; hi = mix(hi, t.rgb, .5);
    #endif
    base *= vICol; shade *= vICol;
    float bias = 0.;
    { FRAG_BODY }
    float ndl = dot(wn, uLight) + bias;
    float sh = shadowAt(vWP, wn);
    float lit = aa(uThr, ndl) * sh;
    vec3 c = mix(shade*uShd, base*uLit, lit);
    // deep "beta" shadow for faces turned well away from light
    float deep = aa(.62, -ndl) ;
    c = mix(c, c*vec3(.72,.70,.82), deep*.8);
    // hard metallic highlight streaks painted on the cel
    float hl = dot(n, normalize(vec3(-.42,.38,.82)));
    float jag = (abs(fract(vOP.y*.55+vOP.x*.2)-.5)-.25)*.035;
    float h2 = dot(n, normalize(vec3(-.10,.12,.98)));
    float streak = aa(.925 + jag, hl) * (1.-aa(.952 - jag, h2)) * (1.-aa(.988, hl)*.0);
    c = mix(c, hi*uLit, streak*uHiAmt*mix(.35,1.,lit));
    c = mix(c, base, clamp(emis,0.,1.)); c *= 1. + max(emis-1.,0.);
    float f = smoothstep(uFogR.x, uFogR.y, vVD)*uFogMax; c = mix(c, uFog, f);
    c = mix(c, uFlashCol, uFlash);
    gl_FragColor = vec4(c, uPaint);
    gInfo = vec4(n.xy*.5+.5, idk/2048., line*(1.-f*.7));
  }`;

const mats = [];
function mk(frag, o, defs = {}) {
  const u = {
    ...G,
    uColor: { value: new THREE.Color(o.color ?? 0xffffff) },
    uShade: { value: new THREE.Color(o.shade ?? 0x777788) },
    uHi: { value: new THREE.Color(o.hi ?? 0xffffff) },
    uHiAmt: { value: o.hiAmt ?? 0 },
    uLine: { value: o.line ?? 1 },
    uPaint: { value: o.paint ?? 0 },
    uEmis: { value: o.emis ?? 0 },
    uThr: { value: o.thr ?? 0.12 },
    uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 1, 1) },
    uId: { value: o.id ?? newId() },
    uCut: { value: 0 },
    uUvScroll: { value: new THREE.Vector2() }, uUvScale: { value: new THREE.Vector2(1, 1) },
    ...(o.uniforms || {}),
  };
  const defines = { ...defs, ...(o.defines || {}) };
  if (o.map) { defines.USE_MAP = 1; u.uMap = { value: o.map }; }
  const m = new THREE.ShaderMaterial({
    uniforms: u, defines, side: o.side ?? THREE.FrontSide, vertexColors: !!o.vertexColors,
    vertexShader: VERT.replace('VERT_DECL', o.vertDecl || '').replace('VERT_BODY', o.vertBody || ''),
    fragmentShader: frag.replace('FRAG_DECL', o.fragDecl || '').replace('FRAG_BODY', o.fragBody || ''),
  });
  m.userData.cel = true;
  mats.push(m);
  return m;
}

/** Flat cel paint: two tones + hard highlight. */
export const cel = (o) => mk(CEL_FRAG, o);

/** Gouache background paint: soft brush-broken shading, picked up by the painterly filter. */
export const gouache = (o) => mk(CEL_FRAG, {
  line: 0, paint: 1, thr: 0.05, ...o,
  fragBody: `
    vec2 bp = abs(wn.y) > .6 ? vWP.xz : vec2(vWP.x+vWP.z, vWP.y);
    float br = fbm(bp*uBrush*vec2(.6,2.2)) ;
    float br2 = fbm(bp*uBrush*.23+9.);
    bias = (br-.5)*uBreak;
    vec3 tv = vec3(1.) + (br-.5)*uVar + (br2-.5)*uVar*1.3*vec3(1.1,.95,.8);
    base *= tv; shade *= tv;
    ${o.fragBody || ''}
  `,
  fragDecl: `uniform float uBrush, uBreak, uVar; ${o.fragDecl || ''}`,
  uniforms: { uBrush: { value: o.brush ?? 0.5 }, uBreak: { value: o.brk ?? 0.25 }, uVar: { value: o.vari ?? 0.28 }, ...(o.uniforms || {}) },
});

/** Unlit painted picture (matte paintings, skies). */
export const matte = (o) => {
  const m = mk(/* glsl */`${COMMON}
    uniform sampler2D uMap; uniform float uAlphaCut; uniform vec3 uMul;
    void main(){ vec4 t = texture2D(uMap, vUv); if(t.a < uAlphaCut) discard;
      float f = smoothstep(uFogR.x, uFogR.y, vVD)*uFogMax*uEmis;
      gl_FragColor = vec4(mix(t.rgb*uMul, uFog, f), uPaint); gInfo = vec4(.5,.5,uId2/2048.,uLine); }
    `.replace('uniform sampler2D uMap;', 'uniform sampler2D uMap; uniform float uId2;'), {
    line: 0, paint: 0, ...o, defines: {}, map: undefined,
    uniforms: { uMap: { value: o.map }, uAlphaCut: { value: o.cut ?? 0.0 }, uMul: { value: new THREE.Color(o.mul ?? 0xffffff) }, uId2: { value: 1 }, ...(o.uniforms || {}) },
  });
  if (o.sky) { m.depthWrite = false; m.depthTest = false; }
  return m;
};

/** Fully custom opaque surface that still participates in ink + gouache. `body` sets c, line, paint, n. */
export const custom = (o) => mk(/* glsl */`${COMMON}
  ${o.decl || ''}
  void main(){ vec3 n = normalize(vN), wn = normalize(vWN);
    #ifdef DOUBLE_SIDED
      if(!gl_FrontFacing){ n=-n; wn=-wn; }
    #endif
    vec3 c = uColor; float line = uLine, paint = uPaint, idk = vId;
    { ${o.body} }
    float f = smoothstep(uFogR.x, uFogR.y, vVD)*uFogMax; c = mix(c, uFog, f);
    gl_FragColor = vec4(c, paint); gInfo = vec4(n.xy*.5+.5, idk/2048., line*(1.-f*.7)); }`, o);

// ---- transparent FX layer (drawn after inking, onto the composited cel) ----
const FX_V = /* glsl */`
  varying vec2 vUv; varying vec3 vWP; varying vec3 vN; varying float vVD; varying vec4 vCol4; varying vec3 vOP;
  attribute vec4 aCol;
  uniform float uTime; uniform vec2 uRes;
  FX_VDECL
  void main(){ vUv = uv; vec3 p = position; vec3 nn = normal; vCol4 = vec4(1.);
    #ifdef HAS_ACOL
      vCol4 = aCol;
    #endif
    mat4 mm = modelMatrix;
    #ifdef USE_INSTANCING
      mm = modelMatrix * instanceMatrix;
    #endif
    FX_VBODY
    vOP = p;
    vec4 wp = mm * vec4(p,1.); vWP = wp.xyz; vN = normalize(mat3(viewMatrix)*mat3(mm)*nn);
    #ifdef BILLBOARD
      vec4 mv = viewMatrix * mm * vec4(0.,0.,0.,1.);
      vec2 sc = vec2(length(mm[0].xyz), length(mm[1].xyz));
      mv.xy += p.xy * sc;
    #else
      vec4 mv = viewMatrix * wp;
    #endif
    vVD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const FX_F = /* glsl */`
  varying vec2 vUv; varying vec3 vWP; varying vec3 vN; varying float vVD; varying vec4 vCol4; varying vec3 vOP;
  uniform sampler2D uDepth; uniform vec2 uRes; uniform float uTime, uAlpha; uniform vec3 uColor, uColor2;
  float h21(vec2 p){ p = fract(mod(p,289.)*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
  FX_DECL
  void main(){
    #ifndef NO_DEPTH
      if(gl_FragCoord.z > texture2D(uDepth, gl_FragCoord.xy/uRes).r) discard;
    #endif
    vec4 o = vec4(uColor, uAlpha) * vCol4;
    FX_BODY
    gl_FragColor = o; }`;
export const fx = (o) => {
  const defines = { ...(o.defines || {}) };
  if (o.noDepth) defines.NO_DEPTH = 1;
  if (o.billboard) defines.BILLBOARD = 1;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(o.color ?? 0xffffff) }, uColor2: { value: new THREE.Color(o.color2 ?? 0xffffff) }, uAlpha: { value: o.alpha ?? 1 }, ...(o.uniforms || {}) },
    defines, transparent: true, depthTest: false, depthWrite: false, side: o.side ?? THREE.DoubleSide,
    blending: o.add === false ? THREE.NormalBlending : THREE.CustomBlending,
    vertexShader: FX_V.replace('FX_VDECL', o.vdecl || '').replace('FX_VBODY', o.vbody || ''),
    fragmentShader: FX_F.replace('FX_DECL', o.decl || '').replace('FX_BODY', o.body || ''),
  });
  if (o.add !== false) { m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendEquation = THREE.AddEquation; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
  return m;
};
