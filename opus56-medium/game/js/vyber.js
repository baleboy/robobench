// VYBER 5 — the hero robot, the Star Hawk jet that becomes its crown, and the pilot.
import { THREE, toon, glowMat, V3 } from './engine.js';
import { loft, cyl, box, sph, dome, lathe, plate, blade, horn, mesh, grp, Rig } from './geo.js';

export const PAL = {
  navy: [0x2a3f86, 0x141c4a], blue: [0x2f6fd0, 0x173a86], red: [0xdc2b22, 0x7c1220], yel: [0xffc91f, 0xc07a10],
  sil: [0xe3e8ec, 0x8792ac], gry: [0x7d879c, 0x3f4660], blk: [0x34343f, 0x15141d], wht: [0xf6f3ea, 0xa9aec4], skin: [0xf2b78d, 0xb9705a],
};
const M = (k, o = {}) => toon(PAL[k][0], PAL[k][1], { gloss: .5, deep: 1, ...o });

export function makeJet() {
  const g = new THREE.Group();
  const red = M('red'), wht = M('wht'), yel = M('yel'), blk = M('blk'), sil = M('sil'), blue = M('blue');
  const glass = toon(0x9fe4ff, 0x3b8fd0, { gloss: 1.6, hi: 0xffffff });
  // fuselage along +z (nose)
  const body = loft([[-1.5, .34, .26], [-1.3, .42, .34], [-.4, .46, .38], [.5, .38, .33], [1.3, .24, .22], [1.45, .2, .18]], { e: 2.4 }); body.rotateX(Math.PI / 2);
  mesh(body, red, null, null, null, g);
  const nose = loft([[1.45, .2, .18], [1.9, .12, .1], [2.35, .02, .02]], { e: 2.1 }); nose.rotateX(Math.PI / 2); mesh(nose, wht, null, null, null, g);
  const can = loft([[-.55, .1, .04], [-.3, .24, .2], [.15, .27, .27], [.6, .2, .17], [.95, .06, .03]], { e: 2 }); can.rotateX(Math.PI / 2); mesh(can, glass, [0, .3, .05], null, null, g);
  mesh(box(.05, .06, 1.2), wht, [0, .575, .15], [.02, 0, 0], null, g).visible = false;
  // V-shaped main wings – fold up to become the horns
  const wingG = [];
  for (const s of [1, -1]) {
    const piv = grp(g, [s * .36, .02, -.25]); wingG.push(piv);
    const w = plate([[0, .75], [.55, .42], [2.35, -.75], [2.5, -1.25], [2.1, -1.05], [.7, -.62], [0, -.68]].map(p => [p[0] * s, p[1]]), .07, .035); w.rotateX(Math.PI / 2);
    mesh(w, yel, null, null, null, piv);
    const w2 = plate([[.15, .5], [.55, .28], [1.5, -.32], [1.4, -.5], [.6, -.2], [.15, -.15]].map(p => [p[0] * s, p[1]]), .1, .02); w2.rotateX(Math.PI / 2); mesh(w2, red, [0, .02, -.05], null, null, piv);
    const pod = mesh(cyl(.12, .15, .9, 14), sil, [s * .62, -.12, -.1], [Math.PI / 2, 0, 0], null, piv); pod.name = 'pod';
    mesh(cyl(.05, .05, .5, 8), blk, [s * .62, -.12, .55], [Math.PI / 2, 0, 0], null, piv).userData.pod = 1;
    const fin = plate([[0, 0], [.75, 0], [1.0, .75], [.7, .78]], .05, .02); fin.rotateY(Math.PI / 2); mesh(fin, blue, [s * .3, .2, -.55], [0, 0, -s * .35], null, g);
    mesh(lathe([[.12, 0], [.2, .1], [.17, .4], [.12, .4]], 16), blk, [s * .19, 0, -1.4], [-Math.PI / 2, 0, 0], null, g);
  }
  const flame = glowMat(0x6fc8ff, 1.5, { vs: '', main: 'float t=vP.y; a*=smoothstep(1.,0.,t)*(.7+.3*hash1(floor(uTick)));col=mix(vec3(1.7,1.7,1.8),col,smoothstep(0.,.6,t));' });
  g.flames = [];
  for (const s of [1, -1]) { const f = mesh(new THREE.ConeGeometry(.15, 1, 14, 1, true).translate(0, .5, 0), flame, [s * .19, 0, -1.75], [-Math.PI / 2, 0, 0], [1, 1.6, 1], g); g.flames.push(f); }
  g.wings = wingG; g.canopy = can;
  g.fold = k => { wingG.forEach((w, i) => { const s = i ? -1 : 1; w.rotation.order = 'ZYX'; w.rotation.set(1.42 * k, -s * .12 * k, s * .5 * k); w.scale.set(1 + .28 * k, 1 + .8 * k, 1); w.children.forEach(c => { if (c.name === 'pod' || c.userData.pod) c.visible = k < .5; }); }); };
  g.thrust = v => g.flames.forEach(f => { f.visible = v > .01; f.scale.set(1 + v * .2, .2 + v * 1.8 + Math.random() * .3 * v, 1 + v * .2); });
  g.fold(0); return g;
}

function fist(mat, dark, side) {
  const g = new THREE.Group();
  mesh(loft([[0, .62, .6], [-.3, .78, .74], [-1.05, .84, .78], [-1.3, .7, .66]], { e: 3.4 }), mat, null, null, null, g);
  // curled fingers on front of palm
  for (let i = 0; i < 4; i++) {
    const x = (-.6 + i * .4);
    mesh(loft([[-.62, .19, .2], [-.95, .205, .3], [-1.5, .2, .28], [-1.62, .16, .2]], { e: 3, seg: 14 }), mat, [x, 0, .55], null, null, g);
    mesh(loft([[-1.28, .19, .2], [-1.5, .2, .34], [-1.78, .19, .34], [-1.86, .15, .25]], { e: 3, seg: 14 }), mat, [x, 0, .12], null, null, g);
  }
  mesh(loft([[-.35, .18, .2], [-.7, .22, .24], [-1.12, .2, .22], [-1.22, .14, .16]], { e: 2.8, seg: 14 }), mat, [-side * .74, -.25, .5], [-.25, 0, side * .3], null, g);
  mesh(cyl(.6, .6, .3, 20), dark, [0, .1, 0], null, null, g);
  return g;
}

export function makeVyber() {
  const R = new Rig(), root = R.root;
  const navy = M('navy'), blue = M('blue'), red = M('red'), yel = M('yel'), sil = M('sil', { gloss: .9 }), gry = M('gry'), blk = M('blk'), wht = M('wht', { gloss: .7 });
  const redHot = M('red'); R.breastMat = redHot;
  const gem = toon(0x7ff0c0, 0x1f9a7a, { gloss: 1.8 }); R.gem = gem;
  const eyeM = toon(0xffe95a, 0xffc21a, { ink: 1 }); eyeM.gu.uGlow.value.setRGB(0, 0, 0); R.eyeMat = eyeM;

  const hips = R.joint('hips', root, [0, 9.6, 0]);
  // pelvis
  mesh(loft([[1.05, 1.35, 1.05], [.55, 1.65, 1.2], [-.1, 1.75, 1.25], [-.75, 1.25, 1.05], [-1.25, .55, .8], [-1.4, .4, .6]], { e: 2.8 }), red, null, null, null, hips);
  mesh(plate([[-1.75, .62], [1.75, .62], [1.62, .2], [.45, -.02], [0, -.62], [-.45, -.02], [-1.62, .2]], .12, .05), yel, [0, .15, 1.24], [.02, 0, 0], null, hips);
  mesh(loft([[.72, 1.62, 1.2], [.35, 1.74, 1.27]], { e: 2.8, hard: 1 }), yel, null, null, null, hips);
  // waist
  const waist = R.joint('waist', hips, [0, .9, 0]);
  for (let i = 0; i < 3; i++) mesh(loft([[0, 1.1, .86], [.1, 1.34 + i * .1, 1.02 + i * .05], [.5, 1.38 + i * .1, 1.04 + i * .05], [.62, 1.12, .88]], { e: 3 }), i % 2 ? gry : sil, [0, i * .56, 0], null, [1.14, 1, 1.08], waist);
  mesh(plate([[-.32, 0], [.32, 0], [.42, 1.6], [-.42, 1.6]], .1, .05), red, [0, .1, 1.2], [.05, 0, 0], null, waist);
  // chest
  const chest = R.joint('chest', waist, [0, 1.65, 0]);
  mesh(loft([[-.3, 1.6, 1.1], [.35, 2.0, 1.4], [1.5, 2.7, 1.75], [2.7, 3.2, 1.8], [3.5, 3.1, 1.6], [3.95, 2.3, 1.25], [4.15, 1.2, .85]], { e: 3.6, seg: 44 }), navy, null, null, null, chest);
  // breast plates: the great red V with golden rim
  for (const s of [1, -1]) {
    const pts = [[.12, .1], [.62, .95], [2.75, 1.85], [2.62, 2.85], [2.2, 3.12], [.12, 2.0]].map(p => [p[0] * s, p[1]]);
    const piv = grp(chest, [0, .42, 2.02], [-.06, s * .2, 0]);
    mesh(plate(pts, .2, .1), yel, null, null, null, piv);
    const ctr = [1.45 * s, 1.95]; const inn = pts.map(p => [ctr[0] + (p[0] - ctr[0]) * .84, ctr[1] + (p[1] - ctr[1]) * .74]);
    mesh(plate(inn, .22, .1), redHot, [0, 0, .12], null, null, piv);
    // collar and side vents
    for (let i = 0; i < 3; i++) mesh(box(.9, .13, .2), blk, [s * 1.75, .3 - i * .27 + .25, 1.28 - i * .12], [0, s * .42, s * .3], null, chest);
    mesh(loft([[0, .55, .55], [.5, .5, .5], [.7, .34, .34]], { e: 3 }), sil, [s * 1.75, 3.75, 0], [0, 0, -s * .25], null, chest);
    // back thruster packs
    mesh(loft([[-1.2, .5, .4], [-.6, .75, .6], [1.2, .7, .6], [1.6, .4, .35]], { e: 3 }), blue, [s * 1.15, 2, -1.75], null, null, chest);
    mesh(lathe([[.2, .3], [.35, 0], [.5, -.45], [.42, -.45], [.3, 0]], 18), blk, [s * 1.15, .75, -1.8], null, null, chest);
  }
  const pent = r => Array.from({ length: 5 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI * 2 / 5; return [Math.cos(a) * r, Math.sin(a) * r]; });
  mesh(plate(pent(.66), .22, .07), yel, [0, 3.0, 2.08], [-.1, 0, 0], null, chest);
  mesh(plate(pent(.44), .24, .1), gem, [0, 3.0, 2.24], [-.1, 0, 0], null, chest);
  R.gemPos = grp(chest, [0, 3.0, 2.5]);
  // neck
  mesh(cyl(.72, .82, .8, 20), gry, [0, 4.35, .05], null, null, chest);
  // head
  const head = R.joint('head', chest, [0, 4.4, .15]); head.scale.setScalar(1.16);
  mesh(loft([[0, .62, .7, .02], [.35, .86, .92], [1.1, .98, 1.02, -.03], [1.75, .93, .98, -.08], [2.2, .68, .74, -.12], [2.4, .3, .35, -.14]], { e: 2.5, seg: 36 }), blue, null, null, null, head);
  // face
  mesh(loft([[-.12, .2, .2, .78], [.02, .4, .3, .72], [.45, .66, .42, .64], [.95, .74, .42, .63], [1.38, .74, .38, .6]], { e: 2.7, seg: 28 }), sil, null, null, null, head);
  // brow / visor
  mesh(plate([[-.92, .36], [-.86, .02], [-.22, -.24], [0, -.32], [.22, -.24], [.86, .02], [.92, .36], [.5, .5], [0, .3], [-.5, .5]], .18, .05), red, [0, 1.42, 1.0], [-.08, 0, 0], null, head);
  // black sockets and yellow eyes
  for (const s of [1, -1]) {
    mesh(plate([[.08, -.2], [.32, -.3], [.74, -.08], [.78, .24], [.12, -.02]].map(p => [p[0] * s, p[1]]), .06, .02), blk, [0, 1.06, 1.03], [0, s * .22, 0], null, head);
    const e = mesh(plate([[.15, -.15], [.33, -.21], [.66, -.03], [.69, .13], [.17, -.055]].map(p => [p[0] * s, p[1]]), .05, .015), eyeM, [0, 1.06, 1.09], [0, s * .22, 0], null, head); e.castShadow = false;
    // cheek guards
    mesh(plate([[.5, .92], [.88, 1.15], [.95, .45], [.6, -.18], [.42, -.1], [.6, .4]].map(p => [p[0] * s, p[1]]), .3, .06), blue, [0, 0, .82], [0, s * .32, 0], null, head);
    // ear discs + antenna blades
    mesh(cyl(.42, .42, .26, 22), red, [s * 1.02, .98, -.02], [0, 0, Math.PI / 2], null, head);
    mesh(cyl(.24, .24, .34, 18), yel, [s * 1.04, .98, -.02], [0, 0, Math.PI / 2], null, head);
    mesh(plate([[-.18, 0], [.2, 0], [-.35, 1.75], [-.5, 1.75]], .07, .03).rotateY(Math.PI / 2), wht, [s * 1.16, 1.1, -.2], [0, 0, -s * .1], null, head);
  }
  mesh(plate([[-.1, .45], [.1, .45], [.17, 0], [-.17, 0]], .2, .05), sil, [0, .72, 1.04], [-.2, 0, 0], null, head); // nose ridge
  for (let i = 0; i < 3; i++) mesh(box(.42 - i * .06, .065, .1), blk, [0, .54 - i * .155, 1.05 - i * .035], null, null, head); // mouth grille
  R.eyes = [grp(head, [.42, 1.1, 1.25]), grp(head, [-.42, 1.1, 1.25])];
  // docking cradle
  mesh(loft([[2.0, .75, .85, -.1], [2.3, .7, .8, -.1], [2.42, .55, .65, -.1]], { e: 3.2 }), gry, null, null, null, head);
  const dock = grp(head, [0, 2.62, -.1]); R.dock = dock;
  const jet = makeJet(); jet.scale.setScalar(.86); dock.add(jet); jet.fold(1); jet.thrust(0); R.jet = jet;

  // arms
  R.fists = {}; R.fore = {};
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const sh = R.joint('sh' + n, chest, [s * 3.45, 3.0, 0]);
    // pauldron
    mesh(loft([[-1.15, 1.18, 1.3], [-.7, 1.36, 1.46], [.1, 1.4, 1.48], [.8, 1.15, 1.2], [1.25, .6, .65], [1.34, .2, .2]], { e: 2.5, seg: 32 }), red, [s * .42, .1, 0], [0, 0, -s * .14], null, sh);
    mesh(loft([[-1.32, 1.2, 1.32], [-1.0, 1.34, 1.45]], { e: 2.5, seg: 32, hard: 1 }), yel, [s * .42, .1, 0], [0, 0, -s * .14], null, sh);
    mesh(plate([[-.8, 0], [.75, 0], [.2, 1.25], [-.25, 1.35]], .16, .06).rotateY(Math.PI / 2), yel, [s * .75, .95, 0], [0, 0, -s * .5], null, sh);
    mesh(loft([[-.9, .68, .68], [-1.3, .74, .74], [-2.6, .66, .66], [-3.0, .56, .56]], { e: 2.2 }), sil, [s * .42, 0, 0], null, null, sh);
    const el = R.joint('el' + n, sh, [s * .42, -3.15, 0]);
    mesh(sph(.74), gry, null, null, null, el);
    mesh(cyl(.42, .42, 1.62, 18), yel, null, [0, 0, Math.PI / 2], null, el);
    const fa = grp(el); R.fore[n] = fa;
    mesh(loft([[-.45, .72, .74], [-.8, 1.02, 1.04], [-1.6, 1.2, 1.2], [-2.6, 1.16, 1.18], [-3.35, 1.22, 1.24], [-3.5, 1.05, 1.05]], { e: 2.8, seg: 32 }), blue, null, null, null, fa);
    mesh(loft([[-2.85, 1.26, 1.28], [-3.4, 1.34, 1.36]], { e: 2.8, seg: 32, hard: 1 }), red, null, null, null, fa);
    mesh(loft([[-.85, 1.1, 1.12], [-1.08, 1.17, 1.19]], { e: 2.8, seg: 32, hard: 1 }), wht, null, null, null, fa);
    mesh(plate([[0, -.7], [.55, -.5], [1.15, 1.0], [.35, .1], [0, .1]].map(p => [p[0] * s, p[1]]), .16, .05), yel, [s * 1.05, -2.1, 0], null, null, fa);
    mesh(plate([[0, -.7], [.45, -.5], [.9, .7], [.3, .1], [0, .1]].map(p => [p[0] * s, p[1]]), .14, .05), yel, [s * 1.0, -1.3, 0], null, null, fa);
    const f = fist(wht, blk, s); f.position.set(0, -3.55, 0); fa.add(f); R.fists[n] = f;
    // legs
    const hp = R.joint('hp' + n, hips, [s * 1.12, -.55, 0]);
    mesh(sph(.95), gry, null, null, null, hp);
    mesh(loft([[.1, .86, .95], [-.6, 1.1, 1.16], [-1.6, 1.14, 1.2], [-2.9, .95, 1.0], [-3.7, .8, .84]], { e: 2.6, seg: 30 }), sil, [s * .12, 0, 0], null, null, hp);
    const kn = R.joint('kn' + n, hp, [s * .14, -4.0, 0]);
    mesh(sph(.86), gry, null, null, null, kn);
    mesh(loft([[-.35, .86, .9, 0], [-.8, 1.08, 1.14], [-1.9, 1.2, 1.26, -.06], [-3.2, 1.3, 1.34, -.04], [-4.0, 1.48, 1.56], [-4.2, 1.42, 1.5]], { e: 2.9, seg: 34 }), blue, null, null, null, kn);
    mesh(plate([[-.62, .55], [0, .95], [.62, .55], [.55, -.45], [0, -.95], [-.55, -.45]], .3, .12), red, [0, .02, .95], [-.05, 0, 0], null, kn);
    mesh(plate([[-.26, .25], [0, .48], [.26, .25], [0, -.45]], .3, .06), yel, [0, .04, 1.16], [-.05, 0, 0], null, kn);
    mesh(plate([[-.35, .2], [.35, .2], [.72, -2.3], [0, -2.75], [-.72, -2.3]], .16, .07), wht, [0, -1.15, 1.2], [-.085, 0, 0], null, kn);
    mesh(plate([[0, .9], [.75, 1.45], [.9, -.3], [.3, -1.1], [0, -1.1]].map(p => [p[0] * s, p[1]]), .18, .06), yel, [s * 1.12, -2.35, -.2], null, null, kn);
    const an = R.joint('an' + n, kn, [0, -4.15, 0]);
    mesh(loft([[.15, 1.15, 1.2, 0], [-.35, 1.28, 1.75, .35], [-.75, 1.42, 2.15, .6], [-1.05, 1.46, 2.25, .65], [-1.1, 1.44, 2.22, .65]], { e: 3, seg: 34 }), red, null, null, null, an);
    mesh(loft([[-.82, 1.5, 2.28, .63], [-1.12, 1.54, 2.32, .65]], { e: 3, seg: 34, hard: 1 }), blk, null, null, null, an);
  }
  root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  R.collect(); R.eyeGlow = v => eyeM.gu.uGlow.value.setRGB(v * 1.2, v * 1.0, v * .3);
  R.set(POSES.stand); return R;
}

// ---- pose library ---- x: + = backward raise for arms is negative (forward)
export const POSES = {
  off: { shL: [0, 0, .06], shR: [0, 0, -.06], elL: [-.08, 0, 0], elR: [-.08, 0, 0], hpL: [0, 0, .06], hpR: [0, 0, -.06], anL: [0, 0, -.06], anR: [0, 0, .06], head: [.12, 0, 0] },
  stand: { shL: [.05, 0, .26], shR: [.05, 0, -.26], elL: [-.35, 0, -.05], elR: [-.35, 0, .05], hpL: [-.03, 0, .15], hpR: [-.03, 0, -.15], anL: [0, 0, -.14], anR: [0, 0, .14], knL: [.05, 0, 0], knR: [.05, 0, 0] },
  ready: { waist: [.1, .28, 0], chest: [.08, .15, 0], head: [-.08, -.4, 0], shL: [-.55, 0, .35], elL: [-1.35, 0, -.25], shR: [.25, 0, -.5], elR: [-1.15, 0, .3], hpL: [-.55, .1, .22], knL: [.75, 0, 0], anL: [-.18, 0, -.2], hpR: [.12, -.25, -.28], knR: [.45, 0, 0], anR: [-.5, 0, .26], _y: -.9 },
  gattai: { shL: [-2.75, 0, .42], shR: [-2.75, 0, -.42], elL: [-.12, 0, 0], elR: [-.12, 0, 0], chest: [-.14, 0, 0], head: [-.18, 0, 0], hpL: [-.05, 0, .24], hpR: [-.05, 0, -.24], anL: [0, 0, -.22], anR: [0, 0, .22], _y: -.18 },
  fistWind: { waist: [0, -.55, 0], chest: [0, -.45, 0], head: [0, .85, 0], shR: [.5, 0, -.65], elR: [-1.95, 0, .1], shL: [-1.35, 0, .2], elL: [-.35, 0, 0], hpL: [-.6, .1, .2], knL: [.8, 0, 0], anL: [-.2, 0, -.2], hpR: [.35, -.2, -.3], knR: [.35, 0, 0], anR: [-.62, 0, .3], _y: -.95 },
  fistShoot: { waist: [.05, .45, 0], chest: [.05, .4, 0], head: [0, -.8, 0], shR: [-1.6, .0, .05], elR: [-.02, 0, 0], shL: [.5, 0, .5], elL: [-1.7, 0, 0], hpL: [-.75, .1, .2], knL: [.95, 0, 0], anL: [-.2, 0, -.2], hpR: [.55, -.2, -.3], knR: [.12, 0, 0], anR: [-.62, 0, .3], _y: -1.15 },
  breast: { waist: [-.1, 0, 0], chest: [-.16, 0, 0], head: [.1, 0, 0], shL: [.25, .3, .95], shR: [.25, -.3, -.95], elL: [-1.85, 0, -.55], elR: [-1.85, 0, .55], hpL: [-.18, 0, .32], hpR: [-.18, 0, -.32], knL: [.3, 0, 0], knR: [.3, 0, 0], anL: [-.1, 0, -.3], anR: [-.1, 0, .3], _y: -.55 },
  eyes: { waist: [.06, 0, 0], chest: [.06, 0, 0], head: [.02, 0, 0], shL: [.15, 0, .45], shR: [.15, 0, -.45], elL: [-.95, 0, -.2], elR: [-.95, 0, .2], hpL: [-.18, 0, .3], hpR: [-.18, 0, -.3], knL: [.3, 0, 0], knR: [.3, 0, 0], anL: [-.1, 0, -.28], anR: [-.1, 0, .28], _y: -.5 },
  boomWind: { waist: [0, -.6, 0], chest: [-.08, -.4, 0], head: [0, .85, 0], shR: [-2.6, 0, -.55], elR: [-1.3, 0, .2], shL: [-1.0, 0, .5], elL: [-.5, 0, 0], hpL: [-.6, .1, .2], knL: [.8, 0, 0], anL: [-.2, 0, -.2], hpR: [.35, -.2, -.3], knR: [.35, 0, 0], anR: [-.62, 0, .3], _y: -.95 },
  boomThrow: { waist: [.28, .6, 0], chest: [.2, .5, 0], head: [-.3, -.95, 0], shR: [-1.15, .5, .35], elR: [-.1, 0, 0], shL: [.55, 0, .6], elL: [-.8, 0, 0], hpL: [-.95, .1, .2], knL: [1.1, 0, 0], anL: [-.2, 0, -.2], hpR: [.6, -.2, -.3], knR: [.12, 0, 0], anR: [-.62, 0, .3], _y: -1.35 },
  guard: { waist: [.12, 0, 0], chest: [.12, 0, 0], head: [.1, 0, 0], shL: [-1.35, .55, -.1], shR: [-1.35, -.55, .1], elL: [-1.75, 0, -.35], elR: [-1.75, 0, .35], hpL: [-.55, 0, .25], hpR: [-.35, 0, -.25], knL: [.85, 0, 0], knR: [.6, 0, 0], anL: [-.3, 0, -.22], anR: [-.25, 0, .22], _y: -1.0 },
  hit: { waist: [-.3, .2, 0], chest: [-.38, .15, 0], head: [-.35, .1, .1], shL: [-.6, 0, 1.1], shR: [-.3, 0, -1.2], elL: [-.7, 0, 0], elR: [-.5, 0, 0], hpL: [-.6, 0, .15], hpR: [.1, 0, -.25], knL: [.5, 0, 0], knR: [.75, 0, 0], anL: [.1, 0, 0], anR: [-.4, 0, 0], _y: -.6 },
  kneel: { waist: [.3, .15, 0], chest: [.35, 0, 0], head: [.35, .1, 0], shL: [-.75, 0, .15], elL: [-.5, 0, 0], shR: [-.35, 0, -.4], elR: [-.6, 0, 0], hpL: [-1.45, 0, .2], knL: [1.65, 0, 0], anL: [-.2, 0, -.15], hpR: [-.05, 0, -.18], knR: [1.62, 0, 0], anR: [.5, 0, 0], _y: -3.95 },
  spirit: { waist: [.05, 0, 0], chest: [-.1, 0, 0], head: [-.12, 0, 0], shL: [-.5, -.2, .75], shR: [-.5, .2, -.75], elL: [-2.0, 0, .2], elR: [-2.0, 0, -.2], hpL: [-.35, 0, .34], hpR: [-.35, 0, -.34], knL: [.6, 0, 0], knR: [.6, 0, 0], anL: [-.22, 0, -.32], anR: [-.22, 0, .32], _y: -.95 },
  sky: { waist: [-.05, .1, 0], chest: [-.15, .1, 0], head: [-.3, -.1, 0], shR: [-3.0, 0, -.12], elR: [-.05, 0, 0], shL: [.2, 0, .55], elL: [-1.3, 0, -.2], hpL: [-.2, 0, .3], hpR: [-.1, 0, -.3], knL: [.3, 0, 0], knR: [.2, 0, 0], anL: [-.1, 0, -.28], anR: [-.1, 0, .28], _y: -.4 },
  swordHi: { waist: [-.1, 0, 0], chest: [-.2, 0, 0], head: [.05, 0, 0], shR: [-2.65, 0, .32], elR: [-.75, 0, .2], shL: [-2.65, 0, -.32], elL: [-.75, 0, -.2], hpL: [-.6, 0, .25], knL: [.6, 0, 0], anL: [0, 0, -.2], hpR: [.3, 0, -.28], knR: [.4, 0, 0], anR: [-.6, 0, .26], _y: -.7 },
  swordLo: { waist: [.45, 0, 0], chest: [.35, 0, 0], head: [-.4, 0, 0], shR: [-.75, 0, .38], elR: [-.2, 0, .1], shL: [-.75, 0, -.38], elL: [-.2, 0, -.1], hpL: [-1.35, 0, .28], knL: [1.45, 0, 0], anL: [-.15, 0, -.24], hpR: [.6, 0, -.3], knR: [.5, 0, 0], anR: [-.9, 0, .26], _y: -2.6 },
  pose: { waist: [0, .3, 0], chest: [-.05, .2, 0], head: [-.05, -.35, 0], shR: [-.2, 0, -.7], elR: [-1.9, 0, .75], shL: [-1.5, .35, .55], elL: [-.1, 0, 0], hpL: [-.3, .1, .4], knL: [.5, 0, 0], anL: [-.18, 0, -.38], hpR: [-.05, -.2, -.42], knR: [.25, 0, 0], anR: [-.2, 0, .4], _y: -.75 },
  walkA: { chest: [.05, .15, 0], head: [0, -.12, 0], shL: [.45, 0, .22], elL: [-.6, 0, 0], shR: [-.55, 0, -.22], elR: [-.8, 0, 0], hpL: [-.6, 0, .1], knL: [.55, 0, 0], anL: [0, 0, -.1], hpR: [.4, 0, -.1], knR: [.35, 0, 0], anR: [-.2, 0, .1], _y: -.35 },
  walkB: { chest: [.05, -.15, 0], head: [0, .12, 0], shR: [.45, 0, -.22], elR: [-.6, 0, 0], shL: [-.55, 0, .22], elL: [-.8, 0, 0], hpR: [-.6, 0, -.1], knR: [.55, 0, 0], anR: [0, 0, .1], hpL: [.4, 0, .1], knL: [.35, 0, 0], anL: [-.2, 0, -.1], _y: -.35 },
};
// the double-ended comet halberd used for the finisher
export function makeSword() {
  const g = new THREE.Group(), sil = M('sil', { gloss: 1.2 }), yel = M('yel'), red = M('red'), blk = M('blk');
  mesh(cyl(.24, .24, 3.4, 14), blk, [0, 0, 0], null, null, g);
  mesh(plate([[-1.6, .5], [-.5, .1], [0, -.35], [.5, .1], [1.6, .5], [.7, .75], [0, .55], [-.7, .75]], .4, .1), yel, [0, 1.8, 0], null, null, g);
  mesh(plate([[-.42, 0], [.42, 0], [.42, .6], [-.42, .6]], .55, .06), red, [0, 1.75, 0], null, null, g);
  const b = plate([[-.62, 0], [.62, 0], [.78, 7.2], [0, 10], [-.78, 7.2]], .06, .16); mesh(b, sil, [0, 2.2, 0], null, null, g);
  mesh(plate([[-.18, 0], [.18, 0], [.18, 6.8], [0, 7.6], [-.18, 6.8]], .42, .03), blk, [0, 2.4, 0], null, null, g).material = M('blue');
  mesh(loft([[-1.9, .3, .3], [-2.3, .42, .42], [-2.7, .2, .2]], { e: 2 }), yel, null, null, null, g);
  const aura = glowMat(0x66d8ff, 1.8, { main: 'float n=vn(vec2(vP.y*1.3-uTick*2.,vP.x*3.+uTick)); a*=smoothstep(.35,.7,n)*.8;' });
  g.aura = mesh(plate([[-1.3, 0], [1.3, 0], [1.5, 7.4], [0, 11.2], [-1.5, 7.4]], .4, .2), aura, [0, 2, 0], null, null, g); g.aura.visible = false;
  return g;
}
export function makeBoomerang() { // the golden V torn from the chest
  const g = new THREE.Group(), yel = M('yel', { gloss: 1 }), red = M('red');
  const p = [[0, -.9], [2.9, .85], [3.3, 2.1], [2.55, 1.5], [0, .2], [-2.55, 1.5], [-3.3, 2.1], [-2.9, .85]];
  mesh(plate(p, .16, .13), yel, null, null, null, g);
  mesh(plate([[0, -.45], [2.2, .85], [2.3, 1.12], [0, -.08], [-2.3, 1.12], [-2.2, .85]], .34, .06), red, null, null, null, g);
  return g;
}

// small pilot figure (1 unit ≈ 1 m), civilian clothes ⇄ flight suit
export function makePilot() {
  const R = new Rig(), root = R.root;
  const suit = M('red', { gloss: .3 }), wht = M('wht', { gloss: .4 }), yel = M('yel', { gloss: .4 }), blk = M('blk'), skin = toon(...PAL.skin), hair = toon(0x2b1d22, 0x120a12);
  const visor = toon(0x9fe4ff, 0x3b8fd0, { gloss: 1.6 }), denim = toon(0x3e63b0, 0x1c2f68), jack = toon(0xd8472e, 0x7c1a20), shoe = toon(0xf4efe0, 0xa09aa8);
  const S = []; const C = []; const both = (g, ms, mc, p, r, s, par) => { S.push(mesh(g, ms, p, r, s, par)); C.push(mesh(g, mc, p, r, s, par)); };
  const hips = R.joint('hips', root, [0, .95, 0]);
  both(loft([[.12, .165, .115], [0, .18, .125], [-.12, .15, .11]], { e: 2.6 }), suit, denim, null, null, null, hips);
  S.push(mesh(loft([[.13, .175, .125], [.07, .182, .13]], { e: 2.6, hard: 1 }), yel, null, null, null, hips));
  const chest = R.joint('chest', hips, [0, .12, 0]);
  both(loft([[-.02, .155, .11], [.18, .195, .13], [.38, .225, .135], [.47, .16, .1], [.5, .08, .07]], { e: 2.7 }), suit, jack, null, null, null, chest);
  S.push(mesh(plate([[-.2, .4], [0, .22], [.2, .4], [.2, .33], [0, .12], [-.2, .33]], .02, .01), yel, [0, 0, .135], null, null, chest));
  C.push(mesh(plate([[-.05, .47], [.05, .47], [.03, 0], [-.03, 0]], .02, .01), shoe, [0, 0, .125], null, null, chest));
  S.push(mesh(loft([[.46, .13, .11], [.53, .12, .1]], { e: 2, hard: 1 }), wht, null, null, null, chest));
  const scarf = grp(chest, [0, .48, -.1]); S.push(scarf); R.scarf = [];
  scarf.rotation.x = -2.2; let par = scarf; for (let i = 0; i < 5; i++) { const s = grp(par, [0, i ? .13 : 0, 0]); mesh(box(.12 + i * .012, .14, .02), wht, [0, .07, 0], null, null, s); R.scarf.push(s); par = s; }
  const head = R.joint('head', chest, [0, .52, .01]);
  mesh(loft([[0, .05, .05, .03], [.05, .085, .09, .015], [.14, .105, .115], [.22, .105, .118], [.29, .07, .08]], { e: 2.3 }), skin, null, null, null, head);
  C.push(mesh(loft([[.02, .1, .06, -.07], [.1, .125, .1, -.045], [.2, .135, .135, -.02], [.3, .115, .12, -.005], [.36, .05, .06, .01]], { e: 2.2 }), hair, null, null, null, head));
  for (let i = 0; i < 6; i++) C.push(mesh(new THREE.ConeGeometry(.04, .13, 5), hair, [-.09 + i * .035, .245 - Math.abs(i - 2) * .008, .105], [2.6, 0, (i - 2) * .16], null, head));
  for (const s of [1, -1]) { mesh(plate([[.018, .006], [.03, .016], [.07, .012], [.072, 0], [.03, -.012]].map(p => [p[0] * s, p[1]]), .012, 0), wht, [0, .155, .121], [0, s * .25, 0], null, head); mesh(plate([[.036, .014], [.054, .014], [.054, -.01], [.036, -.01]].map(p => [p[0] * s, p[1]]), .014, 0), blk, [0, .155, .123], [0, s * .25, 0], null, head); mesh(plate([[.012, .024], [.03, .038], [.08, .042], [.03, .026]].map(p => [p[0] * s, p[1]]), .014, 0), hair, [0, .16, .121], [0, s * .25, 0], null, head); }
  mesh(plate([[-.03, 0], [.03, 0], [.022, -.026], [-.022, -.026]], .012, 0), blk, [0, .075, .104], [-.1, 0, 0], null, head); mesh(plate([[-.01, 0], [.012, 0], [0, .04]], .02, 0), skin, [0, .108, .118], null, null, head);
  S.push(mesh(loft([[-.01, .11, .11, -.05], [.06, .145, .14, -.03], [.18, .162, .17, -.015], [.3, .13, .145, -.015], [.37, .05, .06, -.015]], { e: 2.3 }), wht, null, null, null, head));
  S.push(mesh(loft([[.1, .125, .06, .1], [.17, .135, .07, .1], [.25, .115, .06, .09]], { e: 2.3 }), visor, null, null, null, head));
  S.push(mesh(plate([[-.05, 0], [.05, 0], [0, .16]], .02, .01), suit, [0, .26, .115], [-.75, 0, 0], null, head));
  for (const s of [1, -1]) S.push(mesh(cyl(.05, .05, .05, 14), yel, [s * .16, .15, -.02], [0, 0, Math.PI / 2], null, head));
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const sh = R.joint('sh' + n, chest, [s * .235, .38, 0]);
    both(loft([[.07, .05, .05], [0, .075, .075], [-.25, .055, .055]], { e: 2.2, seg: 16 }), suit, jack, null, null, null, sh);
    S.push(mesh(loft([[.075, .06, .06], [.02, .09, .09], [-.05, .085, .085]], { e: 2.3, seg: 18 }), wht, null, null, null, sh));
    const el = R.joint('el' + n, sh, [0, -.26, 0]);
    both(loft([[.02, .052, .052], [-.1, .058, .058], [-.22, .045, .045]], { e: 2.2, seg: 16 }), suit, jack, null, null, null, el);
    S.push(mesh(loft([[-.1, .066, .066], [-.24, .062, .062]], { e: 2.2, seg: 16, hard: 1 }), wht, null, null, null, el));
    both(sph(.055, 14, 10), wht, skin, [0, -.27, 0], null, [1, 1.2, .8], el);
    const hp = R.joint('hp' + n, hips, [s * .095, -.08, 0]);
    both(loft([[.03, .085, .095], [-.15, .092, .1], [-.42, .065, .07]], { e: 2.3, seg: 18 }), suit, denim, null, null, null, hp);
    const kn = R.joint('kn' + n, hp, [0, -.42, 0]);
    both(loft([[.02, .066, .07], [-.12, .072, .08, -.01], [-.38, .06, .062]], { e: 2.3, seg: 18 }), suit, denim, null, null, null, kn);
    S.push(mesh(loft([[-.12, .085, .092, -.008], [-.36, .075, .08]], { e: 2.3, seg: 18 }), wht, null, null, null, kn));
    const an = R.joint('an' + n, kn, [0, -.4, 0]);
    both(loft([[.05, .055, .065], [-.02, .06, .11, .035], [-.07, .065, .14, .05]], { e: 2.6, seg: 18 }), wht, shoe, null, null, null, an);
  }
  R.suit = v => { S.forEach(m => m.visible = v); C.forEach(m => m.visible = !v); };
  R.collect(); R.suit(false); R.set(PILOT.stand); return R;
}
export const PILOT = {
  stand: { shL: [0, 0, .12], shR: [0, 0, -.12], elL: [-.2, 0, 0], elR: [-.2, 0, 0], hpL: [0, 0, .06], hpR: [0, 0, -.06] },
  slide: { hips: [-1.12, 0, 0], chest: [.25, 0, 0], head: [.55, 0, 0], shL: [-.35, 0, .75], shR: [-.35, 0, -.75], elL: [-.5, 0, 0], elR: [-.5, 0, 0], hpL: [-.35, .1, .1], knL: [.25, 0, 0], hpR: [-.55, -.1, -.1], knR: [.6, 0, 0], anL: [.3, 0, 0], anR: [.3, 0, 0] },
  runA: { chest: [.25, .2, 0], shL: [.9, 0, .15], elL: [-1.5, 0, 0], shR: [-.9, 0, -.15], elR: [-1.5, 0, 0], hpL: [-1.1, 0, 0], knL: [1.1, 0, 0], hpR: [.6, 0, 0], knR: [.7, 0, 0], anR: [.4, 0, 0] },
  runB: { chest: [.25, -.2, 0], shR: [.9, 0, -.15], elR: [-1.5, 0, 0], shL: [-.9, 0, .15], elL: [-1.5, 0, 0], hpR: [-1.1, 0, 0], knR: [1.1, 0, 0], hpL: [.6, 0, 0], knL: [.7, 0, 0], anL: [.4, 0, 0] },
  leap: { hips: [-.25, 0, 0], chest: [-.1, 0, 0], head: [-.1, 0, 0], shL: [-2.7, 0, .5], shR: [-2.7, 0, -.5], elL: [-.2, 0, 0], elR: [-.2, 0, 0], hpL: [-.9, 0, .1], knL: [1.3, 0, 0], hpR: [.3, 0, -.1], knR: [.5, 0, 0] },
  star: { chest: [-.2, 0, 0], head: [-.2, 0, 0], shL: [-.3, 0, 1.9], shR: [-.3, 0, -1.9], elL: [-.1, 0, 0], elR: [-.1, 0, 0], hpL: [0, 0, .5], hpR: [0, 0, -.5], knL: [.1, 0, 0], knR: [.1, 0, 0] },
  sit: { hips: [-.1, 0, 0], shL: [-.75, 0, .12], shR: [-.75, 0, -.12], elL: [-.65, 0, 0], elR: [-.65, 0, 0], hpL: [-1.45, 0, .08], hpR: [-1.45, 0, -.08], knL: [1.35, 0, 0], knR: [1.35, 0, 0] },
};
