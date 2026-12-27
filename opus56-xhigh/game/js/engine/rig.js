// Pose-to-pose robot acting. FK torso/arms, analytic IK legs, sampled "on twos" so it moves like cels.
import * as THREE from 'three';
import { T, Ease, D2R, clamp } from './core.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(); const _m = new THREE.Matrix4(), _e = new THREE.Euler();
const KEYS = { hips: 'hips', spine: 'spine', chest: 'chest', head: 'head', neck: 'neck', jaw: 'jaw', tail: 'tail', tail2: 'tail2', tail3: 'tail3', sL: 'shoulderL', eL: 'elbowL', wL: 'wristL', sR: 'shoulderR', eR: 'elbowR', wR: 'wristR', hL: 'hipL', kL: 'kneeL', aL: 'ankleL', hR: 'hipR', kR: 'kneeR', aR: 'ankleR', gL: 'wingL', gR: 'wingR' };
const basis = (d, pole, out) => { const x = d.clone().normalize(), z = pole.clone().addScaledVector(x, -pole.dot(x)).normalize(), y = z.clone().cross(x); _m.makeBasis(x, y, z); return out.setFromRotationMatrix(_m); };

export class Rig {
  constructor(model, o = {}) {
    this.m = model; this.n = model.nodes; this.root = model.root; this.fps = o.fps ?? 12; this.foot = o.foot ?? { L: [1.88, 0], R: [-1.88, 0] }; this.ankleY = this.n.ankleL.getWorldPosition(V()).y; this.breath = o.breath ?? 1; this.breathF = o.breathF ?? 1.6;
    this.cur = { off: [0, 0, 0], fL: [this.foot.L[0], this.foot.L[1], 0, 6], fR: [-this.foot.R[0], this.foot.R[1], 0, 6] }; this.dst = null; this.t = 0; this.acc = 1; this.ik = true;
    this.hipsRest = this.n.hips.position.clone(); this.legs = {};
    for (const s of ['L', 'R']) { const h = this.n['hip' + s], k = this.n['knee' + s], a = this.n['ankle' + s]; this.legs[s] = { h, k, a, r1: k.position.clone(), r2: a.position.clone(), l1: k.position.length(), l2: a.position.length() }; }
    this.lock = new Set(); this.pos = V(); this.yaw = 0; this.pitch = 0; this.rollz = 0; this.on = true; this.y = 0; this.jit = 0; this.limp = 0;
  }
  set(p) { this.dst = null; this._merge(this.cur, p, 1, this.cur); this.acc = 1; return this; }
  _merge(from, to, t, out) { for (const k in to) { const b = to[k]; if (!Array.isArray(b)) continue; const a = from[k] || [0, 0, 0, 0]; out[k] = b.map((v, i) => (a[i] ?? 0) + (v - (a[i] ?? 0)) * t); } }
  /** Ease from the present pose to `p`. */
  to(p, dur = .4, e = 'io') { const from = structuredClone(this.cur), E = Ease[e] || e; const d = this.dst = { t: 0 }; if (dur <= 0) { this.set(p); return Promise.resolve(); } return T.until((dt) => { if (this.dst !== d) return true; d.t += dt; const u = Math.min(1, d.t / dur); this._merge(from, p, E(u), this.cur); return u >= 1; }); }
  async seq(list) { for (const [p, d, e] of list) await this.to(p, d, e); }
  update(dt) {
    if (!this.on) return; this.t += dt; this.acc += dt; const step = 1 / this.fps; const move = this.acc >= step; if (move) { this.acc = Math.min(this.acc - step, step); this.pose(); }
    const j = this.jit ? (Math.random() - .5) * this.jit : 0, j2 = this.jit ? (Math.random() - .5) * this.jit : 0;
    this.root.position.set(this.pos.x + j, this.pos.y + this.y, this.pos.z + j2); this.root.rotation.set(this.pitch, this.yaw, this.rollz, 'YXZ');
  }
  pose() {
    const c = this.cur, n = this.n, br = Math.sin(this.t * this.breathF) * this.breath;
    for (const k in KEYS) { const node = n[KEYS[k]]; if (!node) continue; const isLeg = 'hka'.includes(k[0]) && k.length === 2 && 'LR'.includes(k[1]); if ((this.ik && isLeg) || this.lock.has(k)) continue; const v = c[k] || [0, 0, 0]; let [x, y, z] = v; if (k[1] === 'R' && k.length === 2) { y = -y; z = -z; } if (k === 'chest') x += br * .9; if (k === 'sL' || k === 'sR') x += br * .8; if (k === 'tail') { y += Math.sin(this.t * 1.3) * 9; } if (k === 'tail2') y += Math.sin(this.t * 1.3 - .8) * 10; if (k === 'neck') x += br * 2.5; node.rotation.set(x * D2R, y * D2R, z * D2R, 'YXZ'); }
    n.hips.position.copy(this.hipsRest); n.hips.position.x += c.off[0]; n.hips.position.y += c.off[1] + br * .06 * (this.ik ? 1 : 0); n.hips.position.z += c.off[2];
    if (!this.ik) return;
    const Hq = n.hips.quaternion, Hi = Q().copy(Hq).invert();
    for (const s of ['L', 'R']) {
      const L = this.legs[s], sg = s === 'L' ? 1 : -1, f = c['f' + s]; const H = L.h.position.clone().applyQuaternion(Hq).add(n.hips.position); const yw = f[3] * D2R * sg; const A = new THREE.Vector3(f[0] * sg, this.ankleY + f[2], f[1]);
      const pole = new THREE.Vector3(Math.sin(yw) + sg * .12, 0, Math.cos(yw)); let D = A.clone().sub(H), d = D.length(); const mx = (L.l1 + L.l2) * .9995; if (d > mx) { D.multiplyScalar(mx / d); d = mx; } d = Math.max(d, Math.abs(L.l1 - L.l2) + .05);
      const u = D.clone().normalize(), a = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - a * a)); const po = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(); const K = H.clone().addScaledVector(u, a).addScaledVector(po, h);
      const q1 = basis(K.clone().sub(H), pole, Q()).multiply(basis(L.r1, new THREE.Vector3(0, 0, 1), Q()).invert()); L.h.quaternion.copy(Hi).multiply(q1);
      const q2 = basis(H.clone().add(D).sub(K), pole, Q()).multiply(basis(L.r2, new THREE.Vector3(0, 0, 1), Q()).invert()); L.k.quaternion.copy(q1).invert().multiply(q2);
      const qf = Q().setFromEuler(_e.set((f[4] || 0) * D2R, yw, 0, 'YXZ')); L.a.quaternion.copy(q2).invert().multiply(qf);
    }
  }
  /** Point given in the robot's own frame (x left, y up, z front) -> world. */
  rel(x, y, z) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return new THREE.Vector3(this.pos.x + x * c + z * s, this.pos.y + y, this.pos.z - x * s + z * c); }
  world(name, v = V(), local) { this.root.updateMatrixWorld(true); const o = this.n[name]; if (local) return o.localToWorld(v.copy(local)); return o.getWorldPosition(v); }
}
