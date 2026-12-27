// Geometry kit: every model is assembled from lofts, bevelled plates and horns, then merged into one cel-paint mesh per joint.
import * as THREE from '../../lib/three.module.js';
import { mergeGeometries, toCreasedNormals } from '../../lib/BufferGeometryUtils.js';

let idc = 1;
export const newId = () => .06 + ((idc++ * .61803) % 1) * .84;
const D = Math.PI / 180;

/** rings: [y, rx, rz, n(2=ellipse,8=box), ox, oz]. Superellipse skin along Y with flat caps. */
export function loft(rings, seg = 24, crease = 38) {
  const pos = [], idx = [];
  rings.forEach(([y, rx, rz = rx, n = 2, ox = 0, oz = 0]) => {
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2 + Math.PI / seg * 0, c = Math.cos(a), s = Math.sin(a);
      const r = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n);
      pos.push(ox + c * r * rx, y, oz + s * r * rz);
    }
  });
  const R = rings.length;
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  const cap = (j, up) => { const [y, , , , ox = 0, oz = 0] = rings[j]; const k = pos.length / 3; pos.push(ox, y, oz); for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; up ? idx.push(k, b, a) : idx.push(k, a, b); } };
  cap(0, rings[0][0] > rings[R - 1][0]); cap(R - 1, rings[0][0] <= rings[R - 1][0]);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (rings[0][0] > rings[R - 1][0]) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
  return toCreasedNormals(g.toNonIndexed(), crease * D);
}
export const box = (w, h, d, b = .06) => { const x = w / 2, y = h / 2, z = d / 2; return loft([[-y, x - b, z - b, 24], [-y + b, x, z, 24], [y - b, x, z, 24], [y, x - b, z - b, 24]], 16, 20); };
export const cyl = (r1, r2, h, seg = 24, b = 0) => loft(b ? [[-h / 2, r1 - b], [-h / 2 + b, r1], [h / 2 - b, r2], [h / 2, r2 - b]] : [[-h / 2, r1], [h / 2, r2]], seg, 32);
export const sph = (r, w = 24, h = 16, ...a) => new THREE.SphereGeometry(r, w, h, ...a).toNonIndexed();
export const tor = (R, r, a = 10, b = 32, arc) => new THREE.TorusGeometry(R, r, a, b, arc).toNonIndexed();
/** Flat plate from 2D points, extruded along Z (centred) with bevel. */
export function plate(pts, d = .3, bevel = .06, crease = 20) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(d - bevel * 2, .001), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -d / 2 + bevel); return toCreasedNormals(g.index ? g.toNonIndexed() : g, crease * D);
}
/** Tapering tube through points. radii: number[] same length (interpolated). flat: z squash */
export function horn(pts, radii, seg = 12, steps = 14, crease = 40) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const fr = cv.computeFrenetFrames(steps); const pos = [], idx = [];
  for (let j = 0; j <= steps; j++) { const t = j / steps, p = cv.getPoint(t), x = t * (radii.length - 1), k = Math.min(Math.floor(x), radii.length - 2), r = radii[k] + (radii[k + 1] - radii[k]) * (x - k); for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; const v = p.clone().addScaledVector(fr.normals[j], Math.cos(a) * r).addScaledVector(fr.binormals[j], Math.sin(a) * r); pos.push(v.x, v.y, v.z); } }
  for (let j = 0; j < steps; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  const e = (j, f) => { const k = pos.length / 3, p = cv.getPoint(j / steps); pos.push(p.x, p.y, p.z); for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; f ? idx.push(k, a, b) : idx.push(k, b, a); } }; e(0, false); e(steps, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return toCreasedNormals(g.toNonIndexed(), crease * D);
}

const _c = new THREE.Color();
export class Part {
  constructor() { this.g = []; }
  /** o: c colour, gl gloss, em emissive, bg painted background, at, r(deg), s scale, id share outline id, mx also mirror across X */
  add(geo, o = {}) {
    const g = geo.clone(); if (g.index) throw 'indexed';
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.at || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]).map(v => v * D), o.order || 'XYZ')), new THREE.Vector3(...(typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s || [1, 1, 1])));
    g.applyMatrix4(m); const put = (g, id) => {
      const n = g.attributes.position.count, col = new Float32Array(n * 3), mat = new Float32Array(n * 4); _c.set(o.c ?? 0xffffff);
      for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; mat[i * 4] = o.bg ? -id : id; mat[i * 4 + 1] = o.gl ?? 0; mat[i * 4 + 2] = o.em ?? 0; mat[i * 4 + 3] = o.bg ? 1 : 0; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color', 'aMat'].includes(k)) g.deleteAttribute(k);
      this.g.push(g);
    };
    put(g, o.id ?? newId());
    if (o.mx) { const h = g.clone(); h.scale(-1, 1, 1); const f = (at) => { const a = at.array, s = at.itemSize; for (let i = 0; i < a.length; i += s * 3) for (let k = 0; k < s; k++) { const t = a[i + k]; a[i + k] = a[i + s + k]; a[i + s + k] = t; } }; ['position', 'normal', 'uv'].forEach(k => h.attributes[k] && f(h.attributes[k])); put(h, o.id ?? newId()); }
    return this;
  }
  geo() { return mergeGeometries(this.g); }
  mesh(mat, shadow = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
}

/** Jointed puppet. Continuous values are exposed on twos (12 fps) like hand animation. */
export class Rig {
  constructor(mat) { this.root = new THREE.Group(); this.mat = mat; this.j = {}; this.v = {}; this.pos = new THREE.Vector3(); this.rot = new THREE.Vector3(); this.fps = 12; this._t = 9; this.offs = null; }
  joint(name, parent, at, part) { const g = new THREE.Group(); g.position.set(...at); (parent ? this.j[parent] : this.root).add(g); this.j[name] = g; g.userData.base = g.position.clone(); this.v[name] = [0, 0, 0]; if (part) g.add(part.mesh(this.mat)); return g; }
  set(p, w = 1) { for (const k in p) { if (k === '__n') continue; if (k === 'pos') { this.pos.lerp(new THREE.Vector3(...p.pos), w); continue; } if (k === 'rot') { this.rot.lerp(new THREE.Vector3(...p.rot), w); continue; } const v = this.v[k]; if (!v) { console.warn('joint?', k); continue; } for (let i = 0; i < 3; i++) v[i] += (p[k][i] - v[i]) * w; } this._t = 9; return this; }
  snap() { const o = { pos: this.pos.toArray(), rot: this.rot.toArray() }; for (const k in this.v) o[k] = [...this.v[k]]; return o; }
  mix(a, b, w) { for (const k in b) { const x = a[k], y = b[k]; if (!x || k === '__n') continue; if (k === 'pos') this.pos.set(...y.map((q, i) => x[i] + (q - x[i]) * w)); else if (k === 'rot') this.rot.set(...y.map((q, i) => x[i] + (q - x[i]) * w)); else for (let i = 0; i < 3; i++) this.v[k][i] = x[i] + (y[i] - x[i]) * w; } }
  update(dt) {
    this._t += dt; if (this.fps && this._t < 1 / this.fps - 1e-4) return; this._t = this._t > 1 ? 0 : this._t % (1 / (this.fps || 1e9)); this.apply();
  }
  apply() {
    this.root.position.copy(this.pos); this.root.rotation.set(this.rot.x * D, this.rot.y * D, this.rot.z * D, 'YXZ');
    for (const k in this.v) { const v = this.v[k], o = this.offs && this.offs[k]; this.j[k].rotation.set((v[0] + (o ? o[0] : 0)) * D, (v[1] + (o ? o[1] : 0)) * D, (v[2] + (o ? o[2] : 0)) * D, 'YXZ'); }
  }
  wpos(name, off = [0, 0, 0]) { this.root.updateWorldMatrix(true, true); return this.j[name].localToWorld(new THREE.Vector3(...off)); }
}
export { THREE };
