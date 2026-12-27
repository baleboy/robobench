// Geometry + rig helpers for procedural models.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { clamp, lerp, E, DEG } from './core.js';

export { mergeGeometries };

export function mesh(geo, mat, pos, rot, scl) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG);
  if (scl) (typeof scl === 'number' ? m.scale.setScalar(scl) : m.scale.set(scl[0], scl[1], scl[2]));
  return m;
}
export function group(pos, rot) {
  const g = new THREE.Group();
  if (pos) g.position.set(pos[0], pos[1], pos[2]);
  if (rot) g.rotation.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG);
  return g;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const sphere = (r, ws = 20, hs = 14) => new THREE.SphereGeometry(r, ws, hs);
export const cyl = (rt, rb, h, seg = 20, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const cone = (r, h, seg = 16) => new THREE.ConeGeometry(r, h, seg);
export const torus = (r, t, seg = 24, tseg = 8) => new THREE.TorusGeometry(r, t, tseg, seg);

// tapered box: top face scaled (tx,tz) and shifted (sx,sz)
export function tbox(w, h, d, tx = 1, tz = 1, sx = 0, sz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = (y + h / 2) / h; // 0 bottom .. 1 top
    p.setX(i, p.getX(i) * lerp(1, tx, k) + sx * k);
    p.setZ(i, p.getZ(i) * lerp(1, tz, k) + sz * k);
  }
  g.computeVertexNormals();
  return g;
}
// extruded 2D polygon (points in XY), depth along Z, centered on Z
export function prism(pts, depth, bevel = 0) {
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}
// lathe from [radius, y] profile
export function lathe(profile, seg = 24) {
  // LatheGeometry faces outward only when y increases along the profile
  const pts = profile[0][1] > profile[profile.length - 1][1] ? [...profile].reverse() : profile;
  return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
}
// flat-shaded copy (hard edges -> ink lines on every crease)
export function flat(g) { const n = g.toNonIndexed(); n.computeVertexNormals(); return n; }

export function setLayer(obj, layer) { obj.traverse((o) => o.layers.set(layer)); return obj; }

// ------------------------------------------------------------------
// Rig: named joints with euler poses (degrees).
// ------------------------------------------------------------------
export class Rig {
  constructor(root) {
    this.root = root;
    this.joints = {};
    this.cur = {};   // name -> [x,y,z] degrees
    this.restPos = {};
    this.fps = 12;   // pose stepping ("on twos")
  }
  joint(name, parent, pos) {
    const j = new THREE.Group();
    j.name = name;
    if (pos) j.position.set(pos[0], pos[1], pos[2]);
    (parent || this.root).add(j);
    this.joints[name] = j; this.cur[name] = [0, 0, 0];
    this.restPos[name] = j.position.clone();
    return j;
  }
  apply() {
    for (const k in this.cur) {
      const c = this.cur[k];
      this.joints[k].rotation.set(c[0] * DEG, c[1] * DEG, c[2] * DEG);
    }
  }
  // full pose: unspecified joints return to rest
  set(pose) {
    for (const k in this.cur) {
      const p = pose[k];
      const c = this.cur[k];
      if (p) { c[0] = p[0]; c[1] = p[1]; c[2] = p[2]; } else { c[0] = c[1] = c[2] = 0; }
    }
    this.apply();
  }
  snapshot() { const s = {}; for (const k in this.cur) s[k] = this.cur[k].slice(); return s; }
  // generator: tween from current pose to target
  *to(pose, dur, ease = E.inOut, o = {}) {
    const from = this.snapshot();
    const fps = o.fps === undefined ? this.fps : o.fps;
    let t = 0;
    while (t < dur) {
      t += yield;
      let k = clamp(t / dur);
      if (fps && t < dur) k = Math.floor(k * dur * fps) / (dur * fps);
      k = ease(k);
      for (const n in this.cur) {
        const a = from[n], b = pose[n] || (o.partial ? a : ZERO), c = this.cur[n];
        c[0] = a[0] + (b[0] - a[0]) * k; c[1] = a[1] + (b[1] - a[1]) * k; c[2] = a[2] + (b[2] - a[2]) * k;
      }
      this.apply();
    }
    for (const n in this.cur) {
      const b = pose[n] || (o.partial ? null : ZERO); if (!b) continue;
      const c = this.cur[n]; c[0] = b[0]; c[1] = b[1]; c[2] = b[2];
    }
    this.apply();
  }
}
const ZERO = [0, 0, 0];

// mirror a pose: swap L/R joints and flip y/z rotations
export function mirrorPose(p) {
  const out = {};
  for (const k in p) {
    let n = k;
    if (k.endsWith('L')) n = k.slice(0, -1) + 'R'; else if (k.endsWith('R')) n = k.slice(0, -1) + 'L';
    out[n] = [p[k][0], -p[k][1], -p[k][2]];
  }
  return out;
}
