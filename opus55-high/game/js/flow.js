import { build, S, U } from './stage.js';
import { A, load, ctx } from './engine/audio.js';
import { onUpdate, T, wait, until, In } from './engine/seq.js';
import { Cam } from './fx.js';
import { el, live } from './ui.js';
import * as L from './scenes/launch.js';
import { renderer, scene, camera, render, F } from './engine/gfx.js';
export async function boot() {
  const ld = el(''); ld.id = 'load'; ld.innerHTML = 'VYBER 5<i><b></b></i>'; const bar = ld.querySelector('b'); const fonts = Promise.all(['Dela', 'Reggae', 'Rock', 'Bangers'].map(f => document.fonts.load(`20px ${f}`, 'Aヴ')));
  const au = load(p => bar.style.width = p * 70 + '%'); await fonts; await new Promise(r => setTimeout(r, 30)); build(); onUpdate(dt => Cam.update(dt)); bar.style.width = '85%'; await au;
  for (const k of ['sky', 'sea', 'city', 'base', 'chute', 'jet', 'pg']) S[k].visible = true; renderer.compile(scene, camera); render(); bar.style.width = '100%'; return ld;
}
export async function start(Q) {
  const ld = await boot(); const s = Q.get('s'), B = await import('./scenes/battle.js'); window.VY.live = live; window.VY.S = S; window.VY.run = L.run; window.VY.T = T; window.VY.A = A;
  if (Q.has('fast')) T.scale = +Q.get('fast');
  ld.innerHTML = 'VYBER 5<div style="font-size:.7em">PRESS SPACE OR CLICK</div>'; live.q = { type: 'press', key: 'ok' }; await until(() => In.hit.ok); live.q = null; A.resume(); ld.style.opacity = 0; wait(.5).then(() => ld.remove());
  const seq = [['title', L.title], ['intro', L.intro], ['chute', L.chute], ['cockpit', L.cockpit], ['flight', L.flight], ['dock', L.dock], ['eye', L.eyecatch], ['battle', B.battle], ['ending', B.ending]]; let i = s ? seq.findIndex(x => x[0] === s) : 0; if (i < 0) i = 0; if (i > 0) L.run.spirit = 3, L.run.orbMax ||= 1, L.run.drones ||= 1, L.run.gateMax ||= 1;
  for (; i < seq.length; i++) { window.VY.at = seq[i][0]; await seq[i][1](); }
  location.href = location.pathname;
}
