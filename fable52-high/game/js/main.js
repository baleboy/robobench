import * as THREE from 'three';
import { game } from './stage.js';
import { ui } from './ui.js';
import { audio, sfx, music } from './audio.js';
import { input } from './core.js';
import { FX } from './fx.js';
import { battle } from './scenes/battle.js';
import { title, episodeCard, alertScene, chute, ignition, flight, docking, run } from './scenes/launch.js';
import { ending } from './scenes/ending.js';
import { makeVyber, VP, makeJet } from './models/vyber.js';
import { makeGargola, GP } from './models/gargola.js';

const q = new URLSearchParams(location.search);
game.init(document.getElementById('gl'), document.getElementById('stage'));
ui.init();
game.onTick = (dt) => ui.tick(dt);
window.__g = game; window.THREE = THREE; window.FX = FX; window.__ui = ui; window.__in = input; window.__audio = audio; window.__music = music; window.__sfx = sfx;
const unlock = () => audio.init();
addEventListener('keydown', unlock); addEventListener('pointerdown', unlock);

const ORDER = ['title', 'card', 'alert', 'chute', 'ignition', 'flight', 'docking', 'battle', 'ending'];
function* flow() {
  let start = q.get('start') || 'title';
  for (;;) {
    const from = Math.max(0, ORDER.indexOf(start));
    const at = (n) => ORDER.indexOf(n) >= from;
    const stats = (window.__stats = { t0: game.time, marks: {} });
    const mark = (n) => { stats.marks[n] = +(game.time - stats.t0).toFixed(1); };
    if (at('title')) yield* title();
    stats.t0 = game.time;
    if (at('card')) yield* episodeCard();
    if (at('alert')) yield* alertScene();
    mark('chute');
    if (at('chute')) yield* chute();
    mark('ignition');
    if (at('ignition')) yield* ignition();
    mark('flight');
    if (at('flight')) yield* flight();
    mark('docking');
    if (at('docking')) yield* docking();
    mark('battle');
    if (q.has('sync')) run.sync = +q.get('sync');
    let r, tries = 0;
    for (;;) {
      r = yield* battle({ sync: run.sync * 0.4, syncPct: run.sync, skipIntro: q.has('skipintro') || tries > 0, rematch: tries > 0, debug: q.has('dbg') });
      if (r.outcome === 'win') break;
      tries++;
    }
    mark('ending');
    yield* ending(r, run);
    mark('end');
    start = 'title';
  }
}

if (q.has('view')) {
  const v = makeVyber(); game.scene.add(v.root); v.rig.set(VP[q.get('pose') || 'hero']); window.v = v; window.VP = VP;
  const e = makeGargola(); e.root.position.set(-40, 0, 0); e.rig.set(GP[q.get('epose') || 'stand']); game.scene.add(e.root); window.e = e; window.GP = GP;
  game.cam.set([28, 10, 62], [0, 16, 0], 34);
} else {
  document.fonts.ready.then(() => game.run(flow()));
}
if (q.has('paused')) { game.paused = true; }
game.start();
if (q.has('poses')) {
  // contact sheet of poses
  const names = q.get('poses').split(',');
  const R = q.get('robot') === 'e';
  names.forEach((n, i) => {
    const m = R ? makeGargola() : makeVyber();
    m.root.position.set((i - (names.length - 1) / 2) * 30, 0, 0); m.rig.set((R ? GP : VP)[n]);
    if (!R && n.startsWith('saber')) m.saber.visible = true;
    m.root.rotation.y = +(q.get('rot') || 0.5);
    game.scene.add(m.root);
  });
  game.cam.set([0, 14, 30 + names.length * 22], [0, 16, 0], 34);
}
