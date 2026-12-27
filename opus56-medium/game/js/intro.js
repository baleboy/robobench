import { THREE, V3, clamp, lerp, ease, GU, rnd } from './engine.js';
import { G, wait, tween, until, every, I, A, sfx, music, say, UI, Cam, Cel, Hud, big, para, FONT, talkShot } from './core.js';
import { stage, F, logo, speed, unspeed, controlBg, rays } from './show.js';
import { POSES } from './vyber.js'; import { GPOSES } from './gorgadon.js';
import { drawFace } from './faces.js';

export async function title() {
  stage('city', 'sunset'); const v = G.vy; v.root.visible = true; v.root.position.set(0, 0, 0); v.root.rotation.y = .35; v.set(POSES.stand); v.idle = 1; v.eyeGlow(.9); G.eng.fx.fade = 1; UI.bars(0); G.city.rubble.visible = false;
  Cam.set([13, 2.2, 25], [2.2, 12.4, 0], 44); const st = every(dt => { const t = G.t * .12; Cam.p.set(5 + Math.sin(t) * 3, 2.4 + Math.sin(t * .7) * .6, 25); Cam.l.set(-8.2, 11.8, 0); });
  Cel.show((x, t) => { logo(x, 500, 270, .58, t - .5); if (t > 2 && Math.floor(t * 1.6) % 3 !== 2) big(x, G.audioReady ? 'PRESS  SPACE' : 'PRESS  SPACE', 500, 700, 64, { font: FONT.en, fill: '#fff6dc', sp: 8 }); if (t > 2) big(x, '第5話  「燃えろ！鋼鉄の流星」', 500, 520, 44, { skew: 0, fill: '#ffe9a0', o1: .24 }); }, 12);
  F.to(0, .8); await wait(.6); await until(() => I.hit.ok); if (A.c.state !== 'running') A.c.resume(); sfx('slam'); sfx('eyes'); G.fx.flare(v.eyes[0].getWorldPosition(V3()), 6, 0xfff0a0, .5); G.fx.flare(v.eyes[1].getWorldPosition(V3()), 6, 0xfff0a0, .5); await wait(.5); await F.to(1, .5); st(); Cel.hide(); v.idle = 0; G.city.rubble.visible = true;
}
export async function attack() {
  G.cine = true; UI.bars(1); stage('city', 'city'); G.city.reset(); G.city.rubble.visible = false; G.city.front.visible = true; const g = G.go; UI.help('<span>Hold</span><kbd>TAB</kbd><span>to fast-forward scenes</span>'); setTimeout(() => UI.help(''), 4000);
  // 1. a peaceful afternoon … then a foot
  F.to(0, .5); g.root.position.set(5, 0, -46); g.root.rotation.y = 0; g.set(GPOSES.stand); const p1 = Cam.shot({ p: [[-30, 9, 34], [-24, 9, 34]], l: [[10, 12, -60], [12, 11.4, -60]], f: [38, 38], e: ease.lin }, 2.4); await wait(1.0); music('menace', { fade: .1 }); for (let i = 0; i < 2; i++) { sfx('step', { vol: .9 + i * .4 }); Cam.shake(.35 + i * .25, .4); G.fx.dust(V3(5, 0, -46), 6, 2); await wait(.65); } 
  g.root.visible = true; g.root.position.set(4, 0, -15); g.set(GPOSES.walkA); G.city.crumble(1, G.fx, true); const wk = (d, n = 1) => (async () => { for (let i = 0; i < n; i++) { g.to(i % 2 ? GPOSES.walkA : GPOSES.walkB, .5); await wait(.55); sfx('step'); Cam.shake(.5, .4); const s = i % 2 ? 1 : -1; G.fx.dust(g.root.localToWorld(V3(s * 2, 0, 3)), 8, 2.4); await wait(.12); } })();
  // foot slams into frame
  G.city.front.visible = false;
  Cam.set([-2.5, 1.0, 1.5], [3, 2.6, -14], 46); wk(0, 2); const z0 = tween(1.3, k => g.root.position.z = lerp(-15, -10, k), ease.lin); await wait(.45); G.city.crumble(3, G.fx); await z0;
  // 2. low angle roar
  g.root.position.set(4, 0, -10); g.root.rotation.y = -.25; g.set(GPOSES.stand); g.to(GPOSES.roar, .35, ease.out3); sfx('roar'); G.city.crumble(0, G.fx); g.eyeGlow(1.2); G.fx.flare(g.eye.getWorldPosition(V3()), 9, 0xff4a3a, .7, { follow: g.eye }); const s2 = Cam.shot({ p: [[-9, 1.6, 18], [-7, 1.2, 13]], l: [[3, 12, -10], [3.5, 14, -10]], f: [50, 46] }, 2.1); Cam.shake(.25, 1.4); await s2;
  // 3. the Baron
  speed(2, [0x14081e, 0x5a1a5a, 0xd04a3a], { spd: 1.4 }); g.root.visible = false; F.flash(.2, 0xff4040); talkShot('zargoth', null, { yaw: -.22, brow: 1, s: 1.75, zoom: .05, fn: t => ({ s: 1.7 + t * .06, look: [-.3, .1] }) }); await say('in1'); await wait(.15); Cel.hide(); unspeed(); g.root.visible = true;
  // 4. belly cannon sweeps the city
  g.root.position.set(-26, 0, -4); g.root.rotation.y = Math.PI / 2; g.set(GPOSES.stand); g.to(GPOSES.maw, .4, ease.back); Cam.shot({ p: [[-2, 5, 26], [6, 5.5, 25]], l: [[-10, 9.5, -8], [2, 8, -14]], f: [48, 46] }, 2.8); sfx('charge', { vol: .7, rate: 1.7 }); g.mawCore.visible = true; g.mawCore.material.uniforms.uK.value = 2; const fl = G.fx.flare(g.mawPos.getWorldPosition(V3()), 8, 0xff7a3a, .8, { hold: 1 }); await wait(.75); const b = G.fx.beam(0xff5a2a, 1.5); sfx('beam', { vol: 1 }); sfx('nova', { vol: .7 }); Cam.shake(.3, 1.6); let hit = 0; const T = [[-9, 5, -17, 0], [6, 6, -19, 1], [26, 5, -18, 2], [40, 5, -30, -1]];
  await tween(1.5, (k, r) => { const q = r * 3, i = Math.min(2, Math.floor(q)), a = T[i], c = T[i + 1], f = q - i; const to = V3(lerp(a[0], c[0], f), lerp(a[1], c[1], f), lerp(a[2], c[2], f)); b.set(g.mawPos.getWorldPosition(V3()), to, Math.min(1, (1 - r) * 6)); if (q >= hit && hit < 4) { G.fx.explode(V3(T[hit][0], 6, T[hit][2] + 3), 4.5); sfx('boom', { rate: 1 - hit * .08 }); Cam.shake(.8, .4); if (T[hit][3] >= 0) G.city.crumble(T[hit][3], G.fx); hit++; } }, ease.lin); b.kill(); G.fx.explode(V3(36, 8, -28), 7); sfx('bigboom'); g.mawCore.visible = false; F.flash(.2, 0xffd0a0); await wait(.65);
  // 5. episode title over a pastel still
  music(null, { fade: .3 }); stage('city', 'attack'); g.root.visible = true; g.root.position.set(6, 0, -8); g.root.rotation.y = -.55; g.set(GPOSES.scytheUp); g.idle = 0; g.eyeGlow(1.5); Cam.set([-7, 2.2, 22], [-2.4, 11.6, -4], 48); for (let i = 0; i < 4; i++) G.fx.smoke(V3(-20 + i * 14, 1, -14), 5, 4, { life: 9 }); await wait(.35); G.eng.fx.harm = 1; F.flash(.3); music('title', { loop: false, fade: .1 }); G.speed = 1; Cam.shot({ p: [[-7, 2.2, 22], [-6.2, 2.1, 20.5]], l: [[-2.4, 11.6, -4], [-2.4, 12, -4]], f: [48, 46], e: ease.lin }, 6.4);
  Cel.show((x, t) => { const a = clamp((t - .5) / .5), b2 = clamp((t - 1.1) / .3); x.globalAlpha = a; big(x, '第５話', 330, 190, 74, { font: FONT.mi, skew: 0, fill: '#fff6dc', o1: .16 }); x.globalAlpha = 1; const put = (s, X, Y, sz, d) => [...s].forEach((c, i) => { const k = clamp((t - d - i * .06) / .14); if (k <= 0) return; x.save(); x.globalAlpha = k; big(x, c, X, Y + i * sz * 1.02, sz * lerp(1.8, 1, ease.out(k)), { font: FONT.mi, skew: 0, fill: ['#fff29a', '#ffc21a', '#f0701a'], smooth: 1, o1: .16, c1: '#5a0a10', c2: null }); x.restore(); }); const top = 280; big(x, '燃えろ！', 330 + (1 - b2) * -500, 330, 138, { font: FONT.mi, skew: 0, fill: ['#fff29a', '#ffb01a', '#f0501a'], smooth: 1, o1: .15, c1: '#4a0810' }); const b3 = clamp((t - 1.5) / .3); big(x, '鋼鉄の流星', 470 + (1 - b3) * -900, 500, 158, { font: FONT.mi, skew: 0, fill: ['#fff29a', '#ffb01a', '#f0501a'], smooth: 1, o1: .15, c1: '#4a0810' }); x.globalAlpha = clamp((t - 2.2) / .4); big(x, 'EPISODE 5 — BURN! METEOR OF STEEL', 470, 640, 46, { font: FONT.en, skew: 0, fill: '#fff6dc', o1: .2, sp: 3 }); }, 12);
  await wait(1.0); await say('title', { sub: false }); await wait(2.0); await F.to(1, .3); Cel.hide(); G.eng.fx.harm = 0; g.idle = 1; g.root.visible = false;
}
export async function briefing() {
  G.cine = true; UI.bars(1); stage('none', 'day'); music('launch', { fade: .2 }); const al = sfx('alarm', { vol: .6 }); F.to(0, .15);
  talkShot('misaki', (x, t) => controlBg(x, t), { yaw: .3, brow: -.4, wide: .4, dx: 60, s: 1.8 }); await say('in2', { trim: .4 });
  sfx('slam', { vol: .5 }); talkShot('kuze', (x, t) => { x.save(); x.translate(1600, 0); x.scale(-1, 1); controlBg(x, t); x.restore(); }, { yaw: -.28, brow: .75, dx: -40, s: 1.8 }); await say('in3', { trim: .3 });
  speed(0, [0x1a3aa0, 0x4aa8f0, 0xf4fbff]); F.flash(.15); talkShot('ryo', null, { yaw: .3, brow: 1, s: 1.9, zoom: .16, smile: 1, wind: 1.2, fire: 1 }); await say('in4', { trim: .3 }); Cel.hide(); unspeed();
}
