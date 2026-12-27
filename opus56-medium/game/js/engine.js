// Rendering core: cel-paint shading, ink lines, back-lit glow, film print.
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;
export { THREE };

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const ease = {
  lin: t => t, in: t => t * t, in3: t => t * t * t, out: t => 1 - (1 - t) * (1 - t), out3: t => 1 - (1 - t) ** 3,
  out5: t => 1 - (1 - t) ** 5, io: t => t * t * (3 - 2 * t), io3: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2,
  back: t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, snap: t => 1 - Math.pow(2, -10 * t),
};

// ---- uniforms shared by every painted material ----
export const GU = {
  uSun: { value: V3(.5, .7, .5).normalize() },
  uTint: { value: new THREE.Color(1, 1, 1) },
  uShTint: { value: new THREE.Color(1, 1, 1) },
  uFogCol: { value: new THREE.Color(0xbfd4e6) },
  uFog: { value: new THREE.Vector2(120, 900) },
  uTime: { value: 0 }, uTick: { value: 0 },
  uRimCol: { value: new THREE.Color(0, 0, 0) },
  uFlashCol: { value: new THREE.Color(1, 1, 1) },
};
const NOISE = `
float hash1(float n){return fract(sin(n)*43758.5453);}
float hash2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;
export const GLSL_NOISE = NOISE;

const toonVS = `
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vN; varying vec3 vW; varying vec3 vO; varying vec3 vNv; varying float vD; varying vec3 vCol; varying float vIdv; varying vec3 vScl; varying vec3 vOn;
attribute float aId;
attribute vec3 aCol;
void main(){
  vec3 p=position; vec3 nn=normal; vIdv=0.; vCol=vec3(1.); vScl=vec3(1.);
  mat4 mm=modelMatrix;
  #ifdef USE_INSTANCING
    mm=modelMatrix*instanceMatrix; vIdv=float(gl_InstanceID%37)*1.;
    vScl=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    #ifdef USE_INSTANCING_COLOR
      vCol=instanceColor;
    #endif
  #endif
  #ifdef VCOL
    vCol=aCol; vIdv=aId;
  #endif
  vec4 worldPosition=mm*vec4(p,1.);
  mat3 m3=mat3(mm);
  vec3 wn=normalize(vec3(dot(vec3(m3[0].x,m3[1].x,m3[2].x)/vec3(dot(m3[0],m3[0]),dot(m3[1],m3[1]),dot(m3[2],m3[2])),nn),
    dot(vec3(m3[0].y,m3[1].y,m3[2].y)/vec3(dot(m3[0],m3[0]),dot(m3[1],m3[1]),dot(m3[2],m3[2])),nn),
    dot(vec3(m3[0].z,m3[1].z,m3[2].z)/vec3(dot(m3[0],m3[0]),dot(m3[1],m3[1]),dot(m3[2],m3[2])),nn)));
  vN=wn; vW=worldPosition.xyz; vO=p*vScl; vOn=nn; vNv=mat3(viewMatrix)*wn;
  vec4 mv=viewMatrix*worldPosition; vD=-mv.z;
  vec3 transformedNormal=vNv;
  #include <shadowmap_vertex>
  gl_Position=projectionMatrix*mv;
}`;
const toonFS = `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
layout(location=0) out vec4 oC; layout(location=1) out vec4 oG;
varying vec3 vN; varying vec3 vW; varying vec3 vO; varying vec3 vNv; varying float vD; varying vec3 vCol; varying float vIdv; varying vec3 vScl; varying vec3 vOn;
uniform vec3 uSun,uTint,uShTint,uFogCol,uRimCol,uFlashCol; uniform vec2 uFog; uniform float uTime,uTick;
uniform vec3 uBase,uShade,uHi,uGlow; uniform vec4 uCut; uniform float uSoftN; uniform float uGloss,uTh,uId,uPaint,uDeep,uInk,uFlash,uFogK;
${NOISE}
CUSTOM_PARS
void main(){
  float cutD=1.; if(dot(uCut.xyz,uCut.xyz)>.01){cutD=dot(vW,uCut.xyz)+uCut.w; if(cutD<0.) discard;}
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 V=normalize(cameraPosition-vW);
  vec3 base=uBase*vCol, shade=uShade*vCol, glow=uGlow; float extraId=0.; float th=uTh;
  CUSTOM_MAIN
  float pn=0.;
  if(uPaint>0.){ // gouache background paint: soft uneven brushing
    vec2 q=abs(N.y)>.6?vW.xz:(abs(N.x)>.6?vW.zy:vW.xy);
    pn=(fbm(q*.35*vec2(1.,.6))-.5)+.45*(vn(q*2.6*vec2(.5,2.))-.5);
    base*=1.+pn*uPaint; shade*=1.+pn*uPaint*1.2;
  }
  float ndl=dot(N,uSun);
  float w=fwidth(ndl)*.7+.002;
  float lit=smoothstep(th-w,th+w,ndl+pn*uPaint*.4);
  lit*=smoothstep(.42,.58,getShadowMask());
  vec3 col=mix(shade*uShTint,base*uTint,lit);
  float deep=smoothstep(-.42-w,-.42+w,-ndl-.1)*uDeep;
  col=mix(col,shade*uShTint*.68,deep*(1.-lit));
  if(uGloss>0.){
    vec3 H=normalize(uSun+V); float s=dot(N,H); float sw=fwidth(s)*.7+.0008;
    float t=1.-uGloss*.055;
    float sp=smoothstep(t-sw,t+sw,s)*lit;
    float flt=1.-smoothstep(.0006,.004,length(fwidth(N))/max(length(fwidth(vW)),1e-5)*.02); // flat plates get a diagonal glint, not a white-out
    float q=fract((vO.x*.8+vO.y)*.34+uId*.13); float qw=fwidth(q)+.001; float band=smoothstep(.30-qw,.30,q)*(1.-smoothstep(.42,.42+qw,q))+smoothstep(.48-qw,.48,q)*(1.-smoothstep(.51,.51+qw,q));
    sp*=mix(1.,band,flt);
    col=mix(col,uHi*uTint,sp);
  }
  float fr=1.-max(dot(N,V),0.); float rw=fwidth(fr);
  col+=uRimCol*smoothstep(.66-rw,.66+rw,fr)*max(uDeep,.0)*.9;
  float f=clamp((vD-uFog.x)/(uFog.y-uFog.x),0.,1.)*uFogK; f=1.-pow(1.-f,1.6);
  col=mix(col,uFogCol,f);
  col=mix(col,uFlashCol,uFlash);
  col+=glow;
  if(dot(uCut.xyz,uCut.xyz)>.01){ if(!gl_FrontFacing) col=mix(vec3(1.7,.55,.12),vec3(2.2,1.6,.8),step(.5,vn(vW.xy*3.+uTick))); else if(cutD<.22) col=vec3(2.,1.1,.4); }
  oC=vec4(col,1.);
  float id=uInk>0.?(uId+vIdv+extraId):0.;
  oG=vec4(normalize(vNv).xy*(1.-uSoftN),id,vD);
}`;

let nextId = 3;
const toons = new Set();
export function toon(base, shade, o = {}) {
  base = new THREE.Color(base); shade = shade === undefined || shade === null ? base.clone().multiplyScalar(.55) : new THREE.Color(shade);
  const u = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...GU,
    uBase: { value: base }, uShade: { value: shade }, uHi: { value: new THREE.Color(o.hi ?? 0xffffff) },
    uGlow: { value: new THREE.Color(o.glow ?? 0) }, uGloss: { value: o.gloss ?? 0 }, uTh: { value: o.th ?? .12 },
    uId: { value: o.id ?? (nextId = 3 + (nextId * 7 + 5) % 251) }, uPaint: { value: o.paint ?? 0 }, uDeep: { value: o.deep ?? 0 }, uInk: { value: o.ink ?? 1 },
    uFlash: { value: 0 }, uSoftN: { value: o.softN ?? 0 }, uCut: { value: new THREE.Vector4() }, uFogK: { value: o.fog ?? 1 }, ...(o.uniforms || {}),
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: o.vs ? toonVS.replace('vec4 worldPosition=', o.vs + '\nvec4 worldPosition=').replace('void main', (o.vsPars || '') + '\nvoid main') : toonVS, glslVersion: THREE.GLSL3, lights: true,
    fragmentShader: toonFS.replace('CUSTOM_PARS', o.pars || '').replace('CUSTOM_MAIN', '{' + (o.main || '') + '}'),
    side: o.side ?? THREE.FrontSide, blending: THREE.NoBlending, defines: o.defines || {},
  });
  toons.add(m); m.isToon = true; m.gu = u;
  return m;
}
// unlit HDR "back-lit" material (values >1 bloom)
export function glowMat(color, k = 1.6, o = {}) {
  const u = { uCol: { value: new THREE.Color(color) }, uK: { value: k }, uA: { value: o.a ?? 1 }, ...GU, ...(o.uniforms || {}) };
  const m = new THREE.ShaderMaterial({
    uniforms: u, glslVersion: THREE.GLSL3, transparent: o.transparent ?? true, depthWrite: o.depthWrite ?? false, depthTest: o.depthTest ?? true,
    blending: o.add === false ? THREE.NormalBlending : THREE.AdditiveBlending, side: o.side ?? THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vW; ${o.vsPars || ''}
      void main(){ vUv=uv; vP=position; vec4 q=vec4(position,1.); 
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;
      #endif
      vec4 w=modelMatrix*q; vW=w.xyz; vN=normalize(mat3(viewMatrix)*mat3(modelMatrix)*normal); ${o.vs || ''} gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `layout(location=0) out vec4 oC; layout(location=1) out vec4 oG; varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      uniform vec3 uCol; uniform float uK,uA,uTime,uTick; ${NOISE} ${o.pars || ''}
      void main(){ vec3 col=uCol*uK; float a=uA; ${o.main || ''} oC=vec4(col,a); oG=vec4(0.); }`,
  });
  return m;
}

// ---- renderer & passes ----
const fsq = new THREE.Mesh(new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  .setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)));
fsq.frustumCulled = false;
const fsScene = new THREE.Scene(); fsScene.add(fsq);
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const pass = (fs, u) => new THREE.ShaderMaterial({
  uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, glslVersion: THREE.GLSL3,
  vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `layout(location=0) out vec4 o; varying vec2 vUv;${NOISE}\n` + fs,
});

export class Engine {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = true; r.setPixelRatio(1);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, 16 / 9, .3, 4000);
    this.scene.add(this.cam);
    const L = this.sun = new THREE.DirectionalLight(0xffffff, 1); L.castShadow = true; L.shadow.mapSize.set(2048, 2048);
    L.shadow.bias = -.0006; L.shadow.normalBias = .05; L.shadow.radius = 1; this.scene.add(L, L.target);
    this.shadowBox(26);
    this.sunDir = V3(.5, .7, .5).normalize(); this.shadowCenter = V3(0, 8, 0);
    this.fx = { ink: 1, bloom: 1, film: 1, flash: 0, flashCol: new THREE.Color(1, 1, 1), fade: 0, fadeCol: new THREE.Color(0, 0, 0), harm: 0, neg: 0, tint: new THREE.Color(1, 1, 1), radial: 0, wipe: 0, sat: 1 };
    this.cel = document.createElement('canvas'); this.cel.width = 1600; this.cel.height = 900;
    this.celTex = new THREE.CanvasTexture(this.cel); this.celTex.generateMipmaps = false; this.celTex.minFilter = THREE.LinearFilter; this.celTex.premultiplyAlpha = true; this.celOn = 0;
    this.build();
    this.H = 1080; this.resize(); this.slow = 0;
  }
  shadowBox(s, far = 160) { const c = this.sun.shadow.camera; c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.near = 1; c.far = far; c.updateProjectionMatrix(); this.shadowDist = far * .5; }
  build() {
    const HF = THREE.HalfFloatType;
    this.gb = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: HF, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    
    const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.inkRT = mk(); this.b = [mk(), mk(), mk(), mk(), mk(), mk()];
    this.mInk = pass(`uniform sampler2D tC,tG; uniform vec2 px; uniform float uTick,uInk,uW,uHarm; uniform vec3 uInkCol;
      vec4 G(vec2 u){return texture(tG,u);}
      void main(){
        vec2 bo=(vec2(vn(vUv*vec2(46.,27.)+uTick*7.3),vn(vUv*vec2(46.,27.)+31.+uTick*3.1))-.5)*px*1.5; // line boil
        vec2 u=vUv+bo; vec4 c=G(u);
        vec3 col=texture(tC,vUv).rgb;
        float near=c.w>0.?c.w:9999.;
        float e=0.; float minD=near;
        vec3 nc=vec3(c.xy,sqrt(max(0.,1.-dot(c.xy,c.xy))));
        float thick=mix(.75,1.3,vn(vUv*vec2(19.,13.)+4.));
        for(int i=0;i<8;i++){ float a=float(i)*.785398; vec2 d=vec2(cos(a),sin(a));
          vec4 s=G(u+d*px*uW*thick); float sd=s.w>0.?s.w:9999.; minD=min(minD,s.z>0.?sd:9999.);
          bool any=c.z>0.||s.z>0.;
          if(!any) continue;
          float dz=abs(sd-near)/min(sd,near);
          float ed=smoothstep(.035,.07,dz)*((c.z>0.&&s.z>0.)||true?1.:0.);
          if(c.z>0.&&s.z>0.){
            vec3 ns=vec3(s.xy,sqrt(max(0.,1.-dot(s.xy,s.xy))));
            float dn=1.-dot(nc,ns); ed=max(ed,smoothstep(.22,.42,dn)*.92);
            ed=max(ed,smoothstep(.6,1.,abs(c.z-s.z))*.95);
          } else ed=max(ed,(abs(sd-near)>.5)?1.:0.);
          e+=ed;
        }
        e=smoothstep(.9,2.6,e);
        float fade=mix(1.,.28,smoothstep(70.,420.,minD)); fade*=1.-smoothstep(600.,1500.,minD);
        float lum=dot(col,vec3(.33)); float glow=smoothstep(1.05,1.5,max(col.r,max(col.g,col.b)));
        e*=fade*uInk*(1.-glow);
        o=vec4(mix(col,uInkCol+col*.06,e),1.);
      }`, { tC: { value: null }, tG: { value: null }, px: { value: new THREE.Vector2() }, uTick: GU.uTick, uInk: { value: 1 }, uW: { value: 1.1 }, uHarm: { value: 0 }, uInkCol: { value: new THREE.Color(0x120c12) } });
    this.mBright = pass(`uniform sampler2D t; uniform vec2 px; void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 d=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.);vec3 c=texture(t,vUv+d*px).rgb;float m=max(c.r,max(c.g,c.b));s+=min(c,vec3(6.))*smoothstep(1.02,1.5,m);}o=vec4(s*.25,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mBlur = pass(`uniform sampler2D t; uniform vec2 d; void main(){vec3 s=texture(t,vUv).rgb*.2;float w[4]=float[4](.17,.12,.07,.04);for(int i=1;i<5;i++){s+=(texture(t,vUv+d*float(i)*1.4).rgb+texture(t,vUv-d*float(i)*1.4).rgb)*w[i-1];}o=vec4(s,1.);}`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.mFilm = pass(`uniform sampler2D tC,tB1,tB2,tB3,tCel; uniform float uTime,uFrame,uBloom,uFilm,uFlash,uFade,uHarm,uNeg,uCel,uRadial,uSat,uAsp; uniform vec3 uFlashCol,uFadeCol,uTintP; uniform vec2 px;
      vec3 S(vec2 u){return texture(tC,u).rgb;}
      vec3 scn(vec2 u){
        vec3 c;
        if(uHarm>.01){ // "postcard memory": pastel still - kuwahara
          vec3 m[4]; vec3 s[4]; for(int k=0;k<4;k++){m[k]=vec3(0.);s[k]=vec3(0.);}
          vec2 q=u; float R=2.2;
          for(int j=0;j<=4;j++)for(int i=0;i<=4;i++){vec2 of=vec2(float(i),float(j))*px*R;
            vec3 a=S(q+of*vec2(-1.,-1.));m[0]+=a;s[0]+=a*a; a=S(q+of*vec2(1.,-1.));m[1]+=a;s[1]+=a*a;
            a=S(q+of*vec2(1.,1.));m[2]+=a;s[2]+=a*a; a=S(q+of*vec2(-1.,1.));m[3]+=a;s[3]+=a*a;}
          float mn=1e9; c=vec3(0.); for(int k=0;k<4;k++){m[k]/=25.;s[k]=abs(s[k]/25.-m[k]*m[k]);float v=s[k].r+s[k].g+s[k].b;if(v<mn){mn=v;c=m[k];}}
          c=min(c,1.15);
          vec3 e=S(u); float edge=length(S(u+px*2.)-S(u-px*2.))+length(S(u+px*vec2(2.,-2.))-S(u-px*vec2(2.,-2.)));
          float hatch=vn(vec2(u.x*uAsp+u.y*.9,u.y-u.x*.2)*vec2(420.,26.)); float pap=fbm(u*vec2(uAsp,1.)*190.);
          c=mix(c,c*vec3(1.12,1.,.86)+.05,.7); c*=.86+.3*hatch*pap*1.6; c=mix(c,vec3(.12,.05,.08),smoothstep(.35,1.1,edge)*.75);
          c=mix(e,c,uHarm);
        } else c=S(u);
        if(uRadial>.001){vec3 a=vec3(0.);for(int i=0;i<10;i++){a+=S(mix(u,vec2(.5),float(i)*.02*uRadial));}c=mix(c,a*.1,.8);}
        return c;}
      void main(){
        float f=uFrame; vec2 weave=(vec2(hash1(f),hash1(f+7.))-.5)*vec2(.0007,.0011)*uFilm;
        weave+=vec2(sin(f*.13)*.0004,cos(f*.09)*.0005)*uFilm;
        vec2 u=(vUv-.5)*.997+.5+weave;
        vec2 sp=px*.55*uFilm;
        vec3 c=(scn(u)*2.+(uHarm>.01||uRadial>.001?scn(u)*2.:scn(u+sp)+scn(u-sp)))/4.; // soft optical print
        vec3 b=texture(tB1,u).rgb*.55+texture(tB2,u).rgb*.6+texture(tB3,u).rgb*.75;
        b*=uBloom; c=min(c,1.6); c=1.-(1.-min(c,1.))*(1.-min(b,1.))+max(c-1.,0.)*.2;
        vec4 cel=texture(tCel,u); if(uCel>.001){cel*=uCel; c=c*(1.-cel.a)+cel.rgb;}
        c*=uTintP;
        if(uNeg>.01){float l=dot(c,vec3(.3,.59,.11)); vec3 n=vec3(step(l,.42)); n=mix(n,vec3(.95,.12,.08)*n+vec3(0.,0.,0.),step(1.5,uNeg)); c=mix(c,n,clamp(uNeg,0.,1.));}
        // eastman print colour: warm highlights, green-blue lifted shadows, compressed range
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(vec3(l),c,.96*uSat);
        vec3 g=pow(max(c,0.),vec3(.95,1.,1.05)); g=g*vec3(.965,.945,.88)+vec3(.030,.028,.040); 
        c=mix(c,g,uFilm);
        c=mix(c,uFlashCol,uFlash);
        // grain, dust, scratch
        vec2 gp=floor(vUv*vec2(960.,540.)); float gr=hash2(gp+hash1(f)*311.)+hash2(gp*.5+hash1(f+3.)*97.)-1.;
        c+=gr*.038*uFilm*(1.15-l*.6);
        vec2 dp=vUv*vec2(uAsp,1.); 
        for(int i=0;i<3;i++){float k=f*3.+float(i); if(hash1(k*1.7)>.86){vec2 q=vec2(hash1(k)*uAsp,hash1(k+5.)); vec2 dd=dp-q; dd=mat2(cos(k),sin(k),-sin(k),cos(k))*dd; dd.x*=.35+hash1(k+2.)*1.; float s=smoothstep(.0035*hash1(k+9.)+.001,.0,length(dd)); c=mix(c,hash1(k+1.)>.5?vec3(.95):vec3(.08),s*.7*uFilm);}}
        float sf=floor(f/9.); if(hash1(sf*3.3)>.9){float sx=hash1(sf)+.001*sin(f+vUv.y*3.); c+=smoothstep(.0009,.0,abs(vUv.x-sx))*.13*uFilm;}
        c*=1.+(hash1(f+.5)-.5)*.018*uFilm; // lamp flicker
        vec2 v=vUv-.5; c*=1.-dot(v,v)*.42*uFilm;
        c=mix(c,uFadeCol,uFade);
        o=vec4(c,1.);
      }`, {
      tC: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, tCel: { value: this.celTex }, uTime: GU.uTime, uFrame: { value: 0 }, uBloom: { value: 1 }, uFilm: { value: 1 }, uFlash: { value: 0 }, uFade: { value: 0 },
      uHarm: { value: 0 }, uNeg: { value: 0 }, uCel: { value: 0 }, uRadial: { value: 0 }, uSat: { value: 1 }, uAsp: { value: 16 / 9 }, uFlashCol: { value: null }, uFadeCol: { value: null }, uTintP: { value: null }, px: { value: new THREE.Vector2() },
    });
  }
  resize() {
    const W = innerWidth, H = innerHeight; let w = W, h = W * 9 / 16; if (h > H) { h = H; w = H * 16 / 9; }
    const st = document.getElementById('stage'); st.style.width = w + 'px'; st.style.height = h + 'px'; st.style.fontSize = (h / 100) + 'px';
    const dpr = Math.min(devicePixelRatio || 1, 2); const rh = Math.round(Math.min(this.H, Math.max(540, h * dpr))), rw = Math.round(rh * 16 / 9);
    this.r.setSize(rw, rh, false); this.w = rw; this.h = rh;
    this.gb.setSize(rw, rh); this.inkRT.setSize(rw, rh);
    [4, 4, 8, 8, 20, 20].forEach((d, i) => this.b[i].setSize(Math.ceil(rw / d), Math.ceil(rh / d)));
  }
  blit(m, rt) { fsq.material = m; this.r.setRenderTarget(rt); this.r.render(fsScene, fsCam); }
  render() {
    const { r, fx } = this;
    GU.uSun.value.copy(this.sunDir); this.sun.target.position.copy(this.shadowCenter); this.sun.position.copy(this.shadowCenter).addScaledVector(this.sunDir, this.shadowDist); this.sun.target.updateMatrixWorld();
    r.setRenderTarget(this.gb); r.setClearColor(0x000000, 1); r.clear(); r.render(this.scene, this.cam);
    const px = 1 / this.w, py = 1 / this.h;
    let u = this.mInk.uniforms; u.tC.value = this.gb.textures[0]; u.tG.value = this.gb.textures[1]; u.px.value.set(px, py); u.uInk.value = fx.ink; u.uW.value = this.h / 1080 * 1.35;
    this.blit(this.mInk, this.inkRT);
    u = this.mBright.uniforms; u.t.value = this.inkRT.texture; u.px.value.set(px * 1.5, py * 1.5); this.blit(this.mBright, this.b[0]);
    const bl = (src, tmp, dst, dv) => { const q = this.mBlur.uniforms; q.t.value = src.texture; q.d.value.set(dv / this.w, 0); this.blit(this.mBlur, tmp); q.t.value = tmp.texture; q.d.value.set(0, dv / this.h); this.blit(this.mBlur, dst); };
    const k = this.h / 1080;
    bl(this.b[0], this.b[1], this.b[0], 4 * k); bl(this.b[0], this.b[3], this.b[2], 9 * k); bl(this.b[2], this.b[5], this.b[4], 24 * k);
    if (this.celOn > 0 && this.celDirty) { this.celTex.needsUpdate = true; this.celDirty = false; }
    u = this.mFilm.uniforms; u.tC.value = this.inkRT.texture; u.tB1.value = this.b[0].texture; u.tB2.value = this.b[2].texture; u.tB3.value = this.b[4].texture; u.px.value.set(px, py);
    u.uFrame.value = Math.floor(performance.now() / 1000 * 18) % 10007; u.uBloom.value = fx.bloom; u.uFilm.value = fx.film; u.uFlash.value = fx.flash; u.uFade.value = fx.fade; u.uHarm.value = fx.harm; u.uNeg.value = fx.neg; u.uCel.value = this.celOn; u.uRadial.value = fx.radial; u.uSat.value = fx.sat;
    u.uFlashCol.value = fx.flashCol; u.uFadeCol.value = fx.fadeCol; u.uTintP.value = fx.tint;
    this.blit(this.mFilm, null);
  }
}
