// The director: clock, sequencing, camera, input, audio, cel & HUD canvases.
import { THREE, Engine, V3, clamp, lerp, ease, GU } from './engine.js';
import { FX } from './fx.js';
import { drawFace } from './faces.js';

export const G = { t: 0, dt: 0, speed: 1, stats: { orbs: 0, orbMax: 1, kills: 0, hits: 0, sync: 0, perfect: 0, qte: 0 } };
const Q = new URLSearchParams(location.search); G.q = Q;

// ---------- sequencer ----------
const jobs = new Set();
export const wait = d => new Promise(r => jobs.add({ t: 0, d, r }));
export const tween = (d, fn, e = ease.io) => new Promise(r => { fn(e(0), 0); jobs.add({ t: 0, d, r, fn, e }); });
export const until = fn => new Promise(r => jobs.add({ until: fn, r }));
export const every = fn => { const j = { every: fn }; jobs.add(j); return () => jobs.delete(j); };
function runJobs(dt) { for (const j of [...jobs]) { if (j.every) { j.every(dt); continue; } if (j.until) { const v = j.until(dt); if (v) { jobs.delete(j); j.r(v); } continue; } j.t += dt; const k = Math.min(1, j.t / j.d); if (j.fn) j.fn(j.e(k), k); if (k >= 1) { jobs.delete(j); j.r(); } } }

// ---------- input ----------
const map = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D', Space: 'ok', Enter: 'ok', NumpadEnter: 'ok', KeyZ: 'ok', Tab: 'ff', KeyM: 'mute' };
export const I = { down: {}, hit: {}, up: {}, any: false };
export const press = (k, v) => { if (v && !I.down[k]) { I.hit[k] = 1; I.any = true; } if (!v && I.down[k]) I.up[k] = 1; I.down[k] = v ? 1 : 0; };
addEventListener('keydown', e => { const k = map[e.code]; if (k) { e.preventDefault(); if (!e.repeat) press(k, 1); } });
addEventListener('keyup', e => { const k = map[e.code]; if (k) { e.preventDefault(); press(k, 0); } });
addEventListener('pointerdown', e => { if (!e.target.closest?.('[data-ui]')) press('ok', 1); }); addEventListener('pointerup', () => press('ok', 0)); addEventListener('blur', () => { for (const k in I.down) press(k, 0); });
const padPrev = {};
function pad() { const p = navigator.getGamepads?.()[0]; if (!p) return; const s = { L: p.axes[0] < -.4 || p.buttons[14]?.pressed, R: p.axes[0] > .4 || p.buttons[15]?.pressed, U: p.axes[1] < -.4 || p.buttons[12]?.pressed, D: p.axes[1] > .4 || p.buttons[13]?.pressed, ok: p.buttons[0]?.pressed || p.buttons[7]?.pressed, ff: p.buttons[3]?.pressed }; for (const k in s) if (!!s[k] !== !!padPrev[k]) { press(k, s[k] ? 1 : 0); padPrev[k] = s[k]; } }

// ---------- audio ----------
export const A = { buf: {}, vol: 1 };
export async function initAudio(names, prog) {
  const C = A.c = new (window.AudioContext || window.webkitAudioContext)(); A.master = C.createGain(); A.master.connect(C.destination);
  A.mus = C.createGain(); A.mus.gain.value = .62; A.mus.connect(A.master); A.duck = C.createGain(); A.duck.connect(A.mus); A.sfx = C.createGain(); A.sfx.gain.value = .55; A.sfx.connect(A.master);
  A.an = C.createAnalyser(); A.an.fftSize = 512; A.vox = C.createGain(); A.vox.gain.value = 1.25; A.vox.connect(A.an); A.an.connect(A.master); A.wave = new Float32Array(512);
  let n = 0; await Promise.all(names.map(async f => { try { const r = await fetch('audio/' + f + '.ogg'); A.buf[f] = await C.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('audio', f, e); } prog(++n / names.length); }));
}
export function sfx(n, o = {}) { const b = A.buf['s_' + n]; if (!b) return { stop() { }, vol() { }, rate() { } }; const s = A.c.createBufferSource(); s.buffer = b; s.loop = !!o.loop; s.playbackRate.value = o.rate ?? 1; const g = A.c.createGain(); g.gain.value = o.vol ?? 1; s.connect(g); g.connect(A.sfx); s.start(A.c.currentTime + (o.delay || 0)); return { stop: (f = .2) => { g.gain.setTargetAtTime(0, A.c.currentTime, f / 3); s.stop(A.c.currentTime + f * 2); }, vol: v => g.gain.setTargetAtTime(v, A.c.currentTime, .05), rate: v => s.playbackRate.setTargetAtTime(v, A.c.currentTime, .05) }; }
export function music(n, o = {}) { if (A.cur) { const c = A.cur, f = o.fade ?? .5; c.g.gain.setTargetAtTime(0, A.c.currentTime, f / 3); c.s.stop(A.c.currentTime + f * 2); A.cur = null; } if (!n || !A.buf['m_' + n]) return; const s = A.c.createBufferSource(); s.buffer = A.buf['m_' + n]; s.loop = o.loop ?? true; const g = A.c.createGain(); g.gain.value = o.vol ?? 1; s.connect(g); g.connect(A.duck); s.start(A.c.currentTime + (o.delay || 0)); A.cur = { s, g, n }; }
export function voiceLevel() { if (!A.an || !G.talk) return 0; A.an.getFloatTimeDomainData(A.wave); let s = 0; for (const v of A.wave) s += v * v; let m = Math.min(1, Math.sqrt(s / 512) * 3.4); return m; }

// speak a line: voice + subtitle; resolves when finished
export function say(id, o = {}) {
  const L = G.lines[id]; const b = A.buf['v_' + id]; const d = (b?.duration ?? 2) - (o.trim ?? .25); G.talk = { id, who: L[0], t0: G.t, d };
  if (b) { const s = A.c.createBufferSource(); s.buffer = b; s.connect(A.vox); s.start(); A.duck.gain.setTargetAtTime(.5, A.c.currentTime, .06); A.duck.gain.setTargetAtTime(1, A.c.currentTime + d, .25); if (G.vsrc) try { G.vsrc.stop(A.c.currentTime + .05); } catch { } G.vsrc = s; }
  if (o.sub !== false) UI.sub(L[2], L[0]); const tk = G.talk;
  return wait(d).then(() => { if (G.talk === tk) { G.talk = null; UI.sub(''); } });
}
const NAMES = { ryo: ['RYO', '#ffd84a'], misaki: ['MISAKI', '#ff9fc0'], kuze: ['DR. KUZE', '#a8d8ff'], zargoth: ['BARON ZARGOTH', '#7fe0c0'], narr: ['', '#fff'] };

// ---------- DOM UI ----------
const $ = s => document.querySelector(s);
export const UI = {
  sub(t, who) { const e = $('#sub'); if (!t) { e.className = ''; return; } const n = NAMES[who] || ['', '#fff']; e.innerHTML = (n[0] ? `<b style="color:${n[1]}">${n[0]}</b>` : '') + `<span>${t}</span>`; e.className = 'on'; },
  bars(v) { $('#stage').classList.toggle('cine', !!v); },
  help(t) { const e = $('#help'); if (t) e.innerHTML = t; e.className = t ? 'on' : ''; },
};

// ---------- camera ----------
export const Cam = {
  p: V3(0, 10, 30), l: V3(0, 8, 0), fov: 40, roll: 0, sh: 0, shT: 0, fn: null, hand: .0, mv: null,
  set(p, l, f = 40, roll = 0) { this.fn = null; this.mv = null; this.p.set(...p); this.l.set(...l); this.fov = f; this.roll = roll; this.cut = 1; },
  // move from→to with drift
  shot(o, d) { const e = o.e || ease.io; const p0 = o.p[0], p1 = o.p[1] || p0, l0 = o.l[0], l1 = o.l[1] || l0, f0 = o.f?.[0] ?? 40, f1 = o.f?.[1] ?? f0, r0 = o.r?.[0] ?? 0, r1 = o.r?.[1] ?? r0; this.fn = null; this.mv = null; return new Promise(r => { const m = { t: 0, d, up: k => { k = e(k); for (const [v, a, b] of [[this.p, p0, p1], [this.l, l0, l1]]) v.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)); this.fov = lerp(f0, f1, k); this.roll = lerp(r0, r1, k); }, r }; m.up(0); this.mv = m; }); },
  shake(a, d = .4) { this.sh = Math.max(this.sh, a); this.shD = d; },
  update(dt, c) {
    if (this.mv) { const m = this.mv; m.t += dt; m.up(Math.min(1, m.t / m.d)); if (m.t >= m.d) { this.mv = null; m.r(); } } if (this.fn) this.fn(dt);
    this.sh *= Math.exp(-dt / (this.shD || .3) * 2.2); const s = this.sh, q = Math.floor(G.t * 24); const n = k => (Math.sin(q * 12.9898 + k * 78.233) * 43758.5453 % 1) * s;
    c.position.set(this.p.x + n(1), this.p.y + n(2), this.p.z + n(3)); c.up.set(0, 1, 0); if (this.upv) c.up.copy(this.upv); c.lookAt(this.l.x + n(4) * .5, this.l.y + n(5) * .5, this.l.z); c.rotateZ(this.roll + n(6) * .01); if (c.fov !== this.fov) { c.fov = this.fov; c.updateProjectionMatrix(); }
  },
};

// ---------- cel canvas (filmed) & HUD canvas (crisp overlay) ----------
export const Cel = { fn: null, acc: 0, t: 0, show(fn, fps = 12) { this.fn = fn; this.t = 0; this.acc = 9; this.fps = fps; G.eng.celOn = 1; }, hide() { this.fn = null; G.eng.celOn = 0; } };
export const Hud = { items: new Set(), add(fn) { this.items.add(fn); return () => this.items.delete(fn); }, clear() { this.items.clear(); } };

export const FONT = { jp: 'Dela', mi: 'Mincho', en: 'Anton', ui: 'Barlow' };
export function big(x, s, X, Y, size, o = {}) {
  x.save(); x.translate(X, Y); x.transform(1, o.rot2 || 0, o.skew ?? -.18, 1, 0, 0); if (o.rot) x.rotate(o.rot); if (o.sx || o.sy) x.scale(o.sx || 1, o.sy || 1); x.font = `${size}px ${o.font || FONT.jp}`; x.textAlign = o.align || 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (o.sp) x.letterSpacing = o.sp + 'px';
  if (o.shadow) { x.fillStyle = o.shadow; x.strokeStyle = o.shadow; x.lineWidth = size * .2; x.strokeText(s, size * .06, size * .08); }
  x.lineWidth = size * (o.o1 ?? .2); x.strokeStyle = o.c1 || '#14080c'; x.strokeText(s, 0, 0); if (o.c2) { x.lineWidth = size * .10; x.strokeStyle = o.c2; x.strokeText(s, 0, 0); }
  let f = o.fill || '#fff'; if (Array.isArray(f)) { const g = x.createLinearGradient(0, -size * .45, 0, size * .45); f.forEach((c, i) => { const a = i / f.length, b = (i + 1) / f.length; g.addColorStop(Math.min(1, a + .001), c); g.addColorStop(b, c); }); if (o.smooth) { const h = x.createLinearGradient(0, -size * .45, 0, size * .45); f.forEach((c, i) => h.addColorStop(i / (f.length - 1), c)); f = h; } else f = g; } x.fillStyle = f; x.fillText(s, 0, 0); x.restore();
}
export const para = (x, pts, fill, st, w = 6) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (st) { x.strokeStyle = st; x.lineWidth = w; x.lineJoin = 'miter'; x.stroke(); } };

// mouth shape from live voice level
export function mouthState(who) { const on = G.talk && G.talk.who === who; const v = on ? voiceLevel() : 0; const k = on ? Math.max(v, A.c?.state === 'running' ? 0 : Math.abs(Math.sin(G.t * 11))) : 0; const q = Math.floor(G.t * 8); return { mouth: k < .12 ? 0 : Math.min(1, .25 + k * .9), ms: k < .45 && q % 3 === 0 ? 'i' : (q % 4 === 1 ? 'o' : 'a') }; }
// full-frame talking head
export function talkShot(who, bg, st = {}) { Cel.show((x, t) => { bg && bg(x, t); const m = mouthState(who); drawFace(x, who, { x: 800 + (st.dx || 0) + t * (st.pan || 0), y: 440, s: 2.0 + t * (st.zoom ?? .012), blink: (t % 2.6) > 2.45 && !m.mouth, ...m, ...(m.mouth ? {} : { ms: 'a' }), t, ...st, ...(st.fn ? st.fn(t) : {}) }); }); }
// slanted picture-in-picture during battle
export function cutin(who, col, st = {}) {
  const prev = Cel.fn; let out = 0; const fn = (x, t) => { const k = out ? 1 - ease.in(clamp((G.t - out) / .16)) : ease.out3(clamp(t / .2)); const X = st.right ? 1600 - 590 * k : -560 + 590 * k; x.save(); const P = [[X + 60, 150], [X + 560, 150], [X + 500, 500], [X, 500]]; para(x, P, col); x.save(); x.clip(); x.globalAlpha = .5; for (let i = 0; i < 26; i++) { const y = 150 + ((i * 53 + Math.floor(t * 12) * 37) % 350); x.fillStyle = i % 2 ? '#fff' : '#0003'; x.fillRect(X, y, 600, 1.5 + i % 4); } x.globalAlpha = 1; drawFace(x, who, { x: X + 280, y: 335, s: 1.05, ...mouthState(who), t, brow: .8, yaw: st.right ? -.3 : .3, helmet: 1, ...st }); x.restore(); para(x, P, null, '#14080c', 14); para(x, P, null, '#fff6dc', 6); x.restore(); };
  Cel.show(fn); return async () => { out = G.t; await wait(.17); if (Cel.fn === fn) Cel.hide(); };
}
export function cockpitBg(x, t, tint = '#1b2a52', lit = '#4fd0e0') { x.fillStyle = tint; x.fillRect(0, 0, 1600, 900); const g = x.createRadialGradient(800, 420, 60, 800, 420, 900); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = g; x.fillRect(0, 0, 1600, 900); const S = (p, c) => { para(x, p, c, '#140a14', 7); }; S([[480, 900], [520, 180], [620, 90], [980, 90], [1080, 180], [1120, 900]], '#5a2a30'); S([[560, 900], [590, 230], [660, 160], [940, 160], [1010, 230], [1040, 900]], '#8a3a36'); for (const s of [0, 1]) { x.save(); if (s) { x.translate(1600, 0); x.scale(-1, 1); } S([[-10, 300], [250, 360], [380, 900], [-10, 900]], '#3a4668'); for (let i = 0; i < 9; i++) { const on = (Math.floor(t * 5) + i * 7) % 5 > 1; x.beginPath(); x.arc(60 + (i % 3) * 72, 480 + Math.floor(i / 3) * 90, 20, 0, 7); x.fillStyle = on ? ['#ff5a3a', '#ffd23a', lit][i % 3] : '#26304c'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#140a14'; x.stroke(); } S([[-10, 0], [130, 0], [210, 300], [-10, 260]], '#2a3558'); x.restore(); } }

// ---------- QTE: closing ring ----------
export async function ring(o = {}) { // returns 'perfect'|'good'|'miss'
  const d = o.d ?? 1.0, X = o.x ?? 800, Y = o.y ?? 470; let t = 0, res = null, end = 0; G.stats.qte++; G.qte = { kind: 'ring', k: 0 };
  const off = Hud.add((x, dt) => { t += dt; const k = t / d; G.qte && (G.qte.k = k); if (!res) { if (I.hit.ok) { const e = Math.abs(k - 1) * d; res = e < .085 ? 'perfect' : e < .2 ? 'good' : 'miss'; end = t; } else if (k > 1.24) { res = 'miss'; end = t; } if (res) { sfx(res === 'miss' ? 'bad' : 'good', { rate: res === 'perfect' ? 1.2 : 1 }); if (res === 'perfect') G.stats.perfect++; G.qte = null; } }
    const a = res ? 1 - clamp((t - end) / .45) : Math.min(1, t * 8); x.save(); x.globalAlpha = a; x.translate(X, Y); const R = 88; const rr = R + Math.max(-R * .3, (1 - k) * 300); const col = res ? { perfect: '#ffe23a', good: '#6fe0ff', miss: '#a0a0b0' }[res] : '#ffcf2a'; const pop = res ? 1 + ease.out(clamp((t - end) / .2)) * .35 : 1; x.scale(pop, pop);
      x.lineWidth = 26; x.strokeStyle = '#14080c'; x.beginPath(); x.arc(0, 0, R, 0, 7); x.stroke(); x.lineWidth = 13; x.strokeStyle = col; x.stroke(); if (!res) { x.lineWidth = 17; x.strokeStyle = '#14080c'; x.beginPath(); x.arc(0, 0, rr, 0, 7); x.stroke(); x.lineWidth = 8; x.strokeStyle = Math.abs(k - 1) * d < .11 ? '#fff' : '#ff4a2a'; x.stroke(); x.rotate(G.t * 1.5); for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); para(x, [[R + 18, 0], [R + 46, -14], [R + 46, 14]], '#ff4a2a', '#14080c', 4); } x.rotate(-G.t * 1.5); big(x, o.label || 'SPACE', 0, 4, 40, { font: FONT.en, fill: '#fff', skew: -.12 }); } else big(x, res === 'perfect' ? 'PERFECT!' : res === 'good' ? 'GOOD!' : 'MISS', 0, 0, res === 'perfect' ? 104 : 84, { font: FONT.en, fill: res === 'perfect' ? ['#fff6a0', '#ffb01a'] : res === 'good' ? ['#e8fbff', '#58c0f0'] : '#b8b8c8', c2: '#fff' }); x.restore(); });
  await until(() => res); setTimeout(off, 0); let h = Hud.add((x) => { }); h(); const keep = res; // brief afterglow
  const t0 = G.t; const o2 = Hud.add(x => { const k = (G.t - t0) / .55; if (k > 1) { o2(); return; } x.save(); x.globalAlpha = 1 - k * k; x.translate(X, Y - k * 30); const s = 1 + .5 * Math.exp(-k * 14); x.scale(s, s); big(x, keep === 'perfect' ? 'PERFECT!' : keep === 'good' ? 'GOOD!' : 'MISS', 0, 0, keep === 'perfect' ? 110 : 84, { font: FONT.en, fill: keep === 'perfect' ? ['#fff6a0', '#ffb01a'] : keep === 'good' ? ['#e8fbff', '#58c0f0'] : '#b8b8c8', c2: '#fff' }); x.restore(); });
  return keep;
}
// QTE: mash to fill
const hudX = () => $('#stage').classList.contains('battle') && !G.B?.act ? 500 : 800; // keep clear of the battle portrait
export async function mash(o = {}) { const d = o.d ?? 2.4; let v = o.start ?? .15, t = 0, done = false; G.stats.qte++; G.qte = { kind: 'mash' }; const off = Hud.add((x, dt) => { t += dt; v -= dt * (o.decay ?? .22); if (I.hit.ok) { v += o.gain ?? .105; sfx('tick', { rate: 1 + v }); } v = clamp(v); o.on && o.on(v, t / d); const X = hudX(), Y = o.y ?? 740, W = 620; x.save(); x.translate(X, Y); x.transform(1, 0, -.22, 1, 0, 0); para(x, [[-W / 2 - 12, -34], [W / 2 + 12, -34], [W / 2 + 12, 34], [-W / 2 - 12, 34]], '#14080c'); para(x, [[-W / 2, -22], [-W / 2 + W * v, -22], [-W / 2 + W * v, 22], [-W / 2, 22]], v > .8 ? '#fff29a' : '#ff5a24'); para(x, [[-W / 2, -22], [-W / 2 + W * v, -22], [-W / 2 + W * v, -8], [-W / 2, -8]], 'rgba(255,255,255,.4)'); x.restore(); const b = Math.floor(G.t * 10) % 2; big(x, (o.label || 'MASH SPACE!'), X, Y - 74 + b * 4, 58 + b * 5, { font: FONT.en, fill: ['#fff', '#ffe04a'] }); if (t >= d || (o.full && v >= 1)) done = true; }); await until(() => done); off(); G.qte = null; if (v > .8) G.stats.perfect++; sfx(v > .45 ? 'good' : 'bad'); return v; }
// QTE: hold and release inside the red zone
export async function charge(o = {}) { const lo = .74, hi = .93; let v = 0, held = false, res = null, idle = 0; G.stats.qte++; G.qte = { kind: 'charge', v: 0 }; let sn = null; const X = 800, Y = o.y ?? 740, W = 680; const off = Hud.add((x, dt) => { if (!res) { if (I.down.ok && (held || I.hit.ok)) { if (!held) sn = sfx('charge', { vol: .8 }); held = true; v += dt / (o.d ?? 1.5); } else if (held) { res = v > lo && v < hi ? 'perfect' : v > .5 ? 'good' : 'miss'; } else { idle += dt; if (idle > 6) res = 'miss'; } if (v >= 1.0) { v = 1; res = 'good'; } if (res) { sn && sn.stop(.1); sfx(res === 'miss' ? 'bad' : 'good', { rate: res === 'perfect' ? 1.2 : 1 }); if (res === 'perfect') G.stats.perfect++; } } G.qte && (G.qte.v = v); o.on && o.on(v); x.save(); x.translate(X, Y); x.transform(1, 0, -.22, 1, 0, 0); const R = (a, b, h, c) => para(x, [[-W / 2 + W * a, -h], [-W / 2 + W * b, -h], [-W / 2 + W * b, h], [-W / 2 + W * a, h]], c); R(-.02, 1.02, 34, '#14080c'); R(0, 1, 22, '#3a3048'); R(lo, hi, 22, '#c8281e'); R(0, Math.min(v, 1), 15, v > lo && v < hi ? '#fff6b0' : '#ffb01a'); R(Math.max(0, v - .012), v + .012, 30, '#fff'); x.restore(); if (!res) big(x, held ? 'RELEASE IN THE RED!' : (o.label || 'HOLD SPACE'), X, Y - 76, 56, { font: FONT.en, fill: ['#fff', held ? '#ff7a4a' : '#ffe04a'] }); }); await until(() => res); const keep = res; G.qte = null; await wait(.08); off(); const t0 = G.t; const o2 = Hud.add(x => { const k = (G.t - t0) / .55; if (k > 1) return void o2(); x.save(); x.globalAlpha = 1 - k * k; big(x, keep === 'perfect' ? 'PERFECT!' : keep === 'good' ? 'GOOD!' : 'MISS', X, Y - 60, 104 + 40 * Math.exp(-k * 14), { font: FONT.en, fill: keep === 'perfect' ? ['#fff6a0', '#ffb01a'] : ['#e8fbff', '#58c0f0'], c2: '#fff' }); x.restore(); }); return keep; }
// QTE: arrows
export async function arrows(n = 3, per = 1.0) { const D = ['L', 'R', 'U', 'D'], rot = { R: 0, D: Math.PI / 2, L: Math.PI, U: -Math.PI / 2 }; const seq = Array.from({ length: n }, () => D[Math.floor(Math.random() * 4)]); let i = 0, t = 0, st = [], over = false; G.stats.qte++; const off = Hud.add((x, dt) => { if (over) return; t += dt; G.qte = { kind: 'arrow', want: seq[i] }; const h = D.find(k => I.hit[k]); if (h) { st[i] = h === seq[i]; sfx(st[i] ? 'ok' : 'bad', { rate: 1 + i * .15 }); i++; t = 0; } else if (t > per) { st[i] = false; sfx('bad'); i++; t = 0; } seq.forEach((k, j) => { x.save(); x.translate(hudX() + (j - (n - 1) / 2) * 190, 690); const a = j === i ? 1.18 + .06 * Math.sin(G.t * 14) : .9; x.scale(a, a); para(x, [[-70, -70], [86, -70], [70, 70], [-86, 70]], j < i ? (st[j] ? '#ffd21f' : '#4a4658') : j === i ? '#e0321e' : '#2a2540', '#14080c', 12); if (j === i) { para(x, [[-86, 70], [-86 + 156 * (1 - t / per), 70], [-86 + 156 * (1 - t / per), 58], [-84, 58]], '#fff'); } x.rotate(rot[k]); para(x, [[44, 0], [2, -40], [2, -16], [-42, -16], [-42, 16], [2, 16], [2, 40]], '#fff', '#14080c', 6); x.restore(); }); big(x, 'EVADE!', hudX(), 560, 62, { font: FONT.en, fill: ['#fff', '#7fe0ff'] }); if (i >= n) over = true; }); await until(() => over); await wait(.15); off(); G.qte = null; const ok = st.filter(Boolean).length / n; if (ok === 1) G.stats.perfect++; return ok; }

// ---------- boot & main loop ----------
export function boot() {
  const eng = G.eng = new Engine(document.getElementById('gl')); G.fx = new FX(eng); G.scene = eng.scene; const hud = document.getElementById('hud'), hx = hud.getContext('2d'); const cx = eng.cel.getContext('2d'); addEventListener('resize', () => eng.resize());
  let last = performance.now(), slow = 0, frames = 0; G.upd = new Set(); const auto = Q.get('auto');
  const loop = now => { requestAnimationFrame(loop); let dt = Math.min(.05, (now - last) / 1000); const raw = (now - last) / 1000; last = now; pad();
    G.ff = I.down.ff && G.cine; const sp = G.speed * (G.ff ? 4 : 1); dt *= sp; G.dt = dt; G.t += dt; if (I.hit.mute) { A.muted = !A.muted; A.master && (A.master.gain.value = A.muted ? 0 : 1); } if (auto) G.bot && G.bot(dt);
    runJobs(dt); for (const u of [...G.upd]) u(dt); G.fx.update(dt); Cam.update(dt, eng.cam);
    if (Cel.fn) { Cel.t += dt; Cel.acc += dt; if (Cel.acc >= 1 / Cel.fps) { Cel.acc %= 1 / Cel.fps; cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, 1600, 900); Cel.fn(cx, Cel.t); eng.celDirty = true; } }
    hx.setTransform(hud.width / 1600, 0, 0, hud.height / 900, 0, 0); hx.clearRect(0, 0, 1600, 900); for (const f of [...Hud.items]) f(hx, dt);
    I.hit = {}; I.up = {}; I.any = false; eng.render(); G.frames = ++frames;
    if (raw > .024 && raw < .2) slow++; else slow = Math.max(0, slow - 1); if (slow > 90 && eng.H > 720) { eng.H -= 180; eng.resize(); slow = 0; console.log('res→', eng.H); } };
  requestAnimationFrame(loop);
}
