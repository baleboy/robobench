// Effects: painted fireballs, dust, backlit beams, lightning, sparks, debris, star glints. Also camera direction.
import { THREE, scene, camera, toon, fxMat, F, U, NOISE } from './engine/gfx.js';
import { onUpdate, tween, wait, ease, rnd, lerp, T, clamp } from './engine/seq.js';
import { Part, box, plate } from './engine/geo.js';
import { A } from './engine/audio.js';
const V = (...a) => new THREE.Vector3(...a); const v3 = a => a.isVector3 ? a.clone() : V(...a);

// ---- camera ----------------------------------------------------------------------------
export const Cam = {
  p: V(0, 5, 20), l: V(0, 5, 0), fov: 38, roll: 0, sh: 0, drift: 0, _tok: 0, follow: null,
  set(p, l, fov = 38, roll = 0) { this._tok++; this.follow = null; this.p.copy(v3(p)); this.l.copy(v3(l)); this.fov = fov; this.roll = roll; this.update(0); },
  move(p, l, d, { fov = this.fov, roll = this.roll, e = ease.io } = {}) { const k = ++this._tok, a = this.p.clone(), b = this.l.clone(), f = this.fov, r = this.roll, P = v3(p), L = v3(l); return tween(d, t => { if (k !== this._tok) return; this.p.lerpVectors(a, P, t); this.l.lerpVectors(b, L, t); this.fov = lerp(f, fov, t); this.roll = lerp(r, roll, t); }, e); },
  shake(a) { this.sh = Math.max(this.sh, a); },
  update(dt) {
    if (this.follow) this.follow(dt);
    this.sh *= Math.exp(-dt * 4.2); const s = this.sh, q = Math.floor(T.now * 24);
    const h = n => Math.sin(n * 91.7 + q * 47.3) * s; const dr = this.drift, t = T.now;
    camera.position.set(this.p.x + Math.sin(t * .5) * dr, this.p.y + Math.sin(t * .37) * dr * .6, this.p.z); camera.up.set(Math.sin(this.roll), Math.cos(this.roll), 0); camera.lookAt(this.l); if (camera.fov !== this.fov) { camera.fov = this.fov; camera.updateProjectionMatrix(); }
    F.uShake.value.set(h(1) * .02, h(2) * .024);
  },
};
export const flash = (d = .25, c = [1, 1, .94], a = 1) => tween(d, t => F.uFlash.value.set(...c, a * (1 - t)), ease.lin);
export const fade = (to, d = .4, c = [0, 0, 0]) => { const f = F.uFade.value, a = f.w; return tween(d, t => f.set(...c, lerp(a, to, t)), ease.lin); };
export const lines = (a, { c = 0xffffff, x = .5, y = .5, r = .32 } = {}) => { F.uLines.value.set(a, x, y, r); F.uLineC.value.set(c); };
/** Two-tone impact frames, the oldest trick in the book. */
export async function impact(n = 2, a = 0x120818, b = 0xfff4d8) { F.uMonoA.value.set(a); F.uMonoB.value.set(b); for (let i = 0; i < n; i++) { F.uMono.value = 1; F.uNeg.value = i % 2; await wait(1 / 14); } F.uMono.value = 0; F.uNeg.value = 0; }

// ---- pool of timed objects ---------------------------------------------------------------
const live = new Set();
onUpdate(dt => { for (const o of live) { o.t += dt; const k = o.t / o.d; if (k >= 1) { o.m.parent?.remove(o.m); live.delete(o); o.end?.(); o.free?.(); } else o.f(k, dt); } });
export const spawn = (m, d, f, free, parent = scene) => { parent.add(m); const o = { m, d, f, t: 0, free }; f(0, 0); live.add(o); return o; };
export const clearFx = () => { for (const o of live) { o.m.parent?.remove(o.m); o.free?.(); } live.clear(); };

const ball = (() => { const g = new THREE.IcosahedronGeometry(1, 5); const n = g.attributes.position.count; const m = new Float32Array(n * 4), c = new Float32Array(n * 3).fill(1); for (let i = 0; i < n; i++) m[i * 4] = .4; g.setAttribute('aMat', new THREE.BufferAttribute(m, 4)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('normal', g.attributes.position.clone()); return g; })();
const pool = []; const blastMat = () => pool.pop() || toon({ blast: true });
function puff(p, r, d, { dust, vel = V(), grow = 1.6, age0 = 0, age1 = 1.2 } = {}) {
  const mt = blastMat(); mt.uniforms.uSeed.value = rnd(100); if (dust) { const c = new THREE.Color(dust); mt.uniforms.uDust.value.set(c.r, c.g, c.b, 1); } else mt.uniforms.uDust.value.w = 0;
  const m = new THREE.Mesh(ball, mt); m.position.copy(p); m.rotation.set(rnd(6), rnd(6), rnd(6)); const v = vel.clone();
  spawn(m, d, k => { const q = Math.floor(k * d * 14) / (d * 14); mt.uniforms.uAge.value = lerp(age0, age1, Math.pow(q, .8)); m.scale.setScalar(Math.max(.01, r * (.25 + (grow - .25) * (1 - Math.pow(1 - q, 2.6))))); m.position.copy(p).addScaledVector(v, (1 - Math.pow(1 - q, 2)) * d * .6); }, () => pool.push(mt));
}
export const dust = (p, r = 3, n = 6, c = 0xcdb999) => { p = v3(p); for (let i = 0; i < n; i++) { const a = rnd(6.28), s = rnd(.4, 1.2); puff(p.clone().add(V(Math.cos(a) * r * s, rnd(.3) * r, Math.sin(a) * r * s)), r * rnd(.35, .7), rnd(.9, 1.6), { dust: c, vel: V(Math.cos(a) * r * .9, r * rnd(.2, .6), Math.sin(a) * r * .5), age0: -.2, age1: 1.15 }); } };

const starM = () => fxMat(`vec2 q=vUv*2.-1.; float d=length(q); float s=max(0.,1.-abs(q.x)*abs(q.y)*90.-d*.95); s=max(s,(1.-smoothstep(.0,.22,d))*1.4); vec2 r=mat2(.707,.707,-.707,.707)*q; s=max(s,(1.-abs(r.x*r.y)*220.-d*1.8)); c=mix(uCol,vec3(1.),smoothstep(.5,1.,s)); a=clamp(s,0.,1.);`, { uCol: { value: new THREE.Color() } }, { depth: false });
const ringM = () => fxMat(`float d=length(vUv*2.-1.); float n=vn(vec2(atan(vUv.y-.5,vUv.x-.5)*6.,uT12*6.))*.08; a=smoothstep(.72,.8,d+n)*(1.-smoothstep(.93,.97,d+n)); c=mix(uCol,vec3(1.),step(.86,d+n));`, { uCol: { value: new THREE.Color() } });
const quadG = new THREE.PlaneGeometry(2, 2);
export function glint(p, s = 4, d = .5, col = 0xfff0a0, spin = 1) { const m = new THREE.Mesh(quadG, starM()); m.material.uniforms.uCol.value.set(col); const P = typeof p === 'function' ? p : (p = v3(p), () => p); m.renderOrder = 50; spawn(m, d, k => { m.position.copy(P()); m.quaternion.copy(camera.quaternion); m.rotateZ(k * spin); m.scale.setScalar(s * Math.sin(Math.min(1, k * 1.15) * Math.PI) + .001); }, () => m.material.dispose()); }
export function shock(p, s = 14, d = .55, col = 0xffc060, flat = false) { const m = new THREE.Mesh(quadG, ringM()); m.material.uniforms.uCol.value.set(col); m.position.copy(v3(p)); m.renderOrder = 40; spawn(m, d, k => { if (flat) m.rotation.x = -Math.PI / 2; else m.quaternion.copy(camera.quaternion); m.scale.setScalar(s * ease.out(k) + .01); m.material.uniforms.uA.value = 1 - k * k; }, () => m.material.dispose()); }

const sparkG = new THREE.CylinderGeometry(.5, .02, 1, 5, 1, true); sparkG.rotateX(Math.PI / 2);
export function sparks(p, n = 26, s = 16, col = 0xffc83a, d = .7, dir = null) {
  p = v3(p); const mt = fxMat('c=mix(uCol,vec3(1.),step(.5,1.-vUv.y)*.6); a=1.;', { uCol: { value: new THREE.Color(col) } }); const im = new THREE.Group(); const vs = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(sparkG, mt); const v = V(rnd(-1, 1), rnd(-.5, 1.2), rnd(-1, 1)).normalize(); if (dir) v.addScaledVector(dir, 1.3).normalize(); v.multiplyScalar(rnd(.35, 1) * s); vs.push(v); im.add(m); }
  im.traverse(o => o.frustumCulled = false);
  spawn(im, d, k => { im.children.forEach((m, i) => { const v = vs[i], t = k * d; m.position.copy(p).addScaledVector(v, (1 - Math.pow(1 - k, 2)) * d * .8); m.position.y -= t * t * 9; m.lookAt(p.x + v.x * 9, p.y + v.y * 9 - t * 60, p.z + v.z * 9); const w = (1 - k) * .16 * Math.sqrt(s / 16); m.scale.set(w, w, (1 - k) * s * .13); }); }, () => mt.dispose());
}
const chunkMat = toon(), chunkG = (() => { const cs = [[0x6a3fa0, 0x2f8f63, 0x4a4a5c], [0xb9c4d4, 0xa9a294, 0x8d8f9c]]; return cs.map(set => set.map(c => [new Part().add(plate([[-.6, -.5], [.4, -.7], [.8, .1], [.1, .7], [-.5, .4]], .4, .08), { c, gl: .4 }).geo(), new Part().add(box(.9, .5, .7, .08), { c }).geo()]).flat()); })();
export function debris(p, n = 12, s = 14, kind = 0, size = 1) { p = v3(p); for (let i = 0; i < n; i++) { const g = chunkG[kind][Math.floor(rnd(chunkG[kind].length))]; const m = new THREE.Mesh(g, chunkMat); m.castShadow = true; const v = V(rnd(-1, 1), rnd(.3, 1.5), rnd(-1, 1)).multiplyScalar(s * rnd(.4, 1)), w = V(rnd(9), rnd(9), rnd(9)); const sc = rnd(.35, 1.1) * size; m.scale.setScalar(sc); spawn(m, rnd(1, 1.9), (k, dt) => { v.y -= 26 * dt; if (k === 0) m.position.copy(p); m.position.addScaledVector(v, dt); if (m.position.y < .3) { m.position.y = .3; v.y *= -.35; v.x *= .6; v.z *= .6; } m.rotation.set(w.x * k * 3, w.y * k * 3, w.z * k * 3); if (k > .85) m.scale.setScalar(sc * (1 - k) / .15); }); } }

export function explode(p, r = 4, { n = 7, sound = 'boom', deb = 8, kind = 0, d = 1.25, vol = 1 } = {}) {
  p = v3(p); if (sound) A.sfx(sound, { vol, rate: rnd(.9, 1.1) }); Cam.shake(Math.min(1.4, r * .13));
  puff(p, r * .85, d, {}); for (let i = 0; i < n; i++) { const v = V(rnd(-1, 1), rnd(-.4, 1.2), rnd(-1, 1)).normalize(); setTimeout2(i * .035, () => puff(p.clone().addScaledVector(v, r * .55), r * rnd(.35, .62), d * rnd(.75, 1.15), { vel: v.multiplyScalar(r * .9) })); }
  shock(p, r * 3.2, .5); glint(p, r * 3.4, .28, 0xfff2b0, 0); sparks(p, 16 + n, r * 5); if (deb) debris(p, deb, r * 3.4, kind, r * .22);
}
export const setTimeout2 = (s, f) => wait(s).then(f);

/** Layered backlit beam from a() to b(). returns {stop} */
export function beam(a, b, { r = .5, col = 0xffe04a, wob = .25 } = {}) {
  const g = new THREE.Group(); const cg = new THREE.CylinderGeometry(1, 1, 1, 18, 24, true); cg.rotateX(Math.PI / 2); cg.translate(0, 0, .5);
  const mk = (k, body) => { const m = new THREE.Mesh(cg, fxMat(body, { uCol: { value: new THREE.Color(col) }, uL: { value: 1 } }, { add: 'cel', head: 'uniform float uL;', vert: `float w=1.+${wob.toFixed(2)}*sin(p.z*uL*2.2-uT12*40.)+${(wob * .7).toFixed(2)}*sin(p.z*uL*5.1-uT12*77.); p.xy*=w;` })); m.userData.k = k; m.frustumCulled = false; m.renderOrder = 30 + g.children.length; g.add(m); return m; };
  mk(1, 'float f=abs(dot(normalize(vN),normalize(vV))); a=.55+.42*step(.3,f); c=uCol*mix(vec3(.8,.62,.7),vec3(1.),step(.3,f));'); mk(.6, 'a=1.; c=mix(uCol,vec3(1.,.95,.55),.62);'); mk(.3, 'c=vec3(1.); a=1.;');
  let on = 0, tgt = 1, reach = 0; const o = { end: null, live: true, setR: v => { r = v; } };
  const off = onUpdate(dt => { on += Math.sign(tgt - on) * Math.min(Math.abs(tgt - on), dt * 7); reach = Math.min(1, reach + dt * 6); const A0 = a(), B0 = b(), d = B0.clone().sub(A0), L = d.length() * reach; g.position.copy(A0); g.lookAt(B0); g.children.forEach(m => { const w = r * m.userData.k * on * (1 + .1 * Math.sin(T.now * 60 + m.userData.k * 9)); m.scale.set(w, w, Math.max(L, .01)); m.material.uniforms.uL.value = L; }); if (tgt === 0 && on <= 0) { off(); scene.remove(g); g.children.forEach(m => m.material.dispose()); cg.dispose(); } });
  scene.add(g); o.stop = () => { tgt = 0; }; return o;
}
/** Jagged lightning ribbon, redrawn on twos. */
export function bolt(a, b, { d = .5, w = .25, col = 0xbfe4ff, jag = .16, n = 16 } = {}) {
  a = v3(a); b = v3(b); const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 2 * 3 * 2), uv = new Float32Array(n * 2 * 2 * 2), ix = []; for (let s = 0; s < 2; s++) for (let i = 0; i < n - 1; i++) { const k = s * n * 2 + i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } for (let i = 0; i < n * 4; i++) { uv[i * 2] = i % 2; uv[i * 2 + 1] = 0; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, fxMat('float e=abs(vUv.x-.5)*2.; c=mix(vec3(1.),uCol,step(.42,e)); a=1.;', { uCol: { value: new THREE.Color(col) } })); m.frustumCulled = false; m.renderOrder = 45; let lt = -1; const L = a.distanceTo(b);
  spawn(m, d, k => { const q = Math.floor(k * d * 14); if (q === lt) return; lt = q; const dir = b.clone().sub(a).normalize(), side = dir.clone().cross(camera.getWorldDirection(V())).normalize(), up = side.clone().cross(dir); for (let s = 0; s < 2; s++) { let ox = 0, oy = 0; for (let i = 0; i < n; i++) { const t = i / (n - 1), tp = Math.sin(t * Math.PI); ox = rnd(-1, 1) * L * jag * tp; oy = rnd(-1, 1) * L * jag * tp * .6; const c = a.clone().lerp(b, t).addScaledVector(side, ox).addScaledVector(up, oy); const h = w * (s ? .5 : 1) * (.5 + tp) * (q % 2 ? .7 : 1); const j = (s * n * 2 + i * 2) * 3; pos.set([c.x - side.x * h, c.y - side.y * h, c.z - side.z * h, c.x + side.x * h, c.y + side.y * h, c.z + side.z * h], j); } } g.attributes.position.needsUpdate = true; }, () => { g.dispose(); m.material.dispose(); });
}
/** Boot-jet style exhaust attached to an object */
export { flame } from './models/jet.js';

/** Topple a building with dust and debris */
export function crush(m) { if (!m?.userData.alive) return; m.userData.alive = false; const { h } = m.userData, p = m.position.clone(); A.sfx('crumble', { vol: .8, rate: rnd(.85, 1.15) }); dust(p, 3.6, 7); debris(p.clone().setY(h * .5), 8, 9, 1, 1.2); const rx = rnd(-.25, .25), rz = rnd(-.25, .25); tween(.9, k => { m.position.y = -h * .82 * k; m.rotation.set(rx * k, 0, rz * k); }, ease.in2); }
export const crushNear = (city, x, z, r) => city.near.forEach(m => { if (Math.hypot(m.position.x - x, m.position.z - z) < r) setTimeout2(rnd(.3), () => crush(m)); });
