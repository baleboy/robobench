// The 2D cel layer: shout cut-ins, lettering, focus lines, title cards, eyecatch.
import { onUpdate, clamp, ease, rnd, srand, TAU, lerp, tween } from '../engine/core.js';
import { canvas } from './paint.js';
import { PORTRAITS, portraitCanvas } from './portraits.js';
import { W, H } from '../engine/render.js';

export const DELA = "'Dela', 'Hiragino Kaku Gothic StdN', sans-serif";

/** 70s title lettering: slanted, gradient fill, double outline, drop shadow */
export function heroText(x, text, px, py, size, o = {}) {
  x.save();
  x.translate(px, py);
  x.rotate(o.rot || 0);
  x.transform(1, 0, o.skew ?? -.16, 1, 0, 0);
  x.scale(o.sx ?? 1, o.sy ?? 1);
  x.font = `${size}px ${DELA}`;
  x.textAlign = o.align || 'center';
  x.textBaseline = 'middle';
  x.lineJoin = 'miter'; x.miterLimit = 2.2;
  if (o.maxW) { const w = x.measureText(text).width; if (w > o.maxW) x.scale(o.maxW / w, 1); }
  const depth = o.depth ?? size * .08;
  x.fillStyle = x.strokeStyle = o.shadow || '#1a0822';
  x.lineWidth = size * .2;
  for (let i = depth; i > 0; i -= 3) x.strokeText(text, i, i);
  x.strokeText(text, 0, 0);
  x.strokeStyle = o.rim || '#fff8e8'; x.lineWidth = size * .11; x.strokeText(text, 0, 0);
  x.strokeStyle = '#1a0822'; x.lineWidth = size * .048; x.strokeText(text, 0, 0);
  const g = x.createLinearGradient(0, -size * .5, 0, size * .5);
  const c = o.colors || ['#fff6a0', '#ffc21c', '#f2481c', '#b4102a'];
  g.addColorStop(0, c[0]); g.addColorStop(.48, c[1]); g.addColorStop(.52, c[2]); g.addColorStop(1, c[3]);
  x.fillStyle = g; x.fillText(text, 0, 0);
  x.restore();
}

export function drawLogo(x, cx, cy, s = 1, t = 0, parts = 3) {
  x.save(); x.translate(cx, cy); x.scale(s, s);
  // the V-and-star device behind the name
  x.fillStyle = '#1a0822';
  const V = (pad, col) => {
    x.fillStyle = col; x.beginPath();
    x.moveTo(-430 - pad * 1.6, -170 - pad); x.lineTo(-240 + pad * .2, -170 - pad); x.lineTo(0, 40 - pad * 1.3); x.lineTo(240 - pad * .2, -170 - pad);
    x.lineTo(430 + pad * 1.6, -170 - pad); x.lineTo(0, 230 + pad * 1.6); x.closePath(); x.fill();
  };
  V(16, '#1a0822'); V(6, '#ffd23f'); V(-14, '#d8252a');
  heroText(x, 'バイバー', -10, -150, 118, { colors: ['#ffffff', '#cfe8ff', '#6fb0ff', '#2a4ec0'], maxW: 620 });
  if (parts > 1) heroText(x, 'VYBER', -110, 40, 214, { maxW: 560 });
  if (parts > 2) heroText(x, '5', 310, 20, 330, { colors: ['#ffffff', '#fff07a', '#ff8a1c', '#d81c24'], skew: -.2 });
  x.restore();
}

export class Overlay {
  constructor(pipe) {
    this.pipe = pipe;
    this.x = pipe.overCtx;
    this.layers = [];
    this.lastStep = -1;
    this.dirtyOnce = true;
    onUpdate((dt, t) => {
      for (const l of this.layers) l.age += dt;
      const before = this.layers.length;
      this.layers = this.layers.filter(l => !(l.dur && l.age >= l.dur) && !l.dead);
      const step = Math.floor(t * 24);
      if (step === this.lastStep && !this.dirtyOnce) return;
      if (!this.layers.length && !before && !this.dirtyOnce) return;
      this.lastStep = step; this.dirtyOnce = false;
      this.draw(t);
    });
  }
  draw(t) {
    const x = this.x;
    x.clearRect(0, 0, W, H);
    for (const l of [...this.layers].sort((a, b) => a.z - b.z)) {
      x.save(); l.draw(x, l.age, t, l); x.restore();
    }
    this.pipe.overDirty = true;
  }
  add(draw, dur = 0, z = 0) {
    const layer = { draw, dur, z, age: 0, dead: false };
    layer.remove = () => { layer.dead = true; this.dirtyOnce = true; };
    layer.done = new Promise(res => { layer.resolve = res; });
    this.layers.push(layer);
    this.dirtyOnce = true;
    const off = onUpdate(() => { if (layer.dead || (layer.dur && layer.age >= layer.dur)) { off(); layer.resolve(); this.dirtyOnce = true; } });
    return layer;
  }
  clear() { for (const l of this.layers) l.dead = true; this.dirtyOnce = true; }

  // ------------------------------------------------------ focus lines
  focusLines(dur = 0, o = {}) {
    const color = o.color || '#140a1e', n = o.n ?? 110, cx = (o.cx ?? .5) * W, cy = (o.cy ?? .5) * H, inner = o.inner ?? 430;
    return this.add((x, age, t) => {
      srand(1000 + Math.floor(t * 12) % 4 * 57);
      x.fillStyle = color;
      x.globalAlpha = o.alpha ?? .92;
      const k = clamp(age / .12);
      for (let i = 0; i < n; i++) {
        const a = (i + rnd(.8)) / n * TAU, w = rnd(.004, .018), r0 = inner * rnd(.8, 1.55) * lerp(1.6, 1, k);
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * r0 * 1.15, cy + Math.sin(a) * r0 * .85);
        x.lineTo(cx + Math.cos(a - w) * 1400, cy + Math.sin(a - w) * 1400);
        x.lineTo(cx + Math.cos(a + w) * 1400, cy + Math.sin(a + w) * 1400);
        x.fill();
      }
    }, dur, o.z ?? 1);
  }

  // ------------------------------------------------------ the shout
  cutIn(jp, en, o = {}) {
    const dur = o.dur ?? 1.75;
    const who = o.who || 'ren';
    const scheme = o.scheme || 'red';
    const S = {
      red: ['#e8261e', '#8a0a2c', '#ffd23f'], blue: ['#1c58d8', '#101c60', '#7ef0ff'],
      gold: ['#ffb414', '#c8321a', '#fff6b0'], violet: ['#7a2ad0', '#22063e', '#ff7ae0'], green: ['#12a070', '#063a3a', '#d8ff7a'],
    }[scheme];
    return this.add((x, age, t) => {
      const inK = ease.out3(clamp(age / .16)), outK = ease.in3(clamp((age - (dur - .18)) / .18));
      const h = H * (inK * (1 - outK));
      const cy = H / 2;
      x.save();
      x.beginPath();
      x.moveTo(0, cy - h * .56 + 70); x.lineTo(W, cy - h * .56 - 70); x.lineTo(W, cy + h * .56 - 70); x.lineTo(0, cy + h * .56 + 70); x.closePath();
      x.clip();
      // abstract background: radiating streaks
      const g = x.createRadialGradient(W * .44, H * .46, 40, W * .5, H * .5, W * .72);
      g.addColorStop(0, S[2]); g.addColorStop(.35, S[0]); g.addColorStop(1, S[1]);
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      srand(50 + Math.floor(t * 14) % 5 * 91);
      for (let i = 0; i < 90; i++) {
        const a = (i + rnd()) / 90 * TAU, w = rnd(.006, .022), r0 = rnd(300, 640);
        x.fillStyle = i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? S[2] : S[1]);
        x.globalAlpha = rnd(.45, .95);
        x.beginPath();
        x.moveTo(W * .44 + Math.cos(a) * r0, H * .46 + Math.sin(a) * r0);
        x.lineTo(W * .44 + Math.cos(a - w) * 1500, H * .46 + Math.sin(a - w) * 1500);
        x.lineTo(W * .44 + Math.cos(a + w) * 1500, H * .46 + Math.sin(a + w) * 1500);
        x.fill();
      }
      x.globalAlpha = 1;
      // the face, pushing in
      const push = 1 + age * .07;
      const sh = age < .5 ? 9 : 3;
      const step = Math.floor(age * 12);
      const size = 1330 * push;
      x.translate(W * .5 - size * .505 + (1 - inK) * -420 + (step % 2 ? sh : -sh), H * .47 - size * .53 + (step % 3 - 1) * sh * .6);
      x.scale(size / 1000, size / 1000);
      PORTRAITS[who](x, {
        frame: Math.floor(age * 8), mouth: age < .14 ? 0 : (o.mouth ?? (Math.floor(age * 8) % 2 ? 3 : 2)),
        blush: true, eyes: o.eyes, sweat: o.sweat,
      });
      x.restore();
      // frame edges
      if (h > 20) {
        x.lineWidth = 20; x.strokeStyle = '#fff8e8';
        for (const s of [-1, 1]) {
          x.beginPath(); x.moveTo(-20, cy + s * h * .56 + 72); x.lineTo(W + 20, cy + s * h * .56 - 72); x.stroke();
        }
      }
      // the name, one blow at a time
      const chars = [...jp];
      const fs = Math.min(188, 1260 / Math.max(1, chars.length));
      x.font = `${fs}px ${DELA}`;
      const widths = chars.map(c => x.measureText(c).width * .96);
      const total = widths.reduce((a, b) => a + b, 0);
      let px = W / 2 - total / 2;
      const jolt = Math.floor(age * 16) % 2 ? 3 : -3;
      chars.forEach((c, i) => {
        const k = clamp((age - .2 - i * .045) / .14);
        if (k > 0) {
          const s = lerp(2.6, 1, ease.out3(k));
          heroText(x, c, px + widths[i] / 2 + outK * W * 1.2, H * .80 - i * 9 + chars.length * 4 + (k >= 1 ? jolt : 0), fs, { sx: s, sy: s, rot: -.035 });
        }
        px += widths[i];
      });
      if (age > .5) {
        const k = ease.back(clamp((age - .5) / .25));
        heroText(x, en, W / 2 - outK * W * 1.2, H * .945, 62 * k, { colors: ['#ffffff', '#ffffff', '#cfe4ff', '#9ac0ff'], maxW: 1200, depth: 4 });
      }
    }, dur, 5);
  }

  // ------------------------------------------------------ banners
  banner(text, sub, o = {}) {
    const dur = o.dur ?? 1.6;
    const y = (o.y ?? .42) * H, size = o.size ?? 150;
    return this.add((x, age) => {
      const k = clamp(age / .18), out = clamp((age - (dur - .2)) / .2);
      const s = lerp(2.4, 1, ease.out3(k)) * (1 + out * .4);
      x.globalAlpha = k * (1 - out);
      const jolt = age < .5 ? (Math.floor(age * 24) % 2 ? 6 : -6) : 0;
      heroText(x, text, W / 2 + jolt, y, size, { sx: s, sy: s, colors: o.colors, maxW: 1300 / s, rot: o.rot ?? -.05 });
      if (sub && age > .2) heroText(x, sub, W / 2, y + size * .78, size * .34, { colors: ['#fff', '#fff', '#d8e8ff', '#a8c8ff'], depth: 3, maxW: 1200 });
    }, dur, o.z ?? 6);
  }

  /** floating damage figure at a screen position (0..1) */
  damage(value, sx, sy, o = {}) {
    return this.add((x, age) => {
      const k = clamp(age / .2);
      const s = lerp(2.2, 1, ease.out3(k));
      x.globalAlpha = 1 - clamp((age - .95) / .25);
      const jolt = age < .35 ? (Math.floor(age * 24) % 2 ? 8 : -8) : 0;
      heroText(x, String(value), sx * W + jolt, sy * H - ease.out(clamp(age / 1.2)) * 70, (o.size ?? 110) * s, { colors: o.colors, rot: -.06 });
      if (o.label) heroText(x, o.label, sx * W, sy * H - 100 - ease.out(clamp(age / 1.2)) * 70, 58, { colors: ['#fff', '#fff6a0', '#ffd23f', '#ff9a20'], depth: 4 });
    }, 1.25, 7);
  }

  // ------------------------------------------------------ opening card
  logoCard(dur = 0) {
    return this.add((x, age, t) => {
      const k = ease.back(clamp(age / .5));
      drawLogo(x, W / 2, lerp(-300, H * .2, k), .72, t, age > .7 ? 3 : (age > .45 ? 2 : 1));
    }, dur, 4);
  }

  episodeCard(dur, num, jp, en) {
    return this.add((x, age, t) => {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#12083a'); g.addColorStop(.6, '#5a1550'); g.addColorStop(1, '#e0462a');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      // turning rays
      x.save(); x.translate(W / 2, H * 1.05); x.rotate(age * .08);
      x.fillStyle = 'rgba(255,190,80,.16)';
      for (let i = 0; i < 24; i++) { x.rotate(TAU / 24); x.beginPath(); x.moveTo(0, 0); x.lineTo(1800, -90); x.lineTo(1800, 90); x.fill(); }
      x.restore();
      // horned silhouette looming
      x.save(); x.translate(W / 2, H * .93 - clamp(age / 3.5) * 60); x.fillStyle = '#0b0414';
      x.beginPath();
      x.moveTo(-520, 200); x.lineTo(-430, -60); x.lineTo(-300, -40); x.lineTo(-240, -190); x.lineTo(-150, -150);
      x.quadraticCurveTo(-330, -300, -250, -470); x.quadraticCurveTo(-200, -320, -70, -270); x.quadraticCurveTo(0, -310, 70, -270);
      x.quadraticCurveTo(200, -320, 250, -470); x.quadraticCurveTo(330, -300, 150, -150); x.lineTo(240, -190); x.lineTo(300, -40); x.lineTo(430, -60); x.lineTo(520, 200);
      x.fill();
      const eye = .7 + .3 * Math.sin(Math.floor(t * 12) * .9);
      x.fillStyle = `rgba(255,50,30,${eye})`; x.beginPath(); x.ellipse(0, -190, 46, 30, 0, 0, TAU); x.fill();
      x.fillStyle = '#fff2a0'; x.fillRect(-7, -215, 14, 50);
      x.restore();
      const a = (t0) => ease.out3(clamp((age - t0) / .25));
      if (age > .25) heroText(x, num, W / 2, H * .15, 84 * (2 - a(.25)), { colors: ['#fff', '#fff', '#ffe8a0', '#ffc040'] });
      if (age > .6) heroText(x, jp, W / 2, H * .32, 128 * (1.6 - .6 * a(.6)), { maxW: 1240 });
      if (age > 1.0) heroText(x, en, W / 2, H * .47, 56, { colors: ['#fff', '#fff', '#d8e0ff', '#a0b8ff'], maxW: 1200, depth: 4 });
    }, dur, 3);
  }

  eyecatch(dur, renderRobot) {
    return this.add((x, age, t) => {
      x.fillStyle = '#ffd23f'; x.fillRect(0, 0, W, H);
      x.save(); x.translate(W * .5, H * .55); x.rotate(Math.floor(t * 24) / 24 * .7);
      for (let i = 0; i < 32; i++) {
        x.rotate(TAU / 32); x.fillStyle = i % 2 ? '#ff7a1c' : '#ffd23f';
        x.beginPath(); x.moveTo(0, 0); x.lineTo(1500, -148); x.lineTo(1500, 148); x.fill();
      }
      x.restore();
      const g = x.createRadialGradient(W / 2, H * .55, 20, W / 2, H * .55, 520);
      g.addColorStop(0, 'rgba(255,255,235,.95)'); g.addColorStop(1, 'rgba(255,255,235,0)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      if (renderRobot) {
        const k = ease.back(clamp(age / .5));
        const s = 900 * k;
        x.drawImage(renderRobot, W / 2 - s * .667, H * .58 - s * .5, s * 1.333, s);
      }
      drawLogo(x, W / 2, H * .2 + Math.sin(Math.floor(t * 12) / 12 * 6) * 6, .78 * ease.back(clamp((age - .2) / .4)), t);
    }, dur, 8);
  }

  /** small portrait that slides in, for reactions */
  faceInset(who, st, dur = 1.6, side = 'left') {
    const w = 460, h = 460;
    const [c, cx] = canvas(w, h);
    return this.add((x, age) => {
      const k = ease.out3(clamp(age / .2)), out = ease.in3(clamp((age - (dur - .2)) / .2));
      const px = side === 'left' ? lerp(-w - 40, 36, k - out) : lerp(W + 40, W - w - 36, k - out);
      const py = 40;
      cx.clearRect(0, 0, w, h);
      const g = cx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2a1a68'); g.addColorStop(1, '#8a2a70');
      cx.fillStyle = g; cx.fillRect(0, 0, w, h);
      cx.save(); cx.translate(w / 2 - 270, h / 2 - 270); cx.scale(.54, .54);
      PORTRAITS[who](cx, { ...st, frame: Math.floor(age * 8), mouth: st.mouth ?? (Math.floor(age * 9) % 2 ? 1 : 2) });
      cx.restore();
      x.translate(px, py);
      x.fillStyle = '#1a0822'; x.fillRect(-14, -14, w + 28, h + 28);
      x.fillStyle = '#fff8e8'; x.fillRect(-7, -7, w + 14, h + 14);
      x.drawImage(c, 0, 0);
    }, dur, 4);
  }
}