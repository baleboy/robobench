/**
 * 1978 Super Robot Web Audio Synthesizer, Dramatic SFX & Heroic Voice Shout Engine
 * Inspired by Michiaki Watanabe (Mazinger Z) & Shunsuke Kikuchi (Grendizer / Getter Robo).
 */

const NOTE_FREQS = {
  C2: 65.41, D2: 73.42, Eb2: 77.78, F2: 87.31, G2: 98.0, Ab2: 103.83, Bb2: 116.54,
  C3: 130.81, D3: 146.83, Eb3: 155.56, F3: 174.61, G3: 196.0, Ab3: 207.65, Bb3: 233.08,
  C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, G5: 783.99, Ab5: 830.61, Bb5: 932.33, C6: 1046.5
};

class RetroAnimeAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.currentTheme = null;
    this.stepIndex = 0;
    this.musicTimer = null;
    this.noiseBuffer = null;
    this.voiceEnabled = true;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.65;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.34;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.78;
    this.sfxGain.connect(this.masterGain);

    // Pre-build 2-second white noise buffer for explosions, jet afterburners, and snare drums
    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  toggleMute() {
    this.init();
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0 : 0.65, this.ctx.currentTime, 0.04);
    }
    if (this.muted && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    return this.muted;
  }

  // --- SYNTH INSTRUMENTS ---

  playBrassNote(freq, dur = 0.25, vol = 0.35, dest = null) {
    if (!this.ctx || !freq) return;
    const t = this.ctx.currentTime;
    const out = dest || this.musicGain;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 1.004, t);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, t);
    filter.frequency.exponentialRampToValueAtTime(2800, t + 0.045);
    filter.frequency.exponentialRampToValueAtTime(1450, t + dur);
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.025);
    gain.gain.setValueAtTime(vol * 0.85, t + Math.max(0.03, dur - 0.05));
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
  }

  playBassNote(freq, dur = 0.14, vol = 0.42) {
    if (!this.ctx || !freq) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, t);
    filter.frequency.exponentialRampToValueAtTime(210, t + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  playDrum(type) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (type === 'kick') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.13);
    } else if (type === 'snare' && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 950;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      src.start(t);
      src.stop(t + 0.14);
    }
  }

  // --- 1978 SUPER ROBOT SOUNDTRACK SEQUENCER ---

  setMusicTheme(theme) {
    this.init();
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.stepIndex = 0;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (!theme || theme === 'none') return;

    const themes = {
      // Heroic 1978 Opening Title Brass Anthem
      title: {
        stepMs: 165,
        bass: ['C2', 'C2', 'G2', 'C3', 'C2', 'C2', 'Bb2', 'G2', 'Ab2', 'Ab2', 'Eb2', 'Ab2', 'G2', 'G2', 'D2', 'G2'],
        lead: ['C4', null, 'G4', 'G4', 'Ab4', 'G4', 'F4', 'Eb4', 'F4', null, 'Ab4', null, 'G4', null, 'D4', 'Eb4']
      },
      // Red Alert Briefing Tension
      alert: {
        stepMs: 140,
        bass: ['C2', 'C2', 'C3', 'C2', 'Gb2', 'C2', 'G2', 'C2'],
        lead: ['C5', null, null, 'Eb4', null, null, 'Gb4', 'F4']
      },
      // SCRAMBLE! High-tempo galloping Mazinger/Grendizer Launch Theme!
      launch: {
        stepMs: 122,
        bass: [
          'C2', 'C2', 'C3', 'C2', 'C2', 'C2', 'Bb2', 'C2',
          'Ab2', 'Ab2', 'Eb3', 'Ab2', 'Bb2', 'Bb2', 'F3', 'Bb2',
          'C2', 'C2', 'G2', 'C3', 'C2', 'C2', 'Eb3', 'D3',
          'Ab2', 'Ab2', 'Bb2', 'Bb2', 'G2', 'G2', 'G2', 'B4'
        ],
        lead: [
          'C4', null, 'Eb4', null, 'G4', null, 'C5', 'Bb4',
          'Ab4', null, 'G4', 'F4', 'Bb4', null, 'D5', null,
          'C5', null, 'G4', 'Eb4', 'G4', null, 'Bb4', 'Ab4',
          'F4', 'G4', 'Ab4', 'Bb4', 'G4', null, 'D5', null
        ]
      },
      // Persona-5-meets-1978-Mecha Turn-Based Battle Theme!
      combat: {
        stepMs: 135,
        bass: [
          'C2', 'C2', 'Eb2', 'G2', 'C2', 'C2', 'Bb2', 'G2',
          'F2', 'F2', 'Ab2', 'C3', 'G2', 'G2', 'Bb2', 'D3',
          'C2', 'C2', 'Eb2', 'G2', 'Ab2', 'Ab2', 'F2', 'Ab2',
          'Bb2', 'Bb2', 'F2', 'Bb2', 'G2', 'G2', 'D2', 'G2'
        ],
        lead: [
          'G4', null, 'C5', null, 'Bb4', 'Ab4', 'G4', null,
          'Ab4', null, 'C5', 'Eb5', 'D5', null, 'B4', 'G4',
          'C5', null, 'Eb5', null, 'D5', 'C5', 'Ab4', null,
          'Bb4', 'C5', 'D5', 'Eb5', 'D5', null, 'G4', null
        ]
      },
      // Triumphant Major-Key Episode Victory Fanfare!
      victory: {
        stepMs: 155,
        bass: ['C2', 'G2', 'C3', 'G2', 'F2', 'C3', 'G2', 'B4', 'C2', 'G2', 'E4', 'G2', 'F2', 'G2', 'C3', 'C2'],
        lead: ['C5', null, 'E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'E5', 'G5', 'C6', null, 'A5', 'B4', 'C5', null]
      }
    };

    const cfg = themes[theme];
    if (!cfg) return;

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.muted) return;
      const i = this.stepIndex;
      const bNote = cfg.bass[i % cfg.bass.length];
      const lNote = cfg.lead[i % cfg.lead.length];

      if (bNote && NOTE_FREQS[bNote]) {
        this.playBassNote(NOTE_FREQS[bNote], cfg.stepMs * 0.0009, 0.36);
      }
      if (lNote && NOTE_FREQS[lNote]) {
        this.playBrassNote(NOTE_FREQS[lNote], cfg.stepMs * 0.0017, 0.28);
      }
      if (i % 4 === 0) this.playDrum('kick');
      if (i % 4 === 2) this.playDrum('snare');

      this.stepIndex++;
    }, cfg.stepMs);
  }

  // --- ICONIC 1978 ANIME SFX ---

  playSiren() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.linearRampToValueAtTime(860, t + 0.38);
    osc.frequency.linearRampToValueAtTime(480, t + 0.75);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.8);
  }

  playMenuMove() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(1480, t + 0.045);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  playMenuConfirm() {
    this.init();
    if (!this.ctx) return;
    this.playBrassNote(523.25, 0.08, 0.28, this.sfxGain);
    setTimeout(() => this.playBrassNote(783.99, 0.14, 0.32, this.sfxGain), 55);
  }

  playRingPickup() {
    this.init();
    if (!this.ctx) return;
    [587.33, 880, 1174.66].forEach((f, idx) => {
      setTimeout(() => this.playBrassNote(f, 0.11, 0.22, this.sfxGain), idx * 42);
    });
  }

  playSuitTransform() {
    this.init();
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playBrassNote(f, 0.18, 0.32, this.sfxGain), idx * 45);
    });
  }

  playHazardHit() {
    this.init();
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.3);
  }

  playLaserPew() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1650, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.13);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playExplosion(heavy = false) {
    this.init();
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const dur = heavy ? 1.15 : 0.55;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(heavy ? 950 : 1200, t);
    filter.frequency.exponentialRampToValueAtTime(95, t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.85 : 0.48, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur + 0.02);

    // Sub-bass boom punch
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.frequency.setValueAtTime(heavy ? 110 : 140, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + dur * 0.7);
    sg.gain.setValueAtTime(heavy ? 0.75 : 0.4, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.75);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + dur * 0.78);
  }

  /**
   * The spine-tingling 1978 Mazinger/Grendizer "PILDER ON / VYBER ON!!" eye-gleam sound!
   */
  playVyberActivation() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // 1. Metallic docking bolt clank
    this.playHazardHit();

    // 2. Shimmering high-frequency photon eye gleam ("SHIIIIING!")
    [1046.5, 1567.98, 2093.0, 2637.0].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + 0.18 + idx * 0.03);
      g.gain.setValueAtTime(0.001, t + 0.18);
      g.gain.linearRampToValueAtTime(0.22, t + 0.24);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + 0.18);
      osc.stop(t + 1.38);
    });

    // 3. Heroic C-major / G-major Super Robot Brass Chord!
    setTimeout(() => {
      [261.63, 329.63, 392.0, 523.25].forEach((f) => {
        this.playBrassNote(f, 0.95, 0.3, this.sfxGain);
      });
    }, 240);
  }

  playWeaponSFX(kind) {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    if (kind === 'rocket') {
      // Rocket booster whoosh!
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(350, t);
        f.frequency.exponentialRampToValueAtTime(1600, t + 0.55);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.45, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        src.connect(f);
        f.connect(g);
        g.connect(this.sfxGain);
        src.start(t);
        src.stop(t + 0.68);
      }
    } else if (kind === 'boomerang') {
      // Spinning metallic whir-whir-whir!
      for (let k = 0; k < 5; k++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(680 + k * 90, t + k * 0.1);
        osc.frequency.exponentialRampToValueAtTime(1320, t + k * 0.1 + 0.08);
        g.gain.setValueAtTime(0.22, t + k * 0.1);
        g.gain.exponentialRampToValueAtTime(0.001, t + k * 0.1 + 0.09);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t + k * 0.1);
        osc.stop(t + k * 0.1 + 0.095);
      }
    } else if (kind === 'thunder') {
      // Crackling electric Tesla sweep!
      for (let k = 0; k < 8; k++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300 + Math.random() * 1900, t + k * 0.06);
        osc.frequency.linearRampToValueAtTime(180 + Math.random() * 1200, t + k * 0.06 + 0.055);
        g.gain.setValueAtTime(0.24, t + k * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t + k * 0.06 + 0.06);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t + k * 0.06);
        osc.stop(t + k * 0.06 + 0.065);
      }
    } else if (kind === 'breastfire') {
      // 30,000°C Thermal Beam roar!
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(185, t);
      osc.frequency.linearRampToValueAtTime(245, t + 0.75);
      g.gain.setValueAtTime(0.38, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.88);
    } else if (kind === 'sword') {
      // Razor metallic unsheathe "KCHIIING!!"
      [1318.5, 1975.5, 2637.0].forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 0.85, t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.07);
        g.gain.setValueAtTime(0.26, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.58);
      });
    }
  }

  /**
   * Dramatic Heroic Weapon Callout!
   * Pairs Web Speech Synthesis (hot-blooded pilot shout) with a dramatic brass power-chord hit!
   */
  shoutCallout(spokenText, role = 'kenji') {
    this.init();
    if (this.muted) return;

    // Dramatic anime brass sting underneath the shout!
    if (role === 'kenji') {
      [261.63, 392.0, 523.25].forEach((f, idx) => {
        setTimeout(() => this.playBrassNote(f, 0.24, 0.24, this.sfxGain), idx * 45);
      });
    } else if (role === 'drakul') {
      [130.81, 185.0, 261.63].forEach((f, idx) => {
        setTimeout(() => this.playBrassNote(f, 0.28, 0.22, this.sfxGain), idx * 50);
      });
    }

    if (!this.voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(spokenText);
      const voices = window.speechSynthesis.getVoices() || [];
      // Pick an energetic English voice (or fallback cleanly)
      const preferred = voices.find((v) => /Daniel|Alex|Fred|Aaron|Google US English/i.test(v.name)) ||
                        voices.find((v) => /^en/i.test(v.lang));
      if (preferred) utter.voice = preferred;

      if (role === 'kenji') {
        utter.rate = 1.08;
        utter.pitch = 1.18;
        utter.volume = 1.0;
      } else if (role === 'tachibana') {
        utter.rate = 1.04;
        utter.pitch = 0.88;
        utter.volume = 0.9;
      } else if (role === 'drakul') {
        utter.rate = 0.95;
        utter.pitch = 0.55;
        utter.volume = 0.95;
      }
      window.speechSynthesis.speak(utter);
    } catch (_) {
      // Ignore speech synthesis errors in restricted environments
    }
  }
}

export const AudioEngine = new RetroAnimeAudio();
