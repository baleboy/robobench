// GORGADON — mechanical beast of the Zol Empire.
import { THREE, toon, glowMat, V3 } from './engine.js';
import { loft, cyl, box, sph, dome, lathe, plate, blade, horn, mesh, grp, Rig } from './geo.js';
const P = { pur: [0x7a4bb0, 0x3a1d66], olv: [0x7f9a3a, 0x3c5220], org: [0xe88a24, 0x8a3c18], bone: [0xf1e3b4, 0xa88a68], stl: [0xc3ccd6, 0x66708c], drk: [0x3b3346, 0x18121f], mag: [0xb03a6e, 0x5c1640], gum: [0x8e1f34, 0x4a0c22] };
const M = (k, o = {}) => toon(P[k][0], P[k][1], { gloss: .4, deep: 1, ...o });

export function makeGorgadon() {
  const R = new Rig(), root = R.root;
  const pur = M('pur'), olv = M('olv'), org = M('org'), bone = M('bone'), stl = M('stl', { gloss: 1 }), drk = M('drk'), mag = M('mag'), gum = M('gum');
  const eye = toon(0xff3b2a, 0xb80f1a, { gloss: 1.8 }); R.eyeMat = eye;
  const hips = R.joint('hips', root, [0, 8.2, 0]);
  mesh(loft([[1.4, 2.2, 1.8], [.4, 2.6, 2.1], [-.6, 2.3, 1.9], [-1.6, 1.0, 1.2]], { e: 2.5 }), drk, null, null, null, hips);
  for (let i = -2; i <= 2; i++) mesh(plate([[-.55, .7], [.55, .7], [.4, -1.1], [0, -1.5], [-.4, -1.1]], .2, .1), i % 2 ? org : olv, [i * 1.05, .1, 2.05 - Math.abs(i) * .42], [0, i * .38, 0], null, hips);
  const waist = R.joint('waist', hips, [0, 1.0, 0]);
  const chest = R.joint('chest', waist, [0, .4, 0]);
  // hulking torso
  mesh(loft([[-.6, 2.2, 1.8], [.8, 3.0, 2.3, .15], [2.6, 3.45, 2.6, .2], [4.4, 3.9, 2.5, .05], [5.6, 3.6, 2.1, -.2], [6.5, 2.4, 1.6, -.4], [7.0, 1.2, 1.0, -.4]], { e: 2.5, seg: 44 }), pur, null, null, null, chest);
  // the belly-face: great fanged maw
  const maw = grp(chest, [0, 2.0, 2.05]);
  mesh(loft([[-1.45, 1.4, .5], [-.9, 2.1, .72], [.4, 2.35, .75], [1.1, 1.9, .6], [1.35, 1.4, .4]], { e: 2.4, seg: 36 }), org, null, null, null, maw);
  mesh(loft([[-1.05, 1.1, .5], [-.7, 1.7, .72], [.3, 1.95, .76], [.85, 1.5, .6]], { e: 2.4, seg: 32 }), gum, [0, 0, .14], null, null, maw);
  R.mawCore = mesh(sph(.62, 20, 14), glowMat(0xff7a2a, 0, { add: false, a: 1 }), [0, -.05, .55], null, null, maw); R.mawCore.visible = false;
  R.mawPos = grp(maw, [0, -.05, 1.3]);
  const jawU = R.joint('jawU', maw, [0, .55, .35]), jawD = R.joint('jawD', maw, [0, -.6, .35]);
  mesh(loft([[-.12, 1.75, .62], [.2, 1.95, .7], [.5, 1.6, .5]], { e: 2.3, seg: 32 }), mag, null, null, null, jawU);
  mesh(loft([[.12, 1.55, .6], [-.25, 1.72, .68], [-.6, 1.2, .45]], { e: 2.3, seg: 32 }), mag, null, null, null, jawD);
  for (let i = 0; i < 7; i++) { const x = (i - 3) * .5, z = .56 - Math.abs(i - 3) ** 2 * .045; mesh(new THREE.ConeGeometry(.21, i % 2 ? .62 : .95, 7).rotateX(Math.PI), bone, [x, -.35, z], null, null, jawU); mesh(new THREE.ConeGeometry(.2, i % 2 ? .85 : .55, 7), bone, [x * .92, .34, z - .02], null, null, jawD); }
  for (const s of [1, -1]) { // belly eyes
    mesh(plate([[.2, 0], [1.6, .55], [1.7, 1.05], [.35, .5]].map(p => [p[0] * s, p[1]]), .3, .08), drk, [0, 3.55, 2.62], [-.12, s * .16, 0], null, chest);
    mesh(plate([[.45, .15], [1.4, .55], [1.42, .82], [.55, .42]].map(p => [p[0] * s, p[1]]), .3, .05), eye, [0, 3.57, 2.76], [-.12, s * .16, 0], null, chest);
  }
  // back spines
  for (let i = 0; i < 4; i++) mesh(plate([[-.6, 0], [.6, 0], [-.7, 2.0 - i * .25]], .25, .1).rotateY(Math.PI / 2), bone, [0, 6.2 - i * 1.5, -1.7 - (i === 1 || i === 2 ? .55 : .1)], [-.7 - i * .25, 0, 0], null, chest);
  // neck & head
  const neck = R.joint('neck', chest, [0, 6.6, .1]);
  for (let i = 0; i < 4; i++) mesh(loft([[0, .85, .85], [.22, 1.0 - i * .06, 1.0 - i * .06], [.45, .82, .82]], { e: 2 }), i % 2 ? stl : drk, [0, i * .42, i * .22], [.2, 0, 0], null, neck);
  const head = R.joint('head', neck, [0, 1.7, .85]);
  mesh(loft([[-.7, .55, .8, .7], [-.2, .95, 1.25, .45], [.6, 1.3, 1.5, .1], [1.3, 1.15, 1.35, -.1], [1.8, .6, .8, -.2]], { e: 2.5, seg: 36 }), olv, null, null, null, head);
  mesh(loft([[-.95, .4, .5, .8], [-.55, .75, .95, .75], [-.2, .85, 1.1, .65]], { e: 2.6 }), bone, [0, 0, .22], null, null, head); // beak jaw
  for (let i = 0; i < 5; i++) mesh(new THREE.ConeGeometry(.12, .42, 6).rotateX(Math.PI), bone, [(i - 2) * .3, -.12, 1.78 - Math.abs(i - 2) * .12], null, null, head);
  mesh(cyl(.72, .82, .35, 26), org, [0, .62, 1.42], [Math.PI / 2 - .12, 0, 0], null, head);
  mesh(sph(.6, 24, 16), eye, [0, .62, 1.5], null, [1, 1, .6], head); R.eye = grp(head, [0, .62, 2.0]);
  mesh(plate([[-1.25, .55], [0, .1], [1.25, .55], [1.0, .85], [0, .5], [-1.0, .85]], .3, .08), drk, [0, .92, 1.5], [-.35, 0, 0], null, head);
  R.horns = {};
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const h = grp(head, [s * .95, 1.0, -.1]); R.horns[n] = h;
    mesh(horn([[0, 0, 0], [s * 1.1, .35, -.1], [s * 2.0, 1.4, .1], [s * 1.9, 2.8, .7], [s * 1.3, 3.8, 1.3]], .55, .03, 26, 14), bone, null, null, null, h);
    for (let i = 0; i < 3; i++) mesh(cyl(.6 - i * .07, .6 - i * .07, .16, 18), org, [s * (.25 + i * .38), .08 + i * .13, -.05], [0, 0, s * (-1.3 + i * .16)], null, h);
  }
  // arms: scythe (his right = -x), crusher claw (his left)
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const sh = R.joint('sh' + n, chest, [s * 4.0, 4.7, 0]);
    mesh(loft([[-1.5, 1.4, 1.5], [-.6, 1.95, 2.0], [.6, 1.95, 2.0], [1.4, 1.2, 1.3], [1.75, .4, .5]], { e: 2.3, seg: 34 }), olv, [s * .7, .3, 0], [0, 0, -s * .2], null, sh);
    for (let i = 0; i < 3; i++) mesh(new THREE.ConeGeometry(.45, 1.9 - i * .25, 10), bone, [s * (1.0 + i * .75), 1.9 - i * .75, 0], [0, 0, -s * (.35 + i * .5)], null, sh);
    mesh(loft([[-1.0, .8, .8], [-1.6, .95, .95], [-3.2, .8, .8]], { e: 2.2 }), drk, [s * .7, 0, 0], null, null, sh);
    for (let i = 0; i < 3; i++) mesh(new THREE.TorusGeometry(.92, .14, 8, 22), stl, [s * .7, -1.7 - i * .55, 0], [Math.PI / 2, 0, 0], null, sh);
    const el = R.joint('el' + n, sh, [s * .7, -3.4, 0]);
    mesh(sph(1.0), org, null, null, null, el);
    mesh(loft([[-.5, 1.0, 1.0], [-1.3, 1.45, 1.45], [-2.6, 1.55, 1.55], [-3.6, 1.2, 1.2]], { e: 2.5, seg: 30 }), pur, null, null, null, el);
    mesh(loft([[-3.1, 1.5, 1.5], [-3.7, 1.35, 1.35]], { e: 2.5, seg: 30, hard: 1 }), org, null, null, null, el);
    if (n === 'R') { // giant scythe
      const sc = grp(el, [0, -3.6, 0]); R.scythe = sc;
      mesh(cyl(.55, .7, 1.0, 16), stl, [0, -.3, 0], null, null, sc);
      const c = []; const N = 14; for (let i = 0; i <= N; i++) { const a = -.35 + i / N * 1.95; c.push([Math.sin(a) * 5.2 + .3, Math.cos(a) * 5.2 - 5.4]); } for (let i = N; i >= 0; i--) { const a = -.35 + i / N * 1.95; const w = 1.55 * Math.pow(1 - i / N, .7); c.push([Math.sin(a) * (5.2 - w) + .3 - .05, Math.cos(a) * (5.2 - w) - 5.4 - w * .15]); }
      mesh(plate(c, .1, .12).rotateY(-Math.PI / 2).rotateX(Math.PI * .0), stl, [0, -.2, 0], [0, 0, 0], null, sc);
      R.scytheTip = grp(sc, [0, -4.6, 4.8]);
    } else {
      const cl = grp(el, [0, -3.7, 0]); R.claws = [];
      mesh(sph(.9), drk, [0, -.1, 0], null, null, cl);
      for (let i = 0; i < 3; i++) { const p = grp(cl, [0, -.3, 0], [0, i * Math.PI * 2 / 3, 0]); const q = R.joint('claw' + i, p, [0, 0, .7]); mesh(horn([[0, 0, 0], [0, -.9, .75], [0, -2.0, .75], [0, -2.9, -.1]], .5, .04, 16, 10), stl, null, null, null, q); }
    }
    // legs
    const hp = R.joint('hp' + n, hips, [s * 1.75, -.7, 0]);
    mesh(loft([[.6, 1.3, 1.4], [-.6, 1.65, 1.8], [-2.0, 1.45, 1.6], [-3.2, 1.0, 1.1]], { e: 2.4, seg: 32 }), pur, [s * .2, 0, 0], null, null, hp);
    const kn = R.joint('kn' + n, hp, [s * .25, -3.4, 0]);
    mesh(sph(1.12), org, null, null, null, kn); mesh(new THREE.ConeGeometry(.5, 1.7, 10), bone, [0, .15, 1.35], [Math.PI / 2 - .5, 0, 0], null, kn);
    mesh(loft([[-.4, 1.05, 1.1], [-1.4, 1.45, 1.5], [-2.6, 1.55, 1.6], [-3.3, 1.75, 1.8]], { e: 2.5, seg: 32 }), olv, null, null, null, kn);
    mesh(loft([[-2.6, 1.72, 1.77], [-3.2, 1.85, 1.9]], { e: 2.5, seg: 32, hard: 1 }), org, null, null, null, kn);
    const an = R.joint('an' + n, kn, [0, -3.4, 0]);
    mesh(loft([[.2, 1.4, 1.5, 0], [-.3, 1.7, 2.1, .4], [-.7, 1.8, 2.3, .5]], { e: 2.4, seg: 32 }), drk, null, null, null, an);
    for (let i = -1; i <= 1; i++) mesh(new THREE.ConeGeometry(.5, 1.9, 9), bone, [i * 1.05, -.4, 2.9 - Math.abs(i) * .35], [Math.PI / 2 + .12, 0, -i * .25], [1, 1, .85], an);
  }
  // segmented tail
  let par = hips, p0 = [0, -.2, -1.8]; R.tail = [];
  for (let i = 0; i < 9; i++) { const g = R.joint('tail' + i, par, p0); const r = 1.15 - i * .1; mesh(loft([[0, r * .8, r * .8], [.5, r, r], [1.2, r * .8, r * .8]], { e: 2.2, seg: 20 }), i % 2 ? org : pur, null, [-Math.PI / 2, 0, 0], null, g); R.tail.push(g); par = g; p0 = [0, 0, -1.25]; }
  mesh(plate([[0, -.6], [1.4, 1.0], [.5, .8], [0, 2.6], [-.5, .8], [-1.4, 1.0]], .3, .12).rotateX(-Math.PI / 2), stl, [0, 0, -1.3], null, null, par);
  root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  R.collect(); R.eyeGlow = v => eye.gu.uGlow.value.setRGB(v * 1.3, v * .35, v * .2);
  const tail0 = (P2, sway) => { for (let i = 0; i < 9; i++) P2['tail' + i] = P2['tail' + i] || [i < 2 ? .28 : (i < 5 ? -.1 : -.2), .12 * Math.sin(i * .9) + (sway || 0), 0]; return P2; };
  for (const k in GPOSES) { tail0(GPOSES[k], GPOSES[k]._tail || 0); for (let i = 0; i < 3; i++) GPOSES[k]['claw' + i] ??= [-(GPOSES[k]._claw ?? .15), 0, 0]; }
  const ap = R.apply.bind(R); R.apply = () => { ap(); for (let i = 0; i < 9; i++) R.tail[i].rotation.y += Math.sin(R.t * 1.7 - i * .5) * .06 * (R.idle || .3); };
  R.idle = 1; R.set(GPOSES.stand); return R;
}
export const GPOSES = {
  stand: { waist: [.08, 0, 0], chest: [.1, 0, 0], neck: [-.1, 0, 0], head: [.02, 0, 0], shL: [-.35, 0, .5], elL: [-.8, 0, -.2], shR: [-.45, 0, -.55], elR: [-1.1, 0, .15], hpL: [-.45, 0, .22], hpR: [-.45, 0, -.22], knL: [.75, 0, 0], knR: [.75, 0, 0], anL: [-.3, 0, -.2], anR: [-.3, 0, .2], _y: -.65 },
  roar: { waist: [-.15, 0, 0], chest: [-.28, 0, 0], neck: [-.35, 0, 0], head: [-.3, 0, 0], shL: [-.4, 0, 1.2], elL: [-1.2, 0, 0], shR: [-.4, 0, -1.2], elR: [-1.2, 0, 0], jawU: [-.35, 0, 0], jawD: [.4, 0, 0], hpL: [-.4, 0, .32], hpR: [-.4, 0, -.32], knL: [.7, 0, 0], knR: [.7, 0, 0], anL: [-.3, 0, -.3], anR: [-.3, 0, .3], _y: -.65, _claw: .7 },
  scytheUp: { waist: [-.05, -.5, 0], chest: [-.15, -.4, 0], neck: [0, .4, 0], head: [.1, .4, 0], shR: [-2.75, 0, -.4], elR: [-.9, 0, 0], shL: [-.9, 0, .4], elL: [-.9, 0, 0], hpL: [-.7, 0, .22], hpR: [-.1, 0, -.3], knL: [.9, 0, 0], knR: [.5, 0, 0], anL: [-.2, 0, -.2], anR: [-.4, 0, .25], _y: -.7 },
  scytheDn: { waist: [.35, .5, 0], chest: [.35, .4, 0], neck: [-.3, -.3, 0], head: [-.2, -.4, 0], shR: [-.9, .3, .3], elR: [-.25, 0, 0], shL: [.4, 0, .9], elL: [-.9, 0, 0], hpL: [-1.1, 0, .25], hpR: [.3, 0, -.3], knL: [1.2, 0, 0], knR: [.5, 0, 0], anL: [-.1, 0, -.2], anR: [-.7, 0, .25], _y: -1.4 },
  maw: { waist: [-.18, 0, 0], chest: [-.2, 0, 0], neck: [-.1, 0, 0], head: [.25, 0, 0], shL: [.35, 0, 1.0], elL: [-1.0, 0, 0], shR: [.35, 0, -1.0], elR: [-1.0, 0, 0], jawU: [-.75, 0, 0], jawD: [.8, 0, 0], hpL: [-.55, 0, .36], hpR: [-.55, 0, -.36], knL: [.95, 0, 0], knR: [.95, 0, 0], anL: [-.4, 0, -.34], anR: [-.4, 0, .34], _y: -1.0, _claw: .6 },
  clawBack: { waist: [0, .5, 0], chest: [0, .35, 0], head: [0, -.6, 0], shL: [.7, 0, .7], elL: [-1.9, 0, 0], shR: [-.6, 0, -.5], elR: [-.9, 0, 0], hpL: [-.1, 0, .25], hpR: [-.7, 0, -.22], knL: [.5, 0, 0], knR: [.9, 0, 0], anL: [-.4, 0, -.2], anR: [-.2, 0, .2], _y: -.7, _claw: .8 },
  clawHit: { waist: [.2, -.5, 0], chest: [.2, -.45, 0], head: [-.2, .7, 0], shL: [-1.7, 0, .0], elL: [-.1, 0, 0], shR: [.3, 0, -.8], elR: [-1.2, 0, 0], hpL: [.35, 0, .25], hpR: [-1.0, 0, -.22], knL: [.4, 0, 0], knR: [1.1, 0, 0], anL: [-.7, 0, -.2], anR: [-.1, 0, .2], _y: -1.1, _claw: .5 },
  hornFire: { waist: [.3, 0, 0], chest: [.35, 0, 0], neck: [.25, 0, 0], head: [.35, 0, 0], shL: [.5, 0, .8], elL: [-.8, 0, 0], shR: [.5, 0, -.8], elR: [-.8, 0, 0], hpL: [-.8, 0, .3], hpR: [-.8, 0, -.3], knL: [1.2, 0, 0], knR: [1.2, 0, 0], anL: [-.4, 0, -.28], anR: [-.4, 0, .28], _y: -1.35 },
  hit: { waist: [-.3, .2, 0], chest: [-.4, .25, 0], neck: [-.4, 0, .2], head: [-.45, 0, .2], shL: [-.9, 0, 1.3], elL: [-.4, 0, 0], shR: [-.6, 0, -1.4], elR: [-.3, 0, 0], hpL: [-.7, 0, .2], hpR: [0, 0, -.3], knL: [.7, 0, 0], knR: [.8, 0, 0], anL: [0, 0, -.2], anR: [-.6, 0, .2], jawU: [-.3, 0, 0], jawD: [.3, 0, 0], _y: -.8, _claw: .8 },
  down: { waist: [.35, 0, .1], chest: [.4, 0, .1], neck: [.3, 0, 0], head: [.4, 0, 0], shL: [-.5, 0, .3], elL: [-.3, 0, 0], shR: [-.3, 0, -.3], elR: [-.3, 0, 0], hpL: [-1.35, 0, .3], hpR: [-.1, 0, -.3], knL: [1.6, 0, 0], knR: [1.6, 0, 0], anL: [-.25, 0, 0], anR: [.5, 0, 0], jawD: [.3, 0, 0], _y: -3.0 },
  walkA: { chest: [.15, .15, 0], shL: [-.1, 0, .5], elL: [-.8, 0, 0], shR: [-.9, 0, -.5], elR: [-1.0, 0, 0], hpL: [-.95, 0, .2], knL: [.9, 0, 0], anL: [0, 0, -.2], hpR: [.1, 0, -.2], knR: [.6, 0, 0], anR: [-.5, 0, .2], _y: -.7 },
  walkB: { chest: [.15, -.15, 0], shR: [-.1, 0, -.5], elR: [-.8, 0, 0], shL: [-.9, 0, .5], elL: [-1.0, 0, 0], hpR: [-.95, 0, -.2], knR: [.9, 0, 0], anR: [0, 0, .2], hpL: [.1, 0, .2], knL: [.6, 0, 0], anL: [-.5, 0, -.2], _y: -.7 },
};
