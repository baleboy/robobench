import { THREE, toon, V3, lerp, clamp, ease } from './engine.js';
import { toCreasedNormals, mergeGeometries } from '../vendor/BufferGeometryUtils.js';

export const crease = (g, a = .7) => toCreasedNormals(g, a);
// superellipse loft. ring: [y, halfW, halfD, zOff=0, xOff=0, exp=2.6]
export function loft(rings, o = {}) {
  const seg = o.seg ?? 28, pos = [], idx = []; const sub = o.sub ?? 4;
  // catmull interpolate rings for soft profile unless flat
  let R = rings.map(r => [r[0], r[1], r[2], r[3] ?? 0, r[4] ?? 0, r[5] ?? o.e ?? 2.6]);
  if (sub > 1 && !o.hard) {
    const out = []; const c = (a, b, c2, d, t) => .5 * ((2 * b) + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t * t + (-a + 3 * b - 3 * c2 + d) * t * t * t);
    for (let i = 0; i < R.length - 1; i++) { const p0 = R[Math.max(0, i - 1)], p1 = R[i], p2 = R[i + 1], p3 = R[Math.min(R.length - 1, i + 2)]; for (let k = 0; k < sub; k++) { const t = k / sub; out.push(p1.map((_, j) => c(p0[j], p1[j], p2[j], p3[j], t))); } }
    out.push(R[R.length - 1]); R = out;
  }
  for (const r of R) for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = 2 / r[5];
    pos.push(r[4] + Math.sign(c) * Math.abs(c) ** n * Math.max(r[1], .001), r[0], r[3] + Math.sign(s) * Math.abs(s) ** n * Math.max(r[2], .001));
  }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  const cap = (j, up) => { const k = pos.length / 3; const r = R[j]; pos.push(r[4], r[0], r[3]); for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; up ? idx.push(k, b, a) : idx.push(k, a, b); } };
  const flip = R[0][0] > R[R.length - 1][0];
  cap(0, false); cap(R.length - 1, true);
  if (flip) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return crease(g, o.crease ?? .75);
}
export const cyl = (r1, r2, h, s = 24, open = false) => crease(new THREE.CylinderGeometry(r1, r2, h, s, 1, open), .7);
export const box = (w, h, d) => crease(new THREE.BoxGeometry(w, h, d), .5);
export const sph = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b);
export const dome = (r, th = Math.PI / 2) => crease(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, th), .7);
export function lathe(pts, s = 28) { return crease(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s), .6); }
// extruded polygon in XY with bevel
export function plate(pts, d = .2, bev = .06, holes) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 10 });
  g.translate(0, 0, -d / 2); return crease(g, .5);
}
// blade/wing: polygon that tapers in thickness toward edges
export function blade(pts, th = .2) {
  let cx = 0, cy = 0; pts.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= pts.length; cy /= pts.length;
  const pos = []; const n = pts.length; // ridge = medial scaled poly
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n];
    pos.push(a[0], a[1], 0, b[0], b[1], 0, cx, cy, th); pos.push(b[0], b[1], 0, a[0], a[1], 0, cx, cy, -th); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals();
  // orientation fix
  return g;
}
// curved horn: tapered tube along points
export function horn(pts, r0, r1 = .02, seg = 20, rs = 12, flat = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => V3(...p))); const g = new THREE.TubeGeometry(c, seg, 1, rs, false);
  const p = g.attributes.position; const fr = c.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) { const q = c.getPointAt(i / seg); const k = lerp(r0, r1, Math.pow(i / seg, 1.15)); for (let j = 0; j <= rs; j++) { const m = i * (rs + 1) + j; const d = V3(p.getX(m) - q.x, p.getY(m) - q.y, p.getZ(m) - q.z).multiplyScalar(k); d.z *= flat; p.setXYZ(m, q.x + d.x, q.y + d.y, q.z + d.z); } }
  g.computeVertexNormals(); return g;
}
export function mesh(g, m, p, r, s, parent) {
  const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); if (r) o.rotation.set(...r); if (s) typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s);
  if (m.isToon) o.castShadow = o.receiveShadow = true; parent && parent.add(o); return o;
}
export const grp = (parent, p, r) => { const g = new THREE.Group(); if (p) g.position.set(...p); if (r) g.rotation.set(...r); parent && parent.add(g); return g; };

// ---- joint rig, posed "on twos" (12 drawings per second) ----
export const FPS = 12;
export class Rig {
  constructor() { this.root = new THREE.Group(); this.j = {}; this.cur = {}; this.tw = null; this.acc = 0; this.idle = 0; this.t = 0; this.off = {}; this.mats = []; this.step = true; }
  joint(name, parent, p) { const g = grp(parent, p); this.j[name] = g; this.cur[name] = [0, 0, 0]; g.userData.p0 = g.position.clone(); return g; }
  collect() { const s = new Set(); this.root.traverse(o => { if (o.isMesh && o.material.isToon) s.add(o.material); }); this.mats = [...s]; }
  flash(v, col) { for (const m of this.mats) m.gu.uFlash.value = v; if (col) this.mats[0]?.gu.uFlashCol.value.set(col); }
  set(pose) { for (const k in this.cur) this.cur[k] = [...(pose[k] || [0, 0, 0])]; if (pose._y !== undefined) this.py = pose._y; else this.py = 0; this.tw = null; this.apply(); }
  to(pose, d = .4, e = ease.io) {
    const from = {}; for (const k in this.cur) from[k] = [...this.cur[k]];
    this.tw = { from, to: pose, t: 0, d: Math.max(d, .001), e, y0: this.py || 0, y1: pose._y ?? 0 };
  }
  update(dt) {
    this.t += dt;
    if (this.tw) { const w = this.tw; w.t += dt; const k = w.e(clamp(w.t / w.d)); for (const n in this.cur) { const a = w.from[n], b = w.to[n] || [0, 0, 0]; for (let i = 0; i < 3; i++) this.cur[n][i] = lerp(a[i], b[i], k); } this.py = lerp(w.y0, w.y1, k); if (w.t >= w.d) this.tw = null; }
    this.acc += dt; if (this.acc >= 1 / FPS) { this.acc %= 1 / FPS; this.apply(); }
  }
  apply() {
    const s = Math.sin(this.t * 2.2) * this.idle;
    for (const n in this.cur) { const c = this.cur[n], j = this.j[n]; let x = c[0], y = c[1], z = c[2];
      if (this.idle) { if (n === 'chest') x += s * .025; if (n === 'shL') z += s * .03; if (n === 'shR') z -= s * .03; if (n === 'head') x -= s * .02; }
      j.rotation.set(x, y, z); }
    if (this.j.hips) this.j.hips.position.y = this.j.hips.userData.p0.y + (this.py || 0) - Math.abs(s) * .05;
  }
}
export { toon, mergeGeometries };
