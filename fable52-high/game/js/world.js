// Painted environments: ground, mountains, city, sea, landmarks.
import * as THREE from 'three';
import { MatSet } from './materials.js';
import { mesh, group, box, sphere, cyl, cone, tbox, prism, lathe, mergeGeometries } from './build.js';
import { mulberry, lerp, clamp, TAU, smooth } from './core.js';

export const wms = new MatSet(); // shared world materials

function vnoise(x, y) {
  const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
export function fbm2(x, y, oct = 4) { let a = 0.5, s = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.5; } return s; }

// builder for merged, vertex-coloured boxes with uv in meters
class BoxBatch {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.idx = []; }
  quad(a, b, c, d, n, col, w, h) {
    const i = this.p.length / 3;
    for (const v of [a, b, c, d]) { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col.r, col.g, col.b); }
    this.uv.push(0, 0, w, 0, w, h, 0, h);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  box(x, y, z, w, h, d, col, roofCol, rot = 0) {
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const P = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    const N = (lx, lz) => [lx * cs + lz * sn, 0, -lx * sn + lz * cs];
    const hw = w / 2, hd = d / 2;
    this.quad(P(-hw, 0, hd), P(hw, 0, hd), P(hw, h, hd), P(-hw, h, hd), N(0, 1), col, w, h);
    this.quad(P(hw, 0, -hd), P(-hw, 0, -hd), P(-hw, h, -hd), P(hw, h, -hd), N(0, -1), col, w, h);
    this.quad(P(hw, 0, hd), P(hw, 0, -hd), P(hw, h, -hd), P(hw, h, hd), N(1, 0), col, d, h);
    this.quad(P(-hw, 0, -hd), P(-hw, 0, hd), P(-hw, h, hd), P(-hw, h, -hd), N(-1, 0), col, d, h);
    this.quad(P(-hw, h, hd), P(hw, h, hd), P(hw, h, -hd), P(-hw, h, -hd), [0, 1, 0], roofCol || col, w, d);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}
export { BoxBatch };

// patchwork farmland / plain
export function makeGround(o = {}) {
  const size = o.size ?? 7000, cells = o.cells ?? 120, rng = mulberry(o.seed ?? 5);
  const pal = (o.palette ?? [0x86b25c, 0x9cc063, 0x74a352, 0xb7c76a, 0xc9b56a, 0x8fb86a, 0x6f9c56]).map((c) => new THREE.Color(c));
  const base = new THREE.Color(o.base ?? 0x8fb565);
  const g = new THREE.PlaneGeometry(size, size, cells, cells).toNonIndexed();
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 6) {
    let cx = 0, cz = 0;
    for (let k = 0; k < 6; k++) { cx += p.getX(i + k); cz += p.getZ(i + k); }
    cx /= 6; cz /= 6;
    const r = Math.hypot(cx, cz);
    // big patches: quantised noise picks a field colour
    const n = fbm2(Math.floor(cx / 110) * 1.7 + 3, Math.floor(cz / 90) * 1.3 + 8, 2);
    c.copy(pal[Math.floor(n * 97) % pal.length]);
    c.lerp(base, smooth(260, 120, r) * 0.85 + 0.1);
    if (o.tint) c.multiply(new THREE.Color(o.tint));
    for (let k = 0; k < 6; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, wms.paint(0xffffff, { vcol: true, noise: 0.03, noiseAmt: 0.5, color2: 0xa8c0a0, stretch: [1, 1, 2.5], soft: 0.3 }));
  return m;
}

// ring of painted mountains
export function makeMountains(o = {}) {
  const R = o.radius ?? 2800, H = o.height ?? 520, seg = o.seg ?? 220, seed = o.seed ?? 1, depth = o.depth ?? 500;
  const low = new THREE.Color(o.low ?? 0x4f7f58), high = new THREE.Color(o.high ?? 0x6f86a8), snow = o.snow ? new THREE.Color(0xf4f4fa) : null;
  const rows = 5;
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU;
    const ridge = (fbm2(Math.cos(a) * 3.1 + seed, Math.sin(a) * 3.1 + seed * 2, 5) - 0.22) * 1.6;
    const ridge2 = Math.pow(fbm2(Math.cos(a) * 9 + seed * 3, Math.sin(a) * 9, 3), 2);
    const h = Math.max(0.08, ridge + ridge2 * 0.5) * H * (o.mask ? o.mask(a) : 1);
    for (let j = 0; j < rows; j++) {
      const k = j / (rows - 1);
      const rr = R - depth * (1 - k) + (j > 0 && j < rows - 1 ? (vnoise(i * 0.9, j * 3.3 + seed) - 0.5) * depth * 0.25 : 0);
      const y = h * Math.pow(k, 0.8) * (j > 0 && j < rows - 1 ? 0.85 + vnoise(i * 1.7, j * 5.1) * 0.3 : 1);
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
      c.copy(low).lerp(high, clamp(y / H * 1.2));
      if (snow && y > H * 0.62 + vnoise(i * 1.3, 4) * H * 0.15) c.copy(snow);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rows - 1; j++) {
    const a = i * rows + j, b = (i + 1) * rows + j;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g = g.toNonIndexed(); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return new THREE.Mesh(g, wms.paint(0xffffff, { vcol: true, noise: 0.004, noiseAmt: 0.7, color2: 0x9aa0c0, soft: 0.12, double: true, hazeMul: o.hazeMul ?? 0.55, shade: 0x6a6c9c }));
}

// a great snow-capped volcano on the horizon
export function makeVolcano(x, z, h = 1000, r = 1700) {
  const prof = [];
  for (let i = 0; i <= 14; i++) { const k = i / 14; prof.push([r * Math.pow(1 - k, 1.9) + 60 * (1 - k) + 45, h * k]); }
  let g = lathe(prof, 48).toNonIndexed();
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i));
    const line = h * (0.6 + 0.09 * Math.sin(a * 9) + 0.07 * Math.sin(a * 23 + 1) + 0.05 * Math.sin(a * 41));
    c.set(y > line ? 0xf6f6fb : 0x5d6fae);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, wms.paint(0xffffff, { vcol: true, noise: 0.002, noiseAmt: 0.5, soft: 0.2, hazeMul: 0.42, shade: 0x8088b8 }));
  m.position.set(x, 0, z);
  return m;
}

export function makeSea(x0, x1, z0, z1, color = 0x3f7fc4) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, wms.paint(color, { noise: 0.012, noiseAmt: 1.0, color2: 0x9fd0f0, stretch: [0.25, 1, 3], soft: 0.5, hazeMul: 0.8 }));
  m.position.set((x0 + x1) / 2, 0.6, (z0 + z1) / 2);
  return m;
}

const BCOL = [0xe8e2d2, 0xd9d4c8, 0xc8ccd6, 0xe6d2c0, 0xd2dbe0, 0xf0e8d8, 0xc9bfb4, 0xdcc9b0, 0xb9c4d2, 0xe9d9c9];
// city: blocks of painted buildings. keep(x,z) -> density 0..1 (0 = none)
export function makeCity(o = {}) {
  const rng = mulberry(o.seed ?? 11);
  const bb = new BoxBatch();
  const roof = new THREE.Color(), c = new THREE.Color();
  const x0 = o.x0 ?? -900, x1 = o.x1 ?? 900, z0 = o.z0 ?? -900, z1 = o.z1 ?? 900, block = o.block ?? 46;
  const hFn = o.height ?? (() => 1), keep = o.keep ?? (() => 1);
  const list = [];
  for (let x = x0; x < x1; x += block) for (let z = z0; z < z1; z += block) {
    const d = keep(x, z);
    if (rng() > d) continue;
    const n = rng() < 0.4 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const w = lerp(14, 30, rng()), dd = lerp(14, 30, rng());
      const hk = hFn(x, z);
      const h = Math.max(9, (8 + rng() * rng() * 80) * hk);
      const bx = x + (rng() - 0.5) * (block - w - 6) + (n > 1 ? (k - 0.5) * 16 : 0), bz = z + (rng() - 0.5) * (block - dd - 6);
      c.set(BCOL[(rng() * BCOL.length) | 0]); c.multiplyScalar(0.92 + rng() * 0.12);
      roof.copy(c).multiplyScalar(0.8);
      bb.box(bx, 0, bz, w, h, dd, c, roof);
      // rooftop details
      if (rng() < 0.6) bb.box(bx + (rng() - 0.5) * w * 0.4, h, bz + (rng() - 0.5) * dd * 0.4, w * 0.3, 3 + rng() * 4, dd * 0.3, roof, roof);
      if (h > 50 && rng() < 0.5) bb.box(bx, h, bz, 1.2, 14 + rng() * 14, 1.2, new THREE.Color(0xd04030));
      list.push({ x: bx, z: bz, w, d: dd, h });
    }
  }
  const m = new THREE.Mesh(bb.build(), wms.paint(0xffffff, { vcol: true, win: true, noise: 0.05, noiseAmt: 0.35, color2: 0xc8c0d0, soft: 0.03, shade: 0x7c7fae, litWin: o.litWin ?? 0.1 }));
  m.userData.buildings = list;
  return m;
}

// red & white lattice-ish broadcast tower
export function makeTower(h = 190) {
  const g = group();
  const red = wms.paint(0xe0452a, { noiseAmt: 0.3 }), wht = wms.paint(0xf2eee4, { noiseAmt: 0.3 });
  const bands = 8;
  for (let i = 0; i < bands; i++) {
    const k0 = i / bands, k1 = (i + 1) / bands;
    const w0 = lerp(46, 3, Math.pow(k0, 0.6)), w1 = lerp(46, 3, Math.pow(k1, 0.6));
    const seg = tbox(w0, h / bands, w0, w1 / w0, w1 / w0);
    g.add(mesh(seg, i % 2 ? wht : red, [0, h * (k0 + 0.5 / bands), 0]));
  }
  g.add(mesh(box(12, 5, 12), wht, [0, h * 0.42, 0]));
  g.add(mesh(cyl(0.6, 1, h * 0.22, 6), red, [0, h * 1.1, 0]));
  return g;
}
// striped factory chimney
export function makeChimney(h = 70, r = 4) {
  const g = group();
  const red = wms.paint(0xd8482e, { noiseAmt: 0.3 }), wht = wms.paint(0xeeeadf, { noiseAmt: 0.3 });
  const n = 6;
  for (let i = 0; i < n; i++) g.add(mesh(cyl(lerp(r, r * 0.6, (i + 1) / n), lerp(r, r * 0.6, i / n), h / n, 12), i % 2 ? red : wht, [0, h * (i + 0.5) / n, 0]));
  return g;
}
export function makeGasTank(r = 16) {
  const g = group();
  g.add(mesh(sphere(r, 18, 12), wms.paint(0xbfd8c8, { noiseAmt: 0.4, soft: 0.1 }), [0, r * 1.05, 0]));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.add(mesh(cyl(0.7, 0.7, r, 5), wms.paint(0x6a7080), [Math.cos(a) * r * 0.8, r * 0.5, Math.sin(a) * r * 0.8])); }
  return g;
}
export function makePylon(h = 46) {
  const g = group();
  const m = wms.paint(0x5b6272, { noiseAmt: 0.2 });
  g.add(mesh(tbox(7, h, 7, 0.2, 0.2), m, [0, h / 2, 0]));
  for (const y of [0.72, 0.86, 1.0]) g.add(mesh(box(lerp(20, 12, y), 0.8, 0.8), m, [0, h * y, 0]));
  return g;
}

// the full battle arena around the origin (robots at x=+-45)
export function makeBattleWorld() {
  const w = group();
  w.add(makeGround({ base: 0x97b46a }));
  w.add(makeMountains({ radius: 3200, height: 700, seed: 3, low: 0x53749a, high: 0x7d8fbe, hazeMul: 0.36, depth: 700 }));
  w.add(makeMountains({ radius: 1900, height: 300, seed: 8, low: 0x4f8558, high: 0x5f8f86, hazeMul: 0.5, depth: 420, mask: (a) => 0.35 + 0.65 * smooth(-0.2, 0.7, Math.sin(a * 1.0 + 2.2)) }));
  w.add(makeVolcano(-1700, -2900, 1150, 1900));
  w.add(makeSea(-3500, -760, -3500, 3500));
  // roads
  const road = wms.paint(0x6c6a78, { noise: 0.05, noiseAmt: 0.4 });
  w.add(mesh(box(26, 0.5, 5000), road, [150, 0.1, 0]));
  w.add(mesh(box(5000, 0.5, 22), road, [0, 0.1, -175]));
  w.add(mesh(box(5000, 0.5, 18), road, [0, 0.1, 150]));
  const line = wms.paint(0xf0ead0, { noiseAmt: 0.1 });
  for (let i = -30; i < 30; i++) { w.add(mesh(box(26, 0.2, 1.2), line, [i * 60, 0.45, -175])); }
  // downtown (north-west, behind the enemy) and suburbs
  const down = { x: -330, z: -420 };
  const city = makeCity({
    x0: -740, x1: 620, z0: -1150, z1: -150, seed: 21,
    keep: (x, z) => { if (Math.abs(z + 175) < 30 || Math.abs(x - 150) < 34) return 0; const d = Math.hypot(x - down.x, z - down.z); return clamp(1.15 - d / 720, 0.12, 0.95); },
    height: (x, z) => { const d = Math.hypot(x - down.x, z - down.z); return 0.45 + 2.2 * Math.exp(-d * d / (2 * 170 * 170)); },
  });
  w.add(city); w.city = city;
  const sub = makeCity({
    x0: -700, x1: 700, z0: 220, z1: 800, seed: 5, block: 60,
    keep: (x, z) => 0.3, height: () => 0.3,
  });
  w.add(sub);
  // low houses scattered near the arena (scale reference!)
  const near = makeCity({
    x0: -330, x1: 130, z0: -150, z1: -36, seed: 77, block: 34,
    keep: (x, z) => { const d = Math.hypot(x + 45, z); return d < 60 ? 0 : clamp(0.95 - Math.abs(x + 150) / 300, 0.2, 0.7); },
    height: () => 0.22,
  });
  w.add(near); w.near = near;
  const t = makeTower(230); t.position.set(-470, 0, -640); w.add(t);
  for (const [x, z, h] of [[-600, -260, 84], [-630, -300, 66], [-560, -230, 74]]) { const c = makeChimney(h); c.position.set(x, 0, z); w.add(c); }
  for (const [x, z] of [[-640, -190], [-680, -160], [-610, -150]]) { const g = makeGasTank(17); g.position.set(x, 0, z); w.add(g); }
  for (let i = 0; i < 9; i++) { const p = makePylon(48); p.position.set(190 + i * 8, 0, -700 + i * 190); p.rotation.y = 0.2; w.add(p); }
  // trees: little green blobs near the arena edge
  const tg = [];
  const rng = mulberry(9);
  for (let i = 0; i < 260; i++) {
    const a = rng() * TAU, r = 170 + rng() * 620;
    const x = Math.cos(a) * r + 120, z = Math.sin(a) * r + 60;
    if ((z < -120 && x < 100) || (Math.abs(z) < 70 && Math.abs(x) < 170)) continue;
    const n = 2 + ((rng() * 4) | 0);
    for (let k = 0; k < n; k++) {
      const s = 2.6 + rng() * 2.6;
      const g = new THREE.IcosahedronGeometry(s, 1); g.scale(1, 1.15, 1); g.translate(x + (rng() - 0.5) * 12, s * 0.9, z + (rng() - 0.5) * 12);
      tg.push(g);
    }
  }
  const trees = new THREE.Mesh(mergeGeometries(tg), wms.paint(0x4f8f4a, { noise: 0.1, noiseAmt: 0.8, color2: 0xa0d080, soft: 0.08, shade: 0x55689a }));
  w.add(trees);
  return w;
}


// ------------------------------------------------------------------
// The Cosmo Science Institute: mesa, lab, catapult exit, robot silo.
// ------------------------------------------------------------------
export const SILO = { x: 330, z: -40, r: 27 };
export function makeLabWorld() {
  const w = group();
  w.add(makeGround({ base: 0x8fb866, seed: 14, palette: [0x86b25c, 0x9cc063, 0x74a352, 0x8fb86a, 0x6f9c56, 0xa8c26a] }));
  w.add(makeSea(-7000, 7000, 190, 7000));
  w.add(makeMountains({ radius: 3300, height: 760, seed: 5, low: 0x53749a, high: 0x7d8fbe, hazeMul: 0.36, depth: 700, snow: true }));
  w.add(makeMountains({ radius: 1500, height: 330, seed: 12, low: 0x4f8558, high: 0x5f8f86, hazeMul: 0.5, depth: 420, mask: (a) => smooth(0.15, -0.5, Math.sin(a)) }));
  w.add(makeVolcano(2100, -3100, 1200, 2000));
  // mesa
  const prof = [[0, 0], [185, 0], [165, 18], [150, 40], [138, 62], [128, 70], [0, 70]];
  let mg = lathe(prof, 44).toNonIndexed();
  const p = mg.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
    const k = r < 1 ? 0 : (fbm2(Math.cos(a) * 4 + 3, Math.sin(a) * 4 + y * 0.03, 3) - 0.5) * 34 * (y < 69 ? 1 : 0.5);
    const rr = r + (r > 100 ? k : 0);
    p.setX(i, Math.cos(a) * rr); p.setZ(i, Math.sin(a) * rr);
    c.set(y > 66 ? 0x7fae58 : (Math.floor((y + vnoise(a * 5, 1) * 9) / 11) % 2 ? 0xb49a7c : 0x9a8474)).multiplyScalar(0.92 + vnoise(a * 9, y * 0.2) * 0.16);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  mg.setAttribute('color', new THREE.BufferAttribute(col, 3)); mg.computeVertexNormals();
  w.add(new THREE.Mesh(mg, wms.paint(0xffffff, { vcol: true, noise: 0.03, noiseAmt: 0.9, color2: 0xb0a8c0, stretch: [1, 0.25, 1], soft: 0.08, shade: 0x6c6690 })));
  // lab complex
  const lab = group([0, 70, -10]); w.add(lab);
  const white = wms.paint(0xf2efe6, { noise: 0.05, noiseAmt: 0.35, soft: 0.1, shade: 0x8f96c4 });
  const glass = wms.paint(0x2f4f86, { noise: 0.05, noiseAmt: 0.5, color2: 0x9fd0f0, soft: 0.2 });
  const dome = wms.paint(0x4fa0e0, { noise: 0.03, noiseAmt: 0.5, color2: 0xd0f0ff, soft: 0.06, shade: 0x5560b0 });
  const red = wms.paint(0xe0452a, { noiseAmt: 0.3 });
  lab.add(mesh(cyl(50, 56, 22, 28), white, [0, 11, 0]));
  lab.add(mesh(cyl(54.6, 55.6, 4.6, 40), glass, [0, 12, 0]));
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; lab.add(mesh(box(3, 23, 7), white, [Math.cos(a) * 54.5, 11.5, Math.sin(a) * 54.5], [0, (-a * 180) / Math.PI, 0])); }
  lab.add(mesh(cyl(60, 62, 2.2, 40), white, [0, 1.1, 0]));
  lab.add(mesh(new THREE.TorusGeometry(40.3, 1.3, 6, 40), white, [0, 23.5, 0], [90, 0, 0]));
  for (let i = 0; i < 8; i++) { const g = new THREE.TorusGeometry(40.2, 0.5, 4, 24, Math.PI); lab.add(mesh(g, white, [0, 23, 0], [0, (i / 8) * 180, 0])); }
  lab.add(mesh(box(22, 12, 14), white, [0, 6, 60])); lab.add(mesh(box(14, 7, 1), glass, [0, 4.5, 67.2])); lab.add(mesh(box(26, 1.6, 18), red, [0, 12.6, 60]));
  lab.add(mesh(cyl(54, 54, 2, 28), white, [0, 22, 0]));
  lab.add(mesh(new THREE.SphereGeometry(40, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), dome, [0, 23, 0]));
  lab.add(mesh(cyl(1, 1.6, 18, 6), red, [0, 71, 0]));
  // tower
  lab.add(mesh(cyl(6, 9, 96, 12), white, [58, 48, -30]));
  for (const y of [60, 78]) lab.add(mesh(cyl(13, 11, 4, 14), glass, [58, y, -30]));
  lab.add(mesh(cyl(14, 14, 1.5, 14), white, [58, 81, -30]));
  const ant = makeChimney(40, 1.6); ant.position.set(58, 96, -30); lab.add(ant);
  // dish
  const dish = group([-62, 0, 12]); lab.add(dish);
  dish.add(mesh(cyl(3, 5, 22, 8), white, [0, 11, 0]));
  const dg = new THREE.SphereGeometry(18, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.32);
  dish.add(mesh(dg, wms.paint(0xe8e6f0, { double: true, soft: 0.2, noiseAmt: 0.3 }), [0, 40, 4], [-130, 20, 0]));
  // annexes
  lab.add(mesh(box(46, 14, 30), white, [-20, 7, -62])); lab.add(mesh(box(47, 3, 31), glass, [-20, 8, -62]));
  lab.add(mesh(box(30, 10, 24), white, [44, 5, 44]));
  // catapult exit in the cliff (faces the sea, +Z)
  const exit = group([0, 34, 139]); w.add(exit);
  exit.add(mesh(box(34, 22, 8), wms.paint(0x70707e, { noiseAmt: 0.3 }), [0, 0, 0]));
  exit.add(mesh(box(26, 15, 8.4), wms.paint(0x14121c, { noiseAmt: 0 }), [0, -1, 0.3]));
  exit.add(mesh(box(34, 2.4, 9), wms.paint(0xf2c21e, { stripe: 3, noiseAmt: 0 }), [0, 11, 0.4]));
  w.exit = V3w(0, 33, 144);
  // silo
  const silo = group([SILO.x, 0, SILO.z]); w.add(silo);
  const conc = wms.paint(0xb9b6c0, { noise: 0.06, noiseAmt: 0.4 });
  silo.add(mesh(new THREE.RingGeometry(SILO.r, SILO.r + 16, 40), conc, [0, 0.7, 0], [-90, 0, 0]));
  silo.add(mesh(new THREE.RingGeometry(SILO.r, SILO.r + 4, 40), wms.paint(0xf2c21e, { stripe: 2.2, noiseAmt: 0 }), [0, 0.9, 0], [-90, 0, 0]));
  silo.add(mesh(new THREE.CylinderGeometry(SILO.r, SILO.r, 70, 32, 1, true), wms.paint(0x2a2a3a, { back: true, noiseAmt: 0.4, soft: 0.5 }), [0, -34.5, 0]));
  const steel = wms.paint(0x8d93a8, { noise: 0.05, noiseAmt: 0.4, soft: 0.05 });
  const doors = [];
  for (const s of [1, -1]) {
    const d = mesh(new THREE.CylinderGeometry(SILO.r + 0.5, SILO.r + 0.5, 1.6, 24, 1, false, s > 0 ? 0 : Math.PI, Math.PI), steel, [0, 0.2, 0]);
    silo.add(d); doors.push(d); d.userData.s = s;
  }
  const lift = mesh(cyl(SILO.r - 1.5, SILO.r - 1.5, 2, 32), wms.paint(0x70748a, { noiseAmt: 0.3 }), [0, -40, 0]);
  silo.add(lift);
  w.silo = { group: silo, doors, lift, open(k) { for (const d of doors) d.position.x = d.userData.s * k * (SILO.r + 2); } };
  // service buildings + road
  const road = wms.paint(0x6c6a78, { noise: 0.05, noiseAmt: 0.4 });
  w.add(mesh(box(260, 0.5, 16), road, [200, 0.1, -40]));
  const bb = new BoxBatch();
  for (const [x, z, bw, bh, bd] of [[250, -120, 40, 14, 24], [296, -130, 30, 22, 20], [410, -110, 36, 12, 30], [452, -60, 30, 18, 24]]) bb.box(x, 0, z, bw, bh, bd, new THREE.Color(0xe2dccd), new THREE.Color(0xb0aaa0));
  w.add(new THREE.Mesh(bb.build(), wms.paint(0xffffff, { vcol: true, win: true, noise: 0.05, noiseAmt: 0.35, soft: 0.03, shade: 0x7c7fae })));
  // trees
  const tg = []; const rng = mulberry(4);
  for (let i = 0; i < 240; i++) {
    const a = rng() * TAU, r = 200 + rng() * 700;
    const x = Math.cos(a) * r, z = Math.sin(a) * r - 80;
    if (z > 150 || Math.hypot(x - SILO.x, z - SILO.z) < 70) continue;
    for (let k = 0; k < 3; k++) { const s = 3 + rng() * 3; const g = new THREE.IcosahedronGeometry(s, 1); g.scale(1, 1.2, 1); g.translate(x + (rng() - 0.5) * 14, s * 0.9, z + (rng() - 0.5) * 14); tg.push(g); }
  }
  w.add(new THREE.Mesh(mergeGeometries(tg), wms.paint(0x4f8f4a, { noise: 0.1, noiseAmt: 0.8, color2: 0xa0d080, soft: 0.08, shade: 0x55689a })));
  return w;
}
function V3w(x, y, z) { return new THREE.Vector3(x, y, z); }

// open sea with rock stacks for the flight run (jet travels +Z)
export function makeSeaWorld(len = 5200) {
  const w = group();
  w.add(makeSea(-9000, 9000, -1500, len + 6000, 0x3a78c0));
  const far = makeMountains({ radius: 5200, height: 800, seed: 9, low: 0x5a7aa6, high: 0x8a9ac8, hazeMul: 0.22, depth: 900, snow: true, mask: (a) => 0.25 + 0.75 * smooth(-0.3, 0.6, Math.sin(a)) });
  far.position.z = len * 0.5; w.add(far); w.far = far;
  const rng = mulberry(31);
  const rocks = [], tops = [];
  for (let i = 0; i < 46; i++) {
    const z = 200 + rng() * len, side = rng() < 0.5 ? -1 : 1;
    const x = side * (95 + rng() * 520), h = 40 + rng() * 130, r = 16 + rng() * 34;
    const g = new THREE.CylinderGeometry(r * 0.55, r, h, 7, 3);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { p.setX(k, p.getX(k) + (rng() - 0.5) * r * 0.3); p.setZ(k, p.getZ(k) + (rng() - 0.5) * r * 0.3); }
    g.translate(x, h / 2 - 3, z); rocks.push(g.toNonIndexed());
    const t = new THREE.IcosahedronGeometry(r * 0.62, 1); t.scale(1, 0.45, 1); t.translate(x, h - 2, z); tops.push(t);
  }
  const rk = mergeGeometries(rocks); rk.computeVertexNormals();
  w.add(new THREE.Mesh(rk, wms.paint(0xa89a8c, { noise: 0.04, noiseAmt: 0.9, color2: 0xc0b0c8, stretch: [1, 0.3, 1], soft: 0.06, shade: 0x6a6490 })));
  w.add(new THREE.Mesh(mergeGeometries(tops), wms.paint(0x4f9a4a, { noise: 0.08, noiseAmt: 0.7, color2: 0xa0d080, soft: 0.08, shade: 0x55689a })));
  // drifting cloud banks
  const cl = [];
  for (let i = 0; i < 70; i++) {
    const z = 100 + rng() * (len + 800), x = (rng() - 0.5) * 900, y = 60 + rng() * 150;
    if (Math.abs(x) < 70 && y < 90) continue;
    const n = 3 + ((rng() * 4) | 0), s = 14 + rng() * 22;
    for (let k = 0; k < n; k++) { const g = new THREE.IcosahedronGeometry(s * (0.6 + rng() * 0.6), 2); g.scale(1.5, 0.6, 1.2); g.translate(x + (rng() - 0.5) * s * 2.4, y + (rng() - 0.5) * s * 0.3, z + (rng() - 0.5) * s * 2); cl.push(g); }
  }
  w.add(new THREE.Mesh(mergeGeometries(cl), wms.paint(0xffffff, { noise: 0.01, noiseAmt: 0.2, soft: 0.25, shade: 0xa8b4e0, hazeMul: 0.5 })));
  return w;
}
