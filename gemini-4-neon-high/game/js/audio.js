// VYBER 5 — Procedural 1978 Super Robot Anime Web Audio Engine
// Synthesizes heroic brass/strings BGM + authentic retro mecha SFX with zero external files.

class AnimeAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.bgmTimer = null;
    this.currentTrack = null;
    this.stepIndex = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.65;
    this.master.connect(this.ctx.destination);

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.36;
    this.bgmGain.connect(this.master);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.72;
    this.sfxGain.connect(this.master);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.65, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  // --- Low-level synth voices ---
  _tone(freq, start, dur, type = 'sawtooth', vol = 0.2, dest = null, filterFreq = 2200, attack = 0.015) {
    if (!this.ctx) return;
    const target = dest || this.sfxGain;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(200, filterFreq * 0.45), start + dur);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  _brass(freq, start, dur, vol = 0.22, dest = null) {
    if (!this.ctx || !freq) return;
    const target = dest || this.bgmGain;
    // Twin detuned sawtooths through brassy resonant filter -> classic 70s anime horn section!
    [-5, 5].forEach((detune) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      osc.detune.setValueAtTime(detune, start);

      filter.type = 'lowpass';
      filter.Q.value = 2.4;
      filter.frequency.setValueAtTime(550, start);
      filter.frequency.exponentialRampToValueAtTime(2600, start + Math.min(0.07, dur * 0.35));
      filter.frequency.exponentialRampToValueAtTime(1100, start + dur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(vol * 0.5, start + 0.025);
      gain.gain.setValueAtTime(vol * 0.44, start + Math.max(0.03, dur * 0.78));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(target);

      osc.start(start);
      osc.stop(start + dur + 0.04);
    });
  }

  _noise(start, dur, vol = 0.25, highpass = 300, lowpass = 4500, dest = null) {
    if (!this.ctx) return;
    const target = dest || this.sfxGain;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(highpass, start);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(lowpass, start);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(target);

    src.start(start);
    src.stop(start + dur + 0.02);
  }

  _drum(type, start, vol = 0.26) {
    if (!this.ctx) return;
    if (type === 'kick') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, start);
      osc.frequency.exponentialRampToValueAtTime(38, start + 0.14);
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(start);
      osc.stop(start + 0.18);
    } else if (type === 'snare') {
      this._noise(start, 0.12, vol * 0.65, 900, 6000, this.bgmGain);
      this._tone(195, start, 0.07, 'triangle', vol * 0.45, this.bgmGain, 900, 0.005);
    } else if (type === 'hat') {
      this._noise(start, 0.045, vol * 0.25, 5000, 12000, this.bgmGain);
    }
  }

  // --- Note helper ---
  _midi(note) {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  // --- Dynamic 70s Super Robot BGM Sequencer ---
  playBGM(trackName) {
    this.init();
    if (!this.ctx) return;
    if (this.currentTrack === trackName && this.bgmTimer) return;
    this.stopBGM();
    this.currentTrack = trackName;
    this.stepIndex = 0;

    // 70s Anime Super Robot themes in D minor / A minor heroic brass!
    const tracks = {
      launch: {
        bpm: 148,
        // Driving heroic sortie march (Grendizer/Mazinger launch vibe!)
        lead: [
          62, 0, 62, 65, 69, 0, 69, 0, 70, 69, 67, 65, 69, 0, 0, 0,
          67, 0, 67, 70, 74, 0, 72, 70, 69, 0, 65, 67, 69, 0, 0, 0,
          74, 0, 74, 76, 77, 0, 74, 0, 72, 70, 69, 67, 65, 0, 69, 0,
          70, 0, 69, 67, 64, 0, 69, 0, 62, 0, 0, 0, 62, 65, 69, 0,
        ],
        bass: [
          38, 38, 50, 38, 38, 38, 50, 38, 41, 41, 53, 41, 45, 45, 57, 45,
          43, 43, 55, 43, 43, 43, 55, 43, 45, 45, 57, 45, 45, 43, 41, 40,
          38, 38, 50, 38, 41, 41, 53, 41, 43, 43, 55, 43, 41, 41, 53, 41,
          46, 46, 58, 46, 45, 45, 57, 45, 38, 38, 50, 38, 45, 45, 57, 45,
        ],
      },
      battle: {
        bpm: 138,
        // Dramatic heroic brass + disco-rock bass (classic 1978 giant robot duel + Persona groove)
        lead: [
          69, 0, 69, 72, 76, 0, 74, 72, 71, 0, 72, 74, 76, 0, 0, 0,
          77, 0, 76, 74, 72, 0, 69, 0, 71, 0, 74, 71, 69, 0, 0, 0,
          81, 0, 79, 76, 77, 0, 76, 74, 76, 0, 74, 72, 71, 0, 68, 0,
          69, 71, 72, 74, 76, 0, 79, 0, 81, 0, 0, 0, 76, 0, 72, 0,
        ],
        bass: [
          45, 45, 57, 45, 45, 45, 57, 45, 43, 43, 55, 43, 45, 45, 57, 45,
          41, 41, 53, 41, 41, 41, 53, 41, 40, 40, 52, 40, 45, 45, 57, 45,
          45, 45, 57, 45, 41, 41, 53, 41, 43, 43, 55, 43, 40, 40, 52, 40,
          41, 41, 53, 41, 43, 43, 55, 43, 45, 45, 57, 45, 40, 40, 52, 40,
        ],
      },
      climax: {
        bpm: 158,
        // High-octane Phase 2 Overdrive theme!
        lead: [
          76, 76, 0, 79, 81, 0, 79, 76, 77, 0, 76, 74, 76, 0, 79, 0,
          83, 0, 81, 79, 81, 0, 76, 0, 74, 76, 77, 79, 76, 0, 0, 0,
          81, 0, 81, 83, 84, 0, 81, 0, 79, 77, 76, 74, 76, 0, 79, 0,
          81, 83, 84, 83, 81, 79, 76, 79, 81, 0, 0, 0, 88, 0, 84, 0,
        ],
        bass: [
          45, 57, 45, 57, 45, 57, 45, 57, 41, 53, 41, 53, 43, 55, 43, 55,
          40, 52, 40, 52, 45, 57, 45, 57, 41, 53, 43, 55, 40, 52, 40, 52,
          45, 57, 45, 57, 48, 60, 48, 60, 43, 55, 43, 55, 40, 52, 40, 52,
          41, 53, 43, 55, 45, 57, 48, 60, 45, 57, 45, 57, 40, 52, 43, 55,
        ],
      },
      victory: {
        bpm: 124,
        lead: [
          72, 0, 74, 76, 79, 0, 76, 0, 81, 0, 79, 76, 79, 0, 0, 0,
          77, 0, 76, 74, 72, 0, 74, 0, 76, 0, 79, 0, 84, 0, 0, 0,
        ],
        bass: [
          48, 0, 55, 48, 52, 0, 55, 52, 53, 0, 57, 53, 55, 0, 59, 55,
          53, 0, 57, 53, 52, 0, 55, 52, 55, 0, 59, 55, 48, 0, 55, 48,
        ],
      },
    };

    const tr = tracks[trackName] || tracks.battle;
    const stepMs = (60 / tr.bpm / 2) * 1000; // 8th notes

    const tick = () => {
      if (!this.ctx || this.currentTrack !== trackName) return;
      const now = this.ctx.currentTime + 0.02;
      const i = this.stepIndex % tr.lead.length;
      const leadNote = tr.lead[i];
      const bassNote = tr.bass[i % tr.bass.length];
      const dur = (stepMs / 1000) * 1.65;

      if (leadNote > 0) {
        this._brass(this._midi(leadNote), now, dur, 0.24, this.bgmGain);
        // Heroic octave shimmer on strong beats
        if (i % 4 === 0) {
          this._tone(this._midi(leadNote - 12), now, dur * 0.9, 'triangle', 0.14, this.bgmGain, 1500, 0.02);
        }
      }
      if (bassNote > 0) {
        this._tone(this._midi(bassNote), now, stepMs / 1000 * 0.92, 'sawtooth', 0.22, this.bgmGain, 680, 0.008);
      }

      // Driving 70s drums
      if (trackName !== 'victory') {
        if (i % 4 === 0) this._drum('kick', now, 0.34);
        if (i % 4 === 2) this._drum('snare', now, 0.26);
        if (i % 2 === 1) this._drum('hat', now, 0.18);
        if (trackName === 'climax' && i % 8 === 7) this._drum('snare', now, 0.2);
      } else {
        if (i % 4 === 0) this._drum('kick', now, 0.22);
        if (i % 8 === 4) this._drum('snare', now, 0.16);
      }

      this.stepIndex++;
    };

    tick();
    this.bgmTimer = setInterval(tick, stepMs);
  }

  stopBGM() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.currentTrack = null;
  }

  // --- Authentic 70s Anime SFX ---
  playUIHover() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(880, t, 0.05, 'square', 0.1, this.sfxGain, 3200, 0.004);
  }

  playUIConfirm() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(660, t, 0.07, 'square', 0.14, this.sfxGain, 3600, 0.004);
    this._tone(990, t + 0.05, 0.11, 'square', 0.16, this.sfxGain, 4200, 0.004);
  }

  playKlaxon() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let k = 0; k < 2; k++) {
      const start = t + k * 0.42;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, start);
      osc.frequency.linearRampToValueAtTime(640, start + 0.22);
      osc.frequency.linearRampToValueAtTime(420, start + 0.36);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.4);
    }
  }

  playRingBoost() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this._tone(f, t + idx * 0.04, 0.16, 'triangle', 0.22, this.sfxGain, 4500, 0.005);
    });
  }

  playJetLaunch() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 1.3, 0.42, 120, 3200);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.9);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 1.3);
  }

  playVulcan() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1200, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.09);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playDockLock() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Heavy metallic hydraulic CLANK-CLANK!
    this._noise(t, 0.12, 0.45, 80, 1200);
    this._tone(110, t, 0.16, 'square', 0.35, this.sfxGain, 600, 0.004);
    this._noise(t + 0.22, 0.15, 0.5, 100, 1600);
    this._tone(145, t + 0.22, 0.2, 'square', 0.38, this.sfxGain, 800, 0.004);
  }

  playActivateShing() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Iconic glowing eyes power-on rising brass + crystalline SHING!
    this._brass(this._midi(62), t, 0.45, 0.36, this.sfxGain);
    this._brass(this._midi(69), t + 0.14, 0.55, 0.38, this.sfxGain);
    this._brass(this._midi(74), t + 0.28, 0.9, 0.42, this.sfxGain);
    // Crystalline eye flash shimmer
    [1760, 2217, 2637, 3520].forEach((f, idx) => {
      this._tone(f, t + 0.35 + idx * 0.03, 0.6, 'sine', 0.16, this.sfxGain, 8000, 0.01);
    });
  }

  playCutInShout(isVillain = false) {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Dramatic orchestral anime sting + wind slash!
    this._noise(t, 0.28, 0.38, 600, 6500);
    const notes = isVillain ? [54, 60, 66] : [69, 76, 81];
    notes.forEach((n, idx) => {
      this._brass(this._midi(n), t + idx * 0.03, 0.55, 0.32, this.sfxGain);
    });
  }

  playRocketPunch() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.65, 0.42, 220, 4200);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(740, t + 0.45);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.65);
  }

  playBeamFire(heavy = false) {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = heavy ? 1.8 : 1.1;
    // Retro anime harmonic laser beam roar
    this._noise(t, dur, heavy ? 0.5 : 0.36, 300, 5200);
    const freqs = heavy ? [180, 360, 540, 880] : [260, 520, 780];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f * 0.7, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.18);
      osc.frequency.linearRampToValueAtTime(f * 0.92, t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(heavy ? 0.18 : 0.14, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    });
  }

  playSlash() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.24, 0.45, 1400, 9000);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.22);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playThunder() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.7, 0.5, 180, 7500);
    for (let i = 0; i < 6; i++) {
      this._tone(400 + Math.random() * 1600, t + i * 0.05, 0.09, 'square', 0.18, this.sfxGain, 6000, 0.004);
    }
  }

  playParryClang() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [920, 1380, 2110, 3140].forEach((f) => {
      this._tone(f, t, 0.45, 'triangle', 0.2, this.sfxGain, 8000, 0.003);
    });
    this._noise(t, 0.15, 0.32, 1800, 9000);
  }

  playExplosion(massive = false) {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = massive ? 1.8 : 0.75;
    this._noise(t, dur, massive ? 0.62 : 0.48, 40, massive ? 1600 : 2200);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(massive ? 110 : 140, t);
    osc.frequency.exponentialRampToValueAtTime(26, t + dur * 0.85);
    gain.gain.setValueAtTime(massive ? 0.55 : 0.42, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

export const audio = new AnimeAudio();
