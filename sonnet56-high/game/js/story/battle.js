// VYBER 5 versus DOLGAR: turn-based battle with timed attacks and responses.
import * as THREE from 'three';
import { wait, tween, ease, waitPress, input, onUpdate, clock, rnd, lerp, clamp, TAU } from '../engine/core.js';
import { VP } from '../models/vyber.js';
import { BP } from '../models/beast.js';
import { toon, glowMat } from '../engine/toon.js';
import { part, ext } from '../engine/geo.js';
import { W, H } from '../engine/render.js';
import { heroText } from '../art/overlay.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const OK = ['Space', 'Enter', 'Click'];
const VHOME = V(-14, 0, 0), BHOME = V(14, 0, 0);
const VRY = Math.PI / 2 - .5, BRY = -Math.PI / 2 + .5;

const CAMS = {
  wide: [[0, 10, 56], [0, 10, 0], 34],
  player: [[-39, 17, 50], [6, 8.5, -3], 34],
  foe: [[31, 15, 34], [-1, 9.5, -2], 33],
};

const WEAPONS = {
  knuckle: { name: 'VYBER KNUCKLE', jp: 'バイバーナックル', cost: 0, base: 1050, desc: 'The rocket punch. No energy needed — the old reliable.' },
  boomerang: { name: 'V-BOOMERANG', jp: 'バイバーブーメラン', cost: 15, base: 1450, desc: 'The chest emblem becomes a flying blade that cuts twice.' },
  thunder: { name: 'VYBER THUNDER', jp: 'バイバーサンダー', cost: 25, base: 1700, desc: 'Lightning from the crest. Breaks the enemy’s charge.' },
  blaze: { name: 'V-BLAZE', jp: 'ブイブレイズ', cost: 40, base: 2100, desc: 'The chest heat ray. Devastating against a weak point.' },
};

export async function battle(G) {
  for (;;) {
    const result = await fight(G);
    if (result !== 'retry') return;
    G.stats.retries++;
  }
}

async function fight(G) {
  const { rig, ov, ui, audio, actors, sets, fx, pipe } = G;
  const { vyber, beast, sword } = actors;
  const city = sets.city;
  G.phase = 'battle-intro';

  const S = {
    hp: 5000, maxHp: 5000, en: 100, guts: Math.min(60, 8 + G.spirit * 2), foe: 11000, maxFoe: 11000,
    scanned: false, phase2: false, final: false, charging: false, stunned: false, turn: 0, foeTurn: 0, revived: false, defence: 1,
  };
  G.battle = S;

  // -------------------------------------------------------------- staging
  G.stage('dusk', 'city', 'vyber', 'beast');
  city.restore();
  const home = () => {
    vyber.root.position.copy(VHOME); vyber.root.rotation.set(0, VRY, 0);
    beast.root.position.copy(BHOME); beast.root.rotation.set(0, BRY, 0);
  };
  const idle = () => (S.hp < S.maxHp * .3 ? { ...VP.ready, chest: [.32, -.14, 0, 0, 0, 0], head: [.25, .14, 0, 0, 0, 0] } : VP.ready);
  const settle = (dur = .35) => {
    home();
    vyber.rig.pose(idle(), dur);
    beast.rig.pose(S.charging ? BP.hellCharge : BP.idle, dur);
  };
  home(); vyber.rig.pose(VP.ready, 0); beast.rig.pose(BP.idle, 0);
  const cam = (name, dur = .6) => {
    const [p, l, f] = CAMS[name];
    if (dur <= 0) rig.set(p, l, f); else return rig.move(dur, p, l, f, 0, ease.io);
  };
  const stageSky = () => {
    city.root.visible = true;
    G.preset(S.phase2 ? 'storm' : 'dusk');
  };
  /** swap the painted city for an abstract attack backdrop */
  const abstract = (mode, a, b, c, speed, angle) => {
    city.root.visible = false;
    G.backdrop(mode, a, b, c, speed, angle);
    G.focus(.5, .5);
  };

  // smouldering fires among the rubble
  const fires = [];
  const burn = p => {
    let acc = 0;
    fires.push(onUpdate(dt => {
      acc += dt;
      if (acc > .42 && city.root.visible) { acc = 0; fx.sprite('black', p.clone().add(V(rnd(-1, 1), 0, rnd(-1, 1))), { size: rnd(2.5, 4), life: 2.4, grow: 2.4, vel: V(rnd(.5, 2), rnd(3, 5), 0) }); }
    }));
  };
  const cleanup = () => { fires.forEach(f => f()); ui.clear(); fx.clear(); ov.clear(); };

  const chestOf = () => beast.chest.localToWorld(V(0, 2.4, 2.4));
  const heroChest = () => vyber.chest.localToWorld(V(0, 2.6, 2.2));
  const update = () => { beast.root.updateMatrixWorld(true); vyber.root.updateMatrixWorld(true); };

  audio.music('battle', { restart: true });
  rig.set([22, 6, 30], [14, 12, 0], 38);
  rig.move(3.0, [10, 14, 44], [8, 9, 0], 36);
  G.fadeIn(.35);
  beast.rig.pose(BP.roar, .4, ease.back);
  beast.state.jawOpen = 1;
  audio.sfx('roar');
  rig.shake(.5, 1.5);
  ov.faceInset('zagrus', {}, 3.6, 'right');
  await ui.say('z_appear', { noFace: true });
  beast.state.jawOpen = 0; beast.rig.pose(BP.idle, .4);
  rig.set([-30, 5, 24], [-13, 13, 0], 36);
  rig.move(2.2, [-25, 11, 30], [-9, 10, 0], 36);
  vyber.rig.pose(VP.cross, .25);
  await wait(.3);
  vyber.rig.pose(VP.ready, .3, ease.back);
  audio.sfx('clank');
  await ui.say('r_nolet');

  const hud = ui.buildHud();
  const refresh = () => hud.update(S);
  refresh();
  cam('wide', .7);
  ov.banner('戦闘開始！', 'BATTLE START', { y: .3, size: 150, dur: 1.3 });
  audio.sfx('impact', { gain: .7 });
  await wait(1.3);

  // -------------------------------------------------------------- damage
  const critMult = res => (res === 'perfect' ? 1.35 : res === 'good' ? 1.15 : .92);
  const ring = (dur, x = .5, y = .5, label) => ui.timing({ dur, x, y, label });
  const ringAt = (dur, world, label) => {
    const p = G.screenPos(world);
    return ui.timing({ dur, x: clamp(p.x, .2, .8), y: clamp(p.y, .24, .62), label });
  };

  function hurtFoe(amount, res, { quiet = false, show = true } = {}) {
    // fighting spirit makes every blow land harder
    let dmg = Math.round(amount * rnd(.95, 1.06) * (S.final ? 1 : 1 + S.guts / 450));
    if (!S.final) dmg = Math.min(dmg, Math.max(0, S.foe - 900));
    S.foe -= dmg;
    S.guts = Math.min(100, S.guts + dmg / 260);
    G.stats.maxHit = Math.max(G.stats.maxHit, dmg);
    if (res === 'perfect') G.stats.crits++;
    update();
    if (show) {
      const p = G.screenPos(beast.chest.localToWorld(V(0, 4.5, 2)));
      ov.damage(dmg, clamp(p.x + rnd(-.09, .09), .15, .85), clamp(p.y + rnd(-.06, .06), .2, .7), { label: res === 'perfect' ? 'CRITICAL!' : null, size: res === 'perfect' ? 140 : 112 });
    }
    refresh();
    if (!quiet) {
      beast.rig.pose(BP.hurt, .08, ease.out);
      flicker(beast.flash, '#ffffff', .5);
    }
    return dmg;
  }
  function flicker(flash, color, dur) {
    const c = new THREE.Color(color);
    tween(dur, k => {
      const on = k < .99 && Math.floor(k * dur * 24) % 2 === 0;
      flash.value.set(c.r, c.g, c.b, on ? .85 : 0);
    }, ease.lin);
  }
  async function strikeFx(pos, size, res) {
    audio.sfx('impact'); audio.sfx('boom', { gain: .7 });
    G.impact(res === 'perfect' ? 4 : 2, .065);
    fx.explosion(pos, size, 5);
    fx.sparks(pos, 30, 30);
    rig.shake(res === 'perfect' ? 1.6 : 1.0, 4);
    if (res === 'perfect') {
      await wait(.3);
      audio.sfx('shing');
      await G.tome(.75);
    }
  }

  // -------------------------------------------------------------- hero attacks
  async function shout(jp, en, voice, scheme, extra = {}) {
    hud.show(false);
    ov.cutIn(jp, en, { scheme, dur: 1.7, ...extra });
    audio.voice(voice, { delay: .12 });
    audio.sfx('shing', { gain: .5 });
    await wait(1.62);
  }

  async function knuckle() {
    update();
    rig.set([-4, 12, 24], [-13, 13, 1], 40);
    vyber.rig.pose(VP.windup, .3);
    await shout('バイバーナックル！', 'VYBER KNUCKLE!', 'r_knuckle', 'red');
    rig.move(.5, [-6, 13, 22], [-12, 13, 1], 40);
    await wait(.25);
    vyber.rig.pose(VP.punch, .14, ease.out);
    await wait(.22);
    update();
    const { fist, elbow, muzzle } = vyber.fists.R;
    const basePos = fist.position.clone(), baseQ = fist.quaternion.clone();
    pipe.scene.attach(fist);
    const from = fist.position.clone(), q0 = fist.quaternion.clone();
    const target = chestOf();
    const dir = target.clone().sub(from).normalize();
    const q1 = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir);
    audio.sfx('rocket', { gain: 1.1 });
    fx.shockwave(from, 6, '#fff3c0', .35);
    rig.shake(.7, 6);
    const back = () => fist.localToWorld(V(0, -.1, 0));
    const flame = fx.aura('glow', back, 4.6, { flicker: .4, bias: 0 });
    let acc = 0;
    abstract(1, '#ff8a2a', '#8a1038', '#ffd23f', 3.5);
    rig.set([from.x + 2, from.y + 2, 24], [from.x + 2, from.y - 1, 0], 40);
    const dur = 1.25;
    const look0 = rig.look.clone(), pos0 = rig.pos.clone();
    const res = ringAt(dur, V(0, 6, 0));
    let stage = 0;
    await tween(dur, k => {
      const kk = k < .5 ? k * .9 : .45 + (k - .5) * 1.1;
      fist.position.lerpVectors(from, target, kk);
      fist.quaternion.slerpQuaternions(q0, q1, Math.min(1, k * 4));
      acc += clock.dt;
      if (acc > .05) { acc = 0; fx.sprite('white', back(), { size: rnd(2, 3.2), life: .45, grow: 1.8 }); }
      if (k < .55) {
        rig.look.lerpVectors(look0, fist.position, Math.min(1, k * 3));
        rig.pos.set(rig.look.x - 1, rig.look.y + 1.5, 20);
      } else if (!stage) {
        stage = 1; stageSky();
        rig.set([-6, 14, 34], [8, 11, 0], 38);
      }
    }, ease.lin);
    const r = await res;
    flame.kill();
    stageSky();
    rig.set([2, 10, 34], [12, 11, 0], 38);
    hurtFoe(WEAPONS.knuckle.base * critMult(r), r);
    await strikeFx(chestOf(), 5, r);
    // the fist flies home
    const hitPos = fist.position.clone();
    rig.move(.8, [-2, 13, 46], [-4, 11, 0], 36);
    audio.sfx('rocket', { rate: 1.3, gain: .5 });
    const q2 = fist.quaternion.clone();
    await tween(.75, k => {
      update();
      const home = elbow.getWorldPosition(V());
      fist.position.lerpVectors(hitPos, home, k);
      fist.position.y += Math.sin(k * Math.PI) * 7;
      fist.quaternion.slerpQuaternions(q2, q0, k);
    }, ease.io);
    elbow.add(fist);
    fist.position.copy(basePos); fist.quaternion.copy(baseQ);
    audio.sfx('clank');
  }

  async function boomerang() {
    update();
    rig.set([-3, 12, 24], [-14, 13, 0], 40);
    vyber.rig.pose(VP.throwBack, .35);
    await shout('バイバーブーメラン！', 'VYBER BOOMERANG!', 'r_boomer', 'green');
    const vee = vyber.vee;
    const bp = vee.position.clone(), bq = vee.quaternion.clone(), bs = vee.scale.clone();
    update();
    vyber.rig.pose(VP.throwOut, .14, ease.out);
    await wait(.12);
    update();
    pipe.scene.attach(vee);
    const spinner = new THREE.Group();
    pipe.scene.add(spinner);
    spinner.position.copy(heroChest()).add(V(1.5, 1, 2));
    spinner.add(vee);
    // centre the blade on its own middle so it spins true
    vee.position.set(0, -2.2 * 1.3, -1.8 * 1.3); vee.rotation.set(0, 0, 0); vee.scale.setScalar(1.3);
    audio.sfx('whoosh');
    const start = spinner.position.clone();
    const target = chestOf();
    const out = new THREE.CatmullRomCurve3([start, V(-4, 17, 9), V(8, 14, 6), target]);
    const ret = new THREE.CatmullRomCurve3([target, V(19, 8, -5), V(6, 19, -8), V(20, 14, 2), target]);
    const trail = () => fx.sprite('star', spinner.position, { size: rnd(1.4, 2.6), life: .28, grow: .4 });
    let acc = 0, wh = 0;
    const fly = (curve, k) => {
      spinner.position.copy(curve.getPoint(k));
      spinner.rotation.z = clock.t * 22;
      acc += clock.dt; wh += clock.dt;
      if (acc > .06) { acc = 0; trail(); }
      if (wh > .22) { wh = 0; audio.sfx('whoosh', { rate: 1.6, gain: .5 }); }
    };
    rig.set([-4, 13, 46], [0, 12, 0], 40);
    rig.move(1.1, [8, 13, 40], [8, 11, 0], 38);
    const res = ringAt(1.1, V(3, 6, 0));
    await tween(1.1, k => fly(out, k), ease.in);
    const r = await res;
    audio.sfx('slash');
    const total = WEAPONS.boomerang.base * critMult(r);
    hurtFoe(total * .45, null);
    ov.add(slash(-.5, '#fff6a0'), .28, 3);
    fx.sparks(chestOf(), 26, 30);
    G.impact(2, .06);
    rig.shake(.8, 5);
    await tween(.8, k => fly(ret, k), ease.lin);
    audio.sfx('slash', { rate: 1.2 });
    ov.add(slash(.6, '#9af6ff'), .28, 3);
    hurtFoe(total * .55, r);
    await strikeFx(chestOf(), 4.5, r);
    // home again
    const p0 = spinner.position.clone();
    rig.move(.8, [-2, 13, 46], [-4, 11, 0], 36);
    await tween(.7, k => {
      update();
      spinner.position.lerpVectors(p0, heroChest(), k);
      spinner.position.y += Math.sin(k * Math.PI) * 6;
      spinner.rotation.z = (1 - k) * 18;
    }, ease.io);
    vyber.chest.add(vee);
    vee.position.copy(bp); vee.quaternion.copy(bq); vee.scale.copy(bs);
    pipe.scene.remove(spinner);
    audio.sfx('clank');
  }

  function slash(angle, color) {
    return (x, age) => {
      const k = ease.out3(clamp(age / .1)), f = 1 - clamp((age - .14) / .14);
      x.translate(W / 2, H / 2); x.rotate(angle);
      for (const [h, c] of [[64 * f, color], [24 * f, '#ffffff']]) {
        x.fillStyle = c; x.beginPath();
        x.moveTo(-1100, 0); x.quadraticCurveTo(0, -h, -1100 + 2200 * k, 0); x.quadraticCurveTo(0, h, -1100, 0);
        x.fill();
      }
    };
  }

  async function thunder() {
    update();
    rig.set([-4, 6, 22], [-13, 14, 0], 42);
    vyber.rig.pose(VP.thunder, .35);
    await shout('バイバーサンダー！', 'VYBER THUNDER!', 'r_thunder', 'blue');
    const wasCharging = S.charging;
    G.preset('storm');
    rig.set([-2, 5, 20], [-14, 17, 0], 46);
    rig.move(1.0, [-4, 7, 24], [-14, 17, 0], 42);
    update();
    const crest = () => vyber.head.localToWorld(V(0, 4.6, .3));
    audio.sfx('charge', { rate: 1.3 });
    const orb = fx.aura('cyan', crest, a => 2 + a * 8);
    fx.lightning(() => V(-30, 50, -10), crest, { life: .9, width: .35, color: '#8ae8ff' });
    fx.lightning(() => V(6, 50, -14), crest, { life: .9, width: .35, color: '#8ae8ff' });
    await wait(.95);
    orb.kill();
    rig.set([-2, 14, 58], [0, 13, 0], 36);
    const res = ringAt(1.0, V(0, 8, 0));
    // feelers of lightning reach out before the strike
    fx.lightning(crest, () => crest().lerp(chestOf(), .55), { life: 1.0, width: .18, bolts: 2 });
    await wait(1.0);
    const r = await res;
    audio.sfx('thunder', { gain: 1.2 });
    G.flash(.3);
    fx.lightning(crest, chestOf, { life: .9, width: 1.15, bolts: 4, segments: 14 });
    fx.lightning(() => beast.root.position.clone().add(V(rnd(-6, 6), 46, 0)), chestOf, { life: .9, width: .7 });
    rig.set([3, 11, 30], [13, 11, 0], 40);
    hurtFoe(WEAPONS.thunder.base * critMult(r), r);
    flicker(beast.flash, '#bff0ff', 1.0);
    G.impact(4, .07);
    rig.shake(1.4, 2.5);
    for (let i = 0; i < 5; i++) { fx.sparks(chestOf().add(V(rnd(-3, 3), rnd(-4, 4), 0)), 16, 24, '#bff6ff'); await wait(.14); }
    fx.explosion(chestOf(), 4, 4);
    audio.sfx('boom');
    if (r === 'perfect') { audio.sfx('shing'); await G.tome(.7); }
    if (wasCharging) {
      S.charging = false; S.stunned = true;
      beast.state.jawOpen = 0; beast.mawAura?.kill();
      await wait(.2);
      ov.banner('CHARGE BROKEN!', 'DOLGAR is stunned', { y: .3, size: 110, dur: 1.4 });
      audio.voice('m_nice');
      await wait(1.2);
    }
  }

  async function blaze() {
    update();
    rig.set([-5, 14, 18], [-13, 14, 0], 40);
    vyber.rig.pose(VP.blazeCharge, .35);
    await shout('ブイ・ブレイズ！', 'V BLAZE!', 'r_blaze', 'gold');
    abstract(2, '#ff6a1c', '#a01040', '#ffd23f', 6);
    update();
    const src = () => vyber.chest.localToWorld(V(0, 2.3, 2.9));
    const s = src();
    rig.set([s.x + 9, s.y - 2.5, s.z + 13], [s.x, s.y, s.z], 38);
    rig.move(1.0, [s.x + 6, s.y - 1, s.z + 9], [s.x, s.y + .2, s.z], 36);
    audio.sfx('charge', { rate: 1.2 });
    const orb = fx.aura('glow', src, a => .5 + a * 6, { bias: .03 });
    for (let i = 0; i < 26; i++) {
      const d = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(5, 9));
      fx.sprite('star', s.clone().add(d), { size: rnd(.6, 1.3), life: .5, delay: rnd(0, .6), vel: d.multiplyScalar(-2), grow: .5 });
    }
    await wait(1.0);
    vyber.rig.pose(VP.blaze, .12, ease.out);
    await wait(.08);
    update();
    stageSky();
    rig.set([-4, 14, 50], [1, 11, 0], 36);
    rig.move(1.3, [6, 13, 42], [8, 11, 0], 36);
    audio.sfx('beam', { gain: 1.2 });
    const res = ringAt(1.0, V(-1, 5, 0));
    fx.beam(src, chestOf, { width: 1.7, life: 2.0, travel: 1.0, color: '#ff6a10', color2: '#ffd028' });
    await wait(1.0);
    const r = await res;
    orb.kill();
    const weak = S.scanned ? 1.5 : 1.0;
    hurtFoe(WEAPONS.blaze.base * critMult(r) * weak, r);
    if (S.scanned) ov.banner('WEAK POINT!', '弱点直撃', { y: .2, size: 96, dur: 1.1 });
    flicker(beast.flash, '#ffb040', 1.1);
    beast.state.jawOpen = 1;
    audio.sfx('sizzle', { gain: .8 })?.stop(1);
    audio.sfx('boom');
    G.impact(2, .07);
    for (let i = 0; i < 5; i++) { fx.explosion(chestOf().add(V(rnd(-2.5, 2.5), rnd(-3, 3), 1)), rnd(2.5, 4), 3); rig.shake(.9, 4); audio.sfx('boom', { gain: .5, rate: rnd(.8, 1.3) }); await wait(.19); }
    if (r === 'perfect') { audio.sfx('shing'); await G.tome(.75); }
    beast.state.jawOpen = 0;
  }

  async function analyze() {
    hud.show(false);
    update();
    const t = chestOf();
    rig.set([t.x - 9, t.y + 1, t.z + 19], [t.x, t.y + .6, t.z], 40);
    rig.move(3.4, [t.x - 6, t.y - .5, t.z + 15], [t.x, t.y, t.z], 38);
    audio.sfx('lock');
    const scan = ov.add((x, age) => {
      update();
      const p = G.screenPos(chestOf());
      const px = p.x * W, py = p.y * H;
      x.strokeStyle = 'rgba(90,255,170,.9)'; x.lineWidth = 4;
      for (let i = 0; i < W; i += 90) { x.globalAlpha = .18; x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); }
      for (let i = 0; i < H; i += 90) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); }
      x.globalAlpha = 1;
      const y = (age * 700) % H;
      x.fillStyle = 'rgba(90,255,170,.28)'; x.fillRect(0, y - 40, W, 40);
      const s = lerp(520, 190, ease.out3(clamp(age / 1.2)));
      x.lineWidth = 12;
      for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        x.beginPath(); x.moveTo(px + dx * s, py + dy * (s - 70)); x.lineTo(px + dx * s, py + dy * s); x.lineTo(px + dx * (s - 70), py + dy * s); x.stroke();
      }
      if (age > 1.2) {
        x.setLineDash([18, 12]); x.beginPath(); x.arc(px, py, 120, age * 3, age * 3 + TAU); x.stroke(); x.setLineDash([]);
        if (Math.floor(age * 6) % 2 === 0) heroText(x, '弱点 WEAK POINT', px, py + 270, 72, { colors: ['#eaffea', '#8affc0', '#20d080', '#087050'] });
      }
    }, 0, 2);
    await wait(.6);
    beast.state.jawOpen = .7;
    await ui.say('m_analyze', { top: false });
    scan.remove();
    beast.state.jawOpen = 0;
    S.scanned = true;
    S.guts = Math.min(100, S.guts + 14);
    refresh();
  }

  async function spirit() {
    hud.show(false);
    update();
    rig.set([-4, 5, 24], [-14, 11, 0], 42);
    rig.move(2.0, [-7, 8, 27], [-14, 11.5, 0], 40);
    vyber.rig.pose(VP.charge, .3, ease.back);
    abstract(1, '#ff5a3a', '#4a0a4a', '#ffd23f', 3, Math.PI / 2);
    audio.voice('r_charge');
    audio.sfx('charge');
    const base = vyber.root.position;
    const aura = fx.aura('glow', () => heroChest(), a => 9 + Math.sin(a * 30), { bias: -.004 });
    ov.banner('闘志爆発！', 'FIGHTING SPIRIT', { y: .8, size: 110, dur: 1.6 });
    for (let i = 0; i < 30; i++) {
      fx.sprite('glow', base.clone().add(V(rnd(-6, 6), rnd(0, 6), rnd(-3, 5))), { size: rnd(1.2, 3), life: rnd(.5, .9), delay: rnd(0, 1.1), vel: V(0, rnd(12, 22), 0), grow: .3 });
    }
    rig.shake(.4, 1);
    await wait(1.6);
    aura.kill();
    const heal = Math.min(S.maxHp - S.hp, 800);
    S.hp += heal;
    S.en = Math.min(100, S.en + 45);
    S.guts = Math.min(100, S.guts + 22);
    refresh();
    stageSky();
    if (heal > 0) ov.damage(`+${heal}`, .32, .45, { colors: ['#eaffea', '#8aff9a', '#20c060', '#087040'], size: 90 });
    audio.sfx('sparkle', { gain: .6 });
    await wait(1.15);
  }

  // -------------------------------------------------------------- the finisher
  async function finisher() {
    hud.show(false);
    G.phase = 'finisher';
    audio.stopMusic(.5);
    update();
    rig.set([3, 6, 20], [-14, 14, 0], 40);
    rig.move(3.5, [0, 9, 17], [-14, 14.5, 0], 38, 0, ease.lin);
    vyber.rig.pose(VP.hero, .35, ease.back);
    await ui.say('r_protect', { brows: 'angry' });
    G.preset('storm');
    vyber.rig.pose(VP.swordRaise, .45, ease.out);
    await shout('バイバーソード！', 'VYBER SWORD!', 'r_sword', 'violet');
    // the blade falls from the sky into the raised hand
    update();
    const { fist, muzzle } = vyber.fists.R;
    const hand = () => muzzle.getWorldPosition(V()).add(V(0, .4, 0));
    pipe.scene.add(sword);
    sword.visible = true;
    sword.scale.setScalar(1.25);
    rig.set([3, 4, 36], [-13, 19, 0], 46);
    const from = hand().add(V(0, 40, 0));
    audio.sfx('whoosh', { rate: .6 });
    await tween(.7, k => {
      update();
      sword.position.lerpVectors(from, hand(), k);
      sword.rotation.set(0, k * TAU * 3, 0);
    }, ease.in);
    audio.sfx('shing', { gain: 1.3 }); audio.sfx('thunder', { gain: .9 }); audio.sfx('metal');
    G.flash(.4);
    fist.attach(sword);
    const tip = () => sword.localToWorld(V(0, 11.5, 0));
    fx.lightning(() => tip().add(V(-6, 30, 0)), tip, { life: 1.6, width: .6 });
    fx.lightning(() => tip().add(V(12, 30, -6)), tip, { life: 1.6, width: .4 });
    const glint = fx.sprite('star', tip(), { size: 8, life: .9, grow: 1.5, spin: 2, bias: .02 });
    rig.move(1.2, [1, 8, 40], [-13, 18, 0], 42);
    await wait(.9);

    // pour everything into it
    const meter = ui.meter('必殺パワー  FINAL POWER');
    meter.el.style.left = '30%'; meter.el.style.width = '40%'; meter.el.style.top = '8%';
    const p = ui.prompt('MASH SPACE!', 'pour your spirit into the blade');
    let power = 0;
    const off = input.onPress(c => { if (OK.includes(c)) { power = Math.min(1, power + .075); audio.sfx('gauge', { rate: .8 + power }); rig.shake(.12 + power * .25, 7); } });
    const aura = fx.aura('cyan', () => sword.localToWorld(V(0, 6, 0)), () => 4 + power * 9, { bias: -.002 });
    const hum = audio.sfx('charge', { rate: .55 });
    let t = 0;
    await new Promise(res => { const u = onUpdate(dt => { t += dt; power = clamp(power + dt * .08); meter.set(power); if (t > 4 || power >= 1) { u(); res(); } }); });
    off(); p.remove(); meter.remove(); aura.kill(); hum?.stop(.2);

    await shout('必殺！五閃斬！', 'FINAL BLOW: FIVE-FLASH SLASH!', 'r_final', 'red', { dur: 2.4 });
    await wait(.6);
    audio.music('finisher', { restart: true, loop: false });
    // charge across the battlefield
    abstract(1, '#3a6ae8', '#0a0a3c', '#8af0ff', 5);
    vyber.rig.pose(VP.slashA, .2);
    rig.set([-8, 12, 34], [-4, 10, 0], 40);
    audio.sfx('rocket', { gain: .9 });
    const flame = fx.aura('glow', () => vyber.chest.localToWorld(V(0, 1.5, -3)), 4, { flicker: .4 });
    const lines = fx.streaks(() => vyber.root.position.clone().add(V(0, 11, 0)), V(1, 0, 0), { radius: 10, speed: 120, len: 12, n: 40, inner: .6 });
    await tween(.75, k => {
      vyber.root.position.set(lerp(VHOME.x, BHOME.x - 9, k), 0, lerp(0, 2, k));
      vyber.root.rotation.y = lerp(VRY, Math.PI / 2 - .2, k);
      rig.look.set(vyber.root.position.x + 2, 11, 0);
      rig.pos.set(vyber.root.position.x - 3, 12, 32);
    }, ease.in);
    flame.kill(); lines.kill();

    const cuts = [
      { a: -.75, cam: [[2, 16, 30], [12, 11, 0]], pose: VP.slashA, c: '#fff6a0' },
      { a: .6, cam: [[30, 8, 24], [12, 12, 0]], pose: VP.slashB, c: '#9af6ff' },
      { a: -.1, cam: [[4, 4, 26], [13, 13, 0]], pose: VP.slashA, c: '#ffb0f0' },
      { a: 1.35, cam: [[24, 22, 26], [12, 10, 0]], pose: VP.slashB, c: '#b8ff9a' },
    ];
    for (let i = 0; i < 4; i++) {
      const c = cuts[i];
      abstract(i % 2 ? 3 : 1, i % 2 ? '#c01a4a' : '#1a2a8a', '#06020f', i % 2 ? '#ffd23f' : '#6ae0ff', 6, c.a);
      rig.set(c.cam[0], c.cam[1], 40);
      vyber.root.position.set(BHOME.x - 8 + (i % 2) * 3, 0, 2);
      vyber.rig.pose(i % 2 ? VP.slashA : VP.swordRaise, 0);
      await wait(.12);
      vyber.rig.pose(c.pose, .1, ease.out);
      audio.sfx('slash', { rate: 1 + i * .07 });
      ov.add(slash(c.a, c.c), .32, 3);
      await wait(.1);
      G.impact(2, .05);
      audio.sfx('punch');
      hurtFoe(S.foe * .11, null);
      fx.sparks(chestOf(), 34, 34);
      rig.shake(1.1, 5);
      await wait(.32);
    }
    // the fifth cut: straight through
    stageSky();
    vyber.root.position.set(BHOME.x - 10, 0, 3);
    vyber.rig.pose(VP.swordRaise, .2);
    rig.set([5, 5, 46], [8, 15.5, 0], 44);
    rig.move(1.1, [7, 7, 42], [9, 15, 0], 42, 0, ease.lin);
    audio.sfx('heart');
    const res = ringAt(1.15, V(8, 9, 0), 'FINISH!');
    await wait(1.15);
    const r = await res;
    abstract(3, '#ffffff', '#c01030', '#ffd23f', 8);
    rig.set([14, 12, 46], [14, 11, 0], 38);
    vyber.root.position.set(BHOME.x - 7, 0, 4);
    vyber.rig.pose(VP.slashA, .08, ease.out);
    audio.sfx('slash', { rate: .7, gain: 1.3 }); audio.sfx('shing', { gain: 1.2 });
    await tween(.14, k => vyber.root.position.x = lerp(BHOME.x - 7, BHOME.x + 11, k), ease.out);
    ov.add(slash(-.32, '#ffffff'), .6, 3);
    G.impact(6, .07);
    await wait(.45);
    const final = S.foe;
    S.foe = 0;
    refresh();
    stageSky();
    // back turned on the beast, blade still ringing
    vyber.root.position.set(BHOME.x + 9, 0, 16);
    vyber.root.rotation.y = .42;
    vyber.rig.pose(VP.slashA, 0);
    beast.root.position.set(BHOME.x - 4, 0, -2);
    beast.root.rotation.y = -.35;
    beast.rig.pose(BP.idle, 0);
    rig.set([16, 5, 55], [17, 12, 0], 40);
    audio.stopMusic(.2);
    const blow = final + (r === 'perfect' ? 7777 : r === 'good' ? 5555 : 3333);
    ov.damage(blow, .42, .3, { label: r === 'perfect' ? '会心の一撃！' : '五閃斬！', size: 170 });
    if (r === 'perfect') G.stats.crits++;
    G.stats.maxHit = Math.max(G.stats.maxHit, blow);
    await wait(.35);
    await G.tome(1.8);
  }

  async function dolgarDies() {
    G.phase = 'victory';
    update();
    stageSky();
    rig.move(4.5, [18, 3.5, 49], [17, 12, 0], 40, 0, ease.lin);
    beast.rig.pose(BP.hurt, .25);
    beast.state.jawOpen = 1;
    beast.state.spin = 4;
    audio.sfx('roar', { rate: .7 });
    const boomAt = () => beast.root.position.clone().add(V(rnd(-6, 6), rnd(3, 17), rnd(0, 5)));
    for (let i = 0; i < 6; i++) {
      fx.explosion(boomAt(), rnd(2.5, 4.5), 2);
      audio.sfx('boom', { rate: rnd(.9, 1.4), gain: .7 });
      flicker(beast.flash, i % 2 ? '#ffffff' : '#ff5020', .25);
      rig.shake(.6, 4);
      await wait(.27);
    }
    beast.rig.pose(BP.dying, .6);
    await wait(.55);
    beast.setEyes(false);
    await wait(.35);
    // the big one
    const c = beast.root.position.clone().add(V(0, 9, 1));
    audio.sfx('bigboom', { gain: 1.3 }); audio.sfx('impact');
    G.flash(1.0);
    await wait(.08);
    beast.root.visible = false;
    fx.explosion(c, 15, 14, 1.2);
    fx.shockwave(c, 40, '#fff6c0', .8);
    fx.shockwave(V(c.x, .6, c.z), 50, '#ffb060', .9, true);
    fx.debris(c, 46, ['#74508f', '#7d8f3e', '#eadcae', '#ee8327'], 34, 1.6);
    rig.shake(2.6, 1.6);
    G.impact(2, .08);
    burn(c.clone().setY(1));
    await wait(.9);
    for (let i = 0; i < 4; i++) { fx.explosion(c.clone().add(V(rnd(-8, 8), rnd(-4, 9), rnd(-3, 3))), rnd(5, 8), 4); audio.sfx('boom', { rate: rnd(.6, .9) }); await wait(.3); }
    await wait(.8);
  }

  // -------------------------------------------------------------- enemy moves
  const MOVES = {
    claw: { name: 'CRUSHER CLAW', jp: 'クラッシャー・クロー', dmg: 950, tell: 'Dolgar draws back its great claw!', windup: BP.clawBack },
    whip: { name: 'DRILL WHIP', jp: 'ドリル・ウィップ', dmg: 850, tell: 'The drill arm begins to spin!', windup: BP.whipOut },
    beam: { name: 'EVIL EYE BEAM', jp: '邪眼光線', dmg: 1050, tell: 'Its eye burns bright!', windup: BP.beam },
    hell: { name: 'HELLFIRE', jp: '地獄の炎', dmg: 2100, tell: 'The belly maw erupts with flame!', windup: BP.hellCharge },
  };

  function barrier() {
    update();
    const p = heroChest().add(V(3, 0, 1));
    fx.shockwave(p, 9, '#9af0ff', .5);
    fx.shockwave(p, 6, '#ffffff', .35);
    audio.sfx('clank');
    fx.sparks(p, 26, 24, '#bff6ff');
  }

  async function respond(move) {
    hud.show(true);
    ui.clear; // the HUD stays
    const d = await ui.menu('応戦 RESPOND!', [
      { id: 'guard', name: 'GUARD', jp: 'ガード', desc: 'Brace for it. Always softens the blow; better timing, less harm. EN +8.' },
      { id: 'evade', name: 'EVADE', jp: '回避', desc: 'Leap clear. Good timing: no damage at all. Poor timing: full damage.' },
      { id: 'counter', name: 'COUNTER', jp: 'カウンター', cost: 'EN 10', desc: 'Strike as it strikes. Demands sharp timing, but hurts the enemy.', disabled: S.en < 10 },
    ], { cls: 'respond' });
    if (d === 'counter') S.en -= 10;
    refresh();
    return d;
  }

  async function takeHit(amount, at) {
    const dmg = Math.round(amount * rnd(.93, 1.07));
    S.hp = Math.max(0, S.hp - dmg);
    S.guts = Math.min(100, S.guts + dmg / 90);
    G.stats.taken += dmg;
    refresh();
    update();
    const p = G.screenPos(heroChest());
    ov.damage(dmg, clamp(p.x, .2, .8), clamp(p.y - .08, .2, .7), { colors: ['#ffffff', '#ff9a9a', '#e8202a', '#7a0018'] });
  }

  async function enemyTurn() {
    S.foeTurn++;
    const banner = ui.el('div', 'turnbanner foe');
    hud.show(true);
    if (S.stunned) {
      S.stunned = false;
      banner.innerHTML = '<span>DOLGAR IS STUNNED</span><small>It cannot move!</small>';
      beast.rig.pose(BP.hurt, .3);
      cam('wide', .5);
      await wait(1.5);
      banner.remove();
      beast.rig.pose(BP.idle, .3);
      return;
    }
    let id;
    if (S.charging) id = 'hell';
    else if (S.phase2 && !S.hellWarned) id = 'charge';
    else if (S.phase2 && S.foeTurn % 3 === 0 && !S.final) id = 'charge';
    else id = ['claw', 'beam', 'whip'][(S.foeTurn - 1) % 3];

    if (id === 'charge') {
      S.charging = true; S.hellWarned = true;
      banner.innerHTML = '<span>DOLGAR’S TURN</span><small>Dolgar is gathering hellfire in its belly!</small>';
      update();
      rig.move(.6, [2, 8, 30], [13, 10, 0], 40);
      beast.rig.pose(BP.hellCharge, .5);
      beast.state.jawOpen = 1;
      audio.sfx('charge', { rate: .7 }); audio.sfx('roar', { rate: .8, gain: .6 });
      beast.mawAura = fx.aura('red', () => beast.chest.localToWorld(V(0, 2.1, 3.3)), a => 1.8 + Math.min(1.8, a * 1.6) + Math.sin(a * 24) * .3, { bias: .004, flicker: .12 });
      rig.shake(.3, 1);
      await wait(1.0);
      await ui.say('m_hell');
      banner.remove();
      return;
    }

    const move = MOVES[id];
    banner.innerHTML = `<span>DOLGAR’S TURN</span><small>${move.tell}</small>`;
    update();
    rig.move(.7, ...CAMS.foe.slice(0, 2), CAMS.foe[2]);
    beast.rig.pose(move.windup, .35, ease.out);
    if (id === 'claw') audio.sfx('roar', { rate: 1.2, gain: .6 });
    if (id === 'whip') { beast.state.spin = 4; audio.sfx('engine', { gain: .5, rate: 2 })?.stop?.(.9); }
    if (id === 'beam') audio.sfx('charge', { rate: 1.6, gain: .7 });
    if (id === 'hell') { beast.state.jawOpen = 1; audio.sfx('roar'); rig.shake(.4, 1); }
    ov.banner(move.jp, move.name, { y: .46, size: 100, dur: 1.2, colors: ['#ffd0f0', '#ff6ad0', '#c01a90', '#5a0a60'] });
    await wait(.7);
    vyber.rig.pose(VP.ready, .2);
    const choice = await respond(move);
    banner.remove();

    // set the stage for the exchange
    hud.show(true);
    update();
    const CAM = { claw: [[-6, 13, 46], [-4, 10, 0], 37], whip: [[-2, 14, 54], [0, 10, 0], 37], beam: [[-32, 15, 27], [2, 10, -1], 38], hell: [[-4, 15, 56], [0, 10, 0], 38] }[id];
    rig.move(.35, CAM[0], CAM[1], CAM[2]);
    if (choice === 'guard') { vyber.rig.pose(VP.guard, .25); audio.voice('r_guard'); }
    if (choice === 'evade') vyber.rig.pose(VP.charge, .25);
    if (choice === 'counter') { vyber.rig.pose(VP.windup, .3); }

    const lead = 1.15; // ring closes exactly on impact
    const resP = ring(lead, .5, .46, choice === 'evade' ? 'JUMP!' : choice === 'counter' ? 'STRIKE!' : 'BLOCK!');
    let resolved = null;
    resP.then(r => resolved = r);

    // evasion happens on the press
    let jumped = false;
    const jumpOff = choice === 'evade' ? input.onPress(c => {
      if (!OK.includes(c) || jumped) return;
      jumped = true;
      audio.sfx('rocket', { rate: 1.6, gain: .6 }); audio.voice('r_dodge');
      fx.puff('dust', VHOME.clone().add(V(0, 1, 0)), 8, 5, 4);
      tween(.34, k => vyber.root.position.set(VHOME.x - 5 * k, 14 * ease.out(k), 4 * k), ease.lin);
      vyber.rig.pose(VP.fly, .2);
    }) : null;

    // ---------- the attack animation
    const target = () => heroChest();
    let effects = () => {};
    if (id === 'claw') {
      await wait(.55);
      beast.rig.pose(BP.clawBack, .2);
      audio.sfx('whoosh', { rate: .8 });
      fx.puff('dust', BHOME.clone().add(V(0, 1, 0)), 8, 5, 4);
      await tween(.45, k => { beast.root.position.set(lerp(BHOME.x, -1.5, k), Math.sin(k * Math.PI) * 6, lerp(0, 2, k)); }, ease.in);
      beast.rig.pose(BP.clawStrike, .13, ease.out);
      await wait(lead - 1.0);
    } else if (id === 'whip') {
      await wait(.45);
      audio.sfx('whoosh');
      const stretch = 3.6;
      const ext = { ...BP.whipOut };
      for (let i = 0; i < 5; i++) ext['whip' + i] = [0, 0, 0, 0, i ? -stretch : -.8, 0];
      await tween(.25, k => { beast.root.position.x = lerp(BHOME.x, 4, k); }, ease.in);
      await beast.rig.pose(ext, lead - .7, ease.in);
    } else if (id === 'beam') {
      await wait(lead - .45);
      update();
      const eye = () => beast.eye.getWorldPosition(V()).add(V(-.4, 0, .2));
      const goal = heroChest();
      audio.sfx('beam');
      fx.aura('red', eye, 6, { life: .9 });
      fx.beam(eye, () => goal, { width: .85, color: '#ff1a48', color2: '#ff9a30', life: 1.0, travel: .45, over: jumped || choice === 'evade' ? 1.5 : 1 });
      await wait(.45);
    } else {
      await wait(lead - .65);
      update();
      const maw = () => beast.chest.localToWorld(V(0, 2.1, 3.0));
      const goal = heroChest();
      audio.sfx('beam', { rate: .6, gain: 1.2 }); audio.sfx('rocket', { rate: .6 });
      beast.mawAura?.kill();
      fx.beam(maw, () => goal, { width: 3.4, color: '#e8201c', color2: '#ff8a1c', core: '#ffd23f', life: 1.5, travel: .65, bands: 60, over: 1.25 });
      for (let i = 0; i < 16; i++) fx.sprite('blast', maw(), { size: rnd(4, 7), life: .7, delay: i * .045, grow: 1.6, vel: goal.clone().sub(maw()).multiplyScalar(rnd(1.3, 1.6)), add: false });
      await wait(.65);
    }
    const r = resolved || await resP;
    jumpOff?.();
    if (r === 'perfect') G.stats.perfects++;
    update();

    // ---------- resolution
    if (choice === 'guard') {
      const m = r === 'perfect' ? .18 : r === 'good' ? .34 : .58;
      S.en = Math.min(100, S.en + 8);
      S.guts = Math.min(100, S.guts + 10);
      barrier();
      rig.shake(.8, 5);
      audio.sfx('impact', { gain: .7 });
      fx.explosion(heroChest().add(V(4, 0, 2)), 2.6, 2);
      tween(.35, k => vyber.root.position.x = VHOME.x - Math.sin(k * Math.PI / 2) * (r === 'miss' ? 4 : 1.8), ease.out);
      flicker(vyber.flash, '#bfeaff', .3);
      await takeHit(move.dmg * m, id);
      if (r === 'perfect') ov.banner('鉄壁！', 'PERFECT GUARD', { y: .22, size: 100, dur: 1 });
      await wait(1.0);
    } else if (choice === 'evade') {
      if (r !== 'miss') {
        if (!jumped) { vyber.root.position.y = 14; }
        const miss = VHOME.clone().add(V(1, 3, 0));
        if (id === 'claw') { fx.puff('dust', miss, 12, 7, 5); audio.sfx('boom'); }
        else { fx.explosion(miss.add(V(-6, 0, -4)), 5, 5); audio.sfx('boom'); }
        rig.shake(.7, 4);
        S.guts = Math.min(100, S.guts + 12);
        ov.banner('回避！', 'EVADED', { y: .2, size: 110, dur: 1 });
        await wait(.6);
        audio.sfx('whoosh', { rate: .7 });
        const p0 = vyber.root.position.clone();
        await tween(.45, k => vyber.root.position.lerpVectors(p0, VHOME, k), ease.in);
        fx.puff('dust', VHOME.clone().add(V(0, 1, 0)), 10, 6, 5);
        audio.sfx('punch'); rig.shake(.5, 5);
        vyber.rig.pose(VP.ready, .25);
        await wait(.4);
      } else {
        vyber.root.position.copy(VHOME);
        await crash(move);
      }
    } else {
      if (r === 'miss') await crash(move, 1.15);
      else {
        audio.voice('r_counter');
        const perfect = r === 'perfect';
        rig.set([-14, 11, 32], [0, 11, 0], 40);
        const p0 = beast.root.position.clone();
        const to = V(p0.x - 7, 0, 1);
        abstract(3, '#ffb414', '#8a0a2c', '#fff6b0', 5);
        vyber.rig.pose(VP.punch, .12, ease.out);
        await tween(.16, k => { vyber.root.position.x = lerp(VHOME.x, to.x, k); vyber.root.position.z = k; }, ease.in);
        update();
        const hit = chestOf().add(V(-3, 0, 0));
        stageSky();
        audio.sfx('impact');
        fx.explosion(hit, 4.5, 4); fx.sparks(hit, 36, 34);
        G.impact(perfect ? 4 : 2, .065);
        rig.shake(1.5, 4);
        hurtFoe(perfect ? 1150 : 700, perfect ? 'perfect' : 'good');
        if (!perfect) await takeHit(move.dmg * .4, id);
        ov.banner('カウンター！', perfect ? 'PERFECT COUNTER' : 'COUNTER', { y: .2, size: 110, dur: 1.1 });
        const b0 = beast.root.position.clone();
        tween(.45, k => beast.root.position.lerpVectors(b0, BHOME.clone().add(V(3, 0, 0)), k), ease.out);
        if (perfect) await G.tome(.7);
        await wait(.8);
      }
    }
    S.charging = false;
    beast.state.jawOpen = 0; beast.state.spin = 1;
    beast.mawAura?.kill();
    settle(.35);
    await wait(.35);
  }

  async function crash(move, mult = 1) {
    audio.sfx('impact'); audio.sfx('boom');
    audio.voice(move.dmg > 1500 ? 'r_hit' : 'r_hit2');
    G.impact(2, .07);
    G.red(.7);
    rig.shake(1.8, 3);
    fx.explosion(heroChest().add(V(1, 0, 2)), move.dmg > 1500 ? 8 : 5, 5);
    fx.sparks(heroChest(), 34, 28);
    vyber.rig.pose(VP.hurt, .1, ease.out);
    flicker(vyber.flash, '#ff6040', .5);
    const x0 = vyber.root.position.x;
    tween(.5, k => vyber.root.position.x = x0 - 5 * k, ease.out);
    await takeHit(move.dmg * mult);
    city.smash(4, 1) && fx.debris(V(-30, 3, 4), 8);
    ov.faceInset('ren', { eyes: 'narrow', mouth: -1, sweat: true }, 1.5, 'left');
    await wait(1.4);
  }

  // -------------------------------------------------------------- story beats
  async function powerUp() {
    S.phase2 = true;
    hud.show(false);
    audio.stopMusic(.6);
    ov.faceInset('zagrus', {}, 4.4, 'right');
    await ui.say('z_hell', { noFace: true });
    update();
    rig.set([2, 4, 28], [14, 13, 0], 44);
    rig.move(2.4, [6, 7, 32], [14, 12, 0], 40);
    G.preset('storm');
    G.flash(.4);
    audio.sfx('thunder');
    fx.lightning(() => V(26, 60, -20), () => V(22, 0, -18), { life: .6, width: .9 });
    beast.rig.pose(BP.roar, .35, ease.back);
    beast.state.jawOpen = 1; beast.state.spin = 4;
    audio.sfx('roar', { gain: 1.3, rate: .85 });
    const aura = fx.aura('red', () => beast.chest.localToWorld(V(0, 3, -2)), a => 20 + Math.sin(a * 30) * 1.5, { bias: -.005 });
    ov.focusLines(2.0, { color: '#2a0410', inner: 500 });
    ov.banner('魔獣覚醒', 'DOLGAR UNLEASHED', { y: .8, size: 120, dur: 2.0, colors: ['#ffe0d0', '#ff7a5a', '#d81830', '#5a0410'] });
    rig.shake(.9, .8);
    burn(V(30, 1, -16)); burn(V(-24, 1, -18));
    city.smash(3, -1); fx.explosion(V(27, 6, -12), 5, 5); audio.sfx('boom');
    await wait(2.1);
    aura.kill();
    beast.state.jawOpen = 0; beast.state.spin = 1;
    beast.rig.pose(BP.idle, .4);
    audio.music('battle', { restart: true });
  }

  async function unlockFinal() {
    S.final = true;
    S.guts = 100;
    refresh();
    hud.show(false);
    update();
    rig.set([-6, 12, 28], [-13, 12, 0], 40);
    vyber.rig.pose(VP.hero, .4);
    await ui.say('m_now');
    audio.sfx('sparkle');
    ov.banner('必殺技解禁！', 'FINAL WEAPON UNLOCKED', { y: .34, size: 130, dur: 1.8 });
    G.flash(.4);
    await wait(1.7);
    vyber.rig.pose(VP.ready, .3);
  }

  async function revive() {
    S.revived = true;
    hud.show(false);
    audio.stopMusic(.5);
    update();
    vyber.rig.pose(VP.kneel, .6);
    vyber.setEyes(false);
    rig.move(1.0, [-4, 5, 30], [-14, 8, 0], 40);
    audio.sfx('heart'); await wait(.9); audio.sfx('heart'); await wait(.9);
    ov.faceInset('ren', { eyes: 'closed', mouth: 0, sweat: true }, 1.6, 'left');
    await wait(1.5);
    await ui.say('r_notyet', { sweat: true });
    vyber.setEyes(true);
    audio.sfx('shing', { gain: 1.2 }); audio.sfx('charge');
    G.flash(.5);
    vyber.rig.pose(VP.vpose, .35, ease.back);
    fx.aura('glow', () => heroChest(), 14, { life: 1.4, bias: -.004 });
    ov.focusLines(1.2, { color: '#7a1010' });
    S.hp = Math.round(S.maxHp * .55); S.en = 100; S.guts = 100;
    refresh();
    await wait(1.3);
    audio.music('battle', { restart: true });
    settle();
  }

  async function gameOver() {
    hud.show(false);
    audio.stopMusic(1);
    update();
    vyber.rig.pose(VP.kneel, .8);
    vyber.setEyes(false);
    rig.move(2, [-2, 6, 40], [-12, 8, 0], 36);
    await wait(2);
    await G.fadeOut(.8);
    G.pipe.fx.uFade.value = .75;
    ov.banner('立て、レン！', 'GET UP, REN!', { dur: 2.4, size: 140 });
    await wait(2.2);
    const p = ui.prompt('PRESS SPACE TO FIGHT AGAIN', 'the city is counting on you', 'mid');
    await waitPress(OK);
    p.remove();
  }

  // -------------------------------------------------------------- the loop
  let analysedOnce = false, hintGiven = false;
  for (;;) {
    // ----- player turn
    S.turn++;
    G.stats.turns = S.turn;
    G.phase = 'menu';
    stageSky();
    settle(.3);
    hud.show(true);
    cam('player', .6);
    const banner = ui.el('div', 'turnbanner hero', `<span>YOUR TURN</span>${!hintGiven ? '<small>Choose with ↑ ↓ and Space. In attacks, press Space as the ring closes!</small>' : ''}`);
    hintGiven = true;
    const items = Object.entries(WEAPONS).map(([id, w]) => ({ id, name: w.name, jp: w.jp, cost: `EN ${w.cost}`, desc: w.desc, disabled: S.en < w.cost }));
    items.push({ id: 'analyze', name: 'ANALYZE', jp: '分析', desc: analysedOnce ? 'Weak point already found: the belly maw, to heat.' : 'Have the Professor scan Dolgar for a weak point.', disabled: analysedOnce });
    items.push({ id: 'spirit', name: 'FIGHTING SPIRIT', jp: '闘志', desc: 'EN +45, repair 800 HP, and raise 根性 — guts strengthen every blow.' });
    if (S.final) items.unshift({ id: 'final', name: '★ FIVE-FLASH SLASH', jp: '必殺・五閃斬', cls: 'final', desc: 'The Vyber Sword. Everything you have, in five cuts.' });
    const pick = await ui.menu('コマンド COMMAND', items, { initial: S.final ? 'final' : S.charging ? 'thunder' : 'knuckle' });
    banner.remove();
    G.phase = 'acting';

    if (pick === 'final') {
      await finisher();
      await dolgarDies();
      cleanup();
      return 'win';
    }
    if (WEAPONS[pick]) S.en = Math.max(0, S.en - WEAPONS[pick].cost);
    refresh();
    await ({ knuckle, boomerang, thunder, blaze, analyze, spirit })[pick]();
    if (pick === 'analyze') analysedOnce = true;
    if (WEAPONS[pick]) {
      await wait(.45);
      if (Math.random() < .35 && !S.charging) { audio.voice('m_careful'); }
    }
    settle(.35);
    refresh();
    stageSky();
    S.en = Math.min(100, S.en + 6);

    // ----- beats
    if (!S.phase2 && S.foe <= S.maxFoe * .62) await powerUp();
    else if (S.phase2 && !S.final && S.foe <= S.maxFoe * (S.guts >= 100 ? .45 : .34)) await unlockFinal();

    // ----- enemy turn
    G.phase = 'foe';
    stageSky();
    await enemyTurn();
    if (S.hp <= 0) {
      if (!S.revived) await revive();
      else { await gameOver(); cleanup(); return 'retry'; }
    }
    S.en = Math.min(100, S.en + 6);
    refresh();
  }
}
