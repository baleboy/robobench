// Stages: the city under attack, the Institute and its lake, the pilot chute,
// the launch tunnel and the cockpit.
import * as THREE from 'three';
import { toon, shadeOf, glowMat } from '../engine/toon.js';
import { part, group, loft, ring, box, cyl, lathe, sphere, ext, tube, tagId, newId, newBgId, merge, paint as vpaint, crease } from '../engine/geo.js';
import { windowTile, streetTile, waterTile, metalTile, canvas, texture } from '../art/paint.js';
import { rnd, srand, onUpdate, TAU, lerp } from '../engine/core.js';

// ---------------------------------------------------------------- buildings
function quad(a, b, c, d, uvs) {
  const g = new THREE.BufferGeometry();
  const v = [...a, ...b, ...c, ...a, ...c, ...d];
  const u = [uvs[0], uvs[1], uvs[2], uvs[0], uvs[2], uvs[3]].flat();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.computeVertexNormals();
  return g;
}
function block(w, h, d, x, y, z, wall, roof, windows = true) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
  const uvw = len => windows ? [[0, 0], [len, 0], [len, h / 4], [0, h / 4]] : [[.01, .01], [.01, .01], [.01, .01], [.01, .01]];
  const nu = l => Math.max(1, Math.round(l / 3.6));
  const id = newBgId();
  const faces = [
    [quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], uvw(nu(w))), wall],
    [quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], uvw(nu(w))), wall],
    [quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], uvw(nu(d))), wall],
    [quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], uvw(nu(d))), wall],
    [quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [[.01, .01], [.01, .01], [.01, .01], [.01, .01]]), roof],
  ];
  return faces.map(([g, c]) => tagId(vpaint(g, c), id));
}
const WALLS = ['#e8dcc0', '#d8b8b0', '#b8cce0', '#e0c890', '#c8c8d4', '#a8c4b0', '#f0e8e0', '#c89880', '#9aa8d0'];
const ROOFS = ['#8a5060', '#4a5480', '#6a6a7a', '#b05a48', '#547a70'];

function building(x, z, w, d, h) {
  const wall = WALLS[rnd(WALLS.length) | 0], roof = ROOFS[rnd(ROOFS.length) | 0];
  const out = block(w, h, d, x, 0, z, wall, roof);
  out.push(...block(w + .5, .45, d + .5, x, h, z, roof, roof, false));
  if (h > 9 && rnd() < .6) out.push(...block(w * .6, h * .22, d * .6, x, h + .45, z, wall, roof));
  else if (rnd() < .6) out.push(...block(w * .3, 1.0, d * .35, x + w * .2, h + .45, z - d * .1, '#c8c8d0', roof, false));
  if (rnd() < .35) out.push(...block(.18, rnd(2, 4), .18, x - w * .25, h + .45, z + d * .2, '#d8403a', '#d8403a', false));
  return out;
}

export function buildTower() {
  const g = new THREE.Group();
  const red = toon('#e2482e'), white = toon('#f0ece0');
  const H = 46, levels = 9;
  const half = k => lerp(6.5, .5, Math.pow(k, .62));
  for (let i = 0; i < levels; i++) {
    const k0 = i / levels, k1 = (i + 1) / levels, y0 = k0 * H, y1 = k1 * H, a = half(k0), b = half(k1), m = i % 2 ? white : red;
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      part(g, tube([[sx * a, y0, sz * a], [sx * b, y1, sz * b]], () => .26, 1, 5), m);
    }
    for (const s of [-1, 1]) {
      part(g, tube([[-a, y0, s * a], [b, y1, s * b]], () => .11, 1, 4), m);
      part(g, tube([[a, y0, s * a], [-b, y1, s * b]], () => .11, 1, 4), m);
      part(g, tube([[s * a, y0, -a], [s * b, y1, b]], () => .11, 1, 4), m);
      part(g, tube([[-b, y1, s * b], [b, y1, s * b]], () => .14, 1, 4), m);
    }
  }
  part(g, box(4.4, 1.6, 4.4), white, [0, H * .33, 0]);
  part(g, box(2.4, 1.4, 2.4), red, [0, H * .68, 0]);
  part(g, cyl(.08, .3, 9, 6), white, [0, H + 4, 0]);
  return g;
}

export function buildCity({ lit = false } = {}) {
  const root = new THREE.Group();
  srand(2024);
  const tile = windowTile(lit);
  const mat = toon('#ffffff', { map: tile, vcol: true, shade: '#9a8ac0', haze: .2 });
  const far = [], near = [];
  // background blocks
  for (let gz = -22; gz > -190; gz -= 14) {
    for (let gx = -210; gx <= 210; gx += 13) {
      if (rnd() < .22) continue;
      const depth = (-gz - 22) / 168;
      const h = rnd(2, 5.5) + (rnd() < .1 + depth * .2 ? rnd(4, 14) * (.3 + depth) : 0);
      far.push(...building(gx + rnd(-2, 2), gz + rnd(-2, 2), rnd(5, 9.5), rnd(5, 9), h));
    }
  }
  // side districts, leaving the arena open
  for (let gz = -10; gz <= 30; gz += 12) {
    for (let gx = -190; gx <= 190; gx += 13) {
      if (Math.abs(gx) < 46 || rnd() < .2) continue;
      far.push(...building(gx + rnd(-2, 2), gz + rnd(-2, 2), rnd(5, 9), rnd(5, 8), rnd(2, 6)));
    }
  }
  // low foreground roofs
  for (let gx = -90; gx <= 90; gx += 11) near.push(...building(gx + rnd(-2, 2), rnd(26, 36), rnd(5, 9), rnd(5, 8), rnd(1.0, 2.4)));
  root.add(new THREE.Mesh(merge(far), mat));
  root.add(new THREE.Mesh(merge(near), mat));

  const street = streetTile();
  const ground = new THREE.PlaneGeometry(900, 900).toNonIndexed();
  const gm = part(root, ground, toon('#ffffff', { map: street, uvScale: [20, 20], shade: '#7a6a98', haze: .1 }), [0, -.02, 0], [-Math.PI / 2, 0, 0], null, newBgId());
  const tower = buildTower();
  tower.position.set(30, 0, -58);
  root.add(tower);

  // buildings that can be knocked down
  const props = [];
  const spots = [[-27, -13, 6, 9], [-8, -19, 7, 6], [9, -18, 6, 10], [27, -12, 7, 7], [-42, 6, 6, 7], [42, 4, 6, 8]];
  for (const [x, z, w, h] of spots) {
    const g = group(root, [x, 0, z]);
    g.add(new THREE.Mesh(merge(building(0, 0, w, w * .85, h)), mat));
    g.userData = { x, z, h, down: 0 };
    props.push(g);
  }
  const smash = (i, dir = 1) => {
    const g = props[i % props.length];
    if (g.userData.down) return g;
    g.userData.down = 1; g.userData.dir = dir;
    let t = 0;
    const off = onUpdate(dt => {
      t = Math.min(1, t + dt * 1.1);
      g.position.y = -g.userData.h * .62 * t * t;
      g.rotation.z = -.38 * dir * t * t;
      if (t >= 1) off();
    });
    return g;
  };
  const restore = () => props.forEach(g => { g.userData.down = 0; g.position.y = 0; g.rotation.z = 0; });
  return { root, props, smash, restore, tower, ground: gm };
}

// ---------------------------------------------------------------- the Institute
export function buildInstitute() {
  const root = new THREE.Group();
  srand(88);
  const grass = toon('#6f9a52', { shade: '#3c5a48' });
  const rock = toon('#9a7a68', { shade: '#503a58' });
  // meadow with a round hole for the lake
  const land = new THREE.RingGeometry(36, 900, 64, 8).toNonIndexed();
  part(root, land, grass, [0, 0, 0], [-Math.PI / 2, 0, 0]);
  part(root, lathe([[36, -.1], [37.5, .9], [40, .9], [41.5, 0]], 64, 30), toon('#cfc4b0'));
  // shaft under the lake
  const metal = metalTile('#5a6490');
  const shaft = new THREE.CylinderGeometry(35.5, 35.5, 40, 48, 1, true).toNonIndexed();
  part(root, shaft, toon('#ffffff', { map: metal, uvScale: [14, 2], side: THREE.BackSide, shade: '#6a5a98' }), [0, -20, 0]);
  part(root, new THREE.CircleGeometry(35.5, 48).toNonIndexed(), toon('#2a2448'), [0, -39, 0], [-Math.PI / 2, 0, 0]);
  const lights = [];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU;
    lights.push(part(root, box(.8, 34, .8), glowMat('#ffb836', .5), [Math.cos(a) * 34.6, -20, Math.sin(a) * 34.6]));
  }
  // water: two halves that slide apart
  const water = waterTile();
  const waterMat = toon('#ffffff', { map: water, uvScale: [2.4, 2.4], shade: '#88a0d0', unique: true });
  const halves = [];
  for (const s of [0, 1]) {
    const h = group(root, [0, .25, 0]);
    part(h, new THREE.CircleGeometry(36.2, 40, s ? -Math.PI / 2 : Math.PI / 2, Math.PI).toNonIndexed(), waterMat, [0, 0, 0], [-Math.PI / 2, 0, 0]);
    part(h, box(.9, 1.2, 72), toon('#8a92b8'), [s ? .45 : -.45, -.7, 0]);
    halves.push(h);
  }
  const open = k => { halves[0].position.x = -k * 37; halves[1].position.x = k * 37; };

  // institute on its bluff
  const lab = group(root, [-62, 0, -52], [0, .45, 0]);
  part(lab, loft([[0, ring.ell(46, 34, 11)], [5, ring.ell(38, 28, 11)], [8.5, ring.ell(34, 25, 11)]], { smooth: 20 }), rock);
  part(lab, loft([[8.5, ring.ell(34, 25, 11)], [9.2, ring.ell(32, 23, 11)]]), grass);
  const white = toon('#eef0f6', { shade: '#9296c4', spec: 1 }), trim = toon('#d8413a'), glass = toon('#58c8ee', { shade: '#2a5aa0', spec: 1, glow: .12 });
  part(lab, cyl(9, 10, 6, 24), white, [0, 12, 0]);
  part(lab, cyl(10.1, 10.1, 1.5, 24), glass, [0, 13, 0]);
  part(lab, cyl(9.6, 9.6, .8, 24), trim, [0, 15.2, 0]);
  part(lab, sphere(8.6, 24, 12, 0, TAU, 0, Math.PI / 2), white, [0, 15.4, 0]);
  part(lab, box(1.2, 7, 6), glass, [0, 18.5, 4.6], [-.5, 0, 0]);
  for (const [x, z, h, r] of [[-12, 4, 20, 2.6], [12, -3, 14, 3.2], [8, 9, 9, 2.4]]) {
    part(lab, cyl(r, r * 1.15, h, 16), white, [x, 9 + h / 2, z]);
    part(lab, cyl(r * 1.25, r * 1.25, 1.6, 16), glass, [x, 9 + h - 2, z]);
    part(lab, sphere(r, 14, 8, 0, TAU, 0, Math.PI / 2), trim, [x, 9 + h, z]);
  }
  part(lab, ext([[-3.4, 3], [-1.9, 3], [0, -.3], [1.9, 3], [3.4, 3], [0, -3]], .8, .1), trim, [0, 11.8, 10.2]);
  const dish = group(lab, [-12, 30, 4]);
  part(dish, cyl(.3, .3, 3, 8), white, [0, 0, 0]);
  part(dish, lathe([[.3, 0], [3, .8], [4.4, 2], [4.2, 2.1], [2.8, 1.1], [.2, .5]], 20, 40), white, [0, 1.6, 1], [1.1, 0, 0]);
  // trees
  const trees = [];
  const leaf = toon('#3f7a46', { shade: '#1f4044' }), trunk = toon('#6a4434');
  const crown = loft([[0, ring.ell(3.4, 3.4, 8)], [3, ring.ell(2.1, 2.1, 8)], [2.6, ring.ell(2.7, 2.7, 8)], [6, ring.ell(.1, .1, 8)]], { smooth: 30 });
  for (let i = 0; i < 260; i++) {
    const a = rnd(TAU), d = rnd(46, 170), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z > 20 && Math.abs(x) < 55) continue;
    if (Math.hypot(x + 62, z + 52) < 28) continue;
    const s = rnd(.7, 1.5);
    const g = crown.clone(); g.deleteAttribute('aId'); tagId(g);
    g.scale(s, s, s); g.translate(x, 1.2 * s, z);
    trees.push(g);
  }
  root.add(new THREE.Mesh(merge(trees), leaf));
  // platform that lifts the hero
  const platform = group(root, [0, -34, 0]);
  part(platform, cyl(11, 11, 1.4, 32), toon('#8a92b8', { spec: 1 }), [0, -.7, 0]);
  part(platform, cyl(11.6, 11.6, .5, 32), toon('#f5c32c'), [0, -1.2, 0]);
  part(platform, cyl(2.5, 2.5, 40, 12), toon('#4a4a70'), [0, -21, 0]);

  const update = (dt, t) => {
    water.offset.set(0, 0);
    waterMat.uniforms.uUvOff.value.set(Math.floor(t * 8) / 8 * .014, Math.floor(t * 8) / 8 * .009);
    dish.rotation.y = t * .5;
    lights.forEach((l, i) => l.visible = (Math.floor(t * 9) + i) % 3 !== 0);
  };
  return { root, open, platform, lab, update, halves };
}

// ---------------------------------------------------------------- pilot chute
export function buildChute() {
  const root = new THREE.Group();
  srand(404);
  const pts = [[0, 0, 0], [0, -6, -30], [14, -22, -62], [6, -44, -96], [-18, -58, -126], [-12, -80, -160], [12, -96, -190], [8, -112, -224], [0, -122, -258], [0, -126, -292]];
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const length = curve.getLength();
  const R = 4.4, segs = 420;
  // tube with stable "up" so steering angle maps to a direction
  const frame = s => {
    const u = Math.min(1, Math.max(0, s / length));
    const p = curve.getPointAt(u), t = curve.getTangentAt(u).normalize();
    if (s < 0) p.addScaledVector(t, s);
    const side = new THREE.Vector3().crossVectors(t, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(side, t).normalize();
    return { p, t, side, up };
  };
  // position at distance s, angle a (0 = floor), radius r from axis
  const at = (s, a, r) => {
    const f = frame(s);
    return { ...f, pos: f.p.clone().addScaledVector(f.side, Math.sin(a) * r).addScaledVector(f.up, -Math.cos(a) * r), down: f.side.clone().multiplyScalar(Math.sin(a)).addScaledVector(f.up, -Math.cos(a)) };
  };
  const tubeGeo = (r0, a0, a1, nA, uRep) => {
    const v = [], uv = [], nn = [];
    for (let i = 0; i < segs; i++) for (let j = 0; j < nA; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]];
      for (const [ii, jj] of q) {
        const s = ii / segs * length, a = a0 + (a1 - a0) * jj / nA, f = at(s, a, r0);
        v.push(f.pos.x, f.pos.y, f.pos.z); uv.push(s / 9, jj / nA * uRep);
        nn.push(-f.down.x, -f.down.y, -f.down.z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
    return g;
  };
  const wall = toon('#ffffff', { map: metalTile('#8290b8', false), shade: '#7a6aa8', side: THREE.DoubleSide, fog: 1, unique: true });
  const floor = toon('#ffffff', { map: metalTile('#b8406a', true), shade: '#8a5a88', side: THREE.DoubleSide, fog: 1, unique: true });
  part(root, tubeGeo(R, .7, TAU - .7, 28, 6), wall);
  part(root, tubeGeo(R, -.7, .7, 8, 1), floor);
  for (const a of [-.72, .72, -2.3, 2.3]) {
    const line = [];
    for (let s = 0; s <= length; s += 3) line.push(at(s, a, R - .22).pos.toArray());
    part(root, tube(line, () => .13, 300, 4), glowMat(Math.abs(a) < 1 ? '#ffd23f' : '#6ff6ff', .75));
  }
  const hoops = [];
  for (let s = 14, i = 0; s < length - 6; s += 13, i++) {
    const f = frame(s);
    const t = new THREE.Mesh(tagId(new THREE.TorusGeometry(R - .12, .24, 6, 36).toNonIndexed()), i % 4 === 0 ? glowMat('#ff7ab8', .7) : toon('#f2c234', { spec: 1 }));
    t.position.copy(f.p); t.lookAt(f.p.clone().add(f.t));
    root.add(t); hoops.push(t);
  }
  return { root, curve, length, frame, at, R };
}

// ---------------------------------------------------------------- launch tunnel
export function buildTunnel() {
  const root = new THREE.Group();
  const tex = metalTile('#5c6894', true);
  const g = new THREE.CylinderGeometry(9, 9, 420, 28, 1, true).toNonIndexed();
  part(root, g, toon('#ffffff', { map: tex, uvScale: [6, 40], side: THREE.BackSide, shade: '#6a5a90', fog: 1 }), [0, 0, -200], [Math.PI / 2, 0, 0]);
  for (let z = 0; z > -400; z -= 14) {
    part(root, new THREE.TorusGeometry(8.7, .35, 5, 40).toNonIndexed(), toon('#2e2a52'), [0, 0, z]);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + .52;
      part(root, box(.5, 1.8, .4), glowMat((z / 14) % 2 ? '#ffd23f' : '#7ef8ff', .9), [Math.cos(a) * 8.4, Math.sin(a) * 8.4, z], [0, 0, a]);
    }
  }
  for (const a of [-2.2, -.95]) part(root, box(.5, .3, 420), glowMat('#ff5030', .7), [Math.cos(a) * 8.6, Math.sin(a) * 8.6, -200]);
  const exit = part(root, new THREE.CircleGeometry(9, 32).toNonIndexed(), glowMat('#eaf6ff', 1.1), [0, 0, -404]);
  return { root, exit };
}

// ---------------------------------------------------------------- cockpit of the Vyber Hawk
export function buildCockpit() {
  const root = new THREE.Group(); // camera space: looking down -z, eye at origin
  const frame = toon('#b8323a', { fog: 0, spec: 1 }), panel = toon('#3c4470', { fog: 0, spec: 1 }), dark = toon('#22203c', { fog: 0 });
  const metal = toon('#aab2cc', { fog: 0, spec: 1 }), gold = toon('#f2bc34', { fog: 0, spec: 1 });
  // canopy ribs
  const arc = (z, r, y, th) => {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI * (i / 14);
      pts.push([Math.cos(a) * r, y + Math.sin(a) * r * .74, z]);
    }
    part(root, tube(pts, () => th, 30, 6), frame);
  };
  arc(-2.6, 1.95, -.55, .075);
  arc(-.9, 2.0, -.55, .1);
  for (const s of [-1, 1]) {
    part(root, tube([[s * 1.95, -.55, -2.6], [s * 2.0, -.55, -.9]], () => .11, 2, 6), frame);
    part(root, tube([[s * .42, .86, -2.6], [s * .66, .92, -.9]], () => .035, 2, 5), frame);
    part(root, box(.75, .28, 2.0), panel, [s * 1.62, -.92, -1.8], [0, s * .1, s * .28]);
    for (let i = 0; i < 5; i++) part(root, box(.09, .07, .09), glowMat(['#ff5040', '#ffd23f', '#7fffa0'][i % 3], .5), [s * (1.42 + (i % 2) * .14), -.74, -2.3 + i * .24]);
    part(root, box(.2, .05, .34), dark, [s * 1.62, -.73, -1.2], [0, 0, s * .28]);
  }
  // nose of the jet beyond the windscreen
  part(root, loft([[-2.6, ring.ell(2.3, .8)], [-.6, ring.ell(1.4, .55)], [1.8, ring.ell(.12, .1)]], { smooth: 60 }), toon('#eceef4', { fog: 0, spec: 1 }), [0, -1.66, -4.4], [-Math.PI / 2, 0, 0]);
  part(root, box(.3, .06, 3.2), frame, [0, -1.14, -4.5], [-.08, 0, 0]);

  // instrument panel with painted, animated screens
  const [c, x] = canvas(1024, 384);
  const tex = texture(c);
  const state = { charge: 0, lock: 0, warn: 0 };
  const draw = t => {
    x.fillStyle = '#2b3058'; x.fillRect(0, 0, 1024, 384);
    x.lineWidth = 6; x.strokeStyle = '#11102a'; x.strokeRect(8, 8, 1008, 368);
    const dial = (cx, cy, r, v, label) => {
      x.fillStyle = '#c9cde0'; x.beginPath(); x.arc(cx, cy, r + 12, 0, TAU); x.fill(); x.stroke();
      x.fillStyle = '#10122a'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
      x.strokeStyle = '#e8f0ff'; x.lineWidth = 4;
      for (let i = 0; i <= 10; i++) { const a = Math.PI * .75 + i / 10 * Math.PI * 1.5; x.beginPath(); x.moveTo(cx + Math.cos(a) * r * .72, cy + Math.sin(a) * r * .72); x.lineTo(cx + Math.cos(a) * r * .9, cy + Math.sin(a) * r * .9); x.stroke(); }
      const a = Math.PI * .75 + v * Math.PI * 1.5;
      x.strokeStyle = '#ff5038'; x.lineWidth = 9; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * r * .8, cy + Math.sin(a) * r * .8); x.stroke();
      x.fillStyle = '#ffd23f'; x.font = '26px Dela'; x.textAlign = 'center'; x.fillText(label, cx, cy + r * .55);
      x.strokeStyle = '#11102a'; x.lineWidth = 6;
    };
    dial(130, 130, 80, state.charge * .9 + Math.sin(t * 9) * .02, 'ROT');
    dial(894, 130, 80, .5 + Math.sin(t * 2.3) * .2 + state.charge * .3, 'ALT');
    // radar
    x.fillStyle = '#062a22'; x.fillRect(372, 40, 280, 220); x.strokeRect(372, 40, 280, 220);
    x.strokeStyle = '#3be089'; x.lineWidth = 2.5;
    for (let r = 30; r <= 110; r += 36) { x.beginPath(); x.arc(512, 150, r, 0, TAU); x.stroke(); }
    x.beginPath(); x.moveTo(372, 150); x.lineTo(652, 150); x.moveTo(512, 40); x.lineTo(512, 260); x.stroke();
    x.lineWidth = 6; x.beginPath(); x.moveTo(512, 150); x.lineTo(512 + Math.cos(t * 3) * 108, 150 + Math.sin(t * 3) * 108); x.stroke();
    x.fillStyle = state.warn ? '#ff4030' : '#b8ffd0';
    x.beginPath(); x.arc(560, 105, 8 + Math.sin(t * 8) * 3, 0, TAU); x.fill();
    // photon charge bar
    x.strokeStyle = '#11102a'; x.lineWidth = 6;
    x.fillStyle = '#10122a'; x.fillRect(232, 290, 560, 52); x.strokeRect(232, 290, 560, 52);
    for (let i = 0; i < 20; i++) {
      x.fillStyle = i / 20 < state.charge ? (i > 14 ? '#ff4a32' : i > 8 ? '#ffd23f' : '#58f0c0') : '#2a2f55';
      x.fillRect(242 + i * 27, 298, 21, 36);
    }
    x.fillStyle = '#fff'; x.font = '30px Dela'; x.textAlign = 'center'; x.fillText('光子力 PHOTON', 512, 376);
    for (let i = 0; i < 8; i++) {
      x.fillStyle = Math.sin(t * 4 + i * 2.1) > 0 ? ['#ff5040', '#ffd23f', '#58f0c0', '#6ab8ff'][i % 4] : '#1c1e3c';
      x.beginPath(); x.arc(262 + (i % 4) * 26, 90 + Math.floor(i / 4) * 40, 10, 0, TAU); x.fill(); x.stroke();
      x.beginPath(); x.arc(684 + (i % 4) * 26, 190 + Math.floor(i / 4) * 40, 10, 0, TAU); x.fill(); x.stroke();
    }
    tex.needsUpdate = true;
  };
  const screenMat = toon('#ffffff', { map: tex, unlit: true, fog: 0, glow: .08, unique: true });
  part(root, box(3.1, .75, .25), panel, [0, -1.12, -2.3], [-.45, 0, 0]);
  part(root, new THREE.PlaneGeometry(2.36, .885).toNonIndexed(), screenMat, [0, -1.02, -2.05], [-.45, 0, 0]);
  part(root, box(2.7, .1, .34), metal, [0, -.64, -2.45]);
  // control sticks and gloved hands
  const sticks = [];
  for (const s of [-1, 1]) {
    const g = group(root, [s * 1.0, -1.12, -1.55]);
    part(g, cyl(.05, .07, .5, 8), metal, [0, .15, 0]);
    part(g, cyl(.085, .085, .28, 10), dark, [0, .45, 0]);
    part(g, sphere(.09, 10, 8), glowMat('#ff4030', .4), [0, .62, 0]);
    part(g, box(.24, .2, .22, .4), toon('#eef0f6', { fog: 0 }), [0, .42, .03]);
    for (let i = 0; i < 4; i++) part(g, box(.24, .045, .07, .4), toon('#eef0f6', { fog: 0 }), [-s * .02, .35 + i * .05, -.11]);
    part(g, loft([[0, ring.oct(.2, .2)], [.75, ring.oct(.3, .3)]]), toon('#d8362c', { fog: 0 }), [s * .06, .38, .1], [1.95, 0, -s * .35]);
    part(g, cyl(.14, .14, .09, 10), gold, [s * .08, .34, .18], [1.95, 0, -s * .35]);
    sticks.push(g);
  }
  let last = -1;
  const update = (dt, t) => {
    const f = Math.floor(t * 12);
    if (f !== last) { last = f; draw(f / 12); }
  };
  draw(0);
  return { root, state, sticks, update };
}

// ---------------------------------------------------------------- open sea and coast for the flight
export function buildSeascape() {
  const root = new THREE.Group();
  srand(1500);
  const water = waterTile();
  const wm = toon('#ffffff', { map: water, uvScale: [40, 40], shade: '#90a8d8', unique: true });
  part(root, new THREE.PlaneGeometry(2000, 2000).toNonIndexed(), wm, [0, -30, -400], [-Math.PI / 2, 0, 0]);
  const rock = toon('#8a7060', { shade: '#463256' }), grass = toon('#5f8e4c', { shade: '#2e5048' });
  const islands = [];
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const g = group(root, [side * rnd(28, 140), -30, -i * 22 + rnd(-10, 10)]);
    const s = rnd(5, 17);
    part(g, loft([[0, ring.ell(s * 2.2, s * 1.8, 9)], [s * .55, ring.ell(s * 1.3, s * 1.1, 9)], [s * 1.0, ring.ell(s * .5, s * .45, 9)]], { smooth: 15 }), rock);
    part(g, loft([[s * .72, ring.ell(s * 1.06, s * .92, 9)], [s * 1.08, ring.ell(s * .44, s * .4, 9)], [s * 1.25, ring.ell(.1, .1, 9)]], { smooth: 25 }), grass);
    if (rnd() < .6) for (let k = 0; k < 4; k++) {
      const a = rnd(TAU), d = rnd(s * .1, s * .45);
      part(g, loft([[0, ring.ell(2.4, 2.4, 7)], [2.4, ring.ell(1.4, 1.4, 7)], [2.0, ring.ell(1.9, 1.9, 7)], [4.6, ring.ell(.1, .1, 7)]]), toon('#2f6a44', { shade: '#183a40' }), [Math.cos(a) * d, s * 1.0, Math.sin(a) * d], null, rnd(.8, 1.4));
    }
    if (rnd() < .35) part(g, loft([[0, ring.ell(s * .5, s * .45, 7, s * .5)], [s * 1.5, ring.ell(s * .28, s * .22, 7, s * .6)], [s * 1.9, ring.ell(.1, .1, 7, s * .62)]], { smooth: 15 }), rock, [s * .5, 0, 0]);
    g.rotation.y = rnd(TAU);
    g.scale.y = rnd(.55, 1.25);
    islands.push(g);
  }
  const update = (dt, t) => { wm.uniforms.uUvOff.value.set(0, Math.floor(t * 12) / 12 * .06); };
  return { root, update };
}
