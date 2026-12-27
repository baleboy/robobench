// Core helpers: math, easing, coroutine runner, input.
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const randS = (a = 1) => (Math.random() * 2 - 1) * a;
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

// deterministic rng for procedural content
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const E = {
  lin: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  in3: (t) => t * t * t,
  out3: (t) => 1 - Math.pow(1 - t, 3),
  inOut3: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out5: (t) => 1 - Math.pow(1 - t, 5),
  in5: (t) => t * t * t * t * t,
  back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  elastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  bounce: (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
};

// ---------- coroutines ----------
// Generators receive dt (seconds) as the value of each `yield`.
export function* wait(t) { while (t > 0) t -= yield; }
export function* waitUntil(pred) { while (!pred()) yield; }
export function* tween(dur, fn, ease = E.inOut) {
  let t = 0;
  fn(ease(0));
  while (t < dur) { t += yield; fn(ease(clamp(t / dur))); }
}
export function* par(...gens) {
  let live = gens.map((g) => ({ g, done: false }));
  let dt = 0;
  for (;;) {
    let any = false;
    for (const l of live) {
      if (l.done) continue;
      const r = l.g.next(dt);
      if (r.done) l.done = true; else any = true;
    }
    if (!any) return;
    dt = yield;
  }
}
export function* seq(...gens) { for (const g of gens) yield* g; }

export class Runner {
  constructor() { this.tasks = []; }
  start(gen) {
    const task = { gen, done: false, cancel() { this.done = true; } };
    const r = gen.next(0);
    if (r.done) task.done = true; else this.tasks.push(task);
    return task;
  }
  update(dt) {
    const tasks = this.tasks;
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      if (t.done) continue;
      try {
        if (t.gen.next(dt).done) t.done = true;
      } catch (e) { t.done = true; console.error('[task error]', e); }
    }
    this.tasks = this.tasks.filter((t) => !t.done);
  }
  clear() { this.tasks.length = 0; }
}

// ---------- input ----------
const KEYMAP = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  Space: 'ok', Enter: 'ok', KeyZ: 'ok', KeyJ: 'ok',
  Escape: 'back', KeyX: 'back', Backspace: 'back', KeyK: 'back',
};
export const input = {
  down: {}, pressed: {}, _queue: [], anyPressed: false,
  init() {
    addEventListener('keydown', (e) => {
      const k = KEYMAP[e.code];
      if (k) { e.preventDefault(); if (!e.repeat) this._queue.push(['d', k]); }
      else if (!e.repeat && !e.metaKey && !e.ctrlKey) this._queue.push(['d', 'any']);
    });
    addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) this._queue.push(['u', k]); });
    addEventListener('blur', () => { this.down = {}; });
  },
  // called once per tick
  poll() {
    this.pressed = {}; this.anyPressed = false;
    for (const [t, k] of this._queue) {
      if (t === 'd') { if (k !== 'any') this.down[k] = true; this.pressed[k] = true; this.anyPressed = true; }
      else this.down[k] = false;
    }
    this._queue.length = 0;
  },
  press(k) { this._queue.push(['d', k]); this._queue.push(['u', k]); },
  hold(k, on = true) { this._queue.push([on ? 'd' : 'u', k]); },
  axisX() { return (this.down.right ? 1 : 0) - (this.down.left ? 1 : 0); },
  axisY() { return (this.down.up ? 1 : 0) - (this.down.down ? 1 : 0); },
};
