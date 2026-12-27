// Sound: recorded voices, synthesised 1970s effects and the rendered score.
import { SONGS } from './music.js';

const SR = 44100;
const SF_RANGE = {
  brass_section: [43, 82], trumpet: [55, 88], french_horn: [41, 74], trombone: [36, 69], string_ensemble_1: [36, 90],
  electric_bass_finger: [28, 55], timpani: [36, 54], tubular_bells: [60, 84], choir_aahs: [48, 81], glockenspiel: [72, 99],
};
const INS_GAIN = {
  brass_section: .7, trumpet: .55, french_horn: .75, trombone: .65, string_ensemble_1: .6, electric_bass_finger: 1.0,
  timpani: .95, tubular_bells: .5, choir_aahs: .55, glockenspiel: .5,
};

// ---------------------------------------------------------------- synth helpers
let nseed = 22222;
const noise = () => { nseed = (nseed * 48271) % 2147483647; return nseed / 1073741823.5 - 1; };
const sin = f => Math.sin(f);
const TAU = Math.PI * 2;
function make(dur, fn) {
  const n = Math.floor(dur * SR), a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = fn(i / SR, i);
  return a;
}
/** state-variable filter with a time-varying cutoff */
function svf(src, cutoff, q = .7, mode = 'lp') {
  let low = 0, band = 0;
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) {
    const f = 2 * Math.sin(Math.PI * Math.min(cutoff(i / SR), SR / 6) / SR);
    low += f * band;
    const high = src[i] - low - q * band;
    band += f * high;
    out[i] = mode === 'lp' ? low : mode === 'bp' ? band : high;
  }
  return out;
}
const env = (t, a, d) => Math.min(1, t / a) * Math.exp(-t / d);
function mix(...parts) {
  const n = Math.max(...parts.map(p => p[0].length));
  const out = new Float32Array(n);
  for (const [a, g] of parts) for (let i = 0; i < a.length; i++) out[i] += a[i] * g;
  return out;
}
function norm(a, peak = .9) {
  let m = 0; for (const v of a) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < a.length; i++) a[i] *= peak / m;
  // tiny fades to avoid clicks
  for (let i = 0; i < 100 && i < a.length; i++) { a[i] *= i / 100; a[a.length - 1 - i] *= i / 100; }
  return a;
}
function seamless(a, fade = .1) {
  const f = Math.floor(fade * SR), out = a.slice(0, a.length - f);
  for (let i = 0; i < f; i++) out[i] = out[i] * (i / f) + a[a.length - f + i] * (1 - i / f);
  return out;
}

function synthSfx() {
  const S = {};
  const white = d => make(d, noise);
  const boom = (dur, k) => norm(mix(
    [svf(make(dur, t => noise() * env(t, .004, dur * .22)), t => 2600 * Math.exp(-t * 3 / k) + 90, 1.1), 1],
    [make(dur, t => sin(TAU * (62 * t - 14 * t * t / dur)) * env(t, .005, dur * .25)), .9],
    [svf(make(dur, t => (noise() > .985 ? noise() * 6 : 0) * env(t, .05, dur * .3)), () => 1800, .6), .5],
  ).map(v => Math.tanh(v * 2.2)));
  S.boom = boom(1.8, 1);
  S.bigboom = boom(4.2, 2.2);
  S.punch = norm(mix(
    [make(.5, t => sin(TAU * (170 * t - 190 * t * t)) * env(t, .002, .11)), 1],
    [svf(make(.5, t => noise() * env(t, .001, .04)), () => 3200, .9), .9],
    [make(.5, t => (sin(TAU * 331 * t) + sin(TAU * 797 * t) * .6) * env(t, .001, .09)), .3],
  ).map(v => Math.tanh(v * 2)));
  S.clank = norm(make(1.1, t => [[293, 1], [811, .7], [1283, .5], [2093, .35], [3319, .2]].reduce((s, [f, g], i) => s + sin(TAU * f * t + i) * g * Math.exp(-t * (3 + i * 2)), 0) + noise() * Math.exp(-t * 60)), .7);
  S.beam = norm(mix(
    [make(1.7, t => {
      const f = 420 + 380 * Math.min(1, t * 3) + 60 * sin(TAU * 22 * t);
      const p = f * t + 1.8 * sin(TAU * 22 * t);
      return ((p % 1) * 2 - 1) * .4 + sin(TAU * p * 2.01) * .5 + sin(TAU * p * .5) * .3;
    }), 1],
    [svf(white(1.7), t => 900 + 2600 * Math.min(1, t * 2), .25, 'bp'), .25],
  ).map((v, i) => v * Math.min(1, i / SR / .04) * Math.min(1, (1.7 - i / SR) / .5)), .8);
  S.thunder = norm(mix(
    [make(1.9, t => (noise() > .96 - .02 * sin(t * 60) ? noise() * 3 : noise() * .25) * env(t, .002, .6) * (.55 + .45 * Math.sign(sin(TAU * 31 * t)))), 1],
    [make(1.9, t => (sin(TAU * 90 * t + 7 * sin(TAU * 47 * t)) > 0 ? 1 : -1) * env(t, .01, .5)), .45],
    [svf(white(1.9), t => 300 * Math.exp(-t) + 60, .8), 2.0],
  ).map(v => Math.tanh(v)), .92);
  S.rocket = norm(mix(
    [svf(white(2.0), t => 300 + 2400 * t, .5, 'bp'), 1],
    [make(2.0, t => (((55 + 40 * t) * t) % 1 * 2 - 1) * .5), .45],
  ).map((v, i) => v * Math.min(1, i / SR / .05) * Math.min(1, (2 - i / SR) / .7)), .85);
  S.whoosh = norm(svf(make(.7, t => noise() * Math.pow(sin(Math.PI * Math.min(1, t / .7)), 2)), t => 500 + 3800 * Math.pow(sin(Math.PI * t / .7), 2), .45, 'bp'), .7);
  S.shing = norm(mix(
    [make(1.3, t => [[2637, 1], [3951, .6], [5274, .45], [6645, .3]].reduce((s, [f, g], i) => s + sin(TAU * f * t * (1 + .002 * sin(TAU * 9 * t))) * g * Math.exp(-t * (3 + i)), 0)), 1],
    [svf(make(1.3, t => noise() * env(t, .02, .1)), t => 3000 + t * 14000, .4, 'hp'), .7],
  ), .65);
  S.slash = norm(mix(
    [svf(make(.6, t => noise() * env(t, .03, .1)), t => 1200 + 9000 * t, .3, 'bp'), 1],
    [make(.6, t => sin(TAU * (3200 * t - 1800 * t * t)) * env(t, .005, .12)), .4],
    [make(.6, t => sin(TAU * 80 * t) * env(Math.max(0, t - .05), .002, .1) * (t > .05 ? 1 : 0)), .9],
  ).map(v => Math.tanh(v * 1.8)), .85);
  S.roar = norm(svf(mix(
    [make(1.9, t => {
      const f = 85 + 60 * sin(Math.PI * Math.min(1, t / 1.2)) - 25 * t + 7 * sin(TAU * 31 * t);
      const p = f * t;
      return ((p % 1) * 2 - 1) + ((p * 1.51 % 1) * 2 - 1) * .7;
    }), 1],
    [white(1.9), .7],
  ).map((v, i) => Math.tanh(v * 2.5) * Math.min(1, i / SR / .12) * Math.min(1, (1.9 - i / SR) / .5)), t => 500 + 900 * sin(Math.PI * Math.min(1, t / 1.5)), .3), .95);
  S.alarm = norm(make(2.4, t => {
    const f = Math.floor(t / .3) % 2 ? 622 : 830;
    return (sin(TAU * f * t) > 0 ? .7 : -.7) * .6 + sin(TAU * f * 2 * t) * .2;
  }), .4);
  S.laser = norm(make(.45, t => (sin(TAU * (1900 * t - 1500 * t * t) + 3 * sin(TAU * 60 * t)) > 0 ? 1 : -1) * env(t, .002, .12)), .35);
  S.lock = norm(make(.5, t => (t < .09 || (t > .14 && t < .23) || (t > .28 && t < .5)) ? sin(TAU * 1760 * t) * .8 + sin(TAU * 3520 * t) * .2 : 0), .4);
  S.tick = norm(make(.08, t => sin(TAU * 1500 * t) * env(t, .001, .02)), .35);
  S.blip = norm(make(.09, t => (sin(TAU * 880 * t) > 0 ? 1 : -1) * env(t, .002, .03)), .22);
  S.select = norm(make(.3, t => sin(TAU * (t < .08 ? 988 : 1480) * t) * env(t, .002, .12) + sin(TAU * (t < .08 ? 1976 : 2960) * t) * .25 * env(t, .002, .08)), .4);
  S.cancel = norm(make(.2, t => sin(TAU * (t < .07 ? 660 : 440) * t) * env(t, .002, .08)), .3);
  S.deny = norm(make(.25, t => (sin(TAU * 130 * t) > 0 ? 1 : -1) * env(t, .002, .12)), .3);
  S.star = norm(make(.55, t => { const f = [1319, 1760, 2637][Math.min(2, Math.floor(t / .06))]; return (sin(TAU * f * t) + sin(TAU * f * 2.01 * t) * .3) * Math.exp(-t * 6); }), .4);
  S.sparkle = norm(make(1.8, t => { const k = Math.floor(t * 22); const f = 880 * Math.pow(2, ((k * 5) % 24) / 12 + Math.floor(k / 14)); return sin(TAU * f * t) * (1 - ((t * 22) % 1)) * Math.min(1, (1.8 - t) / .5); }), .45);
  S.charge = norm(mix(
    [make(1.6, t => { const f = 110 + 700 * Math.pow(t / 1.6, 2); return sin(TAU * f * t + 2 * sin(TAU * f * .5 * t)) * (.3 + .7 * t / 1.6) * (.7 + .3 * Math.sign(sin(TAU * (8 + 22 * t) * t))); }), 1],
    [svf(white(1.6), t => 200 + 3000 * t, .3, 'bp'), .2],
  ), .6);
  S.gauge = norm(make(.14, t => sin(TAU * 660 * t + sin(TAU * 40 * t)) * env(t, .002, .06)), .3);
  S.splash = norm(svf(make(2.6, t => noise() * env(t, .2, .9) * (1 + .5 * sin(TAU * 13 * t))), t => 2600 * Math.exp(-t * .8) + 250, .8), .8);
  S.metal = norm(mix([S.clank, 1], [svf(make(1.1, t => noise() * env(t, .002, .18)), () => 700, .6), 1.6]), .8);
  S.gate = norm(mix(
    [svf(make(2.4, t => noise() * (t < 2.1 ? 1 : 0)), () => 220, .5), 2.5],
    [make(2.4, t => sin(TAU * 47 * t) * (t < 2.1 ? .5 : 0)), .7],
    [make(2.4, t => t > 2.05 ? (sin(TAU * 180 * t) + sin(TAU * 437 * t)) * Math.exp(-(t - 2.05) * 12) : 0), .9],
  ), .7);
  S.tvon = norm(make(.8, t => noise() * Math.exp(-t * 25) + sin(TAU * (80 + 3000 * t) * t) * .25 * Math.exp(-t * 7) + sin(TAU * 7800 * t) * .06 * Math.exp(-t * 2)), .5);
  S.heart = norm(make(.8, t => sin(TAU * 55 * t) * (env(t, .01, .07) + (t > .24 ? env(t - .24, .01, .07) * .7 : 0))), .9);
  S.impact = norm(mix([S.punch, 1], [S.clank, .6], [make(.9, t => sin(TAU * 45 * t) * env(t, .003, .3)), 1]), .95);
  // loops
  S.engine = seamless(norm(mix(
    [svf(white(2.2), t => 800 + 120 * sin(TAU * 2 * t), .7), 1.6],
    [make(2.2, t => ((73 * t % 1) * 2 - 1) * .5 + ((73.7 * t % 1) * 2 - 1) * .4), .35],
    [make(2.2, t => sin(TAU * 1180 * t) * .12), .5],
  ), .6));
  S.slide = seamless(norm(mix(
    [svf(white(2.2), t => 500 + 250 * sin(TAU * 3 * t), .6, 'bp'), 1],
    [make(2.2, t => sin(TAU * 60 * t) * (.6 + .4 * Math.sign(sin(TAU * 9 * t)))), .5],
  ), .55));
  S.sizzle = seamless(norm(svf(make(1.6, t => noise() * (.6 + .4 * sin(TAU * 19 * t))), () => 1600, .3, 'bp'), .5));
  return S;
}

export class AudioMan {
  constructor() {
    this.ctx = new AudioContext({ sampleRate: SR });
    this.muted = false;
    this.buf = {};
    this.voiceBuf = {};
    this.songBuf = {};
    this.samples = {};
    this.lines = {};
    this.current = null;
  }
  async load(progress = () => {}) {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .005; comp.release.value = .2;
    this.master.connect(comp).connect(ctx.destination);
    this.bus = {};
    for (const [k, v] of [['music', .78], ['sfx', .58], ['voice', 1.05]]) {
      const g = ctx.createGain(); g.gain.value = v; g.connect(this.master); this.bus[k] = g;
    }
    this.duck = ctx.createGain(); this.duck.connect(this.bus.music);
    // slap echo for the battle cries
    this.echo = ctx.createGain();
    const d = ctx.createDelay(1); d.delayTime.value = .135;
    const fb = ctx.createGain(); fb.gain.value = .32;
    const wet = ctx.createGain(); wet.gain.value = .34;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    this.echo.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(this.bus.voice);

    for (const [k, a] of Object.entries(synthSfx())) {
      const b = ctx.createBuffer(1, a.length, SR);
      b.copyToChannel(a, 0);
      this.buf[k] = b;
    }
    progress(.2);
    const get = async url => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(url);
      return ctx.decodeAudioData(await r.arrayBuffer());
    };
    this.lines = await (await fetch('assets/voice/lines.json')).json();
    const jobs = [];
    for (const id of Object.keys(this.lines)) jobs.push(get(`assets/voice/${id}.m4a`).then(b => this.voiceBuf[id] = b));
    for (const [ins, [lo, hi]] of Object.entries(SF_RANGE)) {
      this.samples[ins] = {};
      for (let m = lo; m <= hi; m += 3) jobs.push(get(`assets/sf/${ins}/${m}.mp3`).then(b => this.samples[ins][m] = b));
    }
    let done = 0;
    await Promise.all(jobs.map(j => j.then(() => progress(.2 + .5 * (++done / jobs.length)))));
    let i = 0;
    const names = Object.keys(SONGS);
    for (const name of names) {
      this.songBuf[name] = await this.renderSong(SONGS[name]());
      progress(.7 + .3 * (++i / names.length));
    }
  }

  async renderSong(song) {
    const tail = 2.2;
    const off = new OfflineAudioContext(2, Math.ceil((song.length + tail) * SR), SR);
    const out = off.createGain(); out.gain.value = .5;
    const comp = off.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 3.5; comp.knee.value = 8; comp.attack.value = .008; comp.release.value = .18;
    out.connect(comp).connect(off.destination);
    // small hall
    const conv = off.createConvolver();
    const ir = off.createBuffer(2, SR * 1.7, SR);
    for (let c = 0; c < 2; c++) {
      const a = ir.getChannelData(c);
      for (let i = 0; i < a.length; i++) a[i] = noise() * Math.exp(-i / SR * 4.2) * (i < 200 ? i / 200 : 1);
    }
    conv.buffer = ir;
    const wet = off.createGain(); wet.gain.value = .2;
    conv.connect(wet).connect(out);
    const dry = off.createGain(); dry.connect(out); dry.connect(conv);

    const drums = drumKit();
    const db = {};
    for (const [k, a] of Object.entries(drums)) { const b = off.createBuffer(1, a.length, SR); b.copyToChannel(a, 0); db[k] = b; }

    for (const e of song.ev) {
      const src = off.createBufferSource(), g = off.createGain();
      if (e.drum) {
        src.buffer = db[e.drum];
        g.gain.value = e.vel * ({ kick: .95, snare: .55, hat: .2, crash: .4, tom: .65 })[e.drum];
        src.connect(g).connect(dry);
        src.start(e.at);
        continue;
      }
      const bank = this.samples[e.ins];
      let best = null;
      for (const k in bank) if (best === null || Math.abs(k - e.m) < Math.abs(best - e.m)) best = +k;
      src.buffer = bank[best];
      src.playbackRate.value = Math.pow(2, (e.m - best) / 12);
      const peak = e.vel * INS_GAIN[e.ins];
      const rel = e.ins === 'tubular_bells' || e.ins === 'glockenspiel' || e.ins === 'timpani' ? .6 : .11;
      g.gain.setValueAtTime(0, e.at);
      g.gain.linearRampToValueAtTime(peak, e.at + (e.ins === 'string_ensemble_1' && e.dur > .5 ? .09 : .012));
      g.gain.setValueAtTime(peak, e.at + e.dur);
      g.gain.linearRampToValueAtTime(0, e.at + e.dur + rel);
      const pan = off.createStereoPanner(); pan.pan.value = e.pan || 0;
      src.connect(g).connect(pan).connect(dry);
      src.start(e.at);
      src.stop(e.at + e.dur + rel + .02);
    }
    for (const v of song.voices) {
      const src = off.createBufferSource(), g = off.createGain();
      src.buffer = this.voiceBuf[v.id]; g.gain.value = v.gain;
      src.connect(g).connect(dry);
      src.start(v.at);
    }
    const buf = await off.startRendering();
    // fold the reverb tail back onto the loop start so repeats are seamless
    const loopStart = song.loopStart || 0, end = song.length;
    for (let c = 0; c < 2; c++) {
      const a = buf.getChannelData(c);
      const s0 = Math.floor(loopStart * SR), s1 = Math.floor(end * SR);
      for (let i = 0; s1 + i < a.length && s0 + i < s1; i++) a[s0 + i] += a[s1 + i] * (1 - i / (a.length - s1));
    }
    return { buf, loopStart, loopEnd: end };
  }

  resume() { return this.ctx.resume(); }
  toggleMute() {
    this.muted = !this.muted;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, .03);
  }

  music(name, o = {}) {
    if (this.current && this.current.name === name && !o.restart) return;
    this.stopMusic(o.fade ?? .5);
    const s = this.songBuf[name];
    if (!s) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = s.buf;
    src.loop = o.loop ?? true;
    src.loopStart = s.loopStart; src.loopEnd = s.loopEnd;
    g.gain.value = o.gain ?? 1;
    src.connect(g).connect(this.duck);
    src.start();
    this.current = { name, src, g };
  }
  stopMusic(fade = .5) {
    const c = this.current;
    if (!c) return;
    this.current = null;
    const t = this.ctx.currentTime;
    c.g.gain.setValueAtTime(c.g.gain.value, t);
    c.g.gain.linearRampToValueAtTime(0, t + fade + .01);
    c.src.stop(t + fade + .05);
  }

  sfx(name, o = {}) {
    const b = this.buf[name];
    if (!b) return null;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = b;
    src.playbackRate.value = o.rate ?? 1;
    src.loop = !!o.loop;
    const t = this.ctx.currentTime + (o.delay || 0);
    g.gain.value = o.gain ?? 1;
    if (o.fadeIn) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain ?? 1, t + o.fadeIn); }
    src.connect(g).connect(this.bus.sfx);
    src.start(t);
    return {
      src, g,
      stop: (fade = .25) => {
        const n = this.ctx.currentTime;
        g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + fade);
        src.stop(n + fade + .02);
      },
    };
  }

  /** speak a line; returns its length in seconds */
  voice(id, o = {}) {
    const b = this.voiceBuf[id];
    if (!b) return 0;
    const who = this.lines[id].who;
    if (this.speaking && this.speaking.who === who) { try { this.speaking.src.stop(); } catch { /* already ended */ } }
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = b;
    g.gain.value = o.gain ?? (who === 'ren' ? 1 : .95);
    src.connect(g);
    g.connect(this.bus.voice);
    const shout = o.echo ?? /^(r_(tou|change|ignite|hawk|in|hero|knuckle|thunder|blaze|boomer|sword|final|counter|charge|take)|n_)/.test(id);
    if (shout) g.connect(this.echo);
    const t = this.ctx.currentTime + (o.delay || 0);
    src.start(t);
    this.speaking = { src, who };
    const d = this.duck.gain;
    d.cancelScheduledValues(t);
    d.setValueAtTime(d.value, this.ctx.currentTime);
    d.linearRampToValueAtTime(.45, t + .08);
    d.setValueAtTime(.45, t + b.duration);
    d.linearRampToValueAtTime(1, t + b.duration + .4);
    return b.duration;
  }
}

function drumKit() {
  const kick = norm(make(.35, t => sin(TAU * (48 * t + 3.2 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 11) + noise() * Math.exp(-t * 200) * .3), .95);
  const snare = norm(mix(
    [svf(make(.3, t => noise() * env(t, .001, .07)), () => 2400, .7, 'bp'), 1.4],
    [make(.3, t => (sin(TAU * 185 * t) + sin(TAU * 330 * t) * .5) * env(t, .001, .05)), .7],
  ), .85);
  const hat = norm(svf(make(.08, t => noise() * env(t, .001, .018)), () => 7200, .5, 'hp'), .7);
  const crash = norm(mix(
    [svf(make(2.0, t => noise() * env(t, .003, .55)), () => 6500, .6, 'hp'), 1],
    [make(2.0, t => (sin(TAU * 3170 * t) + sin(TAU * 4429 * t) + sin(TAU * 5791 * t)) * Math.exp(-t * 3)), .08],
  ), .8);
  const tom = norm(make(.45, t => sin(TAU * (105 * t + 2 * (1 - Math.exp(-t * 14)))) * Math.exp(-t * 8) + noise() * Math.exp(-t * 90) * .25), .9);
  return { kick, snare, hat, crash, tom };
}
