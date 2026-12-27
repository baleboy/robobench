// Clock, tweens, input. Everything in the game runs on this clock so scenes read like a storyboard.
export const Ease = {
  lin: (t) => t, in: (t) => t * t, in3: (t) => t * t * t, out: (t) => 1 - (1 - t) * (1 - t), out3: (t) => 1 - (1 - t) ** 3, out5: (t) => 1 - (1 - t) ** 5, io: (t) => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, io3: (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2,
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, snap: (t) => 1 - (1 - t) ** 4, el: (t) => t === 0 || t === 1 ? t : 2 ** (-9 * t) * Math.sin((t * 9 - .75) * 2.0944) + 1, sine: (t) => .5 - .5 * Math.cos(Math.PI * t),
};
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const D2R = Math.PI / 180;

class Clock {
  constructor() { this.now = 0; this.rate = 1; this.slow = 1; this.tasks = new Set(); this.ups = new Set(); this.gen = 0; this.skip = false; this.hold = 0; }
  tick(raw) {
    let dt = Math.min(raw, .05); if (this.hold > 0) { this.hold -= dt; dt = 0; } dt *= this.rate * this.slow * (this.skip ? 14 : 1); this.dt = dt; this.now += dt;
    for (const t of [...this.tasks]) t(dt); for (const u of [...this.ups]) u(dt, this.now);
  }
  wait(s) { return new Promise((r) => { let a = 0; const f = (d) => { a += d; if (a >= s) { this.tasks.delete(f); r(); } }; this.tasks.add(f); }); }
  tween(s, fn, e = 'lin') { const E = typeof e === 'function' ? e : Ease[e]; return new Promise((r) => { let a = 0; fn(E(0), 0); const f = (d) => { a += d; const t = s <= 0 ? 1 : Math.min(1, a / s); fn(E(t), t); if (t >= 1) { this.tasks.delete(f); r(); } }; this.tasks.add(f); }); }
  until(fn, max = 1e9) { return new Promise((r) => { let a = 0; const f = (d) => { a += d; const v = fn(d, a); if (v || a >= max) { this.tasks.delete(f); r(v); } }; this.tasks.add(f); }); }
  each(fn) { this.ups.add(fn); return () => this.ups.delete(fn); }
  clear() { this.tasks.clear(); this.ups.clear(); }
}
export const T = new Clock();
export const wait = (s) => T.wait(s), tween = (s, f, e) => T.tween(s, f, e), until = (f, m) => T.until(f, m);

// ---- input: keyboard, mouse/touch, gamepad folded into a few verbs
class Input {
  constructor() {
    this.down = new Set(); this.hit = new Set(); this.ptr = { x: 0, y: 0, down: false, active: 0 }; this.axis = { x: 0, y: 0 }; this.lastDev = 'key';
    const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'ok', Enter: 'ok', KeyZ: 'ok', KeyJ: 'ok', Escape: 'skip', Tab: 'skip', Backspace: 'back', KeyX: 'back' };
    addEventListener('keydown', (e) => { const k = map[e.code]; if (k) { e.preventDefault(); if (!this.down.has(k)) this.hit.add(k); this.down.add(k); this.lastDev = 'key'; } if (!e.repeat) this.onkey?.(e); });
    addEventListener('keyup', (e) => { const k = map[e.code]; if (k) this.down.delete(k); }); addEventListener('blur', () => { this.down.clear(); this.ptr.down = false; });
    const mv = (e) => { const r = document.getElementById('c').getBoundingClientRect(); this.ptr.x = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); this.ptr.y = clamp(1 - (e.clientY - r.top) / r.height * 2, -1, 1); this.ptr.active = performance.now(); };
    addEventListener('pointermove', mv); addEventListener('pointerdown', (e) => { mv(e); this.ptr.down = true; this.lastDev = 'ptr'; if (!e.target.closest?.('button,.cmd')) { this.hit.add('ok'); this.down.add('ok'); } }); addEventListener('pointerup', () => { this.ptr.down = false; this.down.delete('ok'); }); addEventListener('contextmenu', (e) => e.preventDefault());
    this.pad = {};
  }
  poll() {
    let x = 0, y = 0; if (this.down.has('left')) x--; if (this.down.has('right')) x++; if (this.down.has('up')) y++; if (this.down.has('down')) y--;
    const gp = navigator.getGamepads?.()[0]; if (gp) { if (Math.abs(gp.axes[0]) > .2) x = gp.axes[0]; if (Math.abs(gp.axes[1]) > .2) y = -gp.axes[1]; const P = { 0: 'ok', 1: 'back', 9: 'skip', 12: 'up', 13: 'down', 14: 'left', 15: 'right' }; for (const i in P) { const d = gp.buttons[i]?.pressed; if (d && !this.pad[i]) { this.hit.add(P[i]); this.down.add(P[i]); } if (!d && this.pad[i]) this.down.delete(P[i]); this.pad[i] = d; } }
    this.axis.x = x; this.axis.y = y;
  }
  take(k) { if (this.hit.has(k)) { this.hit.delete(k); return true; } return false; }
  flush() { this.hit.clear(); }
}
export const input = new Input();
