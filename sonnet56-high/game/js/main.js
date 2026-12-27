// VYBER 5 — boot, world construction and the running order of the episode.
import * as THREE from 'three';
import { Pipeline, W, H } from './engine/render.js';
import { world, setLight, setFog } from './engine/toon.js';
import { stepClock, clock, CameraRig, tween, wait, input, waitPress, ease, onUpdate } from './engine/core.js';
import { AudioMan } from './engine/audio.js';
import { paintSky } from './art/paint.js';
import { Overlay } from './art/overlay.js';
import { FX } from './fx.js';
import { UI } from './ui.js';
import { buildVyber, buildHawk, buildSword, VP } from './models/vyber.js';
import { buildBeast, BP } from './models/beast.js';
import { buildRen, RP } from './models/ren.js';
import { buildCity, buildInstitute, buildChute, buildTunnel, buildCockpit, buildSeascape } from './models/sets.js';
import { buildEarth, buildDoors, buildSaucer } from './models/misc.js';
import { title, prologue } from './story/intro.js';
import { launch } from './story/launch.js';
import { battle } from './story/battle.js';
import { ending } from './story/ending.js';

const uiRoot = document.getElementById('ui');
const boot = document.createElement('div');
boot.className = 'boot';
boot.innerHTML = `<div class="logo">VYBER 5<small>バイバー・ファイブ</small></div><div class="load"><i></i></div><div class="msg">Painting cels…</div>`;
uiRoot.appendChild(boot);
const bar = boot.querySelector('.load i'), msg = boot.querySelector('.msg');
const tick = () => new Promise(r => setTimeout(r, 0));
const progress = (k, text) => { bar.style.width = `${k * 100}%`; if (text) msg.textContent = text; };

async function load() {
  await Promise.all([document.fonts.load("40px 'Dela'", 'バイバー第話VYBER'), document.fonts.load("20px 'ZenK'", 'バイバー第話VYBER')]);
  const canvasEl = document.getElementById('screen');
  const pipe = new Pipeline(canvasEl);
  const audio = new AudioMan();
  progress(.05); await tick();

  const skies = {};
  for (const k of ['day', 'dusk', 'storm']) { skies[k] = paintSky(k); progress(.05 + .06 * Object.keys(skies).length); await tick(); }

  const sets = {
    city: buildCity({ lit: true }), institute: buildInstitute(), chute: buildChute(), tunnel: buildTunnel(),
    cockpit: buildCockpit(), sea: buildSeascape(),
  };
  progress(.3, 'Assembling the steel hero…'); await tick();
  const actors = { vyber: buildVyber(), beast: buildBeast(), ren: buildRen(), hawk: buildHawk(), sword: buildSword(), earth: buildEarth(), doors: buildDoors() };
  actors.hawk.scale.setScalar(.78);
  actors.saucers = Array.from({ length: 7 }, buildSaucer);
  const all = [];
  const addAll = o => { const node = o.root || o; node.visible = false; pipe.scene.add(node); all.push(node); };
  Object.values(sets).forEach(addAll);
  for (const [k, a] of Object.entries(actors)) k === 'saucers' ? a.forEach(addAll) : addAll(a);

  progress(.34, 'Recording the orchestra and the voice cast…');
  await audio.load(k => progress(.34 + .64 * k));

  const rig = new CameraRig();
  const ov = new Overlay(pipe);
  const fx = new FX(pipe);
  const ui = new UI(uiRoot, audio);
  const G = { pipe, audio, sets, actors, rig, ov, fx, ui, skies, phase: 'boot', spirit: 0, stats: {} };

  // ---------------------------------------------------------- helpers
  G.show = (...names) => {
    for (const n of names) {
      const o = sets[n] || actors[n];
      (o.root || o).visible = true;
    }
  };
  G.stage = (preset, ...show) => {
    fx.clear(); ov.clear();
    rig.follow = null; rig.hand = 0; rig.shakeAmp = 0; rig.roll = 0; rig.upVec = null; rig.token++;
    all.forEach(n => n.visible = false);
    for (const k of ['vyber', 'beast', 'ren', 'hawk', 'sword']) {
      const n = actors[k].root || actors[k];
      pipe.scene.add(n);
      n.position.set(0, 0, 0); n.rotation.set(0, 0, 0); n.quaternion.identity();
    }
    actors.hawk.scale.setScalar(.78); actors.sword.scale.setScalar(1);
    actors.vyber.hawk.visible = true; actors.vyber.setEyes(true); actors.vyber.flash.value.w = 0;
    actors.beast.flash.value.w = 0; actors.beast.setEyes(true);
    actors.vyber.fists.R.fist.visible = true;
    actors.beast.state.jawOpen = 0; actors.beast.state.spin = 1;
    Object.assign(pipe.fx.uTint.value, { r: 1, g: 1, b: 1 });
    pipe.fx.uImpact.value = 0; pipe.fx.uTome.value = 0; pipe.fx.uWhite.value = 0; pipe.fx.uRed.value = 0;
    pipe.fx.uSmear.value = 0; pipe.fx.uZoom.value = 0; pipe.fx.uBloom.value = 1; pipe.fx.uFade.value = 0;
    pipe.compMat.uniforms.uInk.value = 1;
    G.preset(preset);
    G.show(...show);
  };
  G.preset = name => {
    const sky = k => { pipe.bg.tSky.value = skies[k]; pipe.bg.uBgMode.value = 0; pipe.bg.uSkyDrop.value = 0; pipe.bg.uSkyRot.value = 0; };
    switch (name) {
      case 'day': sky('day'); setLight(.55, .72, .5, '#ffffff', '#000000'); setFog('#c2d8ee', 110, 620); break;
      case 'dusk': sky('dusk'); setLight(-.5, .55, .68, '#fff0e8', '#c8642c'); setFog('#b4546c', 48, 320); break;
      case 'storm': sky('storm'); setLight(.45, .5, .72, '#e8dcf8', '#b03070'); setFog('#3a1c48', 52, 300); break;
      case 'sunset': sky('dusk'); setLight(-.65, .35, -.2, '#ffd8c8', '#ff9a30'); setFog('#c8586a', 90, 560); break;
      case 'chute': sky('storm'); setLight(.25, 1, .45, '#ffffff', '#000000'); setFog('#140c2c', 16, 95); break;
      case 'tunnel': sky('storm'); setLight(.3, .8, .5, '#ffffff', '#000000'); setFog('#14102e', 30, 330); break;
      case 'space': sky('storm'); setLight(-.8, .25, .5, '#ffffff', '#000000'); setFog('#000010', 3000, 4000); G.backdrop(4, '#141448', '#04040f', '#7a2a9a', 1); break;
    }
  };
  G.backdrop = (mode, a, b, c, speed = 2, angle = 0) => {
    const u = pipe.bg;
    u.uBgMode.value = mode;
    if (a) u.uBgA.value.set(a);
    if (b) u.uBgB.value.set(b);
    if (c) u.uBgC.value.set(c);
    u.uBgSpeed.value = speed; u.uBgAngle.value = angle;
  };
  G.focus = (x = .5, y = .5) => pipe.bg.uFocus.value.set(x, y);
  G.screenPos = v => {
    rig.cam.updateMatrixWorld();
    const p = v.clone().project(rig.cam);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  };
  G.flash = (dur = .35, amount = 1) => tween(dur, k => pipe.fx.uWhite.value = amount * (1 - k), ease.lin);
  G.fadeOut = (dur = .5) => tween(dur, k => pipe.fx.uFade.value = k, ease.lin);
  G.fadeIn = (dur = .5) => tween(dur, k => pipe.fx.uFade.value = 1 - k, ease.lin);
  /** hard two-tone "impact frames", alternating */
  G.impact = async (frames = 4, each = .07) => {
    for (let i = 0; i < frames; i++) { pipe.fx.uImpact.value = i % 2 ? 2 : 1; await wait(each); }
    pipe.fx.uImpact.value = 0;
  };
  G.red = (dur = .5) => tween(dur, k => pipe.fx.uRed.value = 1 - k, ease.lin);
  /** freeze on a painted still, the way the old shows held a decisive blow */
  G.tome = async (dur = 1.2) => {
    const speed = clock.speed;
    pipe.fx.uTome.value = 1;
    G.frozen = true;
    await new Promise(r => setTimeout(r, dur * 1000));
    G.frozen = false;
    clock.speed = speed;
    pipe.fx.uTome.value = 0;
  };
  window.__G = G;
  return G;
}

function start(G) {
  let last = performance.now();
  const loop = now => {
    const dt = (now - last) / 1000;
    last = now;
    if (!G.frozen) {
      stepClock(dt);
      world.uTime.value = clock.t;
      if (G.sets.institute.root.visible) G.sets.institute.update(clock.dt, clock.t);
      if (G.sets.sea.root.visible) G.sets.sea.update(clock.dt, clock.t);
      if (G.sets.cockpit.root.visible) G.sets.cockpit.update(clock.dt, clock.t);
      for (const s of G.actors.saucers) if (s.visible) s.userData.spin.rotation.y += clock.dt * 6;
      G.rig.update(clock.dt, clock.t);
      if (G.rig.upVec) { G.rig.cam.up.copy(G.rig.upVec); G.rig.cam.lookAt(G.rig.look); }
      if (G.sets.cockpit.root.visible) { G.rig.cam.updateMatrixWorld(); G.sets.cockpit.root.position.copy(G.rig.cam.position); }
    }
    G.pipe.render(G.rig.cam, clock.t, world);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

async function run() {
  const G = await load();
  progress(1, '');
  const q = new URLSearchParams(location.search);
  boot.innerHTML = `<div class="logo">VYBER 5<small>バイバー・ファイブ</small></div>
    <div class="go">CLICK or PRESS ENTER to tune in</div>
    <div class="keys"><kbd>Space</kbd> / <kbd>Enter</kbd> / click: advance, act &nbsp; <kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> or <kbd>WASD</kbd>: steer, choose<br>
    <kbd>M</kbd>: mute &nbsp; Sound on, please.</div>`;
  G.pipe.fx.uTv.value = 0;
  start(G);
  G.phase = 'tune';
  await waitPress(['Enter', 'Space', 'Click']);
  await G.audio.resume();
  boot.remove();
  input.onPress(c => { if (c === 'KeyM') G.audio.toggleMute(); });
  G.audio.sfx('tvon');

  let from = q.get('scene');
  for (;;) {
    tween(.9, k => G.pipe.fx.uTv.value = k, ease.out);
    G.spirit = 0;
    G.stats = { start: clock.t, crits: 0, perfects: 0, maxHit: 0, turns: 0, taken: 0, retries: 0 };
    if (!from) await title(G);
    if (!from || from === 'prologue') { await prologue(G); from = null; }
    if (!from || ['chute', 'cockpit', 'flight', 'dock'].includes(from)) { await launch(G, from); from = null; }
    if (!from || from === 'battle') { await battle(G); from = null; }
    await ending(G);
    from = null;
    G.ui.clear();
    await tween(.5, k => G.pipe.fx.uTv.value = 1 - k, ease.in);
  }
}

run().catch(e => {
  console.error(e);
  msg.textContent = `Could not start: ${e.message}`;
});
