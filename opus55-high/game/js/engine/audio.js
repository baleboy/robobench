// WebAudio playback: score, voices (with lip-sync envelopes) and effects.
import { onUpdate } from './seq.js';
const M = ['theme', 'alert', 'launch', 'dock', 'battle', 'crisis', 'final', 'end', 'eye'];
const V = 'mika_alarm prof_go dan_ok vark_1 dan_change dan_jet dan_dock dan_vyber atk_knuckle atk_photon atk_boom atk_burn atk_sword atk_final dan_start dan_guard dan_hit dan_now dan_weak dan_crisis mika_cheer prof_sword dan_rise vark_kill vark_mad dan_end narr_title narr_eye narr_next mika_drone mika_dock'.split(' ');
const S = 'alarm beam blip boom boom_big boomer bump burn chain chute clamp clang crumble electric eyes guard heart jet jetstart laser laser2 lock power ring rise roar rocket servo siren slash spirit splash steam step sword thunder ui_bad ui_move ui_ok whoosh whoosh2'.split(' ');
export const ctx = new (window.AudioContext || window.webkitAudioContext)();
const master = ctx.createDynamicsCompressor(); master.threshold.value = -9; master.ratio.value = 5; master.attack.value = .003; master.release.value = .2; master.connect(ctx.destination);
const bus = {}; for (const [k, v] of [['m', .34], ['v', 1.05], ['s', .5]]) { bus[k] = ctx.createGain(); bus[k].gain.value = v; bus[k].connect(master); }
const buf = {}, env = {}; let cur = null, voice = null;
export async function load(onP) {
  const all = [...M.map(x => 'm_' + x), ...V.map(x => 'v_' + x), ...S.map(x => 's_' + x)]; let n = 0;
  await Promise.all(all.map(async f => { try { const r = await fetch(`audio/${f}.ogg`); if (!r.ok) throw r.status; const b = await ctx.decodeAudioData(await r.arrayBuffer()); buf[f] = b; if (f[0] === 'v') { const d = b.getChannelData(0), w = Math.floor(b.sampleRate / 30), e = []; for (let i = 0; i < d.length; i += w) { let q = 0; for (let k = i; k < Math.min(i + w, d.length); k += 4) q += d[k] * d[k]; e.push(Math.sqrt(q / w * 4)); } const mx = Math.max(...e); env[f] = e.map(x => x / mx); } } catch (e) { console.warn('audio', f, e); } onP?.(++n / all.length); }));
}
const play = (f, b, { vol = 1, rate = 1, loop = false, at = 0 } = {}) => { if (!buf[f]) return null; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[f]; s.playbackRate.value = rate; s.loop = loop; g.gain.value = vol; s.connect(g).connect(bus[b]); s.start(ctx.currentTime + at); s.g = g; return s; };
const fade = (s, d) => { if (!s) return; const t = ctx.currentTime; s.g.gain.cancelScheduledValues(t); s.g.gain.setValueAtTime(s.g.gain.value, t); s.g.gain.linearRampToValueAtTime(0, t + d); s.stop(t + d + .05); };
export const A = {
  music(n, { loop = true, fade: f = .4, vol = 1 } = {}) { if (cur?.n === n && loop) return; fade(cur, f); cur = n ? play('m_' + n, 'm', { loop, vol }) : null; if (cur) cur.n = n; },
  stop(d = .6) { fade(cur, d); cur = null; },
  sfx(n, o) { const s = play('s_' + n, 's', o); return s; },
  loop(n, o = {}) { const s = play('s_' + n, 's', { ...o, loop: true }); return { stop: (d = .3) => fade(s, d), vol: v => s && s.g.gain.setTargetAtTime(v, ctx.currentTime, .08), rate: v => s && s.playbackRate.setTargetAtTime(v, ctx.currentTime, .08) }; },
  voice(n, o) { if (voice?.s) try { voice.s.stop(); } catch { } const s = play('v_' + n, 'v', o); const d = buf['v_' + n]?.duration ?? 1.5; voice = { n, s, t: ctx.currentTime, d }; const g = bus.m.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.16, t, .05); g.setTargetAtTime(.34, t + d, .25); return d; },
  dur: n => buf['v_' + n]?.duration ?? 1.5,
  /** mouth opening 0..1 for the line being spoken */
  mouth() { if (!voice) return 0; const i = Math.floor((ctx.currentTime - voice.t) * 30), e = env['v_' + voice.n]; return e && e[i] !== undefined ? Math.min(1, Math.max(0, e[i] - .06) * 1.7) : 0; },
  resume: () => ctx.resume(), pause: p => p ? ctx.suspend() : ctx.resume(),
};
