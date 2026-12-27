// DOM interface: dialogue, prompts, timing games, battle HUD.
import { wait, tween, ease, In, T, onUpdate, until, clamp, rnd } from './engine/seq.js';
import { A } from './engine/audio.js';
import { drawChar } from './art/faces.js';
const ui = document.getElementById('ui'); ui.classList.add('u');
export const el = (cls, html = '', p = ui) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; p.append(d); return d; };
const STAR = 'M50 4 L63 37 L98 39 L71 61 L80 95 L50 76 L20 95 L29 61 L2 39 L37 37Z';
export const live = { q: null }; // what the player is being asked right now (also read by the test bot)

const WHO = { dan: ['DAN', '#5aa0e8', .72], pilot: ['DAN', '#ffb03a', .72], mika: ['MIKA', '#8fd8c0', .8], prof: ['PROF. KUROGANE', '#e8c070', .78], varkas: ['GENERAL VARKAS', '#6a1a3a', .66] };
/** Speak a line. Advances by itself after the voice ends, or on OK. */
export async function say(who, text, voice, { e = {}, hold = .9 } = {}) {
  const [nm, bg, s] = WHO[who]; const d = el('dlg' + (who === 'varkas' ? ' e' : ''), `<div class="bg"></div><div class="pt" style="background:${bg}"><canvas width="360" height="360"></canvas></div><div class="nm">${nm}</div><div class="tx"></div>`);
  const cv = d.querySelector('canvas'), c = cv.getContext('2d'), tx = d.querySelector('.tx'); let ac = 9, n = 0, tt = 0; const dv = voice ? A.voice(voice) : text.length * .045;
  const cps = Math.max(26, text.length / (dv * .85));
  const off = onUpdate(dt => { tt += dt; ac += dt; const k = Math.min(text.length, Math.floor(tt * cps)); if (k !== n) { n = k; tx.textContent = text.slice(0, n); if (!voice && n % 2) A.sfx('blip', { vol: .4 }); }
    if (ac > 1 / 12) { ac = 0; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = bg; c.fillRect(0, 0, 360, 360); c.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(180, 170); const a = i / 9 * 6.283 + tt * .15; c.lineTo(180 + 400 * Math.cos(a), 170 + 400 * Math.sin(a)); c.lineTo(180 + 400 * Math.cos(a + .32), 170 + 400 * Math.sin(a + .32)); c.fill(); } const bl = (tt % 2.7) > 2.58 ? 1 : 0; drawChar(c, who, { x: 186, y: 196, s: s * .62, e: { ...e, mouth: voice ? A.mouth() * .75 : (n < text.length && Math.floor(tt * 10) % 2 ? .4 : 0), blink: bl, t: tt } }); } });
  await wait(.15); let sk = false; await until(() => { if (In.hit.ok) { if (n < text.length && tt * cps < text.length) { tt = text.length / cps; } else sk = true; } return sk || tt > Math.max(dv, text.length / cps) + hold; }); off(); d.remove();
}
export function sub(t, d = 2) { document.querySelectorAll('.sub').forEach(x => x.remove()); const s = el('sub', t); wait(d).then(() => s.remove()); return s; }
export function hint(html, d = 0) { document.querySelectorAll('.hint').forEach(x => x.remove()); const h = el('hint', html); if (d) wait(d).then(() => h.remove()); return h; }
export const pop = (t, col = '#fbc21c', y = 36) => { const p = el('pop', t); p.style.color = col; p.style.top = y + '%'; wait(.9).then(() => p.remove()); };

/** Closing ring: press when it meets the target. Resolves perfect | good | miss. */
export async function ringQTE(dur = 1, { x = 50, y = 50, label = 'NOW!', key = '●', win = .13, dir = null, hud = true } = {}) {
  const arrow = { left: '◀', right: '▶', up: '▲', down: '▼' }; const d = el('qte', `<svg viewBox="-130 -130 260 260"><circle r="42" fill="#fff8e4" stroke="#17101c" stroke-width="7"/><circle r="50" fill="none" stroke="#fbc21c" stroke-width="7"/><circle r="55" fill="none" stroke="#17101c" stroke-width="3"/><circle class="c" fill="none" stroke="#17101c" stroke-width="13"/><circle class="c" fill="none" stroke="#ff3a2a" stroke-width="7"/></svg><div class="key">${dir ? arrow[dir] : key}</div><div class="lb">${label}</div>`);
  d.style.left = x + '%'; d.style.top = y + '%'; const cs = d.querySelectorAll('.c'); let t = 0, res = null; const want = dir || 'ok'; live.q = { type: dir ? 'dir' : 'ring', key: want, left: dur };
  In.hit = {};
  await until(() => { t += T.dt; live.q.left = dur - t; const k = t / dur; cs.forEach(c => c.setAttribute('r', Math.max(4, 50 + (1 - k) * 130))); const ks = ['ok', 'left', 'right', 'up', 'down'].filter(q => In.hit[q]); if (ks.length) { const e = Math.abs(t - dur); res = !ks.includes(want) ? (dir ? 'miss' : null) : e < win * .5 ? 'perfect' : e < win * 1.35 ? 'good' : t > dur * .35 ? 'miss' : null; } else if (t > dur + win * 1.4) res = 'miss'; return res; });
  live.q = null; d.style.transition = 'transform .15s,opacity .15s'; d.style.transform = 'scale(1.5)'; d.style.opacity = 0; wait(.2).then(() => d.remove()); if (hud) { if (res === 'perfect') { A.sfx('ring'); pop('PERFECT!!', '#fff04a', y > 60 ? 17 : y + 22); } else if (res === 'good') { A.sfx('ui_ok'); pop('GOOD!', '#8ff0ff', y > 60 ? 17 : y + 22); } else A.sfx('ui_bad'); } return res;
}
/** Hammer the button. Resolves fraction 0..1 */
export async function mashQTE(dur, need, label = 'MASH!', on = () => { }) {
  const d = el('mash', `<span>${label}</span><i><b></b></i>`), b = d.querySelector('b'); let v = 0, t = 0; live.q = { type: 'mash', key: 'ok' };
  await until(() => { t += T.dt; if (In.hit.ok) { v = Math.min(1, v + 1 / need); A.sfx('blip', { vol: .8, rate: 1 + v }); } if (v < 1) v = Math.max(0, v - T.dt * .05); b.style.width = v * 100 + '%'; on(v); return t >= dur || v >= 1; }); live.q = null; d.remove(); document.querySelectorAll('.hint').forEach(x => x.remove()); return v;
}
export const press = async (html = 'PRESS <kbd>SPACE</kbd>') => { const p = el('press', html); live.q = { type: 'press', key: 'ok' }; await wait(.2); await until(() => In.hit.ok); live.q = null; p.remove(); };

export class Hud {
  constructor(maxV, maxE) {
    this.mv = maxV; this.me = maxE; this.v = el('bar v', `<div class="n">VYBER 5 &nbsp;<small style="font-size:.72em">HP</small> <span class="q"></span></div><div class="t"><u></u><b></b></div><div class="stars">${`<svg viewBox="0 0 100 100"><path d="${STAR}"/></svg>`.repeat(5)}<span style="-webkit-text-stroke:calc(var(--u)*7) #17101c;paint-order:stroke fill">SPIRIT</span></div>`);
    this.e = el('bar e', `<div class="n">DOOM BEAST DOLGARON</div><div class="t"><u></u><b></b></div>`); this.set(maxV, maxE, 0);
  }
  set(v, e, s) { const f = (n, k) => n.querySelectorAll('.t>*').forEach(x => x.style.transform = `scaleX(${clamp(k)})`); f(this.v, v / this.mv); f(this.e, e / this.me); this.v.querySelector('.q').textContent = Math.max(0, Math.round(v)); this.v.classList.toggle('low', v / this.mv < .35); this.v.querySelectorAll('.stars svg').forEach((x, i) => x.classList.toggle('on', i < s)); }
  show(b) { this.v.style.display = this.e.style.display = b ? '' : 'none'; this.tel && (this.tel.style.display = b ? '' : 'none'); }
  stance(t) { this.tel?.remove(); this.tel = t ? el('tel', t) : null; }
  menu(items, start = 0) {
    return new Promise(res => {
      const m = el('menu'); let i = start; const pos = k => [k === 0 ? 92 : k === 1 ? 46 : k === 2 ? 12 : k === 3 ? 0 : k === 4 ? 12 : 46, k * 98];
      const its = items.map((o, k) => { const d = el('it' + (o.off ? ' off' : '') + (o.cls ? ' ' + o.cls : ''), `<span class="no">${o.no}</span>${o.name}<small>${o.tag || ''}</small>`, m); const [x, y] = pos(k); d.style.left = `calc(var(--u)*${x})`; d.style.top = `calc(var(--u)*${y})`; d.style.animationDelay = k * .035 + 's'; d.dataset.ui = 1; d.onpointerenter = () => { if (i !== k) { i = k; draw(); } }; d.onpointerdown = e => { e.stopPropagation(); i = k; draw(); go(); }; return d; }); const de = el('de', '<span></span>', m);
      const draw = () => { its.forEach((d, k) => d.classList.toggle('on', k === i)); de.firstChild.innerHTML = items[i].desc; A.sfx('ui_move', { vol: .7 }); live.q = { type: 'menu', i, items: items.map(o => ({ id: o.id, off: !!o.off })) }; };
      let done = false; const go = () => { if (done) return; if (items[i].off) { A.sfx('ui_bad'); m.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(1%)' }, { transform: 'translateX(-1%)' }, { transform: 'none' }], 160); return; } done = true; A.sfx('ui_ok'); live.q = null; off(); m.remove(); res(items[i].id); };
      const off = onUpdate(() => { if (In.hit.down) { i = (i + 1) % items.length; draw(); } if (In.hit.up) { i = (i + items.length - 1) % items.length; draw(); } if (In.hit.ok) go(); }); In.hit = {}; draw();
    });
  }
  free() { this.v.remove(); this.e.remove(); this.tel?.remove(); }
}
export function dmg(n, sx, sy, cls = '') { const d = el('dmg ' + cls, n); d.style.left = clamp(sx, .16, .84) * 100 + '%'; d.style.top = clamp(sy, .15, .8) * 100 + '%'; wait(1.1).then(() => d.remove()); }
