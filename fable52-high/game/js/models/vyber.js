// VYBER 5 — the hero super robot (~30m tall). Faces +Z. Its left is +X.
import * as THREE from 'three';
import { MatSet } from '../materials.js';
import { mesh, group, box, sphere, cyl, cone, tbox, prism, lathe, flat, Rig, setLayer } from '../build.js';
import { LAYER_FX } from '../render.js';
import { makeFlame } from '../fx.js';

export const VC = { blue: 0x2449c4, blueD: 0x1b3690, white: 0xf3f0e6, red: 0xdc2b1c, gold: 0xf9c61c, navy: 0x252b48, cyan: 0x7af0ff, steel: 0xcfd6e6, amber: 0xffa51e };

function curvedBlade(len, w, curve, depth) {
  // leaf-like horn blade rising along +Y, curving toward +X
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(w * 1.4 + curve * 0.3, len * 0.35, curve, len);
  s.quadraticCurveTo(-w * 0.2 + curve * 0.25, len * 0.5, -w, 0.1);
  s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}

export function makeJet(ms = new MatSet()) {
  const M = {
    red: ms.cel(VC.red, { spec: 24, specCol: 0xffb09a }), white: ms.cel(VC.white), navy: ms.cel(VC.navy), gold: ms.cel(VC.gold),
    canopy: ms.cel(VC.amber, { spec: 14, shade: 0xc96a10, specCol: 0xfff6c8 }), blue: ms.cel(VC.blue),
  };
  const jet = group();
  jet.ms = ms;
  const body = group(); jet.add(body);
  // fuselage (lathe around Y, then laid along Z)
  const fus = lathe([[0.0, 1.55], [0.42, 1.3], [0.66, 0.3], [0.7, -1.2], [0.6, -2.1], [0.45, -2.3], [0, -2.3]], 14);
  fus.rotateX(Math.PI / 2); fus.scale(1, 0.78, 1);
  body.add(mesh(fus, M.red));
  const nose = lathe([[0, 1.5], [0.2, 1.05], [0.42, 0.0], [0, 0]], 14);
  nose.rotateX(Math.PI / 2); nose.scale(1, 0.78, 1);
  body.add(mesh(nose, M.white, [0, 0, 1.52]));
  const canopyPivot = group([0, 0.3, -0.35]); body.add(canopyPivot);
  canopyPivot.add(mesh(sphere(0.5, 16, 10), M.canopy, [0, 0.08, 0.9], null, [0.86, 0.72, 1.9]));
  jet.openCanopy = (k) => { canopyPivot.rotation.x = -k * 0.95; };
  body.add(mesh(box(0.56, 0.1, 1.25), M.navy, [0, 0.44, 0.6]));
  body.add(mesh(box(0.4, 0.34, 0.08), M.navy, [0, 0.6, 0.12], [-12, 0, 0]));
  canopyPivot.add(mesh(box(0.14, 0.1, 1.7), M.navy, [0, 0.32, 0.65]));
  // intakes
  for (const s of [1, -1]) {
    body.add(mesh(flat(cyl(0.34, 0.3, 2.4, 8)), M.navy, [s * 0.62, -0.18, -1.2], [90, 0, 0]));
    body.add(mesh(cyl(0.36, 0.36, 0.25, 12), M.gold, [s * 0.62, -0.18, -2.4], [90, 0, 0]));
    // tail fins
    const fin = prism([[0, 0], [1.3, 0], [1.75, 1.25], [1.2, 1.25]], 0.1); fin.rotateY(Math.PI / 2);
    body.add(mesh(fin, M.blue, [s * 0.55, 0.3, -0.6], [0, 0, -s * 18]));
  }
  // wings (fold up when docked)
  jet.wings = [];
  for (const s of [1, -1]) {
    const piv = group([s * 0.5, -0.05, -0.4]);
    const wg = prism([[0, 1.5], [2.5, -1.0], [2.6, -1.75], [0, -1.6]], 0.14); wg.rotateX(Math.PI / 2);
    const w = mesh(wg, M.white, null, null, [s, 1, 1]);
    if (s < 0) { w.material = ms.cel(VC.white, { double: true }); }
    piv.add(w);
    const tg = prism([[1.75, -0.25], [2.5, -1.0], [2.6, -1.75], [1.75, -1.7]], 0.2); tg.rotateX(Math.PI / 2);
    const tip = mesh(tg, ms.cel(VC.red, { double: true }), null, null, [s, 1, 1]);
    piv.add(tip);
    body.add(piv); jet.wings.push(piv); piv.userData.s = s;
  }
  body.add(mesh(prism([[0, 0], [0.5, 0.55], [0.5, 0.75], [0, 0.3], [-0.5, 0.75], [-0.5, 0.55]], 0.06), M.gold, [0, 0.36, 1.75], [-72, 0, 0]));
  // engine flames
  jet.flames = [];
  for (const s of [1, -1]) {
    const f = makeFlame(0.3, 2.6, 0xffe080, 0xff6a10);
    f.position.set(s * 0.62, -0.18, -2.5); f.rotation.x = -Math.PI / 2;
    body.add(f); jet.flames.push(f);
  }
  jet.setFlame = (k) => { for (const f of jet.flames) { f.visible = k > 0.01; f.scale.set(1, k, 1); } };
  jet.fold = (k) => { for (const w of jet.wings) w.rotation.z = w.userData.s * k * 80 * Math.PI / 180; };
  jet.setFlame(1);
  return jet;
}

export function makeVyber() {
  const ms = new MatSet();
  const M = {
    blue: ms.cel(VC.blue), white: ms.cel(VC.white), red: ms.cel(VC.red),
    blueS: ms.cel(VC.blue, { spec: 22, specCol: 0x8fb4ff }),
    gold: ms.cel(VC.gold), navy: ms.cel(VC.navy), steel: ms.cel(VC.steel),
    eye: ms.cel(0xfff27a, { emissive: 0x000000, unlit: true }),
    core: ms.cel(0x35d8f0, { spec: 8, specCol: 0xffffff, shade: 0x1493c4 }),
    goldD: ms.cel(VC.gold, { double: true }), redD: ms.cel(VC.red, { double: true }), whiteD: ms.cel(VC.white, { double: true }),
  };
  const root = group();
  const rig = new Rig(root);
  const J = rig.joints;
  rig.joint('hips', root, [0, 13.8, 0]);
  rig.joint('waist', J.hips, [0, 1.8, 0]);
  rig.joint('chest', J.waist, [0, 2.6, 0]);
  rig.joint('neck', J.chest, [0, 6.0, 0]);
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    rig.joint('shoulder' + n, J.chest, [s * 6.0, 4.6, 0]);
    rig.joint('elbow' + n, J['shoulder' + n], [s * 0.5, -4.6, 0]);
    rig.joint('wrist' + n, J['elbow' + n], [0, -4.7, 0]);
    rig.joint('hip' + n, J.hips, [s * 2.0, 0, 0]);
    rig.joint('knee' + n, J['hip' + n], [0, -5.4, 0]);
    rig.joint('ankle' + n, J['knee' + n], [0, -6.6, 0]);
  }

  // ---- pelvis ----
  J.hips.add(mesh(tbox(3.0, 2.9, 3.0, 1.9, 1.2), M.blue, [0, 0.35, 0]));
  J.hips.add(mesh(box(5.9, 0.55, 3.8), M.gold, [0, 1.55, 0]));
  const buckle = prism([[0, 1.0], [0.95, 0.3], [0.6, -0.8], [-0.6, -0.8], [-0.95, 0.3]], 0.5);
  J.hips.add(mesh(buckle, M.red, [0, 1.2, 1.95]));
  J.hips.add(mesh(prism([[0, 1.3], [1.25, 0.4], [0.8, -1.05], [-0.8, -1.05], [-1.25, 0.4]], 0.3), M.gold, [0, 1.2, 1.8]));
  // front skirt plates
  for (const s of [1, -1]) J.hips.add(mesh(tbox(1.9, 2.3, 0.5, 0.75, 1), M.white, [s * 1.75, -0.2, 1.75], [-8, 0, s * 6]));

  // ---- abdomen ----
  J.waist.add(mesh(cyl(2.35, 1.95, 2.7, 20), M.white, [0, 1.3, 0]));
  J.waist.add(mesh(cyl(2.2, 2.12, 0.28, 20), M.navy, [0, 0.75, 0]));
  J.waist.add(mesh(cyl(2.36, 2.28, 0.28, 20), M.navy, [0, 1.65, 0]));

  // ---- chest ----
  const chestG = prism([[-2.6, 0], [2.6, 0], [5.3, 3.3], [5.1, 6.0], [-5.1, 6.0], [-5.3, 3.3]], 4.4);
  J.chest.add(mesh(chestG, M.blue));
  // pectoral plate (red), raked forward
  const plateG = prism([[-2.3, 1.7], [2.3, 1.7], [5.0, 3.6], [4.8, 6.05], [-4.8, 6.05], [-5.0, 3.6]], 1.0);
  J.chest.add(mesh(plateG, M.red, [0, 0, 2.45]));
  // big gold V
  const V = prism([[0, 1.1], [5.25, 5.45], [5.25, 6.3], [3.9, 6.3], [0, 3.1], [-3.9, 6.3], [-5.25, 6.3], [-5.25, 5.45]], 0.6);
  J.chest.add(mesh(V, M.gold, [0, 0, 3.1]));
  // core gem
  J.chest.add(mesh(cyl(0.95, 0.95, 0.5, 5), M.gold, [0, 4.75, 3.0], [90, 0, 0]));
  const core = mesh(sphere(0.72, 16, 10), M.core, [0, 4.75, 3.2], null, [1, 1, 0.55]);
  J.chest.add(core);
  // vents on lower chest
  for (const s of [1, -1]) for (let i = 0; i < 2; i++) J.chest.add(mesh(box(1.3, 0.2, 0.2), M.navy, [s * 1.3, 0.55 + i * 0.5, 2.2]));
  // collar + back
  J.chest.add(mesh(cyl(1.6, 1.9, 0.7, 16), M.navy, [0, 6.2, 0]));
  J.chest.add(mesh(tbox(5.2, 4.2, 1.8, 0.8, 1), M.navy, [0, 3.6, -2.9]));
  for (const s of [1, -1]) {
    J.chest.add(mesh(cyl(0.7, 0.95, 1.6, 12), M.steel, [s * 1.4, 1.7, -3.3], [25, 0, 0]));
    // V wings on the back
    const wing = prism([[0, 0], [1.6, 0], [4.6, 6.4], [3.9, 6.6]], 0.35);
    J.chest.add(mesh(wing, M.redD, [s * 1.6, 3.4, -3.4], [0, s > 0 ? 0 : 180, s > 0 ? -22 : -22]));
  }

  // ---- arms ----
  const forearmG = lathe([[0, -0.2], [1.2, -0.3], [1.32, -0.9], [1.78, -3.6], [1.78, -4.35], [1.45, -4.6], [0, -4.6]], 18);
  const pauldG = tbox(4.0, 3.1, 4.6, 0.62, 0.78);
  const finG = prism([[0, 0], [2.2, 0], [3.2, 2.6]], 0.45);
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const sh = J['shoulder' + n], el = J['elbow' + n], wr = J['wrist' + n];
    sh.add(mesh(sphere(1.45), M.navy));
    sh.add(mesh(pauldG, M.red, [s * 1.0, 0.75, 0]));
    sh.add(mesh(box(4.1, 0.5, 4.7), M.gold, [s * 1.0, -0.72, 0]));
    sh.add(mesh(finG, M.goldD, [s * 1.3, 2.2, 0], [0, s > 0 ? 0 : 180, 0]));
    sh.add(mesh(cyl(1.08, 1.0, 3.4, 16), M.white, [s * 0.5, -2.6, 0]));
    el.add(mesh(sphere(1.2), M.navy));
    const fa = group(); el.add(fa);
    fa.add(mesh(forearmG, M.blueS));
    fa.add(mesh(cyl(1.5, 1.6, 0.55, 18), M.gold, [0, -1.25, 0]));
    fa.add(mesh(cyl(1.86, 1.86, 0.4, 18), M.gold, [0, -4.05, 0]));
    fa.add(mesh(prism([[1.25, -0.9], [2.9, -2.3], [1.75, -4.0]], 0.4), M.whiteD, null, [0, s > 0 ? 0 : 180, 0]));
    // fist
    const fist = group(); wr.add(fist);
    fist.add(mesh(box(2.3, 2.0, 2.4), M.red, [0, -1.15, 0.05]));
    fist.add(mesh(box(2.34, 0.9, 0.8), M.red, [0, -1.75, 1.3]));
    for (let i = -1; i <= 1; i++) fist.add(mesh(box(0.1, 1.5, 0.1), M.navy, [i * 0.58, -1.45, 1.72]));
    fist.add(mesh(box(0.7, 1.0, 1.3), M.red, [-s * 1.35, -1.0, 0.7]));
    fist.add(mesh(cyl(1.2, 1.3, 0.5, 14), M.navy, [0, -0.05, 0]));
    // move wrist pivot contents so forearm+fist can detach as one unit ("fa" holds both)
    el.remove(wr); fa.add(wr);
    rig['forearm' + n] = fa;
  }

  // ---- legs ----
  const shinG = lathe([[0, -0.3], [1.2, -0.4], [1.5, -1.0], [2.05, -2.6], [2.2, -4.2], [1.95, -5.9], [1.55, -6.5], [0, -6.5]], 18);
  const footG = prism([[-1.9, -1.8], [3.3, -1.8], [3.5, -1.15], [2.3, -0.4], [1.0, 0.45], [-1.3, 0.45], [-2.0, -0.6]], 3.0); footG.rotateY(-Math.PI / 2);
  const kneeG = prism([[0, 1.1], [1.0, 0.35], [0.65, -0.9], [-0.65, -0.9], [-1.0, 0.35]], 0.6);
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const hp = J['hip' + n], kn = J['knee' + n], an = J['ankle' + n];
    hp.add(mesh(sphere(1.5), M.navy));
    hp.add(mesh(cyl(1.55, 1.2, 4.4, 16), M.white, [0, -2.8, 0]));
    hp.add(mesh(box(0.5, 2.6, 0.3), M.blue, [0, -2.6, 1.3]));
    kn.add(mesh(sphere(1.3), M.navy));
    kn.add(mesh(kneeG, M.gold, [0, 0.1, 1.25], [-8, 0, 0]));
    kn.add(mesh(shinG, M.blueS));
    kn.add(mesh(cyl(1.62, 1.72, 0.5, 18), M.gold, [0, -1.2, 0]));
    kn.add(mesh(prism([[0, 0], [1.5, -1.6], [0.3, -4.2]], 0.4), M.redD, [s * 1.95, -1.6, -0.2], [0, s > 0 ? 0 : 180, 0]));
    an.add(mesh(sphere(1.25), M.navy));
    an.add(mesh(footG, M.red));
    an.add(mesh(box(3.2, 0.45, 5.6), M.navy, [0, -1.6, 0.72]));
    an.add(mesh(cyl(1.7, 1.85, 0.6, 16), M.gold, [0, 0.55, 0]));
  }

  // ---- head ----
  const head = group([0, 0.75, 0]); J.neck.add(head);
  head.scale.setScalar(1.18);
  J.neck.add(mesh(cyl(0.95, 1.05, 1.2, 12), M.navy, [0, 0.4, 0]));
  head.add(mesh(sphere(2.05, 22, 16), M.blueS, [0, 2.3, -0.2], null, [1.0, 1.06, 1.08]));
  // face mask
  const faceG = prism([[-1.3, 2.85], [1.3, 2.85], [1.38, 1.75], [0.62, 0.3], [-0.62, 0.3], [-1.38, 1.75]], 1.4);
  head.add(mesh(faceG, M.white, [0, 0, 1.4]));
  // chin guard with grill
  head.add(mesh(tbox(0.9, 1.0, 0.5, 1.75, 1), M.steel, [0, 0.9, 2.2], [-6, 0, 0]));
  for (let i = 0; i < 2; i++) head.add(mesh(box(0.8 + i * 0.3, 0.12, 0.12), M.navy, [0, 0.78 + i * 0.3, 2.46]));
  // nose ridge
  head.add(mesh(prism([[0, 0], [0.5, 0], [0, 1.0]], 0.22), M.white, [0, 1.42, 2.1], [0, -90, 0]));
  const sockG = prism([[-0.2, -0.18], [1.2, 0.12], [1.3, 0.62], [-0.2, 0.3]], 0.16);
  const eyeG = prism([[0.0, -0.02], [1.02, 0.2], [1.1, 0.5], [0.0, 0.24]], 0.2);
  const eyes = [];
  for (const s of [1, -1]) {
    head.add(mesh(sockG, ms.cel(VC.navy, { double: true }), [s * 0.14, 1.86, 2.1], null, [s, 1, 1]));
    const e = mesh(eyeG, M.eye, [s * 0.2, 1.86, 2.14], null, [s, 1, 1]);
    head.add(e); eyes.push(e);
    // cheek guards
    head.add(mesh(tbox(0.5, 2.5, 2.4, 1, 1.2), M.blue, [s * 1.62, 1.45, 0.75], [0, 0, s * 9]));
    // ear caps + antenna blades
    head.add(mesh(cyl(0.72, 0.72, 0.5, 14), M.red, [s * 2.1, 2.3, -0.1], [0, 0, 90]));
    head.add(mesh(cyl(0.38, 0.38, 0.62, 10), M.gold, [s * 2.1, 2.3, -0.1], [0, 0, 90]));
    const ant = prism([[0, 0], [0.55, 0.1], [-2.1, 3.3]], 0.16); ant.rotateY(-Math.PI / 2);
    head.add(mesh(ant, M.whiteD, [s * 2.38, 2.4, -0.1]));
  }
  // chevron brow (helmet brim)
  head.add(mesh(prism([[-1.75, 3.3], [0, 2.62], [1.75, 3.3], [1.75, 2.82], [0, 2.3], [-1.75, 2.82]], 1.2), M.blue, [0, 0.12, 1.72]));
  // forehead crest: kuwagata "V"
  const crestBase = prism([[0, -0.8], [0.8, 0], [0.55, 0.8], [-0.55, 0.8], [-0.8, 0]], 0.5);
  head.add(mesh(crestBase, M.red, [0, 3.5, 2.2], [-14, 0, 0]));
  for (const s of [1, -1]) {
    const b = mesh(curvedBlade(4.6, 0.8, 2.3, 0.34), M.goldD, [s * 0.35, 3.8, 2.1], [-14, s > 0 ? 0 : 180, -24]);
    head.add(b);
  }
  // cockpit dock on the crown
  head.add(mesh(cyl(1.0, 1.25, 0.5, 14), M.navy, [0, 4.3, -0.3]));
  const dock = group([0, 4.8, 0.0]); head.add(dock);

  // ---- weapons ----
  // Thunder Saber (held in right fist, blade along +Z of the fist)
  const saber = group([0, -1.2, 0.2]);
  const bladeS = new THREE.Shape(); bladeS.moveTo(-0.55, 0); bladeS.lineTo(0.55, 0); bladeS.lineTo(0.42, 13.6); bladeS.lineTo(0, 15.4); bladeS.lineTo(-0.42, 13.6);
  const bladeG = new THREE.ExtrudeGeometry(bladeS, { depth: 0.3, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.22, bevelSegments: 1 }); bladeG.translate(0, 0, -0.15);
  const sm = new MatSet();
  const bladeMat = sm.cel(0xf2faff, { shade: 0xa8c8f4, emissive: 0x1a2630, noHaze: true });
  const blade = mesh(bladeG, bladeMat, [0, 0, 1.9], [90, 0, 0]);
  saber.add(blade);
  saber.add(mesh(prism([[0, -0.3], [2.3, 0.9], [2.3, 1.5], [0, 0.6], [-2.3, 1.5], [-2.3, 0.9]], 0.6), M.gold, [0, 0, 1.5], [90, 0, 0]));
  saber.add(mesh(cyl(0.42, 0.42, 3.4, 10), M.navy, [0, 0, -0.2], [90, 0, 0]));
  saber.add(mesh(sphere(0.6, 10, 8), M.gold, [0, 0, -2.0]));
  saber.add(mesh(cyl(0.5, 0.5, 0.4, 5), M.red, [0, 0, 1.75], [0, 0, 0]));
  rig.joints.wristR.add(saber);
  saber.visible = false;

  // thruster flames (feet + back)
  const flames = [];
  for (const s of [1, -1]) {
    const f = makeFlame(1.4, 9, 0xfff0a0, 0xff7a18); f.position.set(0, -1.9, 0.5); f.rotation.x = Math.PI; J['ankle' + (s > 0 ? 'L' : 'R')].add(f); flames.push(f);
    const b = makeFlame(0.8, 6, 0xfff0a0, 0xff7a18); b.position.set(s * 1.4, 0.9, -3.6); b.rotation.x = Math.PI + 25 * Math.PI / 180; J.chest.add(b); flames.push(b);
  }
  const setFlame = (k) => { for (const f of flames) { f.visible = k > 0.01; f.scale.set(1, Math.max(k, 0.01), 1); } };
  setFlame(0);

  const eyeGlowOn = (k) => { for (const m of ms.all) if (m.uniforms.uUnlit.value) { m.uniforms.uColor.value.setRGB(1.0 * k + 0.12, 0.95 * k + 0.12, 0.48 * k + 0.16); m.uniforms.uEmissive.value.setRGB(0.5 * k, 0.4 * k, 0.05 * k); } };
  eyeGlowOn(1);
  const coreGlow = (k) => { M.core.uniforms.uEmissive.value.setRGB(0.6 * k, 1.6 * k, 2.0 * k); };

  rig.apply();
  return { root, rig, ms, M, head, dock, saber, bladeMat, core, eyes, setFlame, eyeGlowOn, coreGlow, height: 30 };
}

// ---------------- poses (degrees) ----------------
export const VP = {
  stand: {
    shoulderL: [4, 0, 9], shoulderR: [4, 0, -9], elbowL: [-14, 0, 0], elbowR: [-14, 0, 0],
    hipL: [-3, 0, 6], hipR: [-3, 0, -6], kneeL: [5, 0, 0], kneeR: [5, 0, 0], ankleL: [-2, 0, -6], ankleR: [-2, 0, 6],
  },
  // classic heroic stance: feet wide, fists at the hips
  hero: {
    chest: [-4, 0, 0], neck: [4, 0, 0],
    shoulderL: [10, 0, 32], shoulderR: [10, 0, -32], elbowL: [-78, 0, -30], elbowR: [-78, 0, 30], wristL: [0, 0, 0],
    hipL: [-4, 8, 14], hipR: [-4, -8, -14], kneeL: [6, 0, 0], kneeR: [6, 0, 0], ankleL: [-2, 0, -14], ankleR: [-2, 0, 14],
  },
  // battle-ready crouch
  ready: {
    hips: [6, -18, 0], waist: [4, 6, 0], chest: [6, 8, 0], neck: [-10, 6, 0],
    shoulderL: [-38, 0, 18], shoulderR: [16, 0, -24], elbowL: [-88, 0, 0], elbowR: [-96, 0, 0],
    hipL: [-34, 10, 12], hipR: [14, -8, -12], kneeL: [38, 0, 0], kneeR: [24, 0, 0], ankleL: [-10, 0, -10], ankleR: [-30, 0, 10],
  },
  guard: {
    hips: [8, 0, 0], waist: [6, 0, 0], chest: [8, 0, 0], neck: [-6, 0, 0],
    shoulderL: [-70, -30, 10], shoulderR: [-70, 30, -10], elbowL: [-112, 0, 0], elbowR: [-112, 0, 0],
    hipL: [-24, 8, 12], hipR: [6, -8, -12], kneeL: [32, 0, 0], kneeR: [30, 0, 0], ankleL: [-12, 0, -10], ankleR: [-30, 0, 10],
  },
  // meteor knuckle: wind up (right arm drawn back)
  punchWind: {
    hips: [0, -30, 0], waist: [0, -14, 0], chest: [-4, -22, 0], neck: [0, 50, 0],
    shoulderL: [-70, 0, 12], shoulderR: [50, 0, -30], elbowL: [-30, 0, 0], elbowR: [-120, 0, 0],
    hipL: [-30, 14, 12], hipR: [16, -10, -14], kneeL: [34, 0, 0], kneeR: [18, 0, 0], ankleL: [-6, 0, -10], ankleR: [-30, 0, 10],
  },
  punchFire: {
    hips: [6, 16, 0], waist: [4, 8, 0], chest: [6, 10, 0], neck: [-8, -26, 0],
    shoulderL: [40, 0, 26], shoulderR: [-94, 0, -4], elbowL: [-110, 0, 0], elbowR: [-4, 0, 0],
    hipL: [10, 10, 12], hipR: [-36, -10, -12], kneeL: [22, 0, 0], kneeR: [40, 0, 0], ankleL: [-28, 0, -10], ankleR: [-6, 0, 10],
  },
  // vyber flare: arms flung back, chest thrust out
  flareWind: {
    hips: [10, 0, 0], waist: [8, 0, 0], chest: [14, 0, 0], neck: [10, 0, 0],
    shoulderL: [-50, -40, 10], shoulderR: [-50, 40, -10], elbowL: [-120, 0, 0], elbowR: [-120, 0, 0],
    hipL: [-10, 8, 12], hipR: [-10, -8, -12], kneeL: [26, 0, 0], kneeR: [26, 0, 0], ankleL: [-16, 0, -12], ankleR: [-16, 0, 12],
  },
  flareFire: {
    hips: [-6, 0, 0], waist: [-8, 0, 0], chest: [-14, 0, 0], neck: [8, 0, 0],
    shoulderL: [34, 0, 58], shoulderR: [34, 0, -58], elbowL: [-50, 0, 0], elbowR: [-50, 0, 0],
    hipL: [-2, 10, 16], hipR: [-2, -10, -16], kneeL: [8, 0, 0], kneeR: [8, 0, 0], ankleL: [-2, 0, -16], ankleR: [-2, 0, 16],
  },
  // photon beam: lean in, one hand forward
  beam: {
    hips: [10, -10, 0], waist: [6, 0, 0], chest: [8, 4, 0], neck: [-14, 6, 0],
    shoulderL: [20, 0, 24], shoulderR: [20, 0, -24], elbowL: [-70, 0, 0], elbowR: [-70, 0, 0],
    hipL: [-30, 10, 12], hipR: [12, -8, -12], kneeL: [34, 0, 0], kneeR: [22, 0, 0], ankleL: [-10, 0, -10], ankleR: [-30, 0, 10],
  },
  // saber: raise to the sky
  saberRaise: {
    chest: [-8, 0, 0], neck: [-14, 0, 0], waist: [-4, 0, 0],
    shoulderR: [-176, 0, -8], elbowR: [-6, 0, 0], wristR: [84, 0, 0], shoulderL: [10, 0, 30], elbowL: [-70, 0, -24],
    hipL: [-4, 8, 14], hipR: [-4, -8, -14], kneeL: [6, 0, 0], kneeR: [6, 0, 0], ankleL: [-2, 0, -14], ankleR: [-2, 0, 14],
  },
  saberReady: {
    hips: [6, -30, 0], waist: [4, -8, 0], chest: [4, -10, 0], neck: [-6, 44, 0],
    shoulderR: [-50, 0, -50], elbowR: [-96, 0, 0], wristR: [30, 0, 0], shoulderL: [-58, 30, 0], elbowL: [-80, 0, 0],
    hipL: [-34, 14, 12], hipR: [16, -10, -14], kneeL: [40, 0, 0], kneeR: [24, 0, 0], ankleL: [-8, 0, -10], ankleR: [-34, 0, 10],
  },
  saberHigh: {
    hips: [-4, -10, 0], waist: [-6, 0, 0], chest: [-12, 0, 0], neck: [6, 8, 0],
    shoulderR: [-168, 0, 14], elbowR: [-30, 0, 0], wristR: [50, 0, 0], shoulderL: [-150, 0, -34], elbowL: [-60, 0, 0],
    hipL: [-20, 10, 12], hipR: [10, -8, -12], kneeL: [26, 0, 0], kneeR: [16, 0, 0], ankleL: [-8, 0, -10], ankleR: [-24, 0, 10],
  },
  saberSlash: {
    hips: [22, 14, 0], waist: [12, 6, 0], chest: [16, 8, 0], neck: [-26, -10, 0],
    shoulderR: [-38, 0, 24], elbowR: [-20, 0, 0], wristR: [60, 0, 0], shoulderL: [-30, 0, -20], elbowL: [-60, 0, 0],
    hipL: [-50, 10, 12], hipR: [20, -8, -12], kneeL: [56, 0, 0], kneeR: [44, 0, 0], ankleL: [-12, 0, -10], ankleR: [-50, 0, 10],
  },
  hit: {
    hips: [-12, 10, 0], waist: [-10, 0, 0], chest: [-16, 8, 0], neck: [18, -10, 0],
    shoulderL: [30, 0, 50], shoulderR: [-20, 0, -64], elbowL: [-50, 0, 0], elbowR: [-70, 0, 0],
    hipL: [-26, 8, 12], hipR: [16, -8, -12], kneeL: [10, 0, 0], kneeR: [36, 0, 0], ankleL: [6, 0, -10], ankleR: [-30, 0, 10],
  },
  kneel: {
    hips: [20, 0, 0], waist: [10, 0, 0], chest: [14, 0, 0], neck: [10, 0, 0],
    shoulderL: [-30, 0, 10], shoulderR: [-10, 0, -20], elbowL: [-60, 0, 0], elbowR: [-30, 0, 0],
    hipL: [-100, 6, 8], hipR: [-10, -6, -8], kneeL: [100, 0, 0], kneeR: [100, 0, 0], ankleL: [-20, 0, -8], ankleR: [-60, 0, 8],
  },
  bound: {
    hips: [-6, 0, 0], waist: [-6, 0, 0], chest: [-10, 0, 0], neck: [20, 14, 0],
    shoulderL: [6, 0, 4], shoulderR: [6, 0, -4], elbowL: [-20, 0, 14], elbowR: [-20, 0, -14],
    hipL: [-4, 0, 3], hipR: [-4, 0, -3], kneeL: [10, 0, 0], kneeR: [10, 0, 0], ankleL: [-4, 0, -3], ankleR: [-4, 0, 3],
  },
  breakFree: {
    hips: [4, 0, 0], chest: [-12, 0, 0], neck: [-20, 0, 0],
    shoulderL: [-20, 0, 80], shoulderR: [-20, 0, -80], elbowL: [-80, 0, 0], elbowR: [-80, 0, 0],
    hipL: [-8, 10, 20], hipR: [-8, -10, -20], kneeL: [18, 0, 0], kneeR: [18, 0, 0], ankleL: [-8, 0, -20], ankleR: [-8, 0, 20],
  },
  fly: {
    hips: [8, 0, 0], chest: [-6, 0, 0], neck: [-24, 0, 0],
    shoulderL: [-170, 0, -6], shoulderR: [-170, 0, 6], elbowL: [-8, 0, 0], elbowR: [-8, 0, 0],
    hipL: [6, 0, 3], hipR: [10, 0, -3], kneeL: [6, 0, 0], kneeR: [14, 0, 0], ankleL: [40, 0, 0], ankleR: [40, 0, 0],
  },
  victory: {
    chest: [-8, 0, 0], neck: [-12, 0, 0],
    shoulderR: [-172, 0, -12], elbowR: [-4, 0, 0], wristR: [84, 0, 0], shoulderL: [10, 0, 32], elbowL: [-78, 0, -30],
    hipL: [-4, 8, 14], hipR: [-4, -8, -14], kneeL: [6, 0, 0], kneeR: [6, 0, 0], ankleL: [-2, 0, -14], ankleR: [-2, 0, 14],
  },
  land: {
    hips: [24, 0, 0], waist: [8, 0, 0], chest: [10, 0, 0], neck: [-24, 0, 0],
    shoulderL: [-20, 0, 46], shoulderR: [-20, 0, -46], elbowL: [-60, 0, 0], elbowR: [-60, 0, 0],
    hipL: [-66, 12, 14], hipR: [-66, -12, -14], kneeL: [96, 0, 0], kneeR: [96, 0, 0], ankleL: [-30, 0, -12], ankleR: [-30, 0, 12],
  },
};
