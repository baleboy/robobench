// After the battle: the pose, the curse, the sunset, the next-episode preview.
import * as THREE from 'three';
import { wait, tween, ease, waitPress, clock, rnd, lerp, clamp, TAU } from '../engine/core.js';
import { VP } from '../models/vyber.js';
import { PORTRAITS } from '../art/portraits.js';
import { heroText, DELA } from '../art/overlay.js';
import { W, H } from '../engine/render.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export async function ending(G) {
  const { rig, ov, ui, audio, actors, sets, fx, pipe } = G;
  const { vyber } = actors;
  G.phase = 'ending';
  ui.clear();
  await G.fadeOut(.35);

  // walk away from the explosion, as heroes must
  G.stage('dusk', 'city', 'vyber');
  sets.city.restore();
  [1, 2].forEach(i => sets.city.smash(i, i % 2 ? 1 : -1));
  vyber.root.position.set(0, 0, 6);
  vyber.rig.pose(VP.victory, 0);
  rig.set([-7, 3, 40], [0, 13, 0], 40);
  rig.move(6, [3, 6, 44], [0, 12, 0], 38, 0, ease.lin);
  G.fadeIn(.3);
  audio.music('victory', { restart: true });
  const blasts = [[-17, 10, -22], [15, 12, -26], [-5, 18, -30], [20, 7, -18], [2, 8, -24]];
  blasts.forEach((p, i) => wait(i * .28).then(() => {
    fx.explosion(V(...p), 8 + i % 2 * 3, 7);
    audio.sfx(i % 2 ? 'boom' : 'bigboom', { gain: .6 });
    rig.shake(.5, 4);
  }));
  await wait(1.0);
  ov.banner('勝利！', 'VICTORY', { y: .8, size: 170, dur: 2.2 });
  await wait(.8);
  vyber.rig.pose(VP.vpose, .35, ease.back);
  audio.sfx('shing');
  fx.sprite('star', V(0, 24, 8), { size: 9, life: .7, grow: 1.6, spin: 2 });
  await wait(1.4);
  await ui.say('r_won');
  vyber.rig.pose(VP.victory, .5);
  await ui.say('m_splendid');

  // the enemy commander swears revenge
  await G.fadeOut(.2);
  let talking = true;
  const lair = ov.add((x, age) => {
    const g = x.createRadialGradient(W * .5, H * .45, 40, W * .5, H * .5, W * .75);
    g.addColorStop(0, '#a01c3a'); g.addColorStop(.55, '#3a0828'); g.addColorStop(1, '#090110');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const step = Math.floor(clock.t * 9);
    const shake = talking ? (Math.floor(clock.t * 18) % 2 ? 5 : -5) : 0;
    const s = 1120 * (1 + age * .03);
    x.save(); x.translate(W / 2 - s * .505 + shake, H * .48 - s * .5); x.scale(s / 1000, s / 1000);
    PORTRAITS.zagrus(x, { frame: Math.floor(step / 3), mouth: talking ? [1, 2, 0, 2][step % 4] : 0 });
    x.restore();
  }, 0, 1);
  pipe.fx.uFade.value = 0;
  audio.sfx('thunder', { gain: .5 });
  await ui.say('z_curse', { noFace: true });
  talking = false;
  await G.fadeOut(.3);
  lair.remove();

  // silhouette against the evening sun
  G.phase = 'sunset';
  G.stage('sunset', 'city', 'vyber');
  sets.city.restore();
  G.preset('sunset');
  vyber.root.position.set(-4.5, 0, 8);
  vyber.root.rotation.y = Math.PI - .25;
  vyber.rig.pose(VP.victory, 0);
  vyber.flash.value.set(.14, .03, .12, .82);
  rig.set([0, 9, 48], [-1.5, 13.5, 0], 40);
  rig.move(8, [0, 14, 56], [-2, 14, 0], 38, 0, ease.lin);
  G.fadeIn(.8);
  await wait(2.0);
  const tbc = ov.add((x, age) => {
    const k = ease.out3(clamp(age / .5));
    x.globalAlpha = k;
    heroText(x, 'つづく', W * .74 + (1 - k) * 200, H * .76, 150, {});
    heroText(x, 'TO BE CONTINUED', W * .72 + (1 - k) * 300, H * .88, 62, { colors: ['#fff', '#fff', '#ffe0b0', '#ffc070'], depth: 4 });
  }, 0, 4);
  await Promise.race([wait(3.6), waitPress(['Space', 'Enter', 'Click'], 3.6)]);
  await G.fadeOut(.4);
  tbc.remove();
  vyber.flash.value.w = 0;

  // next episode preview
  G.phase = 'preview';
  audio.music('preview', { restart: true });
  const sea = ov.add((x, age) => drawPreview(x, age), 0, 1);
  pipe.fx.uFade.value = 0;
  G.flash(.3);
  await wait(.4);
  await ui.say('n_next1', { hold: .4 });
  sea.remove();
  // one more blow from the hero
  G.stage('day', 'vyber');
  G.backdrop(3, '#ffd23f', '#e8261e', '#ffffff', 4);
  G.focus(.5, .5);
  vyber.root.rotation.y = -.45;
  vyber.rig.pose(VP.windup, 0);
  rig.set([6, 8, 36], [0, 13, 0], 40);
  G.flash(.3);
  audio.voice('n_next2');
  await wait(.45);
  vyber.rig.pose(VP.punch, .13, ease.out);
  rig.move(1.4, [2, 9, 28], [-1, 13, 0], 40, 0, ease.out);
  audio.sfx('rocket', { gain: .7 });
  await wait(.15);
  vyber.root.updateMatrixWorld(true);
  fx.sprite('star', vyber.fists.R.muzzle.getWorldPosition(V()).add(V(-1.5, 1.5, 0)), { size: 4, life: .6, grow: 1.5, spin: 2, bias: .03 });
  ov.banner('バイバー・イン！', 'SEE YOU NEXT WEEK', { y: .8, size: 110, dur: 2.2 });
  await wait(2.3);
  await G.fadeOut(.5);

  await results(G);
}

function drawPreview(x, age) {
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#04122c'); g.addColorStop(.42, '#10406a'); g.addColorStop(.43, '#0c3a66'); g.addColorStop(1, '#010410');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // moon
  x.fillStyle = '#e8f6d0'; x.beginPath(); x.arc(W * .78, H * .18, 80, 0, TAU); x.fill();
  const rise = ease.out3(clamp(age / 3));
  const wob = Math.floor(age * 8) / 8;
  // tentacles and the thing beneath
  x.fillStyle = x.strokeStyle = '#020309'; x.lineCap = 'round';
  for (const [bx, len, dir, ph] of [[.2, 620, 1, 0], [.34, 420, 1, 2], [.68, 470, -1, 1], [.83, 660, -1, 3]]) {
    let px = W * bx, py = H * .92, ang = -Math.PI / 2;
    for (let i = 0; i < 24; i++) {
      const k = i / 24;
      ang += dir * (k * .17) + Math.sin(wob * 2 + ph + i * .4) * .05;
      const nx = px + Math.cos(ang) * len / 20 * rise, ny = py + Math.sin(ang) * len / 20 * rise;
      x.lineWidth = 92 * (1 - k) + 8;
      x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
      px = nx; py = ny;
    }
  }
  x.beginPath(); x.ellipse(W * .5, H * (1.06 - rise * .34), 310, 330, 0, 0, TAU); x.fill();
  for (const s of [-1, 1]) {
    x.fillStyle = '#d8ff4a'; x.beginPath();
    x.ellipse(W * .5 + s * 110, H * (1.0 - rise * .38), 72, 26 + Math.sin(wob * 6) * 3, s * -.35, 0, TAU); x.fill();
    x.fillStyle = '#05060c'; x.beginPath(); x.ellipse(W * .5 + s * 108, H * (1.0 - rise * .38), 9, 25, 0, 0, TAU); x.fill();
  }
  // waves
  for (let j = 0; j < 7; j++) {
    const y = H * (.62 + j * .065);
    x.strokeStyle = `rgba(150,210,255,${.12 + j * .035})`; x.lineWidth = 5 + j;
    x.beginPath();
    for (let px = -60; px <= W + 60; px += 30) x.lineTo(px, y + Math.sin(px / (70 + j * 14) + wob * (1.4 + j * .2)) * (8 + j * 2));
    x.stroke();
  }
  heroText(x, '次回予告', W * .2, H * .1, 82, {});
  if (age > .8) heroText(x, '第8話　海底に潜む黒い影', W * .5, H * .24, 80, { maxW: 1300, colors: ['#ffffff', '#c0f0ff', '#50b0e0', '#1a5a90'] });
  if (age > 1.5) heroText(x, 'THE BLACK SHADOW BENEATH THE SEA', W * .5, H * .34, 46, { colors: ['#fff', '#fff', '#d8e8ff', '#b0c8ff'], depth: 3, maxW: 1200 });
}

async function results(G) {
  const { audio, ui, ov, actors, rig, pipe } = G;
  const { vyber } = actors;
  const st = G.stats, S = G.battle || { hp: 0, maxHp: 1 };
  G.phase = 'results';
  G.stage('day', 'vyber');
  G.backdrop(2, '#2a2a8a', '#141052', '#5a4ac8', .8);
  G.focus(.5, .5);
  vyber.rig.pose(VP.hero, 0);
  vyber.root.rotation.y = -.3;
  rig.set([0, 6, 46], [0, 13, 0], 38);
  G.fadeIn(.6);
  audio.music('victory');
  const hp = S.hp / S.maxHp;
  const score = hp * 45 + Math.min(20, st.crits * 4) + Math.min(15, st.perfects * 5) + Math.min(20, G.spirit) + Math.max(0, 14 - st.turns * 1.4) - st.retries * 25;
  const rank = score >= 80 ? 'S' : score >= 62 ? 'A' : score >= 44 ? 'B' : 'C';
  const secs = Math.round(clock.t - st.start);
  const card = ui.el('div', 'result-card', `
    <h2>第7話 — EPISODE COMPLETE</h2>
    <div class="rank">${rank}</div>
    <table>
      <tr><td>Hull remaining</td><td>${Math.round(hp * 100)}%</td></tr>
      <tr><td>Fighting spirit gathered</td><td>${G.spirit}</td></tr>
      <tr><td>Critical hits / perfect defences</td><td>${st.crits} / ${st.perfects}</td></tr>
      <tr><td>Greatest blow</td><td>${st.maxHit}</td></tr>
      <tr><td>Turns</td><td>${st.turns}</td></tr>
      <tr><td>Broadcast time</td><td>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</td></tr>
    </table>
    <div class="credits">Voices: VOICEVOX:玄野武宏 · VOICEVOX:青山龍星 · VOICEVOX:剣崎雌雄 · VOICEVOX:麒ヶ島宗麟<br>
    Orchestra samples: FluidR3 GM · three.js · Dela Gothic One · Zen Kaku Gothic New</div>
    <div class="again">PRESS ENTER to watch again</div>`);
  audio.sfx('impact', { gain: .6 });
  await wait(1.0);
  await waitPress(['Enter']);
  card.remove();
  audio.stopMusic(.5);
  await G.fadeOut(.5);
}
