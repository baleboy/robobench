// VYBER 5 — the Institute's steel hero, and the Vyber Hawk that docks into its head.
import * as THREE from 'three';
import { toon } from '../engine/toon.js';
import { part, group, loft, ring, box, cyl, lathe, sphere, ext, newId } from '../engine/geo.js';
import { Rig } from './rig.js';

export function vyberPalette(flash) {
  const t = (c, o = {}) => toon(c, { ...o, flash });
  return {
    navy: t('#2e3a74', { shade: '#171a42', hi: '#6f97f0', spec: 1 }),
    blue: t('#3a63c8', { shade: '#22307a', hi: '#a8c8ff', spec: 1 }),
    white: t('#eceef4', { shade: '#8e8fc4', hi: '#ffffff', spec: 1 }),
    red: t('#e23b2b', { shade: '#8c1a42', hi: '#ffae7a', spec: 1 }),
    gold: t('#f9c62f', { shade: '#b76423', hi: '#fff5b0', spec: 1 }),
    dark: t('#2a2a44', { shade: '#131226', hi: '#6a6a96', spec: .8 }),
    silver: t('#aab3cc', { shade: '#5b5c8c', hi: '#ffffff', spec: 1 }),
    eye: t('#fff46c', { unlit: true, glow: .9 }),
    gem: t('#7dffcf', { unlit: true, glow: .75 }),
    ink: t('#141024', { unlit: true }),
  };
}

export function buildHawk(P = vyberPalette()) {
  const hawk = new THREE.Group();
  const body = group(hawk, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const id = newId();
  part(body, loft([
    [-2.1, ring.ell(.95, .62)], [-1.5, ring.ell(1.5, .95)], [.2, ring.ell(1.62, 1.08)],
    [1.4, ring.ell(1.15, .82)], [2.0, ring.ell(.78, .56)],
  ], { smooth: 50 }), P.white, [0, 0, 0], null, null, id);
  part(body, loft([[2.0, ring.ell(.79, .57)], [2.5, ring.ell(.5, .36)], [3.1, ring.ell(.06, .05)]]), P.red);
  part(hawk, sphere(.55, 16, 10), toon('#5fe0ef', { shade: '#2769a8', hi: '#ffffff', spec: 1, glow: .12 }), [0, .42, .55], null, [.95, .8, 1.7]);
  part(hawk, box(.14, .5, 1.3), P.red, [0, .82, -.15], [-.12, 0, 0]);
  part(hawk, box(1.25, .28, 2.6), P.red, [0, -.45, -.3]);
  const wings = [], fins = [];
  for (const s of [-1, 1]) {
    const w = group(hawk, [s * .7, 0, -.2]);
    part(w, ext([[0, 1.1], [s * 1.5, .15], [s * 2.6, -.75], [s * 2.6, -1.35], [s * 1.1, -1.05], [0, -1.2]], .16, .03), P.red, [0, 0, 0], [Math.PI / 2, 0, 0]);
    part(w, ext([[s * 1.95, -.22], [s * 2.62, -.76], [s * 2.62, -1.36], [s * 1.95, -1.2]], .24, .02), P.gold, [0, 0, 0], [Math.PI / 2, 0, 0]);
    part(w, ext([[s * .1, .55], [s * 1.5, -.35], [s * 1.45, -.6], [s * .1, -.1]], .22, .01), P.white, [0, 0, 0], [Math.PI / 2, 0, 0]);
    wings.push(w);
    // tail fin
    fins.push(part(hawk, ext([[0, 0], [-.95, 1.25], [-1.45, 1.25], [-1.2, 0]], .14, .02), P.red, [s * .55, .32, -1.0], [0, -Math.PI / 2, s * -.34]));
    // engine
    part(hawk, cyl(.34, .4, 1.1, 12), P.silver, [s * .42, -.08, -2.05], [Math.PI / 2, 0, 0]);
    part(hawk, cyl(.27, .27, .08, 12), P.ink, [s * .42, -.08, -2.62], [Math.PI / 2, 0, 0]);
  }
  hawk.userData.wings = wings;
  hawk.userData.setWings = k => { // 0 flight, 1 folded up into the crest
    wings[0].rotation.set(0, -.32 * k, -1.0 * k);
    wings[1].rotation.set(0, .32 * k, 1.0 * k);
    fins.forEach(f => f.scale.setScalar(1 - k * .75));
  };
  hawk.userData.nozzles = [new THREE.Vector3(-.42, -.08, -2.7), new THREE.Vector3(.42, -.08, -2.7)];
  return hawk;
}

export function buildVyber() {
  const flash = { value: new THREE.Vector4(1, 1, 1, 0) };
  const P = vyberPalette(flash);
  const root = new THREE.Group();
  const body = group(root);
  const hips = group(body, [0, 10.4, 0]);

  // ---------------- pelvis and waist
  part(hips, loft([[-1.0, ring.oct(1.9, 1.7)], [0, ring.oct(3.5, 2.4)], [.8, ring.oct(3.1, 2.2)]]), P.navy);
  part(hips, box(3.45, .55, 2.55), P.gold, [0, .75, 0]);
  part(hips, ext([[-.75, .55], [.75, .55], [0, -.6]], .35, .06), P.red, [0, .65, 1.3]);
  part(hips, ext([[-.55, .2], [.55, .2], [.32, -1.35], [0, -1.65], [-.32, -1.35]], .4, .06), P.white, [0, .1, 1.15], [-.06, 0, 0]);
  for (const s of [-1, 1]) {
    part(hips, ext([[s * .0, .25], [s * 1.25, .25], [s * 1.55, -1.5], [s * .55, -1.15]], .35, .07), P.red, [s * .85, .25, .95], [-.08, s * .25, 0]);
    part(hips, ext([[-.9, .3], [.9, .3], [1.05, -1.3], [-.55, -1.55]].map(p => [p[0] * s, p[1]]), .3, .06), P.navy, [s * 1.85, .25, -.1], [0, s * Math.PI / 2, 0]);
  }
  const spine = group(hips, [0, 1.0, 0]);
  part(spine, cyl(.95, 1.05, 1.9, 14), P.dark, [0, .75, -.05]);
  for (let i = 0; i < 3; i++) part(spine, box(2.35 + i * .2, .4, 1.85 + i * .1, .3), P.white, [0, .3 + i * .52, .12]);

  // ---------------- chest
  const chest = group(spine, [0, 1.6, 0]);
  part(chest, loft([
    [0, ring.oct(2.9, 2.1)], [.9, ring.oct(4.3, 3.0, .25, 0, .1)], [2.4, ring.oct(6.3, 3.45, .25, 0, .1)],
    [3.35, ring.oct(6.1, 3.0)], [3.85, ring.oct(3.8, 2.3)],
  ]), P.navy);
  // the V: gold border, red face. V is five. It detaches as the boomerang.
  const vee = group(chest);
  part(vee, ext([[-3.45, 3.55], [-1.95, 3.55], [0, 1.95], [1.95, 3.55], [3.45, 3.55], [0, .15]], .5, .06), P.gold, [0, 0, 1.68]);
  part(vee, ext([[-3.05, 3.38], [-2.08, 3.38], [0, 1.62], [2.08, 3.38], [3.05, 3.38], [0, .55]], .4, .08), P.red, [0, 0, 1.98]);
  const gem = part(vee, cyl(.56, .66, .35, 5), P.gold, [0, 2.85, 1.85], [Math.PI / 2, 0, 0]);
  part(vee, cyl(.3, .4, .35, 5), P.gem, [0, 2.85, 2.02], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) part(chest, box(1.0 - i * .16, .16, .3, .3), P.silver, [s * (1.85 - i * .1), 1.55 - i * .33, 1.62], [0, s * .12, s * .5]);
    part(chest, box(1.1, .5, 1.6, .25), P.white, [s * 1.45, 3.8, -.1]);
    // back thrusters
    part(chest, cyl(.55, .75, 1.7, 12), P.navy, [s * 1.3, 1.9, -1.9], [.25, 0, 0]);
    part(chest, cyl(.6, .6, .2, 12), P.gold, [s * 1.3, 1.05, -2.1], [.25, 0, 0]);
  }
  part(chest, box(3.4, 2.6, 1.1), P.navy, [0, 2.0, -1.65]);

  // ---------------- head
  const head = group(chest, [0, 3.85, .1]);
  part(head, cyl(.62, .78, .9, 12), P.dark, [0, .15, 0]);
  part(head, loft([
    [.45, ring.oct(1.85, 1.75, .3, 0, -.1)], [1.0, ring.oct(2.5, 2.3, .3, 0, -.12)], [2.3, ring.oct(2.5, 2.35, .3, 0, -.12)],
    [2.95, ring.oct(1.95, 1.95, .3, 0, -.15)], [3.3, ring.oct(1.0, 1.1, .3, 0, -.2)],
  ], { smooth: 30 }), P.navy);
  part(head, ext([[-.95, 2.0], [.95, 2.0], [.92, 1.05], [.42, .35], [-.42, .35], [-.92, 1.05]], .45, .05), P.white, [0, 0, .98]);
  part(head, ext([[-1.22, 2.55], [0, 2.02], [1.22, 2.55], [1.18, 2.12], [0, 1.6], [-1.18, 2.12]], .4, .04), P.navy, [0, 0, 1.2]);
  for (const s of [-1, 1]) {
    part(head, ext([[.14, 1.46], [.84, 1.82], [.82, 1.5], [.26, 1.27]].map(p => [p[0] * s, p[1]]), .12), P.eye, [0, 0, 1.3]);
    // cheek guards
    part(head, ext([[.78, 1.75], [1.2, 2.0], [1.2, .7], [.62, .35], [.5, .62], [.82, 1.0]].map(p => [p[0] * s, p[1]]), .42, .04), P.navy, [0, 0, .92]);
    // ear drum + antenna
    part(head, cyl(.5, .5, .42, 14), P.gold, [s * 1.34, 1.55, -.05], [0, 0, Math.PI / 2]);
    part(head, cyl(.24, .24, .5, 10), P.red, [s * 1.45, 1.55, -.05], [0, 0, Math.PI / 2]);
    part(head, ext([[0, 0], [.34, 0], [1.0, 1.75], [.78, 1.8]].map(p => [p[0] * s, p[1]]), .18, .02), P.white, [s * 1.28, 1.75, -.1]);
  }
  for (let i = -2; i <= 2; i++) part(head, box(.09, .5 - Math.abs(i) * .07, .1), P.ink, [i * .2, .85, 1.27]);
  part(head, ext([[-.38, .36], [.38, .36], [.2, .02], [-.2, .02]], .3, .03), P.red, [0, 0, 1.18]);
  part(head, ext([[-.34, 2.95], [.34, 2.95], [.46, 2.55], [0, 2.1], [-.46, 2.55]], .3, .05), P.red, [0, -.02, 1.22], [-.14, 0, 0]);
  // jet seat on top, horns that the folded wings complete
  part(head, box(1.5, .35, 2.0), P.dark, [0, 3.22, -.15]);
  const horns = group(head);
  for (const s of [-1, 1]) {
    part(horns, ext([[.3, 2.75], [1.0, 2.95], [2.75, 4.55], [2.3, 4.5], [.55, 3.3]].map(p => [p[0] * s, p[1]]), .24, .05), P.gold, [0, 0, .72]);
  }
  const hawk = buildHawk(P);
  hawk.position.set(0, 3.62, -.1);
  hawk.scale.setScalar(.78);
  hawk.userData.setWings(1);
  head.add(hawk);

  // ---------------- arms
  const joints = { body, hips, spine, chest, head };
  const fists = {};
  for (const [s, S] of [[-1, 'R'], [1, 'L']]) {
    const shoulder = group(chest, [s * 3.75, 2.8, 0]);
    const pid = newId();
    part(shoulder, sphere(1.0, 14, 10), P.dark, [0, 0, 0]);
    part(shoulder, lathe([[1.62, -.35], [1.68, .25], [1.45, 1.0], [.95, 1.5], [.25, 1.72]], 20, 45), P.red, [s * .55, -.05, 0], [0, 0, s * -.22], null, pid);
    part(shoulder, lathe([[1.55, -.62], [1.72, -.5], [1.72, -.28], [1.55, -.2]], 20, 30), P.gold, [s * .55, -.05, 0], [0, 0, s * -.22]);
    part(shoulder, ext([[-.2, 0], [1.3, .35], [2.5, 1.95], [1.55, 1.5], [.1, 1.05]].map(p => [p[0] * s, p[1]]), .32, .06), P.white, [s * .85, .85, 0]);
    part(shoulder, cyl(.86, .76, 2.4, 14), P.navy, [s * .65, -1.7, 0]);
    part(shoulder, cyl(.92, .92, .3, 14), P.silver, [s * .65, -2.25, 0]);
    const elbow = group(shoulder, [s * .65, -2.95, 0]);
    part(elbow, sphere(.74, 14, 10), P.silver);
    const fist = group(elbow);
    part(fist, loft([[-3.55, ring.oct(2.25, 2.25, .35)], [-3.0, ring.oct(2.55, 2.55, .35)], [-1.2, ring.oct(1.95, 1.95, .35)], [-.25, ring.oct(1.35, 1.35, .35)]]), P.white);
    part(fist, box(2.5, .42, 2.5, .34), P.red, [0, -3.35, 0]);
    part(fist, box(2.1, .2, 2.1, .34), P.gold, [0, -1.35, 0]);
    part(fist, ext([[0, -2.9], [.25, -.9], [1.55, .25], [1.2, -1.6], [1.0, -2.9]].map(p => [p[0] * s, p[1]]), .24, .05), P.red, [s * .95, 0, -.1]);
    const hid = newId();
    part(fist, box(1.35, 1.0, 1.25, .3), P.navy, [0, -4.05, 0], null, null, hid);
    for (let f = 0; f < 4; f++) {
      part(fist, box(.33, .55, .55, .3), P.navy, [(-.51 + f * .34) * 1, -4.75, .32]);
      part(fist, box(.31, .36, .42, .3), P.navy, [(-.51 + f * .34) * 1, -4.82, -.14]);
    }
    part(fist, box(.42, .8, .45, .3), P.navy, [s * -.75, -4.35, .35], [0, 0, s * -.3]);
    const muzzle = group(fist, [0, -4.6, 0]);
    fists[S] = { fist, muzzle, elbow };
    joints['shoulder' + S] = shoulder;
    joints['elbow' + S] = elbow;
    joints['wrist' + S] = fist;
  }

  // ---------------- legs
  for (const [s, S] of [[-1, 'R'], [1, 'L']]) {
    const hip = group(hips, [s * 1.45, -.25, 0]);
    part(hip, sphere(.85, 12, 10), P.dark);
    part(hip, loft([[-3.85, ring.oct(1.4, 1.5)], [-2.9, ring.oct(1.6, 1.7)], [-.9, ring.oct(1.95, 2.05)], [-.1, ring.oct(1.75, 1.9)]]), P.navy, [s * .12, 0, 0]);
    part(hip, box(1.75, .32, 1.9, .28), P.silver, [s * .12, -2.0, 0]);
    const knee = group(hip, [s * .2, -3.95, 0]);
    part(knee, sphere(.72, 12, 10), P.dark);
    part(knee, loft([
      [-5.0, ring.oct(2.25, 2.5, .3)], [-4.35, ring.oct(2.85, 3.15, .3)], [-3.4, ring.oct(2.55, 2.85, .3)],
      [-1.7, ring.oct(2.4, 2.55, .3)], [-.45, ring.oct(1.9, 2.1, .3)], [.1, ring.oct(1.5, 1.7, .3)],
    ]), P.white);
    part(knee, box(3.0, .38, 3.3, .3), P.red, [0, -4.3, 0]);
    part(knee, ext([[-.95, -.5], [0, -1.75], [.95, -.5], [1.05, .65], [0, 1.45], [-1.05, .65]], .55, .1), P.red, [0, -.2, 1.05], [-.04, 0, 0]);
    part(knee, ext([[-.3, -.2], [0, -.7], [.3, -.2], [0, .5]], .2, .03), P.gold, [0, -.15, 1.43]);
    part(knee, ext([[0, -3.5], [0, -1.1], [.95, .2], [.75, -2.0], [.55, -3.5]].map(p => [p[0] * s, p[1]]), .3, .05), P.red, [s * 1.1, 0, -.15]);
    part(knee, box(.9, 2.4, .2, .25), P.blue, [0, -2.7, 1.38], [-.035, 0, 0]);
    const ankle = group(knee, [0, -5.05, 0]);
    part(ankle, loft([
      [-1.15, ring.oct(2.6, 4.0, .28, 0, .55)], [-.75, ring.oct(2.65, 4.05, .28, 0, .55)],
      [-.25, ring.oct(2.2, 2.9, .3, 0, .3)], [.2, ring.oct(1.7, 2.0, .3)],
    ]), P.red);
    part(ankle, box(2.75, .35, 4.2, .28), P.dark, [0, -1.02, .55]);
    part(ankle, ext([[-.55, -.1], [.55, -.1], [0, .5]], .5, .05), P.gold, [0, -.55, 2.45]);
    joints['hip' + S] = hip;
    joints['knee' + S] = knee;
    joints['ankle' + S] = ankle;
  }

  const rig = new Rig(joints);
  rig.breath = 1;
  const eyes = [];
  head.traverse(o => { if (o.material === P.eye) eyes.push(o); });
  const setEyes = on => eyes.forEach(e => e.material = on ? P.eye : P.dark);
  return { root, body, rig, P, flash, hawk, head, chest, vee, gem, horns, fists, setEyes, joints };
}

// Poses. Arm values: [swing(-x forward), twist, spread(+ outward)].
const D = Math.PI / 180;
const r = (x = 0, y = 0, z = 0, px = 0, py = 0, pz = 0) => [x * D, y * D, z * D, px, py, pz];
export const VP = {
  rest: {},
  idle: {
    shoulderR: r(4, 0, 11), shoulderL: r(4, 0, 11), elbowR: r(-12, 0, -3), elbowL: r(-12, 0, -3),
    hipR: r(0, 4, 9), hipL: r(0, 4, 9), kneeR: r(0), kneeL: r(0), ankleR: r(0, 0, -9), ankleL: r(0, 0, -9), head: r(3),
  },
  ready: {
    body: r(0, 0, 0, 0, -.7, 0), chest: r(5, -8, 0), head: r(2, 8),
    shoulderR: r(10, 0, 24), elbowR: r(-78, 0, -8), shoulderL: r(-35, 0, 20), elbowL: r(-70, 0, -5),
    hipR: r(8, 8, 17), kneeR: r(16), ankleR: r(-24, 0, -17), hipL: r(-26, 8, 15), kneeL: r(34), ankleL: r(-8, 0, -15),
  },
  hero: {
    chest: r(-5), head: r(-4),
    shoulderR: r(0, 0, 32), elbowR: r(-8, 0, 40), shoulderL: r(0, 0, 32), elbowL: r(-8, 0, 40),
    hipR: r(0, 8, 14), hipL: r(0, 8, 14), ankleR: r(0, 0, -14), ankleL: r(0, 0, -14),
  },
  vpose: { // both arms thrown up: V
    chest: r(-9), head: r(-12),
    shoulderR: r(-8, 0, 138), elbowR: r(-6, 0, 6), shoulderL: r(-8, 0, 138), elbowL: r(-6, 0, 6),
    hipR: r(0, 8, 16), hipL: r(0, 8, 16), ankleR: r(0, 0, -16), ankleL: r(0, 0, -16),
  },
  cross: {
    body: r(0, 0, 0, 0, -.5, 0), head: r(9),
    shoulderR: r(-68, 0, 6), elbowR: r(-72, 0, -55), shoulderL: r(-58, 0, 4), elbowL: r(-82, 0, -55),
    hipR: r(-10, 8, 14), kneeR: r(20), ankleR: r(-10, 0, -14), hipL: r(-10, 8, 14), kneeL: r(20), ankleL: r(-10, 0, -14),
  },
  windup: {
    body: r(0, 0, 0, 0, -.8, 0), chest: r(3, -36), head: r(0, 30),
    shoulderR: r(48, 0, 14), elbowR: r(-112, 0, 0), shoulderL: r(-78, 0, 6), elbowL: r(-14, 0, -10),
    hipR: r(14, 14, 16), kneeR: r(18), ankleR: r(-32, 0, -16), hipL: r(-32, 8, 14), kneeL: r(44), ankleL: r(-12, 0, -14),
  },
  punch: {
    body: r(6, 0, 0, 0, -1.0, 0), chest: r(4, 30), head: r(-2, -24),
    shoulderR: r(-92, 0, 0), elbowR: r(0), shoulderL: r(34, 0, 22), elbowL: r(-92, 0, 0),
    hipR: r(24, 6, 12), kneeR: r(8), ankleR: r(-32, 0, -12), hipL: r(-44, 6, 14), kneeL: r(52), ankleL: r(-14, 0, -14),
  },
  thunder: {
    chest: r(-6), head: r(14),
    shoulderR: r(-18, 0, 62), elbowR: r(-20, 0, 92), shoulderL: r(-18, 0, 62), elbowL: r(-20, 0, 92),
    hipR: r(0, 10, 18), hipL: r(0, 10, 18), ankleR: r(0, 0, -18), ankleL: r(0, 0, -18),
  },
  blazeCharge: {
    body: r(0, 0, 0, 0, -.8, 0), chest: r(18), head: r(8),
    shoulderR: r(-40, 0, 4), elbowR: r(-108, 0, -30), shoulderL: r(-40, 0, 4), elbowL: r(-108, 0, -30),
    hipR: r(-10, 10, 18), kneeR: r(22), ankleR: r(-12, 0, -18), hipL: r(-10, 10, 18), kneeL: r(22), ankleL: r(-12, 0, -18),
  },
  blaze: {
    body: r(0, 0, 0, 0, -.4, 0), chest: r(-13), head: r(8),
    shoulderR: r(34, 0, 46), elbowR: r(-58, 0, 0), shoulderL: r(34, 0, 46), elbowL: r(-58, 0, 0),
    hipR: r(8, 10, 19), kneeR: r(8), ankleR: r(-12, 0, -19), hipL: r(-16, 10, 19), kneeL: r(20), ankleL: r(-4, 0, -19),
  },
  throwBack: {
    chest: r(0, -48), head: r(0, 42),
    shoulderR: r(-30, 0, 100), elbowR: r(-40, 0, 40), shoulderL: r(-70, 0, 10), elbowL: r(-60, 0, -40),
    hipR: r(10, 14, 16), ankleR: r(-10, 0, -16), hipL: r(-24, 8, 14), kneeL: r(30), ankleL: r(-6, 0, -14),
  },
  throwOut: {
    chest: r(4, 34), head: r(0, -28),
    shoulderR: r(-94, 0, -14), elbowR: r(-6), shoulderL: r(30, 0, 36), elbowL: r(-50),
    hipR: r(20, 8, 12), kneeR: r(8), ankleR: r(-28, 0, -12), hipL: r(-36, 8, 14), kneeL: r(44), ankleL: r(-8, 0, -14),
  },
  guard: {
    body: r(0, 0, 0, 0, -1.3, -.5), chest: r(12), head: r(12),
    shoulderR: r(-80, 0, -2), elbowR: r(-96, 0, -42), shoulderL: r(-72, 0, -2), elbowL: r(-104, 0, -42),
    hipR: r(8, 10, 16), kneeR: r(34), ankleR: r(-42, 0, -16), hipL: r(-38, 8, 14), kneeL: r(56), ankleL: r(-18, 0, -14),
  },
  hurt: {
    body: r(-13, 0, 0, 0, -.6, -1.4), chest: r(-20, 12, 6), head: r(-24, 0, 12),
    shoulderR: r(-30, 0, 72), elbowR: r(-60, 0, 20), shoulderL: r(20, 0, 56), elbowL: r(-44),
    hipR: r(-26, 8, 14), kneeR: r(40), ankleR: r(-6, 0, -14), hipL: r(14, 8, 12), kneeL: r(14), ankleL: r(-14, 0, -12),
  },
  kneel: {
    body: r(0, 0, 0, 0, -4.7, 0), chest: r(24), head: r(22),
    shoulderR: r(-26, 0, 18), elbowR: r(-18), shoulderL: r(-42, 0, 14), elbowL: r(-78, 0, -20),
    hipR: r(4, 6, 10), kneeR: r(94), ankleR: r(38), hipL: r(-102, 6, 10), kneeL: r(102), ankleL: r(0, 0, -10),
  },
  charge: {
    body: r(0, 0, 0, 0, -1.4, 0), chest: r(14), head: r(6),
    shoulderR: r(8, 0, 36), elbowR: r(-102, 0, 0), shoulderL: r(8, 0, 36), elbowL: r(-102, 0, 0),
    hipR: r(-16, 14, 24), kneeR: r(34), ankleR: r(-18, 0, -24), hipL: r(-16, 14, 24), kneeL: r(34), ankleL: r(-18, 0, -24),
  },
  swordRaise: {
    chest: r(-9), head: r(-18),
    shoulderR: r(-174, 0, 8), elbowR: r(-4), shoulderL: r(10, 0, 30), elbowL: r(-60, 0, 0),
    hipR: r(0, 8, 14), hipL: r(-10, 8, 14), kneeL: r(12), ankleR: r(0, 0, -14), ankleL: r(-2, 0, -14),
  },
  slashA: {
    body: r(10, 0, 0, 0, -1.6, 0), chest: r(20, 36), head: r(-14, -24),
    shoulderR: r(-48, 0, -26), elbowR: r(-12), shoulderL: r(40, 0, 44), elbowL: r(-40),
    hipR: r(32, 8, 12), kneeR: r(14), ankleR: r(-46, 0, -12), hipL: r(-58, 8, 14), kneeL: r(70), ankleL: r(-20, 0, -14),
  },
  slashB: {
    body: r(4, 0, 0, 0, -1.2, 0), chest: r(2, -34), head: r(0, 26),
    shoulderR: r(-118, 0, 62), elbowR: r(-8), shoulderL: r(-20, 0, 34), elbowL: r(-70),
    hipR: r(-30, 8, 14), kneeR: r(40), ankleR: r(-10, 0, -14), hipL: r(22, 8, 14), kneeL: r(14), ankleL: r(-36, 0, -14),
  },
  victory: {
    head: r(-3),
    shoulderR: r(-6, 0, 16), elbowR: r(-14), shoulderL: r(4, 0, 14), elbowL: r(-18),
    hipR: r(0, 8, 13), hipL: r(0, 8, 13), ankleR: r(0, 0, -13), ankleL: r(0, 0, -13),
  },
  fly: {
    body: r(0), chest: r(-6), head: r(-8),
    shoulderR: r(-172, 0, 6), elbowR: r(0), shoulderL: r(-172, 0, 6), elbowL: r(0),
    hipR: r(6, 0, 2), hipL: r(-4, 0, 2), kneeR: r(8), ankleR: r(30), ankleL: r(30),
  },
};

export function buildSword(P = vyberPalette()) {
  const g = new THREE.Group();
  part(g, cyl(.32, .32, 2.2, 10), P.red, [0, 0, 0]);
  part(g, sphere(.45, 10, 8), P.gold, [0, -1.2, 0]);
  part(g, ext([[-2.0, 1.7], [-1.2, .95], [0, 1.25], [1.2, .95], [2.0, 1.7], [.6, 1.85], [-.6, 1.85]], .6, .1), P.gold);
  part(g, loft([
    [1.7, ring.oct(1.15, .3, .5)], [9.5, ring.oct(.9, .24, .5)], [11.6, ring.oct(.05, .05, .5)],
  ], { smooth: 10 }), toon('#e8f6ff', { shade: '#7fa6e8', hi: '#ffffff', spec: 1, glow: .45 }));
  part(g, box(.22, 8.4, .34), toon('#8fd8ff', { unlit: true, glow: .9 }), [0, 5.8, 0]);
  return g;
}
