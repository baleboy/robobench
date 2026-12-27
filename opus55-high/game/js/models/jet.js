// The V-FALCON — jet fighter that becomes the crown of Vyber 5. Nose +Z, ~6.4 long, plus drones and the pilot figure.
import { Part, Rig, loft, box, cyl, sph, tor, plate, horn, newId } from '../engine/geo.js';
import { toon, THREE, fxMat } from '../engine/gfx.js';
const W = 0xe9ebf0, R = 0xdb2027, Y = 0xfbc21c, B = 0x2a55c4, K = 0x2b2d4e, G = 0xaab2c4;
const nose = { r: [90, 0, 0] };
export function flame(r = .4, l = 3, c = 0x58b4ff) {
  const g = new THREE.CylinderGeometry(.01, r, l, 20, 8, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, -l / 2);
  const m = new THREE.Mesh(g, fxMat(`float y=1.-uv.y; float f=1.-abs(dot(normalize(vN),normalize(vV))); float n=vn(vec2(vUv.x*14.,vUv.y*4.-uT12*22.)); float t=vUv.y; float s=step(t*1.15,.55+n*.55); vec3 w=mix(vec3(1.),uCol,step(.28,t+f*.35)); c=w; a=s*(1.-t*.4);`.replace('uv.y', 'vUv.y'), { uCol: { value: new THREE.Color(c) } }));
  m.userData.r = r; return m;
}
export function makeJet() {
  const mat = toon(); const g = new THREE.Group(); const p = new Part();
  // fuselage (loft along Y then tipped forward)
  p.add(loft([[-2.6, .42, .4], [-2.2, .62, .52], [-.6, .74, .6, 2.4], [.8, .66, .54, 2.4], [2.0, .4, .36], [3.2, .16, .15], [3.75, .02, .02]], 28), { c: W, gl: .8, ...nose });
  p.add(loft([[1.75, .47, .43], [3.2, .175, .165], [3.8, .015, .015]], 28), { c: R, gl: .9, ...nose });
  p.add(horn([[0, 0, 3.6], [0, 0, 4.6]], [.05, .01], 6, 2), { c: G });
  // canopy
  p.add(sph(1, 24, 14), { c: 0x7fd4f5, gl: 1, at: [0, .46, .75], s: [.42, .42, 1.05] });
  p.add(tor(.44, .05, 6, 20), { c: R, at: [0, .46, .45], r: [0, 0, 0], s: [1, 1, 1] });
  p.add(tor(1, .055, 6, 32), { c: R, at: [0, .47, .75], r: [90, 0, 0], s: [.44, 1.08, 1] });
  // chest-V intake
  p.add(plate([[0, -.6], [1.05, .3], [1.0, .75], [0, .05]], .3, .07), { c: Y, gl: .6, at: [0, .26, -.75], r: [-90, 0, 0], mx: 1 });
  // main wings: forward-swept crimson blades
  p.add(plate([[.5, -.9], [1.5, -.75], [4.2, .55], [4.75, 1.9], [4.3, 1.75], [1.4, .95], [.5, 1.0]], .16, .05), { c: R, gl: .7, at: [0, .02, -.7], r: [90, 0, 5], order: 'ZXY', mx: 1 });
  p.add(plate([[1.3, -.45], [3.9, .75], [4.25, 1.45], [1.3, .55]], .2, .03), { c: Y, gl: .3, at: [0, .02, -.7], r: [90, 0, 5], order: 'ZXY', mx: 1 });
  p.add(cyl(.12, .12, 1.7, 12, .03), { c: B, gl: .7, at: [4.55, .4, -.1 + 1.1], r: [90, 0, 0], mx: 1 });
  p.add(horn([[4.55, .4, 1.8], [4.55, .4, 2.6]], [.1, .01], 10, 2), { c: W, mx: 1 });
  // engines
  p.add(loft([[-2.9, .34, .34], [-2.7, .42, .42], [-.9, .46, .44], [-.3, .3, .3]], 24), { c: B, gl: .8, at: [.78, -.02, 0], ...nose, mx: 1 });
  p.add(cyl(.3, .3, .1, 20), { c: 0x20120f, at: [.78, -.02, -2.92], ...nose, mx: 1 });
  // twin tails
  p.add(plate([[-.9, 0], [.75, 0], [-.35, 1.7], [-1.05, 1.75]], .1, .03), { c: R, gl: .6, at: [.75, .3, -1.7], r: [0, -90, -16], order: 'ZYX', mx: 1 });
  p.add(plate([[-.72, .9], [-.05, .9], [-.4, 1.45], [-.98, 1.5]], .14, .02), { c: Y, at: [.75, .3, -1.7], r: [0, -90, -16], order: 'ZYX', mx: 1 });
  p.add(plate([[.4, -.3], [1.9, -.75], [1.9, -.3], [.4, .5]], .1, .03), { c: W, gl: .4, at: [0, 0, -2.25], r: [90, 0, 0], mx: 1 });
  const m = p.mesh(mat); g.add(m); g.userData.mat = mat; g.userData.fl = [];
  for (const s of [-1, 1]) { const f = flame(.3, 3.4); f.position.set(s * .78, -.02, -2.95); g.add(f); g.userData.fl.push(f); }
  g.userData.thrust = k => g.userData.fl.forEach(f => { f.scale.set(.6 + k * .5, .6 + k * .5, Math.max(k, .02)); f.visible = k > .02; });
  g.userData.thrust(1); return g;
}
export function makeDrone(mat = toon()) {
  const p = new Part();
  p.add(loft([[-.35, .7, .7], [-.1, 1.5, 1.5], [.1, 1.5, 1.5], [.35, .9, .9], [.4, .8, .8]], 28), { c: 0x6a3fa0, gl: .8 });
  p.add(sph(.72, 20, 12), { c: 0xff3b22, em: .8, at: [0, .3, 0], s: [1, .8, 1] });
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283, c = Math.cos(a), s = Math.sin(a); p.add(horn([[c * 1.3, 0, s * 1.3], [c * 2.2, .1, s * 2.2], [c * 2.7, .9, s * 2.7]], [.3, .22, .01], 8, 6), { c: 0xf0e2b6, gl: .5 }); }
  p.add(tor(1.52, .1, 6, 28), { c: 0xf0812a, r: [90, 0, 0] });
  const m = p.mesh(mat, false); return m;
}
/** Pilot figure, 1.8 tall, facing +Z. */
export function makePilot(suit = true) {
  const mat = toon(); const r = new Rig(mat); let p; const S = suit ? 0xdc2530 : 0x2f58b8, S2 = suit ? 0xf3f1ea : 0x3a3550, N = suit ? 0x2b3a86 : 0x24346e, Yw = suit ? 0xfbc21c : 0xf3f1ea, skin = 0xf0b48c;
  p = new Part();
  p.add(loft([[-.12, .1, .1, 2.4], [0, .17, .13, 2.4], [.12, .165, .12, 2.4]], 20), { c: S, gl: .2 });
  p.add(loft([[.08, .172, .127, 2.4], [.14, .172, .127, 2.4]], 20), { c: Yw, gl: .5 }); p.add(box(.09, .08, .03, .01), { c: S2, at: [0, .11, .135] });
  r.joint('hips', null, [0, .95, 0], p);
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'R' : 'L'; p = new Part();
    p.add(loft([[.02, .1, .11], [-.2, .098, .108], [-.42, .07, .075]], 18), { c: S, gl: .2 }); r.joint('leg' + n, 'hips', [s * .095, -.05, 0], p);
    p = new Part(); p.add(loft([[.03, .072, .076], [-.06, .074, .08], [-.1, .078, .084]], 18), { c: S });
    p.add(loft([[-.06, .098, .1], [-.1, .094, .098], [-.22, .082, .092], [-.4, .07, .075]], 18), { c: S2, gl: .4 }); p.add(loft([[-.055, .104, .106], [-.095, .104, .106]], 18), { c: Yw });
    r.joint('knee' + n, 'leg' + n, [0, -.42, 0], p);
    p = new Part(); p.add(loft([[.03, .072, .075], [-.05, .078, .12, 2.6, 0, .04], [-.09, .08, .135, 2.8, 0, .05]], 18), { c: S2, gl: .4 }); p.add(loft([[-.085, .084, .14, 2.8, 0, .05], [-.105, .084, .14, 2.8, 0, .05]], 18), { c: N }); r.joint('foot' + n, 'knee' + n, [0, -.4, 0], p);
  }
  p = new Part();
  p.add(loft([[.0, .15, .115, 2.4], [.2, .2, .135, 2.6], [.36, .225, .135, 2.8], [.45, .16, .1, 2.6], [.49, .075, .075]], 24), { c: S, gl: .25 });
  p.add(plate([[0, -.13], [.19, .05], [.21, .16], [.1, .13], [0, .0]], .05, .012), { c: Yw, gl: .4, at: [0, .24, .125], r: [-4, 0, 0], mx: 1 });
  p.add(loft([[-.03, .2, .15, 3], [.03, .19, .145, 3]], 20), { c: S2, gl: .3, at: [0, .42, 0], s: [1.05, 1, 1.05] });
  p.add(box(.2, .24, .09, .02), { c: N, gl: .3, at: [0, .28, -.15] });
  r.joint('chest', 'hips', [0, .13, 0], p);
  p = new Part();
  p.add(cyl(.05, .05, .08), { c: S2, at: [0, .0, 0] });
  p.add(loft([[.03, .045, .06, 2.4, 0, .03], [.09, .078, .095, 2.4, 0, .015], [.2, .085, .1, 2.4]], 20), { c: skin, id: .31 });
  if (suit) {
  p.add(loft([[.05, .1, .09, 2.4, 0, -.03], [.14, .125, .135, 2.3, 0, -.008], [.24, .118, .135, 2.2, 0, -.005], [.31, .075, .09, 2, 0, -.01], [.325, .02, .03, 2, 0, -.01]], 24), { c: S2, gl: .7 });
  p.add(loft([[.115, .107, .118, 2.4, 0, .025], [.15, .118, .132, 2.4, 0, .025], [.205, .118, .13, 2.4, 0, .02]], 24), { c: 0x2fa0d8, gl: 1 });
  p.add(plate([[0, -.05], [.12, .06], [.14, .17], [.05, .08], [0, .06]], .03, .008), { c: R, gl: .5, at: [0, .235, .135], r: [-22, 0, 0], mx: 1 });
  p.add(plate([[-.05, 0], [.1, .02], [-.12, .16]], .02, .005), { c: R, at: [.125, .15, -.02], r: [0, 90, 0], mx: 1 });
  } else { // wild black hair
    p.add(loft([[.06, .09, .07, 2.4, 0, -.05], [.16, .108, .115, 2.3, 0, -.02], [.25, .11, .125, 2.2, 0, -.01], [.31, .06, .07, 2, 0, -.01]], 20), { c: 0x1d1a2e, gl: .6 });
    for (const [x, y, z, a, b] of [[.05, .27, .09, .05, .02], [-.05, .27, .09, -.07, .03], [0, .3, .04, .0, .1], [.09, .24, 0, .12, .05], [-.09, .24, 0, -.12, .05], [.06, .28, -.08, .06, .03], [-.06, .28, -.08, -.06, .03], [.08, .14, -.1, .06, -.05], [-.08, .14, -.1, -.06, -.05], [0, .16, -.12, 0, -.03]]) p.add(horn([[x * .6, y - .03, z * .6], [x, y, z], [x + a, y + b, z * 1.7]], [.06, .045, .004], 8, 5), { c: 0x1d1a2e, gl: .5 });
  }
  // drawn-on face, sharing the skin's outline id so only the head itself is inked
  const F = { id: .31 };
  p.add(box(.056, .013, .012, .003), { c: 0x1d1a2e, at: [.037, .174, .108], r: [0, 18, 16], mx: 1, ...F });
  p.add(box(.044, .03, .008, .003), { c: 0xffffff, em: .25, at: [.036, .147, .1085], r: [0, 18, 6], mx: 1, ...F }); p.add(box(.018, .03, .008, .003), { c: 0x1c3a8a, at: [.033, .147, .1115], r: [0, 18, 0], mx: 1, ...F });
  p.add(horn([[0, .14, .108], [0, .118, .114], [0, .108, .119]], [.005, .009, .01], 8, 5), { c: skin, ...F });
  p.add(box(.04, .018, .01, .004), { c: 0x7a1822, at: [0, .08, .105], ...F });
  r.joint('head', 'chest', [0, .5, .01], p).scale.setScalar(1.16);
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'R' : 'L'; p = new Part();
    p.add(sph(.085), { c: S2, gl: .4 }); p.add(loft([[0, .06, .065], [-.24, .05, .055]], 16), { c: S, gl: .2 }); r.joint('arm' + n, 'chest', [s * .245, .39, 0], p);
    p = new Part(); p.add(loft([[.02, .05, .054], [-.06, .05, .052]], 16), { c: S }); p.add(loft([[-.04, .066, .068], [-.08, .063, .065], [-.22, .048, .05]], 16), { c: S2, gl: .4 }); p.add(loft([[-.035, .07, .072], [-.06, .07, .072]], 16), { c: Yw });
    p.add(sph(.055, 14, 10), { c: S2, gl: .3, at: [0, -.265, .01], s: [.8, 1.1, 1] }); r.joint('elbow' + n, 'arm' + n, [0, -.25, 0], p);
  }
  r.rest = { pos: [0, 0, 0], rot: [0, 0, 0], armL: [0, 0, 10], armR: [0, 0, -10], legL: [0, 0, 3], legR: [0, 0, -3] }; r.set(r.rest);
  // scarf ribbon, simulated as a trailing strip
  const N2 = 14, sg = new THREE.PlaneGeometry(1, 1, 1, N2 - 1).toNonIndexed(); const cnt = sg.attributes.position.count; const uvs = sg.attributes.uv.array.slice();
  sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cnt * 3).map((_, i) => [1, .78, .1][i % 3]), 3)); const mt = new Float32Array(cnt * 4); for (let i = 0; i < cnt; i++) mt[i * 4] = .77; sg.setAttribute('aMat', new THREE.BufferAttribute(mt, 4));
  const sm = new THREE.Mesh(sg, toon({ double: true })); sm.frustumCulled = false; sm.castShadow = true;
  r.scarf = { mesh: sm, len: 1.0, width: .17, wind: new THREE.Vector3(0, .1, -1),
    update(t) { const a = r.wpos('head', [0, -.0, -.07]); const inv = sm.parent ? sm.parent.matrixWorld.clone().invert() : null; const P = sg.attributes.position; const w = this.wind.clone().normalize(), side = new THREE.Vector3(1, 0, 0).applyQuaternion(r.root.getWorldQuaternion(new THREE.Quaternion())); const up = side.clone().cross(w).normalize();
      for (let i = 0; i < cnt; i++) { const u = uvs[i * 2] - .5, v = 1 - uvs[i * 2 + 1]; const k = v * v * .25 + v * .12; const p = a.clone().addScaledVector(w, v * this.len).addScaledVector(up, Math.sin(v * 7 - t * 13) * k * .8).addScaledVector(side, u * this.width * (1 + v * .6) + Math.sin(v * 5 - t * 9) * k * .4).addScaledVector(up, u * .06 * Math.sin(v * 9 - t * 11)); if (inv) p.applyMatrix4(inv); P.setXYZ(i, p.x, p.y, p.z); } P.needsUpdate = true; sg.computeVertexNormals(); } };
  return r;
}
