// Shared game context: models, sets, helpers used by every scene.
import * as THREE from 'three';
import { Pipeline } from './engine/pipeline.js';
import { Director } from './engine/director.js';
import { FXKit } from './engine/fxkit.js';
import { Rig } from './engine/rig.js';
import { buildModel, PAINT, ZPAINT, PPAINT, paintMat } from './engine/models.js';
import { cel, G } from './engine/materials.js';
import { T, input, tween, wait, until, Ease, clamp, lerp, rnd } from './engine/core.js';
import { audio } from './engine/audio.js';
import { UI } from './ui.js';
import { Cels, mkCanvas } from './art/cels.js';
import { drawFront } from './art/hero.js';
import { buildCity, setSunset } from './world/city.js';
import { buildChute, buildHangar, buildNature, setChute, setHangar, setNature } from './world/base.js';
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const POSE = {
  stand: { off: [0, -.4, 0], fL: [2.3, 0, 0, 14], fR: [2.3, 0, 0, 14], spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], sL: [0, 0, 13], eL: [-14, 0, 0], sR: [0, 0, 13], eR: [-14, 0, 0], wL: [0, 0, 0], wR: [0, 0, 0] },
  limp: { off: [0, -.3, 0], fL: [2.1, 0, 0, 8], fR: [2.1, 0, 0, 8], spine: [2, 0, 0], chest: [4, 0, 0], head: [14, 0, 0], sL: [0, 0, 8], eL: [-6, 0, 0], sR: [0, 0, 8], eR: [-6, 0, 0], wL: [0, 0, 0], wR: [0, 0, 0] },
  fight: { off: [0, -1.5, 0], fL: [2.7, 2.7, 0, 10], fR: [2.9, -2.6, 0, 36], spine: [5, -6, 0], chest: [6, -12, 0], head: [-6, 16, 0], sL: [-50, 12, 24], eL: [-84, 0, 0], sR: [8, 0, 36], eR: [-92, 0, 0], wL: [0, 0, 0], wR: [0, 0, 0] },
  aimBack: { off: [0, -1.9, -.8], fL: [2.7, 3.0, 0, 6], fR: [3.0, -3.0, 0, 44], spine: [0, -22, 0], chest: [-4, -34, 0], head: [0, 48, 0], sL: [-82, 14, 6], eL: [-22, 0, 0], sR: [36, 0, 34], eR: [-118, 0, 0] },
  aim: { off: [0, -1.9, .9], fL: [2.7, 3.6, 0, 6], fR: [3.0, -3.0, 0, 44], spine: [4, 18, 0], chest: [6, 26, 0], head: [-6, -34, 0], sL: [26, 0, 30], eL: [-108, 0, 0], sR: [-92, 4, 0], eR: [0, 0, 0] },
  cross: { off: [0, -1.6, 0], fL: [2.8, 1.8, 0, 14], fR: [2.8, -1.8, 0, 24], spine: [10, 0, 0], chest: [12, 0, 0], head: [-14, 0, 0], sL: [-72, -46, 0], eL: [-86, 0, 0], sR: [-72, -46, 0], eR: [-86, 0, 0] },
  fling: { off: [0, -2.0, .8], fL: [3.0, 3.2, 0, 10], fR: [3.0, -2.8, 0, 38], spine: [4, 8, 0], chest: [-6, 10, 0], head: [-2, -14, 0], sL: [-78, 40, 62], eL: [-8, 0, 0], sR: [-78, 40, 62], eR: [-8, 0, 0] },
  sky: { off: [0, -.9, 0], fL: [3.0, .6, 0, 18], fR: [3.0, -.6, 0, 18], spine: [-6, 0, 0], chest: [-10, 0, 0], head: [-16, 0, 0], sL: [-150, 0, 34], eL: [-18, 0, 0], sR: [-150, 0, 34], eR: [-18, 0, 0] },
  heat: { off: [0, -1.7, 0], fL: [3.4, .8, 0, 22], fR: [3.4, -.8, 0, 22], spine: [-6, 0, 0], chest: [-14, 0, 0], head: [12, 0, 0], sL: [22, 0, 52], eL: [-108, 40, 0], sR: [22, 0, 52], eR: [-108, 40, 0] },
  guard: { off: [0, -2.1, -.4], fL: [2.8, 2.2, 0, 10], fR: [3.0, -2.8, 0, 36], spine: [10, 0, 0], chest: [14, 0, 0], head: [-10, 0, 0], sL: [-92, -34, 0], eL: [-98, 0, 0], sR: [-84, -34, 0], eR: [-98, 0, 0] },
  hurt: { off: [0, -1.7, -1.4], fL: [2.8, 1.4, 0, 14], fR: [2.9, -3.6, 0, 40], spine: [-16, 12, 0], chest: [-22, 16, 0], head: [-26, 10, 0], sL: [-26, 0, 66], eL: [-40, 0, 0], sR: [10, 0, 58], eR: [-46, 0, 0] },
  kneel: { off: [0, -6.0, .2], fL: [2.4, 3.4, 0, 8], fR: [2.4, -4.6, 0, 14, 46], spine: [22, 0, 0], chest: [22, 0, 0], head: [22, 0, 0], sL: [-46, 0, 10], eL: [-30, 0, 0], sR: [-20, 0, 20], eR: [-30, 0, 0] },
  flex: { off: [0, -1.0, 0], fL: [3.3, .4, 0, 20], fR: [3.3, -.4, 0, 20], spine: [-4, 0, 0], chest: [-8, 0, 0], head: [-2, 0, 0], sL: [0, 0, 82], eL: [-112, 90, 0], sR: [0, 0, 82], eR: [-112, 90, 0] },
  vee: { off: [0, -.6, 0], fL: [3.3, .4, 0, 20], fR: [3.3, -.4, 0, 20], spine: [-3, 0, 0], chest: [-7, 0, 0], head: [-6, 0, 0], sL: [0, 0, 142], eL: [-4, 0, 0], sR: [0, 0, 142], eR: [-4, 0, 0] },
  swordUp: { off: [0, -1.2, 0], fL: [2.9, 1.6, 0, 14], fR: [3.0, -1.8, 0, 30], spine: [-4, -8, 0], chest: [-6, -8, 0], head: [-14, 10, 0], sL: [-10, 0, 40], eL: [-70, 0, 0], sR: [-158, 0, 16], eR: [-14, 0, 0], wR: [58, 0, 0] },
  swordReady: { off: [0, -2.2, 0], fL: [3.0, 3.4, 0, 8], fR: [3.2, -3.2, 0, 44], spine: [4, -20, 0], chest: [4, -30, 0], head: [-4, 44, 0], sL: [-60, 20, 20], eL: [-40, 0, 0], sR: [-40, 0, 62], eR: [-60, 0, 0], wR: [10, 0, 0] },
  slashEnd: { off: [0, -4.6, .6], fL: [2.6, 4.8, 0, 4], fR: [2.9, -4.6, 0, 30, 34], spine: [12, 10, 0], chest: [10, 12, 0], head: [-10, -8, 0], sL: [34, 0, 40], eL: [-60, 0, 0], sR: [-14, 0, 78], eR: [-6, 0, 0], wR: [74, 0, 0] },
  leap: { sL: [-30, 0, 96], eL: [-50, 40, 0], sR: [-160, 0, 16], eR: [-16, 0, 0], wR: [56, 0, 0], spine: [-10, 0, 0], chest: [-14, 0, 0], head: [6, 0, 0], hL: [-68, 0, 8], kL: [92, 0, 0], aL: [28, 0, 0], hR: [10, 0, 8], kR: [48, 0, 0], aR: [36, 0, 0] },
  dive: { sL: [40, 0, 60], eL: [-40, 0, 0], sR: [-70, 0, 14], eR: [-6, 0, 0], wR: [-40, 0, 0], spine: [18, 0, 0], chest: [16, 0, 0], head: [-26, 0, 0], hL: [-30, 0, 8], kL: [60, 0, 0], aL: [30, 0, 0], hR: [14, 0, 8], kR: [30, 0, 0], aR: [36, 0, 0] },
  fly: { sL: [-172, 0, 8], eL: [0, 0, 0], sR: [16, 0, 16], eR: [-20, 0, 0], spine: [0, 0, 0], chest: [-6, 0, 0], head: [-30, 0, 0], hL: [6, 0, 4], kL: [10, 0, 0], aL: [40, 0, 0], hR: [18, 0, 4], kR: [30, 0, 0], aR: [40, 0, 0] },
  akimbo: { off: [0, -.5, 0], fL: [2.9, .3, 0, 18], fR: [2.9, -.3, 0, 18], spine: [-2, 0, 0], chest: [-5, 0, 0], head: [-2, 0, 0], sL: [30, 0, 50], eL: [-78, -62, 0], wL: [0, 0, 0], sR: [30, 0, 50], eR: [-78, -62, 0], wR: [0, 0, 0] },
};
export const ZP = {
  idle: { off: [0, -.5, 0], fL: [3.6, -.4, 0, 18], fR: [3.7, -2.4, 0, 22], spine: [4, 0, 0], chest: [8, 6, 0], neck: [8, 0, 0], head: [4, 0, 0], jaw: [0, 0, 0], sL: [-34, 0, 30], eL: [-46, 0, 0], sR: [-52, 0, 30], eR: [-38, 0, 0], wL: [0, 0, 0], wR: [0, 0, 0], tail: [0, 0, 0], tail2: [0, 0, 0] },
  roar: { off: [0, -.9, 0], fL: [3.9, 0, 0, 24], fR: [3.9, -2, 0, 24], spine: [-8, 0, 0], chest: [-14, 0, 0], neck: [-16, 0, 0], head: [-10, 0, 0], jaw: [0, 0, 0], sL: [-96, 0, 74], eL: [-34, 0, 0], sR: [-96, 0, 74], eR: [-34, 0, 0] },
  raise: { off: [0, -1.4, -.8], fL: [3.7, .6, 0, 16], fR: [3.7, -3, 0, 24], spine: [-12, -14, 0], chest: [-16, -20, 0], neck: [14, 0, 0], head: [8, 0, 0], sL: [-168, 0, 22], eL: [-42, 0, 0], sR: [-40, 0, 40], eR: [-46, 0, 0] },
  slashL: { off: [0, -1.8, 1.6], fL: [3.7, 2.4, 0, 12], fR: [3.7, -3, 0, 24], spine: [16, -26, 0], chest: [18, -30, 0], neck: [-14, 0, 0], head: [-6, 0, 0], sL: [-38, -20, -8], eL: [-10, 0, 0], sR: [-150, 0, 30], eR: [-36, 0, 0] },
  slashR: { off: [0, -1.8, 2.2], fL: [3.7, 1.4, 0, 12], fR: [3.7, .6, 0, 16], spine: [16, 26, 0], chest: [18, 30, 0], neck: [-14, 0, 0], head: [-6, 0, 0], sL: [-10, 0, 46], eL: [-30, 0, 0], sR: [-38, -20, -8], eR: [-10, 0, 0] },
  hurt: { off: [0, -1.3, -2], fL: [3.7, .4, 0, 18], fR: [3.9, -3.8, 0, 26], spine: [-16, 10, 0], chest: [-24, 14, 0], neck: [-24, 0, 0], head: [-20, 0, 0], sL: [-30, 0, 82], eL: [-60, 0, 0], sR: [-20, 0, 76], eR: [-60, 0, 0] },
  drill: { off: [0, -2.4, .4], fL: [4.1, 1, 0, 16], fR: [4.1, -2.4, 0, 24], spine: [22, 0, 0], chest: [20, 0, 0], neck: [-20, 0, 0], head: [-18, 0, 0], sL: [-60, 0, 60], eL: [-30, 0, 0], sR: [-60, 0, 60], eR: [-30, 0, 0], tail: [70, 0, 0], tail2: [44, 0, 0], tail3: [40, 0, 0] },
  cannon: { off: [0, -1.6, 0], fL: [4.0, .6, 0, 20], fR: [4.0, -1.8, 0, 22], spine: [-4, 0, 0], chest: [-8, 0, 0], neck: [-30, 0, 0], head: [-20, 0, 0], jaw: [34, 0, 0], sL: [-10, 0, 78], eL: [-54, 0, 0], sR: [-10, 0, 78], eR: [-54, 0, 0] },
};
export const PP = { // pilot
  slide: { spine: [-6, 0, 0], chest: [8, 0, 0], head: [34, 0, 0], sL: [-150, 0, 38], eL: [-20, 0, 0], sR: [-150, 0, 38], eR: [-20, 0, 0], hL: [-26, 0, 10], kL: [16, 0, 0], aL: [10, 0, 0], hR: [-46, 0, 10], kR: [52, 0, 0], aR: [10, 0, 0] },
  tuck: { spine: [26, 0, 0], chest: [22, 0, 0], head: [20, 0, 0], sL: [-60, 0, 14], eL: [-96, 0, 0], sR: [-60, 0, 14], eR: [-96, 0, 0], hL: [-106, 0, 6], kL: [112, 0, 0], aL: [20, 0, 0], hR: [-106, 0, 6], kR: [112, 0, 0], aR: [20, 0, 0] },
  spread: { spine: [-8, 0, 0], chest: [-14, 0, 0], head: [-6, 0, 0], sL: [-20, 0, 118], eL: [-10, 0, 0], sR: [-20, 0, 118], eR: [-10, 0, 0], hL: [-10, 0, 26], kL: [16, 0, 0], aL: [30, 0, 0], hR: [-34, 0, 22], kR: [60, 0, 0], aR: [30, 0, 0] },
  sit: { spine: [0, 0, 0], chest: [4, 0, 0], head: [-2, 0, 0], sL: [-42, 0, 8], eL: [-58, 0, 0], sR: [-42, 0, 8], eR: [-58, 0, 0], hL: [-86, 0, 5], kL: [70, 0, 0], aL: [10, 0, 0], hR: [-86, 0, 5], kR: [70, 0, 0], aR: [10, 0, 0] },
  hero: { spine: [-2, 0, 0], chest: [-6, -10, 0], head: [2, 10, 0], sL: [-20, 0, 36], eL: [-108, 40, 0], sR: [-150, 0, 26], eR: [-8, 0, 0], hL: [-6, 0, 16], kL: [6, 0, 0], aL: [0, 0, 0], hR: [4, 0, 16], kR: [6, 0, 0], aR: [0, 0, 0] },
};

export class Game {
  constructor(canvas) {
    this.pipe = new Pipeline(canvas); this.scene = this.pipe.scene = new THREE.Scene(); this.fxs = this.pipe.fxScene = new THREE.Scene(); this.dir = new Director(this.pipe); this.scene.add(this.dir.streak); this.kit = new FXKit(this.scene, this.fxs, this.dir); this.ui = new UI(); this.cels = new Cels(this); this.audio = audio; this.rigs = []; this.st = { gems: 0, gemsMax: 1, rings: 0, ringsMax: 1, kills: 0, spirit: 0 }; this.set = null;
  }
  async load(prog) {
    const A = 'assets/models/'; const [v, z, p, j1, j2] = await Promise.all([buildModel(A + 'vyber.glb', PAINT), buildModel(A + 'zangiros.glb', ZPAINT), buildModel(A + 'pilot.glb', PPAINT), buildModel(A + 'jet.glb', PAINT), buildModel(A + 'jet.glb', PAINT)]); prog?.(.35);
    this.V = new Rig(v); this.Z = new Rig(z, { foot: { L: [3.4, -1], R: [-3.4, -1] }, fps: 10, breath: 1.6, breathF: 2.1 }); this.P = new Rig(p, { breath: 0 }); this.P.ik = false; this.rigs = [this.V, this.Z, this.P]; this.jet = j1; this.dj = j2; this.scene.add(v.root, z.root, p.root, j1.root);
    const n = v.nodes; n.dock.add(j2.root); j2.root.scale.setScalar(.92); for (const k of ['sword', 'cutter', 'palmL', 'palmR', 'wingL', 'wingR']) n[k].visible = false; n.wristR.add(n.sword); n.sword.position.set(-.05, -1.2, 0); this.scene.add(n.cutter); this.fold(1); z.nodes.tail.rotation.order = 'YXZ';
    const suit = p.mats.suit, wh = p.mats.white; this.look = (on) => { p.nodes.helmet.visible = on; p.nodes.hairhead.visible = !on; suit.uniforms.uColor.value.set(on ? 0xe8332c : 0x3a5fae); suit.uniforms.uShade.value.set(on ? 0x961532 : 0x1c2d6a); wh.uniforms.uColor.value.set(on ? 0xfaf4e4 : 0xd8432f); wh.uniforms.uShade.value.set(on ? 0xaca6c6 : 0x861a34); this.face.position.z = on ? .012 : -.026; this.face.scale.setScalar(on ? 1 : 1.02); };
    const fc = mkCanvas(256, 256); drawFront(fc.getContext('2d')); const fg = new THREE.PlaneGeometry(.215, .205, 12, 4), fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i); fp.setZ(i, .172 - 3.0 * x * x); } fg.computeVertexNormals(); this.face = new THREE.Mesh(fg, cel({ color: 0xffffff, shade: 0xc89a9a, map: new THREE.CanvasTexture(fc), line: .5, thr: -.35 })); this.face.position.y = .135; p.nodes.head.add(this.face); this.look(false);
    this.glass = j1.mats.glass; this.eyes(0); this.sets = {}; prog?.(.45); this.sets.city = buildCity(this.scene, this.fxs); prog?.(.6); this.sets.nature = buildNature(this.scene, this.fxs); prog?.(.75); this.sets.chute = buildChute(this.scene); this.sets.hangar = buildHangar(this.scene, this.fxs); prog?.(.85); this.use(null);
  }
  /** Wings of the docked jet: 0 = flight, 1 = V crest. */
  fold(k, j = this.dj) { for (const [n, s] of [['jwingL', 1], ['jwingR', -1]]) { const w = j.nodes[n]; w.rotation.order = 'ZXY'; w.rotation.set(Math.PI / 2 * clamp(k * 1.6), 0, s * .42 * clamp(k * 1.6 - .6)); } }
  eyes(v) { const m = this.V.m.mats.eye.uniforms; m.uColor.value.set(0x5a4a34).lerp(new THREE.Color(0xffee58), clamp(v)); m.uShade.value.set(0x3a2e2a).lerp(new THREE.Color(0xffc838), clamp(v)); m.uEmis.value = v * 1.35; }
  glow(mat, v, col) { const u = mat.uniforms; if (!mat.userData.c0) mat.userData.c0 = u.uColor.value.clone(); u.uColor.value.copy(mat.userData.c0).lerp(new THREE.Color(col ?? 0xffc040), clamp(v)); u.uEmis.value = v > 0 ? .4 + v * 1.3 : 0; }
  tintFlash(model, col = 0xffffff, s = .3, a = 1) { return tween(s, (t) => { for (const k in model.mats) { const u = model.mats[k].uniforms; u.uFlash.value = a * (1 - t); u.uFlashCol.value.set(col); } }); }
  /** Swap the active set and its light. */
  use(name) {
    this.set = name; for (const k in this.sets) { const s = this.sets[k], on = k === name; s.g.visible = on; s.g.userData.show = on; if (s.fg) s.fg.visible = on; } this.dir.sets = Object.values(this.sets).flatMap((s) => { if (s.fg) s.fg.userData.show = s.g.userData.show; return s.fg ? [s.g, s.fg] : [s.g]; }); this.dir.bg(false); this.dir.lines(false); this.kit.clear(); const sh = this.pipe.shadow; sh.on = name === 'city' || name === 'nature'; sh.size = 40; ({ city: setSunset, nature: setNature, chute: setChute, hangar: setHangar })[name]?.(); this.kit.ground = name === 'nature' ? () => -2.4 : () => 0; for (const r of this.rigs) { r.root.visible = false; r.on = false; } this.jet.root.visible = false; this.V.n.cutter.visible = false; G.uTime.value = T.now;
  }
  show(...r) { for (const k of r) { k.root.visible = true; k.on = true; } }
  update(dt) { for (const r of this.rigs) if (r.root.visible) r.update(dt); this.kit.update(dt); this.sets.city?.update?.(this.dir.cam); if (this.set === 'hangar') this.sets.hangar.update(); this.dir.update(dt); }
  /** Project a world point to stage coordinates 0..1. */
  scr(v) { const p = v.clone().project(this.dir.cam); return [clamp(p.x * .5 + .5, .08, .92), clamp(.5 - p.y * .5, .12, .85)]; }
  async skippable(fn) { this.ui.skip(true); input.flush(); T.skip = false; const off = T.each(() => { if (input.take('skip')) { T.skip = true; audio.vs?.stop?.(); } }); try { await fn(); } finally { off(); T.skip = false; this.ui.skip(false); this.ui.sub(null); } }
}
