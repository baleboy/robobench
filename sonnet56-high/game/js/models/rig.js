// Joint rig with keyframed poses, stepped at 12 drawings per second.
import { tween, onUpdate, ease, lerp } from '../engine/core.js';

export class Rig {
  /** joints: {name: Object3D}. Names ending in R get mirrored y/z rotation. */
  constructor(joints) {
    this.j = joints;
    this.base = {};
    this.cur = {};
    for (const k in joints) {
      this.base[k] = joints[k].position.clone();
      this.cur[k] = [0, 0, 0, 0, 0, 0];
    }
    this.token = 0;
    this.lastStep = -1;
    this.breath = 0;
    this.off = onUpdate((dt, t) => {
      const step = Math.floor(t * 12);
      if (step === this.lastStep) return;
      this.lastStep = step;
      this.apply(step / 12);
    });
  }
  apply(t = 0) {
    for (const k in this.j) {
      const o = this.j[k], c = this.cur[k], m = k.endsWith('R') ? -1 : 1;
      o.rotation.set(c[0], c[1] * m, c[2] * m);
      o.position.set(this.base[k].x + c[3] * m, this.base[k].y + c[4], this.base[k].z + c[5]);
    }
    if (this.breath && this.j.chest) {
      const s = Math.sin(t * 2.4);
      this.j.chest.position.y += s * .09 * this.breath;
      if (this.j.head) this.j.head.position.y += s * .03 * this.breath;
    }
  }
  /** pose: {joint:[rx,ry,rz,px,py,pz]}; joints not named return to rest. */
  pose(pose, dur = .4, e = ease.io, keep = false) {
    const token = ++this.token;
    const from = {}, to = {};
    for (const k in this.j) {
      from[k] = this.cur[k].slice();
      const p = pose[k];
      to[k] = p ? [0, 1, 2, 3, 4, 5].map(i => p[i] || 0) : (keep ? this.cur[k].slice() : [0, 0, 0, 0, 0, 0]);
    }
    if (dur <= 0) {
      for (const k in this.j) this.cur[k] = to[k];
      this.apply();
      return Promise.resolve();
    }
    return tween(dur, v => {
      if (token !== this.token) return;
      for (const k in this.j) for (let i = 0; i < 6; i++) this.cur[k][i] = lerp(from[k][i], to[k][i], v);
    }, e);
  }
}
