// Render pipeline: cel G-buffer -> gouache background filter -> ink lines -> backlit glow -> film grade
import * as THREE from '../../lib/three.module.js';
THREE.ColorManagement.enabled = false;

export const canvas = document.getElementById('gl');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.info.autoReset = false;

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 4000);
scene.add(camera);

export const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0012;
sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);
/** Aim the key light. dir = direction TO the light; the shadow box is centred on `at`. */
export function setSun(dir, at = [0, 8, 0], size = 26) {
  const d = new THREE.Vector3(...dir).normalize();
  U.uSun.value.copy(d);
  sun.target.position.set(...at); sun.target.updateMatrixWorld();
  sun.position.set(...at).addScaledVector(d, 90); sun.updateMatrixWorld();
  const c = sun.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 200; c.updateProjectionMatrix();
}

// ---- uniforms shared by every material -------------------------------------------------
export const U = {
  uT: { value: 0 }, uT12: { value: 0 },
  uSun: { value: new THREE.Vector3(.4, .7, .6).normalize() },
  uShade: { value: new THREE.Color(0.52, 0.47, 0.68) },
  uLit: { value: new THREE.Color(1, 1, 1) },
  uRim: { value: new THREE.Color(0, 0, 0) },
  uFogCol: { value: new THREE.Color(0.6, 0.7, 0.85) },
  uFog: { value: new THREE.Vector2(200, 1500) },
  uFogMax: { value: 0.8 },
};

const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}
`;
export { NOISE };

// ---- cel paint material ----------------------------------------------------------------
const TOON_V = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
in vec3 color; in vec4 aMat;
out vec3 vC; out vec4 vM; out vec3 vN; out vec3 vWN; out vec3 vV; out float vZ; out vec3 vW; out vec3 vO;
#ifdef BLAST
uniform float uT12; uniform float uAge; uniform float uSeed;
float hh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
#endif
void main(){
  vC=color; vM=aMat; vO=position;
  vec3 objectNormal=normal; vec3 transformed=position;
  #ifdef BLAST
    float n=vn3(position*2.2+uSeed+vec3(0.,-uAge*1.6,0.))*.7+vn3(position*4.7+uSeed*2.)*.3;
    transformed+=normal*(n-.42)*.75; vO=position+n;
  #endif
  vec4 worldPosition=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    worldPosition=instanceMatrix*worldPosition; objectNormal=mat3(instanceMatrix)*objectNormal;
    #ifdef USE_INSTANCING_COLOR
      vC*=instanceColor;
    #endif
    vM.x+=fract(float(gl_InstanceID)*.6180)*.09*sign(vM.x);
  #endif
  worldPosition=modelMatrix*worldPosition;
  vec3 transformedNormal=normalize(normalMatrix*objectNormal);
  vec4 mvPosition=viewMatrix*worldPosition;
  gl_Position=projectionMatrix*mvPosition;
  vN=transformedNormal; vWN=normalize(mat3(modelMatrix)*objectNormal); vV=-mvPosition.xyz; vZ=-mvPosition.z; vW=worldPosition.xyz;
  #include <shadowmap_vertex>
}`;
const TOON_F = /* glsl */`
#include <common>
#include <packing>
uniform bool receiveShadow;
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
in vec3 vC; in vec4 vM; in vec3 vN; in vec3 vWN; in vec3 vV; in float vZ; in vec3 vW; in vec3 vO;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform vec3 uSun,uShade,uLit,uRim,uFogCol; uniform vec2 uFog; uniform float uFogMax,uT,uT12;
uniform vec4 uFlash; uniform float uPower; uniform vec4 uHeat; uniform float uClip; uniform vec3 uClipC; uniform float uSil;
${NOISE}
#ifdef BLAST
uniform float uAge; uniform vec4 uDust;
#endif
#ifdef MAPPED
uniform sampler2D map; in vec2 vUv;
#endif
void main(){
  vec3 N=normalize(vWN); if(!gl_FrontFacing) N=-N;
  vec3 V=normalize(cameraPosition-vW);
  float sh=getShadowMask();
  float ndl=dot(N,uSun);
  float lit=smoothstep(.06,.085,ndl)*sh;
  vec3 base=vC; float kind=vM.w;
  vec3 shade=base*uShade;
  // cel colourists pick a richer hue for shadow, not just a darker one
  float mx=max(base.r,max(base.g,base.b)), mn=min(base.r,min(base.g,base.b)); 
  shade=mix(vec3(dot(shade,vec3(.33))),shade,1.0+.35*step(.12,mx-mn));
  vec3 c=mix(max(shade,0.),base*uLit,lit);
  if(kind<.5){
    // second, deeper shadow cel on faces that look right away from the light
    c=mix(c,c*vec3(.72,.70,.80),(1.-smoothstep(-.52,-.49,ndl)));
    vec3 H=normalize(uSun+V); float g=vM.y;
    float sp=step(1.-g*.075,dot(N,H))*lit;
    c=mix(c,mix(base,vec3(1.,.99,.95),.78),sp*step(.05,g));
    // reflected band that sells painted metal
    float bd=dot(N,normalize(vec3(-uSun.x,.25,uSun.z)+V));
    c=mix(c,mix(base,vec3(.75,.85,1.),.38),step(.05,g)*g*smoothstep(.90,.915,bd)*(1.-smoothstep(.955,.965,bd))*.75);
    float rim=smoothstep(.66,.70,1.-max(dot(N,V),0.))*step(.0,dot(N,normalize(vec3(-uSun.x,.6,-uSun.z)))) ;
    c+=uRim*rim;
  }
  float em=vM.z;
  #ifdef BLAST
    // hand-painted fireball: white core, yellow, orange, red, soot
    float f=vO.y*.0+dot(N,normalize(vec3(.2,.9,.3)))*.35+dot(N,V)*.75-uAge*1.25+.25;
    vec3 b=vec3(.34,.24,.30); em=0.;
    b=mix(b,vec3(.56,.42,.42),step(.0,dot(N,uSun)));
    if(f>-.30){b=vec3(.62,.12,.09);em=.25;} if(f>-.05){b=vec3(.95,.32,.07);em=.5;} if(f>.22){b=vec3(1.,.70,.12);em=.75;} if(f>.55){b=vec3(1.,.97,.72);em=1.;}
    if(uDust.a>0.){ b=mix(uDust.rgb*vec3(.55,.5,.62),uDust.rgb,step(-.05,dot(N,uSun))); b=mix(b,uDust.rgb*1.14,step(.5,dot(N,uSun))); em=0.; }
    c=b; if(vn(vO.xy*2.3+7.)+vn(vO.zy*2.9)*.5<uAge*2.1-.95) discard;
  #else
    if(em>0.){ float p=uPower; c=mix(shade*.55,base,p); em*=p; }
  #endif
  #ifdef WINDOWS
    // painted windows on buildings
    if(abs(N.y)<.5){
      vec2 q=vec2(abs(N.x)>abs(N.z)?vW.z:vW.x,vW.y); vec2 cs=vec2(.62,.95); vec2 i=floor(q/cs),f=fract(q/cs);
      float bid=h11(floor(vM.x*97.)+3.);
      float w=step(.16,f.x)*step(f.x,.84)*step(.28,f.y)*step(f.y,.80);
      if(bid>.6) w=step(.30,f.y)*step(f.y,.74);
      float r=h21(i+bid*77.);
      vec3 wc=mix(vec3(.17,.22,.34),vec3(.36,.46,.60),r)*mix(vec3(.75,.7,.95),vec3(1.05),lit);
      if(r>.93) {wc=vec3(1.,.86,.5);}
      c=mix(c,wc,w*.85);
    } else c*=.92;
    c*=.93+.14*vn(vW.xz*.7+vW.y*.5);
  #endif
  #ifdef SETTILE
    c*=.9+.2*fbm(vW.xz*.16);
  #endif
  #ifdef MAPPED
    c*=texture(map,vUv).rgb;
  #endif
  // heat glow (rocket punch, wounded armour)
  c=mix(c,uHeat.rgb,uHeat.a*smoothstep(.35,.75,vn(vO.xy*2.+uT12*3.)+uHeat.a*.4)); em=max(em,uHeat.a*.5);
  if(uClip>0.){ float d=vn(vO.xy*1.7)*.8+vn(vO.zy*3.)*.3; if(d<uClip) discard; if(d<uClip+.08){c=vec3(1.,.8,.3);em=1.;} }
  c=mix(c,uFlash.rgb,uFlash.a); em=max(em*(1.-uSil),uFlash.a*.35);
  c=mix(c,vec3(.035,.03,.07),uSil*(1.-step(.5,vM.z)));
  float fg=clamp((length(vV)-uFog.x)/(uFog.y-uFog.x),0.,1.)*uFogMax*(kind>.5?1.:.35);
  c=mix(c,uFogCol,fg);
  o0=vec4(c,em); o1=vec4(normalize(vN).xy*.5+.5,vZ,vM.x);
}`;

let _n = 0;
export function toon(opts = {}) {
  const u = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U,
    uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uPower: { value: 1 }, uHeat: { value: new THREE.Vector4(1, .5, .1, 0) },
    uClip: { value: 0 }, uClipC: { value: new THREE.Color(1, 1, 1) }, uSil: { value: 0 }, uAge: { value: 0 }, uSeed: { value: _n++ * 7.13 }, uDust: { value: new THREE.Vector4(1, 1, 1, 0) },
    ...(opts.map ? { map: { value: opts.map } } : {}),
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: opts.map ? TOON_V.replace('out vec3 vO;', 'out vec3 vO; out vec2 vUv;').replace('vC=color;', 'vC=color; vUv=uv;') : TOON_V,
    fragmentShader: TOON_F, glslVersion: THREE.GLSL3, lights: true,
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
    defines: { ...(opts.blast ? { BLAST: 1 } : {}), ...(opts.windows ? { WINDOWS: 1 } : {}), ...(opts.tile ? { SETTILE: 1 } : {}), ...(opts.map ? { MAPPED: 1 } : {}) },
  });
  return m;
}

// ---- free-form fx material (additive or alpha), leaves the ink buffer untouched --------
export function fxMat(frag, uniforms = {}, { add = true, vert = '', double = true, depth = true, bg = false, head = '' } = {}) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { uT: U.uT, uT12: U.uT12, uA: { value: 1 }, uCol: { value: new THREE.Color(1, 1, 1) }, ...uniforms },
    vertexShader: `out vec2 vUv; out vec3 vN; out vec3 vV; out vec3 vP; uniform float uT,uT12; ${head}
      void main(){vUv=uv;vP=position;vec3 p=position;${vert} vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `in vec2 vUv; in vec3 vN; in vec3 vV; in vec3 vP; uniform float uT,uT12,uA; uniform vec3 uCol; ${head}
      layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${NOISE}
      void main(){ vec3 c=uCol; float a=1.; float em=1.; ${frag} a*=uA; ${bg ? 'o0=vec4(c,em*uA); o1=vec4(.5,.5,3000.,-1.);' : 'o0=vec4(c,clamp(a,0.,1.)); o1=vec4(0.);'} }`,
    transparent: !bg, depthWrite: bg, depthTest: depth, side: double ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (bg) return m;
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendEquationAlpha = THREE.AddEquation;
  if (add === 'cel') { m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ConstantAlphaFactor; m.blendAlpha = .42; m.blendDstAlpha = THREE.OneFactor; m.side = THREE.FrontSide; }
  else if (add) { m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor; }
  else { m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; }
  return m;
}

// ---- backdrop: a screen-space painting behind everything ------------------------------
export const backdrop = (() => {
  const u = { uMode: { value: 0 }, uA1: { value: new THREE.Color(.1, .2, .5) }, uB1: { value: new THREE.Color(.5, .7, 1) }, uC1: { value: new THREE.Color(1, 1, 1) }, uCen: { value: new THREE.Vector2(.5, .5) }, uSp: { value: 1 }, uAng: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...u, uT: U.uT, uT12: U.uT12 }, depthTest: false, depthWrite: false,
    vertexShader: `out vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy*2.,.9999,1.);}`,
    fragmentShader: `in vec2 vUv; uniform float uMode,uT,uT12,uSp,uAng; uniform vec3 uA1,uB1,uC1; uniform vec2 uCen;
      layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${NOISE}
      void main(){ vec2 p=vUv; float em=0.; vec3 c; float id=-1.;
        vec2 q=(p-uCen)*vec2(1.777,1.);
        if(uMode<1.5){ // 1: speed streaks
          float ca=cos(uAng),sa=sin(uAng); vec2 r=mat2(ca,sa,-sa,ca)*q;
          float n=vn(vec2(r.x*.7-uT*uSp*3.,r.y*34.))*.5+vn(vec2(r.x*.3-uT*uSp*5.,r.y*90.))*.5;
          float k=smoothstep(-.6,.6,r.y+.15*sin(r.x*2.));
          c=mix(uA1,uB1,floor((n*.75+k*.35)*5.)/4.); float w=step(.73,vn(vec2(r.x*.5-uT*uSp*6.,r.y*60.+3.)));
          c=mix(c,uC1,w*.85); em=w*.25;
        } else if(uMode<2.5){ // 2: radial burst
          float a=atan(q.y,q.x),d=length(q); float n=vn(vec2(a*22.,floor(uT*12.)*3.1))*.6+vn(vec2(a*70.,floor(uT*12.)*1.7))*.4;
          c=mix(uA1,uB1,smoothstep(.3,.7,n)*smoothstep(0.02,.5,d)); float w=step(.66,n)*smoothstep(.18,.5,d);
          c=mix(c,uC1,w); c=mix(uC1,c,smoothstep(.0,.3+.05*sin(uT*30.),d)); em=(1.-smoothstep(0.,.35,d))*.7;
        } else if(uMode<3.5){ // 3: swirling energy
          float d=length(q),a=atan(q.y,q.x)+d*2.5-uT*uSp; vec2 sp=vec2(cos(a),sin(a)); float n=fbm(sp*2.3+vec2(d*5.-uT*uSp*2.,d*2.));
          float n2=fbm(sp*4.2+4.+vec2(d*8.-uT*uSp*3.,d*3.));
          c=mix(uA1,uB1,smoothstep(.3,.55,n)); c=mix(c,uC1,smoothstep(.56,.62,n2)); em=smoothstep(.56,.62,n2)*.6;
        } else { // 4: vertical painted gradient
          float n=(fbm(p*vec2(3.,9.))-.5)*.25; c=mix(uA1,uB1,smoothstep(0.,1.,p.y+n)); c=mix(c,uC1,smoothstep(.75,1.1,p.y+n));
        }
        o0=vec4(c,em); o1=vec4(.5,.5,3000.,id);}`,
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.frustumCulled = false; q.renderOrder = -100; q.visible = false; scene.add(q);
  return {
    mesh: q, u,
    set(mode, a, b, c, o = {}) { q.visible = mode > 0; u.uMode.value = mode; if (a != null) u.uA1.value.set(a); if (b != null) u.uB1.value.set(b); if (c != null) u.uC1.value.set(c); u.uSp.value = o.speed ?? 1; u.uAng.value = o.angle ?? 0; u.uCen.value.set(...(o.center || [.5, .5])); },
    off() { q.visible = false; },
  };
})();

// ---- post ------------------------------------------------------------------------------
const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
const post = (frag, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, depthTest: false, depthWrite: false, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'in vec2 vUv; out vec4 o; ' + NOISE + frag });
const run = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

let gb, rtP, rtB1, rtB1b, rtB2, rtB2b;
export const size = { w: 1920, h: 1080 };
const PAINT = post(/* glsl */`
uniform sampler2D tC,tG; uniform vec2 px;
void main(){
  float g=texture(tG,vUv).w; if(g>=0.){o=vec4(texture(tC,vUv).rgb,0.);return;}
  float an=vn(vUv*vec2(16.,9.)*.9)*6.283; float ca=cos(an),sa=sin(an); mat2 R=mat2(ca,sa,-sa,ca);
  vec3 m[4]; vec3 s[4]; float w[4]; for(int i=0;i<4;i++){m[i]=vec3(0.);s[i]=vec3(0.);w[i]=1e-4;}
  for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){
    vec2 of=R*(vec2(x,y)*vec2(1.35,.8)); vec2 uv=vUv+of*px; vec3 c=texture(tC,uv).rgb; float k=texture(tG,uv).w<0.?1.:.0001;
    vec3 c2=c*c;
    if(x<=0&&y<=0){m[0]+=c*k;s[0]+=c2*k;w[0]+=k;} if(x>=0&&y<=0){m[1]+=c*k;s[1]+=c2*k;w[1]+=k;}
    if(x<=0&&y>=0){m[2]+=c*k;s[2]+=c2*k;w[2]+=k;} if(x>=0&&y>=0){m[3]+=c*k;s[3]+=c2*k;w[3]+=k;}
  }
  float best=1e9; vec3 r=vec3(0.); for(int i=0;i<4;i++){vec3 a=m[i]/w[i]; float v=dot(abs(s[i]/w[i]-a*a),vec3(1.)); if(v<best){best=v;r=a;}}
  o=vec4(r,1.);
}`, { tC: { value: null }, tG: { value: null }, px: { value: new THREE.Vector2() } });
const BRIGHT = post(`uniform sampler2D tC; uniform vec2 px; void main(){vec3 s=vec3(0.);for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec4 c=texture(tC,vUv+(vec2(x,y)-.5)*px);c=min(c,vec4(1.15,1.15,1.15,.9));s+=c.rgb*c.a+max(c.rgb-1.05,0.)*.4;}o=vec4(s/16.,1.);}`, { tC: { value: null }, px: { value: new THREE.Vector2() } });
const BLUR = post(`uniform sampler2D tC; uniform vec2 d; void main(){vec3 s=vec3(0.);float w=0.;for(int i=-8;i<=8;i++){float k=exp(-float(i*i)/26.);s+=texture(tC,vUv+d*float(i)).rgb*k;w+=k;}o=vec4(s/w,1.);}`, { tC: { value: null }, d: { value: new THREE.Vector2() } });

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
export const F = { // film controls, animated by scenes
  tC: { value: null }, tG: { value: null }, tP: { value: null }, tB1: { value: null }, tB2: { value: null }, tO: { value: blank },
  res: { value: new THREE.Vector2(1920, 1080) }, uT: U.uT, uT12: U.uT12,
  uOv: { value: 0 }, uOvUnder: { value: 0 },
  uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uFade: { value: new THREE.Vector4(0, 0, 0, 1) },
  uNeg: { value: 0 }, uMono: { value: 0 }, uMonoA: { value: new THREE.Color(0, 0, 0) }, uMonoB: { value: new THREE.Color(1, 1, 1) },
  uLines: { value: new THREE.Vector4(0, .5, .5, .35) }, uLineC: { value: new THREE.Color(1, 1, 1) },
  uShake: { value: new THREE.Vector2() }, uTint: { value: new THREE.Color(1, 1, 1) }, uSat: { value: 1 }, uInk: { value: 1 }, uBloom: { value: 1 },
  uZoom: { value: 0 }, uIris: { value: new THREE.Vector3(.5, .5, 3) }, uPaint: { value: 1 }, uGrain: { value: 1 }, uWave: { value: 0 },
};
const FINAL = post(/* glsl */`
uniform sampler2D tC,tG,tP,tB1,tB2,tO; uniform vec2 res,uShake; uniform float uT,uT12,uOv,uNeg,uMono,uSat,uInk,uBloom,uZoom,uPaint,uGrain,uWave;
uniform vec4 uFlash,uFade,uLines; uniform vec3 uLineC,uTint,uMonoA,uMonoB,uIris;
void main(){
  float fr=floor(uT*12.); 
  vec2 weave=vec2(h11(fr)-.5,h11(fr+9.)-.5)*.0007;            // gate weave
  vec2 uv=vUv+weave+uShake; uv=clamp(uv,.001,.999);
  if(uWave>0.) uv.x+=sin(uv.y*40.+uT*20.)*.006*uWave;
  float k=res.y/1080.;
  // --- ink
  vec2 bo=(vec2(vn(uv*90.+fr*3.),vn(uv*90.+40.+fr*3.))-.5)*.9*k/res;     // line boil
  vec2 u2=uv+bo; vec4 g=texture(tG,u2);
  float r=1.15*k*clamp(60./max(g.z,1.),.62,1.35); vec2 e=r/res;
  float ink=0.;
  for(int i=0;i<4;i++){ vec2 so=(i==0?vec2(.375,.125):i==1?vec2(-.125,.375):i==2?vec2(-.375,-.125):vec2(.125,-.375))*1.15/res; vec2 u3=u2+so; g=texture(tG,u3);
  vec4 a=texture(tG,u3+vec2(e.x,0.)),b=texture(tG,u3-vec2(e.x,0.)),c=texture(tG,u3+vec2(0.,e.y)),d=texture(tG,u3-vec2(0.,e.y));
  float cel=step(0.,max(max(max(g.w,a.w),max(b.w,c.w)),d.w));
  float ide=max(max(abs(a.w-g.w),abs(b.w-g.w)),max(abs(c.w-g.w),abs(d.w-g.w)));
  float mz=min(min(min(a.z,b.z),min(c.z,d.z)),g.z);
  float ze=(abs(a.z+b.z-2.*g.z)+abs(c.z+d.z-2.*g.z))/max(mz,.1);
  float ne=length(a.xy-b.xy)+length(c.xy-d.xy);
  float ik=max(smoothstep(.003,.012,ide),smoothstep(.02,.05,ze));
  ik=max(ik,smoothstep(.34,.56,ne)*.85*step(0.,g.w));
  ink+=ik*(cel+(1.-cel)*.42*smoothstep(420.,60.,mz))*.25; }
  // --- colour
  vec4 col=texture(tC,uv); float bgm=1.-step(0.,texture(tG,uv).w);
  if(uZoom>0.){vec3 z=vec3(0.);for(int i=0;i<10;i++)z+=texture(tC,mix(uv,uLines.yz,float(i)/10.*uZoom)).rgb;col.rgb=mix(col.rgb,z/10.,.8);}
  vec2 hp=1./res; vec4 pt=(texture(tP,uv+hp)+texture(tP,uv-hp)+texture(tP,uv+vec2(hp.x,-hp.y))+texture(tP,uv+vec2(-hp.x,hp.y)))*.25; if(uZoom<=0.) col.rgb=mix(col.rgb,pt.rgb,bgm*uPaint*pt.a);
  // cel sheet casts a faint shadow on the painted background
  float cs=step(0.,texture(tG,uv+vec2(-3.5,4.5)*k/res).w)*bgm; col.rgb*=1.-.13*cs*uPaint;
  // paper tooth on paintings
  col.rgb*=1.+bgm*uPaint*(vn(uv*res/k*.33)-.5)*.055;
  col.rgb=mix(col.rgb,vec3(.055,.04,.075),clamp(ink*uInk,0.,1.)*.93*(1.-smoothstep(.24,.62,col.a)));
  vec3 bl=texture(tB1,uv).rgb*.75+texture(tB2,uv).rgb*.95; bl*=uBloom;
  col.rgb=1.-(1.-clamp(col.rgb,0.,1.))*(1.-clamp(bl,0.,1.));
  // --- focus lines
  if(uLines.x>0.){ vec2 q=(uv-uLines.yz)*vec2(1.777,1.); float an=atan(q.y,q.x)/6.2832,dd=length(q);
    float n=0.; for(int i=0;i<2;i++){float N=i==0?150.:260.; float ce=floor(an*N+N),f=fract(an*N+N); float h=h21(vec2(ce,fr+float(i)*50.)); float st=uLines.w+h*.5; float w=smoothstep(st,st+.55,dd)*.5; n=max(n,step(.45,h)*step(abs(f-.5),w));}
    col.rgb=mix(col.rgb,uLineC,n*uLines.x); }
  // --- drawn overlay cel
  if(uOv>0.){ vec4 ov=texture(tO,vUv+weave+uShake*.6); col.rgb=col.rgb*(1.-ov.a*uOv)+ov.rgb*uOv; }
  if(uMono>0.){ float l=dot(col.rgb,vec3(.3,.55,.15)); l=smoothstep(.36,.42,l+ (vn(uv*res/k*.25)-.5)*.1); col.rgb=mix(col.rgb,mix(uMonoA,uMonoB,l),uMono); }
  col.rgb=mix(col.rgb,1.-col.rgb,uNeg);
  // --- 1970s print: lifted blacks, warm highlights, cool-green shadows
  vec3 x=clamp(col.rgb,0.,1.); float L=dot(x,vec3(.299,.587,.114));
  x=mix(vec3(L),x,1.06*uSat); x=x*uTint;
  x=mix(x,x*x*(3.-2.*x),.28);
  x=mix(vec3(.028,.030,.055),vec3(1.,.985,.935),x);
  x+=vec3(.012,.004,-.012)*L;
  vec2 v=(vUv-.5)*vec2(1.1,1.); x*=1.-dot(v,v)*.42;
  float gr=h21(floor(vUv*res/(k*1.5))+fr*17.3)-.5; float gr2=vn(vUv*res/(k*3.)+fr*31.)-.5;
  x+=(gr*.045+gr2*.035)*uGrain*(1.-L*.45);
  // dust and hairs
  vec2 dp=vec2(h11(fr*1.7),h11(fr*2.3)); float du=length((vUv-dp)*vec2(1.777,1.)); if(h11(fr*5.1)>.86) x=mix(x,vec3(.93),smoothstep(.0035,.0015,du*(1.+vn(vUv*300.)))*.7*uGrain);
  x=mix(x,uFlash.rgb,uFlash.a); 
  float ir=length((vUv-uIris.xy)*vec2(1.777,1.)); x*=1.-smoothstep(uIris.z,uIris.z+.004,ir);
  x=mix(x,uFade.rgb,uFade.a);
  o=vec4(x,1.);
}`, F);

export const quality = { scale: 1, maxH: 1080 };
export function resize() {
  const W = innerWidth, H = innerHeight; let w = W, h = W * 9 / 16; if (h > H) { h = H; w = H * 16 / 9; }
  const st = document.getElementById('stage'); st.style.width = w + 'px'; st.style.height = h + 'px'; st.style.setProperty('--u', h / 1080 + 'px');
  const dpr = Math.min(devicePixelRatio || 1, 2); let ph = Math.min(quality.maxH, Math.round(h * dpr)) * quality.scale; ph = Math.round(ph / 8) * 8; const pw = Math.round(ph * 16 / 9);
  size.w = pw; size.h = ph; renderer.setPixelRatio(1); renderer.setSize(pw, ph, false);
  [gb, rtP, rtB1, rtB1b, rtB2, rtB2b].forEach(r => r && r.dispose());
  gb = RT(pw, ph, { count: 2, samples: 4, depthBuffer: true });
  rtP = RT(pw >> 1, ph >> 1); rtB1 = RT(pw >> 2, ph >> 2); rtB1b = RT(pw >> 2, ph >> 2); rtB2 = RT(pw >> 4, ph >> 4); rtB2b = RT(pw >> 4, ph >> 4);
  F.res.value.set(pw, ph);
}
resize(); addEventListener('resize', resize);

const _cc = new THREE.Color(0, 0, 0);
export function render() {
  renderer.info.reset();
  renderer.setRenderTarget(gb); renderer.setClearColor(_cc, 0); renderer.clear(); renderer.render(scene, camera);
  const [c, g] = gb.textures;
  if (F.uPaint.value > 0) { PAINT.uniforms.tC.value = c; PAINT.uniforms.tG.value = g; PAINT.uniforms.px.value.set(2 / size.w, 2 / size.h).multiplyScalar(size.h / 1080 * .95 + .05); run(PAINT, rtP); }
  BRIGHT.uniforms.tC.value = c; BRIGHT.uniforms.px.value.set(1 / size.w, 1 / size.h); run(BRIGHT, rtB1);
  const bl = (src, dst, x, y) => { BLUR.uniforms.tC.value = src.texture; BLUR.uniforms.d.value.set(x, y); run(BLUR, dst); };
  bl(rtB1, rtB1b, 1 / rtB1.width, 0); bl(rtB1b, rtB1, 0, 1 / rtB1.height);
  bl(rtB1, rtB2, 1 / rtB2.width, 0); bl(rtB2, rtB2b, 0, 1 / rtB2.height);
  F.tC.value = c; F.tG.value = g; F.tP.value = rtP.texture; F.tB1.value = rtB1.texture; F.tB2.value = rtB2b.texture;
  run(FINAL, null);
}
export { THREE };
