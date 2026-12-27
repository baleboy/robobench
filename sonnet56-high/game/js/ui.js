// DOM interface: dialogue, prompts, the battle HUD, command menu and timing rings.
import { input, onUpdate, wait, clamp, clock, waitPress } from './engine/core.js';
import { PORTRAITS } from './art/portraits.js';

const el = (tag, cls, parent, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
};
const NAMES = { ren: 'REN ARASHI', mikage: 'PROF. MIKAGE', zagrus: 'CMDR. ZAGRUS', narrator: 'NARRATOR' };

export class UI {
  constructor(root, audio) {
    this.root = root;
    this.audio = audio;
    this.skipFlag = false;
  }
  el(tag, cls, html, parent = this.root) { return el(tag, cls, parent, html); }
  clear() { this.root.innerHTML = ''; this.hudEls = null; }

  /** voiced line; resolves when it ends or the player presses on */
  async say(id, o = {}) {
    const line = this.audio.lines[id];
    const who = line.who;
    const box = this.el('div', `dialog ${who}${o.top ? ' top' : ''}`);
    let face = null, fx = null;
    if (who !== 'narrator' && !o.noFace) {
      face = el('canvas', 'face', box);
      face.width = face.height = 300;
      fx = face.getContext('2d');
    }
    const body = el('div', 'body', box);
    el('div', 'name', body, NAMES[who]);
    el('div', 'jp', body, line.jp);
    const en = el('div', 'en', body);
    el('div', 'more', box, '▼');
    const dur = this.audio.voice(id);
    const t0 = clock.t;
    let lastStep = -1;
    const off = onUpdate(() => {
      const t = clock.t - t0;
      en.textContent = line.en.slice(0, Math.ceil(line.en.length * clamp(t / Math.max(.4, dur * .7))));
      const step = Math.floor(clock.t * 9);
      if (fx && step !== lastStep) {
        lastStep = step;
        fx.clearRect(0, 0, 300, 300);
        fx.save(); fx.translate(-36, -24); fx.scale(.372, .372);
        const talking = t < dur - .1;
        PORTRAITS[who](fx, { frame: Math.floor(step / 2), mouth: talking ? [0, 1, 2, 1][step % 4] : 0, helmet: o.helmet, brows: o.brows, eyes: o.eyes, sweat: o.sweat });
        fx.restore();
      }
    });
    let pressed = false;
    await wait(.25);
    await Promise.race([
      wait(Math.max(.2, dur + (o.hold ?? .55) - .25)),
      waitPress(['Space', 'Enter', 'Click'], dur + 1).then(c => { if (c) pressed = true; }),
    ]);
    if (pressed && clock.t - t0 < dur - .2) {
      // skipping a line also silences it
      try { this.audio.speaking?.src.stop(); } catch { /* already ended */ }
    }
    off();
    box.remove();
  }

  /** flashing call to action */
  prompt(text, sub = '', cls = '') {
    const p = this.el('div', `prompt ${cls}`);
    el('div', 'big', p, text);
    if (sub) el('div', 'sub', p, sub);
    return { remove: () => p.remove(), el: p, set: (a, b) => { p.children[0].innerHTML = a; if (p.children[1] && b !== undefined) p.children[1].innerHTML = b; } };
  }
  hint(text) {
    const h = this.el('div', 'hint', text);
    return { remove: () => h.remove(), set: t => h.innerHTML = t };
  }
  panel(cls, html) {
    const p = this.el('div', cls, html);
    return p;
  }
  meter(label, cls = '') {
    const m = this.el('div', `meter ${cls}`);
    el('div', 'label', m, label);
    const bar = el('div', 'bar', m);
    const f = el('i', '', bar);
    return { el: m, set: k => f.style.width = `${clamp(k) * 100}%`, remove: () => m.remove() };
  }

  // ------------------------------------------------------------ timing ring
  /** A ring closes on a target; press at the moment they meet. -> 'perfect' | 'good' | 'miss' */
  timing(o = {}) {
    const dur = o.dur ?? 1.1;
    const wrap = this.el('div', 'timing');
    wrap.style.left = `${(o.x ?? .5) * 100}%`;
    wrap.style.top = `${(o.y ?? .5) * 100}%`;
    el('div', 'target', wrap);
    const ring = el('div', 'ring', wrap);
    el('div', 'label', wrap, o.label || 'SPACE!');
    return new Promise(resolve => {
      let t = 0, done = false;
      const finish = res => {
        if (done) return;
        done = true; off(); offKey();
        wrap.classList.add(res);
        el('div', 'result', wrap, { perfect: 'PERFECT!', good: 'GOOD!', miss: 'MISS…' }[res]);
        this.audio.sfx(res === 'miss' ? 'deny' : 'select', { gain: 1 });
        setTimeout(() => wrap.remove(), 520);
        resolve(res);
      };
      const off = onUpdate(dt => {
        t += dt;
        const k = 1 - t / dur; // 1 -> 0 at the perfect moment
        ring.style.transform = `translate(-50%,-50%) scale(${Math.max(.15, 1 + k * 2.2)})`;
        if (t > dur + .22) finish('miss');
      });
      const offKey = input.onPress(c => {
        if (!['Space', 'Enter', 'Click'].includes(c)) return;
        const err = t - dur;
        if (t < dur * .3) return; // ignore an early, accidental press
        finish(Math.abs(err) < .09 ? 'perfect' : Math.abs(err) < .22 ? 'good' : 'miss');
      });
    });
  }

  // ------------------------------------------------------------ battle HUD
  buildHud() {
    const hero = this.el('div', 'hud-hero');
    const face = el('canvas', 'face', hero); face.width = face.height = 200;
    const fx = face.getContext('2d');
    const col = el('div', 'col', hero);
    el('div', 'name', col, 'VYBER 5 <small>バイバー・ファイブ</small>');
    const row = (label, cls) => {
      const r = el('div', `row ${cls}`, col);
      el('span', 'k', r, label);
      const bar = el('div', 'bar', r);
      const ghost = el('b', '', bar), f = el('i', '', bar);
      const v = el('span', 'v', r);
      return { r, f, ghost, v };
    };
    const hp = row('HP', 'hp'), en = row('EN', 'en'), guts = row('根性', 'guts');
    const foe = this.el('div', 'hud-foe');
    el('div', 'name', foe, '魔獣ドルガー <small>DEMON-BEAST DOLGAR</small>');
    const fbar = el('div', 'bar', foe);
    const fg = el('b', '', fbar), ff = el('i', '', fbar);
    const fv = el('div', 'v', foe);
    const tag = el('div', 'weak', foe, '');
    const draw = (mood) => {
      fx.clearRect(0, 0, 200, 200);
      fx.save(); fx.translate(-30, -26); fx.scale(.26, .26);
      PORTRAITS.ren(fx, mood === 'hurt' ? { mouth: -1, sweat: true, eyes: 'narrow' } : mood === 'fire' ? { mouth: 2, blush: true } : { mouth: 0 });
      fx.restore();
    };
    let mood = 'calm';
    draw(mood);
    this.hudEls = {
      hero, foe,
      update: s => {
        hp.f.style.width = hp.ghost.style.width = `${s.hp / s.maxHp * 100}%`;
        hp.v.textContent = Math.round(s.hp);
        en.f.style.width = en.ghost.style.width = `${s.en}%`;
        en.v.textContent = Math.round(s.en);
        guts.f.style.width = guts.ghost.style.width = `${s.guts}%`;
        guts.v.textContent = s.guts >= 100 ? 'MAX' : Math.round(s.guts);
        guts.r.classList.toggle('full', s.guts >= 100);
        ff.style.width = fg.style.width = `${s.foe / s.maxFoe * 100}%`;
        fv.textContent = `${Math.max(0, Math.round(s.foe))} / ${s.maxFoe}`;
        tag.textContent = s.scanned ? 'WEAK POINT: BELLY — HEAT' : '';
        const m = s.guts >= 100 ? 'fire' : s.hp < s.maxHp * .35 ? 'hurt' : 'calm';
        if (m !== mood) { mood = m; draw(mood); }
      },
      show: v => { hero.style.opacity = v ? 1 : 0; foe.style.opacity = v ? 1 : 0; },
    };
    return this.hudEls;
  }

  /** keyboard / mouse list. items: {id, name, jp, cost, desc, disabled, cls} */
  menu(title, items, o = {}) {
    const m = this.el('div', `menu ${o.cls || ''}`);
    m.dataset.ui = '1';
    el('div', 'title', m, title);
    const list = el('div', 'list', m);
    const desc = el('div', 'desc', m);
    let sel = Math.max(0, items.findIndex(i => i.id === o.initial && !i.disabled));
    if (items[sel].disabled) sel = items.findIndex(i => !i.disabled);
    const rows = items.map((it, i) => {
      const r = el('button', `item ${it.cls || ''}${it.disabled ? ' off' : ''}`, list);
      r.dataset.ui = '1';
      el('span', 'n', r, it.name);
      if (it.jp) el('span', 'j', r, it.jp);
      if (it.cost !== undefined) el('span', 'c', r, it.cost);
      return r;
    });
    const paint = () => {
      rows.forEach((r, i) => r.classList.toggle('sel', i === sel));
      desc.textContent = items[sel].desc || '';
    };
    paint();
    return new Promise(resolve => {
      const done = v => { off(); m.remove(); resolve(v); };
      const move = d => {
        let n = sel;
        do { n = (n + d + items.length) % items.length; } while (items[n].disabled && n !== sel);
        sel = n; this.audio.sfx('blip'); paint();
      };
      const pick = i => {
        if (items[i].disabled) { this.audio.sfx('deny'); return; }
        this.audio.sfx('select'); done(items[i].id);
      };
      rows.forEach((r, i) => {
        r.addEventListener('pointerenter', () => { if (sel !== i) { sel = i; paint(); this.audio.sfx('blip'); } });
        r.addEventListener('click', e => { e.stopPropagation(); pick(i); });
      });
      const off = input.onPress(c => {
        if (c === 'ArrowUp' || c === 'KeyW') move(-1);
        else if (c === 'ArrowDown' || c === 'KeyS') move(1);
        else if (c === 'Enter' || c === 'Space') pick(sel);
        else if ((c === 'Escape' || c === 'Backspace' || c === 'ArrowLeft') && o.back) { this.audio.sfx('cancel'); done(null); }
        else if (/^Digit[1-9]$/.test(c) && +c.slice(5) <= items.length) pick(+c.slice(5) - 1);
      });
    });
  }
}
