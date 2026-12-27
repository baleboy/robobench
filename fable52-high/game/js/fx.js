// Effects: flames, beams, cel explosions, lightning, hit stars, debris.
import * as THREE from 'three';
import { MatSet, shadeOf } from './materials.js';
import { clamp, lerp, rand, randS, E, TAU } from './core.js';
import { mergeVertices, mergeGeometries } from '../lib/BufferGeometryUtils.js';

const LAYER_FX = 1;
export const hdr = (hex, k = 1) => { const c = new THREE.Color(hex); c.r *= k; c.g *= k; c.b *= k; return c; };
export function addMat(hex, k = 1, o = {}) {
  return new THREE.MeshBasicMaterial({ color: hdr(hex, k), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: o.side ?? THREE.DoubleSide, depthTest: o.depthTest ?? true, opacity: o.opacity ?? 1 });
}
const fxLayer = (o) => { o.traverse((x) => x.layers.set(LAYER_FX)); return o; };

// ---- thruster flame (base at origin, pointing +Y) ----
const flickers = [];
export function makeFlame(r, len, core = 0xfff0a0, outer = 0xff7a18) {
  const g = new THREE.Group();
  const cg = new THREE.ConeGeometry(1, 1, 12, 1, true); cg.translate(0, 0.5, 0);
  const a = new THREE.Mesh(cg, addMat(outer, 1.3)); a.scale.set(r, len, r);
  const b = new THREE.Mesh(cg, addMat(core, 2.2)); b.scale.set(r * 0.55, len * 0.62, r * 0.55);
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), addMat(core, 2.0)); s.scale.setScalar(r * 0.8);
  g.add(a, b, s);
  fxLayer(g);
  g.userData.flick = { a, b, r, len };
  flickers.push(g);
  return g;
}

// ---- beam: unit length along +Z; scale.z = length ----
export function makeBeam(color = 0x60c8ff, radius = 1, coreK = 1.7) {
  const g = new THREE.Group();
  const cg = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); cg.rotateX(Math.PI / 2); cg.translate(0, 0, 0.5);
  const solid = (hex, k) => new THREE.MeshBasicMaterial({ color: hdr(hex, k), side: THREE.DoubleSide });
  const glow = new THREE.Mesh(cg, addMat(color, 0.55)); glow.scale.set(radius * 1.9, radius * 1.9, 1);
  const outer = new THREE.Mesh(cg, solid(color, 1.2)); outer.scale.set(radius, radius, 1);
  const core = new THREE.Mesh(cg, solid(0xffffff, coreK)); core.scale.set(radius * 0.5, radius * 0.5, 1);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), addMat(color, 1.6)); cap.scale.setScalar(radius * 1.6);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), solid(0xffffff, 1.6)); tip.scale.setScalar(radius * 1.2);
  g.add(glow, outer, core, cap, tip);
  fxLayer(g);
  g.userData.beam = { outer, core, cap, glow, radius };
  flickers.push(g);
  g.setLength = (l) => { outer.scale.z = l; core.scale.z = l; glow.scale.z = l; tip.position.z = l; };
  g.aim = (from, to) => { g.position.copy(from); g.lookAt(to); g.setLength(from.distanceTo(to)); };
  return g;
}

// jagged starburst (2D, faces camera)
function starGeo(spikes = 10, r0 = 0.35, r1 = 1, seed = 1) {
  const pts = [];
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s & 0xffff) / 0xffff; };
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * TAU;
    const r = i % 2 ? r0 * (0.7 + rnd() * 0.5) : r1 * (0.55 + rnd() * 0.45);
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  return new THREE.ShapeGeometry(new THREE.Shape(pts));
}
const STARS = [starGeo(9, 0.32, 1, 7), starGeo(12, 0.4, 1, 99), starGeo(7, 0.28, 1, 1234)];

class FXManager {
  constructor() { this.items = []; this.scene = null; this.cam = null; this.t = 0; this.puffPool = []; this.ms = new MatSet(); }
  init(scene, camera) { this.scene = scene; this.cam = camera; }
  clear() { for (const it of this.items) it.obj && it.obj.parent && it.obj.parent.remove(it.obj); this.items.length = 0; }
  add(obj, life, update, parent) {
    (parent || this.scene).add(obj);
    const it = { obj, life, t: 0, update };
    this.items.push(it);
    if (update) update(0, 0, obj, it);
    return it;
  }
  update(dt) {
    this.t += dt;
    // flame/beam flicker at 12fps
    const ft = Math.floor(this.t * 14);
    if (ft !== this._ft) {
      this._ft = ft;
      for (const g of flickers) {
        if (!g.visible) continue;
        const f = g.userData.flick;
        if (f) { const k = 0.82 + Math.random() * 0.36; f.a.scale.set(f.r * (0.9 + Math.random() * 0.2), f.len * k, f.r * (0.9 + Math.random() * 0.2)); f.b.scale.y = f.len * 0.62 * (0.8 + Math.random() * 0.4); }
        const b = g.userData.beam;
        if (b) { const k = 0.82 + Math.random() * 0.36; b.outer.scale.x = b.outer.scale.y = b.radius * k; b.glow.scale.x = b.glow.scale.y = b.radius * k * 1.9; b.core.scale.x = b.core.scale.y = b.radius * 0.5 * (0.75 + Math.random() * 0.5); b.cap.scale.setScalar(b.radius * (1.3 + Math.random() * 0.8)); }
      }
    }
    for (const it of this.items) {
      it.t += dt;
      const k = it.life > 0 ? clamp(it.t / it.life) : 0;
      if (it.update) it.update(k, dt, it.obj, it);
      if (it.life > 0 && it.t >= it.life) { it.dead = true; if (it.obj && it.obj.parent) it.obj.parent.remove(it.obj); if (it.onEnd) it.onEnd(); }
    }
    if (this.items.some((i) => i.dead)) this.items = this.items.filter((i) => !i.dead);
  }
  // ---- cel smoke/fire puff ----
  _puff() {
    let p = this.puffPool.pop();
    if (!p) {
      const ms = new MatSet();
      const mat = ms.cel(0xffffff, { thresh: 0.05, noHaze: true });
      p = new THREE.Mesh(PUFF_GEO[(Math.random() * PUFF_GEO.length) | 0], mat);
    }
    p.rotation.set(rand(TAU), rand(TAU), rand(TAU));
    return p;
  }
  // ramp: array of [lit, shade] colour pairs over life
  puff(pos, size, life, ramp, vel, o = {}) {
    const p = this._puff();
    p.position.copy(pos);
    const u = p.material.uniforms;
    const cols = ramp.map((r) => [new THREE.Color(r[0]), new THREE.Color(r[1])]);
    const v = vel ? vel.clone() : new THREE.Vector3();
    const grow = o.grow ?? 0.25, delay = o.delay ?? 0, drag = o.drag ?? 2.2, rise = o.rise ?? 0;
    const spin = randS(1.5);
    p.visible = delay <= 0;
    const it = this.add(p, life + delay, (k, dt, obj, self) => {
      const t = self.t - delay;
      if (t < 0) { obj.visible = false; return; }
      obj.visible = true;
      const kk = clamp(t / life);
      const f = kk * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(f)), ff = f - i;
      // stepped colour changes like cel repaint
      const st = ff < 0.5 ? 0 : 1;
      u.uColor.value.copy(cols[i + st][0]); u.uShade.value.copy(cols[i + st][1]);
      const sc = size * (E.out3(clamp(kk / grow)) * (1 + kk * 0.35)) * (kk > 0.72 ? 1 - E.in((kk - 0.72) / 0.28) : 1);
      obj.scale.setScalar(Math.max(sc, 0.001));
      obj.position.addScaledVector(v, dt);
      v.multiplyScalar(Math.max(0, 1 - drag * dt)); v.y += rise * dt;
      obj.rotation.z += spin * dt;
    }, o.parent);
    it.onEnd = () => this.puffPool.push(p);
    if (o.age) { it.t = delay + o.age; p.position.addScaledVector(v, o.age); }
    return it;
  }
  // ---- cartoon explosion ----
  explode(pos, size = 6, o = {}) {
    const n = o.count ?? 9;
    const fire = o.ramp ?? FIRE;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Vector3(randS(1), rand(-0.3, 1), randS(1)); if (o.bias) d.add(o.bias); d.normalize();
      const sp = size * rand(1.2, 3.2);
      this.puff(pos.clone().addScaledVector(d, size * 0.2), size * rand(0.45, 0.95), rand(0.8, 1.5) * (o.life ?? 1), fire, d.multiplyScalar(sp), { delay: i * 0.025, rise: size * 0.6 });
    }
    this.flash(pos, size * 2.4, o.flashCol ?? 0xfff2b0, 0.18);
    this.star(pos, size * 2.2, 0.14, o.starCol ?? 0xffffff);
    if (o.debris !== false) this.debris(pos, o.debrisCount ?? 8, size * 5, size * 0.09);
    if (o.ring) this.ring(pos, size * 4.5, 0.5, 0xffd890);
  }
  flash(pos, size, color = 0xffffff, life = 0.15, k = 3) {
    const m = new THREE.Mesh(SPH, addMat(color, k)); m.position.copy(pos); fxLayer(m);
    return this.add(m, life, (t, dt, o) => { o.scale.setScalar(size * (0.5 + t * 0.7)); o.material.opacity = 1 - t * t; });
  }
  star(pos, size, life = 0.14, color = 0xffffff, k = 3) {
    const m = new THREE.Mesh(STARS[(Math.random() * 3) | 0], addMat(color, k, { depthTest: false })); m.position.copy(pos); fxLayer(m);
    m.renderOrder = 50;
    const rot = rand(TAU);
    return this.add(m, life, (t, dt, o) => { o.quaternion.copy(this.cam.quaternion); o.rotateZ(rot + Math.floor(t * 3) * 0.5); o.scale.setScalar(size * (0.6 + t * 0.8)); });
  }
  ring(pos, size, life = 0.5, color = 0xffffff, normal) {
    const m = new THREE.Mesh(RING, addMat(color, 2)); m.position.copy(pos); fxLayer(m);
    if (normal) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal); else m.rotation.x = -Math.PI / 2;
    return this.add(m, life, (t, dt, o) => { o.scale.setScalar(size * E.out3(t) + 0.01); o.material.opacity = 1 - t; });
  }
  debris(pos, n, speed, size, color = 0x2a2535) {
    const mat = this.ms.cel(color, { noHaze: true });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(DEB[(Math.random() * DEB.length) | 0], mat);
      m.position.copy(pos); m.scale.setScalar(size * rand(0.5, 1.6));
      const v = new THREE.Vector3(randS(1), rand(0.2, 1.4), randS(1)).normalize().multiplyScalar(speed * rand(0.4, 1));
      const av = new THREE.Vector3(randS(8), randS(8), randS(8));
      const g = speed * 1.4;
      this.add(m, rand(0.9, 1.8), (t, dt, o) => { o.position.addScaledVector(v, dt); v.y -= g * dt; o.rotation.x += av.x * dt; o.rotation.y += av.y * dt; o.rotation.z += av.z * dt; if (t > 0.8) o.scale.multiplyScalar(0.9); });
    }
  }
  // sparks: bright additive streaks
  sparks(pos, n, speed, size, color = 0xffe890) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(SPARK, addMat(color, 3)); fxLayer(m);
      m.position.copy(pos);
      const v = new THREE.Vector3(randS(1), randS(1) + 0.3, randS(1)).normalize().multiplyScalar(speed * rand(0.4, 1));
      const g = speed * 1.2;
      this.add(m, rand(0.3, 0.7), (t, dt, o) => {
        o.position.addScaledVector(v, dt); v.y -= g * dt;
        o.lookAt(o.position.clone().add(v)); o.scale.set(size, size, size * (2 + v.length() * 0.12) * (1 - t));
      });
    }
  }
  dust(pos, size = 5, n = 6, o = {}) {
    n = Math.round(n * 1.6);
    for (let i = 0; i < n; i++) {
      const a = rand(TAU);
      const d = new THREE.Vector3(Math.cos(a), rand(0.05, 0.4), Math.sin(a));
      this.puff(pos.clone().addScaledVector(d, size * 0.8), size * rand(0.3, 0.62), rand(0.9, 1.5), o.ramp ?? DUST, d.multiplyScalar(size * rand(2.5, 5)), { rise: size * 0.2, delay: i * 0.015 });
    }
  }
  smoke(pos, size = 4, vel, life = 2.4, ramp = SMOKE) { return this.puff(pos, size, life, ramp, vel || new THREE.Vector3(randS(1), size * 1.2, randS(1)), { rise: size * 0.5, grow: 0.4, drag: 0.8 }); }
  // jagged lightning bolt between two points, re-randomised every few frames
  bolt(from, to, life = 0.5, o = {}) {
    const g = new THREE.Group(); fxLayer(g);
    const color = o.color ?? 0x80c8ff, width = o.width ?? 0.5, jag = o.jag ?? 0.12, segs = o.segs ?? 9;
    const coreM = addMat(0xffffff, 4), glowM = addMat(color, 1.8);
    const build = () => {
      while (g.children.length) g.remove(g.children[0]);
      const len = from.distanceTo(to);
      let prev = from.clone();
      for (let i = 1; i <= segs; i++) {
        const p = from.clone().lerp(to, i / segs);
        if (i < segs) p.add(new THREE.Vector3(randS(1), randS(1), randS(1)).multiplyScalar(len * jag));
        for (const [mat, w] of [[glowM, width * 2.6], [coreM, width]]) {
          const s = new THREE.Mesh(BOLT_SEG, mat);
          s.position.copy(prev); s.lookAt(p); s.scale.set(w, w, prev.distanceTo(p));
          g.add(s);
        }
        // occasional branch
        if (o.branch !== false && Math.random() < 0.3) {
          const q = p.clone().add(new THREE.Vector3(randS(1), randS(1), randS(1)).multiplyScalar(len * 0.18));
          const s = new THREE.Mesh(BOLT_SEG, coreM); s.position.copy(p); s.lookAt(q); s.scale.set(width * 0.6, width * 0.6, p.distanceTo(q)); g.add(s);
        }
        prev = p;
      }
      fxLayer(g);
    };
    let last = -1;
    return this.add(g, life, (t, dt, obj, self) => { const f = Math.floor(self.t * 14); if (f !== last) { last = f; build(); } });
  }
}
const SPH = new THREE.SphereGeometry(1, 16, 10);
const RING = new THREE.RingGeometry(0.82, 1, 40);
const SPARK = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0, -0.5); return g; })();
const BOLT_SEG = (() => { const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5); return g; })();
const DEB = [new THREE.TetrahedronGeometry(1), new THREE.BoxGeometry(1.4, 0.5, 1), new THREE.OctahedronGeometry(0.9)];
// scalloped cartoon puffs: a cluster of overlapping spheres
const PUFF_GEO = [11, 23, 37, 51].map((seed) => {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return (s & 0xffff) / 0xffff; };
  const parts = [];
  const core = new THREE.IcosahedronGeometry(0.72, 2); parts.push(core);
  const n = 6 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const r = 0.34 + rnd() * 0.26;
    const g = new THREE.IcosahedronGeometry(r, 2);
    const th = rnd() * TAU, ph = Math.acos(rnd() * 2 - 1), d = 0.78 - r * 0.45;
    g.translate(Math.sin(ph) * Math.cos(th) * d, Math.cos(ph) * d, Math.sin(ph) * Math.sin(th) * d);
    parts.push(g);
  }
  const m = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); const x = mergeVertices(g, 1e-4); x.computeVertexNormals(); return x; }));
  return m;
});
export const FIRE = [[0xfffbe0, 0xffe45a], [0xffe45a, 0xff9a1e], [0xffa51e, 0xe2441a], [0xe2541a, 0x8a2a2a], [0x6a5560, 0x3a2c40], [0x554a58, 0x30283a]];
export const FIRE_BLUE = [[0xffffff, 0xb0f0ff], [0xb0f0ff, 0x50a8ff], [0x60b0ff, 0x3050d0], [0x4060c0, 0x282868], [0x505078, 0x302c48]];
export const DUST = [[0xf2e8d0, 0xd2bfa4], [0xeadfc6, 0xc8b49c], [0xe2d6be, 0xbeaa94]];
export const SMOKE = [[0x77707e, 0x453c50], [0x6a6472, 0x3c3448], [0x5a5462, 0x342c40]];
export const SMOKE_W = [[0xffffff, 0xc8d0e8], [0xf4f4fa, 0xb8c0dc], [0xe8e8f0, 0xa8b0d0]];

export const FX = new FXManager();
