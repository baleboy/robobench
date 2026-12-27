// DOLGAR — demon-beast of the Galdrel Empire: one burning eye, a second mouth in
// its belly, a crushing claw and a drill-whip.
import * as THREE from 'three';
import { toon } from '../engine/toon.js';
import { part, group, loft, ring, box, cyl, lathe, sphere, ext, tube, newId } from '../engine/geo.js';
import { onUpdate, lerp } from '../engine/core.js';
import { Rig } from './rig.js';

export function buildBeast() {
  const flash = { value: new THREE.Vector4(1, 1, 1, 0) };
  const t = (c, o = {}) => toon(c, { ...o, flash });
  const P = {
    skin: t('#74508f', { shade: '#361d55', hi: '#c9a2ea', spec: 1 }),
    skin2: t('#5a3b78', { shade: '#291546', hi: '#a883cf', spec: 1 }),
    olive: t('#7d8f3e', { shade: '#35451f', hi: '#cfe088', spec: 1 }),
    bone: t('#eadcae', { shade: '#a2775c', hi: '#fffbe4', spec: 1 }),
    orange: t('#ee8327', { shade: '#98322a', hi: '#ffd07a', spec: 1 }),
    dark: t('#221530', { shade: '#110a1c', hi: '#574070', spec: .6 }),
    maw: t('#8a1525', { shade: '#3c0618', unlit: false }),
    eye: t('#ff3020', { unlit: true, glow: 1.0 }),
    eyeCore: t('#fff2a0', { unlit: true, glow: 1.2 }),
    fire: t('#ff7a18', { unlit: true, glow: .06 }),
    ink: t('#12081a', { unlit: true }),
  };
  const root = new THREE.Group();
  const body = group(root);
  const hips = group(body, [0, 7.2, 0]);
  const joints = { body, hips };

  // pelvis
  part(hips, loft([[-1.4, ring.oct(2.6, 2.4, .3)], [.2, ring.oct(5.0, 3.6, .3)], [1.2, ring.oct(4.4, 3.2, .3)]]), P.skin2);
  part(hips, ext([[-1.4, .8], [1.4, .8], [.9, -1.0], [0, -2.0], [-.9, -1.0]], .6, .1), P.olive, [0, .2, 1.7]);

  // ---------------- torso with the belly maw
  const chest = group(hips, [0, 1.0, 0]);
  joints.chest = chest;
  part(chest, loft([
    [0, ring.oct(4.6, 3.4, .3)], [1.4, ring.oct(6.6, 4.6, .3, 0, -.1)], [3.6, ring.oct(8.2, 5.0, .3, 0, -.3)],
    [5.4, ring.oct(7.8, 4.4, .3, 0, -.5)], [6.6, ring.oct(5.0, 3.0, .3, 0, -.6)], [7.1, ring.oct(2.2, 1.6, .3, 0, -.6)],
  ], { smooth: 36 }), P.skin);
  // maw cavity
  part(chest, ext([[-2.7, 1.5], [-1.9, 3.5], [1.9, 3.5], [2.7, 1.5], [1.7, .2], [-1.7, .2]], .5), P.maw, [0, .2, 2.12]);
  const mawGlow = part(chest, ext([[-1.5, 1.6], [-1.0, 2.6], [1.0, 2.6], [1.5, 1.6], [.9, .9], [-.9, .9]], .2), P.fire, [0, .25, 2.38]);
  mawGlow.visible = false;
  // upper teeth fixed, lower jaw hinged
  const upper = group(chest, [0, 3.65, 2.55]);
  part(upper, ext([[-3.0, -.2], [-2.0, .55], [2.0, .55], [3.0, -.2], [2.2, -.3], [-2.2, -.3]], .7, .12), P.olive);
  for (let i = -3; i <= 3; i++) {
    const big = Math.abs(i) === 2;
    part(upper, ext([[-.28, 0], [.28, 0], [.05 * i / 3, big ? -1.15 : -.72]], .28, .04), P.bone, [i * .62, -.3, .2]);
  }
  const jaw = group(chest, [0, .45, 2.2]);
  part(jaw, ext([[-2.6, .9], [-1.8, -.6], [1.8, -.6], [2.6, .9], [1.9, .35], [-1.9, .35]], .9, .14), P.olive, [0, 0, .35]);
  for (let i = -2; i <= 2; i++) {
    const big = Math.abs(i) === 2;
    part(jaw, ext([[-.3, 0], [.3, 0], [0, big ? 1.1 : .7]], .28, .04), P.bone, [i * .72, .25, .68]);
  }
  joints.jaw = jaw;
  // pectoral plates with rivets
  for (const s of [-1, 1]) {
    part(chest, ext([[s * .25, 4.25], [s * 3.5, 4.0], [s * 3.3, 5.4], [s * 1.0, 6.1], [s * .25, 5.4]], .6, .14), P.olive, [0, 0, 1.55], [-.2, s * .14, 0]);
    part(chest, sphere(.28, 8, 6), P.orange, [s * 2.7, 4.6, 2.05]);
    part(chest, sphere(.22, 8, 6), P.orange, [s * 1.0, 5.45, 1.95]);
    for (let i = 0; i < 4; i++) part(chest, box(1.3 - i * .14, .26, .8, .3), P.bone, [s * (3.35 - i * .12), 2.9 - i * .65, 1.25], [0, s * .42, s * (.22 - i * .02)]);
  }
  // spine spikes
  for (let i = 0; i < 4; i++) {
    const h = 2.8 - i * .4;
    part(chest, tube([[0, 0, 0], [0, h * .55, -.8], [0, h * .85, -2.0]], k => .72 * (1 - k), 8, 8), P.bone, [0, 5.9 - i * 1.5, -2.3 + i * .12]);
  }

  // ---------------- head
  const head = group(chest, [0, 6.7, .9]);
  joints.head = head;
  part(head, loft([
    [-.4, ring.oct(1.9, 2.0, .3, 0, .3)], [.3, ring.oct(3.0, 2.7, .3, 0, .3)], [1.5, ring.oct(3.3, 2.8, .3, 0, .15)],
    [2.4, ring.oct(2.5, 2.2, .3, 0, -.1)], [2.8, ring.oct(1.1, 1.2, .3, 0, -.2)],
  ], { smooth: 40 }), P.skin2);
  part(head, ext([[-1.65, 1.95], [-.6, 1.45], [0, 1.85], [.6, 1.45], [1.65, 1.95], [1.4, 2.4], [0, 2.15], [-1.4, 2.4]], .6, .1), P.olive, [0, 0, 1.45]);
  part(head, cyl(.86, .86, .4, 20), P.ink, [0, 1.0, 1.55], [Math.PI / 2, 0, 0]);
  const eye = part(head, sphere(.62, 16, 12), P.eye, [0, 1.0, 1.58], null, [1, .82, .55]);
  part(head, box(.16, .58, .1, .4), P.eyeCore, [0, 1.0, 1.96]);
  for (const s of [-1, 1]) {
    part(head, tube([[s * 1.2, 1.8, .2], [s * 2.9, 2.7, .0], [s * 3.7, 4.3, .2], [s * 3.2, 5.9, .9]], k => .7 * (1 - k * .96), 16, 9), P.bone);
    part(head, tube([[s * 1.1, .2, 1.2], [s * 1.6, -.7, 1.9], [s * .55, -1.15, 2.35]], k => .34 * (1 - k * .9), 10, 7), P.bone);
    part(head, box(.7, .24, .3, .3), P.orange, [s * 1.22, .62, 1.55], [0, 0, s * .45]);
  }
  for (let i = -2; i <= 2; i++) part(head, ext([[-.16, 0], [.16, 0], [0, -.42]], .2, .02), P.bone, [i * .36, .02, 1.62]);

  // ---------------- shoulders
  for (const [s] of [[-1], [1]]) {
    part(chest, lathe([[1.9, -.5], [2.1, .4], [1.7, 1.3], [.9, 1.85], [.15, 2.0]], 14, 40), P.olive, [s * 4.4, 4.9, -.4], [0, 0, s * -.34]);
    for (let i = 0; i < 3; i++) {
      part(chest, tube([[0, 0, 0], [s * .6, .9, 0], [s * .8, 1.9 - i * .2, 0]], k => .42 * (1 - k), 8, 7), P.bone, [s * (4.4 + i * .6), 6.6 - i * .75, -.4 + (i - 1) * .85]);
    }
  }

  // ---------------- left arm: giant claw
  const shoulderL = group(chest, [4.6, 4.4, 0]);
  part(shoulderL, sphere(1.3, 12, 10), P.dark);
  part(shoulderL, loft([[-3.4, ring.oct(1.7, 1.7, .3)], [-1.6, ring.oct(2.3, 2.3, .3)], [-.3, ring.oct(1.7, 1.7, .3)]]), P.skin, [.5, 0, 0]);
  const elbowL = group(shoulderL, [.6, -3.6, 0]);
  part(elbowL, sphere(1.05, 12, 10), P.dark);
  part(elbowL, loft([[-3.2, ring.oct(3.0, 3.0, .3)], [-1.6, ring.oct(2.4, 2.4, .3)], [-.2, ring.oct(1.6, 1.6, .3)]]), P.olive);
  part(elbowL, box(3.25, .5, 3.25, .3), P.orange, [0, -3.0, 0]);
  const clawBase = group(elbowL, [0, -3.5, 0]);
  const clawA = group(clawBase, [.7, -.3, 0]), clawB = group(clawBase, [-.7, -.3, 0]);
  part(clawA, ext([[-.4, .6], [1.3, .2], [2.0, -1.4], [1.5, -3.0], [-.5, -4.1], [.55, -2.5], [.5, -1.4], [-.4, -.7]], 1.5, .22), P.skin2);
  part(clawB, ext([[.4, .5], [-1.0, .2], [-1.5, -1.2], [-1.1, -2.5], [.4, -3.4], [-.3, -2.1], [-.3, -1.2], [.4, -.6]], 1.2, .2), P.skin2);
  for (let i = 0; i < 3; i++) {
    part(clawA, ext([[0, .24], [0, -.24], [-.55, -.25]], .7, .03), P.bone, [.52, -1.45 - i * .55, 0]);
    part(clawB, ext([[0, .24], [0, -.24], [.5, -.25]], .6, .03), P.bone, [-.3, -1.35 - i * .5, 0]);
  }
  joints.shoulderL = shoulderL; joints.elbowL = elbowL; joints.clawA = clawA; joints.clawB = clawB;

  // ---------------- right arm: segmented drill-whip
  const shoulderR = group(chest, [-4.6, 4.4, 0]);
  part(shoulderR, sphere(1.3, 12, 10), P.dark);
  let cur = shoulderR;
  const whip = [];
  for (let i = 0; i < 5; i++) {
    const seg = group(cur, i === 0 ? [-.4, -.4, 0] : [0, -1.15, 0]);
    const r = 1.05 - i * .09;
    part(seg, lathe([[r * .5, -1.2], [r, -1.0], [r * 1.08, -.5], [r * .75, -.1], [r * .45, 0]], 14, 40), i % 2 ? P.olive : P.skin);
    whip.push(seg); cur = seg;
  }
  const drill = group(cur, [0, -1.2, 0]);
  const spinner = group(drill);
  part(drill, cyl(1.0, 1.0, .5, 16), P.orange, [0, -.2, 0]);
  part(spinner, lathe([[.02, -3.6], [.35, -2.7], [.7, -1.6], [1.05, -.45]], 6, 10), P.bone, [0, 0, 0]);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2;
    part(spinner, tube([[Math.cos(a) * 1.05, -.5, Math.sin(a) * 1.05], [Math.cos(a + 2) * .72, -1.6, Math.sin(a + 2) * .72], [Math.cos(a + 4) * .34, -2.7, Math.sin(a + 4) * .34], [0, -3.7, 0]], k => .14 * (1 - k * .6), 16, 5), P.dark);
  }
  joints.shoulderR = shoulderR;
  whip.forEach((w, i) => joints['whip' + i] = w);

  // ---------------- legs
  for (const [s, S] of [[-1, 'R'], [1, 'L']]) {
    const hip = group(hips, [s * 2.3, -.3, 0]);
    part(hip, sphere(1.2, 12, 10), P.dark);
    part(hip, loft([[-3.0, ring.oct(1.8, 2.0, .3)], [-1.4, ring.oct(3.0, 3.2, .3)], [.3, ring.oct(2.4, 2.6, .3)]]), P.skin, [s * .25, 0, .2]);
    const knee = group(hip, [s * .5, -3.0, .5]);
    part(knee, sphere(1.0, 12, 10), P.olive);
    part(knee, tube([[0, 0, .5], [0, .3, 1.5], [0, 1.1, 2.0]], k => .45 * (1 - k), 8, 7), P.bone);
    part(knee, loft([[-3.2, ring.oct(2.8, 3.0, .3, 0, 0)], [-1.9, ring.oct(2.6, 2.8, .3, 0, -.5)], [0, ring.oct(1.6, 1.8, .3)]]), P.olive);
    const ankle = group(knee, [0, -3.15, 0]);
    part(ankle, loft([[-.75, ring.oct(3.4, 3.6, .3, 0, .4)], [0, ring.oct(3.0, 3.0, .3, 0, .2)], [.45, ring.oct(1.8, 1.8, .3)]]), P.skin2);
    for (const [dx, ry] of [[-1.15, -.4], [0, 0], [1.15, .4]]) {
      part(ankle, tube([[0, 0, 0], [0, .15, .9], [0, -.55, 1.9]], k => .5 * (1 - k * .92), 8, 7), P.bone, [dx, -.25, 1.85], [0, ry, 0]);
    }
    joints['hip' + S] = hip; joints['knee' + S] = knee; joints['ankle' + S] = ankle;
  }

  // ---------------- tail
  const tail = [];
  let tc = group(hips, [0, -.3, -1.7]);
  for (let i = 0; i < 7; i++) {
    const seg = i === 0 ? tc : group(tc, [0, 0, -1.25]);
    const r = 1.15 - i * .12;
    part(seg, lathe([[r * .65, -1.3], [r, -.9], [r * .85, -.2], [r * .5, .1]], 10, 40), i % 2 ? P.skin2 : P.olive, [0, 0, 0], [Math.PI / 2, 0, 0]);
    if (i % 2 === 0) part(seg, ext([[-.35, 0], [.35, 0], [-.1, 1.1]], .2, .03), P.bone, [0, r * .8, -.6], [0, Math.PI / 2, 0]);
    tail.push(seg); tc = seg;
  }
  part(tc, tube([[0, 0, -.9], [0, .2, -2.2], [0, 1.2, -3.2]], k => .5 * (1 - k), 10, 7), P.bone);

  const rig = new Rig(joints);
  rig.breath = 1.6;

  const state = { jawOpen: 0, jawCur: 0, spin: 1, sway: 1 };
  onUpdate((dt, time) => {
    state.jawCur = lerp(state.jawCur, state.jawOpen, 1 - Math.exp(-dt * 10));
    const s = Math.floor(time * 12) / 12;
    jaw.rotation.x = state.jawCur * .95 + Math.max(0, Math.sin(s * 2.1)) * .05;
    mawGlow.visible = state.jawCur > .4;
    spinner.rotation.y += dt * 9 * state.spin;
    tail.forEach((seg, i) => {
      seg.rotation.y = Math.sin(s * 1.7 - i * .6) * .13 * state.sway;
      seg.rotation.x = i === 0 ? -.45 : (i > 3 ? .2 : .02);
    });
  });
  const eyeMat = eye.material;
  const setEyes = on => eye.material = on ? eyeMat : P.dark;
  return { root, body, rig, P, flash, head, chest, jaw, state, eye, setEyes, clawBase, drill, mawGlow, joints };
}

const D = Math.PI / 180;
const r = (x = 0, y = 0, z = 0, px = 0, py = 0, pz = 0) => [x * D, y * D, z * D, px, py, pz];
const whipPose = (x, z) => Object.fromEntries([0, 1, 2, 3, 4].map(i => ['whip' + i, r(x, 0, z)]));
// The rig mirrors y/z for joints ending in R, so "outward" is positive on both sides.
export const BP = {
  idle: {
    chest: r(10), head: r(-6),
    shoulderL: r(-14, 0, 28), elbowL: r(-42, 0, -8), clawA: r(0, 0, 14), clawB: r(0, 0, -14),
    shoulderR: r(-8, 0, 40), ...whipPose(-11, -7),
    hipR: r(-18, 0, 12), kneeR: r(38), ankleR: r(-20, 0, -12), hipL: r(-18, 0, 12), kneeL: r(38), ankleL: r(-20, 0, -12),
  },
  roar: {
    body: r(0, 0, 0, 0, .3, 0), chest: r(-14), head: r(-22),
    shoulderL: r(-20, 0, 115), elbowL: r(-50, 0, 30), clawA: r(0, 0, 34), clawB: r(0, 0, -34),
    shoulderR: r(-16, 0, 120), ...whipPose(-8, 10),
    hipR: r(-6, 0, 18), kneeR: r(14), ankleR: r(-8, 0, -18), hipL: r(-6, 0, 18), kneeL: r(14), ankleL: r(-8, 0, -18),
  },
  clawBack: {
    body: r(-4, 0, 0, 0, -.6, -.8), chest: r(0, 34), head: r(0, -28),
    shoulderL: r(36, 0, 58), elbowL: r(-80), clawA: r(0, 0, 38), clawB: r(0, 0, -38),
    shoulderR: r(-40, 0, 24), ...whipPose(-14, -4),
    hipR: r(-34, 0, 14), kneeR: r(52), ankleR: r(-18, 0, -14), hipL: r(6, 0, 14), kneeL: r(30), ankleL: r(-36, 0, -14),
  },
  clawStrike: {
    body: r(14, 0, 0, 0, -1.0, 1.0), chest: r(12, -32), head: r(-20, 24),
    shoulderL: r(-100, 0, -4), elbowL: r(-6), clawA: r(0, 0, -4), clawB: r(0, 0, 4),
    shoulderR: r(30, 0, 56), ...whipPose(-4, -8),
    hipR: r(20, 0, 14), kneeR: r(24), ankleR: r(-44, 0, -14), hipL: r(-52, 0, 14), kneeL: r(60), ankleL: r(-18, 0, -14),
  },
  whipOut: {
    chest: r(6, 26), head: r(-6, -22),
    shoulderR: r(-92, 0, 4), ...whipPose(0, 0),
    shoulderL: r(20, 0, 46), elbowL: r(-60),
    hipR: r(-40, 0, 14), kneeR: r(46), ankleR: r(-10, 0, -14), hipL: r(10, 0, 14), kneeL: r(30), ankleL: r(-38, 0, -14),
  },
  beam: {
    body: r(0, 0, 0, 0, -.4, 0), chest: r(20), head: r(-8),
    shoulderL: r(20, 0, 55), elbowL: r(-70), clawA: r(0, 0, 20), clawB: r(0, 0, -20),
    shoulderR: r(20, 0, 55), ...whipPose(-18, -5),
    hipR: r(-22, 0, 17), kneeR: r(44), ankleR: r(-22, 0, -17), hipL: r(-22, 0, 17), kneeL: r(44), ankleL: r(-22, 0, -17),
  },
  hellCharge: {
    body: r(0, 0, 0, 0, -1.2, 0), chest: r(-6), head: r(16),
    shoulderL: r(14, 0, 74), elbowL: r(-90, 0, 10), clawA: r(0, 0, 40), clawB: r(0, 0, -40),
    shoulderR: r(14, 0, 74), ...whipPose(-22, 8),
    hipR: r(-30, 0, 24), kneeR: r(60), ankleR: r(-30, 0, -24), hipL: r(-30, 0, 24), kneeL: r(60), ankleL: r(-30, 0, -24),
  },
  hurt: {
    body: r(-12, 0, 4, 0, -.2, -1.6), chest: r(-18, -14, 8), head: r(-28, 0, -16),
    shoulderL: r(-30, 0, 90), elbowL: r(-30), clawA: r(0, 0, 40), clawB: r(0, 0, -40),
    shoulderR: r(30, 0, 80), ...whipPose(14, 8),
    hipR: r(-34, 0, 14), kneeR: r(52), ankleR: r(-6, 0, -14), hipL: r(12, 0, 14), kneeL: r(26), ankleL: r(-20, 0, -14),
  },
  dying: {
    body: r(-8, 0, 10, 0, -1.8, 0), chest: r(-26, 0, -10), head: r(-40, 20, 18),
    shoulderL: r(-60, 0, 80), elbowL: r(-60), clawA: r(0, 0, 40), clawB: r(0, 0, -40),
    shoulderR: r(10, 0, 30), ...whipPose(-4, -10),
    hipR: r(-48, 0, 20), kneeR: r(88), ankleR: r(-30, 0, -20), hipL: r(-20, 0, 18), kneeL: r(64), ankleL: r(-40, 0, -18),
  },
};
export function devBuild() {
  const b = buildBeast();
  b.rig.pose(BP.idle, 0);
  return b;
}
