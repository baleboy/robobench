// Ren Arashi in 3D, for the chute. Two outfits: street clothes and pilot suit.
import * as THREE from 'three';
import { toon } from '../engine/toon.js';
import { cyl, part, group, loft, ring, box, sphere, ext, tube, tagId, newId } from '../engine/geo.js';
import { canvas, texture } from '../art/paint.js';
import { onUpdate } from '../engine/core.js';
import { Rig } from './rig.js';

function faceTexture() {
  const [c, x] = canvas(256, 256);
  x.lineCap = 'round';
  for (const s of [-1, 1]) {
    const cx = 128 + s * 42;
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx, 130, 22, 20, 0, 0, 7); x.fill();
    x.fillStyle = '#2a1c50'; x.beginPath(); x.ellipse(cx - s * 3, 132, 12, 17, 0, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx - s * 3 - 4, 124, 6, 0, 7); x.fill();
    x.strokeStyle = '#1a0c14'; x.lineWidth = 9; x.beginPath(); x.moveTo(cx - 25, 116 - s * 3); x.quadraticCurveTo(cx, 104, cx + 25, 116 + s * 3); x.stroke();
    x.lineWidth = 13; x.beginPath(); x.moveTo(128 + s * 74, 82); x.lineTo(128 + s * 15, 101); x.stroke();
  }
  x.lineWidth = 6; x.beginPath(); x.moveTo(132, 160); x.lineTo(124, 170); x.stroke();
  x.fillStyle = '#7a1c2c'; x.beginPath(); x.moveTo(102, 188); x.quadraticCurveTo(128, 182, 154, 188); x.quadraticCurveTo(128, 228, 102, 188); x.fill();
  x.strokeStyle = '#1a0c14'; x.lineWidth = 5; x.stroke();
  x.fillStyle = '#fff'; x.fillRect(110, 187, 36, 7);
  return texture(c);
}

export function buildRen() {
  const P = {
    skin: toon('#f4bc8e', { shade: '#b86a68', fog: 0 }), hair: toon('#35243c', { shade: '#180e22', hi: '#8a6ab0', spec: 1, fog: 0 }),
    jacket: toon('#2f6ec8', { shade: '#223a86', fog: 0 }), shirt: toon('#f6c42c', { fog: 0 }), jeans: toon('#4a5a8c', { fog: 0 }), shoe: toon('#7a4030', { fog: 0 }),
    suit: toon('#eef0f8', { shade: '#8e8ec6', spec: 1, fog: 0 }), red: toon('#e2382a', { shade: '#8c1a42', spec: 1, fog: 0 }), gold: toon('#f6c22b', { fog: 0 }),
    black: toon('#26223c', { fog: 0 }), visor: toon('#6ee8f6', { shade: '#2a7aa8', hi: '#ffffff', spec: 1, glow: .15, fog: 0 }),
  };
  const root = new THREE.Group();
  const body = group(root);
  const joints = { body };
  const street = [], suit = [];
  const tag = (list, m) => { list.push(m); return m; };

  const torsoGeo = () => loft([[0, ring.oct(.66, .44)], [.35, ring.oct(.6, .4)], [.85, ring.oct(.98, .54)], [1.1, ring.oct(.9, .46)], [1.2, ring.oct(.4, .3)]]);
  tag(street, part(body, torsoGeo(), P.jacket, [0, 1.75, 0]));
  tag(suit, part(body, torsoGeo(), P.suit, [0, 1.75, 0]));
  tag(street, part(body, ext([[-.18, 0], [.18, 0], [.3, .5], [-.3, .5]], .08), P.shirt, [0, 2.4, .26]));
  tag(suit, part(body, ext([[-.45, .42], [-.28, .42], [0, .14], [.28, .42], [.45, .42], [0, -.08]], .1, .02), P.red, [0, 2.4, .28]));
  tag(suit, part(body, box(.68, .13, .5), P.gold, [0, 1.85, 0]));
  tag(street, part(body, box(.68, .13, .46), P.shoe, [0, 1.82, 0]));

  const head = group(body, [0, 3.0, 0]);
  joints.head = head;
  part(head, loft([[-.02, ring.ell(.34, .34, 10)], [.16, ring.ell(.6, .62, 12)], [.45, ring.ell(.82, .8, 14)], [.75, ring.ell(.8, .8, 14)], [.95, ring.ell(.55, .58, 12)], [1.04, ring.ell(.1, .1, 12)]], { smooth: 60 }), P.skin, [0, .02, 0]);
  const faceGeo = new THREE.SphereGeometry(.425, 20, 16, Math.PI / 2 - .95, 1.9, .82, 1.75).toNonIndexed();
  part(head, faceGeo, toon('#ffffff', { map: faceTexture(), unlit: true, fog: 0, unique: true }), [0, .5, 0], null, [1, 1.12, 1]);
  const hairId = newId();
  const lock = (base, tip, r) => {
    const mid = [(base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2 + .14, (base[2] + tip[2]) / 2];
    return part(head, tube([base, mid, tip], k => r * (1 - k * .97), 7, 7), P.hair, null, null, null, hairId);
  };
  const hair = [
    part(head, sphere(.46, 14, 10, 0, Math.PI * 2, 0, 1.25), P.hair, [0, .57, -.04], [-.45, 0, 0], null, hairId),
    lock([-.1, .95, .25], [-.45, .62, .58], .2), lock([.05, .98, .25], [.02, .68, .62], .17), lock([.12, .96, .25], [.5, .72, .52], .19),
    lock([-.3, .8, 0], [-.7, .42, -.05], .22), lock([.3, .8, 0], [.7, .42, -.05], .22),
    lock([-.15, .8, -.3], [-.45, .35, -.75], .25), lock([.15, .8, -.3], [.45, .35, -.75], .25), lock([0, .85, -.3], [0, .2, -.82], .27),
    lock([0, 1.0, -.05], [.1, 1.3, -.55], .2),
  ];
  const helmet = group(head);
  part(helmet, sphere(.56, 20, 12, 0, Math.PI * 2, 0, 1.5), P.suit, [0, .56, -.04], [-.3, 0, 0]);
  part(helmet, box(.16, .12, .95, .3), P.red, [0, 1.1, -.06]);
  for (const s of [-1, 1]) {
    part(helmet, cyl(.24, .24, .16, 14), P.red, [s * .49, .48, -.04], [0, 0, Math.PI / 2]);
    part(helmet, cyl(.11, .11, .08, 10), P.gold, [s * .59, .48, -.04], [0, 0, Math.PI / 2]);
    part(helmet, ext([[0, 0], [s * .55, .48], [s * .18, .04]], .07, .01), P.gold, [s * .48, .7, -.02]);
  }
  part(helmet, ext([[-.4, 0], [.4, 0], [.3, .14], [-.3, .14]], .1, .02), P.visor, [0, .92, .42], [-.4, 0, 0]);

  // limbs
  const limb = (parent, pos, len, w0, w1, mats) => {
    const g = group(parent, pos);
    const mk = () => loft([[-len, ring.oct(w1, w1)], [0, ring.oct(w0, w0)]]);
    tag(street, part(g, mk(), mats[0]));
    tag(suit, part(g, mk(), mats[1]));
    return g;
  };
  for (const [s, S] of [[-1, 'R'], [1, 'L']]) {
    const arm = limb(body, [s * .56, 2.77, 0], .72, .26, .2, [P.jacket, P.suit]);
    const fore = limb(arm, [0, -.72, 0], .66, .22, .18, [P.jacket, P.suit]);
    tag(suit, part(fore, box(.27, .3, .27, .3), P.red, [0, -.55, 0]));
    tag(street, part(fore, box(.16, .2, .18, .4), P.skin, [0, -.76, 0]));
    tag(suit, part(fore, box(.2, .24, .22, .4), P.red, [0, -.78, 0]));
    const leg = limb(body, [s * .22, 1.76, 0], .84, .34, .25, [P.jeans, P.suit]);
    const shin = limb(leg, [0, -.84, 0], .8, .26, .2, [P.jeans, P.suit]);
    tag(street, part(shin, box(.28, .22, .46, .3), P.shoe, [0, -.86, .08]));
    tag(suit, part(shin, loft([[-.98, ring.oct(.34, .5, .3, 0, .07)], [-.45, ring.oct(.32, .32)]]), P.red));
    joints['arm' + S] = arm; joints['fore' + S] = fore; joints['leg' + S] = leg; joints['shin' + S] = shin;
  }

  // the red scarf, flying
  const SN = 12;
  const scarfGeo = new THREE.BufferGeometry();
  const sv = new Float32Array(SN * 18), sn = new Float32Array(SN * 18);
  scarfGeo.setAttribute('position', new THREE.BufferAttribute(sv, 3));
  scarfGeo.setAttribute('normal', new THREE.BufferAttribute(sn, 3));
  tagId(scarfGeo);
  const scarf = new THREE.Mesh(scarfGeo, toon('#ee3226', { shade: '#981638', side: THREE.DoubleSide, fog: 0 }));
  scarf.frustumCulled = false;
  body.add(scarf);
  part(body, loft([[0, ring.ell(.52, .46, 10)], [.2, ring.ell(.46, .42, 10)]]), 'ee3226' && toon('#ee3226', { fog: 0 }), [0, 2.86, 0]);
  const scarfState = { wind: 1, up: .2 };
  onUpdate((dt, time) => {
    const t = Math.floor(time * 12) / 12;
    const pt = i => {
      const k = i / SN;
      return [Math.sin(t * 9 - k * 5) * .26 * k * scarfState.wind, 2.96 + k * scarfState.up * 1.6 + Math.sin(t * 13 - k * 7) * .2 * k * scarfState.wind, -.24 - k * 2.0 * Math.max(.35, scarfState.wind)];
    };
    let o = 0;
    for (let i = 0; i < SN; i++) {
      const a = pt(i), b = pt(i + 1), wa = .17 * (1 + i / SN), wb = .17 * (1 + (i + 1) / SN);
      const q = [[a[0] - wa, a[1], a[2]], [a[0] + wa, a[1], a[2]], [b[0] + wb, b[1], b[2]], [a[0] - wa, a[1], a[2]], [b[0] + wb, b[1], b[2]], [b[0] - wb, b[1], b[2]]];
      for (const v of q) { sv[o] = v[0]; sv[o + 1] = v[1]; sv[o + 2] = v[2]; sn[o] = 0; sn[o + 1] = 1; sn[o + 2] = 0; o += 3; }
    }
    scarfGeo.attributes.position.needsUpdate = true;
    scarfGeo.attributes.normal.needsUpdate = true;
  });

  const rig = new Rig(joints);
  const setSuit = on => {
    street.forEach(m => m.visible = !on);
    suit.forEach(m => m.visible = on);
    helmet.visible = on;
    hair.forEach((h, i) => h.visible = !on || (i >= 1 && i <= 3));
  };
  setSuit(false);
  return { root, body, rig, setSuit, scarfState, head };
}

const D = Math.PI / 180;
const r = (x = 0, y = 0, z = 0) => [x * D, y * D, z * D, 0, 0, 0];
export const RP = {
  slide: { body: r(-24), head: r(14), armR: r(34, 0, 58), foreR: r(-30), armL: r(34, 0, 58), foreL: r(-30), legR: r(-72, 0, 12), shinR: r(6), legL: r(-92, 0, 10), shinL: r(58) },
  fly: { body: r(62), head: r(-52), armR: r(-166, 0, 12), foreR: r(0), armL: r(30, 0, 22), foreL: r(-10), legR: r(8, 0, 6), shinR: r(14), legL: r(-6, 0, 6), shinL: r(38) },
  change: { body: r(0), head: r(-6), armR: r(-8, 0, 134), foreR: r(0, 0, 12), armL: r(-8, 0, 134), foreL: r(0, 0, 12), legR: r(0, 0, 18), legL: r(0, 0, 18) },
  dive: { body: r(20), head: r(-14), armR: r(-150, 0, 24), foreR: r(-10), armL: r(-150, 0, 24), foreL: r(-10), legR: r(-60, 0, 8), shinR: r(88), legL: r(-20, 0, 8), shinL: r(70) },
  run: { body: r(14), head: r(-6), armR: r(-64, 0, 8), foreR: r(-84), armL: r(52, 0, 8), foreL: r(-84), legR: r(34), shinR: r(52), legL: r(-48), shinL: r(36) },
  stand: {},
};
