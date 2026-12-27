// The launch sequence: dive, chute, change, ignition, flight, rising, docking.
import * as THREE from 'three';
import { wait, tween, ease, waitPress, input, onUpdate, clock, rnd, lerp, clamp, TAU } from '../engine/core.js';
import { PORTRAITS } from '../art/portraits.js';
import { VP } from '../models/vyber.js';
import { RP } from '../models/ren.js';
import { part, ext, tagId } from '../engine/geo.js';
import { glowMat, toon } from '../engine/toon.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const OK = ['Space', 'Enter', 'Click'];

/** per-frame loop that resolves when fn returns true */
function loop(fn) {
  return new Promise(res => {
    const off = onUpdate((dt, t) => { if (fn(dt, t)) { off(); res(); } });
  });
}
/** non-blocking radio chatter with a small subtitle */
function radio(G, id) {
  const line = G.audio.lines[id];
  const dur = G.audio.voice(id);
  const box = G.ui.el('div', `dialog top ${line.who}`, `<div class="body"><div class="name">${line.who === 'mikage' ? 'PROF. MIKAGE' : 'REN'}</div><div class="en" style="min-height:0">${line.en}</div></div>`);
  box.style.minHeight = '0'; box.style.left = '18%'; box.style.right = '18%';
  wait(dur + .7).then(() => box.remove());
  return dur;
}

export async function launch(G, from) {
  G.spirit = 0;
  const start = ['chute', 'cockpit', 'flight', 'dock'].indexOf(from);
  if (start <= 0) await chuteRun(G);
  if (start <= 1) await ignition(G);
  if (start <= 2) await flight(G);
  if (start <= 2) await rise(G);
  await docking(G);
  await eyecatch(G);
}

// ================================================================ the chute
async function chuteRun(G) {
  const { rig, ov, ui, audio, actors, sets, fx, pipe } = G;
  const { ren } = actors;
  const chute = sets.chute;
  G.phase = 'dive';
  G.stage('chute', 'chute', 'ren');
  G.backdrop(5, '#1c1040', '#05030c', '#4a2a80');
  ren.setSuit(false);
  ren.rig.pose(RP.stand, 0);
  ren.scarfState.wind = .25; ren.scarfState.up = -.2;

  const steer = { s: 9, a: 0, va: 0 };
  const basis = new THREE.Matrix4();
  const placeRen = (lift = .1) => {
    const f = chute.at(steer.s, steer.a, chute.R - lift);
    const up = f.down.clone().negate();
    const side = new THREE.Vector3().crossVectors(up, f.t).normalize();
    basis.makeBasis(side, up, f.t);
    ren.root.position.copy(f.pos);
    ren.root.quaternion.setFromRotationMatrix(basis);
    ren.root.rotateZ(clamp(-steer.va * .22, -.5, .5));
  };
  const upv = V();
  const chase = (back = 7, ahead = 6) => {
    const c = chute.at(steer.s - back, steer.a * .7, -.4);
    const l = chute.at(steer.s + ahead, steer.a * .6, 3.0);
    rig.pos.copy(c.pos); rig.look.copy(l.pos);
    upv.copy(c.down).negate();
    rig.upVec = upv; rig.fov = 56;
  };
  placeRen(); chase(8, 7);
  G.fadeIn(.35);
  audio.sfx('gate', { gain: .8 });
  const p = ui.prompt('PRESS SPACE — DIVE!', 'into the pilot chute');
  await waitPress(OK, 9);
  p.remove();

  // jump
  audio.voice('r_tou');
  audio.sfx('whoosh');
  ren.rig.pose(RP.dive, .22, ease.out);
  ren.scarfState.wind = 1; ren.scarfState.up = .4;
  const s0 = steer.s;
  await tween(.6, k => {
    steer.s = s0 + k * 9;
    placeRen(.1 + Math.sin(k * Math.PI) * 2.3);
    chase();
  }, ease.lin);
  audio.sfx('punch', { gain: .5 });
  rig.shake(.4, 5);
  ren.rig.pose(RP.slide, .2);
  ov.banner('シューター・ダイブ！', 'PILOT CHUTE', { y: .78, size: 100, dur: 1.4 });
  audio.music('launch', { restart: true });
  const rush = audio.sfx('slide', { loop: true, gain: .45, fadeIn: .3 });

  // stars of fighting spirit
  const starGeo = () => ext(Array.from({ length: 10 }, (_, i) => {
    const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .36 : .85;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }), .24, .06);
  const starMat = glowMat('#ffe23a', .75);
  const stars = [];
  const lanes = [0, .1, .55, .9, .5, 0, -.55, -.95, -.9, -.4, .3, .85, 1.1, .5, -.3, -.8, -.45, .1, .55, .15, -.2, 0, .4, 0];
  const first = 30, last = chute.length - 24;
  lanes.forEach((a, i) => {
    const s = first + (last - first) * i / (lanes.length - 1);
    const f = chute.at(s, a, chute.R - 1.35);
    const m = part(pipe.scene, starGeo(), starMat, f.pos.toArray());
    m.userData = { s, a, up: f.down.clone().negate(), t: f.t };
    stars.push(m);
  });

  const meter = ui.el('div', 'counter', 'FIGHTING SPIRIT 闘志<b>0</b>');
  let hint = ui.hint('<kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> steer — collect the spirit stars');
  radio(G, 'm_chute');

  const speed = 16.5;
  let changed = false, changing = false, streakT = 0;
  const lines = fx.streaks(() => chute.at(steer.s + 6, 0, 0).pos, chute.at(steer.s, 0, 0).t, { radius: 4.2, speed: 60, len: 4, n: 26, inner: .7, thick: .03, opacity: .5 });
  await loop(dt => {
    if (changing) return false;
    const ax = input.axisX();
    steer.va = lerp(steer.va, ax * 2.3, 1 - Math.exp(-dt * 8));
    steer.a = clamp(steer.a + steer.va * dt, -1.35, 1.35);
    steer.s += speed * dt;
    placeRen();
    chase();
    rig.shake(.05, 8);
    lines.obj.position.set(0, 0, 0);
    for (const m of stars) {
      if (!m.visible) continue;
      const u = m.userData;
      m.up.copy(u.up);
      m.lookAt(m.position.clone().sub(u.t));
      m.rotateY(clock.t * 3.5);
      if (Math.abs(u.s - steer.s - 1) < 1.3 && Math.abs(u.a - steer.a) < .34) {
        m.visible = false;
        G.spirit++;
        meter.querySelector('b').textContent = G.spirit;
        audio.sfx('star', { rate: 1 + (G.spirit % 8) * .04, gain: .8 });
        fx.sprite('star', m.position, { size: 3.4, life: .35, grow: 1.6 });
      }
    }
    streakT += dt;
    if (!changed && steer.s > chute.length * .52) {
      changed = true; changing = true;
      transform().then(() => { changing = false; });
    }
    return steer.s >= chute.length - 8;
  });

  async function transform() {
    hint.remove();
    const keep = { pos: ren.root.position.clone(), q: ren.root.quaternion.clone() };
    chute.root.visible = false;
    stars.forEach(m => m.userData.was = m.visible);
    stars.forEach(m => m.visible = false);
    fx.clear();
    rig.upVec = null; rig.roll = 0;
    ren.root.position.set(0, -1.9, 0);
    ren.root.quaternion.identity();
    ren.rig.pose(RP.change, .3, ease.back);
    ren.scarfState.wind = .5; ren.scarfState.up = .5;
    G.backdrop(2, '#ff5a8a', '#6a2ad0', '#ffe46a', 5);
    G.focus(.5, .52);
    rush.g.gain.value = .1;
    audio.sfx('sparkle');
    audio.voice('r_change');
    G.flash(.4);
    rig.set([0, .4, 10], [0, .3, 0], 40);
    rig.move(1.0, [0, -.4, 7], [0, .2, 0], 40);
    ov.banner('チェンジ！', 'CHANGE — PILOT SUIT', { y: .83, size: 140, dur: 2.2 });
    await tween(1.0, k => ren.root.rotation.y = k * TAU * 2, ease.io);
    for (let i = 0; i < 12; i++) {
      // a ring of glints around the face, never over it
      const a = i / 12 * TAU, d = rnd(1.35, 2.1);
      fx.sprite('star', V(Math.cos(a) * d, 1.5 + Math.sin(a) * d * .8, rnd(-.5, .5)), { size: rnd(.35, .9), life: rnd(.4, .8), grow: 1.4, delay: rnd(0, .4) });
    }
    G.flash(.5);
    audio.sfx('shing');
    ren.setSuit(true);
    // the helmet snaps on: a hand-drawn close-up, eyes shut, then open
    const face = ov.add((x, age) => {
      const W = 1440, H = 1080, open = age > .5;
      x.fillStyle = open ? '#e8323a' : '#2a1a8a'; x.fillRect(0, 0, W, H);
      x.translate(W / 2, H * .46);
      const spin = Math.floor(age * 12) * .035;
      for (let i = 0; i < 28; i++) {
        const q = spin + i / 28 * TAU;
        x.fillStyle = open ? (i % 2 ? '#ffd23f' : '#ff8a2a') : (i % 2 ? '#4a6af0' : '#8ae8ff');
        x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(q) * 1300, Math.sin(q) * 1300); x.lineTo(Math.cos(q + .07) * 1300, Math.sin(q + .07) * 1300); x.fill();
      }
      const sc = 1.22 + ease.out3(Math.min(1, age * 2)) * .1 + (open ? .08 : 0);
      x.scale(sc, sc); x.translate(-505, -500);
      PORTRAITS.ren(x, { frame: Math.floor(age * 8), helmet: true, eyes: open ? 'narrow' : 'closed', mouth: open ? -1 : 0, brows: open ? 'angry' : 'calm' });
    }, .98, 1);
    await wait(.5);
    audio.sfx('clank', { gain: .6 });
    ov.focusLines(.45, { color: '#3a0c50' });
    await wait(.5);
    face.remove();
    ren.root.rotation.y = 0;
    rig.set([3.5, -.6, 7.5], [0, .5, 0], 38);
    ren.rig.pose(RP.fly, .2, ease.out);
    await wait(.45);
    chute.root.visible = true;
    stars.forEach(m => m.visible = m.userData.was);
    ren.root.position.copy(keep.pos); ren.root.quaternion.copy(keep.q);
    ren.rig.pose(RP.slide, 0);
    ren.scarfState.wind = 1;
    G.backdrop(5, '#1c1040', '#05030c', '#4a2a80');
    G.flash(.3);
    rush.g.gain.value = .45;
    placeRen(); chase();
    const l2 = fx.streaks(() => chute.at(steer.s + 6, 0, 0).pos, chute.at(steer.s, 0, 0).t, { radius: 4.2, speed: 60, len: 4, n: 26, inner: .7, thick: .03, opacity: .5 });
    lines.obj = l2.obj;
    hint = ui.hint('<kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> steer — collect the spirit stars');
  }

  // out of the bottom of the chute
  rush.stop(.4);
  audio.sfx('whoosh', { rate: .7 });
  G.flash(.6);
  await wait(.15);
  stars.forEach(m => { pipe.scene.remove(m); m.geometry.dispose(); });
  meter.remove(); ui.clear();
  rig.upVec = null;
}

// ================================================================ ignition
async function ignition(G) {
  const { rig, ov, ui, audio, actors, sets, fx, pipe } = G;
  const { ren, hawk, doors } = actors;
  const cockpit = sets.cockpit;
  G.phase = 'hangar';
  audio.music('launch');

  // Ren drops into the waiting jet
  G.stage('tunnel', 'tunnel', 'hawk', 'ren', 'doors');
  ren.setSuit(true);
  doors.position.set(0, 0, -30);
  doors.userData.open(0);
  hawk.scale.setScalar(1.9);
  hawk.userData.setWings(0);
  hawk.position.set(0, -3.4, -8);
  hawk.rotation.set(0, Math.PI - .5, 0);
  rig.set([9.5, 1.5, 3.5], [0, -2.2, -7], 42);
  rig.move(2.2, [7.5, -.2, 1], [-.5, -2.4, -8], 42);
  G.fadeIn(.2);
  ren.rig.pose(RP.dive, 0);
  ren.scarfState.wind = 1; ren.scarfState.up = .9;
  audio.sfx('whoosh');
  await tween(1.0, k => {
    ren.root.position.set(lerp(3.5, -.5, k), lerp(5.5, -3.3, k) + Math.sin(k * Math.PI) * 1.4, lerp(-2, -7.2, k));
    ren.root.rotation.set(k * .5, Math.PI - .5, 0);
    ren.root.scale.setScalar(k > .82 ? 1 - (k - .82) * 4.4 : 1);
  }, ease.in);
  ren.root.visible = false;
  ren.root.scale.setScalar(1);
  audio.sfx('metal'); audio.sfx('clank');
  rig.shake(.35, 6);
  fx.shockwave(hawk.position.clone().add(V(0, 1.2, .6)), 4, '#bff4ff', .4);
  fx.sparks(hawk.position.clone().add(V(0, 1.2, .6)), 24, 14);
  await wait(1.0);
  await G.fadeOut(.15);

  // ---------------- cockpit
  G.phase = 'ignite';
  G.stage('tunnel', 'tunnel', 'cockpit', 'doors');
  doors.position.set(0, 0, -34);
  doors.userData.open(0);
  cockpit.state.charge = 0; cockpit.state.warn = 0;
  rig.set([0, 0, 0], [0, -.95, -4.4], 54);
  rig.hand = .008;
  G.fadeIn(.25);
  ov.banner('バイバーホーク', 'VYBER HAWK — COCKPIT', { y: .2, size: 96, dur: 1.5 });
  await wait(.7);

  // pump the photon engine
  const p = ui.prompt('MASH SPACE!', 'charge the photon engine', 'high');
  const meter = ui.meter('光子力 PHOTON ENGINE', 'cyan');
  meter.el.style.left = '30%'; meter.el.style.width = '40%'; meter.el.style.top = '22%';
  let charge = 0, idle = 0;
  const hum = audio.sfx('engine', { loop: true, gain: .15, rate: .5 });
  const off = input.onPress(c => {
    if (!OK.includes(c) || charge >= 1) return;
    charge += .085; idle = 0;
    audio.sfx('gauge', { rate: .7 + charge });
    rig.shake(.015 + charge * .02, 8);
  });
  let t = 0;
  await loop(dt => {
    t += dt; idle += dt;
    charge = Math.max(0, charge - (charge < 1 ? dt * .06 : 0));
    if (t > 7) charge += dt * .25; // never leave a pilot stuck
    cockpit.state.charge = clamp(charge);
    meter.set(charge);
    hum.src.playbackRate.value = .5 + charge * .8;
    hum.g.gain.value = .15 + charge * .3;
    if (charge > .5) rig.shake(.008, 8);
    return charge >= 1;
  });
  off(); p.remove(); meter.remove();
  audio.sfx('select');
  G.spirit += t < 5 ? 3 : 1;
  ov.cutIn('エンジン点火！', 'ENGINES — IGNITE!', { scheme: 'blue', dur: 1.5 });
  audio.voice('r_ignite');
  audio.sfx('rocket', { gain: .9 });
  await wait(1.55);
  rig.shake(.08, 1.2);

  // the gate
  G.phase = 'gate';
  radio(G, 'm_gate');
  await wait(.5);
  audio.sfx('gate', { gain: 1 });
  cockpit.state.warn = 1;
  await tween(1.8, k => { doors.userData.open(k); rig.shake(.015, 6); }, ease.io);
  const p2 = ui.prompt('PRESS SPACE — LAUNCH!', '', 'high');
  await waitPress([...OK, 'ArrowUp', 'KeyW'], 5);
  p2.remove();

  ov.cutIn('ホーク発進！', 'VYBER HAWK, LAUNCH!', { scheme: 'red', dur: 1.8 });
  audio.voice('r_hawk');
  await wait(1.75);
  G.phase = 'rush';
  audio.sfx('rocket', { gain: 1.2 }); audio.sfx('bigboom', { gain: .5 });
  hum.g.gain.value = .6; hum.src.playbackRate.value = 1.7;
  const lines = fx.streaks(() => rig.pos.clone().add(V(0, 0, -20)), V(0, 0, 1), { radius: 8, speed: 260, len: 16, n: 70, inner: .55, thick: .05, opacity: .7 });
  ov.focusLines(2.9, { color: '#ffffff', alpha: .5, inner: 560, n: 70 });
  let cz = 0;
  await tween(2.9, k => {
    cz = -398 * k;
    rig.pos.set(Math.sin(clock.t * 23) * .02, Math.sin(clock.t * 31) * .02, cz);
    rig.look.set(0, -.6, cz - 4.4);
    rig.fov = 54 + k * 26;
    pipe.fx.uSmear.value = .05 * k;
  }, ease.in);
  lines.kill();
  hum.stop(1.2);
  G.flash(.7);
  await wait(.12);
  pipe.fx.uSmear.value = 0;
  ui.clear();
}

// ================================================================ flight
async function flight(G) {
  const { rig, ov, ui, audio, actors, sets, fx, pipe } = G;
  const { hawk, saucers } = actors;
  G.phase = 'flight';
  G.stage('day', 'sea', 'hawk');
  G.flash(.6);
  audio.music('launch');
  const eng = audio.sfx('engine', { loop: true, gain: .3, rate: 1.25 });
  hawk.userData.setWings(0);
  const h = { x: 0, y: 0, z: 0, vx: 0, vy: 0 };
  const speed = 50;
  hawk.position.set(0, 0, 0);
  const nozzle = i => hawk.localToWorld(hawk.userData.nozzles[i].clone());
  fx.aura('red', () => nozzle(0), .8, { flicker: .6, bias: 0 });
  fx.aura('red', () => nozzle(1), .8, { flicker: .6, bias: 0 });
  fx.streaks(() => V(h.x, h.y, h.z - 12), V(0, 0, 1), { radius: 14, speed: 70, len: 7, n: 40, inner: .55, thick: .035, opacity: .4 });

  const ringMat = glowMat('#ffd83a', .6);
  const rings = [];
  const ringSpots = [[0, 0], [5, 2], [-4, 3], [-6, -2], [1, -3], [6, 0], [2, 4], [-5, 1], [0, 0]];
  ringSpots.forEach(([x, y], i) => {
    const m = new THREE.Mesh(tagId(new THREE.TorusGeometry(2.7, .34, 8, 40).toNonIndexed()), ringMat);
    m.position.set(x, y, -90 - i * 90);
    pipe.scene.add(m);
    rings.push(m);
  });

  const meter = ui.el('div', 'counter', `FIGHTING SPIRIT 闘志<b>${G.spirit}</b>`);
  const addSpirit = n => { G.spirit += n; meter.querySelector('b').textContent = G.spirit; };
  const hint = ui.hint('<kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> fly through the rings &nbsp; <kbd>Space</kbd> fire');
  ov.banner('大空へ！', 'TO THE SKY', { y: .2, size: 110, dur: 1.4 });

  const foes = saucers.slice(0, 7).map((s, i) => ({ s, alive: false, spawned: false, at: 110 + i * 105 + (i > 3 ? 20 : 0), i, cool: 1 }));
  const shots = [], lasers = [];
  const boltGeo = new THREE.BoxGeometry(.22, .22, 3.6);
  const shotMat = fx.flatMat('#8ff6ff', 1.2), laserMat = fx.flatMat('#ff3050', 1.2);
  let cool = 0;
  const fire = () => {
    if (cool > 0) return;
    cool = .17;
    audio.sfx('laser', { rate: 1.5, gain: .6 });
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(boltGeo.clone(), shotMat);
      m.position.set(h.x + s * 1.5, h.y - .1, h.z - 2);
      pipe.fxScene.add(m);
      // gentle aim assist toward a saucer roughly ahead
      let best = null, bd = 9;
      for (const f of foes) if (f.alive) { const d = Math.hypot(f.s.position.x - h.x, f.s.position.y - h.y); if (f.s.position.z < h.z - 6 && d < bd) { bd = d; best = f; } }
      shots.push({ m, target: best, life: .9, side: s });
    }
  };
  const offFire = input.onPress(c => { if (OK.includes(c)) fire(); });
  let warned = false, t = 0;
  const END = -930;
  await loop(dt => {
    t += dt; cool -= dt;
    if (input.down.has('Space') || input.mouse.down) fire();
    const ax = input.axisX(), ay = input.axisY();
    h.vx = lerp(h.vx, ax * 13, 1 - Math.exp(-dt * 7));
    h.vy = lerp(h.vy, ay * 10, 1 - Math.exp(-dt * 7));
    h.x = clamp(h.x + h.vx * dt, -9, 9);
    h.y = clamp(h.y + h.vy * dt, -6, 7.5);
    h.z -= speed * dt;
    hawk.position.set(h.x, h.y + Math.sin(t * 5) * .08, h.z);
    hawk.rotation.set(h.vy * .022, Math.PI - h.vx * .012, h.vx * .05, 'YXZ');
    rig.pos.set(h.x * .72, h.y * .72 + 3.4, h.z + 12.5);
    rig.look.set(h.x * .9, h.y * .9 + .4, h.z - 16);
    rig.fov = 50; rig.roll = -h.vx * .008;

    for (const r of rings) {
      r.rotation.z = t * 1.2;
      if (r.visible && h.z <= r.position.z + .5) {
        if (Math.hypot(h.x - r.position.x, h.y - r.position.y) < 3.2) {
          addSpirit(1);
          audio.sfx('star');
          fx.shockwave(r.position, 5.5, '#fff0a0', .4);
          fx.sprite('star', hawk.position, { size: 5, life: .35, grow: 1.5 });
          r.visible = false;
        } else if (h.z < r.position.z - 3) r.visible = false;
      }
    }

    for (const f of foes) {
      if (!f.spawned && -h.z > f.at) {
        f.spawned = true; f.alive = true; f.s.visible = true;
        f.x = ((f.i * 7) % 11) - 5; f.y = ((f.i * 5) % 7) - 2;
        f.s.position.set(f.x * 3, f.y + 10, h.z - 125);
        f.s.scale.setScalar(.95);
        if (!warned) { warned = true; radio(G, 'm_ufo'); audio.sfx('alarm', { gain: .25 }).stop(1.2); }
      }
      if (!f.alive) continue;
      const p = f.s.position;
      p.z += 9 * dt;
      p.x = lerp(p.x, f.x + Math.sin(t * 2 + f.i) * 2.2, 1 - Math.exp(-dt * 2));
      p.y = lerp(p.y, f.y + Math.cos(t * 2.6 + f.i) * 1.2, 1 - Math.exp(-dt * 2));
      f.s.rotation.set(Math.sin(t * 3 + f.i) * .25 + .2, 0, Math.cos(t * 2 + f.i) * .25);
      f.cool -= dt;
      if (f.cool < 0 && p.z < h.z - 30) {
        f.cool = 1.7;
        const m = new THREE.Mesh(boltGeo.clone(), laserMat);
        m.position.copy(p);
        const aim = V(h.x + rnd(-1.5, 1.5), h.y + rnd(-1, 1), h.z - speed * .8);
        const v = aim.sub(p).normalize().multiplyScalar(48);
        m.lookAt(p.clone().add(v));
        pipe.fxScene.add(m);
        lasers.push({ m, v, life: 4 });
        audio.sfx('laser', { gain: .5 });
      }
      if (p.z > h.z + 4) { f.alive = false; f.s.visible = false; }
    }

    for (let i = shots.length - 1; i >= 0; i--) {
      const b = shots[i];
      b.life -= dt;
      b.m.position.z -= 230 * dt;
      if (b.target?.alive) {
        b.m.position.x = lerp(b.m.position.x, b.target.s.position.x + b.side * .5, 1 - Math.exp(-dt * 12));
        b.m.position.y = lerp(b.m.position.y, b.target.s.position.y, 1 - Math.exp(-dt * 12));
      }
      let dead = b.life <= 0;
      for (const f of foes) {
        if (f.alive && b.m.position.distanceTo(f.s.position) < 4.2) {
          f.alive = false; f.s.visible = false; dead = true;
          fx.explosion(f.s.position.clone(), 4.5, 5);
          fx.debris(f.s.position, 8, ['#6d4a96', '#77883a', '#ff6a3a'], 18, .8);
          audio.sfx('boom', { gain: .8 });
          rig.shake(.4, 6);
          addSpirit(2);
          break;
        }
      }
      if (dead) { pipe.fxScene.remove(b.m); shots.splice(i, 1); }
    }
    for (let i = lasers.length - 1; i >= 0; i--) {
      const l = lasers[i];
      l.life -= dt;
      l.m.position.addScaledVector(l.v, dt);
      let dead = l.life <= 0;
      if (!dead && l.m.position.distanceTo(hawk.position) < 1.9) {
        dead = true;
        audio.sfx('punch'); audio.voice('r_hit2');
        rig.shake(.9, 5);
        G.red(.5);
        fx.sparks(hawk.position, 24, 18);
      }
      if (dead) { pipe.fxScene.remove(l.m); lasers.splice(i, 1); }
    }
    return h.z <= END;
  });
  offFire();
  eng.stop(.8);
  hint.remove(); meter.remove();
  shots.forEach(b => pipe.fxScene.remove(b.m));
  lasers.forEach(l => pipe.fxScene.remove(l.m));
  rings.forEach(r => { pipe.scene.remove(r); r.geometry.dispose(); });
  await G.fadeOut(.3);
}

// ================================================================ the steel hero rises
async function rise(G) {
  const { rig, ov, ui, audio, actors, sets, fx } = G;
  const { vyber } = actors;
  const inst = sets.institute;
  G.phase = 'rise';
  G.stage('day', 'institute', 'vyber');
  inst.open(0);
  inst.platform.position.y = -34;
  vyber.root.position.set(0, -34, 0);
  vyber.rig.pose(VP.rest, 0);
  vyber.setEyes(false);
  vyber.hawk.visible = false;
  rig.set([46, 34, 74], [-14, 0, -12], 38);
  rig.move(3.4, [30, 26, 62], [-6, 2, -6], 38);
  G.fadeIn(.3);
  radio(G, 'm_rise');
  await wait(.8);
  audio.sfx('gate', { gain: 1.1 });
  const rumble = audio.sfx('slide', { loop: true, gain: .6, rate: .45 });
  const spray = k => {
    for (let i = 0; i < 3; i++) {
      const z = rnd(-30, 30), x = (Math.random() < .5 ? -1 : 1) * (k * 36 + .5);
      fx.sprite('white', V(x, 1, z), { size: rnd(3, 6), life: rnd(.5, .9), grow: 1.7, vel: V(rnd(-2, 2), rnd(5, 11), 0), drag: 2 });
    }
  };
  let last = 0;
  await tween(2.0, k => {
    inst.open(k);
    rig.shake(.12, 8);
    if (clock.t - last > .09) { last = clock.t; spray(k); }
  }, ease.io);
  audio.sfx('splash');
  rig.set([20, 13, 50], [0, 3, 0], 42);
  rig.move(3.4, [13, 4.5, 34], [0, 14, 0], 42);
  const s = audio.sfx('charge', { rate: .6 });
  await tween(3.0, k => {
    const y = lerp(-25, .4, k);
    inst.platform.position.y = y;
    vyber.root.position.y = y;
    rig.shake(.16, 8);
    if (clock.t - last > .07) {
      last = clock.t;
      const a = rnd(TAU);
      fx.sprite('white', V(Math.cos(a) * 12, .5, Math.sin(a) * 12), { size: rnd(4, 8), life: rnd(.6, 1), grow: 1.8, vel: V(Math.cos(a) * 3, rnd(4, 10), Math.sin(a) * 3), drag: 2 });
    }
  }, ease.out);
  rumble.stop(.3); s?.stop(.3);
  audio.sfx('metal', { gain: 1.1 }); audio.sfx('splash', { gain: .6 });
  rig.shake(.8, 4);
  await wait(.8);
  await G.fadeOut(.2);
}

// ================================================================ VYBER IN
async function docking(G) {
  const { rig, ov, ui, audio, actors, sets, fx, pipe } = G;
  const { vyber, hawk } = actors;
  const inst = sets.institute;
  G.phase = 'dock';
  audio.music('launch');
  G.stage('day', 'institute', 'vyber', 'hawk');
  inst.open(1);
  inst.platform.position.y = .4;
  vyber.root.position.set(0, .4, 0);
  vyber.rig.pose(VP.rest, 0);
  vyber.setEyes(false);
  vyber.hawk.visible = false;
  vyber.root.updateMatrixWorld(true);
  const slot = vyber.hawk.getWorldPosition(V());
  hawk.userData.setWings(0);
  const o = { x: -4.5, y: 3.2, lock: 0, t: 0 };
  G.dock = o;
  const eng = audio.sfx('engine', { loop: true, gain: .22, rate: 1.1 });
  const nozzle = i => hawk.localToWorld(hawk.userData.nozzles[i].clone());
  const a1 = fx.aura('red', () => nozzle(0), .6, { flicker: .6, bias: 0 }), a2 = fx.aura('red', () => nozzle(1), .6, { flicker: .6, bias: 0 });
  G.fadeIn(.3);
  const reticle = ui.el('div', 'reticle');
  const ghost = ui.el('div', 'reticle ghost');
  const meter = ui.meter('DOCKING LOCK ドッキング');
  meter.el.style.left = '32%'; meter.el.style.width = '36%'; meter.el.style.top = '6%';
  const hint = ui.hint('<kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> hold the jet’s marker on the head');
  ov.banner('ドッキング！', 'ALIGN THE VYBER HAWK', { y: .24, size: 96, dur: 1.4 });
  let beep = 0;
  await loop(dt => {
    o.t += dt;
    const assist = o.t > 11;
    const ax = input.axisX(), ay = input.axisY();
    o.x -= ax * 6 * dt; // the camera looks along +z, so screen right is -x
    o.y += ay * 6 * dt;
    const k = assist ? .25 : 1;
    o.x += (Math.sin(o.t * 1.9) * 1.3 + Math.sin(o.t * .83) * .9) * dt * k;
    o.y += (Math.cos(o.t * 1.4) * 1.1 + Math.sin(o.t * 2.6) * .5) * dt * k;
    if (assist) { o.x *= Math.exp(-dt * .8); o.y *= Math.exp(-dt * .8); }
    o.x = clamp(o.x, -7, 7); o.y = clamp(o.y, -4, 6);
    const on = Math.hypot(o.x, o.y) < 1.15;
    o.lock = clamp(o.lock + (on ? (assist ? .5 : .3) : -.07) * dt);
    const dist = lerp(20, 5.5, o.lock);
    hawk.position.set(slot.x + o.x, slot.y + o.y * .85 + .3, slot.z - dist);
    hawk.rotation.set(0, 0, clamp(-ax * .35, -.4, .4) + Math.sin(o.t * 3) * .05);
    rig.pos.set(slot.x + o.x * .35, slot.y + o.y * .3 + 2.8, slot.z - dist - 9.5);
    rig.look.set(slot.x + o.x * .15, slot.y + o.y * .15 - .4, slot.z + 2);
    rig.fov = 46;
    rig.update(0, clock.t);
    const s = G.screenPos(slot), g = G.screenPos(slot.clone().add(V(o.x, o.y, 0)));
    reticle.style.left = `${s.x * 100}%`; reticle.style.top = `${s.y * 100}%`;
    ghost.style.left = `${g.x * 100}%`; ghost.style.top = `${g.y * 100}%`;
    reticle.classList.toggle('locked', on);
    meter.set(o.lock);
    beep -= dt;
    if (on && beep < 0) { beep = lerp(.3, .09, o.lock); audio.sfx('tick', { rate: 1 + o.lock }); }
    return o.lock >= 1;
  });
  hint.remove();
  audio.sfx('lock');
  G.spirit += o.t < 8 ? 4 : 2;
  reticle.classList.add('locked');
  const p = ui.prompt('PRESS SPACE!', 'VYBER IN');
  await waitPress(OK, 4);
  p.remove(); reticle.remove(); ghost.remove(); meter.remove();

  G.phase = 'vyberin';
  audio.stopMusic(.3);
  ov.cutIn('バイバー・イン！', 'VYBER IN!', { scheme: 'gold', dur: 1.7 });
  audio.voice('r_in');
  audio.sfx('charge', { rate: 1.4 });
  await wait(1.65);

  // the jet drops into the crown
  rig.set([slot.x + 13, slot.y + 4, slot.z - 4], [slot.x, slot.y - 1.2, slot.z - 1], 40);
  rig.move(.9, [slot.x + 11, slot.y + 2.4, slot.z + 5], [slot.x, slot.y - 1, slot.z], 38);
  const from = V(slot.x, slot.y + 2.4, slot.z - 9);
  audio.sfx('rocket', { rate: 1.5, gain: .7 });
  await tween(.75, k => {
    hawk.position.lerpVectors(from, slot, k);
    hawk.position.y += Math.sin(k * Math.PI) * 1.2;
    hawk.rotation.set(.3 * Math.sin(k * Math.PI), 0, 0);
  }, ease.in);
  eng.stop(.2); a1.kill(); a2.kill();
  audio.sfx('metal');
  rig.shake(.4, 6);
  await tween(.35, k => hawk.userData.setWings(k), ease.back);
  audio.sfx('clank', { gain: 1.1 });
  hawk.visible = false;
  vyber.hawk.visible = true;
  G.flash(.3, .8);
  fx.sparks(slot, 40, 22);
  fx.shockwave(slot, 8, '#fff6c0', .45);
  await wait(.55);

  // the eyes light
  vyber.head.updateMatrixWorld(true);
  const face = vyber.head.localToWorld(V(0, 1.6, 1.4));
  rig.set([face.x + 1.5, face.y - 1.6, face.z + 11], [face.x, face.y + .1, face.z], 30);
  rig.move(1.1, [face.x + .3, face.y - .6, face.z + 7], [face.x, face.y, face.z], 28, 0, ease.lin);
  await wait(.4);
  vyber.setEyes(true);
  audio.sfx('shing', { gain: 1.2 });
  for (const s of [-1, 1]) {
    const eye = () => vyber.head.localToWorld(V(s * .48, 1.57, 1.45));
    fx.sprite('star', eye(), { size: 3.2, life: .6, grow: 1.3, spin: 3, bias: .02 });
    fx.aura('glow', eye, a => 1.8 * Math.max(0, 1 - a * 1.4), { life: .75 });
  }
  await wait(.85);

  // fists crossed, then thrown to the heavens
  G.backdrop(1, '#ffb43a', '#b8203c', '#ffe86a', 3.5);
  inst.root.visible = false;
  rig.set([0, 9, 34], [0, 13, 0], 44);
  await vyber.rig.pose(VP.cross, .22, ease.out);
  audio.sfx('clank');
  ov.focusLines(.45, { color: '#3a0820' });
  await wait(.4);
  audio.sfx('whoosh');
  vyber.rig.pose(VP.vpose, .26, ease.back);
  await wait(.3);

  G.phase = 'hero';
  G.backdrop(2, '#e8341e', '#8a1248', '#ffd23f', 2.6);
  G.focus(.5, .5);
  rig.set([11, 1.5, 36], [0, 15.5, 0], 46);
  rig.move(3.6, [-5, 4, 52], [0, 15.2, 0], 40, 0, ease.out);
  audio.music('finisher', { restart: true, loop: false, gain: .9 });
  audio.voice('r_hero', { delay: .35 });
  G.flash(.45);
  audio.sfx('thunder', { gain: .8 });
  vyber.root.updateMatrixWorld(true);
  const crest = () => vyber.head.localToWorld(V(0, 4.4, 0));
  for (const s of [-1, 1]) fx.lightning(() => V(s * 26, 42, -6), crest, { life: .7, width: .5 });
  vyber.rig.pose(VP.hero, .9);
  await wait(.8);
  ov.logoCard(3.0);
  await wait(3.1);
}

async function eyecatch(G) {
  const { rig, ov, audio, actors, fx } = G;
  const { vyber } = actors;
  G.phase = 'eyecatch';
  await G.fadeOut(.2);
  audio.stopMusic(.4);
  G.stage('day', 'vyber');
  G.backdrop(2, '#ffd23f', '#ff7a1c', '#fff6c0', 3);
  G.focus(.5, .45);
  vyber.root.rotation.y = -.3;
  vyber.rig.pose(VP.windup, 0);
  rig.set([3, 8, 68], [0, 15, 0], 36);
  G.fadeIn(.2);
  ov.logoCard();
  audio.voice('n_eye', { delay: .35 });
  audio.sfx('shing');
  await wait(.55);
  audio.sfx('whoosh');
  vyber.rig.pose(VP.punch, .14, ease.out);
  await wait(.16);
  audio.sfx('impact', { gain: .7 });
  rig.shake(.6, 5);
  vyber.root.updateMatrixWorld(true);
  const fist = vyber.fists.R.muzzle.getWorldPosition(V());
  fx.sprite('star', fist, { size: 4.5, life: .45, grow: 1.5, bias: .02 });
  await wait(1.6);
  await G.fadeOut(.3);
}
