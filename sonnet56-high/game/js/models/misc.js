// Galdrel saucers, the planet Earth and the launch-bay doors.
import * as THREE from 'three';
import { toon, glowMat } from '../engine/toon.js';
import { part, group, lathe, sphere, box, tagId, newId } from '../engine/geo.js';
import { canvas, texture, metalTile } from '../art/paint.js';
import { rnd, srand, TAU } from '../engine/core.js';

export function buildSaucer() {
  const g = new THREE.Group();
  const spin = group(g);
  part(spin, lathe([[.3, -.7], [1.5, -.45], [2.8, 0], [1.6, .35], [1.0, .5]], 18, 30), toon('#6d4a96', { spec: 1, fog: .7 }));
  part(spin, lathe([[2.9, -.1], [3.05, 0], [2.9, .1]], 18, 30), toon('#77883a', { fog: .7 }));
  part(spin, sphere(1.05, 14, 8, 0, TAU, 0, Math.PI / 2), toon('#ff6a3a', { glow: .35, spec: 1, fog: .7 }), [0, .45, 0]);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU;
    part(spin, sphere(.24, 6, 5), glowMat('#ffe25a', .8), [Math.cos(a) * 2.35, -.15, Math.sin(a) * 2.35]);
  }
  g.userData.spin = spin;
  return g;
}

export function buildEarth(R = 30) {
  srand(9);
  const [c, x] = canvas(2048, 1024);
  x.fillStyle = '#2457b8'; x.fillRect(0, 0, 2048, 1024);
  const blob = (cx, cy, r, col) => {
    x.fillStyle = col; x.beginPath();
    for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, k = r * rnd(.55, 1.25); x.lineTo(cx + Math.cos(a) * k * 1.3, cy + Math.sin(a) * k); }
    x.fill();
  };
  for (let i = 0; i < 26; i++) {
    const cx = rnd(2048), cy = rnd(180, 840), r = rnd(50, 160);
    for (const o of [-2048, 0, 2048]) {
      const s = i * 977 + 13;
      srand(s); blob(cx + o, cy, r, '#4f9a4a');
      srand(s); blob(cx + o - 8, cy - 8, r * .66, '#8db552');
      srand(s + 1); blob(cx + o, cy, r * .28, '#c9a460');
    }
  }
  x.fillStyle = '#eef6ff'; x.fillRect(0, 0, 2048, 60); x.fillRect(0, 964, 2048, 60);
  for (let i = 0; i < 300; i++) {
    x.fillStyle = `rgba(255,255,255,${rnd(.25, .8)})`;
    x.beginPath(); x.ellipse(rnd(2048), rnd(1024), rnd(20, 120), rnd(4, 16), rnd(-.2, .2), 0, TAU); x.fill();
  }
  const g = new THREE.Group();
  part(g, tagId(new THREE.SphereGeometry(R, 64, 40).toNonIndexed(), newId()), toon('#ffffff', { map: texture(c), shade: '#3a2a78', fog: 0, thresh: -.02 }));
  return g;
}

export function buildDoors() {
  const root = new THREE.Group();
  const tex = metalTile('#9a5268', true);
  const mat = toon('#ffffff', { map: tex, uvScale: [1, 2], shade: '#8a70a8' });
  const halves = [-1, 1].map(s => {
    const h = group(root);
    part(h, box(9, 18.4, 1, .04), mat, [s * 4.5, 0, 0]);
    part(h, box(.6, 18.4, 1.3), toon('#f5c32c'), [s * .3, 0, 0]);
    return h;
  });
  root.userData.open = k => { halves[0].position.x = -k * 8.6; halves[1].position.x = k * 8.6; };
  return root;
}
