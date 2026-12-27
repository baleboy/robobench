// Time, tweens and input. Scenes are async functions that await these.
import { U } from './gfx.js';
export const T = { now: 0, dt: 0, scale: 1 };
const jobs = new Set(), ups = new Set();
export const ease = {
  lin: t => t, in: t => t * t * t, out: t => 1 - Math.pow(1 - t, 3), io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2), expo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t), in2: t => t * t, out2: t => 1 - (1 - t) * (1 - t),
  snap: t => t < .7 ? .08 * t / .7 : .08 + .92 * (1 - Math.pow(1 - (t - .7) / .3, 3)), sin: t => .5 - .5 * Math.cos(Math.PI * t),
};
export const tween = (dur, fn, e = ease.io) => new Promise(res => { let t = 0; fn(e(0)); const j = dt => { t += dt; const k = Math.min(t / dur, 1); fn(e(k), k); if (k >= 1) { jobs.delete(j); res(); } }; jobs.add(j); });
export const wait = s => new Promise(res => { let t = 0; const j = dt => { t += dt; if (t >= s) { jobs.delete(j); res(); } }; jobs.add(j); });
export const until = f => new Promise(res => { const j = () => { if (f()) { jobs.delete(j); res(); } }; jobs.add(j); });
export const onUpdate = f => { ups.add(f); return () => ups.delete(f); };
export function tick(dt) {
  dt *= T.scale; T.dt = dt; T.now += dt; U.uT.value = T.now; U.uT12.value = Math.floor(T.now * 12) / 12;
  for (const j of [...jobs]) j(dt); for (const u of [...ups]) u(dt, T.now); In.end();
}
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// ---- input: keyboard, mouse, gamepad ---------------------------------------------------
const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'ok', Enter: 'ok', KeyZ: 'ok', Escape: 'back', Backspace: 'back', KeyX: 'back' };
export const In = {
  held: {}, hit: {}, pad: {}, last: 'key',
  press(k) { if (!this.held[k]) this.hit[k] = true; this.held[k] = true; }, release(k) { this.held[k] = false; },
  end() { this.hit = {}; this.poll(); },
  axis() { let x = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0), y = (this.held.up ? 1 : 0) - (this.held.down ? 1 : 0); if (this.gx) x = this.gx; if (this.gy) y = this.gy; return [x, y]; },
  poll() {
    const g = navigator.getGamepads?.().find(Boolean); if (!g) return; const b = { 0: 'ok', 1: 'back', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
    for (const i in b) { const p = g.buttons[i]?.pressed; if (p && !this.pad[i]) this.press(b[i]); if (!p && this.pad[i]) this.release(b[i]); this.pad[i] = p; }
    this.gx = Math.abs(g.axes[0]) > .25 ? g.axes[0] : 0; this.gy = Math.abs(g.axes[1]) > .25 ? -g.axes[1] : 0;
  },
};
addEventListener('keydown', e => { const k = map[e.code]; if (k) { e.preventDefault(); if (!e.repeat) In.press(k); } });
addEventListener('keyup', e => { const k = map[e.code]; if (k) In.release(k); });
addEventListener('pointerdown', e => { if (!e.target.closest('[data-ui]')) In.press('ok'); });
addEventListener('pointerup', () => In.release('ok'));
addEventListener('blur', () => { In.held = {}; });
