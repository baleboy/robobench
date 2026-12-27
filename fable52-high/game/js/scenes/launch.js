// The launch sequence: title → episode card → alert → chute dive → ignition → sky dash → docking.
import * as THREE from 'three';
import { game } from '../stage.js';
import { ui } from '../ui.js';
import { audio, sfx, music } from '../audio.js';
import { FX, addMat, SMOKE_W, DUST, FIRE } from '../fx.js';
import { makeVyber, makeJet, VP } from '../models/vyber.js';
import { makePilot, PP } from '../models/pilot.js';
import { makeGargola, GP } from '../models/gargola.js';
import { makeLabWorld, makeSeaWorld, SILO, wms } from '../world.js';
import { MatSet, G } from '../materials.js';
import { mesh, group, box, cyl, cone, torus, sphere, mergeGeometries, setLayer, mirrorPose } from '../build.js';
import { input, wait, tween, par, E, clamp, lerp, rand, randS, TAU, mulberry } from '../core.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const fxl = (o) => setLayer(o, 1);

// shared run state: SYNC RATE earned during the launch becomes starting Spirit in battle
export const run = { sync: 0 };
function addSync(v) { run.sync = clamp(run.sync + v, 0, 100); ui.sync(run.sync); }
const KEYS = { lr: '<span class="key">←</span><span class="key">→</span>', all: '<span class="key">←</span><span class="key">↑</span><span class="key">↓</span><span class="key">→</span>', sp: '<span class="key">SPACE</span>' };

// ------------------------------------------------------------------ title
export function* title() {
  const { scene, cam, backdrop, film } = game;
  game.clearScene(); ui.clear(); sfx.stopAllLoops();
  film.uFade.value = 1; film.uBars.value = 0; film.uWhite.value = 0;
  run.sync = 0;
  if (!audio.ready) {
    const gate = ui.el('gate', `<div class="ch">CH<b>5</b></div><div class="t">PRESS ${KEYS.sp} TO TUNE IN</div>
      <div class="h"><span class="key">←</span><span class="key">↑</span><span class="key">↓</span><span class="key">→</span> / WASD &nbsp;MOVE · SELECT &nbsp;&nbsp;&nbsp; ${KEYS.sp} / ENTER &nbsp;CONFIRM · ACTION</div>`);
    yield;
    while (!input.pressed.ok && !input.anyPressed) yield;
    ui.kill(gate);
    audio.init();
    sfx.play('confirm');
    yield* wait(0.35);
  }
  music.play('hero', { restart: true });
  backdrop.setSky('day'); backdrop.mode('sky');
  const V = makeVyber(); scene.add(V.root); V.rig.set(VP.hero);
  const jet = makeJet(); jet.fold(1); jet.setFlame(0); V.dock.add(jet); jet.position.set(0, 0, -0.4);
  V.root.rotation.y = -0.38;
  cam.set([-9, 1.5, 30], [0, 3, 0], 52, -7);
  game.run(game.fade(0, 0.9));
  yield* cam.move(2.3, { pos: [-15, 2.5, 39], look: [0.5, 11.5, 0] }, E.inOut3);
  let t = 0; cam.follow = (dt) => { t += dt; cam.pos.x = -15 + Math.sin(t * 0.35) * 1.6; cam.pos.y = 2.5 + Math.sin(t * 0.22) * 0.5; };
  sfx.play('banner'); game.run(game.whiteFlash(0.5, 0.7));
  const el = ui.el('titlescr', `<div class="logo"><div class="jp">鋼鉄勇者ヴァイバー5</div><div><span class="main">VYBER</span><span class="five">5</span></div></div>
    <div class="press">PRESS ${KEYS.sp}</div><div class="credit">EPISODE 7 · PLAYABLE SECTION &nbsp;—&nbsp; LAUNCH SEQUENCE TO ROBOT DUEL</div>`);
  yield* wait(0.5);
  while (!input.pressed.ok) yield;
  sfx.play('confirmBig');
  game.run(game.whiteFlash(0.5, 1));
  yield* game.fade(1, 0.6);
  ui.kill(el); cam.follow = null;
}

export function* episodeCard() {
  const { backdrop, scene, cam } = game;
  game.clearScene(); ui.clear();
  // the monster of the week looms in silhouette
  backdrop.setSky('dusk'); backdrop.mode('sky');
  const En = makeGargola(); scene.add(En.root); En.rig.set(GP.roar);
  En.ms.uSilCol.value.set(0x120a26); En.ms.uSil.value = 1;
  En.root.rotation.y = 0.45;
  const eye = En.eye.getWorldPosition(new THREE.Vector3());
  const glow = fxl(mesh(sphere(1.1, 12, 8), addMat(0xff3020, 2.2))); glow.position.copy(eye).add(V3(0.4, 0, 0.9)); scene.add(glow);
  const glow2 = fxl(mesh(sphere(2.6, 12, 8), addMat(0xff2010, 0.5))); glow2.position.copy(glow.position); scene.add(glow2);
  cam.set([-16, 2, 44], [2, 19, 0], 50, 5);
  game.run(cam.move(4, { pos: [-13, 2.5, 40] }, E.out));
  music.duck(0.25, 1.4); sfx.play('evilSting');
  const c = ui.el('epcard', `<div class="no">第7話</div><div class="jt">宇宙獣ガルゴラ<br>襲来!</div><div class="en">EPISODE 7 &nbsp;“THE STAR-BEAST STRIKES!”</div>`);
  yield* game.fade(0, 0.4);
  let t = 0;
  while (t < 3.0) { t += yield; if (t > 0.5 && input.pressed.ok) break; }
  yield* game.fade(1, 0.4);
  ui.kill(c);
}

// ------------------------------------------------------------------ alert
export function* alertScene() {
  const { scene, cam, backdrop, film } = game;
  game.clearScene(); ui.clear();
  const world = makeLabWorld(); scene.add(world);
  backdrop.setSky('day'); backdrop.mode('sky');
  cam.set([-300, 30, 400], [10, 112, 0], 40);
  game.run(game.fade(0, 0.8));
  const loc = ui.el('loc', `<div class="j">コスモ科学研究所</div><div class="e">COSMO SCIENCE INSTITUTE</div>`);
  yield* cam.move(3.4, { pos: [-262, 36, 368] }, E.out);
  ui.kill(loc);
  // --- alarm! three crash-zooms onto the control tower
  music.play('alert');
  const al = ui.el('alert', `<div class="tape a"></div><div class="tape b"></div><div class="w">WARNING</div><div class="wj">緊急警報</div>`);
  const red = new THREE.Color(0xff9a9a), white = new THREE.Color(0xffffff);
  let at = 0; const pulse = (dt) => { at += dt; G.uTint.value.copy(white).lerp(red, Math.floor(at * 4) % 2 ? 0.75 : 0); };
  game.updaters.add(pulse);
  const tl = [58, 150, -30];
  for (const [d, f] of [[330, 40], [210, 34], [120, 28]]) {
    cam.set([tl[0] - d * 0.5, tl[1] - d * 0.22, tl[2] + d], tl, f, -5);
    sfx.play('alarm'); game.run(game.impact([1, 0], 0.04));
    yield* cam.move(0.55, { pos: [tl[0] - d * 0.46, tl[1] - d * 0.2, tl[2] + d * 0.9] }, E.out);
  }
  yield* wait(0.5);
  ui.kill(al); game.updaters.delete(pulse); G.uTint.value.copy(white);
  cam.set([-120, 84, 250], [20, 108, 0], 38);
  game.run(cam.move(9, { pos: [-90, 88, 215] }, E.lin));
  yield* ui.say('prof', 'Ken! A Star-Beast has landed in the city! General Zarkon has made his move!', { expr: { brows: 'angry' } });
  yield* ui.say('ken', 'Zarkon...! Not while I\'m here. Professor — I\'m launching Vyber 5!', { expr: { brows: 'angry', helmet: false } });
  // --- Ken sprints down the corridor and dives into the chute hatch
  game.clearScene();
  backdrop.mode('flat', { a: 0x0c1030 });
  G.uHaze.value.set(0x1c2858); G.uHazeK.value = 0.016;
  const cms = new MatSet();
  const cor = group(); scene.add(cor);
  const HZ = 25;
  cor.add(mesh(box(7, 4.6, 44), wms.paint(0x7388bc, { back: true, noise: 0.5, noiseAmt: 0.25, soft: 0.3, shade: 0x3c4a86 }), [0, 2.3, HZ - 22]));
  const ribM = cms.cel(0x93a0cc, { shade: 0x4c5690 }), yel = cms.cel(0xf2c21e, { shade: 0xb9781a }), lit = cms.cel(0xfffbe0, { unlit: true, noHaze: true }), dk = cms.cel(0x1c1a2a);
  for (let i = 0; i < 8; i++) {
    const z = -12 + i * 5;
    for (const sx of [1, -1]) { cor.add(mesh(box(0.4, 4.6, 0.6), ribM, [sx * 3.3, 2.3, z])); cor.add(mesh(box(0.08, 0.45, 3.2), lit, [sx * 3.45, 3.3, z + 2.5])); cor.add(mesh(box(0.1, 0.9, 5), dk, [sx * 3.46, 0.45, z + 2.5])); }
    cor.add(mesh(box(7, 0.35, 0.6), ribM, [0, 4.42, z]));
  }
  cor.add(mesh(box(1.6, 0.03, 44), cms.cel(0x5a6aa0, { shade: 0x3a467e }), [0, 0.02, HZ - 22]));
  for (let i = 0; i < 6; i++) cor.add(mesh(box(1.6, 0.04, 0.5), yel, [0, 0.03, HZ - 2.5 - i * 1.1]));
  const hatch = group([0, 1.75, HZ - 0.3]); cor.add(hatch);
  hatch.add(mesh(new THREE.CircleGeometry(1.5, 28), cms.cel(0x04050a, { unlit: true, noHaze: true }), null, [0, 180, 0]));
  hatch.add(mesh(torus(1.62, 0.26, 28, 6), yel)); hatch.add(mesh(torus(2.05, 0.14, 28, 6), dk));
  for (const a of [45, 135, 225, 315]) hatch.add(mesh(box(0.5, 0.5, 0.3), ribM, [Math.cos((a * Math.PI) / 180) * 2.05, Math.sin((a * Math.PI) / 180) * 2.05, 0], [0, 0, a]));
  hatch.add(mesh(box(1.5, 0.5, 0.2), cms.cel(0xdc2b1c), [0, 2.35, 0]));
  const P = makePilot(); P.setSuit(0); scene.add(P.root);
  music.play('launch');
  sfx.play('whoosh');
  const cyc = [PP.run, mirrorPose(PP.run)];
  let rt = 0, pz = -9;
  const shout = [{ brows: 'angry', eyes: 'wide', mouth: 'shoutA', helmet: false }, { brows: 'angry', eyes: 'wide', mouth: 'shoutB', helmet: false }];
  game.run(ui.cutin(['SCRAMBLE!!'], 'スクランブル発進!', { side: 'l', dur: 1.75, expr: shout }));
  cam.cut(); cam.fov = 58; cam.roll = -5;
  const RUN = 1.95;
  while (rt < RUN) {
    const i = Math.floor(rt / 0.14);
    pz = -9 + (rt / RUN) * 29.5;
    P.rig.set(cyc[i % 2]); P.root.position.set(0, 0.9 + Math.abs(Math.sin((rt / 0.14) * Math.PI)) * 0.1, pz);
    cam.pos.set(-1.9, 1.0, pz - 3.6 + rt * 0.5); cam.look.set(0.5, 2.5, pz + 2.5);
    P.scarf.rotation.set(0.25 + Math.sin(rt * 30) * 0.2, Math.sin(rt * 23) * 0.3, 0);
    if (Math.floor((rt + 0.016) / 0.14) !== i) sfx.play('step');
    rt += yield;
  }
  // feet-first into the hatch
  P.rig.set(PP.jump); sfx.play('kiai');
  game.run(game.impact([1, 0], 0.04));
  const z0 = pz;
  yield* tween(0.42, (k) => { P.root.position.set(0, 0.9 + Math.sin(k * Math.PI) * 0.7 + k * 0.85, lerp(z0, HZ + 0.6, k)); P.root.rotation.x = -k * 1.25; P.root.scale.setScalar(1 - k * 0.25); cam.look.z = lerp(z0 + 2.5, HZ, k); cam.look.y = lerp(2.5, 1.9, k); }, E.lin);
  game.run(game.whiteFlash(0.35, 0.9));
}

// ------------------------------------------------------------------ tube builder (chute + catapult tunnel)
function makePath(fn) {
  const frame = (s) => {
    const p = fn(s), f = fn(s + 0.6).sub(p).normalize();
    const r = new THREE.Vector3().crossVectors(f, UP).normalize(), u = new THREE.Vector3().crossVectors(r, f);
    return { p, f, r, u };
  };
  return { P: fn, frame };
}
function buildTube(path, s0, s1, step, R, o = {}) {
  const seg = o.seg ?? 24, lightJ = o.lightJ ?? [5, 6, 17, 18], ribEvery = o.ribEvery ?? 5;
  const st = []; for (let s = s0; s <= s1 + 1e-6; s += step) st.push(path.frame(s));
  const mk = () => ({ pos: [], nor: [] });
  const T = [[mk(), mk()], [mk(), mk()], [mk(), mk()]], L = mk(), M = mk();
  const rng = mulberry(o.seed ?? 3);
  const vert = (fr, t, rad, out) => { const c = Math.cos(t), s = Math.sin(t); out.pos.push(fr.p.x + (fr.r.x * c + fr.u.x * s) * rad, fr.p.y + (fr.r.y * c + fr.u.y * s) * rad, fr.p.z + (fr.r.z * c + fr.u.z * s) * rad); out.nor.push(-(fr.r.x * c + fr.u.x * s), -(fr.r.y * c + fr.u.y * s), -(fr.r.z * c + fr.u.z * s)); };
  const quad = (a, b, t0, t1, rad, out) => { vert(a, t0, rad, out); vert(a, t1, rad, out); vert(b, t1, rad, out); vert(a, t0, rad, out); vert(b, t1, rad, out); vert(b, t0, rad, out); };
  const ribs = [];
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i], b = st[i + 1];
    const mj = rng() < 0.6 ? Math.floor(rng() * seg) : -1;
    for (let j = 0; j < seg; j++) {
      const t0 = (j / seg) * TAU, t1 = ((j + 1) / seg) * TAU;
      const sn = Math.sin((t0 + t1) / 2);
      quad(a, b, t0, t1, R, T[sn < -0.35 ? 0 : sn < 0.55 ? 1 : 2][i % 2]);
      if (lightJ.includes(j) && i % 2 === 0) quad(a, b, t0 + 0.03, t1 - 0.03, R * 0.985, L);
      else if (j === mj) quad(a, b, t0 + 0.02, t1 - 0.02, R * 0.99, M);
    }
    if (i % ribEvery === 0) {
      const g = torus(R * 0.985, R * 0.035, 28, 5);
      g.applyMatrix4(new THREE.Matrix4().makeBasis(a.r, a.u, new THREE.Vector3().crossVectors(a.r, a.u)).setPosition(a.p));
      ribs.push(g);
    }
  }
  const geo = (d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.nor, 3)); return g; };
  const ms = o.ms, C = o.colors ?? [[0x6d74b4, 0x5d63a2], [0x50558e, 0x45497e], [0x393c6c, 0x31345e], 0x8088c4, 0xf2c21e];
  const g = group();
  T.forEach((tt, i) => tt.forEach((d, j) => { if (d.pos.length) g.add(new THREE.Mesh(geo(d), ms.cel(C[i][j], { unlit: true }))); }));
  g.add(new THREE.Mesh(geo(M), ms.cel(C[3], { unlit: true })));
  g.add(new THREE.Mesh(geo(L), ms.cel(0xfffbe0, { unlit: true, noHaze: true, ink: 0 })));
  if (ribs.length) g.add(new THREE.Mesh(mergeGeometries(ribs.map((x) => { x.deleteAttribute('uv'); return x; })), ms.cel(C[4], { shade: 0xb9781a })));
  for (const c of g.children) c.frustumCulled = false;
  return g;
}
// place obj at path station s, tube angle theta (0 = floor, + = right wall), radius rad from the axis
function placeOnTube(obj, path, s, theta, rad) {
  const fr = path.frame(s);
  const out = fr.r.clone().multiplyScalar(Math.sin(theta)).addScaledVector(fr.u, -Math.cos(theta));
  obj.position.copy(fr.p).addScaledVector(out, rad);
  const y = out.clone().negate(), x = new THREE.Vector3().crossVectors(y, fr.f).normalize();
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, fr.f));
  return fr;
}

// ------------------------------------------------------------------ PHASE 1: chute dive (playable)
export function* chute() {
  const { scene, cam, backdrop, film } = game;
  game.clearScene(); ui.clear();
  backdrop.mode('flat', { a: 0x0a0f2c });
  G.uTint.value.set(0xffffff); G.uShadeTint.value.set(0xffffff); G.uHaze.value.set(0x0c1238); G.uHazeK.value = 0.011;
  const R = 2.5, LEN = 640;
  const path = makePath((s) => V3(30 * Math.sin(s / 72) + 12 * Math.sin(s / 29 + 1), -0.4 * s + 7 * Math.sin(s / 47), -s));
  const ms = new MatSet();
  scene.add(buildTube(path, -30, LEN + 60, 4, R, { ms }));
  // the light at the end
  const endFr = path.frame(LEN + 58);
  const endDisc = fxl(mesh(new THREE.CircleGeometry(R, 24), addMat(0xffffff, 2.4))); endDisc.position.copy(endFr.p); endDisc.lookAt(path.P(LEN)); scene.add(endDisc);
  const P = makePilot(); P.setSuit(0); P.rig.set(PP.slide); scene.add(P.root);

  // --- course
  const items = [];
  const chipGeo = new THREE.OctahedronGeometry(0.34), chipMat = ms.cel(0xffd92e, { shade: 0xff8a1e, emissive: 0x3a2800, noHaze: true });
  const chip = (s, th) => {
    const g = group(); const m = mesh(chipGeo, chipMat, null, null, [0.8, 1.25, 0.8]); g.add(m);
    g.add(fxl(mesh(sphere(0.5, 8, 6), addMat(0xffc840, 0.5))));
    placeOnTube(g, path, s, th, R - 0.7); scene.add(g); items.push({ s, th, type: 'chip', g, m });
  };
  const hazMat = ms.cel(0xff3a2a, { unlit: true, emissive: 0x501008, noHaze: true }), hazMat2 = ms.cel(0x1c1a2a, { noHaze: true });
  const hazard = (s, th, w) => {
    const fr = path.frame(s);
    const g = group();
    const arc = new THREE.TorusGeometry(R - 0.42, 0.3, 6, 18, w * 2); arc.rotateZ(-Math.PI / 2 + th - w);
    g.add(new THREE.Mesh(arc, hazMat));
    const glow = new THREE.TorusGeometry(R - 0.42, 0.55, 6, 18, w * 2); glow.rotateZ(-Math.PI / 2 + th - w);
    g.add(fxl(new THREE.Mesh(glow, addMat(0xff3020, 0.55))));
    for (const e of [-w, w]) { const a = -Math.PI / 2 + th + e; g.add(mesh(box(0.7, 0.7, 0.7), hazMat2, [Math.cos(a) * (R - 0.4), Math.sin(a) * (R - 0.4), 0], [0, 0, (a * 180) / Math.PI])); }
    g.applyMatrix4(new THREE.Matrix4().makeBasis(fr.r, fr.u, new THREE.Vector3().crossVectors(fr.r, fr.u)).setPosition(fr.p));
    scene.add(g); items.push({ s, th, w, type: 'haz', g });
  };
  const GATES = [['BOOTS ON!', 'ブーツ装着'], ['PILOT SUIT ON!', 'スーツ装着'], ['HELMET ON!', 'ヘルメット装着']];
  const gate = (s, n) => {
    const fr = path.frame(s);
    const g = group();
    g.add(new THREE.Mesh(torus(R - 0.2, 0.2, 32, 6), ms.cel(0xe8ffff, { unlit: true, noHaze: true })));
    g.add(fxl(new THREE.Mesh(torus(R - 0.2, 0.5, 32, 6), addMat(0x40e0ff, 0.9))));
    g.add(fxl(new THREE.Mesh(new THREE.CircleGeometry(R - 0.2, 28), addMat(0x40c8ff, 0.22))));
    g.applyMatrix4(new THREE.Matrix4().makeBasis(fr.r, fr.u, new THREE.Vector3().crossVectors(fr.r, fr.u)).setPosition(fr.p));
    scene.add(g); items.push({ s, type: 'gate', g, n });
  };
  const line = (s0, ths, gap = 12) => ths.forEach((th, i) => chip(s0 + i * gap, th));
  line(56, [0, 0, 0.35, 0.7, 1.0]);
  hazard(126, -0.75, 0.85);
  gate(168, 0);
  line(192, [0.5, 0.1, -0.3, -0.7, -1.05]);
  hazard(262, 0.7, 0.9);
  line(284, [-0.5, 0, 0]);
  gate(328, 1);
  line(346, [0.6, 1.15]); hazard(378, 0, 0.72); chip(378, 1.3); chip(378, -1.3);
  line(398, [0.9, 0.4, -0.1, -0.5]);
  hazard(452, 1.0, 0.8); hazard(476, -1.0, 0.8); chip(464, 0);
  gate(500, 2);
  line(520, [0, -0.5, -0.95, -0.5, 0, 0.5, 0.95], 11);
  hazard(606, -0.2, 0.7); chip(606, 1.2);
  const chipTotal = items.filter((i) => i.type === 'chip').length;

  // --- run
  ui.phase('PHASE 1', 'CHUTE DIVE', 'シュート・ダイブ'); ui.sync(run.sync);
  ui.hint(`${KEYS.lr} STEER &nbsp;·&nbsp; GRAB THE SYNC CHIPS, DODGE THE RED BARRIERS`);
  const slide = sfx.loop('slide', { freq: 900, q: 0.6, vol: 0.12, tone: 55, toneVol: 0.05 });
  let s = -10, v = 21, th = 0, om = 0, suit = 0, stun = 0, t = 0, got = 0;
  const camUp = V3(0, 1, 0); let camTh = 0;
  const place = () => {
    const fr = placeOnTube(P.root, path, s, th, R - 0.3);
    P.root.rotateZ(-om * 0.12);
    camTh = lerp(camTh, th, 0.12);
    const out = (f) => f.r.clone().multiplyScalar(Math.sin(camTh)).addScaledVector(f.u, -Math.cos(camTh));
    const outA = (f, a) => f.r.clone().multiplyScalar(Math.sin(a)).addScaledVector(f.u, -Math.cos(a));
    const cf = path.frame(s - 3.3), o1 = out(cf);
    cam.pos.copy(cf.p).addScaledVector(outA(cf, camTh + 0.7), 0.85);
    const ahead = path.frame(s + 5.5);
    cam.look.copy(ahead.p).addScaledVector(out(ahead), R - 0.3 - 0.95);
    camUp.copy(cf.u).multiplyScalar(0.45).addScaledVector(o1, -0.55).normalize(); cam.up.copy(camUp);
    return fr;
  };
  cam.cut(); cam.fov = 66; cam.roll = 0;
  place();
  window.__chute = { items, st: () => ({ s, th, v }) };
  game.run(game.fade(0, 0.3));
  while (s < LEN) {
    const dt = yield;
    t += dt;
    v = Math.min(31, v + 2.2 * dt) * (stun > 0 ? 0.985 : 1);
    const s1 = s + v * dt;
    // steering: the floor pulls you back, bends fling you outward
    const k2 = (path.P(s + 3).x - 2 * path.P(s).x + path.P(s - 3).x) / 9;
    stun -= dt;
    const ax = stun > 0.25 ? 0 : input.axisX();
    om += (ax * 8.2 - Math.sin(th) * 3.4 - om * 2.7 - k2 * v * v * 0.3) * dt;
    th += om * dt;
    if (Math.abs(th) > 1.9) { th = Math.sign(th) * 1.9; om = 0; }
    for (const it of items) {
      if (it.type === 'chip' && !it.done) it.m.rotation.y = t * 5;
      if (it.done || it.s < s || it.s > s1) continue;
      it.done = true;
      if (it.type === 'chip') {
        if (Math.abs(th - it.th) < 0.36) { scene.remove(it.g); addSync(1.5); got++; sfx.play('ring'); FX.star(it.g.position.clone(), 0.9, 0.12, 0xfff0a0, 2); ui.pop('+SYNC', 50 + (it.th - th) * 30, 62); }
      } else if (it.type === 'haz') {
        if (Math.abs(th - it.th) < it.w + 0.14) {
          stun = 0.55; addSync(-5); sfx.play('hurt'); sfx.play('zap'); cam.shake(0.5, 0.4); game.run(game.impact([2, 0], 0.05));
          ui.result('OUCH!', true); FX.sparks(P.root.position.clone(), 12, 9, 0.05, 0xff8060);
          om += (th >= it.th ? 1 : -1) * 3; v *= 0.8;
          game.run((function* () { P.ms.uFlashCol.value.set(0xff6050); yield* tween(0.4, (k) => { P.ms.uFlash.value = 1 - k; }); P.ms.uFlash.value = 0; })());
        }
      } else if (it.type === 'gate') {
        suit = it.n + 1; P.setSuit(suit);
        sfx.play('powerUp'); game.run(game.whiteFlash(0.3, 0.75));
        ui.result(GATES[it.n][0]);
        game.run((function* () { P.ms.uFlashCol.value.set(0xffffff); yield* P.rig.to(PP.slideArms, 0.12, E.out); yield* tween(0.45, (k) => { P.ms.uFlash.value = 1 - k; }); P.ms.uFlash.value = 0; yield* P.rig.to(PP.slide, 0.25, E.out); })());
        FX.ring(it.g.position.clone(), R * 1.2, 0.35, 0x80f0ff, path.frame(it.s).f);
      }
    }
    s = s1;
    place();
    cam.fov = 66 + (v - 21) * 1.1;
    slide.set(0.1 + (v - 21) * 0.006, 800 + v * 14);
  }
  slide.stop();
  ui.hint(null); ui.phase(null);
  sfx.play('whoosh');
  yield* tween(0.25, (k) => { film.uWhite.value = k; }, E.in);
  cam.up.set(0, 1, 0);
  return { got, chipTotal };
}

// ------------------------------------------------------------------ PHASE 2: into the jet, ignition, catapult
export function* ignition() {
  const { scene, cam, backdrop, film } = game;
  game.clearScene(); ui.clear();
  backdrop.mode('flat', { a: 0x10142c });
  G.uTint.value.set(0xffffff); G.uShadeTint.value.set(0xffffff); G.uHaze.value.set(0x1a2048); G.uHazeK.value = 0.004;
  const ms = new MatSet();
  // --- hangar set
  const set = group(); scene.add(set);
  const wall = wms.paint(0x5a6c9c, { back: true, noise: 0.25, noiseAmt: 0.35, soft: 0.3, shade: 0x38427a });
  set.add(mesh(box(52, 24, 110), wall, [0, 12, 20]));
  set.add(mesh(box(52, 0.2, 110), wms.paint(0x4a5478, { noise: 0.3, noiseAmt: 0.3 }), [0, 0.1, 20]));
  const steel = ms.cel(0x8f9ac0, { shade: 0x4c5690 }), dark = ms.cel(0x2a2e4a), yel = ms.cel(0xf2c21e, { shade: 0xb9781a }), redM = ms.cel(0xdc2b1c);
  set.add(mesh(box(3.2, 0.7, 96), steel, [0, 0.55, 24]));            // catapult rail
  set.add(mesh(box(4.4, 0.25, 96), dark, [0, 0.25, 24]));
  for (let i = 0; i < 14; i++) set.add(mesh(box(10, 0.06, 1.4), yel, [0, 0.24, -14 + i * 6.5], [0, 30, 0]));
  set.add(mesh(box(2.6, 1.1, 5), redM, [0, 1.3, -0.5]));             // cradle
  for (const sx of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      set.add(mesh(box(1.4, 24, 1.4), steel, [sx * 19, 12, -20 + i * 22]));
      set.add(mesh(box(0.5, 3.4, 9), ms.cel(0xfffbe0, { unlit: true, noHaze: true }), [sx * 25.4, 13, -9 + i * 22]));
      set.add(mesh(box(8, 1, 1), steel, [sx * 22, 20, -20 + i * 22]));
    }
    set.add(mesh(box(5, 3, 5), yel, [sx * 12, 1.5, -12])); set.add(mesh(box(4.2, 1.2, 4.2), dark, [sx * 12, 3.6, -12]));
  }
  // tunnel mouth
  const mouth = group([0, 6.2, 74.8]); set.add(mouth);
  mouth.add(mesh(new THREE.CircleGeometry(9.6, 32), ms.cel(0x05060c, { unlit: true, noHaze: true }), null, [0, 180, 0]));
  mouth.add(mesh(torus(9.8, 0.9, 32, 6), yel)); mouth.add(mesh(torus(11.4, 0.5, 32, 6), dark));
  // chute outlet high on the back wall
  const outlet = group([-9, 17, -22]); set.add(outlet);
  outlet.add(mesh(cyl(2.3, 2.3, 9, 16, true), ms.cel(0x5878c4, { double: true, shade: 0x2c3a86 }), [0, 0, 0], [62, 0, -20]));
  outlet.add(mesh(torus(2.4, 0.3, 20, 6), yel, [1.3, -1.9, 3.7], [62 - 90, 0, -20]));
  // --- the VY-Falcon
  const jet = makeJet(); jet.scale.setScalar(2.4); jet.position.set(0, 3.15, 0); jet.setFlame(0); jet.openCanopy(1); scene.add(jet);
  const P = makePilot(); P.setSuit(3); scene.add(P.root); P.rig.set(PP.fall); P.root.scale.setScalar(1.5);
  const seat = V3(0, 3.82, 1.25);
  // A: Ken shoots out of the chute and somersaults into the cockpit
  film.uBars.value = 1;
  cam.set([10.5, 2.4, 13.5], [-1.5, 6.4, -2], 50, -5);
  game.run(game.fade(0, 0.2)); film.uWhite.value = 0;
  game.run(game.whiteFlash(0.4, 1));
  music.play('launch');
  const p0 = V3(-7.6, 15.2, -18.4), pc = V3(-4, 17, -7);
  sfx.play('whoosh'); sfx.play('kiai', 0.1);
  yield* par(
    tween(1.25, (k) => {
      const a = p0.clone().lerp(pc, k), b = pc.clone().lerp(seat, k); P.root.position.copy(a.lerp(b, k));
      P.root.rotation.set(-Math.floor(k * 12) / 12 * TAU * 1.5, 0.3, 0);
    }, E.lin),
    cam.move(1.25, { look: [0, 4.4, 0.5], pos: [9.5, 2.6, 12.5] }, E.inOut),
  );
  P.root.rotation.set(0, 0, 0); P.rig.set(PP.sit); P.root.position.copy(seat);
  sfx.play('dock'); cam.shake(0.3, 0.3); game.run(game.impact([1, 0], 0.04));
  jet.position.y = 3.0; game.run(tween(0.3, (k) => { jet.position.y = lerp(3.0, 3.15, k); }, E.back));
  yield* wait(0.25);
  // B: canopy down
  cam.set([3.6, 5.9, 7.2], [0, 4.7, 1.2], 36, 6);
  yield* cam.move(0.5, { pos: [3.3, 5.7, 6.9] }, E.out);
  sfx.play('hatch');
  yield* par(tween(0.45, (k) => jet.openCanopy(1 - k), E.in), cam.move(0.6, { pos: [3.1, 5.6, 6.7] }, E.out));
  P.root.visible = false;
  sfx.play('eyeOn');
  yield* ui.say('ken', 'VY-Falcon, all systems green! Main engines — ignition!', { expr: { brows: 'angry' }, hold: 0.5 });
  // C: ignition gauge
  ui.phase('PHASE 2', 'IGNITION', 'エンジン点火'); ui.sync(run.sync);
  cam.set([-8.5, 4.6, -15], [0.6, 2.8, 1], 44, -4);
  game.run(cam.move(6, { pos: [-7, 4.2, -14] }, E.lin));
  const eng = sfx.loop('engine', { freq: 300, q: 0.8, vol: 0.1, tone: 48, toneVol: 0.1 });
  const r = yield* ui.power({ label: 'STOP IN THE CENTER!', speed: 1.15, onTick: (x, t) => { const c = 1 - Math.abs(x - 0.5) * 2; jet.setFlame(0.12 + c * 0.5); eng.set(0.08 + c * 0.1, 260 + c * 500, 44 + c * 40); } });
  const gain = Math.round(r * 10);
  addSync(gain);
  ui.result(r >= 1 ? 'PERFECT IGNITION!' : r >= 0.7 ? 'GREAT!' : r >= 0.4 ? 'GOOD' : 'ROUGH START', r < 0.4);
  sfx.play('ignite'); sfx.play(r >= 0.7 ? 'good' : 'confirm');
  eng.set(0.26, 900, 96);
  jet.setFlame(1.7); cam.shake(0.9, 0.9); game.run(game.impact([1, 0], 0.05));
  for (let i = 0; i < 10; i++) FX.puff(V3(randS(1.5), 2.6, -7), rand(1.6, 2.8), rand(0.8, 1.3), SMOKE_W, V3(randS(5), rand(1, 4), -rand(8, 16)), { delay: i * 0.03, drag: 1.4 });
  yield* wait(0.8);
  ui.phase(null);
  // D: GO!
  backdrop.mode('lines', { a: 0x1c2f9c, b: 0x4a7af0, c: 0xbfe0ff, angle: 0.12, speed: 7, density: 10 });
  set.visible = false;
  cam.set([8.5, 2.2, 15], [0, 3.6, 0.5], 44, -6);
  yield* par(ui.cutin(['VY-FALCON', 'GO!!'], 'ヴァイ・ファルコン 発進!', { side: 'l', dur: 1.5 }), cam.move(1.6, { pos: [7.5, 2.6, 14] }, E.out));
  set.visible = true; backdrop.mode('flat', { a: 0x10142c });
  cam.set([-12, 2.0, 30], [0, 3.6, 4], 52, 5);
  sfx.play('jetBy'); cam.shake(0.7, 0.8);
  let pt = 0;
  yield* tween(0.85, (k) => {
    jet.position.z = k * k * 86; cam.look.z = 4 + k * k * 70; cam.look.y = 3.6 + k * 2;
    pt += 1; if (pt % 2 === 0) FX.puff(V3(randS(1), 2.4, jet.position.z - 7), rand(1.5, 2.6), rand(0.5, 0.9), SMOKE_W, V3(randS(3), rand(1, 3), -6), { drag: 1.5 });
  }, E.lin);
  // E: catapult tunnel
  game.clearScene();
  G.uHaze.value.set(0x0c1238); G.uHazeK.value = 0.0032;
  const tpath = makePath((s) => V3(0, 0, -s));
  const tms = new MatSet();
  scene.add(buildTube(tpath, -40, 1500, 18, 11, { ms: tms, seg: 20, lightJ: [2, 7, 12, 17], ribEvery: 2, }));
  const exitDisc = fxl(mesh(new THREE.CircleGeometry(11, 24), addMat(0xffffff, 2.6), [0, 0, -1490])); scene.add(exitDisc);
  scene.add(jet); jet.rotation.y = Math.PI; jet.setFlame(2);
  cam.cut(); cam.fov = 78; cam.roll = 0;
  yield* tween(1.5, (k) => {
    const z = -(40 + k * 1250 + k * k * 150);
    jet.position.set(Math.sin(k * 9) * 0.3, -2.2, z);
    cam.pos.set(Math.sin(k * 5) * 1.2, 1.4 - k * 1.0, z + 17 - k * 4); cam.look.set(0, -2, z - 40);
    cam.fov = 78 + k * 26;
    if (k > 0.82) film.uWhite.value = (k - 0.82) / 0.18;
  }, E.in);
  eng.stop();
  // F: out of the cliff, over the sea
  game.clearScene();
  const world = makeLabWorld(); scene.add(world);
  backdrop.setSky('day'); backdrop.mode('sky');
  jet.scale.setScalar(3); jet.rotation.set(0, 0, 0); jet.setFlame(1.6); scene.add(jet);
  const ex = world.exit;
  cam.set([52, 12, 318], [ex.x, ex.y, ex.z + 30], 44, 5);
  game.run(game.whiteFlash(0.5, 1));
  sfx.play('jetBy'); sfx.play('explode');
  for (let i = 0; i < 14; i++) FX.puff(V3(ex.x + randS(8), ex.y + randS(5), ex.z + 4), rand(7, 12), rand(1.2, 2), SMOKE_W, V3(randS(14), rand(2, 12), rand(20, 60)), { delay: i * 0.03, drag: 1.2 });
  let lt = 0;
  yield* tween(1.9, (k) => {
    const z = ex.z + k * 300, y = ex.y - 6 * Math.sin(k * Math.PI) + k * k * 40, x = ex.x + k * k * 20;
    jet.position.set(x, y, z); jet.rotation.set(-k * k * 0.5, 0.1 * k, -k * 0.9);
    cam.look.set(x, y, z); cam.fov = 44 - k * 8;
    lt++; if (lt % 3 === 0) FX.puff(V3(x, y, z - 12), rand(4, 6.5), rand(0.8, 1.3), SMOKE_W, V3(0, 1, -10), { drag: 1 });
  }, E.lin);
  film.uBars.value = 0;
  return r;
}

// ------------------------------------------------------------------ PHASE 3: sky dash (playable)
function makeScout(ms) {
  const g = group();
  const purple = ms.cel(0x7a3fb8, { spec: 16, shade: 0x45207a }), green = ms.cel(0x8fcc3a, { shade: 0x4c8a2a }), orange = ms.cel(0xf28a1e), dark = ms.cel(0x241a34);
  g.add(mesh(sphere(2.3, 14, 8), purple, [0, 0.5, 0], null, [1, 0.62, 1]));
  const rim = group(); g.add(rim);
  rim.add(mesh(cyl(4.2, 4.6, 0.8, 12), green));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; rim.add(mesh(cone(0.5, 2.2, 5), orange, [Math.cos(a) * 4.9, 0, Math.sin(a) * 4.9], [0, (-a * 180) / Math.PI, -90])); }
  g.add(mesh(cyl(2.6, 1.4, 1.1, 10), dark, [0, -0.9, 0]));
  g.add(mesh(sphere(0.85, 10, 8), ms.cel(0xff3a2a, { unlit: true, emissive: 0x501008 }), [0, 0.45, -2.05]));
  g.add(mesh(sphere(0.35, 8, 6), ms.cel(0xfff2a0, { unlit: true }), [0, 0.45, -2.75]));
  g.rim = rim;
  return g;
}
export function* flight() {
  const { scene, cam, backdrop, film } = game;
  game.clearScene(); ui.clear();
  const LEN = 6500, SPEED = 250;
  const world = makeSeaWorld(LEN); scene.add(world);
  backdrop.setSky('day'); backdrop.mode('sky');
  // whitecaps streak past below
  {
    const rng = mulberry(77), gs = [];
    for (let i = 0; i < 520; i++) { const cx = (rng() - 0.5) * 1100, cz = rng() * (LEN + 1800) - 200; const n = 2 + ((rng() * 3) | 0); for (let k = 0; k < n; k++) { const g = new THREE.CircleGeometry(1, 7); g.rotateX(-Math.PI / 2); g.scale(9 + rng() * 22, 1, 1.6 + rng() * 2.6); g.rotateY((rng() - 0.5) * 0.5); g.translate(cx + (rng() - 0.5) * 40, 0.9, cz + (rng() - 0.5) * 30); gs.push(g); } }
    scene.add(new THREE.Mesh(mergeGeometries(gs), wms.paint(0xcfe8ff, { noiseAmt: 0, soft: 0.5, shade: 0xcfe8ff, hazeMul: 0.9 })));
  }
  const ms = new MatSet();
  const jet = makeJet(); jet.setFlame(1.2); scene.add(jet);
  // --- course
  const rings = [], scouts = [], shots = [], orbs = [];
  const ringGeo = torus(10, 0.9, 36, 6), ringGlow = torus(10, 1.9, 36, 6);
  const ringMat = ms.cel(0xffd92e, { shade: 0xff8a1e, emissive: 0x2a1c00, noHaze: true });
  for (let k = 0; k < 13; k++) {
    const g = group([44 * Math.sin(k * 1.15 + 0.4), 46 + 24 * Math.sin(k * 0.8 + 1), 620 + k * 430]);
    g.add(new THREE.Mesh(ringGeo, ringMat)); g.add(fxl(new THREE.Mesh(ringGlow, addMat(0xffc030, 0.45))));
    scene.add(g); rings.push({ g, z: g.position.z });
  }
  const wave = (z, list) => list.forEach(([x, y, dz], i) => { const g = makeScout(ms); g.position.set(x, y, z + (dz || 0)); g.rotation.y = 0; scene.add(g); scouts.push({ g, z: g.position.z, x0: x, y0: y, ph: i * 2.1, alive: true, fired: false }); });
  wave(1480, [[-30, 40], [10, 62, 60], [42, 36, 130]]);
  wave(2760, [[34, 66], [-6, 44, 70], [-44, 58, 150]]);
  wave(4060, [[-20, 70], [24, 50, 50], [0, 30, 110], [-48, 40, 170]]);
  wave(5300, [[40, 44], [-34, 60, 60], [6, 72, 120], [-10, 34, 190]]);
  const boltGeo = (() => { const g = new THREE.CylinderGeometry(0.22, 0.22, 9, 6); g.rotateX(Math.PI / 2); return g; })();
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.6, 0.7) }), boltGlow = addMat(0xffc840, 0.8);
  const orbGeo = sphere(1.7, 12, 8), orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.5, 1.6) }), orbGlow = addMat(0xc040ff, 0.7);

  yield* game.fade(0, 0.01);
  film.uWhite.value = 0;
  let x = 0, y = 44, vx = 0, vy = 0, z = 0, t = 0, cool = 0, hurt = 0, gotR = 0, kills = 0;
  const place = () => {
    jet.position.set(x, y, z);
    jet.rotation.set(-vy * 0.006, vx * 0.003, -vx * 0.0105 + (hurt > 0 ? Math.sin(t * 40) * 0.25 : 0));
    cam.pos.set(x * 0.9, y * 0.9 + 6.5, z - 19); cam.look.set(x * 0.95, y * 0.94 + 3.5, z + 70);
    world.far.position.z = z + LEN * 0.5;
  };
  cam.cut(); cam.fov = 58; cam.roll = 0; place();
  window.__fly = { rings, scouts, st: () => ({ x, y, z, gotR, kills }) };
  game.run(game.whiteFlash(0.4, 1));
  ui.phase('PHASE 3', 'SKY DASH', 'スカイ・ダッシュ'); ui.sync(run.sync);
  ui.hint(`${KEYS.all} FLY &nbsp;·&nbsp; ${KEYS.sp} FIRE &nbsp;·&nbsp; THREAD THE RINGS, DOWN THE SCOUTS`);
  const eng = sfx.loop('engine', { freq: 700, q: 0.6, vol: 0.13, tone: 92, toneVol: 0.08 });
  let said = 0;
  const radio = (who, text, expr) => game.run((function* () { const a = ui.auto; yield* ui.say(who, text, { hold: 1.1, expr, noSkip: true }); })());
  while (z < LEN) {
    const dt = yield;
    t += dt; z += SPEED * dt; cool -= dt; hurt -= dt;
    if (said === 0 && t > 0.6) { said = 1; radio('prof', 'Enemy scouts dead ahead, Ken! Break through — Vyber 5 is waiting!'); }
    if (said === 1 && z > LEN - 1100) { said = 2; radio('ken', 'I see the institute! Professor, send up Vyber 5!', { brows: 'angry' }); }
    const ax = input.axisX(), ay = input.axisY();
    vx = lerp(vx, -ax * 78, 1 - Math.exp(-dt * 7)); vy = lerp(vy, ay * 62, 1 - Math.exp(-dt * 7));
    x = clamp(x + vx * dt, -66, 66); y = clamp(y + vy * dt, 16, 88);
    if (Math.abs(x) >= 66) vx = 0; if (y <= 16 || y >= 88) vy = 0;
    // fire
    if (input.down.ok && cool <= 0) {
      cool = 0.16; sfx.play('laser');
      // gentle aim assist toward the nearest scout in the cone
      let aim = null, best = 1e9;
      for (const sc of scouts) { if (!sc.alive) continue; const dz = sc.g.position.z - z; if (dz < 30 || dz > 400) continue; const d = Math.hypot(sc.g.position.x - x, sc.g.position.y - y); if (d < 24 + dz * 0.03 && dz < best) { best = dz; aim = sc; } }
      for (const sx of [1, -1]) {
        const b = group(); b.add(new THREE.Mesh(boltGeo, boltMat)); const gl = new THREE.Mesh(boltGeo, boltGlow); gl.scale.set(2.6, 2.6, 1.1); b.add(gl); fxl(b);
        b.position.set(x + sx * 1.6, y - 0.3, z + 4); scene.add(b);
        const dir = aim ? aim.g.position.clone().add(V3(0, 0, SPEED * 0.2)).sub(b.position).normalize() : V3(0, 0, 1);
        b.lookAt(b.position.clone().add(dir));
        shots.push({ b, v: dir.multiplyScalar(900).add(V3(0, 0, SPEED)), life: 0.5 });
      }
    }
    for (const s of shots) {
      const pz = s.b.position.z; s.b.position.addScaledVector(s.v, dt); s.life -= dt;
      for (const sc of scouts) {
        if (!sc.alive) continue; const p = sc.g.position;
        if (p.z >= pz - 4 && p.z <= s.b.position.z + 4 && Math.abs(p.x - s.b.position.x) < 6.5 && Math.abs(p.y - s.b.position.y) < 5) {
          sc.alive = false; scene.remove(sc.g); s.life = 0; kills++;
          FX.explode(p.clone(), 6, { count: 7, debrisCount: 6 }); sfx.play('explode'); addSync(2); ui.pop('+2', 50 + (p.x - x) * -0.6, 42);
        }
      }
      if (s.life <= 0) scene.remove(s.b);
    }
    for (let i = shots.length - 1; i >= 0; i--) if (shots[i].life <= 0) shots.splice(i, 1);
    // rings
    for (const r of rings) {
      if (r.done) { continue; }
      r.g.rotation.z = t * 0.8;
      if (z >= r.z) {
        r.done = true;
        if (Math.hypot(r.g.position.x - x, r.g.position.y - y) < 10.5) { gotR++; addSync(1.5); sfx.play('ring'); FX.ring(r.g.position.clone(), 22, 0.35, 0xffe890, V3(0, 0, 1)); scene.remove(r.g); game.run(game.whiteFlash(0.12, 0.18)); }
      }
    }
    // scouts
    for (const sc of scouts) {
      if (!sc.alive) continue;
      const p = sc.g.position; const dz = p.z - z;
      p.x = sc.x0 + Math.sin(t * 1.3 + sc.ph) * 9; p.y = sc.y0 + Math.sin(t * 1.9 + sc.ph) * 5;
      if (dz < 900) { p.x = lerp(p.x, x, clamp((900 - dz) / 900) * 0.45); p.y = lerp(p.y, y, clamp((900 - dz) / 900) * 0.45); }
      sc.g.rim.rotation.y += dt * 9; sc.g.rotation.z = Math.sin(t * 2 + sc.ph) * 0.25;
      if (!sc.fired && dz < 560 && dz > 200) {
        sc.fired = true; sfx.play('zap');
        const o = group(); o.add(new THREE.Mesh(orbGeo, orbMat)); const gl = new THREE.Mesh(orbGeo, orbGlow); gl.scale.setScalar(1.9); o.add(gl); fxl(o);
        o.position.copy(p); scene.add(o);
        const tt = dz / (SPEED + 110);
        orbs.push({ o, v: V3((x + vx * tt * 0.3 - p.x) / tt, (y + vy * tt * 0.3 - p.y) / tt, -110), done: false });
      }
      if (dz < 2 && dz > -8 && Math.abs(p.x - x) < 6 && Math.abs(p.y - y) < 4.5 && hurt <= 0) {
        sc.alive = false; scene.remove(sc.g); FX.explode(p.clone(), 6, { count: 6 });
        hurt = 0.7; addSync(-6); sfx.play('hurt'); sfx.play('explode'); cam.shake(1.6, 0.5); game.run(game.impact([2, 0], 0.05)); ui.result('COLLISION!', true);
      }
      if (dz < -40) { sc.alive = false; scene.remove(sc.g); }
    }
    for (const ob of orbs) {
      if (ob.done) continue;
      ob.o.position.addScaledVector(ob.v, dt); ob.o.scale.setScalar(1 + Math.sin(t * 30) * 0.15);
      const p = ob.o.position;
      if (Math.abs(p.z - z) < 5 && Math.hypot(p.x - x, p.y - y) < 4.6 && hurt <= 0) {
        ob.done = true; scene.remove(ob.o); hurt = 0.7; addSync(-4); sfx.play('hurt'); cam.shake(1.4, 0.4); game.run(game.impact([2, 0], 0.05)); ui.result('HIT!', true);
        FX.sparks(p.clone(), 12, 40, 0.3, 0xe080ff);
      } else if (p.z < z - 40) { ob.done = true; scene.remove(ob.o); }
    }
    jet.ms.uFlashCol.value.set(0xff5040); jet.ms.uFlash.value = hurt > 0 ? (Math.floor(t * 20) % 2) * 0.8 : 0;
    place();
  }
  jet.ms.uFlash.value = 0;
  eng.stop();
  ui.hint(null); ui.phase(null);
  yield* game.fade(1, 0.35);
  return { gotR, kills };
}

// ------------------------------------------------------------------ PHASE 4: Vyber rises — docking
export function* docking() {
  const { scene, cam, backdrop, film } = game;
  game.clearScene(); ui.clear();
  const world = makeLabWorld(); scene.add(world);
  backdrop.setSky('day'); backdrop.mode('sky');
  const SX = SILO.x, SZ = SILO.z;
  const V = makeVyber(); scene.add(V.root); V.rig.set(VP.stand); V.eyeGlowOn(0); V.coreGlow(0);
  V.root.position.set(SX, -40, SZ);
  const jet = makeJet(); jet.setFlame(1.2);
  world.silo.lift.position.y = -41;
  ui.sync(run.sync);
  const setRise = (yy) => { V.root.position.y = yy; world.silo.lift.position.y = yy - 1; };
  // A: the silo opens
  film.uBars.value = 1;
  cam.set([SX + 78, 9, SZ + 96], [SX, 3, SZ], 44, -4);
  game.run(game.fade(0, 0.4));
  sfx.play('hatch'); sfx.play('alarm', 0.1);
  const rumble = sfx.loop('rumble', { type: 'lowpass', freq: 160, q: 0.5, vol: 0.2, tone: 38, toneVol: 0.2 });
  cam.shake(0.5, 1.6);
  const steam = (n, sp = 1) => { for (let i = 0; i < n; i++) { const a = rand(TAU); FX.puff(V3(SX + Math.cos(a) * SILO.r * rand(0.85, 1.1), 1, SZ + Math.sin(a) * SILO.r * rand(0.85, 1.1)), rand(3, 5.2), rand(1.2, 2.0), SMOKE_W, V3(Math.cos(a) * 9 * sp, rand(2, 6), Math.sin(a) * 9 * sp), { delay: i * 0.04, drag: 1.2, rise: 1.5 }); } };
  steam(10);
  yield* par(tween(1.5, (k) => world.silo.open(k), E.inOut), cam.move(1.5, { pos: [SX + 70, 12, SZ + 90] }, E.out));
  // B: RISE!
  steam(14, 1.4);
  cam.set([SX - 30, 3.5, SZ + 78], [SX, 5, SZ], 50, 6);
  let st = 0;
  yield* par(
    ui.cutin(['VYBER 5', 'RISE!!'], 'ヴァイバー5 浮上!', { face: 'professor', side: 'l', expr: [{ mouth: 'open', brows: 'angry' }, { brows: 'angry' }], band: 'linear-gradient(#2f9a6a,#14503a)', dur: 1.7 }),
    tween(3.3, (k) => { setRise(lerp(-40, 0, k)); cam.look.y = lerp(5, 21, k); cam.pos.y = lerp(3.5, 2.5, k); st++; if (st % 9 === 0) steam(2, 1.2); }, E.inOut),
  );
  sfx.play('heavy'); cam.shake(1.6, 0.6); steam(12, 2);
  rumble.stop();
  yield* wait(0.5);
  // C: the Falcon dives for the crown
  const hp = V.head.getWorldPosition(new THREE.Vector3()), headY = hp.y;
  const eyeMid = V.eyes[0].getWorldPosition(new THREE.Vector3()).add(V.eyes[1].getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
  const dockW = () => V.dock.getWorldPosition(new THREE.Vector3());
  scene.add(jet); jet.scale.setScalar(1);
  ui.phase('PHASE 4', 'DOCKING', 'ドッキング');
  cam.set([SX - 60, 20, SZ + 84], [SX + 30, 50, SZ], 44, 0);
  sfx.play('jetBy');
  const j0 = V3(SX + 150, 92, SZ + 10), j1 = V3(SX + 62, 66, SZ + 46), j2 = V3(SX, headY + 17, SZ + 2);
  jet.setFlame(1.8);
  const jpos = (k) => { const a = j0.clone().lerp(j1, k), b = j1.clone().lerp(j2, k); return a.lerp(b, k); };
  let res = null, jk = 0, trailN = 0;
  const qdur = 2.0;
  game.run((function* () { res = yield* ui.timing({ label: 'DOCK!', dur: qdur }); })());
  let tq = 0;
  while (res === null) {
    tq += yield;
    jk = clamp(tq / (qdur * 0.74));
    const p = jpos(E.out(jk)), p2 = jpos(Math.min(1, E.out(jk) + 0.03));
    jet.position.copy(p); if (jk < 1) jet.lookAt(p2); jet.rotateZ((1 - jk) * -0.7);
    jet.scale.setScalar(lerp(2.5, 1, jk * jk));
    if (jk < 0.9 && (trailN = (trailN + 1) % 3) === 0) FX.puff(p.clone().add(V3(4, 0, -1)), rand(2.4, 3.6) * lerp(1.4, 0.7, jk), rand(0.7, 1.1), SMOKE_W, V3(6, 1, -2), { drag: 1.2 });
    cam.look.lerp(V3(lerp(SX + 30, SX, jk), lerp(50, headY + 4.5, jk), SZ), 0.1);
  }
  ui.phase(null);
  const gain = res >= 1 ? 20 : res >= 0.6 ? 13 : res >= 0.25 ? 7 : 0;
  addSync(gain);
  ui.result(res >= 1 ? 'PERFECT SYNC!' : res >= 0.6 ? 'GREAT!' : res >= 0.25 ? 'GOOD' : 'ROUGH DOCKING!', res < 0.25);
  sfx.play(res >= 0.6 ? 'good' : res >= 0.25 ? 'confirm' : 'bad');
  yield* wait(0.45);
  // D: VYBER ON!
  world.visible = false;
  backdrop.mode('lines', { a: 0x9c1c1c, b: 0xf05a2a, c: 0xffe890, angle: -1.2, speed: 8, density: 10 });
  const dw = dockW();
  jet.rotation.set(0, 0, 0); jet.position.set(dw.x, dw.y + 16, dw.z - 0.4);
  cam.set([SX + 13, headY + 15, SZ + 40], [SX + 9.5, headY + 13.5, SZ], 44, -8);
  yield* par(
    ui.cutin(['VYBER', 'ON!!'], 'ヴァイバー・オン!', { side: 'l', dur: 1.5 }),
    tween(1.5, (k) => { jet.position.y = dw.y + lerp(16, 6.5, k); jet.fold(clamp(k * 1.3)); jet.setFlame(1.2 * (1 - k)); }, E.out),
  );
  sfx.play('whoosh');
  yield* tween(0.22, (k) => { jet.position.y = dw.y + lerp(6.5, 0, k); }, E.in);
  V.dock.add(jet); jet.position.set(0, 0, -0.4); jet.setFlame(0); jet.fold(1);
  sfx.play('dock'); sfx.play('heavy'); cam.shake(1.2, 0.5);
  game.run(game.impact(res >= 0.25 ? [1, 2, 0] : [2, 1, 2, 0], 0.05));
  FX.sparks(dw.clone(), res >= 0.25 ? 16 : 34, 26, 0.16);
  FX.ring(dw.clone(), 16, 0.4, 0xffffff); FX.star(dw.clone().add(V3(0, 1, 2)), 8, 0.14);
  yield* V.rig.to({ neck: [8, 0, 0] }, 0.1, E.out, { partial: true });
  yield* V.rig.to({ neck: [0, 0, 0] }, 0.25, E.out, { partial: true });
  yield* wait(0.15);
  // E: the eyes ignite
  backdrop.mode('flat', { a: 0x0c1030 });
  V.ms.uSilCol.value.set(0x141a3c); V.ms.uSil.value = 0.82;
  cam.set([eyeMid.x + 3, eyeMid.y - 2.2, eyeMid.z + 15], [eyeMid.x, eyeMid.y + 0.9, eyeMid.z], 30, 0);
  yield* wait(0.35);
  music.play('hero', { restart: true });
  sfx.play('eyeOn');
  for (const k of [0.6, 0, 1, 0.2, 1]) { V.eyeGlowOn(k); yield* wait(0.07); }
  V.eyeGlowOn(1.5);
  for (const e of V.eyes) FX.star(e.getWorldPosition(new THREE.Vector3()).add(V3(0, 0, 0.6)), 3.2, 0.22, 0xfff2a0);
  game.run(game.impact([1, 0], 0.05));
  yield* par(cam.move(0.9, { pos: [eyeMid.x + 2.4, eyeMid.y - 1.6, eyeMid.z + 19] }, E.out), tween(0.9, (k) => { V.ms.uSil.value = 0.82 * (1 - k); V.coreGlow(k); V.eyeGlowOn(lerp(1.5, 1, k)); }, E.in));
  // F: power-up pose
  backdrop.mode('radial', { a: 0xff9a1e, b: 0xffe45a, c: 0xffffff, speed: 3, center: [0, 0.1] });
  cam.set([SX - 12, 4, SZ + 50], [SX, 17, SZ], 50, -6);
  sfx.play('powerUp');
  yield* V.rig.to(VP.guard, 0.3, E.out3);
  yield* wait(0.25);
  sfx.play('heavy'); game.run(game.whiteFlash(0.4, 0.9)); cam.shake(1.5, 0.5);
  FX.ring(V3(SX, 18, SZ + 4), 46, 0.5, 0xffffff, V3(0, 0, 1));
  yield* par(V.rig.to(VP.hero, 0.28, E.out3), cam.move(1.5, { pos: [SX - 14, 3, SZ + 56] }, E.out), ui.banner('VYBER 5, GO!', 'ヴァイバー5 出撃!', { dur: 1.35, top: 70 }));
  // G: lift-off
  world.visible = true; backdrop.mode('sky');
  cam.set([SX - 84, 5, SZ + 100], [SX, 20, SZ], 46, -4);
  yield* V.rig.to(VP.land, 0.3, E.out3);
  sfx.play('ignite'); sfx.play('rocket');
  V.setFlame(1.6); V.rig.set(VP.fly);
  FX.dust(V3(SX, 1, SZ), 12, 14); steam(10, 3); cam.shake(2.2, 1.0);
  game.run(game.impact([1, 0], 0.05));
  let ft = 0;
  game.run((function* () { yield* wait(0.95); yield* game.fade(1, 0.45); })());
  yield* tween(1.4, (k) => {
    const yy = k * k * 300; V.root.position.set(SX - k * k * 50, yy, SZ + k * k * 40); V.root.rotation.z = k * 0.3; V.root.rotation.x = k * 0.35;
    cam.look.y = lerp(20, 22 + yy, clamp(k * 1.6)); cam.look.x = SX - k * k * 50; cam.look.z = SZ + k * k * 40;
    ft++; if (ft % 2 === 0 && k < 0.5) FX.puff(V3(SX + randS(6), Math.max(2, yy - 6), SZ + randS(6)), rand(5, 9), rand(0.9, 1.5), SMOKE_W, V3(randS(8), -4, randS(8)), { drag: 1 });
  }, E.lin);
  V.setFlame(0);
  film.uBars.value = 0;
  ui.sync(null);
  return res;
}
