// Star-Beast GARGOLA — the alien war machine (~33m). Faces +Z. Its left is +X.
import * as THREE from 'three';
import { MatSet } from '../materials.js';
import { mesh, group, box, sphere, cyl, cone, tbox, prism, lathe, flat, Rig } from '../build.js';
import { makeFlame, addMat } from '../fx.js';

export const GC = { purple: 0x7a3aa6, purpleD: 0x4d2470, olive: 0x86a62c, bone: 0xece2bd, orange: 0xf28a1e, dark: 0x2b2336, red: 0xe2261c, maw: 0x3a0f18 };

// curved, tapering horn built from segments; grows along +Y curving toward +Z then inward
function hornParts(mat, len = 9, r0 = 1.1, segs = 6, bend = 16, twist = 0) {
  const g = group();
  let parent = g;
  const sl = len / segs;
  for (let i = 0; i < segs; i++) {
    const ra = r0 * (1 - i / segs), rb = r0 * (1 - (i + 1) / segs);
    const seg = group([0, i === 0 ? 0 : sl, 0], [i === 0 ? 0 : bend, 0, twist]);
    seg.add(mesh(cyl(Math.max(rb, 0.02), ra, sl * 1.04, 10), mat, [0, sl / 2, 0]));
    parent.add(seg); parent = seg;
  }
  return g;
}

export function makeGargola() {
  const ms = new MatSet();
  const M = {
    purple: ms.cel(GC.purple, { spec: 18, specCol: 0xc79be8 }), purpleF: ms.cel(GC.purple), purpleD: ms.cel(GC.purpleD), olive: ms.cel(GC.olive), oliveS: ms.cel(GC.olive, { spec: 16, specCol: 0xd6ee88 }),
    bone: ms.cel(GC.bone), boneD: ms.cel(GC.bone, { double: true }), orange: ms.cel(GC.orange), dark: ms.cel(GC.dark), red: ms.cel(GC.red),
    maw: ms.cel(GC.maw, { shade: 0x1c060c }), eye: ms.cel(0xff3a2a, { unlit: true }), steel: ms.cel(0xb9bfd0), steelD: ms.cel(0xb9bfd0, { double: true }),
    glow: ms.cel(0xff9a30, { unlit: true }),
  };
  const root = group();
  const rig = new Rig(root);
  const J = rig.joints;
  rig.joint('hips', root, [0, 11.5, 0]);
  rig.joint('chest', J.hips, [0, 1.5, 0]);
  rig.joint('neck', J.chest, [0, 11.2, 2.6]);
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    rig.joint('shoulder' + n, J.chest, [s * 8.2, 8.6, 0.5]);
    rig.joint('elbow' + n, J['shoulder' + n], [s * 1.2, -6.2, 0]);
    rig.joint('wrist' + n, J['elbow' + n], [0, -6.0, 0]);
    rig.joint('hip' + n, J.hips, [s * 3.6, 0, 0]);
    rig.joint('knee' + n, J['hip' + n], [s * 0.4, -5.0, 0.6]);
    rig.joint('ankle' + n, J['knee' + n], [0, -4.9, -0.6]);
  }
  // ---- pelvis ----
  J.hips.add(mesh(sphere(4.4, 18, 12), M.purpleD, [0, 0.6, 0], null, [1.15, 0.7, 1]));
  J.hips.add(mesh(tbox(2.6, 3.4, 1.0, 0.5, 1), M.orange, [0, -1.2, 3.3], [8, 0, 0]));
  // ---- torso: huge armored barrel with a fanged maw ----
  const torso = mesh(sphere(1, 26, 18), M.purple, [0, 6.2, 0], null, [8.2, 7.4, 6.6]);
  J.chest.add(torso);
  // maw interior
  J.chest.add(mesh(sphere(1, 20, 12), M.maw, [0, 4.6, 4.2], null, [5.0, 2.5, 3.0]));
  const mawGlow = mesh(sphere(1, 14, 10), M.glow, [0, 4.5, 4.6], null, [3.0, 1.2, 2.4]);
  J.chest.add(mawGlow);
  // lips (olive ridge) + teeth
  const lipG = new THREE.TorusGeometry(1, 0.16, 8, 28);
  J.chest.add(mesh(lipG, M.olive, [0, 4.6, 5.4], [8, 0, 0], [5.0, 2.45, 2.4]));
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    const x = i * 1.02, k = 1 - Math.abs(i) / 5.2;
    const z = 5.6 + 1.75 * Math.sqrt(Math.max(0, 1 - (x / 5.2) ** 2)) - 0.3;
    J.chest.add(mesh(cone(0.5, 1.9 * k + 0.5, 6), M.bone, [x, 6.5 - (1 - k) * 1.3 + 0.1, z], [180, 0, 0]));
    J.chest.add(mesh(cone(0.45, 1.5 * k + 0.4, 6), M.bone, [x + 0.5 * Math.sign(-i), 2.75 + (1 - k) * 1.2, z], [0, 0, 0]));
  }
  // chest plates above the maw
  for (const s of [1, -1]) {
    J.chest.add(mesh(tbox(3.6, 2.6, 1.0, 0.7, 1), M.olive, [s * 2.6, 9.3, 5.25], [-28, s * 14, s * 6]));
    J.chest.add(mesh(sphere(0.7, 10, 8), M.orange, [s * 2.6, 9.5, 5.7]));
  }
  // dorsal spikes
  for (let i = 0; i < 5; i++) {
    const a = (-30 + i * 34) * Math.PI / 180;
    const y = 6.2 + Math.cos(a) * 7.2, z = -Math.sin(a) * 6.4 - 0.2;
    if (z < -0.5 || i === 0) J.chest.add(mesh(cone(1.0, 4.2 - Math.abs(i - 2) * 0.6, 4), M.bone, [0, y, Math.min(z, -1.6)], [-(a * 180 / Math.PI) - 20, 0, 0]));
  }
  // ---- head: low dome with a single eye ----
  const head = group(); J.neck.add(head);
  head.add(mesh(sphere(3.0, 20, 14), M.oliveS, [0, 1.2, 0], null, [1.1, 0.95, 1.1]));
  head.add(mesh(sphere(1.55, 16, 12), M.dark, [0, 1.3, 2.2], null, [1.25, 1, 0.9]));
  const eye = mesh(sphere(1.0, 16, 12), M.eye, [0, 1.3, 3.2], null, [1.15, 0.9, 0.6]);
  head.add(eye);
  const pupil = mesh(sphere(0.34, 10, 8), ms.cel(0xfff6a0, { unlit: true }), [0, 1.3, 3.72]);
  head.add(pupil);
  // brow ridge + jaw mandibles
  head.add(mesh(prism([[-2.6, 0.9], [0, 0], [2.6, 0.9], [2.6, 0.2], [0, -0.75], [-2.6, 0.2]], 1.5), M.purpleF, [0, 2.6, 2.4], [14, 0, 0]));
  for (const s of [1, -1]) {
    head.add(mesh(cone(0.6, 2.6, 5), M.bone, [s * 1.7, -0.9, 2.3], [200, 0, s * 18]));
    head.add(mesh(sphere(1.2, 12, 8), M.purple, [s * 3.0, 1.9, -0.2]));
  }
  // barrier horns (breakable)
  const horns = [];
  for (const s of [1, -1]) {
    const hg = group([s * 3.0, 2.2, -0.2], [-8, 0, -s * 62]);
    const h = hornParts(M.bone, 10.5, 1.25, 6, 0, s * 19);
    hg.add(h);
    // gold barrier band
    hg.add(mesh(cyl(1.38, 1.38, 0.7, 10), M.orange, [0, 0.9, 0]));
    head.add(hg); horns.push(hg);
  }
  // ---- arms ----
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const sh = J['shoulder' + n], el = J['elbow' + n], wr = J['wrist' + n];
    sh.add(mesh(sphere(3.2, 16, 12), M.oliveS, [s * 0.6, 0.4, 0]));
    for (let i = 0; i < 3; i++) sh.add(mesh(cone(0.8, 3.4, 5), M.bone, [s * (1.6 + i * 0.5), 2.6 - i * 0.6, (i - 1) * 1.9], [(i - 1) * 28, 0, -s * (28 + i * 14)]));
    sh.add(mesh(cyl(1.7, 1.5, 4.6, 12), M.purple, [s * 0.9, -3.4, 0], [0, 0, s * 9]));
    el.add(mesh(sphere(1.9, 12, 10), M.dark));
    el.add(mesh(lathe([[0, -0.4], [1.6, -0.6], [2.3, -2.6], [2.4, -4.6], [1.9, -5.6], [0, -5.6]], 14), M.oliveS));
    el.add(mesh(cyl(2.5, 2.5, 0.6, 14), M.orange, [0, -4.4, 0]));
  }
  // right arm: DEATH SAW
  const saw = group([0, -2.4, 0]); J.wristR.add(saw);
  J.wristR.add(mesh(box(1.2, 3.0, 1.6), M.dark, [0, -0.6, 0]));
  const sawDisc = group(); saw.add(sawDisc);
  const teethPts = []; const T = 14;
  for (let i = 0; i < T; i++) { const a0 = (i / T) * Math.PI * 2, a1 = ((i + 0.72) / T) * Math.PI * 2; teethPts.push([Math.cos(a0) * 4.4, Math.sin(a0) * 4.4], [Math.cos(a1) * 3.3, Math.sin(a1) * 3.3]); }
  const discG = prism(teethPts, 0.35); discG.rotateY(Math.PI / 2);
  sawDisc.add(mesh(discG, M.steelD));
  sawDisc.add(mesh(cyl(1.5, 1.5, 0.7, 12), M.orange, null, [0, 0, 90]));
  sawDisc.add(mesh(cyl(0.6, 0.6, 0.9, 8), M.dark, null, [0, 0, 90]));
  // left arm: HELL CLAW
  const claw = group([0, -0.4, 0]); J.wristL.add(claw);
  claw.add(mesh(sphere(1.7, 12, 10), M.dark));
  const claws = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    const c = group([Math.cos(a) * 1.0, -0.6, Math.sin(a) * 1.0], [0, 0, 0]);
    c.rotation.set(0, -a + Math.PI / 2, 0);
    const inner = group(null, [-34, 0, 0]);
    const h = hornParts(M.bone, 7.5, 1.15, 4, -26, 0); h.rotation.x = Math.PI;
    inner.add(h); c.add(inner); claw.add(c); claws.push(inner);
  }
  // ---- legs ----
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const hp = J['hip' + n], kn = J['knee' + n], an = J['ankle' + n];
    hp.add(mesh(sphere(2.9, 14, 10), M.purple, [0, -1.6, 0], null, [1, 1.25, 1.05]));
    kn.add(mesh(sphere(1.9, 12, 10), M.dark));
    kn.add(mesh(cone(0.9, 2.6, 5), M.bone, [0, 0.4, 1.9], [60, 0, 0]));
    kn.add(mesh(lathe([[0, -0.3], [1.7, -0.5], [2.6, -2.4], [2.9, -4.2], [2.5, -4.9], [0, -4.9]], 14), M.oliveS));
    an.add(mesh(tbox(5.0, 1.7, 5.4, 0.7, 0.75), M.purpleD, [0, -0.75, 0.9]));
    for (let i = -1; i <= 1; i++) an.add(mesh(cone(0.75, 2.6, 5), M.bone, [i * 1.6, -1.0, 4.2], [96, 0, 0]));
  }
  // maw flame for attacks
  const eyeGlow = (k) => { M.eye.uniforms.uEmissive.value.setRGB(1.6 * k, 0.3 * k, 0.1 * k); };
  const mawOn = (k) => { M.glow.uniforms.uColor.value.setRGB(0.25 + 0.75 * k, 0.1 + 0.5 * k, 0.08 + 0.1 * k); M.glow.uniforms.uEmissive.value.setRGB(0.9 * k, 0.4 * k, 0.05 * k); };
  mawOn(0.25);
  rig.apply();
  return { root, rig, ms, M, head, horns, saw, sawDisc, claws, eye, pupil, eyeGlow, mawOn, height: 33 };
}

export const GP = {
  stand: {
    hips: [6, 0, 0], chest: [8, 0, 0], neck: [-6, 0, 0],
    shoulderL: [-8, 0, 20], shoulderR: [-8, 0, -20], elbowL: [-30, 0, -6], elbowR: [-30, 0, 6],
    hipL: [-14, 6, 10], hipR: [-14, -6, -10], kneeL: [30, 0, 0], kneeR: [30, 0, 0], ankleL: [-22, 0, -10], ankleR: [-22, 0, 10],
  },
  roar: {
    hips: [-4, 0, 0], chest: [-14, 0, 0], neck: [-24, 0, 0],
    shoulderL: [-40, 0, 76], shoulderR: [-40, 0, -76], elbowL: [-70, 0, 0], elbowR: [-70, 0, 0],
    hipL: [-10, 10, 16], hipR: [-10, -10, -16], kneeL: [26, 0, 0], kneeR: [26, 0, 0], ankleL: [-12, 0, -16], ankleR: [-12, 0, 16],
  },
  sawWind: {
    hips: [0, -26, 0], chest: [-4, -24, 0], neck: [0, 40, 0],
    shoulderL: [-50, 0, 24], shoulderR: [70, 0, -50], elbowL: [-50, 0, 0], elbowR: [-70, 0, 0],
    hipL: [-24, 8, 10], hipR: [0, -8, -12], kneeL: [34, 0, 0], kneeR: [26, 0, 0], ankleL: [-12, 0, -10], ankleR: [-26, 0, 10],
  },
  sawThrow: {
    hips: [10, 22, 0], chest: [14, 24, 0], neck: [-14, -36, 0],
    shoulderL: [30, 0, 30], shoulderR: [-96, 0, -10], elbowL: [-60, 0, 0], elbowR: [-8, 0, 0],
    hipL: [0, 8, 10], hipR: [-30, -8, -12], kneeL: [28, 0, 0], kneeR: [40, 0, 0], ankleL: [-28, 0, -10], ankleR: [-10, 0, 10],
  },
  clawWind: {
    hips: [0, 26, 0], chest: [-8, 24, 0], neck: [0, -36, 0],
    shoulderL: [-150, 0, 30], shoulderR: [-20, 0, -30], elbowL: [-50, 0, 0], elbowR: [-60, 0, 0],
    hipL: [0, 8, 10], hipR: [-24, -8, -12], kneeL: [26, 0, 0], kneeR: [34, 0, 0], ankleL: [-26, 0, -10], ankleR: [-12, 0, 10],
  },
  clawStrike: {
    hips: [16, -24, 0], chest: [20, -26, 0], neck: [-20, 40, 0],
    shoulderL: [-70, 0, -30], shoulderR: [30, 0, -40], elbowL: [-24, 0, 0], elbowR: [-60, 0, 0],
    hipL: [-34, 8, 10], hipR: [4, -8, -12], kneeL: [44, 0, 0], kneeR: [30, 0, 0], ankleL: [-12, 0, -10], ankleR: [-32, 0, 10],
  },
  beamCharge: {
    hips: [-4, 0, 0], chest: [-12, 0, 0], neck: [-10, 0, 0],
    shoulderL: [10, 0, 50], shoulderR: [10, 0, -50], elbowL: [-90, 0, 0], elbowR: [-90, 0, 0],
    hipL: [-12, 8, 14], hipR: [-12, -8, -14], kneeL: [28, 0, 0], kneeR: [28, 0, 0], ankleL: [-16, 0, -14], ankleR: [-16, 0, 14],
  },
  beamFire: {
    hips: [12, 0, 0], chest: [16, 0, 0], neck: [-22, 0, 0],
    shoulderL: [24, 0, 36], shoulderR: [24, 0, -36], elbowL: [-50, 0, 0], elbowR: [-50, 0, 0],
    hipL: [-26, 8, 14], hipR: [-26, -8, -14], kneeL: [40, 0, 0], kneeR: [40, 0, 0], ankleL: [-16, 0, -14], ankleR: [-16, 0, 14],
  },
  bindFire: {
    hips: [-10, 0, 0], chest: [-18, 0, 0], neck: [12, 0, 0],
    shoulderL: [-20, 0, 70], shoulderR: [-20, 0, -70], elbowL: [-40, 0, 0], elbowR: [-40, 0, 0],
    hipL: [-8, 10, 16], hipR: [-8, -10, -16], kneeL: [26, 0, 0], kneeR: [26, 0, 0], ankleL: [-18, 0, -16], ankleR: [-18, 0, 16],
  },
  hit: {
    hips: [-10, 8, 0], chest: [-20, 10, 0], neck: [20, -10, 0],
    shoulderL: [20, 0, 60], shoulderR: [-10, 0, -70], elbowL: [-40, 0, 0], elbowR: [-60, 0, 0],
    hipL: [-20, 6, 10], hipR: [4, -6, -10], kneeL: [16, 0, 0], kneeR: [34, 0, 0], ankleL: [4, 0, -10], ankleR: [-36, 0, 10],
  },
  stun: {
    hips: [14, 0, 0], chest: [26, 0, 6], neck: [30, 10, 0],
    shoulderL: [-10, 0, 10], shoulderR: [-10, 0, -10], elbowL: [-10, 0, 0], elbowR: [-10, 0, 0],
    hipL: [-30, 6, 10], hipR: [-30, -6, -10], kneeL: [50, 0, 0], kneeR: [50, 0, 0], ankleL: [-20, 0, -10], ankleR: [-20, 0, 10],
  },
  death: {
    hips: [-14, 0, 0], chest: [-30, 0, 0], neck: [-40, 0, 0],
    shoulderL: [-30, 0, 100], shoulderR: [-30, 0, -100], elbowL: [-30, 0, 0], elbowR: [-30, 0, 0],
    hipL: [-6, 10, 18], hipR: [-6, -10, -18], kneeL: [20, 0, 0], kneeR: [20, 0, 0], ankleL: [-10, 0, -18], ankleR: [-10, 0, 18],
  },
};
