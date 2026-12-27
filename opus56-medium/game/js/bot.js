// automated player used for testing (?auto=1)
import { G, I, press, Cam } from './core.js';
let tm = 0, mt = 0; const tap = k => { press(k, 1); setTimeout(() => press(k, 0), 40); }; const axis = (v, d, a, b) => { press(a, v < -d ? 1 : 0); press(b, v > d ? 1 : 0); };
const skill = +(G.q.get('skill') || 1);
G.bot = dt => { tm += dt; const q = G.qte;
  if (q) { if (q.kind === 'ring' && q.k > .985 - (1 - skill) * .3 && !q.d) { q.d = 1; tap('ok'); } if (q.kind === 'mash' && (mt += dt) > .085) { mt = 0; tap('ok'); } if (q.kind === 'charge') press('ok', q.v < .82 ? 1 : 0); if (q.kind === 'arrow' && (mt += dt) > .4) { mt = 0; tap(q.want); } return; }
  if (G.chute?.on) { const c = G.chute; let want = 0, best = 1e9; for (const o of c.orbs) if (!o.got && o.s > c.s + 1.5 && o.s < best) { best = o.s; want = o.th; } for (const g of c.gates) if (!g.done && g.s > c.s && g.s - c.s < 20 && want > g.a0 - .3 && want < g.a1 + .3) want = Math.abs(want - g.a0) < Math.abs(want - g.a1) ? g.a0 - .4 : g.a1 + .4; axis(want - c.th, .1, 'L', 'R'); }
  else if (G.flight?.on) { const f = G.flight; press('ok', 1); let t = null, b = 1e9; for (const h of f.hoops) if (!h.done) { const d = f.z - h.m.position.z; if (d > 0 && d < b) { b = d; t = [h.hx, h.hy]; } } if (t) { axis(t[0] - f.x, 1.2, 'L', 'R'); axis(t[1] - f.y, 1.2, 'D', 'U'); } }
  else if (G.dock?.on) { axis(-G.dock.x, .35, 'L', 'R'); axis(-G.dock.y, .35, 'D', 'U'); }
  else if (G.menu) { ['L', 'R', 'U', 'D'].forEach(k => press(k, 0)); if ((mt += dt) > 1.2) { mt = 0; const m = G.menu, B = G.B; let id = B.fin ? 'fin' : null; const force = (G.q.get('w') || '').split(','); if (G.q.get('w') && B.wi === undefined) B.wi = 0; if (G.q.get('w') && B.wi < force.length) id = force[B.wi++]; if (!id) { id = B.intent.weak; const c = m.list.find(l => l[0] === id); if (!c || c[1] > m.sp || B.broken[B.intent.id]) id = m.sp < 25 ? 'soul' : m.sp > 60 ? 'nova' : 'fist'; } m.pick(m.list.findIndex(l => l[0] === id)); } }
  else { for (const k of ['L', 'R', 'U', 'D']) press(k, 0); if (I.down.ok) press('ok', 0); if (['title', 'ending'].includes(G.sceneName) && (mt += dt) > 2.5) { mt = 0; tap('ok'); } } };
