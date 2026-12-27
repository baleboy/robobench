// Stage management, logo, title cards and the weapon call-out.
import { THREE, V3, clamp, lerp, ease, GU, rnd } from './engine.js';
import { G, wait, tween, until, every, I, A, sfx, music, say, UI, Cam, Cel, Hud, big, para, FONT, mouthState, voiceLevel, cockpitBg } from './core.js';
import { drawFace } from './faces.js';

export function stage(name, sky) { // show one world only
  for (const k in G.worlds) G.worlds[k].visible = k === name; G.world = name; G.fx.backdrop(null); G.sky.visible = true;
  if (sky) G.eng.sunDir.copy(G.sky.preset(sky)); G.fx.clear(); for (const o of [G.vy.root, G.go.root, G.jet, G.pilot.root]) o.visible = false; const f = G.eng.fx; f.flash = 0; f.harm = 0; f.neg = 0; f.radial = 0; f.sat = 1; f.tint.setRGB(1, 1, 1); Cam.upv = null; Cam.sh = 0; G.eng.shadowBox(26); G.eng.shadowCenter.set(0, 8, 0); GU.uRimCol.value.multiplyScalar(1);
}
export const F = {
  async flash(d = .25, c = 0xffffff, a = 1) { const f = G.eng.fx; f.flashCol.set(c); await tween(d, k => f.flash = a * (1 - k), ease.out); },
  async to(v, d = .4, c = 0x000000) { const f = G.eng.fx, a = f.fade; if (v > 0 && a < .01) f.fadeCol.set(c); await tween(d, k => f.fade = lerp(a, v, k), ease.lin); },
  async impact(n = 2, red) { const f = G.eng.fx; for (let i = 0; i < n; i++) { f.neg = i % 2 ? 0 : (red ? 2 : 1); await wait(.055); } f.neg = 0; },
  // hit-stop
  async stop(d = .12) { const s = G.speed; G.speed = .06 * s; await new Promise(r => setTimeout(r, d * 1000)); G.speed = s; },
};
export function speed(mode, cols, o) { G.fx.clearPuffs(); G.fx.backdrop(mode, ...cols, o); for (const k in G.worlds) G.worlds[k].visible = false; G.sky.visible = false; }
export function unspeed() { G.fx.backdrop(null); G.sky.visible = true; if (G.worlds[G.world]) G.worlds[G.world].visible = true; }

export function logo(x, X, Y, s, t = 9) {
  x.save(); x.translate(X, Y); x.scale(s, s); const a = ease.back(clamp(t / .45)), wing = ease.out3(clamp((t - .25) / .4)), five = ease.back(clamp((t - .5) / .35)), en = clamp((t - .85) / .25);
  if (wing > 0) { for (const k of [1, -1]) { x.save(); x.scale(k * wing, 1); para(x, [[0, 250], [120, 60], [560, -120], [760, -250], [690, -40], [330, 130]], '#14080c', '#14080c', 34); para(x, [[0, 250], [120, 60], [560, -120], [760, -250], [690, -40], [330, 130]], '#ffc21a'); para(x, [[0, 250], [70, 160], [330, 60], [690, -60], [690, -40], [330, 130]], '#c8740e'); para(x, [[60, 150], [160, 70], [540, -84], [640, -150], [560, -50], [300, 60]], '#fff0a0'); x.restore(); } }
  if (a > 0) { x.save(); x.scale(a, a); big(x, 'バイバー', -84, -14, 232, { skew: -.16, sx: .92, o1: .24, c2: '#fff6dc', fill: ['#ff6a3a', '#e8261a', '#b8141c'], shadow: '#14080c' }); x.save(); x.globalCompositeOperation = 'source-atop'; x.restore(); x.restore(); }
  if (five > 0) { x.save(); x.translate(500, 10); x.scale(five, five); x.beginPath(); for (let i = 0; i < 5; i++) { const q = -Math.PI / 2 + i * Math.PI * 2 / 5; x.lineTo(Math.cos(q) * 172, Math.sin(q) * 172); } x.closePath(); x.fillStyle = '#14080c'; x.strokeStyle = '#14080c'; x.lineWidth = 40; x.lineJoin = 'round'; x.stroke(); x.fill(); x.fillStyle = '#2352c0'; x.strokeStyle = '#fff6dc'; x.lineWidth = 12; x.fill(); x.stroke(); big(x, '5', -4, 4, 290, { font: FONT.en, skew: -.1, o1: .14, c1: '#14080c', fill: ['#fff8b0', '#ffd21f', '#ff9a12'] }); x.restore(); }
  if (en > 0) { x.globalAlpha = en; para(x, [[-250, 158], [290, 158], [268, 226], [-272, 226]], '#14080c'); big(x, 'VYBER FIVE', 8, 194, 56, { font: FONT.en, fill: '#fff6dc', o1: .01, sp: 12 }); }
  x.restore();
}

export const WPN = {
  fist: { jp: ['メテオ', 'ナックル'], en: 'METEOR KNUCKLE', v: 'w_fist', bd: [0, [0xb8141c, 0xff6a1a, 0xffe66a]], col: ['#fff29a', '#ffb81a', '#ff6a12'], glow: 'rgba(255,150,40,.75)' },
  beam: { jp: ['フォトン', 'ビーム'], en: 'PHOTON BEAM', v: 'w_beam', bd: [0, [0x1430a0, 0x2f9af0, 0xe0fbff]], col: ['#ffffff', '#ffe95a', '#ffb01a'], glow: 'rgba(120,220,255,.8)' },
  boom: { jp: ['ビクトリー', 'ブーメラン'], en: 'VICTORY BOOMERANG', v: 'w_boom', bd: [0, [0x0e6a4a, 0x3ac07a, 0xf4ffd0]], col: ['#fffbd0', '#ffd21f', '#f08a12'], glow: 'rgba(255,230,120,.7)' },
  nova: { jp: ['ノヴァ', 'ブラスター'], en: 'NOVA BLASTER', v: 'w_nova', bd: [0, [0x6a0a1c, 0xe0281a, 0xffd86a]], col: ['#ffe98a', '#ffb02a', '#f03a14'], glow: 'rgba(255,90,40,.85)' },
  soul: { jp: ['燃えろ', '俺の魂！'], en: 'BURN, MY SOUL!', v: 'w_soul', bd: [0, [0x7a1a5a, 0xe0508a, 0xffe6b0]], col: ['#ffe6a0', '#ff9a6a', '#e83a6a'], font: 1, glow: 'rgba(255,120,120,.8)' },
  fin1: { jp: ['コメット', 'ソード'], en: 'COMET SWORD', v: 'w_fin1', bd: [0, [0x1a0e4a, 0x5a3ad0, 0xd8f0ff]], col: ['#ffffff', '#a8ecff', '#4aa0ff'], glow: 'rgba(130,170,255,.85)' },
  fin2: { jp: ['必殺', '流星斬り'], en: 'FINAL STRIKE: METEOR SLASH', v: 'w_fin2', bd: [0, [0x200414, 0xc01a2a, 0xffffff]], col: ['#ffe95a', '#ff9a1a', '#e81a10'], font: 1, glow: 'rgba(255,200,160,.9)' },
};
// THE shout: eyes → face → name slammed in letter by letter
export async function callout(id) {
  const W = WPN[id], u = A.buf['v_' + W.v]?.duration ?? 2.2; const [l1, l2] = W.jp; const n1 = [...l1].length, n2 = [...l2].length; UI.sub(''); G.noHud = true;
  const side = Math.random() < .5 ? 1 : -1; const hid = [G.vy.root.visible, G.go.root.visible]; G.vy.root.visible = G.go.root.visible = false; G.fx.g.visible = false; const sw = G.sword?.visible; if (G.sword) G.sword.visible = false; speed(W.bd[0], W.bd[1], { p: [.5 + side * .13, .52] });
  sfx('eyes'); const EYE = .42; let snd = {};
  const letters = []; const place = (s, y, x0, x1, size, d0) => { const c = [...s]; c.forEach((ch, i) => letters.push({ ch, x: c.length > 1 ? lerp(x0, x1, i / (c.length - 1)) : (x0 + x1) / 2, y: y + (i - (c.length - 1) / 2) * -14, size, t: d0 + i * .075 })); };
  const fx = side > 0 ? 1080 : 520; const L = side > 0 ? -1 : 1; const z = Math.min(200, 760 / Math.max(n1, 3)), z2 = Math.min(215, 860 / Math.max(n2, 3)); const b0 = side > 0 ? 100 : 1500 - z * n1;
  place(l1, 250, (side > 0 ? 70 : 1530 - z * n1) + z / 2, (side > 0 ? 70 : 1530 - z * n1) + z * (n1 - .5), z * 1.04, EYE + .12); const half = EYE + u * .42; place(l2, 640, (side > 0 ? 60 : 1540 - z2 * n2) + z2 / 2, (side > 0 ? 60 : 1540 - z2 * n2) + z2 * (n2 - .5), z2 * 1.06, half);
  Cel.show((x, t) => {
    if (t < EYE) { const k = ease.out5(clamp(t / .16)), h = 172 * k; x.fillStyle = '#0a0408'; x.fillRect(0, 0, 1600, 900); x.save(); para(x, [[0, 430 - h - 30], [1600, 430 - h + 30], [1600, 470 + h + 30], [0, 470 + h - 30]], '#e8a070'); x.clip(); drawFace(x, 'ryo', { helmet: 1, x: 800 - side * t * 60, y: 470, s: 4.7, brow: 1, mouth: 0, yaw: side * .18, t, eye: .9 + .25 * k, fire: 1, glow: W.glow }); x.restore(); para(x, [[0, 430 - h - 30], [1600, 430 - h + 30], [1600, 470 + h + 30], [0, 470 + h - 30]], null, '#fff', 8); return; }
    const m = mouthState('ryo'), tt = t - EYE; const v = Math.max(m.mouth, tt < u * .82 ? .35 : .22); const zz = 1.86 + tt * .09 + v * .12; drawFace(x, 'ryo', { helmet: 1, x: fx + (Math.random() - .5) * v * 12, y: 440 + (Math.random() - .5) * v * 10 + v * 8, s: zz, brow: 1, yaw: -side * .34, roll: -side * .05, mouth: Math.min(1, v * 1.15), ms: m.ms === 'i' && v > .5 ? 'a' : m.ms, t, wind: 1.6, glow: W.glow, fire: 1, eye: 1.05, sweat: id === 'fin1' });
    for (const l of letters) { const k = (t - l.t) / .13; if (k < 0) continue; if (!snd[l.t]) { snd[l.t] = 1; sfx('slam', { vol: .4, rate: 1.1 }); } const s = k < 1 ? lerp(3.4, 1, ease.in(k)) : 1 + .04 * Math.sin(t * 40 + l.x) * v; const g = clamp(k * 1.6); x.save(); x.globalAlpha = g; big(x, l.ch, l.x, l.y, l.size * s, { skew: W.font ? -.1 : -.16, c2: W.font ? '#1a0610' : '#fff', fill: W.col, o1: W.font ? .12 : .26, ...(W.font ? { font: FONT.mi } : {}), shadow: k >= 1 ? 'rgba(20,8,12,.85)' : null, rot: -.045 }); x.restore(); }
    const ek = clamp((t - half - n2 * .075 - .05) / .18); if (ek > 0) { const ex = side > 0 ? 440 : 1160; x.save(); x.globalAlpha = ek; x.translate((1 - ek) * -side * 300, 0); para(x, [[ex - 390, 762], [ex + 410, 762], [ex + 390, 834], [ex - 410, 834]], '#14080c'); big(x, W.en, ex, 800, Math.min(60, 1180 / W.en.length), { font: FONT.en, fill: '#fff6dc', o1: .01, sp: 5 }); x.restore(); }
  }, 12);
  F.flash(.2); await wait(EYE); F.flash(.18); Cam.shake(.1); G.talk = { who: 'ryo' }; await say(W.v, { sub: false, trim: .15 }); await wait(.12); Cel.hide(); unspeed(); G.noHud = false; if (G.sword) G.sword.visible = sw; G.fx.g.visible = true; [G.vy.root.visible, G.go.root.visible] = hid;
}
export function rays(x, cx, cy, n, c, t, r = 1400) { x.fillStyle = c; for (let i = 0; i < n; i++) { const a = (i + t * .08) / n * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.lineTo(cx + Math.cos(a + Math.PI / n) * r, cy + Math.sin(a + Math.PI / n) * r); x.fill(); } }
export function controlBg(x, t, red) { // Kuze Institute command room, painted
  const g = x.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#1c4a58'); g.addColorStop(1, '#2f7a78'); x.fillStyle = g; x.fillRect(0, 0, 1600, 900); for (let i = 0; i < 9; i++) para(x, [[i * 190 - 20, 0], [i * 190 + 26, 0], [i * 190 + 26, 900], [i * 190 - 20, 900]], '#173c4c'); para(x, [[140, 80], [1010, 60], [1010, 470], [140, 490]], '#0c1c2c', '#0a1018', 16); x.save(); x.beginPath(); x.rect(155, 85, 840, 380); x.clip(); x.fillStyle = '#123a4a'; x.fillRect(150, 60, 860, 430); x.strokeStyle = '#2fae9a'; x.lineWidth = 2; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(150 + i * 66, 60); x.lineTo(150 + i * 66, 490); x.moveTo(150, 60 + i * 50); x.lineTo(1010, 60 + i * 50); x.stroke(); } x.fillStyle = '#3fc88a'; x.beginPath(); x.moveTo(180, 480); [[230, 380], [300, 350], [330, 260], [420, 250], [480, 180], [560, 190], [590, 260], [700, 270], [760, 350], [880, 360], [930, 480]].forEach(p => x.lineTo(...p)); x.fill(); const b = (t * 1.6) % 1; x.strokeStyle = '#ff4a2a'; x.lineWidth = 8; x.beginPath(); x.arc(560, 300, 12 + b * 90, 0, 7); x.globalAlpha = 1 - b; x.stroke(); x.globalAlpha = 1; x.fillStyle = '#ff4a2a'; x.beginPath(); x.arc(560, 300, 14, 0, 7); x.fill(); x.restore(); para(x, [[0, 640], [1600, 600], [1600, 900], [0, 900]], '#28405a', '#0e1420', 8); for (let i = 0; i < 34; i++) { const on = (Math.floor(t * 4) + i * 5) % 7 > 2; x.fillStyle = on ? ['#ff5a3a', '#ffd23a', '#5af0c0', '#7fb8ff'][i % 4] : '#1a2838'; x.beginPath(); x.arc(50 + (i % 17) * 94, 690 + Math.floor(i / 17) * 70, 15, 0, 7); x.fill(); x.lineWidth = 4; x.strokeStyle = '#0e1420'; x.stroke(); } if (red !== false) { const a = .5 + .5 * Math.sin(t * 7); x.fillStyle = `rgba(230,30,20,${a * .32})`; x.fillRect(0, 0, 1600, 900); }
}
