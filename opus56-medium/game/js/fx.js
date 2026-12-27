// Effects: cel smoke, back-lit fire, beams, lightning, flares, speed-line backdrops.
import { THREE, toon, glowMat, V3, rnd, lerp, clamp, ease, GU, GLSL_NOISE } from './engine.js';
import { mesh, plate } from './geo.js';
const D = new THREE.Object3D(), C = new THREE.Color(), C2 = new THREE.Color();

export class FX {
  constructor(eng) {
    this.e = eng; this.g = new THREE.Group(); eng.scene.add(this.g); this.live = []; this.t = 0; this.acc = 0;
    const puffGeo = () => { // a cauliflower of smooth lobes; normals lean toward the whole cloud so it shades as one mass
      const P = [], N = [], L = [[0, 0, 0, .66]]; for (let i = 0; i < 13; i++) { const y = 1 - (i + .5) / 13 * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), r = .34 + .16 * Math.abs(Math.sin(i * 7.3)); L.push([Math.cos(a) * q * .6, y * .56, Math.sin(a) * q * .6, r]); }
      const b = new THREE.IcosahedronGeometry(1, 5).attributes.position; const n = V3(), p = V3();
      for (const l of L) for (let k = 0; k < b.count; k += 3) { const T = []; let inside = 0; for (let e = 0; e < 3; e++) { n.fromBufferAttribute(b, k + e); p.set(l[0] + n.x * l[3], l[1] + n.y * l[3], l[2] + n.z * l[3]); if (L.some(o => o !== l && Math.hypot(p.x - o[0], p.y - o[1], p.z - o[2]) < o[3] * .97)) inside++; T.push(p.x, p.y, p.z, ...n.clone().lerp(p.clone().normalize(), .42).normalize().toArray()); }
        if (inside < 3) for (let e = 0; e < 3; e++) { P.push(...T.slice(e * 6, e * 6 + 3)); N.push(...T.slice(e * 6 + 3, e * 6 + 6)); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g; };
    const ico = puffGeo();
    const mk = (m, n) => { const i = new THREE.InstancedMesh(ico, m, n); i.frustumCulled = false; i.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); i.count = n; this.g.add(i); for (let k = 0; k < n; k++) { D.scale.setScalar(0); D.position.set(0, -999, 0); D.updateMatrix(); i.setMatrixAt(k, D.matrix); } return { i, n, p: new Array(n).fill(null), k: 0 }; };
    this.smokeP = mk(toon(0xffffff, 0xa79fb8, { th: .02, softN: 1, main: 'extraId=-vIdv;', fog: .5 }), 220);
    this.fireP = mk(toon(0xffffff, 0xffffff, { ink: 0, th: .3, fog: 0, main: 'float fz=abs(dot(N,V)); base=mix(vCol*vec3(1.15,.62,.5),vCol*1.3,smoothstep(.40,.45,fz)); base=mix(base,vec3(1.8,1.55,.85),smoothstep(.76,.81,fz)*.8); shade=base;' }), 160);
    this.debM = [0x8a8f9c, 0xc9c2b0, 0x4b4a5c].map(c => toon(c)); this.debG = [new THREE.TetrahedronGeometry(.5), new THREE.BoxGeometry(.7, .4, .5), new THREE.DodecahedronGeometry(.4)];
    // star flare sprite
    this.flareMat = () => glowMat(0xffffff, 1, { depthTest: false, main: `vec2 p=(vUv-.5)*2.; float r=length(p); float an=atan(p.y,p.x);
      float core=smoothstep(.22,.0,r)*3.; float halo=pow(max(0.,1.-r),3.)*1.1;
      float c1=max(0.,1.-abs(p.y)*26.*(.35+abs(p.x)))*pow(max(0.,1.-abs(p.x)),1.6); float c2=max(0.,1.-abs(p.x)*26.*(.35+abs(p.y)))*pow(max(0.,1.-abs(p.y)),1.6);
      vec2 q=mat2(.707,.707,-.707,.707)*p*1.5; float c3=max(0.,1.-abs(q.y)*40.*(.4+abs(q.x)))*max(0.,1.-abs(q.x)); c3+=max(0.,1.-abs(q.x)*40.*(.4+abs(q.y)))*max(0.,1.-abs(q.y));
      col=uCol*uK*(halo+c1+c2+c3*.7)+vec3(2.)*(core*.5+c1*.6+c2*.6); a=uA*clamp(halo+c1+c2+c3+core,0.,1.);` });
    this.ringMat = () => glowMat(0xffffff, 1.6, { main: `float r=length(vUv-.5)*2.; float w=.10; a*=smoothstep(1.,1.-w*.5,r)*smoothstep(1.-w*2.6,1.-w,r)*(.6+.4*step(.4,vn(vec2(atan(vUv.y-.5,vUv.x-.5)*9.,uTick))));` });
    this.buildBackdrop();
  }
  // ---- particles ----
  puff(pool, o) { const P = this[pool + 'P']; P.p[P.k] = { t: 0, life: 1, s0: .5, s1: 2, p: V3(), v: V3(), g: 0, drag: 1.5, c0: 0xffffff, c1: 0xffffff, rot: rnd(6), ...o }; P.k = (P.k + 1) % P.n; }
  smoke(p, n = 6, s = 2, o = {}) { s *= .72; n = Math.ceil(n * 1.6); for (let i = 0; i < n; i++) this.puff('smoke', { p: V3(p.x + rnd(-s, s) * .7, p.y + rnd(0, s) * .5, p.z + rnd(-s, s) * .7), v: V3(rnd(-1, 1) * s * .8, rnd(.4, 1.6) * s * .8, rnd(-1, 1) * s * .8), s0: s * .35, s1: s * rnd(.8, 1.4), life: rnd(1.1, 2.0), c0: 0xfff6ea, c1: 0xcfc6cc, ...o }); }
  dust(p, n = 10, s = 2) { for (let i = 0; i < n; i++) { const a = rnd(6.28); this.puff('smoke', { p: V3(p.x + Math.cos(a) * s * .5, p.y + .3, p.z + Math.sin(a) * s * .5), v: V3(Math.cos(a) * s * 3.2, rnd(.3, 1.2) * s, Math.sin(a) * s * 3.2), s0: s * .3, s1: s * rnd(.6, 1.1), life: rnd(.7, 1.3), drag: 2.6, c0: 0xe0d2b2, c1: 0xc5b391 }); } }
  explode(p, s = 3, o = {}) {
    this.flare(p, s * 5, o.col || 0xffb648, .28); this.ring(p, s * 3.4, 0xffdf9a, .4);
    for (let i = 0; i < (o.n || 12); i++) { const a = rnd(6.28), b = rnd(-.5, 1.2), k = rnd(.4, 1); this.puff('fire', { p: V3(p.x + rnd(-1, 1) * s * .3, p.y + rnd(-1, 1) * s * .3, p.z + rnd(-1, 1) * s * .3), v: V3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(s * 3.4 * k), s0: s * .3, s1: s * rnd(.55, .95), life: rnd(.35, .75), drag: 3.5, c0: 0xffe27a, c1: 0xe0341a }); }
    if (!o.noSmoke) for (let i = 0; i < 12; i++) { const a = rnd(6.28); this.puff('smoke', { t: -rnd(.12, .45), p: V3(p.x + Math.cos(a) * s * .6, p.y + rnd(-.3, .8) * s, p.z + Math.sin(a) * s * .6), v: V3(Math.cos(a) * s, rnd(.8, 2) * s * .7, Math.sin(a) * s), s0: s * .22, s1: s * rnd(.35, .75), life: rnd(.8, 1.6), c0: 0xffd0a0, c1: 0x9a8c98 }); }
    this.debris(p, o.deb ?? 6, s);
  }
  debris(p, n = 6, s = 3) { for (let i = 0; i < n; i++) { const m = mesh(this.debG[i % 3], this.debM[i % 3], [p.x, p.y, p.z], [rnd(6), rnd(6), 0], rnd(.4, 1.1) * s * .3, this.g); const v = V3(rnd(-1, 1), rnd(.3, 1.6), rnd(-1, 1)).multiplyScalar(s * 3), w = V3(rnd(-9, 9), rnd(-9, 9), 0); this.add(rnd(.9, 1.5), (k, dt) => { v.y -= 26 * dt; m.position.addScaledVector(v, dt); m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; if (m.position.y < .2 && v.y < 0) { v.y *= -.35; v.x *= .6; v.z *= .6; m.position.y = .2; } if (k > .85) m.scale.multiplyScalar(.85); }, () => this.g.remove(m)); } }
  add(life, up, end) { const o = { t: 0, life, up, end }; this.live.push(o); return o; }
  kill(o) { if (o && !o.dead) { o.dead = 1; o.end && o.end(); this.live = this.live.filter(x => x !== o); } }
  flare(p, s, col = 0xffffff, life = .3, o = {}) {
    const m = new THREE.Mesh(FX.quad, this.flareMat()); m.material.uniforms.uCol.value.set(col); m.renderOrder = 20; m.position.copy(p); this.g.add(m);
    return this.add(life, (k) => { if (o.follow) o.follow.getWorldPosition(m.position); m.quaternion.copy(this.e.cam.getWorldQuaternion(new THREE.Quaternion())); const f = o.hold ? .85 + .15 * Math.sin(this.t * 60) : Math.sin(Math.min(1, k * 1.15 + .12) * Math.PI); m.scale.setScalar(s * (.4 + .6 * f) * (o.k ? o.k(k) : 1)); m.material.uniforms.uA.value = o.hold ? 1 : f; }, () => { this.g.remove(m); m.material.dispose(); });
  }
  ring(p, s, col = 0xffffff, life = .5, o = {}) {
    const m = new THREE.Mesh(FX.quad, this.ringMat()); m.material.uniforms.uCol.value.set(col); m.position.copy(p); this.g.add(m); if (o.flat) m.rotation.x = -Math.PI / 2; if (o.q) m.quaternion.copy(o.q);
    return this.add(life, k => { if (!o.flat && !o.q) m.quaternion.copy(this.e.cam.getWorldQuaternion(new THREE.Quaternion())); m.scale.setScalar(s * ease.out3(k) + .1); m.material.uniforms.uA.value = 1 - k; }, () => { this.g.remove(m); m.material.dispose(); });
  }
  sparks(p, n = 14, s = 4, col = 0xffe08a) {
    if (!this.spM) this.spM = {}; const M = this.spM[col] ??= glowMat(col, 2.2);
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(FX.shard, M); const v = V3(rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1)).normalize().multiplyScalar(s * rnd(2, 6)); m.position.copy(p); m.quaternion.setFromUnitVectors(V3(0, 1, 0), v.clone().normalize()); this.g.add(m); const L = rnd(.4, 1) * s * .5; this.add(rnd(.18, .45), (k, dt) => { m.position.addScaledVector(v, dt); m.scale.set(.05 * s * (1 - k), L * (1 - k * .6), .05 * s * (1 - k)); }, () => this.g.remove(m)); }
  }
  // ---- continuous beam: call .set(from,to) each frame ----
  beam(col, r = .6, o = {}) {
    const g = new THREE.Group(); this.g.add(g);
    const shell = glowMat(col, 1.7, { main: `float f=abs(normalize(vN).z); float n=vn(vec2(vUv.x*14.,vP.y*${(o.freq ?? 9).toFixed(1)}-uTick*2.)); a*=smoothstep(.1,.75,f+ (n-.5)*.7); col=mix(uCol*1.5,vec3(2.2),smoothstep(.72,.96,f));` });
    const core = glowMat(0xffffff, 2.2, { main: 'float f=abs(normalize(vN).z); a*=smoothstep(.2,.5,f);' });
    const a = new THREE.Mesh(FX.tube, shell), b = new THREE.Mesh(FX.tube, core); a.frustumCulled = b.frustumCulled = false; a.renderOrder = 8; b.renderOrder = 9; g.add(a, b);
    const B = { g, r, set: (f, t, k = 1) => { const d = t.clone().sub(f), L = d.length(); g.position.copy(f); g.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); const w = r * k * (.88 + .24 * Math.random()); a.scale.set(w, L, w); b.scale.set(w * .5, L, w * .5); shell.uniforms.uA.value = core.uniforms.uA.value = Math.min(1, k * 2); }, kill: () => { this.g.remove(g); shell.dispose(); core.dispose(); } };
    return B;
  }
  // jagged lightning ribbon, redrawn on twos
  bolt(col = 0x9fd8ff, w = .35, jag = 2, branches = 2) {
    const N = 16, segs = 1 + branches; const geo = new THREE.BufferGeometry(); const pos = new Float32Array(segs * N * 6 * 3); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(segs * N * 6 * 2), 2)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
    const m = new THREE.Mesh(geo, glowMat(col, 2.4)); m.frustumCulled = false; m.renderOrder = 10; this.g.add(m); let last = -1; m.material.uniforms.uCol.value.lerp(new THREE.Color(1, 1, 1), .35);
    return { m, set: (f, t) => {
      const tk = Math.floor(this.t * 14); if (tk === last) return; last = tk; let q = 0; const cam = this.e.cam.getWorldPosition(V3());
      const path = (a, b, ww, jg) => { let prev = a.clone(), pts = [a.clone()]; for (let i = 1; i <= N; i++) { const k = i / N; const p = a.clone().lerp(b, k); if (i < N) p.add(V3(rnd(-jg, jg), rnd(-jg, jg), rnd(-jg, jg)).multiplyScalar(Math.sin(k * Math.PI) * .7 + .3)); pts.push(p); }
        for (let i = 0; i < N; i++) { const A = pts[i], B = pts[i + 1]; const s = B.clone().sub(A).cross(cam.clone().sub(A)).normalize(); const wa = ww * (1 - i / N * .6), wb = ww * (1 - (i + 1) / N * .6); const v = [A.clone().addScaledVector(s, wa), A.clone().addScaledVector(s, -wa), B.clone().addScaledVector(s, wb), B.clone().addScaledVector(s, -wb)]; for (const j of [0, 1, 2, 2, 1, 3]) { pos[q++] = v[j].x; pos[q++] = v[j].y; pos[q++] = v[j].z; } } return pts; };
      const P = path(f, t, w, jag); for (let b = 0; b < branches; b++) { const s = P[Math.floor(rnd(3, N - 3))]; const L = f.distanceTo(t) * .3; path(s, s.clone().add(V3(rnd(-L, L), rnd(-L, L * .3), rnd(-L, L))), w * .45, jag * .6); }
      geo.attributes.position.needsUpdate = true;
    }, kill: () => { this.g.remove(m); geo.dispose(); m.material.dispose(); } };
  }
  // ---- full-frame painted speed-line backdrop behind the characters ----
  buildBackdrop() {
    const m = this.bdM = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { ...GU, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uMode: { value: 0 }, uP: { value: new THREE.Vector2(.5, .5) }, uAng: { value: 0 }, uSpd: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,.999,1.);}`,
      fragmentShader: `layout(location=0) out vec4 oC; layout(location=1) out vec4 oG; varying vec2 vUv; uniform vec3 uA,uB,uC; uniform float uMode,uAng,uTime,uTick,uSpd; uniform vec2 uP; ${GLSL_NOISE}\n${BACKDROP}
       void main(){ oC=vec4(bd(vUv),1.); oG=vec4(0.); }` });
    const q = this.bd = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -100; q.visible = false; this.e.scene.add(q);
  }
  backdrop(mode, a, b, c, o = {}) { const u = this.bdM.uniforms; if (mode === null) { this.bd.visible = false; return; } this.bd.visible = true; u.uMode.value = mode; u.uA.value.set(a); u.uB.value.set(b); u.uC.value.set(c); u.uP.value.set(...(o.p || [.5, .5])); u.uAng.value = o.ang ?? 0; u.uSpd.value = o.spd ?? 1; }
  update(dt) {
    this.t += dt; GU.uTime.value = this.t; GU.uTick.value = Math.floor(this.t * 12);
    const cp = this.e.cam.getWorldPosition(V3());
    for (const P of [this.smokeP, this.fireP]) {
      for (let k = 0; k < P.n; k++) { const q = P.p[k]; if (!q) continue; q.t += dt; if (q.t < 0) continue; const f = q.t / q.life; if (f >= 1) { P.p[k] = null; D.scale.setScalar(0); D.position.set(0, -999, 0); D.updateMatrix(); P.i.setMatrixAt(k, D.matrix); continue; }
        q.v.multiplyScalar(Math.max(0, 1 - q.drag * dt)); q.v.y += q.g * dt; q.p.addScaledVector(q.v, dt); const s = lerp(q.s0, q.s1, ease.out3(Math.min(1, f * 1.6))) * (f > .55 ? 1 - ease.in((f - .55) / .45) : 1); D.position.copy(q.p); D.scale.setScalar(Math.max(Math.min(s, q.p.distanceTo(cp) * .17), .001)); D.rotation.set(q.rot, q.rot * 2 + f * .5, 0); D.updateMatrix(); P.i.setMatrixAt(k, D.matrix); C.set(q.c0).lerp(C2.set(q.c1), Math.floor(f * 6) / 5); P.i.setColorAt(k, C); }
      P.i.instanceMatrix.needsUpdate = true; P.i.instanceColor.needsUpdate = true;
    }
    for (const o of [...this.live]) { o.t += dt; const k = clamp(o.t / o.life); o.up(k, dt); if (o.t >= o.life) this.kill(o); }
  }
  clearPuffs() { for (const P of [this.smokeP, this.fireP]) P.p.forEach(q => { if (q) q.t = 1e9; }); }
  clear() { for (const o of [...this.live]) this.kill(o); for (const P of [this.smokeP, this.fireP]) P.p.forEach((q, k) => { if (q) q.t = 1e9; }); }
}
FX.quad = new THREE.PlaneGeometry(2, 2); FX.shard = new THREE.ConeGeometry(1, 1, 4); FX.tube = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, .5, 0);

export const BACKDROP = `
vec3 bd(vec2 uv){
  vec2 p=(uv-uP)*vec2(1.7778,1.); vec3 c;
  if(uMode<.5){ // radial burst
    float r=length(p), an=atan(p.y,p.x)/6.28318;
    float n=vn(vec2(an*90.,uTick*1.7))*.6+vn(vec2(an*260.,uTick*2.3+9.))*.5; n=mix(n,vn(vec2(an*90.+90.,uTick*1.7))*.6+vn(vec2(an*260.+260.,uTick*2.3+9.))*.5,smoothstep(.45,.5,an));
    float l=smoothstep(.42,.75,n+smoothstep(.1,1.1,r)*.35);
    c=mix(uC,uB,smoothstep(.02,.55,r)); c=mix(c,uA,l*smoothstep(.12,.45,r)); c=mix(c,uA*.45,smoothstep(.72,.8,n)*smoothstep(.25,.7,r));
  } else if(uMode<1.5){ // rushing streaks
    float s=sin(uAng),k=cos(uAng); vec2 q=mat2(k,-s,s,k)*p; float row=q.y*46.; float t=uTime*uSpd*7.;
    float n=vn(vec2(q.x*1.1-t,row))*.65+vn(vec2(q.x*2.6-t*1.7,row*2.7+7.))*.45;
    float band=smoothstep(.0,.75,abs(q.y)); c=mix(uC,uB,band); c=mix(c,uA,smoothstep(.5,.62,n)*(.35+band*.65)); c=mix(c,vec3(1.),smoothstep(.83,.9,n)*.8);
  } else if(uMode<2.5){ // painted cosmic swirl
    float n=fbm(p*2.2+vec2(uTime*.25*uSpd,0.)+fbm(p*3.+uTime*.1)); c=mix(uA,uB,smoothstep(.25,.6,n)); c=mix(c,uC,smoothstep(.62,.8,n)); c+=step(.985,hash2(floor(uv*vec2(320.,180.))))*.8*(1.-smoothstep(.4,.7,n));
  } else { // flat graduated airbrush w/ halftone brush
    float n=fbm(p*vec2(3.,9.)); c=mix(uA,uB,clamp(uv.y+(n-.5)*.25,0.,1.)); c=mix(c,uC,smoothstep(.5,.0,length(p))*.8);
  }
  return c;
}`;
