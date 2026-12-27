// All audio is synthesised: a small step sequencer for the score + procedural SFX.
let ctx = null, master, musicBus, sfxBus, revSend, noiseBuf;
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => { if (typeof n === 'number') return n; const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return 12 * (parseInt(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export const audio = {
  ready: false, muted: false,
  init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = 0.85;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.42; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    // noise
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // cheap plate reverb
    const len = ctx.sampleRate * 1.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < len; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    revSend = ctx.createGain(); revSend.gain.value = 0.22; revSend.connect(conv); conv.connect(master);
    musicBus.connect(revSend);
    this.ready = true;
    setInterval(() => music._pump(), 40);
  },
  get ctx() { return ctx; },
};

// ------------------------------------------------------------ primitives
function env(g, t, a, peak, d, sus = 0) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(sus, 0.0001), t + a + d);
}
function tone(o) {
  const t = o.t ?? ctx.currentTime, dur = o.dur ?? 0.2;
  const osc = ctx.createOscillator(); osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.f0, t);
  if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(o.f1, 1), t + (o.sweep ?? dur));
  const g = ctx.createGain(); env(g, t, o.a ?? 0.005, o.vol ?? 0.3, dur);
  let node = osc;
  if (o.lfo) { const l = ctx.createOscillator(); l.frequency.value = o.lfo; const lg = ctx.createGain(); lg.gain.value = o.lfoAmt ?? 30; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.1); }
  if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lp1) f.frequency.exponentialRampToValueAtTime(o.lp1, t + dur); node.connect(f); node = f; }
  node.connect(g); g.connect(o.dest || sfxBus);
  if (o.rev) g.connect(revSend);
  osc.start(t); osc.stop(t + dur + 0.1);
}
function noise(o) {
  const t = o.t ?? ctx.currentTime, dur = o.dur ?? 0.3;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = o.type || 'lowpass'; f.Q.value = o.q ?? 0.8;
  f.frequency.setValueAtTime(o.f0 ?? 2000, t);
  if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(o.f1, 10), t + (o.sweep ?? dur));
  const g = ctx.createGain(); env(g, t, o.a ?? 0.004, o.vol ?? 0.3, dur);
  src.connect(f); f.connect(g); g.connect(o.dest || sfxBus);
  if (o.rev) g.connect(revSend);
  src.start(t, Math.random()); src.stop(t + dur + 0.1);
}
function clang(t, f = 520, vol = 0.3, dur = 0.5) {
  for (const [m, v] of [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.9, 0.2]]) tone({ t, type: 'square', f0: f * m, dur: dur / Math.sqrt(m), vol: vol * v * 0.5, lp: 6000 });
}

// ------------------------------------------------------------ SFX
const S = {
  blip: (t) => { tone({ t, type: 'square', f0: 880, f1: 1320, dur: 0.08, vol: 0.12 }); },
  type: (t) => { tone({ t, type: 'square', f0: 1500, dur: 0.02, vol: 0.035 }); },
  move: (t) => { tone({ t, type: 'square', f0: 700, dur: 0.05, vol: 0.12 }); },
  confirm: (t) => { tone({ t, type: 'square', f0: 880, dur: 0.07, vol: 0.14 }); tone({ t: t + 0.07, type: 'square', f0: 1320, dur: 0.14, vol: 0.14 }); },
  confirmBig: (t) => { [0, 4, 7, 12].forEach((s, i) => tone({ t: t + i * 0.05, type: 'sawtooth', f0: hz(69 + s), dur: 0.3, vol: 0.14, lp: 3000 })); noise({ t, dur: 0.5, f0: 800, f1: 8000, vol: 0.12, type: 'bandpass' }); },
  deny: (t) => { tone({ t, type: 'sawtooth', f0: 160, dur: 0.16, vol: 0.2, lp: 900 }); },
  back: (t) => { tone({ t, type: 'square', f0: 520, f1: 330, dur: 0.1, vol: 0.12 }); },
  banner: (t) => { noise({ t, dur: 0.28, f0: 400, f1: 6000, vol: 0.25, type: 'bandpass', q: 1.5 }); tone({ t: t + 0.12, f0: 140, f1: 50, dur: 0.35, vol: 0.5 }); },
  whoosh: (t) => { noise({ t, dur: 0.5, f0: 300, f1: 5000, vol: 0.3, type: 'bandpass', q: 1.2, a: 0.1 }); },
  shout: (t) => {
    // brass stab + cymbal + riser
    for (const m of [50, 57, 62, 66, 69]) for (const dt of [-6, 6]) { const o = { t, type: 'sawtooth', f0: hz(m) * Math.pow(2, dt / 1200), dur: 0.9, vol: 0.085, lp: 900, lp1: 3200, a: 0.02, rev: true }; tone(o); }
    noise({ t, dur: 1.2, f0: 9000, vol: 0.14, type: 'highpass', rev: true });
    noise({ t, dur: 0.35, f0: 500, f1: 7000, vol: 0.2, type: 'bandpass', q: 2 });
    tone({ t, f0: 110, f1: 45, dur: 0.5, vol: 0.5 });
  },
  evilSting: (t) => {
    for (const m of [36, 42, 48, 54]) tone({ t, type: 'sawtooth', f0: hz(m), dur: 1.1, vol: 0.13, lp: 500, lp1: 1800, a: 0.03, rev: true });
    tone({ t, f0: 70, f1: 35, dur: 0.9, vol: 0.5 });
    noise({ t, dur: 0.8, f0: 200, f1: 1200, vol: 0.2 });
  },
  rocket: (t) => { noise({ t, dur: 1.2, f0: 300, f1: 3500, vol: 0.4, a: 0.05, q: 1 }); tone({ t, type: 'sawtooth', f0: 90, f1: 400, dur: 1.0, vol: 0.16, lp: 1200 }); noise({ t, dur: 0.25, f0: 2500, vol: 0.4, type: 'bandpass' }); },
  laser: (t) => { tone({ t, type: 'square', f0: 1900, f1: 500, dur: 0.9, vol: 0.14, lfo: 34, lfoAmt: 260, lp: 5000 }); tone({ t, type: 'sawtooth', f0: 950, f1: 250, dur: 0.9, vol: 0.1, lfo: 34, lfoAmt: 130 }); },
  beam: (t) => {
    tone({ t, type: 'sawtooth', f0: 220, f1: 330, dur: 1.9, vol: 0.2, lfo: 22, lfoAmt: 50, lp: 2400, a: 0.05 });
    tone({ t, type: 'square', f0: 1320, f1: 880, dur: 1.9, vol: 0.07, lfo: 28, lfoAmt: 300, a: 0.05 });
    noise({ t, dur: 1.9, f0: 1800, vol: 0.2, type: 'bandpass', q: 0.6, a: 0.05 });
  },
  hit: (t) => { noise({ t, dur: 0.3, f0: 3000, f1: 300, vol: 0.55 }); clang(t, 320, 0.4, 0.5); tone({ t, f0: 160, f1: 40, dur: 0.3, vol: 0.6 }); },
  heavy: (t) => { noise({ t, dur: 0.6, f0: 1800, f1: 80, vol: 0.7 }); tone({ t, f0: 120, f1: 28, dur: 0.6, vol: 0.8 }); clang(t, 210, 0.35, 0.7); },
  explode: (t) => { noise({ t, dur: 1.6, f0: 2600, f1: 60, vol: 0.8, rev: true }); tone({ t, f0: 110, f1: 24, dur: 1.2, vol: 0.9 }); noise({ t: t + 0.05, dur: 0.4, f0: 6000, vol: 0.3, type: 'highpass' }); },
  bigExplode: (t) => {
    for (let i = 0; i < 4; i++) { noise({ t: t + i * 0.22, dur: 2.6, f0: 2400 - i * 300, f1: 40, vol: 0.7, rev: true }); tone({ t: t + i * 0.22, f0: 100 - i * 10, f1: 20, dur: 1.8, vol: 0.8 }); }
    noise({ t, dur: 3.5, f0: 300, f1: 60, vol: 0.5, rev: true });
  },
  slash: (t) => { noise({ t, dur: 0.22, f0: 1500, f1: 11000, vol: 0.4, type: 'bandpass', q: 3 }); tone({ t: t + 0.03, f0: 3200, dur: 0.8, vol: 0.1, rev: true }); tone({ t: t + 0.03, f0: 4810, dur: 0.6, vol: 0.06, rev: true }); },
  thunder: (t) => { noise({ t, dur: 0.12, f0: 6000, vol: 0.7, type: 'highpass' }); noise({ t: t + 0.03, dur: 2.0, f0: 1200, f1: 70, vol: 0.75, rev: true }); tone({ t, f0: 70, f1: 30, dur: 1.4, vol: 0.6 }); },
  step: (t) => { tone({ t, f0: 90, f1: 30, dur: 0.4, vol: 0.8 }); noise({ t, dur: 0.35, f0: 700, f1: 80, vol: 0.5 }); clang(t, 150, 0.15, 0.3); },
  alarm: (t) => { for (let i = 0; i < 4; i++) { tone({ t: t + i * 0.5, type: 'sawtooth', f0: 520, dur: 0.24, vol: 0.14, lp: 2200 }); tone({ t: t + i * 0.5 + 0.25, type: 'sawtooth', f0: 390, dur: 0.24, vol: 0.14, lp: 2200 }); } },
  ring: (t) => { tone({ t, f0: 1318, dur: 0.25, vol: 0.2 }); tone({ t: t + 0.06, f0: 1976, dur: 0.35, vol: 0.2, rev: true }); },
  ringBig: (t) => { [0, 4, 7, 12, 16].forEach((s, i) => tone({ t: t + i * 0.045, f0: hz(76 + s), dur: 0.4, vol: 0.16, rev: true })); },
  hurt: (t) => { noise({ t, dur: 0.4, f0: 2500, f1: 200, vol: 0.5 }); tone({ t, type: 'sawtooth', f0: 400, f1: 80, dur: 0.4, vol: 0.25, lp: 1500 }); },
  charge: (t) => { for (let i = 0; i < 10; i++) tone({ t: t + i * 0.07, type: 'sawtooth', f0: hz(52 + i * 2), dur: 0.14, vol: 0.12, lp: 2500 }); noise({ t, dur: 0.9, f0: 400, f1: 6000, vol: 0.18, type: 'bandpass', a: 0.6 }); },
  good: (t) => { [0, 7, 12].forEach((s, i) => tone({ t: t + i * 0.06, type: 'square', f0: hz(72 + s), dur: 0.18, vol: 0.14 })); },
  bad: (t) => { tone({ t, type: 'sawtooth', f0: 220, f1: 110, dur: 0.35, vol: 0.2, lp: 1000 }); },
  mash: (t) => { tone({ t, type: 'square', f0: 300 + Math.random() * 200, dur: 0.05, vol: 0.12 }); },
  saw: (t) => { tone({ t, type: 'sawtooth', f0: 180, f1: 520, dur: 1.3, vol: 0.2, lfo: 60, lfoAmt: 80, lp: 3000, a: 0.2 }); noise({ t, dur: 1.3, f0: 5000, vol: 0.12, type: 'bandpass', q: 4, a: 0.2 }); },
  chain: (t) => { for (let i = 0; i < 9; i++) clang(t + i * 0.07, 700 + Math.random() * 600, 0.14, 0.15); },
  dock: (t) => { clang(t, 180, 0.4, 0.6); tone({ t, f0: 80, f1: 40, dur: 0.4, vol: 0.7 }); tone({ t: t + 0.25, type: 'sawtooth', f0: 110, f1: 880, dur: 1.4, vol: 0.14, lp: 3000, a: 0.3 }); },
  eyeOn: (t) => { tone({ t, f0: 1760, dur: 0.6, vol: 0.2, rev: true }); tone({ t, f0: 2637, dur: 0.6, vol: 0.14, rev: true }); noise({ t, dur: 0.3, f0: 8000, vol: 0.1, type: 'highpass' }); },
  powerUp: (t) => { for (let i = 0; i < 14; i++) tone({ t: t + i * 0.055, type: 'square', f0: hz(57 + i * 2 + (i % 2)), dur: 0.12, vol: 0.09 }); tone({ t, type: 'sawtooth', f0: 80, f1: 640, dur: 0.9, vol: 0.14, lp: 2500 }); },
  barrier: (t) => { tone({ t, type: 'square', f0: 240, f1: 1900, dur: 0.5, vol: 0.14, lfo: 40, lfoAmt: 200 }); tone({ t, f0: 2400, dur: 0.6, vol: 0.1, rev: true }); },
  shatter: (t) => { for (let i = 0; i < 12; i++) tone({ t: t + Math.random() * 0.25, f0: 1800 + Math.random() * 3500, dur: 0.25, vol: 0.09, rev: true }); noise({ t, dur: 0.5, f0: 7000, vol: 0.3, type: 'highpass' }); },
  jetBy: (t) => { noise({ t, dur: 1.4, f0: 500, f1: 4000, vol: 0.45, type: 'bandpass', q: 0.9, a: 0.5 }); tone({ t, type: 'sawtooth', f0: 240, f1: 120, dur: 1.4, vol: 0.12, lp: 1200, a: 0.4 }); },
  ignite: (t) => { noise({ t, dur: 2.2, f0: 200, f1: 5000, vol: 0.5, a: 0.3, q: 0.7 }); tone({ t, type: 'sawtooth', f0: 60, f1: 380, dur: 2.0, vol: 0.2, lp: 1500, a: 0.2 }); },
  zap: (t) => { tone({ t, type: 'square', f0: 1400, f1: 300, dur: 0.18, vol: 0.13, lfo: 50, lfoAmt: 200 }); },
  pop: (t) => { noise({ t, dur: 0.25, f0: 3000, f1: 300, vol: 0.4 }); tone({ t, f0: 200, f1: 60, dur: 0.25, vol: 0.5 }); },
  roar: (t) => { tone({ t, type: 'sawtooth', f0: 95, f1: 55, dur: 1.5, vol: 0.3, lfo: 27, lfoAmt: 25, lp: 700, lp1: 1500, a: 0.1 }); noise({ t, dur: 1.5, f0: 500, f1: 1400, vol: 0.3, type: 'bandpass', q: 1.2, a: 0.15 }); },
  hatch: (t) => { noise({ t, dur: 1.8, f0: 150, f1: 400, vol: 0.5, a: 0.2 }); for (let i = 0; i < 6; i++) clang(t + i * 0.3, 120, 0.12, 0.25); },
  kiai: (t) => { tone({ t, type: 'sawtooth', f0: 300, f1: 420, dur: 0.35, vol: 0.1, lp: 1400, lfo: 7, lfoAmt: 12 }); },
};
const loops = {};
export const sfx = {
  play(name, delay = 0) { if (!audio.ready || !S[name]) return; try { S[name](ctx.currentTime + delay + 0.005); } catch (e) { /* ignore */ } },
  // sustained engine-like noise loop
  loop(name, o = {}) {
    if (!audio.ready) return { set() { }, stop() { } };
    this.stopLoop(name);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.value = o.freq ?? 700; f.Q.value = o.q ?? 0.7;
    const g = ctx.createGain(); g.gain.value = 0;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = o.tone ?? 70; const og = ctx.createGain(); og.gain.value = o.toneVol ?? 0.12;
    const lp = ctx.createBiquadFilter(); lp.frequency.value = 500;
    src.connect(f); f.connect(g); osc.connect(lp); lp.connect(og); og.connect(g); g.connect(sfxBus);
    src.start(); osc.start();
    const h = {
      set(vol, freq, tn) { const t = ctx.currentTime; g.gain.setTargetAtTime(vol, t, 0.08); if (freq) f.frequency.setTargetAtTime(freq, t, 0.08); if (tn) osc.frequency.setTargetAtTime(tn, t, 0.08); },
      stop() { const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.1); src.stop(t + 0.6); osc.stop(t + 0.6); delete loops[name]; },
    };
    h.set(o.vol ?? 0.2);
    loops[name] = h;
    return h;
  },
  stopLoop(name) { if (loops[name]) loops[name].stop(); },
  stopAllLoops() { for (const k of Object.keys(loops)) loops[k].stop(); },
};

// ------------------------------------------------------------ instruments
const I = {
  brass(t, m, d, v = 1) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.2;
    const fr = hz(m);
    f.frequency.setValueAtTime(fr * 1.2, t); f.frequency.linearRampToValueAtTime(Math.min(fr * 5.5, 6500), t + 0.05); f.frequency.exponentialRampToValueAtTime(fr * 2.6, t + Math.max(d, 0.1));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * v, t + 0.025); g.gain.setValueAtTime(0.14 * v, t + Math.max(d - 0.05, 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.04);
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det;
      if (d > 0.35) { const l = ctx.createOscillator(); l.frequency.value = 5.6; const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(fr * 0.008, t + 0.4); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + d + 0.1); }
      o.connect(f); o.start(t); o.stop(t + d + 0.1);
    }
    f.connect(g); g.connect(musicBus);
  },
  horn(t, m, d, v = 1) { // softer section stabs / pads
    const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(hz(m) * 3, 2400);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07 * v, t + 0.04); g.gain.setValueAtTime(0.06 * v, t + Math.max(d - 0.06, 0.05)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.08);
    for (const det of [-9, 0, 9]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + d + 0.15); }
    f.connect(g); g.connect(musicBus);
  },
  strings(t, m, d, v = 1) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045 * v, t + 0.12); g.gain.setValueAtTime(0.045 * v, t + Math.max(d - 0.1, 0.13)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.2);
    for (const det of [-12, 4, 13]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + d + 0.3); }
    f.connect(g); g.connect(musicBus);
  },
  bass(t, m, d, v = 1) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + Math.min(d, 0.25));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3 * v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.12 * v, t + d * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + d);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m);
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = hz(m - 12); const g2 = ctx.createGain(); g2.gain.value = 0.5;
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + d + 0.05); o2.start(t); o2.stop(t + d + 0.05);
  },
  timp(t, m, d, v = 1) { tone({ t, f0: hz(m) * 1.5, f1: hz(m), sweep: 0.06, dur: 0.7, vol: 0.5 * v, dest: musicBus }); noise({ t, dur: 0.12, f0: 500, vol: 0.2 * v, dest: musicBus }); },
  kick(t, m, d, v = 1) { tone({ t, f0: 150, f1: 42, sweep: 0.09, dur: 0.22, vol: 0.75 * v, dest: musicBus }); },
  snare(t, m, d, v = 1) { noise({ t, dur: 0.16, f0: 1800, vol: 0.34 * v, type: 'highpass', dest: musicBus }); tone({ t, type: 'triangle', f0: 210, f1: 150, dur: 0.1, vol: 0.3 * v, dest: musicBus }); },
  hat(t, m, d, v = 1) { noise({ t, dur: 0.04, f0: 8000, vol: 0.1 * v, type: 'highpass', dest: musicBus }); },
  crash(t, m, d, v = 1) { noise({ t, dur: 1.4, f0: 5000, vol: 0.2 * v, type: 'highpass', dest: musicBus }); },
};

// ------------------------------------------------------------ score
// melody strings: "D4:1 F4:.5 -:1" (note:beats, '-' = rest)
const mel = (s) => s.trim().split(/\s+/).map((x) => { const [n, b] = x.split(':'); return [n === '-' ? null : n, parseFloat(b)]; });
const CH = { Dm: [50, 57, 62, 65], Bb: [46, 58, 62, 65], C: [48, 55, 60, 64], A: [45, 57, 61, 64], Gm: [43, 55, 58, 62], F: [41, 57, 60, 65], Em: [40, 55, 59, 64], D: [50, 57, 62, 66], B: [47, 54, 59, 63], Am: [45, 57, 60, 64], G: [43, 55, 59, 62], E: [40, 56, 59, 64], Cm: [36, 51, 55, 60], Ab: [44, 56, 60, 63], Db: [37, 53, 56, 61], G7: [43, 53, 59, 62], Fm: [41, 53, 56, 60] };

function build(def) {
  const ev = [];
  let beat = 0;
  const add = (inst, b, m, d, v = 1) => ev.push({ b, inst, m, d, v });
  // melody
  for (const part of def.melody || []) {
    let b = part.at ?? 0;
    for (const [n, len] of mel(part.notes)) { if (n) add(part.inst || 'brass', b, midi(n) + (part.tr || 0), len * (part.gate ?? 0.86), part.vol ?? 1); b += len; }
  }
  def.chords.forEach((cn, bar) => {
    const c = CH[cn], b0 = bar * 4;
    const st = def.style;
    // bass
    if (st === 'march') { for (let i = 0; i < 4; i++) { add('bass', b0 + i, c[0] - (i % 2 ? 0 : 12) + (i === 3 ? 7 : 0), 0.45); add('bass', b0 + i + 0.5, c[0], 0.22, 0.8); add('bass', b0 + i + 0.75, c[0], 0.22, 0.8); } }
    else if (st === 'drive') { for (let i = 0; i < 8; i++) add('bass', b0 + i * 0.5, c[0] - 12 + (i % 2 ? 12 : 0), 0.42, i % 2 ? 0.8 : 1); }
    else if (st === 'tense') { const pat = [0, 0, 3, 0, 5, 0, 6, 5]; for (let i = 0; i < 8; i++) add('bass', b0 + i * 0.5, c[0] - 12 + pat[i], 0.4, i % 2 ? 0.8 : 1); }
    else if (st === 'doom') { add('bass', b0, c[0] - 12, 3.6, 0.9); add('timp', b0, c[0] - 12, 1, 0.9); add('timp', b0 + 2.5, c[0] - 12, 1, 0.6); add('timp', b0 + 3, c[0] - 12, 1, 0.8); }
    else if (st === 'fanfare') { add('bass', b0, c[0] - 12, 3.8); add('timp', b0, c[0] - 12, 1); add('timp', b0 + 2, c[0] - 5, 1, 0.7); }
    // pad
    for (let i = 1; i < 4; i++) add('strings', b0, c[i] + 12, 3.9, def.padVol ?? 0.8);
    // horn stabs on the off-beats
    if (def.stabs) for (const sb of def.stabs) for (let i = 1; i < 4; i++) add('horn', b0 + sb, c[i], 0.3, 0.9);
    // drums
    if (st === 'march' || st === 'drive' || st === 'tense') {
      const last = (bar + 1) % (def.fillEvery || 4) === 0;
      for (let i = 0; i < 4; i++) {
        if (st === 'tense') { add('kick', b0 + i, 0, 0, i % 2 ? 0.7 : 1); if (i % 2) add('snare', b0 + i, 0, 0); add('snare', b0 + i + 0.75, 0, 0, 0.35); }
        else { if (i % 2 === 0) add('kick', b0 + i, 0, 0); else add('snare', b0 + i, 0, 0); if (st === 'drive' && i === 2) add('kick', b0 + i + 0.5, 0, 0, 0.8); }
        add('hat', b0 + i, 0, 0); add('hat', b0 + i + 0.5, 0, 0, 0.6);
      }
      if (last) for (let i = 0; i < 4; i++) add('snare', b0 + 3 + i * 0.25, 0, 0, 0.5 + i * 0.15);
      if (bar % 8 === 0) add('crash', b0, 0, 0);
    }
  });
  ev.sort((a, b) => a.b - b.b);
  return { ev, len: def.chords.length * 4, bpm: def.bpm, loop: def.loop !== false };
}

const TRACKS = {
  hero: {
    bpm: 150, style: 'march', stabs: [1.5, 3.5],
    chords: ['Dm', 'Bb', 'C', 'A', 'Dm', 'Gm', 'A', 'Dm', 'F', 'C', 'Bb', 'A', 'Dm', 'Gm', 'A', 'Dm'],
    melody: [{
      notes: `D4:.5 D4:.5 A4:1 F4:.5 A4:.5 D5:1  D5:1.5 C5:.5 Bb4:1 D5:1  C5:.5 C5:.5 G4:1 E4:.5 G4:.5 C5:1  A4:2 -:.5 A4:.5 C#5:.5 E5:.5
              F5:1.5 E5:.5 D5:1 A4:1  Bb4:1.5 A4:.5 G4:1 Bb4:1  A4:1 C#5:1 E5:1 A5:1  D5:3 -:1
              F5:1 F5:.5 E5:.5 F5:1 A5:1  G5:2 E5:1 C5:1  D5:1 D5:.5 C5:.5 D5:1 F5:1  E5:2 C#5:1 A4:1
              A5:1 F5:1 D5:1 F5:1  G5:1.5 F5:.5 D5:1 Bb4:1  C#5:1 E5:1 A5:2  D5:1 A4:.5 A4:.5 D5:2`,
    }, {
      inst: 'horn', vol: 0.9, tr: -12, at: 32,
      notes: `A4:2 C5:2  E5:2 G4:2  F4:2 Bb4:2  A4:2 E4:2  F4:2 A4:2  G4:2 D4:2  E4:2 A4:2  F4:4`,
    }],
  },
  launch: {
    bpm: 164, style: 'drive', stabs: [2.5],
    chords: ['Am', 'F', 'G', 'E', 'Am', 'F', 'G', 'E'],
    melody: [{
      notes: `A4:.5 C5:.5 E5:1 E5:.5 D5:.5 C5:1  A4:.5 C5:.5 F5:1 F5:.5 E5:.5 C5:1  B4:.5 D5:.5 G5:1 G5:.5 F5:.5 D5:1  E5:1.5 G#4:.5 B4:1 E5:1
              A5:1 G5:.5 E5:.5 A5:1 G5:.5 E5:.5  F5:1 E5:.5 C5:.5 F5:1 A5:1  G5:1 F5:1 D5:1 B4:1  E5:2 G#5:1 B5:1`,
    }],
  },
  battle: {
    bpm: 140, style: 'tense', stabs: [0], fillEvery: 4,
    chords: ['Em', 'Em', 'C', 'D', 'Em', 'C', 'B', 'B'],
    melody: [{
      notes: `E5:1.5 D5:.5 B4:2  -:1 B4:.5 D5:.5 E5:1 G5:1  G5:1.5 F#5:.5 E5:2  -:1 D5:.5 E5:.5 F#5:1 A5:1
              B5:2 A5:1 G5:1  E5:1.5 D5:.5 C5:2  B4:1 D#5:1 F#5:1 A5:1  B5:2.5 -:.5 B4:.5 B4:.5`,
    }],
  },
  alert: {
    bpm: 92, style: 'doom', padVol: 0.5,
    chords: ['Cm', 'Cm', 'Ab', 'G7'],
    melody: [{ inst: 'horn', vol: 1.4, notes: `C3:2 Gb3:2  F3:1 E3:1 Eb3:2  C3:2 Ab3:2  G3:1 Gb3:1 F3:1 B2:1` },
      { inst: 'strings', vol: 0.7, notes: `G5:.25 Ab5:.25 G5:.25 Ab5:.25 G5:.25 Ab5:.25 G5:.25 Ab5:.25 -:2 -:4 Eb5:.25 E5:.25 Eb5:.25 E5:.25 Eb5:.25 E5:.25 Eb5:.25 E5:.25 -:2 B5:.25 C6:.25 B5:.25 C6:.25 B5:.25 C6:.25 B5:.25 C6:.25 -:2` }],
  },
  victory: {
    bpm: 132, style: 'fanfare', loop: false,
    chords: ['D', 'G', 'A', 'D', 'G', 'A', 'D', 'D'],
    melody: [{
      notes: `D4:.5 F#4:.5 A4:.5 D5:.5 F#5:2  G5:1.5 F#5:.5 E5:1 D5:1  E5:1 A4:.5 A4:.5 C#5:1 E5:1  F#5:3 -:1
              G5:1 G5:.5 A5:.5 B5:2  A5:1.5 G5:.5 F#5:1 E5:1  D5:.5 D5:.5 D5:1 D5:2  D5:4`,
    }, { inst: 'horn', tr: 0, vol: 1, notes: `F#3:4 B3:4 C#4:4 A3:4 B3:4 C#4:4 A3:4 A3:4` }],
  },
};
for (const k in TRACKS) TRACKS[k].built = build(TRACKS[k]);

export const music = {
  cur: null, name: null, _t0: 0, _i: 0, _loopN: 0,
  play(name, o = {}) {
    if (!audio.ready) { this.name = name; return; }
    if (this.name === name && this.cur && !o.restart) return;
    this.stop(0.25);
    const tr = TRACKS[name].built;
    this.name = name;
    const startBeat = o.from ?? 0;
    this.cur = { tr, spb: 60 / tr.bpm };
    this._t0 = ctx.currentTime + 0.3 - startBeat * this.cur.spb; this._loopN = 0;
    this._i = tr.ev.findIndex((e) => e.b >= startBeat); if (this._i < 0) this._i = 0;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setValueAtTime(o.vol ?? 0.42, ctx.currentTime + 0.28);
  },
  stop(fade = 0.5) {
    if (!audio.ready) return;
    this.cur = null; this.name = null;
    const t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setTargetAtTime(0.0001, t, fade / 4);
  },
  duck(v = 0.2, dur = 1.2) { if (!audio.ready) return; const t = ctx.currentTime; musicBus.gain.setTargetAtTime(v, t, 0.05); musicBus.gain.setTargetAtTime(0.42, t + dur, 0.3); },
  _pump() {
    const c = this.cur; if (!c || !ctx) return;
    const { tr, spb } = c;
    const horizon = ctx.currentTime + 0.18;
    for (let guard = 0; guard < 400; guard++) {
      const e = tr.ev[this._i];
      if (!e) {
        if (!tr.loop) { this.cur = null; return; }
        this._i = 0; this._loopN++; continue;
      }
      const t = this._t0 + (e.b + this._loopN * tr.len) * spb;
      if (t > horizon) break;
      if (t > ctx.currentTime - 0.05) { try { I[e.inst](Math.max(t, ctx.currentTime), e.m, e.d * spb, e.v); } catch (err) { /* */ } }
      this._i++;
    }
  },
};
