// Small modelling kit: lofted solids, extrusions, tapered tubes.
import * as THREE from 'three';
import { toon } from './toon.js';

let nextId = 1, nextBg = 0;
export function newId() { nextId = (nextId % 120) + 1; return nextId; }
/** ids for distant scenery, which gets a finer, fainter line */
export function newBgId() { nextBg = (nextBg + 1) % 120; return 130 + nextBg; }

export function tagId(geo, id = newId()) {
  const n = geo.attributes.position.count;
  geo.setAttribute('aId', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1));
  return geo;
}

/** Normals averaged across faces that meet at less than `deg` degrees. */
export function crease(geo, deg = 40) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  const n = pos.count, cosT = Math.cos(deg * Math.PI / 180);
  const faceN = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const map = new Map();
  const key = i => `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
  for (let f = 0; f < n / 3; f++) {
    a.fromBufferAttribute(pos, f * 3); b.fromBufferAttribute(pos, f * 3 + 1); c.fromBufferAttribute(pos, f * 3 + 2);
    const nn = new THREE.Vector3().subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b));
    if (nn.lengthSq() > 1e-12) nn.normalize(); else nn.set(0, 0, 0);
    faceN.push(nn);
    for (let k = 0; k < 3; k++) {
      const kk = key(f * 3 + k);
      if (!map.has(kk)) map.set(kk, []);
      map.get(kk).push(f);
    }
  }
  const out = new Float32Array(n * 3);
  const sum = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const f = (i / 3) | 0, own = faceN[f];
    sum.set(0, 0, 0);
    for (const o of map.get(key(i))) if (faceN[o].dot(own) >= cosT) sum.add(faceN[o]);
    if (sum.lengthSq() < 1e-9) sum.copy(own);
    sum.normalize();
    out[i * 3] = sum.x; out[i * 3 + 1] = sum.y; out[i * 3 + 2] = sum.z;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}

export const ring = {
  oct(w, d, c = .25, x = 0, z = 0) {
    const hw = w / 2, hd = d / 2, cx = Math.min(c * Math.min(w, d), hw * .99), cz = Math.min(c * Math.min(w, d), hd * .99);
    return [[-hw + cx, hd], [hw - cx, hd], [hw, hd - cz], [hw, -hd + cz], [hw - cx, -hd], [-hw + cx, -hd], [-hw, -hd + cz], [-hw, hd - cz]]
      .map(p => [p[0] + x, p[1] + z]);
  },
  ell(w, d, n = 16, x = 0, z = 0) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = -i / n * Math.PI * 2 + Math.PI / 2;
      out.push([Math.cos(a) * w / 2 + x, Math.sin(a) * d / 2 + z]);
    }
    return out;
  },
};

/** rings: [[y, pts(xz)], ...] bottom to top, all with the same point count. */
export function loft(rings, { capTop = true, capBot = true, smooth = 34 } = {}) {
  // consistent winding (negative shoelace area in x/z)
  let area = 0;
  const big = rings.reduce((m, r) => (r[1].length && spread(r[1]) > spread(m[1]) ? r : m), rings[0]);
  const bp = big[1];
  for (let i = 0; i < bp.length; i++) {
    const p = bp[i], q = bp[(i + 1) % bp.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  const flip = area > 0;
  const rs = rings.map(([y, pts]) => [y, flip ? [...pts].reverse() : pts]);
  const v = [], uv = [];
  const N = rs[0][1].length;
  const push = (p, y, u, vv) => { v.push(p[0], y, p[1]); uv.push(u, vv); };
  const ymin = rs[0][0], ymax = rs[rs.length - 1][0], h = (ymax - ymin) || 1;
  for (let r = 0; r < rs.length - 1; r++) {
    const [y0, a] = rs[r], [y1, b] = rs[r + 1];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, u0 = i / N, u1 = (i + 1) / N, v0 = (y0 - ymin) / h, v1 = (y1 - ymin) / h;
      push(a[i], y0, u0, v0); push(a[j], y0, u1, v0); push(b[j], y1, u1, v1);
      push(a[i], y0, u0, v0); push(b[j], y1, u1, v1); push(b[i], y1, u0, v1);
    }
  }
  const cap = (y, pts, top) => {
    let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= N; cz /= N;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      push([cx, cz], y, .5, .5);
      push(pts[top ? i : j], y, .5, .5);
      push(pts[top ? j : i], y, .5, .5);
    }
  };
  if (capTop) cap(rs[rs.length - 1][0], rs[rs.length - 1][1], true);
  if (capBot) cap(rs[0][0], rs[0][1], false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return crease(g, smooth);
}
function spread(p) {
  let a = 0; for (const q of p) a = Math.max(a, Math.abs(q[0]) + Math.abs(q[1])); return a;
}

export function box(w, h, d, c = .12) {
  const b = Math.min(c * Math.min(w, h, d), h * .45);
  const inner = ring.oct(Math.max(w - b * 2, w * .2), Math.max(d - b * 2, d * .2), c);
  const full = ring.oct(w, d, c);
  return loft([[-h / 2, inner], [-h / 2 + b, full], [h / 2 - b, full], [h / 2, inner]]);
}
export function cyl(rt, rb, h, seg = 16, smooth = 40) {
  return loft([[-h / 2, ring.ell(rb * 2, rb * 2, seg)], [h / 2, ring.ell(rt * 2, rt * 2, seg)]], { smooth });
}
/** Surface of revolution from [[radius, y], ...] bottom to top. */
export function lathe(profile, seg = 18, smooth = 40, sx = 1, sz = 1) {
  return loft(profile.map(([r, y]) => [y, ring.ell(Math.max(r, .001) * 2 * sx, Math.max(r, .001) * 2 * sz, seg)]), { smooth });
}
export function sphere(r, ws = 18, hs = 14, ...rest) {
  const g = new THREE.SphereGeometry(r, ws, hs, ...rest);
  return g.toNonIndexed();
}
/** Flat polygon [[x,y],...] extruded along z and centred. */
export function ext(points, depth, bevel = 0) {
  const s = new THREE.Shape(points.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6,
  });
  g.translate(0, 0, -depth / 2);
  return crease(g, 34);
}
/** Tapered tube along points; radius(t) gives thickness. */
export function tube(points, radius, segs = 20, radial = 8, smooth = 50) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segs, false);
  const v = [], uv = [], rows = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = curve.getPointAt(t), r = Math.max(radius(t), .001), row = [];
    for (let j = 0; j < radial; j++) {
      const a = j / radial * Math.PI * 2;
      const nx = frames.normals[i], bx = frames.binormals[i];
      row.push(new THREE.Vector3(
        p.x + (Math.cos(a) * nx.x + Math.sin(a) * bx.x) * r,
        p.y + (Math.cos(a) * nx.y + Math.sin(a) * bx.y) * r,
        p.z + (Math.cos(a) * nx.z + Math.sin(a) * bx.z) * r));
    }
    rows.push(row);
  }
  const push = (p, u, w) => { v.push(p.x, p.y, p.z); uv.push(u, w); };
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const k = (j + 1) % radial, a = rows[i][j], b = rows[i][k], c = rows[i + 1][k], d = rows[i + 1][j];
    const u0 = j / radial, u1 = (j + 1) / radial, w0 = i / segs, w1 = (i + 1) / segs;
    push(a, u0, w0); push(b, u1, w0); push(c, u1, w1);
    push(a, u0, w0); push(c, u1, w1); push(d, u0, w1);
  }
  const c0 = curve.getPointAt(0), c1 = curve.getPointAt(1);
  for (let j = 0; j < radial; j++) {
    const k = (j + 1) % radial;
    push(c0, 0, 0); push(rows[0][k], 0, 0); push(rows[0][j], 0, 0);
    push(c1, 1, 1); push(rows[segs][j], 1, 1); push(rows[segs][k], 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return crease(g, smooth);
}

/** Creates a mesh, tags its outline id and places it. */
export function part(parent, geo, mat, pos, rot, scale, id) {
  if (!geo.attributes.aId) tagId(geo, id);
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? toon(mat) : mat);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale) typeof scale === 'number' ? m.scale.setScalar(scale) : m.scale.set(...scale);
  parent.add(m);
  return m;
}
export function group(parent, pos, rot, scale) {
  const g = new THREE.Group();
  if (pos) g.position.set(...pos);
  if (rot) g.rotation.set(...rot);
  if (scale) typeof scale === 'number' ? g.scale.setScalar(scale) : g.scale.set(...scale);
  if (parent) parent.add(g);
  return g;
}

/** Merge many non-indexed geometries, keeping vertex colours and ids. */
export function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const names = ['position', 'normal', 'uv', 'color', 'aId'];
  const size = { position: 3, normal: 3, uv: 2, color: 3, aId: 1 };
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    if (!list[0].attributes[name]) continue;
    const arr = new Float32Array(n * size[name]);
    let o = 0;
    for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size[name]));
  }
  return out;
}
export function paint(geo, color) {
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
