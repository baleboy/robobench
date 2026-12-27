// Ending: sunset victory, dialog, fly-off, results, "to be continued".
import * as THREE from 'three';
import { game } from '../stage.js';
import { ui } from '../ui.js';
import { sfx, music } from '../audio.js';
import { FX, SMOKE_W } from '../fx.js';
import { VP } from '../models/vyber.js';
import { input, wait, tween, par, E, clamp, lerp, rand, randS } from '../core.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function* ending(r, run) {
  const { cam, backdrop, film } = game;
  const { V, st } = r;
  ui.clear(); sfx.stopAllLoops();
  film.uBars.value = 1; film.uImpact.value = 0;
  music.play('victory');
  // --- backlit against the setting sun
  const p = V.root.position.clone(); p.y = 0; V.root.position.copy(p);
  const sun = V3(-0.5, 0, -0.8).normalize();
  V.root.rotation.set(0, Math.atan2(-sun.x, -sun.z), 0);
  V.setFlame(0);
  backdrop.setSky('sunset'); backdrop.mode('sky');
  V.ms.uSilCol.value.set(0x2a1430); V.ms.uSil.value = 0.5;
  const cp = (d, y, side = 0) => [p.x - sun.x * d - sun.z * side, y, p.z - sun.z * d + sun.x * side];
  cam.set(cp(74, 3, 10), [p.x, 21, p.z], 40, -4);
  game.run(game.fade(0, 0.5));
  yield* par(V.rig.to(VP.victory, 0.5, E.out3), cam.move(3.2, { pos: cp(62, 4, 6) }, E.out), (function* () { yield* wait(0.5); sfx.play('slash'); FX.star(V.saber.getWorldPosition(new THREE.Vector3()).add(V3(0, 14, 0)), 7, 0.2, 0xfff2c0); yield* ui.banner('MISSION COMPLETE!', '任務完了', { dur: 1.9, top: 68 }); })());
  cam.set(cp(40, 16, -14), [p.x, 25, p.z], 38, 5);
  game.run(cam.move(12, { pos: cp(36, 18, -10) }, E.lin));
  game.run(tween(1.2, (k) => { V.ms.uSil.value = 0.5 * (1 - k); }));
  yield* ui.say('ken', 'We did it, Professor! The city is safe!', { expr: { mouth: 'smile' } });
  yield* ui.say('prof', 'Splendid, Ken! But Zarkon will not give up so easily. Stay sharp!');
  yield* ui.say('zarkon', 'Savor it while you can, Vyber 5... My next Star-Beast will bury you!', {});
  // --- home, into the sunset
  music.play('hero', { restart: true });
  V.saber.visible = false;
  const far = (d, y) => [p.x + sun.x * d, y, p.z + sun.z * d];
  cam.set(cp(96, 5, 26), far(0, 20), 42, -3);
  V.root.rotation.y = Math.atan2(sun.x, sun.z);
  yield* V.rig.to(VP.land, 0.3, E.out3);
  sfx.play('ignite'); sfx.play('rocket'); V.setFlame(1.5); V.rig.set(VP.fly);
  FX.dust(p.clone().setY(1), 11, 12); cam.shake(1.8, 0.8);
  let k2 = 0;
  game.run(tween(4.4, (k) => { backdrop.setSky('sunset', 'dusk', k * 0.55); }, E.lin));
  game.run(cam.move(3.8, { look: far(400, 96), fov: 36 }, E.inOut));
  yield* tween(3.6, (k) => {
    const up = E.out(clamp(k * 2.4)) * 46, away = k * k * 1500;
    V.root.position.set(p.x + sun.x * away, up + k * k * 380, p.z + sun.z * away);
    V.root.rotation.x = clamp(k * 3) * 0.9;
    k2++; if (k2 % 3 === 0 && k < 0.3) FX.puff(V3(p.x + randS(5), Math.max(2, up - 6), p.z + randS(5)), rand(5, 8), rand(0.9, 1.4), SMOKE_W, V3(randS(8), -3, randS(8)), { drag: 1 });
  }, E.lin);
  // the classic twinkle
  V.root.visible = false;
  sfx.play('ring');
  FX.star(V.root.position.clone(), 60, 0.5, 0xfff6d0, 3);
  yield* wait(0.9);
  // --- results
  const hpPct = Math.round((st.hp / st.hpMax) * 100), sync = Math.round(run.sync);
  const score = sync * 0.4 + hpPct * 0.4 + clamp(20 - Math.max(0, st.turns - 7) * 3, 0, 20);
  const rank = score >= 78 ? 'S' : score >= 60 ? 'A' : score >= 42 ? 'B' : 'C';
  const res = ui.el('results', `<h2>EPISODE CLEAR</h2>
    <div class="row"><span>SYNC RATE</span><b>${sync}%</b></div>
    <div class="row"><span>ARMOR REMAINING</span><b>${hpPct}%</b></div>
    <div class="row"><span>TURNS</span><b>${st.turns}</b></div>
    <div class="row"><span>FINISHER</span><b>FINAL V-CRASH</b></div>
    <div class="rank">${rank}</div>`);
  sfx.play('banner');
  yield* wait(1.2);
  sfx.play('confirmBig');
  const tbc = ui.el('tbc', `<div class="j">つづく</div><div class="e">TO BE CONTINUED</div>`);
  yield* wait(1.0);
  const pr = ui.el('press', `PRESS <span class="key">SPACE</span>`); pr.style.bottom = '1.2em'; pr.style.fontSize = '3em'; pr.style.textAlign = 'left'; pr.style.left = '2.5em';
  yield;
  while (!input.pressed.ok) yield;
  sfx.play('confirm');
  music.stop(0.8);
  yield* game.fade(1, 0.8);
  film.uBars.value = 0;
  ui.clear();
  return { rank, score };
}
