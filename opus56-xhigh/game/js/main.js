import { T, input, until } from './engine/core.js';
import { Game } from './game.js';
import { audio } from './engine/audio.js';
import * as L from './scenes/launch.js';
import { Battle, ending } from './scenes/battle.js';
import { buildCity } from './world/city.js';
import { logo } from './art/cels.js';
const Q = new URLSearchParams(location.search); const $ = (s) => document.querySelector(s);
const g = new Game($('#c')); window.g = g; window.T = T; g.ui.auto = Q.has('auto'); if (Q.has('w')) g.pipe.maxH = +Q.get('w');
const bar = (v, m) => { $('#bootbar').style.width = v * 100 + '%'; if (m) $('#bootmsg').textContent = m; }; const nap = () => new Promise((r) => setTimeout(r, 0));

let last = 0, slow = 0, n = 0; T.freeze = false;
function frame(now) {
  const raw = Math.min(.1, (now - last) / 1000 || .016); last = now; input.poll(); T.tick(raw); if (!T.freeze) g.update(T.dt); else g.dir.apply(); g.pipe.render(T.now); requestAnimationFrame(frame);
  // hold frame rate on slower GPUs by easing internal resolution down
  if (!document.hidden && n++ > 90) { slow = slow * .97 + (raw > .0225 ? .03 : 0); if (slow > .55 && g.pipe.scale > .55) { g.pipe.scale *= .87; g.pipe.setSize(); slow = 0; n = 0; } }
}
input.onkey = (e) => { if (e.code === 'KeyM') audio.mute(); if (e.code === 'KeyT') { g.pipe.tv = !g.pipe.tv; g.pipe.setSize(); } };
addEventListener('resize', () => g.pipe.setSize()); document.addEventListener('visibilitychange', () => { if (audio.c) document.hidden ? audio.c.suspend() : audio.c.resume(); });

async function boot() {
  const fonts = Promise.all([['900 40px "Dela Gothic One"', 'バイバー5'], ['900 40px "Reggae One"', '第話'], ['40px "RocknRoll One"', 'aあ']].map(([f, t]) => document.fonts.load(f, t).catch(() => 0))); await fonts; bar(.1); const au = audio.load((v) => bar(.1 + v * .25)); await g.load((v) => bar(.3 + v * .5)); bar(.82, 'Painting the backgrounds');
  // draw every set and effect once so nothing hitches on air
  const { V, Z, P, kit, dir, pipe } = g; for (const k of ['city', 'nature', 'chute', 'hangar']) { g.use(k); g.show(V, Z, P); g.jet.root.visible = true; V.n.sword.visible = V.n.cutter.visible = V.n.wingL.visible = V.n.wingR.visible = true; dir.shot(() => { dir.pos.set(0, 12, 60); dir.look.set(0, 10, 0); dir.fov = 60; }); if (k === 'city') { kit.boom(V.pos.clone(), 3); kit.ring(V.pos.clone(), 3); const b = kit.beam(), c = kit.bolt(() => V.pos.clone(), () => Z.pos.clone()); b.set(V.pos.clone(), Z.pos.clone()); dir.bg(true); dir.lines(true); g.cels.board(0, [0, 0, 0]); T.tick(.03); g.update(.03); pipe.render(.1); b.end(); c.end(); dir.bg(false); dir.lines(false); g.cels.board(null); } g.update(.016); pipe.render(.1); await nap(); bar(.84 + ['city', 'nature', 'chute', 'hangar'].indexOf(k) * .04); }
  g.use(null); for (const k of ['sword', 'cutter', 'wingL', 'wingR']) V.n[k].visible = false; T.now = 0; await au; bar(1, 'On air'); requestAnimationFrame((t) => { last = t; frame(t); }); if (!Q.has('auto') && !Q.has('from')) { $('#bootmsg').innerHTML = '<b class="on">PRESS SPACE TO SWITCH ON THE TELEVISION</b>'; $('#bootbar').parentNode.style.visibility = 'hidden'; input.flush(); await until(() => input.take('ok')); } audio.start(); audio.sfx('ok'); const b = $('#boot'); b.style.opacity = 0; setTimeout(() => b.remove(), 600);
}
if (Q.has('at')) Battle.prototype.intro = async function () { this.setup(); this.s.sp = 5; this.s.phase = 2; this.s.hp = 45; this.s.foe = 480; this.headless(true); this.belly(1); this.pose(0); this.ui.hud(true, this.s); if (Q.get('at') === 'twist') { this.headless(false); this.belly(0); this.s.phase = 1; this.s.sp = 2; await this.twist(); } };
const order = ['title', 'prologue', 'chute', 'hangar', 'flight', 'docking', 'activation', 'battle'];
async function main() {
  await boot(); let from = Q.get('from') || 'title'; if (from !== 'title') { audio.start(); audio.music('launch'); } if (from === 'debug') { window.T = T; Object.assign(window, await import('./game.js'), await import('./engine/core.js'), { Battle }); window.sceneName = 'debug'; return; }
  for (;;) {
    for (const k of order.slice(Math.max(0, order.indexOf(from)))) { window.sceneName = k; if (k === 'battle') { const b = window.battle = new Battle(g); await b.run(); window.sceneName = 'ending'; await ending(g, b); } else { if (k === 'docking' && from === 'docking') { continue; } await L[k](g); } }
    from = 'title'; g.sets.city = buildCity(g.scene, g.fxs); g.ui.stats = { perfect: 0, good: 0, miss: 0 }; g.st = { gems: 0, gemsMax: 1, rings: 0, ringsMax: 1, kills: 0, spirit: 0 };
  }
}
main().catch((e) => { console.error(e); const m = $('#bootmsg'); if (m) m.textContent = 'Could not start: ' + e.message; });
