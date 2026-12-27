// Hand-drawn close-ups. Everything is inked with tapered strokes and painted in flat two-tone cel colour.
const TAU = Math.PI * 2;
/** Smooth curve through points; a truthy 3rd value makes a hard corner. */
export function curve(pts, closed = false, step = 10) {
  const n = pts.length, out = []; const P = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    let p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2); if (p1[2]) p0 = p1; if (p2[2]) p3 = p2;
    for (let k = 0; k < step; k++) { const t = k / step, t2 = t * t, t3 = t2 * t; const f = a => .5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3); out.push([f(0), f(1)]); }
  }
  if (!closed) out.push([pts[n - 1][0], pts[n - 1][1]]); return out;
}
export const INK = '#17101c';
export function trace(c, poly, close = true) { c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (close) c.closePath(); }
export function ink(c, pts, w = 6, { col = INK, a = .25, b = .15, raw = false, closed = false } = {}) {
  const q = raw ? pts : curve(pts, closed); const L = [], R = []; const n = q.length;
  for (let i = 0; i < n; i++) { const p = q[Math.max(0, i - 1)], r = q[Math.min(n - 1, i + 1)]; let dx = r[0] - p[0], dy = r[1] - p[1]; const l = Math.hypot(dx, dy) || 1; const t = i / (n - 1); const k = closed ? 1 : (t < .5 ? a + (1 - a) * Math.sin(t * Math.PI) : b + (1 - b) * Math.sin(t * Math.PI)); const h = w * .5 * k; L.push([q[i][0] - dy / l * h, q[i][1] + dx / l * h]); R.push([q[i][0] + dy / l * h, q[i][1] - dx / l * h]); }
  c.fillStyle = col; trace(c, L.concat(R.reverse())); c.fill();
}
export function shape(c, pts, fill, w = 6, o = {}) { const q = curve(pts, true); if (fill) { c.fillStyle = fill; trace(c, q); c.fill(); } if (w) { c.lineJoin = 'round'; c.lineWidth = w; c.strokeStyle = o.col || INK; trace(c, q); c.stroke(); } return q; }
export function clip(c, poly, fn) { c.save(); trace(c, poly); c.clip(); fn(); c.restore(); }
const mix = (a, b, t) => a + (b - a) * t;

const LOOK = {
  dan: { skin: '#f6c39a', sh: '#cf8661', iris: '#3a6bc9', iris2: '#152a5e', brow: 20, lash: 0 },
  mika: { skin: '#fbd3b4', sh: '#dd9a7c', iris: '#8a5a2b', iris2: '#3c200e', brow: 5, lash: 1, soft: 1 },
  prof: { skin: '#e9b88f', sh: '#bd7c58', iris: '#54483c', iris2: '#1c1613', brow: 15, old: 1 },
};

/** Three-quarter face looking to screen-left. e: {mouth 0..1, shout, anger 0..1, wide, blink, sad, smile} */
function features(c, L, e, light) {
  const j = e.mouth * (L.soft ? 26 : 70), skin = L.skin, sh = L.sh;
  const W = L.soft ? .9 : 1; const jy = L.soft ? -34 : -8;
  const face = [[-168, -210], [-196, -110], [-203, -40], [-188, 26], [-190, 70], [-172 * W, 140 + j * .3], [-140 * W, 212 + j * .7 + jy], [-96, 268 + j + jy], [-52, 281 + j + jy], [-8, 270 + j + jy], [84 * W, 216 + j * .7 + jy], [160 * W, 128 + j * .3], [196, 40], [214, -80], [200, -220]];
  // neck
  shape(c, [[0, 180, 1], [-14, 420, 1], [222, 440, 1], [186, 60, 1]], sh, 6);
  shape(c, [[128, 230, 1], [120, 430, 1], [218, 440, 1], [183, 90, 1]], skin, 0);
  ink(c, [[60, 300], [30, 360], [6, 430]], 5);
  const poly = shape(c, face, skin, 0);
  clip(c, poly, () => { // cel shadow
    c.fillStyle = sh;
    trace(c, curve([[230, -240, 1], [120, -230], [150, -90], [168, 10], [120, 100], [96, 190], [20, 250 + j], [-60, 300 + j], [60, 340 + j, 1], [260, 240, 1]], true)); c.fill();
    trace(c, curve([[-230, -260, 1], [220, -260, 1], [214, -150], [120, -128], [30, -140], [-60, -112], [-130, -138], [-230, -128]], true)); c.fill(); // brim shadow
    if (light) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = light; trace(c, curve([[-230, -200, 1], [-178, -130], [-184, -40], [-168, 20], [-172, 74], [-150, 140], [-118, 214 + j * .7], [-80, 264 + j], [-120, 320 + j, 1], [-260, 200, 1]], true)); c.fill(); c.globalCompositeOperation = 'source-over'; }
  });
  ink(c, [[-200, -150], [-203, -40], [-188, 26], [-190, 70], [-172 * W, 140 + j * .3], [-140 * W, 212 + j * .7 + jy], [-96, 268 + j + jy], [-52, 281 + j + jy], [-8, 270 + j + jy], [84 * W, 216 + j * .7 + jy], [160 * W, 128 + j * .3], [196, 30]], 9, { a: .5, b: .4 });

  // --- eyes
  const op = Math.max(.05, (1 - e.blink) * (1 + e.wide * .28)), A = e.anger;
  const eye = (cx, cy, w, s, far) => {
    const up = 37 * op * (L.soft ? 1.35 : 1), dn = 22 * op * (L.soft ? 1.15 : 1); const inn = far ? 1 : -1; // inner corner direction
    const iy = A * 16 - e.sad * 12, oy = -A * 10 + e.sad * 8;
    const top = [[cx + inn * w, cy + iy + 4], [cx + inn * w * .45, cy - up * .82 + iy * .8], [cx - inn * w * .25, cy - up + oy * .3], [cx - inn * w, cy - up * .3 + oy]];
    const bot = [[cx - inn * w * .96, cy - up * .2 + oy], [cx - inn * w * .55, cy + dn * .85], [cx + inn * w * .2, cy + dn], [cx + inn * w, cy + iy + 6]];
    const ep = curve(top).concat(curve(bot));
    c.fillStyle = '#fbf7ee'; trace(c, ep); c.fill();
    clip(c, ep, () => {
      const ix = cx - 10 * s + e.lx * 14, iy2 = cy - 5 + A * 4 + e.ly * 8, rx = 29 * s * (L.soft ? 1.16 : 1) * (1 - e.wide * .15), ry = 37 * (L.soft ? 1.18 : 1) * (1 - e.wide * .12);
      c.fillStyle = L.iris2; c.beginPath(); c.ellipse(ix, iy2, rx, ry, 0, 0, TAU); c.fill();
      c.fillStyle = L.iris; c.beginPath(); c.ellipse(ix, iy2 + ry * .3, rx * .8, ry * .62, 0, 0, TAU); c.fill();
      c.fillStyle = '#0b0a14'; c.beginPath(); c.ellipse(ix, iy2, rx * .46, ry * .5, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(60,40,70,.35)'; trace(c, curve(top).concat([[cx - inn * w, cy - up * .3 + 14], [cx + inn * w, cy + iy + 14]].map(p => p))); c.save(); c.clip(); c.fillRect(cx - w * 1.2, cy - up * 1.3, w * 2.4, up * .62); c.restore();
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ix - rx * .35, iy2 - ry * .36, rx * .36, ry * .26, -.4, 0, TAU); c.fill(); c.beginPath(); c.ellipse(ix + rx * .42, iy2 + ry * .42, rx * .16, ry * .13, 0, 0, TAU); c.fill();
    });
    ink(c, top, L.soft ? 15 : 18, { a: .35, b: .6 }); ink(c, bot, 5, { a: .5, b: .2 });
    if (L.lash) for (let i = 0; i < 3; i++) ink(c, [[cx - inn * w * (.75 + i * .1), cy - up * (.62 - i * .16) + oy], [cx - inn * w * (1.08 + i * .1), cy - up * (.92 - i * .26) + oy]], 7, { a: 1, b: .1 });
    ink(c, [[cx + inn * w * .5, cy - up * 1.25 + iy * .7], [cx - inn * w * .2, cy - up * 1.42], [cx - inn * w * .85, cy - up * .95 + oy]], 4);
    if (L.old || A > .5) ink(c, [[cx + inn * w * .7, cy + dn * 1.5 + iy * .3], [cx, cy + dn * 1.85], [cx - inn * w * .5, cy + dn * 1.6]], 4);
  };
  eye(-132, -34, 44, .8, true); eye(46, -32, 66, 1.05, false);
  // --- brows: thick wedges
  const bt = L.brow, by = -92 - e.wide * 14; const brow = (x0, x1, inn) => { const yi = by + A * 34 - e.sad * 24, yo = by - A * 26 + e.sad * 12; const m = (x0 + x1) / 2; const q = [[x0, yi + bt * .7, 1], [x0, yi - bt * .7, 1], [m, (yi + yo) / 2 - bt * 1.25 - 6], [x1, yo, 1], [m, (yi + yo) / 2 + bt * .45 - 4]]; c.fillStyle = L.old ? '#8d8f98' : INK; trace(c, curve(q, true)); c.fill(); if (L.old) { c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); } };
  brow(-92, -196, 1); brow(-22, 132, -1);
  if (A > .4) { ink(c, [[-66, -112], [-72, -88], [-66, -62]], 5); ink(c, [[-48, -108], [-44, -90], [-50, -72]], 4); }
  // --- nose
  if (L.soft) { ink(c, [[-96, 48], [-106, 62], [-90, 68]], 5); }
  else {
    c.fillStyle = sh; trace(c, curve([[-62, -60, 1], [-58, 10], [-44, 58], [-62, 74, 1], [-94, 72], [-100, 62], [-74, 50], [-70, 0]], true)); c.fill();
    ink(c, [[-84, -46], [-96, 10], [-118, 56], [-108, 72], [-88, 74]], 7, { a: .15, b: .5 }); ink(c, [[-62, 72], [-46, 66], [-46, 48]], 6);
    c.fillStyle = '#fff3df'; trace(c, curve([[-94, 20], [-104, 50], [-96, 54], [-86, 22]], true)); c.fill();
  }
  // --- mouth
  const mx = -82, my = 146, m = e.mouth;
  if (m < .07) {
    ink(c, [[-140, my + 2 + e.smile * -10], [-96, my + 5 + e.smile * 6], [-44, my + 2 + e.smile * 4], [2, my - 4 - e.smile * 16]], 8, { a: .5, b: .25 }); ink(c, [[-104, my + 30], [-78, my + 34], [-54, my + 29]], 5);
  } else {
    const h = m * (L.soft ? 58 : 122), w = L.soft ? 44 + 8 * (1 - m) : mix(58, 80, m * A + m * .2); const sn = L.soft ? 0 : A * 14;
    const mp = curve([[mx - w * .86, my - 2, 1], [mx - w * .3, my - 18 - sn * .6], [mx + w * .35, my - 18 - sn], [mx + w * 1.1, my - 10 - sn, 1], [mx + w * .98, my + h * .46], [mx + w * .5, my + h * .94], [mx - w * .15, my + h], [mx - w * .68, my + h * .62]], true);
    c.fillStyle = '#6b1220'; trace(c, mp); c.fill();
    clip(c, mp, () => {
      c.fillStyle = '#360711'; trace(c, curve([[mx - w, my - 30, 1], [mx + w * 1.2, my - 30, 1], [mx + w * .8, my + h * .42], [mx, my + h * .5], [mx - w * .7, my + h * .36]], true)); c.fill();
      c.fillStyle = '#e2606a'; trace(c, curve([[mx - w * .7, my + h * .8], [mx - w * .1, my + h * .56], [mx + w * .55, my + h * .66], [mx + w * .8, my + h * 1.1, 1], [mx - w * .6, my + h * 1.2, 1]], true)); c.fill();
      c.fillStyle = '#fffdf4'; trace(c, curve([[mx - w, my - 30, 1], [mx + w * 1.2, my - 34, 1], [mx + w * .98, my + 6 - sn], [mx + w * .3, my + 9 - sn * .8], [mx - w * .4, my + 7 - sn * .4], [mx - w * .9, my + 4]], true)); c.fill();
      if (!L.soft && m > .45) { c.fillStyle = '#fffdf4'; trace(c, curve([[mx - w * .6, my + h * .84], [mx, my + h * .9], [mx + w * .6, my + h * .8], [mx + w * .6, my + h * 1.2, 1], [mx - w * .6, my + h * 1.2, 1]], true)); c.fill(); }
    });
    c.lineWidth = L.soft ? 5 : 8; c.strokeStyle = INK; c.lineJoin = 'round'; trace(c, mp); c.stroke();
    if (!L.soft) { ink(c, [[mx - 20, my + h + 22], [mx + 6, my + h + 27], [mx + 28, my + h + 20]], 6); if (m > .6) { ink(c, [[mx + w * 1.2, my - 60], [mx + w * 1.62, my - 6], [mx + w * 1.55, my + 48]], 6); ink(c, [[mx - w * 1.0, my - 44], [mx - w * 1.36, my], [mx - w * 1.2, my + 40]], 4); } }
  }
  if (L.old) { ink(c, [[-24, 84], [14, 126], [20, 166]], 5); ink(c, [[-150, 90], [-162, 126], [-154, 150]], 4); }
  if (e.sweat) for (const [x, y] of [[-168, -20], [110, 40], [140, -90]]) { const d = (e.t * 40 + x) % 30; shape(c, [[x, y - 18 + d, 1], [x + 8, y + 4 + d], [x, y + 14 + d], [x - 8, y + 4 + d]], '#e6f6ff', 4); }
}

function scarf(c, t) {
  const w = i => Math.sin(t * 11 - i * 1.1) * 16 * (i * .35);
  const p = [[-120, 360, 1], [40, 408], [190, 366], [300, 300 + w(1)], [430, 312 + w(2)], [560, 262 + w(3)], [720, 280 + w(4), 1], [690, 330 + w(4)], [760, 392 + w(4.4), 1], [590, 380 + w(3.4)], [460, 420 + w(2.4)], [330, 408 + w(1.3)], [200, 470], [20, 500], [-140, 450, 1]];
  const q = shape(c, p, '#fbc21c', 8); clip(c, q, () => { c.fillStyle = '#d0801a'; trace(c, curve([[-140, 430, 1], [40, 462], [200, 420], [330, 366 + w(1.2)], [470, 384 + w(2.3)], [600, 340 + w(3.4)], [780, 372 + w(4.4), 1], [760, 520, 1], [-140, 560, 1]], true)); c.fill(); });
  ink(c, [[30, 420], [150, 420], [260, 350 + w(1)]], 6); ink(c, [[60, 450], [180, 440], [330, 360 + w(1.4)], [440, 366 + w(2.2)]], 6); ink(c, [[430, 330 + w(2)], [540, 306 + w(3)], [640, 312 + w(3.6)]], 5);
}
function suit(c, t, jacket) {
  const S = jacket ? '#2f58b8' : '#dc2530', S2 = jacket ? '#1d3578' : '#931324';
  const q = shape(c, [[-330, 720, 1], [-300, 520], [-190, 440], [-40, 410, 1], [250, 400, 1], [420, 450], [520, 560], [560, 720, 1]], S, 8);
  clip(c, q, () => { c.fillStyle = S2; trace(c, curve([[180, 390, 1], [250, 520], [240, 720, 1], [600, 720, 1], [560, 540], [440, 440, 1]], true)); c.fill(); });
  if (jacket) { shape(c, [[-60, 400, 1], [-130, 470, 1], [-40, 640, 1], [40, 520, 1], [130, 660, 1], [270, 470, 1], [240, 390, 1], [60, 470, 1]], '#f3f1ea', 7); shape(c, [[-10, 470, 1], [50, 500, 1], [110, 468, 1], [70, 720, 1], [-20, 720, 1]], '#dc2530', 6); }
  else { shape(c, [[-150, 520, 1], [30, 660, 1], [260, 520, 1], [330, 560, 1], [40, 760, 1], [-190, 580, 1]], '#fbc21c', 8); shape(c, [[-70, 372, 1], [-90, 440], [40, 474], [270, 430], [264, 352, 1], [80, 410]], '#f3f1ea', 8); }
}
function helmet(c, t, part, light) {
  const W = '#f5f3ec', S = '#a9a8c6', R = '#dc2530', R2 = '#8f1226';
  if (part === 'back') { shape(c, [[-205, -120], [-262, -190], [-250, -320], [-150, -436], [20, -470], [190, -430], [312, -300], [340, -120], [322, 60], [262, 190], [180, 240, 1], [150, 100, 1]], S, 9); return; }
  // shell with face opening
  const out = [[-214, 118, 1], [-240, 20], [-252, -110], [-262, -210], [-236, -330], [-140, -436], [20, -470], [190, -430], [306, -310], [340, -130], [326, 50], [270, 190], [196, 246, 1]];
  const inn = [[150, 170, 1], [188, 80], [204, -30], [196, -150], [120, -176, 1], [20, -190], [-68, -158, 1], [-130, -182], [-196, -168, 1], [-208, -60], [-196, 60, 1]];
  const poly = curve(out).concat(curve(inn)); c.fillStyle = W; trace(c, poly); c.fill();
  clip(c, poly, () => {
    c.fillStyle = S; trace(c, curve([[150, 260, 1], [186, 120], [206, -40], [210, -170], [250, -250], [170, -420, 1], [360, -300, 1], [360, 260, 1]], true)); c.fill();
    trace(c, curve([[-260, -140, 1], [-120, -210], [20, -224], [210, -190, 1], [210, -140, 1], [20, -180], [-120, -170], [-250, -110, 1]], true)); c.fill();
    c.fillStyle = '#fff'; trace(c, curve([[-206, -300], [-130, -396], [-40, -430], [-80, -390], [-150, -320], [-186, -240]], true)); c.fill();
    if (light) { c.fillStyle = light; trace(c, curve([[-280, -300, 1], [-226, -250], [-226, -110], [-220, 0], [-196, 130, 1], [-280, 130, 1]], true)); c.fill(); }
  });
  c.lineWidth = 9; c.strokeStyle = INK; c.lineJoin = 'round'; trace(c, poly); c.stroke();
  // raised visor
  const v = shape(c, [[-246, -214, 1], [-140, -250], [20, -268], [190, -236], [262, -196, 1], [252, -262], [180, -316], [20, -346], [-150, -326], [-240, -276]], '#38b4e0', 8);
  clip(c, v, () => { c.fillStyle = '#1b6fae'; trace(c, curve([[-260, -200, 1], [20, -300], [280, -240, 1], [280, -180, 1], [-260, -180, 1]], true)); c.fill(); c.fillStyle = '#d8f6ff'; for (const x of [-150, -100, 120]) { trace(c, [[x, -200], [x + 36, -200], [x + 92, -360], [x + 60, -360]]); c.fill(); } });
  // crimson V crest
  const cr = shape(c, [[-68, -146, 1], [-150, -262], [-262, -452, 1], [-210, -430], [-100, -320], [-58, -262, 1], [10, -330], [130, -452], [214, -500, 1], [120, -330], [6, -210]], R, 9);
  clip(c, cr, () => { c.fillStyle = R2; trace(c, curve([[-68, -140, 1], [-58, -230, 1], [30, -300], [214, -500, 1], [240, -400, 1], [60, -120, 1]], true)); c.fill(); });
  ink(c, [[-68, -146], [-60, -200], [-58, -262]], 6);
  // ear disc
  shape(c, [[262, -130, 1], [330, -330, 1], [372, -150], [330, 0, 1]], R, 8);
  c.fillStyle = '#fbc21c'; c.lineWidth = 8; c.beginPath(); c.ellipse(272, -44, 50, 66, .08, 0, TAU); c.fill(); c.stroke(); c.fillStyle = R; c.beginPath(); c.ellipse(268, -44, 28, 40, .08, 0, TAU); c.fill(); c.lineWidth = 6; c.stroke();
  shape(c, [[170, 120, 1], [296, 96, 1], [262, 196], [196, 246, 1], [150, 172, 1]], '#d9d6e2', 7);
}
function hairDan(c, t, part) {
  const H = '#1d1a2e', H2 = '#3f4f8f', w = i => Math.sin(t * 5 + i) * 6;
  if (part === 'back') { shape(c, [[-150, -330], [60, -400], [250, -300], [310, -120], [290 + w(1), 60, 1], [250, 10], [240, 130 + w(2), 1], [190, 60, 1]], H, 7); return; }
  const q = shape(c, [[-206, -96, 1], [-240, -170], [-300 + w(1), -210, 1], [-244, -250], [-292 + w(2), -340, 1], [-206, -340], [-216 + w(3), -440, 1], [-100, -396], [-40 + w(4), -500, 1], [30, -408], [130 + w(5), -478, 1], [150, -390], [260 + w(1), -410, 1], [240, -320], [330 + w(2), -270, 1], [282, -200], [336 + w(3), -110, 1], [276, -80], [256, 40, 1], [230, 90], [196, 190, 1], [150, 150, 1], [168, 60], [184, -40, 1], [170, -90], [150, -170, 1], [120, -110, 1], [70, -190, 1], [30, -96 + w(2), 1], [-20, -190, 1], [-70, -84 + w(3), 1], [-110, -186, 1], [-150, -90 + w(4), 1], [-170, -160, 1]], H, 8);
  clip(c, q, () => { c.fillStyle = H2; const z = []; for (let i = 0; i <= 12; i++) { const x = -230 + i * 38; z.push([x, -290 - Math.sin(i / 12 * 3.14) * 60 + (i % 2 ? -26 : 14), 1]); } for (let i = 12; i >= 0; i--) { const x = -230 + i * 38; z.push([x, -262 - Math.sin(i / 12 * 3.14) * 60 + (i % 2 ? 22 : 0), 1]); } trace(c, z); c.fill(); });
  shape(c, [[216, -60], [252, -70], [262, -10], [236, 50], [206, 40]], '#f6c39a', 7); ink(c, [[226, -44], [244, -30], [230, 14]], 5);
}
function hairMika(c, t, part) {
  const H = '#8c3b1e', H2 = '#d77b3a', w = i => Math.sin(t * 3 + i) * 7;
  if (part === 'back') { const q = shape(c, [[-190, -260], [20, -390], [250, -300], [330, -80], [340 + w(1), 180], [390 + w(2), 420], [330, 560, 1], [100, 520, 1], [-190, 500], [-240 + w(3), 330, 1], [-210, 100]], '#5e2412', 8); return; }
  const q = shape(c, [[-196, 60, 1], [-232, -60], [-236, -220], [-150, -360], [20, -404], [200, -350], [300, -200], [310, 0], [326 + w(1), 200], [290 + w(2), 380, 1], [246, 240], [214, 60], [206, -80], [150, -200, 1], [90, -110], [40, -80, 1], [10, -190, 1], [-50, -110], [-110, -78, 1], [-120, -180, 1], [-160, -100], [-186, -60]], H, 8);
  clip(c, q, () => { c.fillStyle = H2; trace(c, curve([[-220, -240], [-120, -300], [40, -330], [200, -280], [280, -170], [190, -240], [40, -286], [-110, -258]], true)); c.fill(); });
  shape(c, [[-226, -236, 1], [-130, -340], [30, -384], [210, -330], [296, -196, 1], [310, -226, 1], [230, -360], [40, -424], [-140, -376], [-244, -270, 1]], '#dc2530', 7);
}
function hairProf(c, t, part) {
  const H = '#b9bcc8', H2 = '#7c7f92';
  if (part === 'back') { shape(c, [[-130, -300], [60, -380], [250, -290], [300, -100], [280, 80], [220, 160, 1], [190, 40, 1]], H2, 8); return; }
  const q = shape(c, [[-196, -130, 1], [-214, -220], [-150, -330], [0, -396], [180, -350], [286, -220], [300, -60], [262, 70, 1], [230, 110], [200, 60, 1], [196, -60], [170, -160], [60, -232], [-60, -226], [-150, -196]], H, 8);
  clip(c, q, () => { c.fillStyle = H2; trace(c, curve([[180, -140, 1], [100, -230], [240, -260], [310, -100], [260, 110, 1], [200, 60, 1]], true)); c.fill(); }); for (const k of [0, 1, 2]) ink(c, [[-120 + k * 60, -220], [-60 + k * 70, -310 - k * 6], [60 + k * 60, -350 + k * 24]], 5);
  shape(c, [[216, -60], [252, -70], [262, -10], [236, 60], [206, 46]], '#e9b88f', 7);
  // moustache, glasses
  shape(c, [[-160, 130, 1], [-128, 92], [-92, 96], [-50, 90], [16, 116], [34, 146, 1], [-30, 134], [-86, 126], [-128, 134]], '#9a9dab', 7);
  c.lineWidth = 8; c.strokeStyle = INK; for (const [x, y, rx] of [[-136, -30, 52], [48, -26, 78]]) { c.fillStyle = 'rgba(200,235,245,.28)'; c.beginPath(); c.ellipse(x, y, rx, 50, 0, 0, TAU); c.fill(); c.stroke(); c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,.75)'; trace(c, [[x - 10, y - 60], [x + 14, y - 60], [x - 26, y + 60], [x - 50, y + 60]]); c.fill(); c.restore(); } ink(c, [[-84, -36], [-60, -46], [-30, -36]], 8, { a: 1, b: 1 }); ink(c, [[126, -34], [220, -50]], 8, { a: 1, b: 1 });
}
function coat(c, mika) {
  const q = shape(c, [[-300, 720, 1], [-260, 520], [-150, 440], [-30, 410, 1], [240, 400, 1], [400, 470], [470, 580], [500, 720, 1]], mika ? '#f7a8b4' : '#f1f1f4', 8);
  clip(c, q, () => { c.fillStyle = mika ? '#c86a80' : '#a8abc4'; trace(c, curve([[200, 390, 1], [250, 520], [230, 720, 1], [600, 720, 1], [420, 440, 1]], true)); c.fill(); });
  if (mika) { shape(c, [[-60, 408, 1], [-120, 470, 1], [20, 560, 1], [230, 470, 1], [250, 396, 1], [60, 450]], '#fff', 7); shape(c, [[10, 530, 1], [-40, 600, 1], [20, 580, 1], [80, 610, 1]], '#dc2530', 6); }
  else { shape(c, [[-40, 410, 1], [-120, 480, 1], [0, 720, 1], [60, 720, 1], [250, 500, 1], [250, 396, 1], [60, 480, 1]], '#3a4a6a', 7); shape(c, [[-40, 410, 1], [-140, 470, 1], [-60, 560, 1], [-90, 600, 1], [20, 720, 1], [40, 720, 1]], '#fff', 7); shape(c, [[250, 396, 1], [300, 500, 1], [220, 570, 1], [250, 610, 1], [90, 720, 1], [60, 720, 1]], '#d6d8e4', 7); }
}
/** Enemy commander: horned mask, half in shadow. */
function varkas(c, e) {
  const t = e.t; c.save(); c.translate(0, -120); shape(c, [[-60, 300, 1], [-90, 560, 1], [220, 560, 1], [170, 200, 1]], '#3e5a78', 8);
  shape(c, [[-420, 720, 1], [-360, 480], [-160, 380], [60, 360], [320, 400], [470, 520], [540, 720, 1]], '#3c1550', 9); shape(c, [[-300, 720, 1], [-420, 330, 1], [-150, 420], [20, 560, 1], [190, 420], [470, 300, 1], [400, 720, 1]], '#7a1230', 9); c.restore();
  const j = e.mouth * 40; const f = [[-190, -200], [-200, -40], [-176, 80], [-130, 200 + j], [-56, 300 + j], [10, 290 + j], [120, 180 + j * .5], [190, 20], [200, -200]];
  const q = shape(c, f, '#7fa3b8', 9); clip(c, q, () => { c.fillStyle = '#3e5a78'; trace(c, curve([[-20, -240, 1], [0, -60], [-30, 60], [10, 160], [-40, 320 + j, 1], [260, 320, 1], [260, -240, 1]], true)); c.fill(); });
  // slanted burning eyes
  for (const [x, s] of [[-124, 1], [54, -1]]) { const w = s > 0 ? 52 : 74; const p = [[x + s * w, 0, 1], [x, -40], [x - s * w, -56, 1], [x - s * w * .5, -8], [x + s * w * .4, 10]]; c.save(); c.shadowColor = '#ff3a1a'; c.shadowBlur = 40; shape(c, p, '#ffd23a', 8); c.restore(); c.fillStyle = '#c4141a'; c.beginPath(); c.arc(x - 6, -20, 13, 0, TAU); c.fill(); }
  ink(c, [[-90, 10], [-116, 70], [-84, 82]], 7);
  if (e.mouth > .06) { const h = e.mouth * 70; const m = shape(c, [[-150, 132, 1], [-70, 122], [30, 116, 1], [0, 130 + h], [-70, 142 + h]], '#5a0d18', 7); clip(c, m, () => { c.fillStyle = '#fff6df'; for (const x of [-126, -96, -64, -30, 0]) { trace(c, [[x - 15, 112], [x + 15, 112], [x, 146]]); c.fill(); } }); } else ink(c, [[-150, 136], [-70, 128], [36, 112]], 9);
  // horned helm
  const h = shape(c, [[-196, -30, 1], [-236, -120], [-230, -260], [-120, -370], [30, -390], [190, -340], [270, -200], [264, 40], [200, 210, 1], [170, 40], [120, -90, 1], [-10, -120], [-64, -20, 1], [-110, -110], [-180, -100, 1]], '#54246e', 9);
  clip(c, h, () => { c.fillStyle = '#2c0f42'; trace(c, curve([[60, -400, 1], [110, -240], [150, -100], [180, 210, 1], [320, 210, 1], [320, -400, 1]], true)); c.fill(); });
  shape(c, [[-190, -290, 1], [-330, -380], [-370, -560, 1], [-260, -470], [-110, -370, 1]], '#f0e2b6', 9); shape(c, [[160, -350, 1], [330, -420], [420, -600, 1], [400, -400], [250, -250, 1]], '#cdb482', 9);
  c.save(); c.shadowColor = '#ff2020'; c.shadowBlur = 40; shape(c, [[-64, -230, 1], [-30, -190, 1], [-60, -140, 1], [-92, -190, 1]], '#ff4a3a', 7); c.restore();
}

/** Draw a character. s: scale, x,y centre of face. */
export function drawChar(c, who, { x = 800, y = 430, s = 1, rot = 0, flip = false, e = {}, light = null } = {}) {
  e = { mouth: 0, anger: 0, wide: 0, blink: 0, sad: 0, smile: 0, sweat: 0, lx: 0, ly: 0, t: 0, ...e };
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(flip ? -s : s, s);
  if (who === 'varkas') varkas(c, e);
  else if (who === 'pilot') { helmet(c, e.t, 'back'); body(c, () => suit(c, e.t)); features(c, LOOK.dan, e, light); burns(c); body(c, () => { suitCollar(c); scarf(c, e.t); }); helmet(c, e.t, 'front', light); }
  else if (who === 'dan') { hairDan(c, e.t, 'back'); features(c, LOOK.dan, e, light); body(c, () => suit(c, e.t, true)); hairDan(c, e.t, 'front'); }
  else if (who === 'mika') { hairMika(c, e.t, 'back'); features(c, LOOK.mika, e, light); body(c, () => coat(c, true), -96); hairMika(c, e.t, 'front'); }
  else if (who === 'prof') { hairProf(c, e.t, 'back'); features(c, LOOK.prof, e, light); body(c, () => coat(c)); hairProf(c, e.t, 'front'); }
  c.restore();
}
function suitCollar(c) { shape(c, [[-70, 372, 1], [-90, 440], [40, 474], [270, 430], [264, 340, 1], [80, 410]], '#f3f1ea', 8); }

function body(c, f, dy = -74) { c.save(); c.translate(-14, dy); f(); c.restore(); }
function burns(c) { // hair escaping the helmet
  shape(c, [[210, -170, 1], [160, -150], [166, -60], [150, 30], [120, 128, 1], [176, 90], [210, 40, 1]], '#1d1a2e', 6);
  shape(c, [[-40, -200, 1], [-20, -150], [-44, -104, 1], [14, -138], [26, -116, 1], [70, -150], [120, -200, 1]], '#1d1a2e', 5);
  shape(c, [[-206, -190, 1], [-150, -150], [-170, -108, 1], [-196, -90], [-206, -40, 1]], '#1d1a2e', 5);
}
