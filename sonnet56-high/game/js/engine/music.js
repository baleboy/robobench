// The score. All themes are original, written for brass, strings, timpani and a
// synthesised drum kit, and rendered once at load time.

const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const midi = n => { const m = n.match(/^([A-G][#b]?)(-?\d)$/); return NOTE[m[1]] + (+m[2] + 1) * 12; };
const CHORDS = {
  Dm: ['D', 'F', 'A'], Bb: ['Bb', 'D', 'F'], A: ['A', 'C#', 'E'], A7: ['A', 'C#', 'G'], Gm: ['G', 'Bb', 'D'], C: ['C', 'E', 'G'],
  Am: ['A', 'C', 'E'], D: ['D', 'F#', 'A'], Em: ['E', 'G', 'B'], B7: ['B', 'D#', 'A'], Bm: ['B', 'D', 'F#'], G: ['G', 'B', 'D'],
  F: ['F', 'A', 'C'],
};

class Song {
  constructor(bpm, bars) { this.bpm = bpm; this.bars = bars; this.ev = []; this.voices = []; }
  get beat() { return 60 / this.bpm; }
  get length() { return this.bars * 4 * this.beat; }
  note(ins, m, at, dur, vel = .7, pan = 0) { this.ev.push({ ins, m, at: at * this.beat, dur: dur * this.beat, vel, pan }); }
  drum(kind, at, vel = .8) { this.ev.push({ drum: kind, at: at * this.beat, vel }); }
  /** "D5:1 -:.5 ..." starting at beat `at` */
  line(ins, at, str, vel = .7, oct = 0, pan = 0, legato = .95) {
    let t = at;
    for (const tok of str.trim().split(/\s+/)) {
      if (tok === '|') continue;
      const [n, d] = tok.split(':');
      const dur = +d;
      if (n !== '-') this.note(ins, midi(n) + oct * 12, t, dur * legato, vel, pan);
      t += dur;
    }
  }
  chordNotes(name, oct) {
    let prev = -1;
    return CHORDS[name].map(n => { let m = NOTE[n] + (oct + 1) * 12; while (m < prev) m += 12; prev = m; return m; });
  }
  pad(ins, bar, name, oct, vel, beats = 4, off = 0, pan = 0) {
    for (const m of this.chordNotes(name, oct)) this.note(ins, m, bar * 4 + off, beats * .96, vel, pan);
  }
  bass(bar, name, pattern, vel = .9, beats = 4, off = 0) {
    const root = NOTE[CHORDS[name][0]] + 36 - (NOTE[CHORDS[name][0]] > 7 ? 12 : 0);
    const step = 4 / pattern.length;
    for (let i = 0; i < pattern.length; i++) {
      if (i * step >= beats) break;
      const p = pattern[i];
      if (p === null) continue;
      this.note('electric_bass_finger', root + p, bar * 4 + off + i * step, step * .85, vel);
    }
  }
  groove(bar, style = 'march', vel = 1) {
    const b = bar * 4;
    if (style === 'march') {
      [0, 1.5, 2, 3.5].forEach(t => this.drum('kick', b + t, .9 * vel));
      [1, 3].forEach(t => this.drum('snare', b + t, .8 * vel));
      for (let i = 0; i < 8; i++) this.drum('hat', b + i * .5, (i % 2 ? .25 : .45) * vel);
    } else if (style === 'drive') {
      [0, .75, 2, 2.5].forEach(t => this.drum('kick', b + t, .95 * vel));
      [1, 3].forEach(t => this.drum('snare', b + t, .9 * vel));
      this.drum('snare', b + 3.75, .35 * vel);
      for (let i = 0; i < 16; i++) this.drum('hat', b + i * .25, (i % 4 ? .18 : .4) * vel);
    } else if (style === 'build') {
      [0, 2].forEach(t => this.drum('kick', b + t, .8 * vel));
      for (let i = 0; i < 8; i++) this.drum('snare', b + i * .5, (.16 + (i % 2 ? 0 : .14)) * vel);
    }
  }
  fill(bar) {
    const b = bar * 4 + 2;
    for (let i = 0; i < 8; i++) this.drum(i < 4 ? 'snare' : 'tom', b + i * .25, .5 + i * .06);
  }
}

function theme() {
  const s = new Song(152, 18);
  // fanfare
  s.line('trumpet', 0, 'D5:.34 D5:.33 D5:.33 D5:1 A5:2 G5:.5 F5:.5 E5:.5 C#5:.5 D5:2', .85);
  s.line('brass_section', 0, 'D4:.34 D4:.33 D4:.33 D4:1 F4:2 E4:.5 D4:.5 C#4:.5 A3:.5 D4:2', .8);
  s.line('trombone', 0, 'D3:.34 D3:.33 D3:.33 D3:1 D3:2 A2:2 D3:2', .75);
  s.note('timpani', 38, 0, 2, .9); s.drum('crash', 0, .8);
  for (let i = 0; i < 16; i++) s.note('timpani', 45, 6 + i * .125, .2, .25 + i * .04);
  const verse = [
    'A4:1 D5:1 E5:.5 F5:.5 E5:1', 'D5:1.5 C5:.5 A4:2', 'Bb4:1 D5:1 F5:.5 G5:.5 F5:1', 'E5:2 C#5:1 A4:1',
    'A4:1 D5:1 E5:.5 F5:.5 A5:1', 'G5:1.5 A5:.5 Bb5:1 G5:1', 'F5:1 D5:1 G5:1 E5:1', 'A5:2.5 -:.5 A4:.5 C#5:.5',
  ];
  const chorus = [
    'D5:.5 D5:.5 F5:3', 'E5:.5 E5:.5 G5:3', 'C5:.5 E5:.5 A5:1 G5:1 E5:1', 'F5:1 E5:.5 D5:.5 A5:2',
    'Bb5:1.5 A5:.5 G5:1 F5:1', 'E5:1 F5:1 G5:1 C#6:1', 'D6:3 -:1', 'Bb5:1 C6:1 D6:2',
  ];
  const ch = ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Gm', 'Bb', 'A7', 'Bb', 'C', 'Am', 'Dm', 'Gm', 'A7', 'Dm', 'Bb'];
  [...verse, ...chorus].forEach((l, i) => {
    const bar = i + 2, c = ch[i], inChorus = i >= 8;
    s.line(inChorus ? 'brass_section' : 'trumpet', bar * 4, l, inChorus ? .8 : .72);
    if (inChorus) { s.line('trumpet', bar * 4, l, .55, 0, .2); s.pad('choir_aahs', bar, c, 4, .34); }
    s.pad('string_ensemble_1', bar, c, 4, .34, 4, 0, -.3);
    s.pad('french_horn', bar, c, 3, .3, 2, 0, .3); s.pad('french_horn', bar, c, 3, .24, 1.8, 2, .3);
    s.bass(bar, c, [0, 0, 12, 0, 7, 7, 12, 7]);
    s.groove(bar, inChorus ? 'drive' : 'march');
    if (i === 0 || i === 8) s.drum('crash', bar * 4, .9);
    if (i === 7 || i === 15) s.fill(bar);
    if (i % 2 === 1) s.line('glockenspiel', bar * 4 + 3, 'D6:.25 F6:.25 A6:.5', .22, 0, .4);
    if (inChorus && i < 14) { s.pad('trombone', bar, c, 3, .4, .4, 1.5); s.note('timpani', 36 + (NOTE[CHORDS[c][0]] + 12) % 12, bar * 4, 1, .5); }
  });
  // turn the last bar to D major for the loop point
  s.pad('brass_section', 17, 'D', 4, .5, 2, 2);
  s.voices.push({ id: 'n_title', at: 10 * 4 * s.beat, gain: .55 });
  s.loopStart = 2 * 4 * s.beat;
  return s;
}

function launch() {
  const s = new Song(132, 8);
  const ch = ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A7'];
  const mel = ['D5:2 A4:2', 'D5:1 E5:1 F5:2', 'F5:2 D5:2', 'F5:1 G5:1 A5:2', 'Bb5:3 A5:1', 'G5:2 Bb5:2', 'A5:4', 'C#5:1 E5:1 A5:1 C#6:1'];
  ch.forEach((c, i) => {
    s.bass(i, c, [0, 0, 12, 0, 0, 12, 0, 12]);
    const n = s.chordNotes(c, 4);
    for (let k = 0; k < 8; k++) s.note('string_ensemble_1', n[[0, 1, 2, 1][k % 4]] + (k >= 4 ? 12 : 0), i * 4 + k * .5, .4, .42, -.3);
    s.line('french_horn', i * 4, mel[i], .55, -1, .2);
    if (i >= 4) s.line('trumpet', i * 4, mel[i], .55);
    s.groove(i, i < 6 ? 'march' : 'build', .75);
    s.note('timpani', 38, i * 4, 1, .55);
    if (i % 2) { s.pad('brass_section', i, c, 3, .45, .35, 2.5); s.pad('brass_section', i, c, 3, .5, .35, 3); }
  });
  s.drum('crash', 0, .6); s.fill(7);
  s.loopStart = 0;
  return s;
}

function battle() {
  const s = new Song(146, 16);
  const ch = ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'Am', 'B7', 'C', 'D', 'Bm', 'Em', 'Am', 'B7', 'Em', 'B7'];
  const mel = [null, null, null, null,
    'E5:1.5 G5:.5 F#5:1 E5:1', 'B5:3 G5:1', 'A5:1.5 G5:.5 F#5:1 E5:1', 'D#5:2 F#5:1 B4:1',
    'C5:1 E5:1 G5:1 C6:1', 'B5:1.5 A5:.5 F#5:2', 'D5:1 F#5:1 B5:1.5 A5:.5', 'G5:2 E5:2',
    'A5:1 C6:1 B5:1 A5:1', 'B5:1 D#6:1 F#6:2', 'E6:3 -:1', 'B5:.5 -:.5 B5:.5 -:.5 B5:1 D#6:1'];
  ch.forEach((c, i) => {
    s.bass(i, c, [0, 0, 12, 0, 10, 0, 7, 10]);
    s.groove(i, 'drive', .85);
    if (mel[i]) { s.line('trumpet', i * 4, mel[i], .62); s.line('french_horn', i * 4, mel[i], .45, -1, .3); }
    else {
      s.line('french_horn', i * 4, ['B3:2 E4:2', 'G4:3 F#4:1', 'E4:2 G4:2', 'F#4:2 A4:2'][i], .6);
    }
    s.pad('brass_section', i, c, 3, .42, .3, 0); s.pad('brass_section', i, c, 3, .36, .3, 1.5);
    const n = s.chordNotes(c, 4);
    if (i >= 8 && i < 12) for (let k = 0; k < 16; k++) s.note('string_ensemble_1', n[k % 3] + 12, i * 4 + k * .25, .22, .3, -.35);
    else s.pad('string_ensemble_1', i, c, 4, .3, 4, 0, -.3);
    s.note('timpani', 40, i * 4, .8, .45);
  });
  s.drum('crash', 0, .8); s.drum('crash', 16, .7); s.drum('crash', 32, .8); s.fill(3); s.fill(7); s.fill(15);
  s.loopStart = 0;
  return s;
}

function danger() {
  const s = new Song(84, 8);
  const roots = ['D', 'D', 'Eb', 'D', 'D', 'F', 'Eb', 'C#'];
  roots.forEach((r, i) => {
    const m = NOTE[r] + 36;
    s.note('string_ensemble_1', m, i * 4, 4, .65, -.2);
    s.note('string_ensemble_1', m + 7, i * 4, 4, .35, .2);
    for (let k = 0; k < 16; k++) s.note('string_ensemble_1', m + 24 + (k % 2), i * 4 + k * .25, .2, .22, .3);
    s.note('timpani', m, i * 4, 1, .8); s.note('timpani', m, i * 4 + 1.5, .5, .4); s.note('timpani', m, i * 4 + 2, 1, .55);
    if (i % 2 === 0) s.note('tubular_bells', 62 + (i % 4 ? 6 : 0), i * 4, 4, .55);
    if (i % 2) { s.note('trombone', m + 12, i * 4 + 2, .5, .75); s.note('trombone', m + 13, i * 4 + 2.75, 1.2, .8); s.note('french_horn', m + 18, i * 4 + 2.75, 1.2, .5); }
    s.drum('kick', i * 4, .7); s.drum('kick', i * 4 + .5, .4);
  });
  s.loopStart = 0;
  return s;
}

function finisher() {
  const s = new Song(156, 9);
  const mel = ['D5:.5 D5:.5 F5:3', 'E5:.5 E5:.5 G5:3', 'C5:.5 E5:.5 A5:1 G5:1 E5:1', 'F5:1 E5:.5 D5:.5 A5:2', 'Bb5:1.5 A5:.5 G5:1 F5:1', 'E5:1 F5:1 G5:1 C#6:1', 'D6:3 -:1', 'Bb5:1 C6:1 D6:2', 'F#6:4'];
  const ch = ['Bb', 'C', 'Am', 'Dm', 'Gm', 'A7', 'Dm', 'Bb', 'D'];
  ch.forEach((c, i) => {
    s.line('brass_section', i * 4, mel[i], .9); s.line('trumpet', i * 4, mel[i], .65, 0, .2);
    s.pad('choir_aahs', i, c, 4, .45); s.pad('string_ensemble_1', i, c, 4, .4, 4, 0, -.3); s.pad('french_horn', i, c, 3, .4);
    s.bass(i, c, [0, 0, 12, 0, 7, 7, 12, 7]);
    s.groove(i, 'drive');
    s.note('timpani', 36 + (NOTE[CHORDS[c][0]] + 12) % 12, i * 4, 1, .7);
    if (i % 4 === 0) s.drum('crash', i * 4, .9);
  });
  s.voices.push({ id: 'n_title', at: 0, gain: .5 });
  s.loopStart = 0;
  return s;
}

function victory() {
  const s = new Song(112, 14);
  s.line('trumpet', 0, 'A4:.34 A4:.33 A4:.33 D5:1 F#5:1 A5:1 G5:.5 F#5:.5 G5:1 A5:2', .8);
  s.line('brass_section', 0, 'F#4:.34 F#4:.33 F#4:.33 A4:1 D5:1 F#5:1 E5:.5 D5:.5 E5:1 F#5:2', .75);
  s.note('timpani', 38, 0, 1, .8); s.note('timpani', 45, 6, 1, .7); s.drum('crash', 0, .7); s.drum('crash', 6, .8);
  s.pad('string_ensemble_1', 0, 'D', 4, .4); s.pad('string_ensemble_1', 1, 'D', 4, .45);
  // sunset song
  const ch = ['D', 'Bm', 'G', 'A', 'D', 'Bm', 'G', 'A', 'D', 'D', 'G', 'D'];
  const mel = ['F#5:2 E5:1 D5:1', 'B4:3 D5:1', 'G5:2 F#5:1 E5:1', 'E5:4', 'F#5:2 E5:1 D5:1', 'B5:3 A5:1', 'G5:2 F#5:1 E5:1', 'A5:4', 'D6:3 A5:1', 'F#5:4', 'B5:2 G5:2', 'A5:4'];
  ch.forEach((c, i) => {
    const bar = i + 2;
    s.line('french_horn', bar * 4, mel[i], .6, -1, .15);
    s.line('glockenspiel', bar * 4, mel[i], .16, 0, .3);
    s.pad('string_ensemble_1', bar, c, 4, .36, 4, 0, -.2);
    s.bass(bar, c, [0, null, null, null, 7, null, 7, null], .7);
    s.drum('kick', bar * 4, .4); s.drum('snare', bar * 4 + 2, .25);
  });
  s.loopStart = 2 * 4 * s.beat;
  return s;
}

function preview() {
  const s = new Song(166, 8);
  const ch = ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D'];
  const mel = ['D5:1 G5:1 B5:1.5 A5:.5', 'G5:2 E5:1 G5:1', 'C6:1.5 B5:.5 A5:1 G5:1', 'F#5:2 A5:2', 'D5:1 G5:1 B5:1.5 C6:.5', 'D6:3 B5:1', 'C6:1 B5:1 A5:1 G5:1', 'D6:2 D6:1 D6:1'];
  ch.forEach((c, i) => {
    s.line('trumpet', i * 4, mel[i], .6); s.pad('string_ensemble_1', i, c, 4, .3);
    s.bass(i, c, [0, 12, 0, 12, 0, 12, 7, 12]);
    s.pad('brass_section', i, c, 3, .4, .3, .5); s.pad('brass_section', i, c, 3, .4, .3, 2.5);
    s.groove(i, 'march');
  });
  s.drum('crash', 0, .6);
  s.loopStart = 0;
  return s;
}

export const SONGS = { theme, launch, battle, danger, finisher, victory, preview };
