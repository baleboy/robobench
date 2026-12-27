// Shared cast and sets, built once at load.
import { scene, setSun, U, F, renderer, camera, THREE, backdrop, toon } from './engine/gfx.js';
import { makeSky, makeSea, makeCity, makeBase, makeChute } from './models/world.js';
import { makeVyber, POSE } from './models/vyber.js';
import { makeEnemy } from './models/enemy.js';
import { makeJet, makePilot } from './models/jet.js';
import { onUpdate } from './engine/seq.js';
export const S = {};
export function build() {
  S.sky = makeSky(); S.sea = makeSea(-.6); S.city = makeCity(); S.base = makeBase(); S.chute = makeChute(); S.v = makeVyber(); S.e = makeEnemy(); S.jet = makeJet(); S.pilot = makePilot(); S.civ = makePilot(false); S.pg = new THREE.Group(); S.pg.add(S.pilot.root, S.pilot.scarf.mesh, S.civ.root);
  for (const r of [S.pilot, S.civ]) r.parts = Object.fromEntries(Object.entries(r.j).map(([k, g]) => [k, g.children.filter(c => c.isMesh)]));
  /** Dress the hero: which joints already wear the suit */
  S.dress = (...on) => { for (const k in S.pilot.parts) { const w = on.includes('all') || on.some(o => k.startsWith(o)); S.pilot.parts[k].forEach(m => m.visible = w); S.civ.parts[k].forEach(m => m.visible = !w); } S.pilot.scarf.mesh.visible = on.includes('all') || on.includes('chest'); }; S.dress('all');
  S.sword = makeSword(); scene.add(S.sky, S.sea, S.city, S.base, S.chute, S.v.root, S.e.root, S.jet, S.pg);
  onUpdate(dt => { S.v.update(dt); S.e.update(dt); S.pilot.update(dt); S.civ.update(dt); });
}
import { Part, loft, plate, box, cyl, horn } from './engine/geo.js';
function makeSword() { const p = new Part(); p.add(cyl(.24, .24, 2.4, 14, .04), { c: 0x2b2d4e }); for (let i = 0; i < 4; i++) p.add(cyl(.28, .28, .14, 14), { c: 0xfbc21c, at: [0, -.8 + i * .5, 0] }); p.add(plate([[0, -.5], [.6, .1], [2.3, 1.2], [1.6, .1], [.0, -1.0]], .5, .12), { c: 0xdb2027, gl: .7, at: [0, 1.7, 0], mx: 1 }); p.add(cyl(.5, .5, .6, 5, .08), { c: 0xfbc21c, gl: .7, at: [0, 1.5, 0], r: [90, 180, 0] }); p.add(plate([[-.62, 0], [.62, 0], [.72, 10.5], [0, 13], [-.72, 10.5]], .34, .15), { c: 0xdfeaf6, gl: 1, at: [0, 1.7, 0] }); p.add(plate([[-.16, .4], [.16, .4], [.16, 10.4], [0, 11], [-.16, 10.4]], .4, .04), { c: 0x8fd8ff, em: .35, at: [0, 1.7, 0] }); const m = toon(); const g = p.mesh(m); g.userData.mat = m; return g; }
/** Show only the listed sets; the rest leave the camera room. */
export function only(...k) { for (const n of ['sky', 'sea', 'city', 'base', 'chute', 'jet', 'pg']) S[n].visible = k.includes(n); S.v.root.visible = k.includes('v'); S.e.root.visible = k.includes('e'); backdrop.off(); }
/** Lighting moods */
export function mood(n) {
  const M = { day: ['day', [1, 1, 1], [.52, .48, .70], [0, 0, 0], [.45, .75, .6], null, [1, 1, 1]], dusk: ['war', [1.06, .95, .82], [.52, .40, .58], [.28, .13, .04], [.55, .5, .6], [-.55, .13, -.8, .06], [1.02, .98, .95]],
    hell: ['hell', [1.08, .88, .80], [.42, .28, .50], [.35, .08, .10], [.45, .6, .55], null, [1.02, .95, .98]], dawn: ['dawn', [1.08, 1, .88], [.58, .46, .66], [.30, .18, .06], [.5, .55, .6], [.35, .10, -.9, .075], [1.02, 1, .97]], tube: ['day', [1, 1, 1], [.50, .48, .72], [0, 0, 0], [.15, 1, .35], null, [1, 1, 1]], sunset: ['dusk', [1.1, .92, .74], [.44, .32, .52], [.45, .22, .06], [.6, .35, .3], [0, .13, -1, .11], [1.04, .97, .92]] }[n];
  S.sky.preset(M[0], M[5]); U.uLit.value.setRGB(...M[1]); U.uShade.value.setRGB(...M[2]); U.uRim.value.setRGB(...M[3]); S.sunDir = M[4]; F.uTint.value.setRGB(...M[6]);
}
export const light = (at, size, dir) => setSun(dir || S.sunDir, at, size);
export { POSE, scene, THREE, U, F };
