// Ken Hagane — the pilot (1.8m). Faces +Z. Origin at the hips.
import * as THREE from 'three';
import { MatSet } from '../materials.js';
import { mesh, group, box, sphere, cyl, cone, tbox, prism, Rig } from '../build.js';

export function makePilot() {
  const ms = new MatSet();
  const C = { skin: 0xf6cba2, hair: 0x20203c, red: 0xdc2b1c, white: 0xf4f1e8, gold: 0xf9c61c, jacket: 0x2e6fd0, jeans: 0x2a3566, shoe: 0xf4f1e8, navy: 0x252b48, amber: 0xffa51e };
  const m = (c, o) => ms.cel(c, { noHaze: true, ...(c === C.skin ? { shade: 0xdd9c7c } : {}), ...o });
  const root = group();
  const rig = new Rig(root); rig.fps = 12;
  const J = rig.joints;
  rig.joint('hips', root, [0, 0, 0]);
  rig.joint('chest', J.hips, [0, 0.12, 0]);
  rig.joint('neck', J.chest, [0, 0.5, 0]);
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    rig.joint('shoulder' + n, J.chest, [s * 0.24, 0.42, 0]);
    rig.joint('elbow' + n, J['shoulder' + n], [0, -0.29, 0]);
    rig.joint('hip' + n, J.hips, [s * 0.1, -0.02, 0]);
    rig.joint('knee' + n, J['hip' + n], [0, -0.43, 0]);
  }
  const parts = { top: [], pants: [], boots: [], gloves: [] };
  const add = (set, parent, geo, pos, rot, scl) => { const o = mesh(geo, m(C.white), pos, rot, scl); parent.add(o); parts[set].push(o); return o; };
  add('pants', J.hips, tbox(0.3, 0.2, 0.2, 1.1, 1), [0, 0.02, 0]);
  add('top', J.chest, cyl(0.2, 0.14, 0.5, 12), [0, 0.25, 0], null, [1, 1, 0.66]);
  for (const s of [1, -1]) add('top', J.chest, sphere(0.085, 10, 8), [s * 0.22, 0.43, 0]);
  // the hero's scarf
  const scarf = group([0, 0.5, -0.08]); J.chest.add(scarf);
  scarf.add(mesh(cyl(0.105, 0.115, 0.07, 10), m(C.gold), [0, 0.02, 0.08]));
  const sc1 = mesh(box(0.13, 0.03, 0.36), m(C.gold), [0.03, 0, -0.2]), sc2 = mesh(box(0.11, 0.03, 0.3), m(C.gold), [-0.05, -0.02, -0.16]);
  scarf.add(sc1, sc2);
  const belt = mesh(cyl(0.17, 0.17, 0.06, 10), m(C.gold), [0, 0.0, 0], null, [1, 1, 0.7]); J.chest.add(belt);
  const collar = mesh(cyl(0.09, 0.12, 0.07, 10), m(C.white), [0, 0.5, 0]); J.chest.add(collar);
  // head
  const head = group([0, 0.14, 0]); J.neck.add(head);
  head.add(mesh(sphere(0.125, 14, 10), m(C.skin), null, null, [0.95, 1.08, 1]));
  head.add(mesh(box(0.05, 0.02, 0.02), m(C.hair), [0.05, 0.03, 0.115], [0, 0, -12]));
  head.add(mesh(box(0.05, 0.02, 0.02), m(C.hair), [-0.05, 0.03, 0.115], [0, 0, 12]));
  const hair = group(); head.add(hair);
  hair.add(mesh(sphere(0.14, 12, 8), m(C.hair), [0, 0.035, -0.025]));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; hair.add(mesh(cone(0.06, 0.2, 5), m(C.hair), [Math.cos(a) * 0.1, 0.13, Math.sin(a) * 0.1 - 0.03], [Math.sin(a) * 58, 0, -Math.cos(a) * 58])); }
  hair.add(mesh(cone(0.04, 0.1, 4), m(C.hair), [0.03, 0.09, 0.12], [110, 0, 0]));
  const helmet = group(); head.add(helmet);
  const shell = new THREE.SphereGeometry(0.17, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.78);
  helmet.add(mesh(shell, m(C.white, { double: true }), [0, 0.02, -0.01]));
  helmet.add(mesh(box(0.05, 0.03, 0.3), m(C.red), [0, 0.17, -0.02]));
  helmet.add(mesh(box(0.05, 0.16, 0.03), m(C.red), [0, 0.11, -0.165], [-30, 0, 0]));
  helmet.add(mesh(box(0.05, 0.12, 0.03), m(C.red), [0, 0.12, 0.14], [38, 0, 0]));
  for (const s of [1, -1]) helmet.add(mesh(cyl(0.045, 0.045, 0.03, 10), m(C.red), [s * 0.165, 0.0, 0], [0, 0, 90]));
  helmet.add(mesh(new THREE.SphereGeometry(0.155, 14, 8, -Math.PI * 0.35 + Math.PI / 2 - 0.55, 1.1 + 0.7, Math.PI * 0.32, Math.PI * 0.3), m(C.amber, { double: true, spec: 12 }), [0, 0.02, 0.02], [0, -90 + 0, 0]));
  // limbs
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    add('top', J['shoulder' + n], cyl(0.06, 0.055, 0.3, 8), [0, -0.14, 0]);
    add('top', J['elbow' + n], cyl(0.052, 0.048, 0.26, 8), [0, -0.13, 0]);
    add('gloves', J['elbow' + n], sphere(0.065, 8, 6), [0, -0.3, 0]);
    add('pants', J['hip' + n], cyl(0.085, 0.07, 0.44, 8), [0, -0.21, 0]);
    add('pants', J['knee' + n], cyl(0.068, 0.058, 0.36, 8), [0, -0.18, 0]);
    add('boots', J['knee' + n], cyl(0.075, 0.07, 0.2, 8), [0, -0.32, 0]);
    add('boots', J['knee' + n], box(0.12, 0.09, 0.27), [0, -0.44, 0.06]);
  }
  const setMat = (set, c) => { for (const o of parts[set]) o.material = m(c); };
  // level: 0 casual, 1 +boots, 2 +suit, 3 +helmet
  const setSuit = (lv) => {
    setMat('boots', lv >= 1 ? C.white : C.shoe); setMat('pants', lv >= 1 ? C.red : C.jeans);
    setMat('top', lv >= 2 ? C.red : C.jacket); setMat('gloves', lv >= 2 ? C.white : C.skin);
    belt.visible = lv >= 2; collar.visible = lv >= 2;
    helmet.visible = lv >= 3; hair.visible = lv < 3;
  };
  setSuit(3);
  rig.apply();
  return { root, rig, ms, setSuit, head, scarf };
}
export const PP = {
  stand: { shoulderL: [0, 0, 8], shoulderR: [0, 0, -8] },
  run: { hips: [14, 0, 0], shoulderL: [50, 0, 8], shoulderR: [-50, 0, -8], elbowL: [-70, 0, 0], elbowR: [-70, 0, 0], hipL: [-50, 0, 0], hipR: [30, 0, 0], kneeL: [50, 0, 0], kneeR: [70, 0, 0] },
  jump: { hips: [20, 0, 0], shoulderL: [-160, 0, 20], shoulderR: [-160, 0, -20], hipL: [-30, 0, 0], hipR: [10, 0, 0], kneeL: [60, 0, 0], kneeR: [30, 0, 0] },
  // lying back, feet first
  slide: { hips: [-30, 0, 0], chest: [8, 0, 0], neck: [12, 0, 0], shoulderL: [-14, 0, 58], shoulderR: [-14, 0, -58], elbowL: [-46, 0, 0], elbowR: [-46, 0, 0], hipL: [-56, 0, 16], hipR: [-62, 0, -16], kneeL: [16, 0, 0], kneeR: [34, 0, 0] },
  slideArms: { hips: [-22, 0, 0], chest: [0, 0, 0], neck: [-6, 0, 0], shoulderL: [-158, 0, 30], shoulderR: [-158, 0, -30], elbowL: [-14, 0, 0], elbowR: [-14, 0, 0], hipL: [-62, 0, 20], hipR: [-62, 0, -20], kneeL: [20, 0, 0], kneeR: [20, 0, 0] },
  sit: { hips: [0, 0, 0], shoulderL: [-50, 0, 6], shoulderR: [-50, 0, -6], elbowL: [-50, 0, 0], elbowR: [-50, 0, 0], hipL: [-86, 0, 4], hipR: [-86, 0, -4], kneeL: [70, 0, 0], kneeR: [70, 0, 0] },
  fall: { hips: [10, 0, 0], shoulderL: [-140, 0, 40], shoulderR: [-140, 0, -40], hipL: [-40, 0, 10], hipR: [-20, 0, -10], kneeL: [60, 0, 0], kneeR: [40, 0, 0] },
};
