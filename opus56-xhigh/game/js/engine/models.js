import * as THREE from 'three';
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { cel, newId, G } from './materials.js';

const loader = new GLTFLoader();
const cache = new Map();

// paint pots: [lit, shadow, highlight, highlight amount]
export const PAINT = {
  navy: [0x2c4590, 0x141d4d, 0x8fb4f2, 1], white: [0xf6efdc, 0xa49fc0, 0xffffff, .6], crimson: [0xdf2b2a, 0x860f2c, 0xffa48c, 1],
  heat: [0xdf2b2a, 0x860f2c, 0xffa48c, .9], gold: [0xfbc92c, 0xbf7414, 0xfff7c4, 1], steel: [0xd6dce6, 0x848aa8, 0xffffff, .8],
  black: [0x34344a, 0x16141f, 0x7f90c4, .9], glass: [0xffb52e, 0xd9601a, 0xfff6c0, 1], eye: [0xffe84a, 0xe8a51e, 0xffffff, 0], blade: [0xe9f1fb, 0x92a6c8, 0xffffff, 1],
};

export const ZPAINT = {
  shell: [0x6f3a9e, 0x331556, 0xd3a2f2, 1], flesh: [0x9dae3a, 0x53602a, 0xeaf0a0, .8], bone: [0xf0dfa8, 0xa48460, 0xffffff, .6], black: [0x2e2438, 0x130d1c, 0x7c62a0, .8],
  evil: [0xff3d8f, 0xc3125e, 0xffd0e6, 0], steel: [0xb9c2d2, 0x646c8c, 0xffffff, 1], blade: [0xdfe8f4, 0x7f8db4, 0xffffff, 1],
};
export const PPAINT = {
  suit: [0xe8332c, 0x961532, 0xff9d86, .5], white: [0xfaf4e4, 0xaca6c6, 0xffffff, .3], gold: PAINT.gold, crimson: [0xe8332c, 0x961532, 0xffb09a, 1], scarf: [0xffd02e, 0xd88418, 0xffffff, 0],
  black: PAINT.black, skin: [0xffd3a6, 0xd98f6c, 0xffffff, 0], hair: [0x3b2a2c, 0x1a1018, 0x8f6a66, .9],
};
export function paintMat(p, o = {}) { const [c, s, h, a] = p; return cel({ color: c, shade: s, hi: h, hiAmt: a, ...o }); }

export async function loadGLB(url) {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url));
  return cache.get(url);
}

/** Merge a pivot's meshes by paint so a robot is ~60 draws, keeping one ink id per part. */
function mergeInto(pivot, meshes, mats, noShadow) {
  const by = new Map();
  for (const m of meshes) { const k = m.material.name; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
  for (const [k, list] of by) {
    let nv = 0, ni = 0; for (const m of list) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = new Float32Array(nv), X = new Uint32Array(ni); let v = 0, i = 0;
    for (const m of list) {
      const g = m.geometry, id = newId(); m.updateMatrix(); const gp = g.attributes.position.clone(), gn = g.attributes.normal.clone(); gp.applyMatrix4(m.matrix);
      P.set(gp.array, v * 3); N.set(gn.array, v * 3); I.fill(id, v, v + gp.count); const ix = g.index.array; for (let q = 0; q < ix.length; q++) X[i + q] = ix[q] + v; v += gp.count; i += ix.length;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aId', new THREE.BufferAttribute(I, 1)); g.setIndex(new THREE.BufferAttribute(X, 1));
    const mesh = new THREE.Mesh(g, mats[k] || mats._); if (!mats[k]) console.warn('no paint', k); mesh.name = pivot.name + ':' + k; mesh.frustumCulled = false; if (!noShadow) mesh.layers.enable(1); pivot.add(mesh);
  }
}

export async function buildModel(url, palette, o = {}) {
  const gltf = await loadGLB(url);
  const mats = {}; const defs = { HAS_AID: 1 };
  for (const k in palette) mats[k] = palette[k].isMaterial ? palette[k] : paintMat(palette[k], { defines: defs, line: 1, ...(o.mat?.[k] || {}) });
  mats._ = paintMat([0xff00ff, 0x880088, 0xffffff, 0], { defines: defs });
  const nodes = {};
  const conv = (src) => {
    const p = new THREE.Object3D(); p.name = src.name; p.position.copy(src.position); p.quaternion.copy(src.quaternion); p.scale.copy(src.scale); nodes[src.name] = p; p.userData.rest = src.position.clone();
    const ms = []; for (const c of src.children) { if (c.isMesh) ms.push(c); else p.add(conv(c)); }
    mergeInto(p, ms, mats, o.noShadow); return p;
  };
  const root = new THREE.Group(); for (const c of gltf.scene.children) root.add(conv(c));
  return { root, nodes, mats };
}
