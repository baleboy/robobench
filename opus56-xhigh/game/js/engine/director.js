// Camera + screen direction: shots, shake, fades, speed lines, 2D cel overlays.
import * as THREE from 'three';
import { T, tween, wait, Ease, clamp, lerp } from './core.js';
import { fx, custom, G } from './materials.js';

export class Director {
  constructor(pipe) {
    this.p = pipe; this.cam = pipe.camera = new THREE.PerspectiveCamera(35, 1.6, .5, 6000); this.shake = 0; this.fn = null; this.t = 0; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.roll = 0; this.fov = 35;
    const q = new THREE.PlaneGeometry(2, 2);
    // painted streak background glued to the camera's far plane
    this.streak = new THREE.Mesh(q, custom({ line: 0, paint: 0, uniforms: { uC1: { value: new THREE.Color(0x1a2a8a) }, uC2: { value: new THREE.Color(0xffffff) }, uC3: { value: new THREE.Color(0x4a8ae0) }, uDir: { value: new THREE.Vector2(1, 0) }, uMode: { value: 0 }, uSpd: { value: 1 }, uCen: { value: new THREE.Vector2(0, 0) }, uAsp: { value: 1.6 } }, decl: 'uniform vec3 uC1,uC2,uC3; uniform vec2 uDir,uCen; uniform float uMode,uSpd,uAsp;', body: STREAK }));
    this.streak.frustumCulled = false; this.streak.renderOrder = -10; this.streak.visible = false; this.streak.material.depthWrite = false; this.streak.material.vertexShader = this.streak.material.vertexShader.replace('gl_Position = projectionMatrix * mv;', 'gl_Position = vec4(position.xy, .99999, 1.); vVD = 0.;');
    // focus lines laid over the picture
    this.focus = new THREE.Mesh(q, fx({ add: false, noDepth: true, alpha: 1, uniforms: { uIn: { value: .55 }, uCen: { value: new THREE.Vector2() }, uAsp: { value: 1.6 }, uDens: { value: 1 } }, decl: 'uniform float uIn,uAsp,uDens; uniform vec2 uCen;', body: `vec2 p=(vUv*2.-1.-uCen)*vec2(uAsp,1.); float a=atan(p.y,p.x), r=length(p); float fr=floor(uTime*12.); float n=120.*uDens; float k=floor((a/6.2832+.5)*n); float h=h21(vec2(k,fr)), w=abs(fract((a/6.2832+.5)*n)-.5)*2.; float r0=uIn+h*.75; float l=smoothstep(r0,r0+.02,r)*step(w,(.25+.75*h21(vec2(k,fr+3.)))*smoothstep(r0,r0+1.1,r)*1.3)*step(.35,h21(vec2(k,fr+9.))); o=vec4(uColor,l*uAlpha);` }));
    this.focus.visible = false; this.focus.renderOrder = 5; this.focus.frustumCulled = false; pipe.overlay.add(this.focus);
    this.flashQ = new THREE.Mesh(q, fx({ add: false, noDepth: true, alpha: 0 })); this.flashQ.renderOrder = 50; this.flashQ.frustumCulled = false; this.flashQ.visible = false; pipe.overlay.add(this.flashQ);
    for (const m of [this.focus, this.flashQ]) m.material.vertexShader = m.material.vertexShader.replace('gl_Position = projectionMatrix * mv;', 'gl_Position = vec4(position.xy,0.,1.);');
  }
  /** Install a camera move: fn(t, dt) sets d.pos/look/fov/roll. */
  shot(fn) { this.fn = fn; this.t = 0; this.roll = 0; fn(0, 0); this.apply(); return this; }
  /** Dolly between two framings over s seconds. */
  move(a, b, s, e = 'io') { const E = Ease[e] || e; const A = a.length === 7 ? a : [...a, 35], B = b.length === 7 ? b : [...b, A[6]]; return this.shot((t) => { const u = E(clamp(t / s)); this.pos.set(lerp(A[0], B[0], u), lerp(A[1], B[1], u), lerp(A[2], B[2], u)); this.look.set(lerp(A[3], B[3], u), lerp(A[4], B[4], u), lerp(A[5], B[5], u)); this.fov = lerp(A[6], B[6], u); }); }
  apply() { const c = this.cam, s = this.shake; const n = (k) => (Math.sin(T.now * 61 + k * 9) + Math.sin(T.now * 97 + k * 5)) * .5; const amp = s * this.pos.distanceTo(this.look) * .012; c.position.copy(this.pos); c.position.x += n(1) * amp; c.position.y += n(2) * amp; c.up.set(Math.sin(this.roll), Math.cos(this.roll), 0); c.lookAt(this.look.x + n(3) * amp, this.look.y + n(4) * amp, this.look.z); c.fov = this.fov; c.updateProjectionMatrix(); }
  update(dt) { this.t += dt; this.fn?.(this.t, dt); this.shake = Math.max(0, this.shake - dt * (this.shake * 2.2 + .6)); this.apply(); const a = this.p.aspect; this.focus.material.uniforms.uAsp.value = a; this.streak.material.uniforms.uAsp.value = a; }
  hit(s = 2, hold = .06) { this.shake = Math.max(this.shake, s); T.hold = Math.max(T.hold, hold); }
  bg(on, o = {}) { this.streak.visible = on; for (const g of this.sets || []) g.visible = !on && g.userData.show !== false; if (!on) return; const u = this.streak.material.uniforms; const [a, b, c] = o.c || [0x14207a, 0xffffff, 0x3a7ae0]; u.uC1.value.set(a); u.uC2.value.set(b); u.uC3.value.set(c); u.uMode.value = o.radial ? 1 : 0; u.uDir.value.set(...(o.dir || [1, 0])); u.uSpd.value = o.spd ?? 1; u.uCen.value.set(...(o.cen || [0, 0])); }
  lines(on, o = {}) { this.focus.visible = on; if (on) { const u = this.focus.material.uniforms; u.uColor.value.set(o.c ?? 0xffffff); u.uIn.value = o.r ?? .55; u.uCen.value.set(...(o.cen || [0, 0])); u.uDens.value = o.d ?? 1; u.uAlpha.value = o.a ?? 1; } }
  flash(col = 0xffffff, s = .35, a = 1) { this.flashQ.visible = true; const u = this.flashQ.material.uniforms; u.uColor.value.set(col); return tween(s, (t) => { u.uAlpha.value = a * (1 - t); if (t >= 1) this.flashQ.visible = false; }); }
  /** Two inverted frames, the classic impact cut. */
  async impact() { const f = this.p.film.u; f.uInvert.value = 1; await wait(.045); f.uInvert.value = 0; await wait(.04); f.uInvert.value = 1; await wait(.04); f.uInvert.value = 0; }
  fade(to, s = .5, col = 0x000000) { const f = this.p.film.u, a = f.uFade.value; f.uFadeCol.value.set(col); return tween(s, (t) => { f.uFade.value = lerp(a, to, t); }); }
}
const STREAK = /* glsl */`
  vec2 q=vUv*2.-1.; q.x*=uAsp; float fr=floor(uTime*12.); float a,b;
  if(uMode<.5){ vec2 d=normalize(uDir), e=vec2(-d.y,d.x); a=dot(q,e)*17.; b=dot(q,d)*.42 - uTime*3.2*uSpd; }
  else { vec2 r=q-uCen*vec2(uAsp,1.); a=atan(r.y,r.x)*16.; b=length(r)*.55 - uTime*2.6*uSpd; }
  float ka=floor(a), n1=vn(vec2(a*.9,b*1.1+h21(vec2(ka,1.))*9.)), n2=vn(vec2(a*3.3+7.,b*.7)), n3=vn(vec2(a*8.,b*.5+3.));
  float v=n1*.55+n2*.3+n3*.15; c=mix(uC1,uC3,smoothstep(.36,.52,v)); c=mix(c,uC2,smoothstep(.62,.68,v)); c=mix(c,uC1*.55,smoothstep(.30,.24,v)); c=mix(c,uC2,smoothstep(.80,.84,vn(vec2(a*5.,b*.35+fr*.13)))*.85);`;
