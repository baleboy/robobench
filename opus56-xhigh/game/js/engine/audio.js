// WebAudio mixer: looped score with crossfades, one-shot effects, voice with ducking and mouth-flap data.
import { T } from './core.js';
const MUS = { title: 32.23879818594104, launch: 51.2, crisis: 16.55172335600907, battle: 42.0, final: 26.842108843537414 }, ONE = ['ending', 'card', 'eyecatch'];
const SFX = 'move ok back step servo clang hit guard boom boom2 beam beam2 rocket jet jetloop slideloop charge eye slash whoosh thunder zap dock alarm gem gem2 henshin splash hurt roar screech power heal fail'.split(' ');
class Audio {
  constructor() { this.buf = {}; this.voice = {}; this.cur = null; this.loops = {}; this.vol = { m: .6, s: .56, v: .74 }; this.speak = null; this.muted = false; }
  async load(prog) {
    this.voice = await (await fetch('assets/audio/voice.json')).json(); this.raw = {}; const L = []; for (const k in MUS) L.push('m_' + k); for (const k of ONE) L.push('m_' + k); for (const k of SFX) L.push('s_' + k); for (const k in this.voice) L.push('v_' + k);
    let n = 0; await Promise.all(L.map(async (k) => { try { this.raw[k] = await (await fetch(`assets/audio/${k}.m4a`)).arrayBuffer(); } catch (e) { console.warn('audio', k, e); } prog?.(++n / L.length); }));
    // OfflineAudioContext decodes without a user gesture
    const off = new OfflineAudioContext(2, 44100, 44100); await Promise.all(Object.keys(this.raw).map(async (k) => { try { this.buf[k] = await off.decodeAudioData(this.raw[k]); } catch (e) { console.warn('decode', k, e); } })); this.raw = null;
  }
  start() { if (this.c) { this.c.resume(); return; } const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .2; this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 1;
    // Limiter, then a soft-clip curve: many explosions at once must never crackle.
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .09;
    const pre = c.createGain(), clip = c.createWaveShaper(), cv = new Float32Array(2049); pre.gain.value = .5;
    for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); } clip.curve = cv;
    comp.connect(lim); lim.connect(pre); pre.connect(clip); clip.connect(this.master); this.master.connect(c.destination);
    for (const k of ['m', 's', 'v']) { this[k + 'g'] = c.createGain(); this[k + 'g'].gain.value = this.vol[k]; this[k + 'g'].connect(comp); } c.resume(); }
  mute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 1; return this.muted; }
  music(name, fade = .5, o = {}) {
    if (!this.c) return; if (this.cur?.name === name) return; const now = this.c.currentTime; if (this.cur) { const g = this.cur.g; g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + fade); this.cur.s.stop(now + fade + .05); this.cur = null; } if (!name) return;
    const b = this.buf['m_' + name]; if (!b) return; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; const loop = MUS[name]; let off = 0; if (loop) { s.loop = true; s.loopStart = .5; s.loopEnd = .5 + loop; off = .5 + (o.at || 0); } g.gain.setValueAtTime(o.fadeIn ? 0 : 1, now); if (o.fadeIn) g.gain.linearRampToValueAtTime(1, now + o.fadeIn); s.connect(g); g.connect(this.mg); s.start(now, off); this.cur = { name, s, g };
  }
  sfx(name, v = 1, rate = 1, delay = 0) { if (!this.c || T.skip) return; const b = this.buf['s_' + name]; if (!b) return; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() - .5) * .04); g.gain.value = v; s.connect(g); g.connect(this.sg); s.start(this.c.currentTime + delay); return s; }
  loop(name, on, v = .6) { if (!this.c) return; const L = this.loops[name]; if (on && !L) { const b = this.buf['s_' + name]; if (!b) return; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.linearRampToValueAtTime(v, this.c.currentTime + .25); s.connect(g); g.connect(this.sg); s.start(); this.loops[name] = { s, g }; } else if (!on && L) { L.g.gain.setTargetAtTime(0, this.c.currentTime, .12); L.s.stop(this.c.currentTime + .6); delete this.loops[name]; } else if (on) L.g.gain.setTargetAtTime(v, this.c.currentTime, .1); }
  loopRate(name, r) { const L = this.loops[name]; if (L) L.s.playbackRate.setTargetAtTime(r, this.c.currentTime, .1); }
  say(id) { const v = this.voice[id]; if (!v) return { d: 1.5, en: id }; this.speak = { v, t0: T.now, id }; if (this.c && !T.skip) { this.vs?.stop?.(); const b = this.buf['v_' + id]; if (b) { const s = this.c.createBufferSource(); s.buffer = b; s.connect(this.vg); s.start(); this.vs = s; const n = this.c.currentTime, g = this.mg.gain; g.cancelScheduledValues(n); g.setTargetAtTime(this.vol.m * .68, n, .06); g.setTargetAtTime(this.vol.m, n + v.d, .25); } } return v; }
  mouth() { const s = this.speak; if (!s) return 0; const i = Math.floor((T.now - s.t0 - .04) * 12); return i < 0 || i >= s.v.m.length ? 0 : s.v.m[i]; }
}
export const audio = new Audio();
