// Procedurally painted background plates, texture tiles and cel effect sprites.
import * as THREE from 'three';
import { rnd, srand, TAU } from '../engine/core.js';

export function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
export function texture(c, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- skies
const SKIES = {
  day: {
    stops: [[0, '#1d3f9e'], [.35, '#2f6fd0'], [.55, '#63a8ec'], [.68, '#b8dcf2'], [.70, '#f3ead2']],
    cloud: ['#8ea6d8', '#c9d6f0', '#ffffff'], far: '#7d98c9', near: '#4d6a9a', city: '#5a6c9c', ground: ['#8a9a86', '#4c5a50'],
    sun: null, streak: '#dff0ff', fuji: '#5f7fc0', snow: '#f7f8ff',
  },
  dusk: {
    stops: [[0, '#1c1148'], [.28, '#4a1e66'], [.45, '#9c2f63'], [.56, '#e0503f'], [.64, '#f7903a'], [.70, '#ffd36b']],
    cloud: ['#5c2464', '#b8405a', '#ffb060'], far: '#6c2f62', near: '#351a45', city: '#2c1638', ground: ['#6a3a48', '#241428'],
    sun: '#fff0b0', streak: '#ff9a5a', fuji: '#512458', snow: '#ffc7a0',
  },
  storm: {
    stops: [[0, '#0d0a22'], [.3, '#23154a'], [.5, '#4d1f55'], [.62, '#8a2a46'], [.70, '#d9603a']],
    cloud: ['#140d2c', '#2c1a48', '#6e3258'], far: '#2e1a40', near: '#18102a', city: '#140d22', ground: ['#2c1c30', '#120c1a'],
    sun: null, streak: '#7a3a6a', fuji: '#221438', snow: '#8a5a80',
  },
};

function cumulus(x, W, H, cx, cy, s, cols) {
  const blobs = [];
  const n = 16 + (rnd(10) | 0);
  for (let i = 0; i < n; i++) {
    const u = rnd(-1, 1);
    const r = s * (.18 + .3 * (1 - Math.abs(u)) + rnd(.1));
    blobs.push([cx + u * s * 1.25, cy - r * .55 - rnd(s * .25) * (1 - Math.abs(u)), r]);
  }
  const layer = (col, dx, dy, k) => {
    x.fillStyle = col;
    x.beginPath();
    for (const [bx, by, r] of blobs) {
      const px = bx + dx * r, py = by + dy * r;
      x.moveTo(px + r * k, py);
      x.arc(px, py, r * k, 0, TAU);
    }
    x.fill();
  };
  x.save();
  x.beginPath(); x.rect(cx - s * 3, cy - s * 3, s * 6, s * 3 + s * .06); x.clip();
  layer(cols[0], 0, 0, 1);
  // lit layers clipped inside the silhouette
  x.beginPath();
  for (const [bx, by, r] of blobs) { x.moveTo(bx + r, by); x.arc(bx, by, r, 0, TAU); }
  x.clip();
  layer(cols[1], -.12, -.2, .9);
  layer(cols[2], -.24, -.42, .66);
  x.restore();
}

export function paintSky(kind = 'day') {
  const S = SKIES[kind];
  srand(kind === 'day' ? 77 : kind === 'dusk' ? 913 : 4411);
  const W = 4096, H = 1280;
  const [c, x] = canvas(W, H);
  const hz = H * .70;
  const g = x.createLinearGradient(0, 0, 0, hz);
  for (const [o, col] of S.stops) g.addColorStop(o / .70, col);
  x.fillStyle = g; x.fillRect(0, 0, W, hz);

  // long horizontal brush streaks
  for (let i = 0; i < 260; i++) {
    const y = rnd(hz * .15, hz - 8), w = rnd(80, 520), h = rnd(2, 9) * (y / hz);
    x.globalAlpha = rnd(.08, .3);
    x.fillStyle = S.streak;
    const px = rnd(W);
    for (const o of [-W, 0, W]) { x.beginPath(); x.ellipse(px + o, y, w / 2, h, 0, 0, TAU); x.fill(); }
  }
  x.globalAlpha = 1;
  if (S.sun) {
    const sx = W * .5 - 150, sy = hz - 92;
    const rg = x.createRadialGradient(sx, sy, 20, sx, sy, 520);
    rg.addColorStop(0, 'rgba(255,244,190,.95)'); rg.addColorStop(.18, 'rgba(255,190,90,.6)'); rg.addColorStop(1, 'rgba(255,120,60,0)');
    x.fillStyle = rg; x.fillRect(0, 0, W, hz);
    x.fillStyle = S.sun; x.beginPath(); x.arc(sx, sy, 62, 0, TAU); x.fill();
    x.fillStyle = S.stops[S.stops.length - 2][1];
    for (let i = 0; i < 4; i++) x.fillRect(sx - 90, sy + 14 + i * 14, 180, 2 + i * 1.6);
  }
  // cumulus banks
  for (let i = 0; i < 24; i++) {
    const cx = (i / 24) * W + rnd(-70, 70), s = rnd(55, 150), cy = hz - rnd(70, 190);
    if (kind !== 'storm') cumulus(x, W, H, cx, cy, s, S.cloud);
  }
  for (let i = 0; i < (kind === 'storm' ? 70 : 18); i++) {
    const cx = rnd(W), s = rnd(40, 110) * (kind === 'storm' ? 1.5 : .7), cy = rnd(hz * .22, hz * .55);
    cumulus(x, W, H, cx, cy, s, S.cloud);
  }
  // mountain ranges
  const range = (base, amp, col, step, sharp) => {
    x.fillStyle = col; x.beginPath(); x.moveTo(0, hz + 4);
    let y = base;
    const first = base - rnd(amp);
    x.lineTo(0, first);
    for (let px = step; px < W; px += step * rnd(.6, 1.4)) {
      y = base - rnd(amp) * (rnd() < sharp ? 1.5 : .7);
      x.lineTo(px, y);
    }
    x.lineTo(W, first); x.lineTo(W, hz + 4); x.fill();
  };
  range(hz - 28, 72, S.far, 90, .3);
  // the sacred mountain
  const fx = W * .5 + 330, fw = 620, fh = 280;
  x.fillStyle = S.fuji;
  x.beginPath();
  x.moveTo(fx - fw, hz); x.quadraticCurveTo(fx - fw * .38, hz - fh * .32, fx - 72, hz - fh);
  x.lineTo(fx - 30, hz - fh + 12); x.lineTo(fx + 8, hz - fh - 6); x.lineTo(fx + 74, hz - fh + 4);
  x.quadraticCurveTo(fx + fw * .38, hz - fh * .32, fx + fw, hz); x.fill();
  x.fillStyle = S.snow;
  x.beginPath();
  x.moveTo(fx - 72, hz - fh); x.lineTo(fx - 30, hz - fh + 12); x.lineTo(fx + 8, hz - fh - 6); x.lineTo(fx + 74, hz - fh + 4);
  x.lineTo(fx + 150, hz - fh + 86); x.lineTo(fx + 106, hz - fh + 66); x.lineTo(fx + 80, hz - fh + 112); x.lineTo(fx + 36, hz - fh + 62);
  x.lineTo(fx - 6, hz - fh + 104); x.lineTo(fx - 48, hz - fh + 60); x.lineTo(fx - 88, hz - fh + 94); x.lineTo(fx - 142, hz - fh + 80);
  x.closePath(); x.fill();
  range(hz - 6, 40, S.near, 70, .2);
  // city silhouette
  x.fillStyle = S.city;
  for (let px = 0; px < W; px += rnd(9, 24)) {
    const w = rnd(10, 30), h = rnd(8, 44) * (rnd() < .08 ? 2.2 : 1);
    x.fillStyle = S.city; x.fillRect(px, hz - h, w, h + 4);
    if (kind !== 'day') {
      x.fillStyle = '#ffd86a';
      for (let k = 0; k < 4; k++) if (rnd() < .4) x.fillRect(px + rnd(w - 3), hz - rnd(h), 2.5, 2.5);
    }
  }
  const gg = x.createLinearGradient(0, hz, 0, H);
  gg.addColorStop(0, S.ground[0]); gg.addColorStop(1, S.ground[1]);
  x.fillStyle = gg; x.fillRect(0, hz, W, H - hz);
  for (let i = 0; i < 900; i++) {
    const y = rnd(hz + 2, H), k = (y - hz) / (H - hz);
    x.globalAlpha = .18; x.fillStyle = rnd() < .5 ? S.city : S.streak;
    x.fillRect(rnd(W), y, rnd(20, 90) * (.3 + k), 2 + k * 6);
  }
  x.globalAlpha = 1;
  grain(x, W, H, 14000, .09);
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return t;
}

function grain(x, W, H, n, a) {
  for (let i = 0; i < n; i++) {
    x.globalAlpha = rnd(a);
    x.fillStyle = rnd() < .5 ? '#000' : '#fff';
    x.fillRect(rnd(W), rnd(H), rnd(1, 6), rnd(1, 3));
  }
  x.globalAlpha = 1;
}

// ---------------------------------------------------------------- tiles
export function windowTile(lit = false) {
  srand(lit ? 19 : 5);
  const [c, x] = canvas(128, 128);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const on = lit && rnd() < .3;
    x.fillStyle = on ? '#fff2a8' : '#6872a4';
    x.fillRect(i * 32 + 6, j * 32 + 8, 20, 17);
    if (!on) { x.fillStyle = '#9cacd8'; x.fillRect(i * 32 + 6, j * 32 + 8, 8, 17); }
  }
  x.fillStyle = '#c9c9d8';
  for (let j = 0; j < 4; j++) x.fillRect(0, j * 32 + 28, 128, 3);
  const t = texture(c, true);
  return t;
}
export function streetTile() {
  srand(31);
  const [c, x] = canvas(512, 512);
  x.fillStyle = '#8f8a86'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) {
    x.fillStyle = ['#a49a8c', '#7c8a6e', '#94807c', '#b0a594', '#758468'][rnd(5) | 0];
    x.fillRect(64 + ((rnd(5) | 0) * 80), 64 + ((rnd(5) | 0) * 80), rnd(40, 84), rnd(30, 70));
  }
  x.fillStyle = '#4e4a60'; x.fillRect(0, 0, 512, 58); x.fillRect(0, 0, 58, 512); x.fillRect(0, 250, 512, 34); x.fillRect(268, 0, 34, 512);
  x.fillStyle = '#e8e0c0';
  for (let p = 70; p < 512; p += 34) { x.fillRect(p, 27, 18, 3); x.fillRect(27, p, 3, 18); x.fillRect(p, 266, 14, 2); x.fillRect(284, p, 2, 14); }
  grain(x, 512, 512, 2600, .22);
  return texture(c, true);
}
export function waterTile() {
  srand(8);
  const [c, x] = canvas(512, 512);
  x.fillStyle = '#2f70b8'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    const px = rnd(512), py = rnd(512), w = rnd(14, 70);
    x.fillStyle = rnd() < .65 ? '#6fb4e0' : (rnd() < .5 ? '#d8f4ff' : '#1f559a');
    for (const [ox, oy] of [[0, 0], [-512, 0], [512, 0]]) { x.beginPath(); x.ellipse(px + ox, py + oy, w / 2, rnd(1.5, 3.5), 0, 0, TAU); x.fill(); }
  }
  return texture(c, true);
}
export function metalTile(base = '#7a86a8', stripe = true) {
  srand(64);
  const [c, x] = canvas(512, 512);
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    x.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '20,10,50'},${rnd(.05, .2)})`;
    x.fillRect(i * 128 + 4, j * 128 + 4, 120, 120);
    x.strokeStyle = '#211a38'; x.lineWidth = 5; x.strokeRect(i * 128 + 2, j * 128 + 2, 124, 124);
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(i * 128 + 7, j * 128 + 121); x.lineTo(i * 128 + 7, j * 128 + 7); x.lineTo(i * 128 + 121, j * 128 + 7); x.stroke();
    x.fillStyle = '#211a38';
    for (const [a, b] of [[14, 14], [114, 14], [14, 114], [114, 114]]) { x.beginPath(); x.arc(i * 128 + a, j * 128 + b, 4, 0, TAU); x.fill(); }
  }
  if (stripe) {
    x.save(); x.beginPath(); x.rect(0, 232, 512, 48); x.clip();
    x.fillStyle = '#f5c32c'; x.fillRect(0, 232, 512, 48);
    x.fillStyle = '#1b1430';
    for (let p = -64; p < 576; p += 64) { x.beginPath(); x.moveTo(p, 280); x.lineTo(p + 32, 280); x.lineTo(p + 80, 232); x.lineTo(p + 48, 232); x.fill(); }
    x.restore();
    x.strokeStyle = '#1b1430'; x.lineWidth = 6; x.strokeRect(-4, 232, 520, 48);
  }
  return texture(c, true);
}

// ---------------------------------------------------------------- cel effect sprites
// Each sheet is a row of hand-drawn-looking frames.
function puffPath(x, cx, cy, blobs) {
  x.beginPath();
  for (const [bx, by, r] of blobs) { x.moveTo(cx + bx + r, cy + by); x.arc(cx + bx, cy + by, r, 0, TAU); }
}
function inked(x, cx, cy, blobs, fill, line = 7) {
  x.strokeStyle = '#1a0d22'; x.lineWidth = line * 2;
  puffPath(x, cx, cy, blobs); x.stroke();
  x.fillStyle = fill; puffPath(x, cx, cy, blobs); x.fill();
}
function shaded(x, cx, cy, blobs, fills) {
  inked(x, cx, cy, blobs, fills[0]);
  x.save(); puffPath(x, cx, cy, blobs); x.clip();
  for (let i = 1; i < fills.length; i++) {
    x.fillStyle = fills[i];
    puffPath(x, cx, cy, blobs.map(([bx, by, r]) => [bx - r * .16 * i, by - r * .24 * i, r * (1 - .17 * i)])); x.fill();
  }
  x.restore();
}
function blobRing(n, R, r0, r1) {
  const out = [[0, 0, R * .75]];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + rnd(.5);
    out.push([Math.cos(a) * R * rnd(.55, .85), Math.sin(a) * R * rnd(.55, .85), R * rnd(r0, r1)]);
  }
  return out;
}

export function smokeSheet(cols = ['#6b5a7c', '#9c8aa6', '#c9b8c4']) {
  srand(5150);
  const F = 8, S = 256;
  const [c, x] = canvas(S * F, S);
  for (let f = 0; f < F; f++) {
    const k = f / (F - 1);
    const R = 62 + k * 38;
    const blobs = blobRing(9, R, .28, .46);
    shaded(x, f * S + S / 2, S / 2, blobs, cols);
    if (f > 3) {
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < (f - 3) * 5; i++) {
        x.beginPath(); x.arc(f * S + S / 2 + rnd(-90, 90), S / 2 + rnd(-90, 90), rnd(8, 14 + (f - 3) * 7), 0, TAU); x.fill();
      }
      x.globalCompositeOperation = 'source-over';
    }
  }
  return { tex: texture(c), frames: F };
}
export function blastSheet() {
  srand(777);
  const F = 10, S = 256;
  const [c, x] = canvas(S * F, S);
  for (let f = 0; f < F; f++) {
    const cx = f * S + S / 2, cy = S / 2;
    x.save(); x.beginPath(); x.rect(f * S, 0, S, S); x.clip();
    if (f === 0) {
      x.fillStyle = '#fff'; x.beginPath();
      for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, r = i % 2 ? 30 : 118; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      x.fill();
    } else if (f < 3) {
      const R = 46 + f * 20;
      const b = blobRing(11, R, .3, .48);
      inked(x, cx, cy, b, '#ff5a1e');
      inked(x, cx, cy, b.map(([p, q, r]) => [p * .72, q * .72, r * .72]), '#ffc92e', 0);
      inked(x, cx, cy, b.map(([p, q, r]) => [p * .42, q * .42, r * .5]), '#fffbe0', 0);
    } else if (f < 6) {
      const R = 80 + (f - 3) * 9;
      const b = blobRing(12, R, .28, .44);
      inked(x, cx, cy, b, '#7a2238');
      inked(x, cx, cy, b.map(([p, q, r]) => [p * .8, q * .8, r * .76]), '#e8481c', 0);
      inked(x, cx, cy, b.map(([p, q, r]) => [p * .55 - 8, q * .55 - 8, r * (.66 - (f - 3) * .14)]), '#ffb52a', 0);
    } else {
      const R = 100 + (f - 6) * 5;
      shaded(x, cx, cy, blobRing(12, R * .92, .26, .42), ['#3c2440', '#6a3c52', '#a8605a']);
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < (f - 5) * 9; i++) {
        x.beginPath(); x.arc(cx + rnd(-100, 100), cy + rnd(-100, 100), rnd(9, 16 + (f - 6) * 6), 0, TAU); x.fill();
      }
      x.globalCompositeOperation = 'source-over';
    }
    x.restore();
  }
  return { tex: texture(c), frames: F };
}
export function glowSprite(inner = '#ffffff', mid = '#ffe27a', outer = 'rgba(255,120,20,0)') {
  const [c, x] = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 63);
  g.addColorStop(0, inner); g.addColorStop(.25, mid); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return { tex: texture(c), frames: 1 };
}
export function starSprite() {
  const [c, x] = canvas(128, 128);
  x.translate(64, 64);
  const star = (r0, r1, col) => {
    x.fillStyle = col; x.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? r0 : r1; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.fill();
  };
  star(9, 62, '#ffd84a'); star(7, 44, '#fff6c0'); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 9, 0, TAU); x.fill();
  return { tex: texture(c), frames: 1 };
}
