// HTML overlay UI: dialog, shout cut-ins, banners, menus, HUD, QTE widgets.
import * as THREE from 'three';
import { game } from './stage.js';
import { input, wait, tween, clamp, lerp, E } from './core.js';
import { FACES } from './faces.js';
import { sfx } from './audio.js';

const el = (cls, html = '', parent) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; (parent || ui.root).appendChild(d); return d; };
const kill = (d) => d && d.parentNode && d.parentNode.removeChild(d);

const WHO = {
  ken: { name: 'KEN', cls: '', side: 'left', bg: 'linear-gradient(#3a6fe0,#1c3a9a)', face: 'ken', talk: [{}, { mouth: 'open' }] },
  prof: { name: 'DR. HOSHINO', cls: 'prof', side: 'right', bg: 'linear-gradient(#2f9a6a,#14503a)', face: 'professor', monitor: true, talk: [{}, { mouth: 'open' }] },
  zarkon: { name: 'GENERAL ZARKON', cls: 'enemy', side: 'right', bg: 'radial-gradient(#8a2a6a,#2a0f3a)', face: 'zarkon', monitor: true, talk: [{}, { mouth: 'open' }] },
};
let linesURL = null;
function speedLinesURL() {
  if (linesURL) return linesURL;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 150; i++) {
    const y = Math.random() * 256, h = 0.6 + Math.random() * Math.random() * 7, x = Math.random() * 1024, w = 120 + Math.random() * 700;
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.9)' : Math.random() < 0.5 ? 'rgba(255,220,60,.9)' : 'rgba(20,10,20,.5)';
    g.fillRect(x, y, w, h); g.fillRect(x - 1024, y, w, h);
  }
  return (linesURL = c.toDataURL());
}

export const ui = {
  root: null, auto: true,
  init() {
    this.root = document.getElementById('ui');
    // film grain overlay shared by the UI
    const g = document.getElementById('grain');
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const x = c.getContext('2d'); const id = x.createImageData(160, 160);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    x.putImageData(id, 0, 0);
    g.style.backgroundImage = `url(${c.toDataURL()})`; g.style.backgroundSize = '30em 30em';
    let t = 0;
    this._grainTick = (dt) => { t += dt; if (t > 1 / 12) { t = 0; g.style.backgroundPosition = `${(Math.random() * 300) | 0}px ${(Math.random() * 300) | 0}px`; } };
  },
  tick(dt) { this._grainTick && this._grainTick(dt); },
  clear() { this.root.innerHTML = ''; this.hud = null; this._hint = null; },

  // ---------------- dialog ----------------
  *say(who, text, o = {}) {
    const W = WHO[who];
    const d = el('dlg');
    const side = o.side || W.side;
    const p = el(`portrait ${side} ${W.monitor ? 'monitor' : ''}`);
    p.style.background = W.bg;
    const fa = FACES[W.face];
    const exprs = o.expr ? [o.expr, { ...o.expr, mouth: 'open' }] : W.talk;
    p.innerHTML = `<div class="a">${fa(exprs[0])}</div><div class="b" style="display:none">${fa(exprs[1])}</div>`;
    const A = p.children[0], B = p.children[1];
    d.innerHTML = `<div class="box"></div><div class="name ${W.cls}">${W.name}</div><div class="text"></div><div class="next hidden">▼</div>`;
    const tx = d.querySelector('.text'), nx = d.querySelector('.next');
    sfx.play('blip');
    let n = 0, t = 0, flap = 0, done = false, hold = 0;
    const cps = 46;
    const maxHold = o.hold ?? (1.5 + text.length * 0.035);
    yield;
    for (;;) {
      const dt = yield;
      if (!done) {
        t += dt; flap += dt;
        const nn = Math.min(text.length, Math.floor(t * cps));
        if (nn !== n) { n = nn; tx.textContent = text.slice(0, n); if (n % 3 === 0) sfx.play('type'); }
        const open = Math.floor(flap * 9) % 2 === 1;
        A.style.display = open ? 'none' : ''; B.style.display = open ? '' : 'none';
        if (n >= text.length || (input.pressed.ok && !o.noSkip)) { done = true; tx.textContent = text; A.style.display = ''; B.style.display = 'none'; nx.classList.remove('hidden'); continue; }
      } else {
        hold += dt;
        if ((input.pressed.ok && !o.noSkip) || ((this.auto || o.noSkip) && hold > maxHold)) break;
      }
    }
    kill(d); kill(p);
  },

  // ---------------- shout cut-in ----------------
  // lines: e.g. ['METEOR', 'KNUCKLE!!'], kana string, face: 'ken'|'zarkon'|null
  *cutin(lines, kana, o = {}) {
    const c = el('cutin' + (o.enemy ? ' enemy' : ''));
    const dur = o.dur ?? 1.7;
    const side = o.side || 'l';
    const faceFn = FACES[o.face || 'ken'];
    const ex = o.expr || [{ brows: 'angry', eyes: 'wide', mouth: 'shoutA' }, { brows: 'angry', eyes: 'wide', mouth: 'shoutB' }];
    let html = `<div class="band" style="${o.band ? 'background:' + o.band : ''}"><div class="lines" style="background-image:url(${speedLinesURL()})"></div>`;
    if (o.face !== null) html += `<div class="face ${side}"><div>${faceFn(ex[0])}</div><div style="display:none">${faceFn(ex[1])}</div></div>`;
    html += `</div>`;
    let delay = 0.12;
    html += `<div class="title ${side === 'r' ? 'left' : ''}">`;
    for (const ln of lines) {
      html += `<span class="ln">`;
      const fs = ln.length > 9 ? 13 * 9 / ln.length : 13;
      for (const ch of ln) { html += `<span class="ch${ch === ' ' ? ' sp' : ''}" style="animation-delay:${delay.toFixed(2)}s;font-size:${fs.toFixed(1)}em">${ch === ' ' ? '&nbsp;' : ch}</span>`; delay += 0.035; }
      html += `</span>`;
    }
    html += `</div>`;
    if (kana) html += `<div class="kana" style="${side === 'r' ? 'left:5em' : 'right:5em'};top:${o.kanaTop ?? 48}em;animation-delay:${(delay + 0.05).toFixed(2)}s">${kana}</div>`;
    c.innerHTML = html;
    sfx.play(o.enemy ? 'evilSting' : 'shout');
    const faces = c.querySelectorAll('.face > div');
    let t = 0;
    while (t < dur) {
      t += yield;
      if (faces.length) { const open = Math.floor(t * 10) % 2 === 0; faces[0].style.display = open ? '' : 'none'; faces[1].style.display = open ? 'none' : ''; }
    }
    c.style.transition = 'transform .12s steps(3), opacity .12s steps(3)'; c.style.transform = 'translateX(-40em)'; c.style.opacity = '0';
    yield* wait(0.12);
    kill(c);
  },

  // ---------------- banners ----------------
  *banner(text, sub = '', o = {}) {
    const b = el('banner' + (o.enemy ? ' enemy' : ''));
    if (o.top) b.style.top = o.top + 'em';
    const fs = text.length > 14 ? 10.5 * 14 / text.length : 10.5;
    b.innerHTML = `<div class="strip"></div><span class="t" style="font-size:${fs}em">${text}</span><span class="s">${sub}</span>`;
    if (o.sfx !== false) sfx.play(o.sfx || 'banner');
    yield* wait(o.dur ?? 1.3);
    b.classList.add('out');
    yield* wait(0.18);
    kill(b);
  },
  result(text, bad = false) {
    const r = el('result' + (bad ? ' bad' : ''), `<span style="font-size:${(text.length > 12 ? 9 * 12 / text.length : 9).toFixed(2)}em">${text}</span>`);
    game.run((function* () { yield* wait(0.9); kill(r); })());
  },
  hint(html, cls = '') {
    if (!html) { kill(this._hint); this._hint = null; return; }
    if (!this._hint || !this._hint.parentNode) this._hint = el('hint');
    this._hint.className = 'hint ' + cls;
    this._hint.innerHTML = html;
  },
  phase(a, b, c = '') {
    kill(this._phase);
    if (!a) { this._phase = null; return; }
    this._phase = el('phase', `<div class="a">${a}</div><div class="b">${b}</div><div class="c">${c}</div>`);
  },

  // ---------------- menu ----------------
  // items: [{name, kana, cost, desc, disabled, fin}], returns index (or -1 on back if allowed)
  *menu(items, o = {}) {
    const m = el('menu' + (o.cls ? ' ' + o.cls : ''));
    let html = o.head ? `<div class="hd">${o.head}</div>` : '';
    items.forEach((it, i) => {
      html += `<div class="it${it.disabled ? ' dis' : ''}${it.fin ? ' fin' : ''}" data-i="${i}"><span class="n">${it.name}</span>${it.kana ? `<span class="k">${it.kana}</span>` : ''}${it.cost !== undefined ? `<span class="c">${it.cost}</span>` : ''}</div>`;
    });
    html += `<div class="desc"></div>`;
    m.innerHTML = html;
    const its = [...m.querySelectorAll('.it')], desc = m.querySelector('.desc');
    let sel = o.start ?? 0, clicked = -1;
    its.forEach((n, i) => { n.addEventListener('mouseenter', () => { if (sel !== i) { sel = i; upd(); sfx.play('move'); } }); n.addEventListener('click', () => { clicked = i; }); });
    const upd = () => { its.forEach((n, i) => n.classList.toggle('sel', i === sel)); desc.innerHTML = items[sel].desc || ''; desc.style.display = items[sel].desc ? '' : 'none'; };
    upd();
    this.hint('<span class="key">↑</span><span class="key">↓</span> SELECT &nbsp; <span class="key">SPACE</span> CONFIRM' + (o.back ? ' &nbsp; <span class="key">X</span> BACK' : ''), 'tr');
    yield;
    let res = -1;
    for (;;) {
      yield;
      if (input.pressed.down) { sel = (sel + 1) % items.length; upd(); sfx.play('move'); }
      if (input.pressed.up) { sel = (sel + items.length - 1) % items.length; upd(); sfx.play('move'); }
      if (input.pressed.ok || clicked >= 0) {
        if (clicked >= 0) { sel = clicked; clicked = -1; upd(); }
        if (items[sel].disabled) { sfx.play('deny'); continue; }
        res = sel; sfx.play(items[sel].fin ? 'confirmBig' : 'confirm'); break;
      }
      if (o.back && input.pressed.back) { sfx.play('back'); res = -1; break; }
    }
    this.hint(null);
    kill(m);
    return res;
  },

  // ---------------- battle HUD ----------------
  makeHud(hero, enemy) {
    const h = el('hud');
    h.innerHTML = `
      <div class="gauge enemy"><div><span class="nm">${enemy.name}</span><span class="jp">${enemy.kana}</span><span class="tag bad hidden" data-k="etag"></span></div>
        <div class="bar" data-k="ehp"><i class="lag"></i><i></i></div></div>
      <div class="gauge hero"><div><span class="nm">${hero.name}</span><span class="jp">${hero.kana}</span></div>
        <div class="bar" data-k="hp"><i class="lag"></i><i></i></div><div class="num" data-k="hpn"></div>
        <div style="position:relative"><div class="bar en" data-k="en"><i></i></div><div class="lbl" style="top:-.1em" data-k="enn"></div></div>
        <div style="position:relative"><div class="bar sp" data-k="sp"><i></i></div><div class="lbl" style="top:-.1em" data-k="spn"></div></div></div>`;
    const q = (k) => h.querySelector(`[data-k="${k}"]`);
    const hud = {
      el: h,
      set(s) {
        const w = (bar, v) => { for (const i of bar.children) i.style.width = clamp(v) * 100 + '%'; bar.classList.toggle('low', v < 0.3); };
        w(q('ehp'), s.ehp / s.ehpMax); w(q('hp'), s.hp / s.hpMax); w(q('en'), s.en / s.enMax); w(q('sp'), s.sp / 100);
        q('hpn').textContent = `${Math.max(0, Math.round(s.hp))}`;
        q('enn').textContent = `EN ${Math.round(s.en)}`;
        q('spn').textContent = s.sp >= 100 ? 'SPIRIT MAX!' : `SPIRIT ${Math.round(s.sp)}`;
        q('sp').classList.toggle('max', s.sp >= 100);
        const tag = q('etag');
        tag.classList.toggle('hidden', !s.etag); tag.textContent = s.etag || '';
      },
      show(on) { h.classList.toggle('off', !on); },
    };
    this.hud = hud;
    return hud;
  },
  // floating damage number at a world position
  dmg(pos, text, cls = '', sub = '') {
    const v = pos.clone().project(game.camera);
    const x = clamp((v.x * 0.5 + 0.5) * 100, 12, 88), y = clamp((-v.y * 0.5 + 0.5) * 100, 14, 80);
    const d = el('dmg ' + cls, `${text}${sub ? `<small>${sub}</small>` : ''}`);
    d.style.left = x + '%'; d.style.top = y + '%';
    game.run((function* () { yield* wait(1.15); kill(d); })());
  },
  pop(text, xPct = 50, yPct = 40) {
    const d = el('pop', text); d.style.left = xPct + '%'; d.style.top = yPct + '%';
    game.run((function* () { yield* wait(0.8); kill(d); })());
  },

  // ---------------- QTEs ----------------
  // shrinking ring; returns accuracy 0..1 (1 = perfect) — 0 if missed
  *timing(o = {}) {
    const dur = o.dur ?? 1.4, label = o.label ?? 'TIMING!';
    const q = el('qte');
    q.innerHTML = `<div class="ring zone"></div><div class="ring target"></div><div class="ring mover"></div><div class="cap cap2"><span>${label}</span></div><div class="cap"><span><span class="key">SPACE</span></span></div>`;
    const mv = q.querySelector('.mover');
    let t = 0, res = 0;
    const target = 0.42;
    yield;
    for (;;) {
      t += yield;
      const s = lerp(1.6, 0.05, t / dur);
      mv.style.transform = `scale(${s})`;
      if (input.pressed.ok) { const d = Math.abs(s - target); res = d < 0.07 ? 1 : d < 0.16 ? 0.6 : d < 0.26 ? 0.25 : 0; break; }
      if (t >= dur) { res = 0; break; }
    }
    kill(q);
    return res;
  },
  // mash meter: returns when full (true) or timeout (false)
  *mash(o = {}) {
    const dur = o.dur ?? 5, label = o.label ?? 'BREAK FREE!';
    const m = el('mash', `<div class="cap">${label} <span class="key" style="font-size:.7em">SPACE</span></div><div class="bar"><i></i></div>`);
    const bar = m.querySelector('i');
    let v = 0.12, t = 0, ok = false;
    yield;
    while (t < dur) {
      t += yield;
      if (input.pressed.ok) { v += o.gain ?? 0.085; sfx.play('mash'); if (o.onHit) o.onHit(v); }
      v = Math.max(0, v - (o.decay ?? 0.16) * (1 / 60));
      bar.style.width = clamp(v) * 100 + '%';
      if (o.onTick) o.onTick(v, t);
      if (v >= 1) { ok = true; break; }
    }
    kill(m);
    return ok;
  },
  // oscillating power gauge: returns accuracy 0..1
  *power(o = {}) {
    const label = o.label ?? 'IGNITION!';
    const p = el('pgauge', `<div class="cap">${label} <span class="key" style="font-size:.7em">SPACE</span></div><div class="bar"><div class="mk"></div></div>`);
    const mk = p.querySelector('.mk');
    let t = 0, res = 0;
    const speed = o.speed ?? 1.25, maxT = o.maxT ?? 7;
    yield;
    for (;;) {
      t += yield;
      const x = 0.5 + 0.5 * Math.sin(t * speed * Math.PI);
      mk.style.left = x * 100 + '%';
      if (o.onTick) o.onTick(x, t);
      if (input.pressed.ok || t > maxT) { const d = Math.abs(x - 0.5); res = t > maxT ? 0.3 : d < 0.05 ? 1 : d < 0.12 ? 0.7 : d < 0.25 ? 0.4 : 0.15; break; }
    }
    yield* wait(0.25);
    kill(p);
    return res;
  },
  sync(v) {
    if (v === null) { kill(this._sync); this._sync = null; return; }
    if (!this._sync || !this._sync.parentNode) this._sync = el('sync', `<div class="l">SYNC RATE</div><div class="v"></div><div class="bar"><i></i></div>`);
    this._sync.querySelector('.v').innerHTML = `${Math.round(v)}<small>%</small>`;
    this._sync.querySelector('i').style.width = clamp(v / 100) * 100 + '%';
  },
  el, kill,
};
