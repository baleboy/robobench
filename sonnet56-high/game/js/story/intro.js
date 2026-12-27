// Title, prologue and the attack on the city.
import * as THREE from 'three';
import { wait, tween, ease, waitPress, clock, rnd, lerp } from '../engine/core.js';
import { VP } from '../models/vyber.js';
import { BP } from '../models/beast.js';
import { PORTRAITS } from '../art/portraits.js';
import { heroText } from '../art/overlay.js';
import { W, H } from '../engine/render.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export async function title(G) {
  const { rig, ov, ui, audio, actors } = G;
  const { vyber } = actors;
  G.phase = 'title';
  G.stage('dusk', 'vyber');
  G.backdrop(2, '#e8461e', '#a81840', '#ffc93a', 1.4);
  G.focus(.5, .52);
  vyber.root.rotation.y = -.34;
  vyber.rig.pose(VP.hero, 0);
  rig.set([13, 2, 38], [0, 16, 0], 40);
  rig.move(7, [-5, 8, 58], [0, 14.6, 0], 36, 0, ease.io);
  audio.music('theme', { restart: true });
  ov.logoCard();
  await wait(1.2);
  G.flash(.5, .7);
  const p = ui.prompt('PRESS ENTER', 'EPISODE 7 — start the broadcast');
  rig.hand = .25;
  await waitPress(['Enter', 'Space', 'Click']);
  p.remove();
  audio.sfx('select'); audio.sfx('shing', { gain: .7 });
  vyber.rig.pose(VP.vpose, .3, ease.back);
  G.flash(.4);
  G.fx.sprite('star', V(0, 20, 2), { size: 12, life: .7, grow: 1.6 });
  await wait(.8);
  await G.fadeOut(.5);
  audio.stopMusic(.8);
}

export async function prologue(G) {
  const { rig, ov, ui, audio, actors, sets, fx } = G;
  const { earth, saucers, beast } = actors;

  // ---------------- the fleet arrives
  G.phase = 'prologue';
  G.stage('space', 'earth');
  earth.position.set(16, -18, -20);
  earth.rotation.set(.25, 2.2, .1);
  rig.set([0, 4, 88], [0, 0, 0], 40);
  rig.move(9, [-8, 8, 76], [4, -3, 0], 40, -.05, ease.lin);
  audio.music('danger', { restart: true });
  G.fadeIn(.8);
  saucers.forEach((s, i) => {
    s.visible = true;
    const from = V(-48 - i * 9 + rnd(-4, 4), 26 - (i % 3) * 9 + i, 44 - i * 5);
    const to = V(6 + (i % 3) * 6, -4 - (i % 2) * 5 - i, 6 - i * 2);
    s.scale.setScalar(1.5 - i * .1);
    s.rotation.set(.25, 0, -.2);
    tween(9.5, k => { s.position.lerpVectors(from, to, k); }, ease.lin);
  });
  tween(10, k => earth.rotation.y = 2.2 + k * .25, ease.lin);
  await wait(.6);
  await ui.say('n_intro', { hold: .5 });

  // ---------------- episode card
  G.phase = 'card';
  await G.fadeOut(.25);
  saucers.forEach(s => s.visible = false);
  const card = ov.episodeCard(0, '第7話', '鋼の魔獣、空より来たる', 'THE STEEL DEMON FROM THE SKY');
  G.pipe.fx.uFade.value = 0;
  audio.sfx('bigboom', { gain: .7 });
  G.flash(.4);
  await wait(.7);
  audio.voice('n_episode');
  await Promise.race([wait(4.0), waitPress(['Enter', 'Space', 'Click'], 4)]);
  await G.fadeOut(.3);
  card.remove();

  // ---------------- the enemy commander
  G.phase = 'zagrus';
  let talking = true;
  const lair = ov.add((x, age, t) => {
    const g = x.createRadialGradient(W * .5, H * .4, 60, W * .5, H * .5, W * .75);
    g.addColorStop(0, '#8a1c6a'); g.addColorStop(.5, '#3a0c50'); g.addColorStop(1, '#0a0216');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // swirling void
    x.save(); x.translate(W / 2, H * .42); x.lineWidth = 26;
    for (let i = 0; i < 9; i++) {
      x.strokeStyle = i % 2 ? 'rgba(255,80,160,.18)' : 'rgba(110,60,220,.22)';
      x.beginPath(); x.ellipse(0, 0, 150 + i * 90, 100 + i * 62, Math.floor(t * 12) / 12 * .5 + i * .7, 0, 4.6); x.stroke();
    }
    x.restore();
    const push = 1 + age * .025;
    const s = 1060 * push;
    x.save(); x.translate(W / 2 - s * .505, H * .47 - s * .5); x.scale(s / 1000, s / 1000);
    const step = Math.floor(clock.t * 9);
    PORTRAITS.zagrus(x, { frame: Math.floor(step / 3), mouth: talking ? [0, 1, 2, 1][step % 4] : 0 });
    x.restore();
  }, 0, 1);
  G.pipe.fx.uFade.value = 0;
  audio.sfx('thunder', { gain: .6 });
  G.flash(.3);
  await ui.say('z_go', { noFace: true });
  talking = false;
  ov.focusLines(.45, { color: '#ff2a6a' });
  audio.sfx('laser', { rate: .5, gain: 1 });
  await wait(.4);
  await G.fadeOut(.25);
  lair.remove();

  // ---------------- the beast falls on the city
  G.phase = 'attack';
  G.stage('day', 'city', 'beast');
  sets.city.restore();
  const R = beast.root;
  R.position.set(0, 90, -2);
  beast.rig.pose(BP.hurt, 0);
  rig.set([-9, 2.5, 40], [0, 16, -2], 46);
  G.fadeIn(.3);
  audio.sfx('whoosh', { rate: .5, gain: 1.2 });
  fx.streaks(() => R.position.clone().add(V(0, 12, 0)), V(0, 1, 0), { radius: 14, speed: 160, len: 14, life: .9 });
  await tween(.85, k => R.position.y = lerp(90, 0, k), ease.in);
  audio.sfx('bigboom'); audio.sfx('impact');
  rig.shake(1.6, 3.5);
  G.impact(2, .06);
  fx.shockwave(V(0, .5, -2), 34, '#fff3c0', .6, true);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    fx.sprite('dust', V(Math.cos(a) * 7, 2, -2 + Math.sin(a) * 6), { size: 8, life: 1.4, grow: 1.9, vel: V(Math.cos(a) * 11, 2, Math.sin(a) * 8), drag: 2.2 });
  }
  fx.debris(V(0, 1, -2), 18, ['#8a8690', '#6a6478', '#a49a8c'], 20);
  beast.rig.pose(BP.clawBack, .12);
  await wait(.75);
  beast.rig.pose(BP.roar, .35, ease.back);
  beast.state.jawOpen = 1;
  audio.sfx('roar', { gain: 1.1 });
  rig.move(1.6, [-4, 6, 31], [0, 14, -2], 42);
  rig.shake(.5, 1.4);
  await wait(.3);
  ov.focusLines(1.2, { color: '#22061e', inner: 520 });
  ov.banner('魔獣ドルガー', 'DEMON-BEAST DOLGAR', { y: .8, size: 112, dur: 1.5, colors: ['#ffd0f0', '#ff6ad0', '#c01a90', '#5a0a60'] });
  await wait(1.45);

  // smash a tower block with the claw
  beast.state.jawOpen = 0;
  R.position.set(3, 0, -9);
  R.rotation.y = 2.45;
  rig.set([-22, 9, 18], [7, 9, -15], 42);
  beast.rig.pose(BP.clawBack, 0);
  await wait(.35);
  audio.sfx('whoosh');
  beast.rig.pose(BP.clawStrike, .16, ease.out);
  await wait(.12);
  const smashed = sets.city.smash(2, -1);
  const hit = smashed.position.clone().add(V(0, 8, 2));
  audio.sfx('boom'); audio.sfx('punch');
  fx.explosion(hit, 5.5, 6);
  fx.debris(hit, 20);
  rig.shake(1.1, 4);
  await wait(.95);

  // the evil eye
  R.position.set(0, 0, -4);
  R.rotation.y = -.55;
  beast.rig.pose(BP.beam, 0);
  R.updateMatrixWorld(true);
  const eyeW = () => beast.eye.getWorldPosition(V()).add(V(0, 0, .4));
  const head = eyeW();
  rig.set([head.x - 2, head.y - 1, head.z + 10], [head.x, head.y - .4, head.z], 34);
  const orb = fx.aura('red', eyeW, age => 1 + age * 9, { life: .65 });
  audio.sfx('charge', { rate: 1.8 });
  await wait(.62);
  const target = V(-27, 7, -10);
  rig.set([16, 11, 42], [-10, 9, -6], 46);
  audio.sfx('beam', { gain: .9 });
  fx.beam(eyeW, () => target, { width: .8, color: '#ff2040', color2: '#ff8a30', life: .85, travel: .22 });
  fx.aura('red', eyeW, 4, { life: .8 });
  await wait(.24);
  sets.city.smash(0, 1);
  audio.sfx('boom', { gain: 1.1 });
  fx.explosion(target, 7, 8);
  fx.debris(target, 18);
  rig.shake(1, 3.5);
  G.flash(.25, .5);
  await wait(1.1);
  await G.fadeOut(.3);

  // ---------------- alarm at the Institute
  G.phase = 'alarm';
  G.stage('day', 'institute');
  sets.institute.open(0);
  sets.institute.platform.position.y = -34;
  rig.set([-20, 13, 6], [-60, 19, -48], 44);
  rig.move(12, [-28, 14, -2], [-62, 16, -50], 40);
  G.fadeIn(.3);
  const al = audio.sfx('alarm', { loop: true, gain: .5 });
  const pulse = tween(30, k => {
    if (G.phase !== 'alarm') return;
    const on = Math.floor(k * 30 / .42) % 2;
    G.pipe.fx.uTint.value.setRGB(1, on ? .72 : 1, on ? .7 : 1);
  }, ease.lin);
  ov.banner('緊急出動！', 'EMERGENCY — GALDREL ATTACK', { y: .3, size: 130, dur: 1.5 });
  await wait(1.4);
  al.g.gain.value = .18;
  await ui.say('m_attack');
  await ui.say('r_leaveit', { helmet: false });
  await ui.say('m_sortie');
  al.stop(.4);
  G.phase = 'launch';
  await G.fadeOut(.3);
  G.pipe.fx.uTint.value.setRGB(1, 1, 1);
  audio.stopMusic(.8);
}
