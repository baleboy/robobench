// A tiny "cel painting" kit on canvas 2D: splines through points, tapered ink strokes, clipped shadow shapes, line boil.
export class Ink {
  constructor(ctx) { this.c = ctx; this.boil = 0; this.amp = 1.1; this.ink = '#1a1018'; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
  j(p, k) { if (!this.amp) return [p[0], p[1], p[2]]; const s = Math.sin(p[0] * 12.9898 + p[1] * 78.233 + this.boil * 37.719) * 43758.5453, t = Math.sin(p[0] * 39.346 + p[1] * 11.135 + this.boil * 83.155) * 24634.6345; return [p[0] + ((s - Math.floor(s)) - .5) * this.amp, p[1] + ((t - Math.floor(t)) - .5) * this.amp, p[2]]; }
  /** Catmull-Rom through points; third component 1 marks a hard corner. */
  sample(pts, closed = false, step = 10) {
    const P = pts.map((p) => this.j(p)), n = P.length, out = []; const at = (i) => closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))];
    const m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const p1 = at(i), p2 = at(i + 1); let p0 = at(i - 1), p3 = at(i + 2); if (p1[2]) p0 = p1; if (p2[2]) p3 = p2;
      const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(L / step));
      const d1 = Math.max(1e-3, Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) , d3 = Math.max(1e-3, Math.hypot(p3[0] - p2[0], p3[1] - p2[1])); const s1 = Math.min(1, L / d1), s2 = Math.min(1, L / d3);
      const t1x = (p2[0] - p0[0]) * .5 * (p1[2] ? 1 : s1 ** .5), t1y = (p2[1] - p0[1]) * .5 * (p1[2] ? 1 : s1 ** .5), t2x = (p3[0] - p1[0]) * .5 * (p2[2] ? 1 : s2 ** .5), t2y = (p3[1] - p1[1]) * .5 * (p2[2] ? 1 : s2 ** .5);
      for (let q = 0; q < k; q++) { const t = q / k, t2 = t * t, t3 = t2 * t; const a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2; out.push([a * p1[0] + b * t1x + c * p2[0] + d * t2x, a * p1[1] + b * t1y + c * p2[1] + d * t2y, i + t]); }
    }
    if (!closed) { const e = P[n - 1]; out.push([e[0], e[1], n - 1]); } return out;
  }
  path(pts, closed = true) { const s = this.sample(pts, closed), p = new Path2D(); s.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); if (closed) p.closePath(); return p; }
  fill(pts, col) { this.c.fillStyle = col; this.c.fill(this.path(pts)); }
  /** Tapered brush stroke. w: number or widths per point. */
  stroke(pts, w = 5, o = {}) {
    const s = this.sample(pts, o.closed), n = s.length; if (n < 2) return; const c = this.c, L = [], R = []; const N = pts.length - 1 || 1; const t0 = o.t0 ?? .15, t1 = o.t1 ?? .15;
    for (let i = 0; i < n; i++) {
      const a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const u = i / (n - 1); let h; if (Array.isArray(w)) { const f = Math.min(N, s[i][2]), k = Math.floor(f), q = f - k; h = (w[Math.min(k, w.length - 1)] * (1 - q) + w[Math.min(k + 1, w.length - 1)] * q); } else h = w * (o.closed ? 1 : Math.min(1, Math.max(.12, Math.min(t0 ? (u / t0) ** .7 : 1, t1 ? ((1 - u) / t1) ** .7 : 1))));
      h *= .5 * (1 + .13 * Math.sin(s[i][0] * .021 + s[i][1] * .017 + 1.7)); L.push([s[i][0] - dy * h, s[i][1] + dx * h]); R.push([s[i][0] + dy * h, s[i][1] - dx * h]);
    }
    c.fillStyle = o.col || this.ink; c.beginPath(); L.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]); c.closePath(); c.fill();
    if (!o.closed) for (const e of [0, n - 1]) { const h = Math.hypot(L[e][0] - R[e][0], L[e][1] - R[e][1]) / 2; if (h > .6) { c.beginPath(); c.arc((L[e][0] + R[e][0]) / 2, (L[e][1] + R[e][1]) / 2, h, 0, 7); c.fill(); } }
  }
  /** Painted shape: base colour, clipped shadow/highlight shapes, then ink outline. */
  shape(pts, col, o = {}) {
    const c = this.c; this.fill(pts, col);
    if (o.in) { c.save(); c.clip(this.path(pts)); for (const [q, k] of o.in) this.fill(q, k); if (o.draw) o.draw(); c.restore(); } else if (o.draw) { c.save(); c.clip(this.path(pts)); o.draw(); c.restore(); }
    if (o.w !== 0) this.stroke(pts, o.w ?? 6, { closed: true, col: o.lc });
  }
  clip(pts, fn) { const c = this.c; c.save(); c.clip(this.path(pts)); fn(); c.restore(); }
  dot(x, y, rx, ry, col, rot = 0) { const c = this.c; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); }
}
export const mir = (pts, cx) => pts.map((p) => [2 * cx - p[0], p[1], p[2]]).reverse();
export const off = (pts, dx, dy, s = 1, cx = 0, cy = 0) => pts.map((p) => [(p[0] - cx) * s + cx + dx, (p[1] - cy) * s + cy + dy, p[2]]);
export const lerpP = (a, b, t) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t, p[2]]);
