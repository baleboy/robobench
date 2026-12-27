// Global game stage: scene, camera director, loop.
import * as THREE from 'three';
import { Pipeline } from './render.js';
import { Backdrop, G } from './materials.js';
import { Runner, input, clamp, lerp, E, randS, tween, wait } from './core.js';
import { FX } from './fx.js';

class CamDirector {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3(0, 20, 80); this.look = new THREE.Vector3(0, 15, 0);
    this.fov = 40; this.roll = 0; this.up = new THREE.Vector3(0, 1, 0);
    this._shake = 0; this._shakeT = 0; this._shakeDur = 1; this._off = new THREE.Vector3(); this._st = 0;
    this.follow = null; // optional fn(dt) run each frame
  }
  // a cut: cancels any camera move still running in the background
  cut() { this._gen = (this._gen || 0) + 1; this.follow = null; }
  set(pos, look, fov, roll = 0) {
    this.cut();
    this.pos.set(pos[0], pos[1], pos[2]); this.look.set(look[0], look[1], look[2]);
    if (fov) this.fov = fov; this.roll = roll; this.up.set(0, 1, 0);
  }
  *move(dur, to, ease = E.inOut) {
    const gen = this._gen || 0;
    const p0 = this.pos.clone(), l0 = this.look.clone(), f0 = this.fov, r0 = this.roll;
    const p1 = to.pos && new THREE.Vector3(...to.pos), l1 = to.look && new THREE.Vector3(...to.look);
    yield* tween(dur, (k) => {
      if ((this._gen || 0) !== gen) return;          // superseded by a cut
      if (p1) this.pos.lerpVectors(p0, p1, k);
      if (l1) this.look.lerpVectors(l0, l1, k);
      if (to.fov !== undefined) this.fov = lerp(f0, to.fov, k);
      if (to.roll !== undefined) this.roll = lerp(r0, to.roll, k);
    }, ease);
  }
  shake(amp, dur = 0.5) { this._shake = amp; this._shakeDur = dur; this._shakeT = 0; }
  update(dt) {
    if (this.follow) this.follow(dt);
    const c = this.camera;
    if (this._shake > 0) {
      this._shakeT += dt; this._st += dt;
      const k = 1 - clamp(this._shakeT / this._shakeDur);
      if (this._st > 1 / 24) { this._st = 0; this._off.set(randS(1), randS(1), randS(0.3)).multiplyScalar(this._shake * k * k); }
      if (k <= 0) { this._shake = 0; this._off.set(0, 0, 0); }
    }
    c.position.copy(this.pos);
    c.fov = this.fov;
    c.up.copy(this.up);
    c.lookAt(this.look);
    if (this.roll) c.rotateZ(this.roll * Math.PI / 180);
    c.position.add(this._off.clone().applyQuaternion(c.quaternion));
    c.updateProjectionMatrix();
  }
}

export const game = {
  time: 0, frame: 0, paused: false, speed: 1,
  updaters: new Set(),
  state: {},
  init(canvas, stageEl) {
    this.canvas = canvas; this.stageEl = stageEl;
    this.pipe = new Pipeline(canvas);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 4 / 3, 0.5, 9000);
    this.camera.layers.enable(2);
    this.cam = new CamDirector(this.camera);
    this.backdrop = new Backdrop();
    this.backdrop.mesh.layers.set(2);
    this.scene.add(this.backdrop.mesh);
    this.runner = new Runner();
    this.film = this.pipe.fx;
    FX.init(this.scene, this.camera);
    input.init();
    this.resize();
    addEventListener('resize', () => this.resize());
  },
  resize() {
    const ww = innerWidth, wh = innerHeight;
    let h = wh, w = Math.round(h * 4 / 3);
    if (w > ww) { w = ww; h = Math.round(w * 3 / 4); }
    const s = this.stageEl.style;
    s.width = w + 'px'; s.height = h + 'px'; s.left = Math.round((ww - w) / 2) + 'px'; s.top = Math.round((wh - h) / 2) + 'px';
    s.fontSize = (h / 100) + 'px';
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const cap = Math.min(1, 1300 / (h * dpr));
    this._baseScale = dpr * cap;
    if (!this._dyn) this._dyn = { scale: 1, slow: 0 };
    this.pipe.setSize(w, h, this._baseScale * this._dyn.scale);
    this.w = w; this.h = h;
  },
  // safety net for slow GPUs: if the frame rate stays low, drop the internal resolution a notch
  _autoScale(rawDt) {
    const d = this._dyn;
    if (!d || rawDt > 0.25) return;                    // ignore tab switches / hitches
    d.slow = rawDt > 0.026 ? d.slow + rawDt : Math.max(0, d.slow - rawDt * 2);
    if (d.slow > 2.5 && d.scale > 0.65) {
      d.scale *= 0.8; d.slow = 0;
      this.pipe.setSize(this.w, this.h, this._baseScale * d.scale);
    }
  },
  run(gen) { return this.runner.start(gen); },
  // clear the 3D scene (keep backdrop)
  clearScene() {
    FX.clear();
    for (const c of [...this.scene.children]) if (c !== this.backdrop.mesh) this.scene.remove(c);
    this.updaters.clear();
    this.cam.follow = null;
  },
  tick(dt) {
    dt *= this.speed;
    this.time += dt; this.frame++;
    G.uTime.value = this.time;
    input.poll();
    this.runner.update(dt);
    for (const u of this.updaters) u(dt);
    FX.update(dt);
    this.cam.update(dt);
    if (this.onTick) this.onTick(dt);
  },
  render() {
    this.backdrop.update(this.camera);
    this.pipe.render(this.scene, this.camera);
  },
  start() {
    let last = performance.now();
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (this.paused) { last = now; return; }
      const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
      this._autoScale(raw);
      this.tick(dt); this.render();
    };
    requestAnimationFrame(loop);
  },
  // debug: advance simulated time (used for automated checks)
  adv(sec, step = 1 / 60) {
    let n = Math.round(sec / step);
    while (n-- > 0) this.tick(step);
    this.render();
    return this.time;
  },
  // film helpers
  *fade(to, dur = 0.5, color = 0x000000) {
    const f = this.film; f.uFadeCol.value.set(color);
    const from = f.uFade.value;
    yield* tween(dur, (k) => { f.uFade.value = lerp(from, to, k); }, E.lin);
  },
  *whiteFlash(dur = 0.4, peak = 1) {
    const f = this.film;
    yield* tween(dur, (k) => { f.uWhite.value = peak * (1 - k); }, E.out);
    f.uWhite.value = 0;
  },
  // impact frames: sequence of film modes held for a few frames each
  *impact(seq = [1, 0, 2, 0], hold = 0.05) {
    const f = this.film;
    for (const m of seq) { f.uImpact.value = m; yield* wait(hold); }
    f.uImpact.value = 0;
  },
  bars(on) { this.run(tween(0.4, (k) => { this.film.uBars.value = on ? k : 1 - k; })); },
};
