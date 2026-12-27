// Render pipeline: cel G-buffer -> gouache filter -> ink -> backlit FX -> 2D cels -> bloom -> film print
import * as THREE from 'three';
import { G } from './materials.js';

const FSQ_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;
const quadGeo = new THREE.PlaneGeometry(2, 2);
const cam0 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

class Pass {
  constructor(frag, uniforms, opts = {}) {
    this.mat = new THREE.ShaderMaterial({ vertexShader: FSQ_V, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...opts });
    this.mesh = new THREE.Mesh(quadGeo, this.mat); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  get u() { return this.mat.uniforms; }
  render(r, target) { r.setRenderTarget(target); r.render(this.scene, cam0); }
}

const KUWA = /* glsl */`
  varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uRad;
  void main(){
    vec4 c0 = texture2D(tC, vUv);
    if(c0.a < .02){ gl_FragColor = c0; return; }
    vec3 m[8]; vec3 s[8]; float w[8];
    for(int k=0;k<8;k++){ m[k]=vec3(0.); s[k]=vec3(0.); w[k]=0.; }
    int R = 4; float ir = 1./4.;
    for(int y=-4;y<=4;y++) for(int x=-4;x<=4;x++){
      vec2 v = vec2(float(x),float(y))*ir; float d2 = dot(v,v); if(d2>1.05) continue;
      vec4 t = texture2D(tC, vUv + v*uRad*uPx); float g = exp(-2.2*d2)*step(.02,t.a);
      vec3 c = min(t.rgb, vec3(1.5)); vec3 cc = c*c;
      float a = (d2 < .001) ? 0. : atan(v.y,v.x)*1.2732395447;  // 8 sectors
      for(int k=0;k<8;k++){
        float da = abs(mod(a - float(k) + 4., 8.) - 4.);
        float kw = (d2<.001) ? .125 : max(0., 1.-da*.85);
        kw *= g; m[k]+=c*kw; s[k]+=cc*kw; w[k]+=kw;
      }
    }
    vec3 o=vec3(0.); float tw=0.;
    for(int k=0;k<8;k++){ if(w[k]<1e-4) continue; vec3 mu=m[k]/w[k]; vec3 va=abs(s[k]/w[k]-mu*mu); float sg=va.r+va.g+va.b;
      float q = 1./(1.+pow(900.*sg, 3.)); q=max(q,1e-5); o+=mu*q; tw+=q; }
    gl_FragColor = vec4(o/max(tw,1e-5), c0.a);
  }`;

const COMP = /* glsl */`
  varying vec2 vUv; uniform sampler2D tC, tI, tD, tK; uniform vec2 uPx; uniform vec2 uNearFar; uniform float uLineR, uTime12, uInkAll; uniform vec3 uInk,uMul;
  float h21(vec2 p){ p = fract(mod(p,289.)*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float lin(float d){ float n=uNearFar.x, f=uNearFar.y; return n*f/(f-d*(f-n)); }
  vec3 dn(vec2 e){ vec2 q=e*2.-1.; return vec3(q, sqrt(max(0.,1.-dot(q,q)))); }
  void main(){
    vec2 px = uPx;
    // hand-inked wobble + pressure
    vec2 sp = vUv/px;
    float press = .72 + .62*vn(sp*.013 + 3.);
    vec2 wob = (vec2(vn(sp*.022), vn(sp*.022+40.))-.5)*1.5;
    vec2 uv = vUv + wob*px;
    vec4 c = texture2D(tC, vUv); vec4 i0 = texture2D(tI, uv);
    if(c.a > .02){ vec4 k = texture2D(tK, vUv); if(k.a>.02) c.rgb = mix(c.rgb, k.rgb, c.a);
      // gouache on board: bristle + pigment density
      float br = vn(sp*vec2(.035,.22)+vn(sp*.012)*6.)*.6 + vn(sp*vec2(.4,.5))*.4;
      c.rgb *= 1. + (br-.5)*.075*c.a; }
    float d0 = lin(texture2D(tD, uv).r); vec3 n0 = dn(i0.rg);
    float w0 = i0.a;
    float eId=0., eN=0., eD=0., wm=w0; float cnt=0.;
    float R = uLineR*press;
    for(int k=0;k<8;k++){
      float a = float(k)*.392699+.13; vec2 dir = vec2(cos(a), sin(a));
      for(int r=1;r<=2;r++){
        vec2 o = dir*px*R*(r==1? .5 : 1.);
        vec4 ia = texture2D(tI, uv+o), ib = texture2D(tI, uv-o);
        float da = lin(texture2D(tD, uv+o).r), db = lin(texture2D(tD, uv-o).r);
        float wa = ia.a, wb = ib.a; float W = max(w0, max(wa,wb)); wm = max(wm, W);
        eId += step(.0002, abs(ia.b-i0.b))*max(wa,w0) + step(.0002, abs(ib.b-i0.b))*max(wb,w0);
        float lap = abs(da+db-2.*d0)/d0; eD += 2.*step(.035, lap)*W;
        if(r==1){ eN += smoothstep(.16,.34, 1.-dot(n0,dn(ia.rg)))*min(wa,w0)*step(abs(ia.b-i0.b),.0002);
          eN += smoothstep(.16,.34, 1.-dot(n0,dn(ib.rg)))*min(wb,w0)*step(abs(ib.b-i0.b),.0002); }
        cnt += 2.;
      }
    }
    float e = max(smoothstep(.04,.30, eId/cnt), smoothstep(.10,.42, eD/cnt)*.95);
    e = max(e, smoothstep(.06,.42, eN/(cnt*.5))*.88);
    e *= uInkAll;
    vec3 ink = mix(uInk, c.rgb*.22, .45);
    c.rgb = mix(c.rgb, ink, clamp(e,0.,1.));
    gl_FragColor = vec4(c.rgb*uMul, 1.);
  }`;

const BRIGHT = /* glsl */`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uHal;
  void main(){ vec3 s=vec3(0.); for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec3 c=texture2D(tC, vUv+(vec2(float(x),float(y))-.5)*uPx*2.).rgb; c=min(c,vec3(6.));
    float l=max(c.r,max(c.g,c.b)); s+= max(c-1.,0.) + c*smoothstep(.86,1.02,l)*uHal; } gl_FragColor=vec4(s*.25,1.); }`;
const BLUR = /* glsl */`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uDir;
  void main(){ vec3 c=texture2D(tC,vUv).rgb*.227; c+=(texture2D(tC,vUv+uDir*1.385).rgb+texture2D(tC,vUv-uDir*1.385).rgb)*.316; c+=(texture2D(tC,vUv+uDir*3.23).rgb+texture2D(tC,vUv-uDir*3.23).rgb)*.0703; gl_FragColor=vec4(c,1.);} `;

const FILM = /* glsl */`
  varying vec2 vUv; uniform sampler2D tC, tB0, tB1, tB2, tB3; uniform vec2 uPx; uniform float uTime, uFrame, uGrain, uBloom, uFade, uWeave, uSat, uInvert, uHarmony, uDamage, uAspect, uBlur; uniform vec3 uFadeCol, uTint;
  float h21(vec2 p){ p = fract(mod(p,289.)*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
  vec3 smp(vec2 uv){ // light FXAA-style resolve
    vec3 m=texture2D(tC,uv).rgb; vec3 a=texture2D(tC,uv+vec2(-.5,-.5)*uPx).rgb,b=texture2D(tC,uv+vec2(.5,-.5)*uPx).rgb,c=texture2D(tC,uv+vec2(-.5,.5)*uPx).rgb,d=texture2D(tC,uv+vec2(.5,.5)*uPx).rgb;
    vec3 L=vec3(.299,.587,.114); float la=dot(min(a,1.2),L),lb=dot(min(b,1.2),L),lc=dot(min(c,1.2),L),ld=dot(min(d,1.2),L);
    vec2 dir=vec2(-((la+lb)-(lc+ld)), (la+lc)-(lb+ld)); float rm=1./(min(abs(dir.x),abs(dir.y))+.02); dir=clamp(dir*rm,-4.,4.)*uPx;
    vec3 r=.5*(texture2D(tC,uv+dir*(1./3.-.5)).rgb+texture2D(tC,uv+dir*(2./3.-.5)).rgb);
    float mx=max(max(la,lb),max(lc,ld)), mn=min(min(la,lb),min(lc,ld)); return mix(m, r, smoothstep(.04,.16,mx-mn)); }
  void main(){
    vec2 uv = vUv; float fr = floor(uFrame);
    uv += vec2(h21(vec2(fr,1.))-.5, h21(vec2(fr,2.))-.5)*uPx*uWeave;
    uv = (uv-.5)*.997+.5;
    vec3 c = smp(uv);
    if(uBlur>0.){ vec3 s=vec3(0.); for(int i=0;i<10;i++){ float k=float(i)/10.; s+=texture2D(tC, .5+(uv-.5)*(1.-k*uBlur)).rgb; } c=s*.1; }
    if(uHarmony>0.){ // "postcard memory": pastel still, crayon hatching
      vec2 q=uv/uPx; vec3 k=vec3(0.); for(int i=0;i<12;i++){ float a=float(i)*.5236; k+=texture2D(tC,uv+vec2(cos(a),sin(a))*uPx*(3.+5.*vn(q*.03))).rgb; } k/=12.;
      float l=dot(k,vec3(.3,.59,.11)); float ha=vn(vec2(q.x+q.y,q.x-q.y)*vec2(.055,.6)); float hb=vn(vec2(q.x-q.y,q.x+q.y)*vec2(.05,.55)+9.);
      vec3 p=mix(k, c, .45); p=mix(p, p*vec3(1.16,1.05,.86)+.05, .8); p+= (ha-.5)*.26*smoothstep(.95,.2,l); p-= (hb-.5)*.2*smoothstep(.1,.9,l); p=floor(p*9.+.5+ (vn(q*.35)-.5)*.8)/9.*.45+p*.55;
      c=mix(c,p,uHarmony); }
    vec3 b = texture2D(tB0,uv).rgb*.55+texture2D(tB1,uv).rgb*.75+texture2D(tB2,uv).rgb*.9+texture2D(tB3,uv).rgb*1.0;
    c = c + b*uBloom*vec3(1.05,.98,.95);
    c = mix(c, 1.-c, uInvert);
    c = min(c, vec3(1.6)); c = mix(c, 1.-exp(-c*1.9+.35), smoothstep(.85,1.5,max(c.r,max(c.g,c.b)))); // shoulder
    // print stock: warm highlights, blue-green lifted blacks, slightly faded dyes
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, uSat);
    c = c*vec3(1.015,.985,.925) + vec3(.026,.024,.036)*(1.-l);
    c = mix(c, c*c*(3.-2.*c), .20)*uTint;
    vec2 v=(vUv-.5)*vec2(uAspect,1.); float vg=dot(v,v); c *= 1.-vg*.22;
    vec2 go=floor(vec2(h21(vec2(fr,11.)),h21(vec2(fr,12.)))*97.); vec3 g3=fract(vec3((floor(vUv/uPx)+go).xyx)*.1031); g3+=dot(g3,g3.yzx+33.33); float g=fract((g3.x+g3.y)*g3.z)-.5, g2=vn(vUv/uPx*.55+go)-.5;
    c += (g*.55+g2*.9)*uGrain*(1.05-l*.55);
    // dirt on the cel: few frames only
    vec2 pd = vUv*vec2(uAspect,1.); for(int i=0;i<3;i++){ float s=fr*1.37+float(i)*31.; if(h21(vec2(s,4.))>.93-uDamage*.3){ vec2 p=vec2(h21(vec2(s,5.))*uAspect,h21(vec2(s,6.))); float r=.0012+.0028*h21(vec2(s,7.)); float dd=length((pd-p)*vec2(1.,.6+h21(vec2(s,8.)))); float sg=h21(vec2(s,9.))>.45?1.:-1.; c+=sg*.55*smoothstep(r,r*.45,dd+vn(pd*400.)*.0012); } }
    c = mix(c, uFadeCol, uFade);
    gl_FragColor = vec4(c,1.);
  }`;

export class Pipeline {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, depth: false, stencil: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false;
    this.canvas = canvas; this.scale = 1; this.maxH = 1260; this.tv = false;
    this.scene = null; this.fxScene = null; this.camera = null;
    this.overlay = new THREE.Scene(); this.ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
    this.shadow = { on: false, focus: new THREE.Vector3(), size: 40, res: 3072 };
    this.shCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    this.shMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.shMat.side = THREE.DoubleSide;
    const T = (v) => ({ value: v });
    this.kuwa = new Pass(KUWA, { tC: T(null), uPx: T(new THREE.Vector2()), uRad: T(4.5) });
    this.comp = new Pass(COMP, { tC: T(null), tI: T(null), tD: T(null), tK: T(null), uPx: T(new THREE.Vector2()), uNearFar: G.uNearFar, uLineR: T(1.7), uTime12: T(0), uInkAll: T(1), uMul: T(new THREE.Color(1, 1, 1)), uInk: T(new THREE.Color(0x120c16)) });
    this.bright = new Pass(BRIGHT, { tC: T(null), uPx: T(new THREE.Vector2()), uHal: T(0.07) });
    this.blur = new Pass(BLUR, { tC: T(null), uDir: T(new THREE.Vector2()) });
    this.film = new Pass(FILM, { tC: T(null), tB0: T(null), tB1: T(null), tB2: T(null), tB3: T(null), uPx: T(new THREE.Vector2()), uTime: G.uTime, uFrame: T(0), uGrain: T(0.055), uBloom: T(1), uFade: T(0), uFadeCol: T(new THREE.Color(0, 0, 0)), uWeave: T(0.9), uSat: T(0.96), uInvert: T(0), uHarmony: T(0), uDamage: T(0), uAspect: T(1.6), uTint: T(new THREE.Color(1, 1, 1)), uBlur: T(0) });
    this.lineScale = 1; this.paintRad = 1;
    this.setSize();
  }
  setSize() {
    const W = Math.max(320, window.innerWidth), H = Math.max(240, window.innerHeight);
    let cw = W, ch = H; const maxA = this.tv ? 4 / 3 : 2.0;
    if (cw / ch > maxA) cw = Math.round(ch * maxA);
    if (this.tv && cw / ch < 4 / 3) ch = Math.round(cw * 3 / 4);
    this.canvas.style.width = cw + 'px'; this.canvas.style.height = ch + 'px';
    this.canvas.style.left = ((W - cw) >> 1) + 'px'; this.canvas.style.top = ((H - ch) >> 1) + 'px';
    this.cssRect = { x: (W - cw) >> 1, y: (H - ch) >> 1, w: cw, h: ch };
    document.documentElement.style.setProperty('--vh', ch / 100 + 'px'); document.documentElement.style.setProperty('--vw', cw / 100 + 'px');
    const stage = document.getElementById('stage'); if (stage) Object.assign(stage.style, { left: this.canvas.style.left, top: this.canvas.style.top, width: cw + 'px', height: ch + 'px' });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const h = Math.round(Math.min(ch * dpr, this.maxH) * this.scale), w = Math.round(h * cw / ch);
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.aspect = w / h;
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    for (const k of ['gb', 'rb', 'kw', 'b0', 'b0t', 'b1', 'b1t', 'b2', 'b2t', 'b3', 'b3t']) this[k]?.dispose();
    const HF = THREE.HalfFloatType, opt = { type: HF, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.gb = new THREE.WebGLRenderTarget(w, h, { ...opt, count: 2, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.gb.textures[0].minFilter = this.gb.textures[0].magFilter = THREE.LinearFilter;
    this.gb.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); this.gb.depthTexture.minFilter = this.gb.depthTexture.magFilter = THREE.NearestFilter;
    this.rb = new THREE.WebGLRenderTarget(w, h, opt);
    const hw = w >> 1, hh = h >> 1; this.kw = new THREE.WebGLRenderTarget(hw, hh, opt);
    let bw = w >> 2, bh = h >> 2; for (let i = 0; i < 4; i++) { this['b' + i] = new THREE.WebGLRenderTarget(bw, bh, opt); this['b' + i + 't'] = new THREE.WebGLRenderTarget(bw, bh, opt); bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); }
    this.sizeChanged = true;
  }
  renderShadow() {
    const s = this.shadow; G.uShadowOn.value = s.on ? 1 : 0; if (!s.on || !this.scene) return;
    if (!this.smRT) { this.smRT = new THREE.WebGLRenderTarget(s.res, s.res, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.smRT.depthTexture = new THREE.DepthTexture(s.res, s.res, THREE.UnsignedIntType); this.smRT.depthTexture.minFilter = this.smRT.depthTexture.magFilter = THREE.NearestFilter; }
    const L = G.uLight.value, c = this.shCam; c.left = c.bottom = -s.size; c.right = c.top = s.size; c.near = 1; c.far = s.size * 8;
    c.position.copy(s.focus).addScaledVector(L, s.size * 4); c.up.set(0, 1, 0); if (Math.abs(L.y) > .95) c.up.set(0, 0, 1); c.lookAt(s.focus); c.updateProjectionMatrix(); c.updateMatrixWorld();
    c.layers.set(1);
    G.uShadowMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    G.uShadowMap.value = null; this.scene.overrideMaterial = this.shMat;
    this.r.setRenderTarget(this.smRT); this.r.clear(); this.r.render(this.scene, c); this.scene.overrideMaterial = null;
    G.uShadowMap.value = this.smRT.depthTexture; G.uShadowTexel.value = 1 / s.res;
  }
  render(time) {
    const r = this.r; r.info.reset();
    G.uTime.value = time; const px = new THREE.Vector2(1 / this.w, 1 / this.h);
    const cam = this.camera, lineBase = this.h / 1080 * 2.05 * this.lineScale;
    this.film.u.uFrame.value = Math.floor(time * 12);
    if (this.scene && cam) {
      if (cam.isPerspectiveCamera) { cam.aspect = this.aspect; cam.updateProjectionMatrix(); }
      cam.updateMatrixWorld(); this.scene.updateMatrixWorld(); this.scene.matrixWorldAutoUpdate = false;
      this.renderShadow();
      G.uDepth.value = null; G.uNearFar.value.set(cam.near, cam.far); G.uRes.value.set(this.w, this.h);
      r.setRenderTarget(this.gb); r.setClearColor(this.clear ?? 0x000000, 0); r.clear(); r.render(this.scene, cam);
      this.scene.matrixWorldAutoUpdate = true;
      this.kuwa.u.tC.value = this.gb.textures[0]; this.kuwa.u.uPx.value.set(2 / this.w, 2 / this.h); this.kuwa.u.uRad.value = this.h / 1080 * 3.4 * this.paintRad; this.kuwa.render(r, this.kw);
      const u = this.comp.u; u.tC.value = this.gb.textures[0]; u.tI.value = this.gb.textures[1]; u.tD.value = this.gb.depthTexture; u.tK.value = this.kw.texture; u.uPx.value.copy(px); u.uLineR.value = Math.max(1.0, lineBase);
      this.comp.render(r, this.rb);
      G.uDepth.value = this.gb.depthTexture;
      if (this.fxScene) { this.fxScene.updateMatrixWorld(); r.setRenderTarget(this.rb); r.render(this.fxScene, cam); }
    } else { r.setRenderTarget(this.rb); r.setClearColor(this.clear ?? 0x000000, 1); r.clear(); }
    const a = this.aspect; Object.assign(this.ocam, { left: -a, right: a, top: 1, bottom: -1 }); this.ocam.updateProjectionMatrix();
    r.setRenderTarget(this.rb); r.render(this.overlay, this.ocam);
    // bloom
    this.bright.u.tC.value = this.rb.texture; this.bright.u.uPx.value.copy(px); this.bright.render(r, this.b0);
    let src = this.b0; for (let i = 0; i < 4; i++) {
      const A = this['b' + i], B = this['b' + i + 't']; const bp = [1 / A.width, 1 / A.height];
      this.blur.u.tC.value = src.texture; this.blur.u.uDir.value.set(bp[0], 0); this.blur.render(r, B);
      this.blur.u.tC.value = B.texture; this.blur.u.uDir.value.set(0, bp[1]); this.blur.render(r, A); src = A;
    }
    const f = this.film.u; f.tC.value = this.rb.texture; f.tB0.value = this.b0.texture; f.tB1.value = this.b1.texture; f.tB2.value = this.b2.texture; f.tB3.value = this.b3.texture; f.uPx.value.copy(px); f.uAspect.value = a;
    this.film.render(r, null);
  }
}
