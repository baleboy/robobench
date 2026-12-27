// The drawn cel layer over the 3D picture: character close-ups, lettering, title cards. Redrawn on twos.
import { THREE, F, backdrop, U } from '../engine/gfx.js';
import { onUpdate, wait, tween, ease, T, In, clamp, rnd } from '../engine/seq.js';
import { drawChar, trace, curve, INK } from './faces.js';
import { A } from '../engine/audio.js';
import { flash, lines, Cam } from '../fx.js';
const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const c = cv.getContext('2d');
const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.premultiplyAlpha = true; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; F.tO.value = tex;
let fn = null, t0 = 0, acc = 9;
const redraw = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1600, 900); fn(c, T.now - t0); tex.needsUpdate = true; };
onUpdate(dt => { if (!fn) return; acc += dt; if (acc >= 1 / 15) { acc = 0; redraw(); } });
export const Ov = { show(f) { fn = f; t0 = T.now; acc = 0; F.uOv.value = 1; redraw(); }, hide() { fn = null; F.uOv.value = 0; }, get on() { return !!fn; } };

/** Comic slab lettering: cream keyline, black outline, two-tone fill. */
export function letter(c, s, x, y, size, { font = 'Reggae', top = '#fff04a', bot = '#ff5a1e', rot = 0, skew = -.16, prog = 1, align = 'center', out = '#17101c', key = '#fff8e4', gap = .02 } = {}) {
  c.save(); c.translate(x, y); c.rotate(rot); c.transform(1, 0, skew, 1, 0, 0); c.font = `${size}px ${font}`; c.textBaseline = 'middle'; c.lineJoin = 'round'; const ch = [...s]; const ws = ch.map(k => c.measureText(k).width + size * gap); const W = ws.reduce((a, b) => a + b, 0); let q = align === 'center' ? -W / 2 : align === 'right' ? -W : 0; const xs = ws.map(w => { const r = q; q += w; return r; });
  const N = ch.length; const st = i => { const k = clamp(prog * (N + 3) - i, 0, 3) / 3; return k; };
  const pass = f => ch.forEach((k, i) => { const v = st(i); if (v <= 0) return; const sc = 1 + (1 - ease.out(v)) * 2.2; c.save(); c.translate(xs[i] + ws[i] / 2, 0); c.scale(sc, sc); c.textAlign = 'center'; c.globalAlpha = Math.min(1, v * 2); f(k, i); c.restore(); });
  c.textAlign = 'center';
  pass(k => { c.strokeStyle = out; c.lineWidth = size * .30; c.strokeText(k, size * .045, size * .06); c.lineWidth = size * .26; c.strokeText(k, 0, 0); }); pass(k => { c.strokeStyle = key; c.lineWidth = size * .15; c.strokeText(k, 0, 0); }); pass(k => { c.strokeStyle = out; c.lineWidth = size * .055; c.strokeText(k, 0, 0); });
  pass(k => { const g = c.createLinearGradient(0, -size * .45, 0, size * .45); g.addColorStop(0, top); g.addColorStop(.48, top); g.addColorStop(.5, bot); g.addColorStop(1, bot); c.fillStyle = g; c.fillText(k, 0, 0); }); c.restore(); return W;
}
export const fit = (s, max, font = 'Reggae', want = 190) => { c.save(); c.font = `100px ${font}`; const w = [...s].reduce((a, k) => a + c.measureText(k).width + 2, 0) + 20; c.restore(); return Math.min(want, max / w * 100); };

/** THE shot: hero screams the weapon's name while its lettering slams in. world: groups to hide. */
export async function shout(name, kana, voice, { who = 'pilot', cols = [0xb01020, 0xff7a20, 0xfff0a0], hide = [], light = '#ffe08a', zoom = 1.04, dur, bottom = '#ff4a1e', topc = '#fff04a', flip = false, tilt = -.05, fx = 770 } = {}) {
  const vis = hide.map(h => h.visible); hide.forEach(h => h.visible = false); backdrop.set(2, ...cols, { center: [.5, .56] });
  A.sfx('whoosh2', { vol: .9 }); const d = dur ?? Math.max(2.05, A.dur(voice) - .45); flash(.18); let st = 0; const sz = fit(name, 1420); const kz = Math.min(76, fit(kana, 1100, 'Reggae', 76));
  Ov.show((c, t) => {
    const k = clamp(t / d), sp = t < .16; const m = sp ? 0 : Math.max(Math.min(1, A.mouth() * 1.5), t < d * .8 ? .3 : .12); const z = zoom * (1 + k * .13) + (t < .22 ? (.22 - t) * 2.2 : 0), j = m * 7;
    drawChar(c, who, { x: fx + Math.sin(t * 71) * j - k * 20, y: 338 + Math.cos(t * 83) * j + k * 10, s: z, rot: tilt + k * .03, flip, light, e: { mouth: m, anger: 1, wide: m * .5, t, sweat: 0 } });
    if (t > .25) { const p = clamp((t - .25) / .55); letter(c, kana, 800, 668 - sz * .28, kz, { rot: -.07, prog: p * 1.4 > 1 ? 1 : p * 1.4, top: '#ffffff', bot: '#ffe9b0', skew: -.12 }); letter(c, name, 800 + (t > .8 ? Math.sin(t * 60) * 2.5 : 0), 776, sz, { rot: -.07, prog: p, bot: bottom, top: topc }); }
  });
  await wait(.16); A.voice(voice); Cam.shake(.5); await wait(d - .16); hide.forEach((h, i) => h.visible = vis[i]); Ov.hide(); backdrop.off(); flash(.16);
}
/** Eye-line strip cut-in */
export async function eyesCut(voice, { who = 'pilot', d = .9, col = '#1a2a6a', col2 = '#5aa0f0', light = null, e = {} } = {}) {
  A.sfx('whoosh', { vol: .8 }); if (voice) A.voice(voice); Ov.show((c, t) => { const o = ease.out(clamp(t / .14)) * (1 - ease.in2(clamp((t - d + .12) / .12))); const h = 150 * o; c.save(); trace(c, [[0, 470 - h], [1600, 360 - h], [1600, 360 + h], [0, 470 + h]]); c.fillStyle = col; c.fill(); c.clip(); for (let i = 0; i < 46; i++) { const y = 200 + (i * 137.7) % 460, x = ((i * 331 + t * 5200) % 2200) - 400; c.fillStyle = i % 3 ? col2 : '#fff'; c.fillRect(x, y - x * .07, 420 + (i * 53) % 300, 2 + i % 6); } drawChar(c, who, { x: 860 - t * 40, y: 480, s: 2.15, rot: -.05, light, e: { anger: 1, mouth: 0, t, ...e } }); c.restore(); c.lineWidth = 12; c.strokeStyle = '#fff8e4'; c.beginPath(); c.moveTo(0, 470 - h); c.lineTo(1600, 360 - h); c.moveTo(0, 470 + h); c.lineTo(1600, 360 + h); c.stroke(); });
  await wait(d); Ov.hide();
}
/** The show logo */
export function logo(c, x, y, s = 1, prog = 1, t = 0) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.save(); const w = 1 - Math.pow(1 - clamp(prog * 1.6), 3); c.scale(w, w); c.fillStyle = INK; trace(c, [[-640, -150], [0, 250], [640, -150], [700, -10], [0, 420], [-700, -10]]); c.fill(); c.fillStyle = '#fff8e4'; trace(c, [[-630, -128], [0, 268], [630, -128], [678, -12], [0, 396], [-678, -12]]); c.fill(); c.fillStyle = '#db2027'; trace(c, [[-618, -104], [0, 286], [618, -104], [656, -16], [0, 374], [-656, -16]]); c.fill(); c.fillStyle = '#ff6a3a'; trace(c, [[-618, -104], [0, 286], [618, -104], [626, -84], [0, 312], [-626, -84]]); c.fill(); c.restore();
  letter(c, 'VYBER', -178, 0, 206, { font: 'Dela', prog: clamp(prog * 1.5 - .25), top: '#fffbe0', bot: '#ffc21c', skew: -.2 }); letter(c, '5', 505, 6, 400, { font: 'Dela', prog: clamp(prog * 1.8 - .8), top: '#ff7a3a', bot: '#d0101c', skew: -.2 });
  if (prog > .6) letter(c, '鋼鉄巨人ヴァイバー・ファイブ', 0, -190, 60, { prog: clamp(prog * 2 - 1.2), top: '#fff', bot: '#cfe8ff' }); c.restore();
}
export { drawChar, trace, curve };
