// Game clock, scripted waits/tweens, input and camera rig.
import * as THREE from 'three';

export const clock = { t: 0, dt: 0, frame: 0, speed: 1 };
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = k => k * k * (3 - 2 * k);
export const ease = {
  lin: k => k,
  in: k => k * k,
  out: k => 1 - (1 - k) * (1 - k),
  io: k => (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
  in3: k => k * k * k,
  out3: k => 1 - Math.pow(1 - k, 3),
  io3: k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  back: k => { const c = 2.2; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  elastic: k => k === 0 || k === 1 ? k : Math.pow(2, -10 * k) * Math.sin((k * 10 - .75) * TAU / 3) + 1,
};
// Limited animation: quantise time to "drawings per second".
export const onTwos = (t, fps = 12) => Math.floor(t * fps) / fps;

let seed = 1234567;
export function srand(s) { seed = s; }
export function rnd(a = 1, b) {
  seed = (seed * 16807) % 2147483647;
  const r = (seed - 1) / 2147483646;
  return b === undefined ? r * a : a + r * (b - a);
}

const updaters = new Set();
const timers = [];
export function onUpdate(fn) { updaters.add(fn); return () => updaters.delete(fn); }

export function stepClock(rawDt) {
  const dt = Math.min(rawDt, 1 / 20) * clock.speed;
  clock.dt = dt; clock.t += dt; clock.frame++;
  for (const fn of [...updaters]) fn(dt, clock.t);
  for (let i = timers.length - 1; i >= 0; i--) {
    const tm = timers[i];
    const k = tm.dur > 0 ? clamp((clock.t - tm.start) / tm.dur) : 1;
    if (tm.fn) tm.fn(tm.ease(k), k);
    if (k >= 1 || tm.cancelled) { timers.splice(i, 1); tm.resolve(); }
  }
}
export function wait(sec) {
  return new Promise(resolve => timers.push({ start: clock.t, dur: sec, resolve, ease: ease.lin }));
}
export function tween(dur, fn, e = ease.io) {
  return new Promise(resolve => timers.push({ start: clock.t, dur, fn, resolve, ease: e }));
}

// ---------------------------------------------------------------- input
export const input = {
  down: new Set(),
  listeners: new Set(),
  mouse: { x: .5, y: .5, down: false, moved: 0 },
  onPress(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  axisX() {
    return (this.down.has('ArrowRight') || this.down.has('KeyD') ? 1 : 0) - (this.down.has('ArrowLeft') || this.down.has('KeyA') ? 1 : 0);
  },
  axisY() {
    return (this.down.has('ArrowUp') || this.down.has('KeyW') ? 1 : 0) - (this.down.has('ArrowDown') || this.down.has('KeyS') ? 1 : 0);
  },
  confirm() { return this.down.has('Space') || this.down.has('Enter') || this.mouse.down; },
};
const emit = (code, ev) => { for (const fn of [...input.listeners]) fn(code, ev); };
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Backspace'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  input.down.add(e.code); emit(e.code, e);
});
addEventListener('keyup', e => input.down.delete(e.code));
addEventListener('blur', () => { input.down.clear(); input.mouse.down = false; });
addEventListener('pointerdown', e => {
  input.mouse.down = true;
  if (!e.target.closest || !e.target.closest('[data-ui]')) emit('Click', e);
});
addEventListener('pointerup', () => input.mouse.down = false);
addEventListener('pointermove', e => {
  const el = document.getElementById('screen'); if (!el) return;
  const r = el.getBoundingClientRect();
  input.mouse.x = (e.clientX - r.left) / r.width;
  input.mouse.y = (e.clientY - r.top) / r.height;
  input.mouse.moved = performance.now();
});

export function waitPress(codes = ['Space', 'Enter', 'Click'], timeout = 0) {
  return new Promise(resolve => {
    let done = false;
    const off = input.onPress(c => { if (codes.includes(c)) finish(c); });
    function finish(c) { if (done) return; done = true; off(); resolve(c); }
    if (timeout) wait(timeout).then(() => finish(null));
  });
}

// ---------------------------------------------------------------- camera rig
export class CameraRig {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(36, 4 / 3, .2, 4000);
    this.pos = new THREE.Vector3(0, 10, 40);
    this.look = new THREE.Vector3(0, 10, 0);
    this.fov = 36; this.roll = 0;
    this.shakeAmp = 0; this.shakeDecay = 6; this.hand = 0;
    this.token = 0; this.follow = null;
  }
  set(pos, look, fov = this.fov, roll = 0) {
    this.token++; this.follow = null;
    this.pos.set(...pos); this.look.set(...look); this.fov = fov; this.roll = roll;
  }
  move(dur, pos, look, fov = this.fov, roll = 0, e = ease.io) {
    const token = ++this.token; this.follow = null;
    const p0 = this.pos.clone(), l0 = this.look.clone(), f0 = this.fov, r0 = this.roll;
    const p1 = new THREE.Vector3(...pos), l1 = new THREE.Vector3(...look);
    return tween(dur, k => {
      if (token !== this.token) return;
      this.pos.lerpVectors(p0, p1, k); this.look.lerpVectors(l0, l1, k);
      this.fov = lerp(f0, fov, k); this.roll = lerp(r0, roll, k);
    }, e);
  }
  shake(amp, decay = 5) { this.shakeAmp = Math.max(this.shakeAmp, amp); this.shakeDecay = decay; }
  update(dt, t) {
    if (this.follow) this.follow(dt, t);
    const c = this.cam;
    c.position.copy(this.pos);
    const s = this.shakeAmp;
    const step = Math.floor(t * 24);
    const n = i => Math.sin(step * 91.7 + i * 47.3) * Math.cos(step * 33.1 + i * 11.9);
    if (s > .001) {
      c.position.x += n(1) * s; c.position.y += n(2) * s; c.position.z += n(3) * s * .5;
      this.shakeAmp *= Math.exp(-this.shakeDecay * dt);
    }
    if (this.hand) {
      c.position.x += Math.sin(t * 1.3) * this.hand;
      c.position.y += Math.sin(t * 1.9 + 1) * this.hand * .7;
    }
    const lk = this.look.clone();
    if (s > .001) { lk.x += n(4) * s * .5; lk.y += n(5) * s * .5; }
    c.up.set(Math.sin(this.roll), Math.cos(this.roll), 0);
    c.lookAt(lk);
    if (c.fov !== this.fov) { c.fov = this.fov; c.updateProjectionMatrix(); }
  }
}
