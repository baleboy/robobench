/**
 * 2D Canvas Sakuga Cel Animator, Animated Pilot Shout Close-Ups & Kinetic Weapon Lettering
 *
 * Draws authentic late-1970s Go Nagai / Toei Animation hand-painted anime cels on a Retina 2D canvas:
 * - Animated close-up of Kenji Kabuto shouting weapon names (12fps "on-twos" mouth syllable animation,
 *   trembling anime eye highlights, visor reflection sweep, furrowing brows, flapping yellow scarf,
 *   and cockpit throttle levers slamming forward!)
 * - Giant slanted dual-language (Japanese Katakana/Kanji + Metallic Chrome English) weapon lettering!
 * - Radial/Directional anime speedlines, Kanada impact sparks, comic banners (WEAK!!, 1 MORE!!, COUNTER!!),
 *   and animated radio comms portraits for Kenji, Prof. Tachibana, and General Drakul.
 */

export class SakugaOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.activeCutIn = null;
    this.speedlines = { active: false, intensity: 0, mode: 'radial', color: '#ffffff' };
    this.popups = []; // Floating damage numbers & comic callout banners ("WEAK!!", "1 MORE!!")
    this.screenFlash = { alpha: 0, color: '#ffffff' };

    this.resize();
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  }

  /**
   * Triggers the signature animated pilot close-up shout + large weapon lettering!
   */
  triggerWeaponCutIn({
    jpName = 'ロケットパンチ!!',
    enName = 'ROCKET PUNCH!!',
    pilotQuote = 'FLY, FIST OF JUSTICE!',
    accentColor = '#ff2a1f',
    secondaryColor = '#ffd018',
    duration = 1.95,
    character = 'kenji'
  }) {
    // Split English name into punchy words for staggered kinetic slam-in!
    const words = enName.split(/\s+/);
    // Clear any lingering popups so the weapon callout lettering has a 100% clean theatrical stage!
    this.popups = [];
    this.activeCutIn = {
      jpName,
      enName,
      words,
      pilotQuote,
      accentColor,
      secondaryColor,
      duration,
      age: 0,
      character
    };
  }

  triggerFlash(color = '#ffffff', alpha = 0.85) {
    this.screenFlash.color = color;
    this.screenFlash.alpha = alpha;
  }

  setSpeedlines(active, intensity = 0.7, mode = 'radial', color = '#ffffff') {
    this.speedlines.active = active;
    this.speedlines.intensity = intensity;
    this.speedlines.mode = mode;
    this.speedlines.color = color;
  }

  spawnPopup({ text, subtext = '', x = 0.5, y = 0.42, color = '#ffe228', scale = 1.0, duration = 1.15 }) {
    this.popups.push({
      text,
      subtext,
      x,
      y,
      color,
      scale,
      duration,
      age: 0
    });
  }

  updateAndRender(dt, time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Anime Speedlines Layer (Radial flight/charge or Diagonal slash)
    if (this.speedlines.active && this.speedlines.intensity > 0.02) {
      this.drawSpeedlines(ctx, time, this.speedlines.intensity, this.speedlines.mode, this.speedlines.color);
    }

    // 2. Active Animated Pilot Shout Cut-In + Giant Weapon Lettering!
    if (this.activeCutIn) {
      this.activeCutIn.age += dt;
      if (this.activeCutIn.age >= this.activeCutIn.duration) {
        this.activeCutIn = null;
      } else {
        this.drawPilotCutIn(ctx, this.activeCutIn, time);
      }
    }

    // 3. Comic Impact Popups ("WEAK!!", "1 MORE!!", "COUNTER!!", Damage Numbers!)
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += dt;
      if (p.age >= p.duration) {
        this.popups.splice(i, 1);
      } else {
        this.drawPopup(ctx, p);
      }
    }

    // 4. Screen Flash Fadeout
    if (this.screenFlash.alpha > 0.01) {
      ctx.fillStyle = this.screenFlash.color;
      ctx.globalAlpha = this.screenFlash.alpha;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1.0;
      this.screenFlash.alpha = Math.max(0, this.screenFlash.alpha - dt * 2.8);
    }

    ctx.restore();
  }

  drawSpeedlines(ctx, time, intensity, mode, color) {
    const w = this.width;
    const h = this.height;
    // Step on 12fps anime cel frames!
    const frameSeed = Math.floor(time * 14);

    ctx.save();
    if (mode === 'radial') {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.hypot(w, h) * 0.65;
      const innerR = Math.min(w, h) * (0.36 - intensity * 0.08);
      const count = Math.floor(54 * intensity);

      ctx.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const hash = Math.sin(i * 91.7 + frameSeed * 17.3) * 0.5 + 0.5;
        const ang = (i / count) * Math.PI * 2 + hash * 0.09;
        const rStart = innerR + hash * 85;
        const widthAng = 0.008 + (hash * 0.018 * intensity);

        ctx.globalAlpha = (0.28 + hash * 0.55) * intensity;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rStart, cy + Math.sin(ang) * rStart);
        ctx.lineTo(cx + Math.cos(ang - widthAng) * maxR, cy + Math.sin(ang - widthAng) * maxR);
        ctx.lineTo(cx + Math.cos(ang + widthAng) * maxR, cy + Math.sin(ang + widthAng) * maxR);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Diagonal high-speed action lines
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(-0.22);
      const count = Math.floor(38 * intensity);
      for (let i = 0; i < count; i++) {
        const hash = Math.sin(i * 73.1 + frameSeed * 23.7) * 0.5 + 0.5;
        const y = (hash - 0.5) * h * 1.25;
        const thickness = 2 + hash * 7;
        ctx.fillStyle = i % 5 === 0 ? '#ffd21f' : color;
        ctx.globalAlpha = (0.3 + hash * 0.5) * intensity;
        ctx.fillRect(-w * 0.8, y, w * 1.6, thickness);
      }
    }
    ctx.restore();
  }

  /**
   * Renders the Persona-5-meets-1978-Super-Robot Diagonal Animated Pilot Shout Cut-In
   * + Giant Kinetic Weapon Callout Typography!
   */
  drawPilotCutIn(ctx, c, time) {
    const w = this.width;
    const h = this.height;
    const t = c.age;
    const dur = c.duration;

    // Fast punchy slide-in (0.14s) and crisp slash-out (last 0.18s)
    const enter = Math.min(1, t / 0.14);
    const exit = t > dur - 0.18 ? Math.max(0, (dur - t) / 0.18) : 1;
    const openFactor = enter * exit;
    if (openFactor <= 0.01) return;

    // 12fps "on-twos" anime cel animation clock!
    const celFrame = Math.floor(t * 12);
    // Syllable mouth pattern: rhythmic shouting flap ("RO - KE - TTO ... PAAAAN - CHI!!")
    const mouthPattern = [0.2, 0.95, 0.45, 1.0, 0.3, 0.9, 1.0, 1.0, 0.65, 1.0, 0.95, 0.35];
    const mouthOpen = mouthPattern[celFrame % mouthPattern.length];
    const celJitterX = ((celFrame * 17) % 3 - 1) * 1.6;
    const celJitterY = ((celFrame * 31) % 3 - 1) * 1.6;

    ctx.save();

    // Darken background slightly for theatrical anime contrast
    ctx.fillStyle = 'rgba(8, 5, 18, 0.44)';
    ctx.globalAlpha = openFactor;
    ctx.fillRect(0, 0, w, h);

    // --- DIAGONAL SAKUGA SLASH PANEL ---
    const panelH = Math.min(340, h * 0.44) * openFactor;
    const centerY = h * 0.46;

    ctx.save();
    ctx.translate(w * 0.5, centerY);
    ctx.rotate(-0.11); // Signature -6.3° Persona 5 / Super Robot diagonal cut!

    // Outer thick ink border + glowing gold/crimson frame
    ctx.fillStyle = '#0d0712';
    ctx.fillRect(-w * 0.75, -panelH * 0.5 - 12, w * 1.5, panelH + 24);
    ctx.fillStyle = c.secondaryColor;
    ctx.fillRect(-w * 0.75, -panelH * 0.5 - 6, w * 1.5, panelH + 12);

    // Clip interior of the diagonal slash window
    ctx.beginPath();
    ctx.rect(-w * 0.75, -panelH * 0.5, w * 1.5, panelH);
    ctx.clip();

    // Psychedelic 1978 Toei high-speed action stripe background!
    const bgGrad = ctx.createLinearGradient(-w * 0.6, 0, w * 0.6, 0);
    bgGrad.addColorStop(0, '#180826');
    bgGrad.addColorStop(0.35, c.accentColor);
    bgGrad.addColorStop(0.75, '#8c0b24');
    bgGrad.addColorStop(1, '#12061c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-w * 0.75, -panelH * 0.5, w * 1.5, panelH);

    // Streaking neon 1978 speed bars inside the slash window
    for (let i = 0; i < 28; i++) {
      const sy = (((i * 43) % 100) / 100 - 0.5) * panelH;
      const sx = -w * 0.75 + (((celFrame * 140 + i * 190) % Math.floor(w * 1.5)));
      const sw = 140 + (i % 5) * 95;
      const sh = 3 + (i % 4) * 5;
      ctx.fillStyle = i % 3 === 0 ? '#fff6a8' : i % 3 === 1 ? c.secondaryColor : '#ff6b3d';
      ctx.globalAlpha = 0.72;
      ctx.fillRect(sx - w * 0.3, sy, sw, sh);
    }
    ctx.globalAlpha = 1.0;

    // --- ANIMATED CLOSE-UP OF KENJI KABUTO SHOUTING (Left-Center of Slash Window) ---
    const portraitScale = Math.min(1.22, (h / 720) * 1.08);
    ctx.save();
    const slideOffset = (1 - enter) * -220;
    ctx.translate(-w * 0.25 + slideOffset + celJitterX, panelH * 0.06 + celJitterY);
    ctx.scale(portraitScale, portraitScale);

    if (c.character === 'drakul') {
      this.drawDrakulCel(ctx, mouthOpen, celFrame, t);
    } else {
      this.drawKenjiShoutCel(ctx, mouthOpen, celFrame, t);
    }
    ctx.restore();

    ctx.restore(); // End clipped diagonal panel

    // --- GIANT WEAPON CALLOUT LETTERING (Right-Center, overlapping the slash frame!) ---
    ctx.save();
    const textX = w * 0.60;
    const textY = centerY - panelH * 0.08;
    ctx.translate(textX, textY);
    ctx.rotate(-0.09);

    // 1. Top Pilot Quote Tag + Blazing Japanese Katakana/Kanji Sub-header!
    if (t > 0.06) {
      const jpPop = Math.min(1, (t - 0.06) / 0.1);
      ctx.save();
      ctx.scale(0.7 + jpPop * 0.3, 0.7 + jpPop * 0.3);

      // Black slanted badge behind Japanese callout
      ctx.font = '900 30px "Dela Gothic One", "Noto Sans JP", "Hiragino Kaku Gothic ProN", sans-serif';
      const jpW = ctx.measureText(c.jpName).width;
      ctx.fillStyle = '#0e0714';
      ctx.beginPath();
      ctx.moveTo(-jpW * 0.5 - 28, -94);
      ctx.lineTo(jpW * 0.5 + 36, -94);
      ctx.lineTo(jpW * 0.5 + 20, -44);
      ctx.lineTo(-jpW * 0.5 - 42, -44);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = c.secondaryColor;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = c.secondaryColor;
      ctx.fillText(c.jpName, 0, -68);
      ctx.restore();
    }

    // 2. Colossal Staggered Metallic-Chrome English Weapon Name!
    const baseFontSize = Math.min(84, Math.max(46, Math.floor(w * 0.056)));
    const lines = c.words.length > 2
      ? [c.words.slice(0, Math.ceil(c.words.length / 2)).join(' '), c.words.slice(Math.ceil(c.words.length / 2)).join(' ')]
      : c.words;

    lines.forEach((line, idx) => {
      const delay = 0.08 + idx * 0.14;
      if (t < delay) return;
      const slam = Math.min(1, (t - delay) / 0.11);
      // Overshoot slam scale: starts huge (1.9x) and slams down to 1.0x!
      const s = slam < 1 ? 1.9 - 0.9 * slam : 1.0 + Math.sin((t - delay) * 26) * 0.018;
      const lineY = idx * (baseFontSize * 0.96) + (lines.length === 1 ? 18 : -8);

      ctx.save();
      ctx.translate(idx * 18, lineY);
      ctx.scale(s, s);

      ctx.font = `900 italic ${baseFontSize}px "Russo One", "Black Ops One", "Impact", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Deep 3D block comic extrusion shadow
      ctx.fillStyle = '#09040e';
      ctx.fillText(line, 9, 10);

      // Thick outer white/gold shock rim
      ctx.lineJoin = 'round';
      ctx.lineWidth = 17;
      ctx.strokeStyle = '#0d0614';
      ctx.strokeText(line, 0, 0);

      ctx.lineWidth = 8;
      ctx.strokeStyle = '#fff8d6';
      ctx.strokeText(line, 0, 0);

      // Metallic 1978 Super-Robot Fire Chrome Fill!
      const grad = ctx.createLinearGradient(0, -baseFontSize * 0.55, 0, baseFontSize * 0.55);
      grad.addColorStop(0.0, '#fff9b0');
      grad.addColorStop(0.42, c.secondaryColor);
      grad.addColorStop(0.54, '#ffffff');
      grad.addColorStop(0.65, c.accentColor);
      grad.addColorStop(1.0, '#ffe033');
      ctx.fillStyle = grad;
      ctx.fillText(line, 0, 0);

      ctx.restore();
    });

    ctx.restore();
    ctx.restore();
  }

  /**
   * Hand-Crafted Multi-Layer 1978 Anime Cel Illustration of KENJI KABUTO Shouting in the Cockpit!
   * Includes animated jaw/mouth syllables, trembling anime eye highlights behind translucent amber visor,
   * furrowing eyebrows, flapping yellow scarf, winged red helmet, and gloved hands slamming twin throttles!
   */
  drawKenjiShoutCel(ctx, mouthOpen, celFrame, time) {
    const ink = '#140912';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Cockpit HUD target rings faintly glowing behind pilot inside the slash window!
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 240, 150, 0.24)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -10, 142, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -10, 172, -0.7, 0.9);
    ctx.stroke();
    ctx.restore();

    // 1. Flapping Yellow Hero Scarf behind shoulders (12fps wave!)
    const scarfWave = (celFrame % 3 - 1) * 8;
    ctx.save();
    ctx.fillStyle = '#ffd21a';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-65, 95);
    ctx.quadraticCurveTo(-155, 65 + scarfWave, -235, 92 - scarfWave * 1.3);
    ctx.lineTo(-215, 138 - scarfWave);
    ctx.quadraticCurveTo(-135, 118 + scarfWave, -55, 132);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. Crimson & White Vyber Pilot Suit Shoulders & High V-Collar
    ctx.fillStyle = '#d91c24';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-135, 180);
    ctx.lineTo(-105, 96);
    ctx.lineTo(115, 98);
    ctx.lineTo(148, 180);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White V-Collar lapels
    ctx.fillStyle = '#f2f5fc';
    ctx.beginPath();
    ctx.moveTo(-68, 92);
    ctx.lineTo(4, 168);
    ctx.lineTo(74, 92);
    ctx.lineTo(42, 86);
    ctx.lineTo(4, 134);
    ctx.lineTo(-40, 86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Yellow scarf knot at throat
    ctx.fillStyle = '#ffbe14';
    ctx.beginPath();
    ctx.ellipse(2, 102, 54, 21, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. Kenji's Face & Animated Jaw (shifts slightly downward as mouth opens wide!)
    const jawDrop = mouthOpen * 11;
    ctx.fillStyle = '#ffcca6';
    ctx.beginPath();
    ctx.moveTo(-66, -32);
    ctx.lineTo(-62, 34 + jawDrop * 0.3);
    ctx.lineTo(-26, 84 + jawDrop);
    ctx.lineTo(16, 90 + jawDrop); // Strong heroic chin tilted 3/4 right!
    ctx.lineTo(58, 52 + jawDrop * 0.5);
    ctx.lineTo(68, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Classic 70s cel shadow along left cheek, jawline, and under helmet brow!
    ctx.fillStyle = '#d48763';
    ctx.beginPath();
    ctx.moveTo(-65, -28);
    ctx.lineTo(-61, 34 + jawDrop * 0.3);
    ctx.lineTo(-25, 83 + jawDrop);
    ctx.lineTo(-4, 86 + jawDrop);
    ctx.lineTo(-34, 34);
    ctx.lineTo(-36, -15);
    ctx.closePath();
    ctx.fill();

    // Feathered 1978 Go Nagai wild dark-brown sideburns & hair spikes framing temples & cheeks!
    ctx.fillStyle = '#24100c';
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      if (s === -1) {
        ctx.moveTo(-72, -26);
        ctx.lineTo(-44, 14);
        ctx.lineTo(-56, 20);
        ctx.lineTo(-42, 46);
        ctx.lineTo(-58, 42);
        ctx.lineTo(-52, 62);
        ctx.lineTo(-78, 26);
      } else {
        ctx.moveTo(68, -26);
        ctx.lineTo(50, 16);
        ctx.lineTo(62, 22);
        ctx.lineTo(48, 46);
        ctx.lineTo(64, 42);
        ctx.lineTo(76, 18);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Authentic 1978 anime ink cheek/jaw action hatch lines!
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-46, 30); ctx.lineTo(-36, 36);
    ctx.moveTo(-44, 39); ctx.lineTo(-34, 45);
    ctx.moveTo(42, 34);  ctx.lineTo(50, 30);
    ctx.stroke();

    // 4. Sculpted Anime Nose + Intensity Cheek Lines
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(12, -8);
    ctx.lineTo(25, 22);
    ctx.lineTo(9, 27);
    ctx.stroke();
    // Nose cel shadow triangle
    ctx.fillStyle = '#c97855';
    ctx.beginPath();
    ctx.moveTo(11, 2);
    ctx.lineTo(22, 22);
    ctx.lineTo(8, 26);
    ctx.closePath();
    ctx.fill();

    // 5. ANIMATED SHOUTING MOUTH (5-state 12fps syllable sync!)
    const my = 48 + jawDrop * 0.42;
    const mh = 8 + mouthOpen * 27;
    const mw = 28 + mouthOpen * 9;

    ctx.save();
    ctx.translate(8, my);
    ctx.beginPath();
    ctx.moveTo(-mw, -mh * 0.35);
    ctx.quadraticCurveTo(2, -mh * 0.55, mw, -mh * 0.25);
    ctx.quadraticCurveTo(mw * 0.85, mh * 0.72, 2, mh * 0.78);
    ctx.quadraticCurveTo(-mw * 0.9, mh * 0.68, -mw, -mh * 0.35);
    ctx.closePath();

    if (mouthOpen < 0.28) {
      // Gritted clenched white teeth!
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-mw + 4, 2);
      ctx.lineTo(mw - 4, 2);
      ctx.stroke();
    } else {
      // Wide roaring anime shout! Dark crimson interior + white upper/lower teeth + pink tongue!
      ctx.fillStyle = '#590818';
      ctx.fill();
      ctx.save();
      ctx.clip();

      // Tongue cel
      ctx.fillStyle = '#e04f68';
      ctx.beginPath();
      ctx.ellipse(2, mh * 0.55, mw * 0.68, mh * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Upper & lower teeth strips
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-mw, -mh * 0.55, mw * 2, 7.5);
      if (mouthOpen < 0.7) {
        ctx.fillRect(-mw, mh * 0.45, mw * 2, 5.5);
      }
      ctx.restore();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    ctx.restore();

    // Chin grit line
    ctx.beginPath();
    ctx.moveTo(0, 74 + jawDrop * 0.85);
    ctx.lineTo(14, 73 + jawDrop * 0.85);
    ctx.stroke();

    // 6. FIERY 1978 GO NAGAI EYES & FURROWING EYEBROWS!
    const browFurrow = mouthOpen * 4.5;
    const sparkleShift = (celFrame % 2) * 1.4;

    [
      { x: -25, y: -12, scaleX: 0.92 },
      { x: 33, y: -12, scaleX: 1.0 }
    ].forEach((eye, idx) => {
      ctx.save();
      ctx.translate(eye.x, eye.y);
      ctx.scale(eye.scaleX, 1);

      // Crisp white sclera
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-19, 2);
      ctx.quadraticCurveTo(-2, -13, 18, -3);
      ctx.quadraticCurveTo(16, 11, -2, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fiery chestnut-crimson iris + ink pupil
      ctx.fillStyle = '#8c1d18';
      ctx.beginPath();
      ctx.arc(2, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0e0712';
      ctx.beginPath();
      ctx.arc(2, 0, 4.6, 0, Math.PI * 2);
      ctx.fill();

      // Twin trembling 1978 anime white eye-sparkles!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1.5 + sparkleShift, -3.2, 3.1, 0, Math.PI * 2);
      ctx.arc(5.2, 3.2 - sparkleShift * 0.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Thick dramatic upper eyelash stroke
      ctx.lineWidth = 5.0;
      ctx.beginPath();
      ctx.moveTo(-21, 3);
      ctx.quadraticCurveTo(-2, -14, 20, -3);
      ctx.stroke();

      // Thick fierce Go Nagai Eyebrow!
      ctx.fillStyle = '#24100d';
      ctx.beginPath();
      if (idx === 0) {
        ctx.moveTo(-24, -14 - browFurrow * 0.4);
        ctx.lineTo(20, -4 + browFurrow);
        ctx.lineTo(18, -14 + browFurrow);
        ctx.lineTo(-20, -24 - browFurrow * 0.4);
      } else {
        ctx.moveTo(-18, -4 + browFurrow);
        ctx.lineTo(24, -16 - browFurrow * 0.4);
        ctx.lineTo(20, -26 - browFurrow * 0.4);
        ctx.lineTo(-20, -14 + browFurrow);
      }
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    });

    // 7. WINGED CRIMSON VYBER PILOT HELMET & TRANSLUCENT AMBER VISOR!
    // Translucent golden-orange cockpit visor over eyes with animated glare streak!
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-76, -42);
    ctx.lineTo(78, -42);
    ctx.lineTo(70, 8);
    ctx.lineTo(12, -2);
    ctx.lineTo(-68, 10);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 178, 24, 0.34)';
    ctx.fill();

    // Animated diagonal white visor reflection sweep!
    ctx.save();
    ctx.clip();
    const glareX = -90 + ((time * 260) % 240);
    ctx.fillStyle = 'rgba(255, 252, 220, 0.52)';
    ctx.beginPath();
    ctx.moveTo(glareX, -55);
    ctx.lineTo(glareX + 26, -55);
    ctx.lineTo(glareX - 12, 25);
    ctx.lineTo(glareX - 38, 25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 4;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.restore();

    // Crimson Helmet Dome + Side Cheek Guards + Sweeping Golden Ear-Wings!
    ctx.fillStyle = '#e31b23';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, -34, 86, Math.PI * 0.94, Math.PI * 2.06);
    ctx.lineTo(76, -34);
    ctx.lineTo(4, -52);
    ctx.lineTo(-76, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Helmet metallic highlight crescent
    ctx.fillStyle = '#ff6b63';
    ctx.beginPath();
    ctx.ellipse(-34, -84, 28, 10, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // White central helmet crest + Golden V Forehead Emblem!
    ctx.fillStyle = '#f4f7ff';
    ctx.beginPath();
    ctx.moveTo(-16, -124);
    ctx.lineTo(16, -124);
    ctx.lineTo(13, -40);
    ctx.lineTo(-13, -40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffcc18';
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(38, -76);
    ctx.lineTo(24, -82);
    ctx.lineTo(0, -54);
    ctx.lineTo(-24, -82);
    ctx.lineTo(-38, -76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sweeping Golden Ear-Wings on Helmet!
    [-1, 1].forEach((s) => {
      ctx.fillStyle = '#ffbe14';
      ctx.beginPath();
      ctx.moveTo(s * 74, -22);
      ctx.lineTo(s * 124, -68);
      ctx.lineTo(s * 108, -12);
      ctx.lineTo(s * 74, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // 8. FOREGROUND GLOVED HANDS SLAMMING TWIN RED V-THROTTLE LEVERS FORWARD!
    const slamPush = Math.min(1, time % 10 > 0 ? 1 : 0) * (mouthOpen * 6);
    [76, 138].forEach((hx) => {
      ctx.save();
      ctx.translate(hx, 118 - slamPush);
      // Chrome lever shaft
      ctx.strokeStyle = '#9aa8c4';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-6, 70);
      ctx.lineTo(6, 0);
      ctx.stroke();
      // White armored pilot fist gripping red throttle T-handle!
      ctx.fillStyle = '#f0f4fc';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-22, -16, 44, 34, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff2424';
      ctx.beginPath();
      ctx.roundRect(-28, -24, 56, 16, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  /**
   * Rich Multi-Layer 1978 Toei Anime Cel Illustration of Alien Warlord GENERAL DRAKUL!
   */
  drawDrakulCel(ctx, mouthOpen, celFrame, time = 0) {
    const ink = '#10061a';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Flowing Royal Crimson-lined Violet Warlord Cape & High Spiked Collar
    const capeWave = (celFrame % 3 - 1) * 6;
    ctx.fillStyle = '#3b0e63';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-155, 178);
    ctx.lineTo(-132, 22 + capeWave);
    ctx.lineTo(-72, 76);
    ctx.lineTo(74, 76);
    ctx.lineTo(136, 18 - capeWave);
    ctx.lineTo(160, 178);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner crimson cape lining + Golden Vega Emblem Clasp
    ctx.fillStyle = '#9e0e2b';
    ctx.beginPath();
    ctx.moveTo(-105, 175);
    ctx.lineTo(-58, 86);
    ctx.lineTo(58, 86);
    ctx.lineTo(105, 175);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffbe18';
    ctx.beginPath();
    ctx.arc(0, 114, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sculpted Emerald Vega Warlord Face + Dark Jade Cel Shadow
    const jaw = mouthOpen * 12;
    ctx.fillStyle = '#26ad6e';
    ctx.beginPath();
    ctx.moveTo(-64, -36);
    ctx.lineTo(-58, 34);
    ctx.lineTo(-24, 84 + jaw);
    ctx.lineTo(12, 90 + jaw);
    ctx.lineTo(54, 46);
    ctx.lineTo(64, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Left cheek & cheekbone cel shadow
    ctx.fillStyle = '#116342';
    ctx.beginPath();
    ctx.moveTo(-63, -32);
    ctx.lineTo(-57, 34);
    ctx.lineTo(-23, 83 + jaw);
    ctx.lineTo(-4, 86 + jaw);
    ctx.lineTo(-30, 32);
    ctx.lineTo(-34, -20);
    ctx.closePath();
    ctx.fill();

    // Sharp Aquiline Alien Nose & Cheek Scars
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(8, -10);
    ctx.lineTo(22, 22);
    ctx.lineTo(5, 27);
    ctx.stroke();

    // Animated Fanged Snarling Warlord Mouth!
    const my = 50 + jaw * 0.45;
    const mh = 9 + mouthOpen * 22;
    ctx.save();
    ctx.translate(4, my);
    ctx.fillStyle = '#45051c';
    ctx.beginPath();
    ctx.moveTo(-28, -mh * 0.35);
    ctx.lineTo(28, -mh * 0.3);
    ctx.lineTo(22, mh * 0.72);
    ctx.lineTo(-22, mh * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sharp white alien fangs!
    ctx.fillStyle = '#f2f7ff';
    [-18, -6, 6, 18].forEach((fx, idx) => {
      ctx.beginPath();
      ctx.moveTo(fx - 4, -mh * 0.32);
      ctx.lineTo(fx, -mh * 0.32 + (idx === 0 || idx === 3 ? 13 : 8));
      ctx.lineTo(fx + 4, -mh * 0.32);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();

    // Fierce Glowing Yellow-Sclera Crimson-Pupil Alien Eyes + Jagged Black Brows!
    [-24, 28].forEach((ex, idx) => {
      ctx.save();
      ctx.translate(ex, -10);
      ctx.fillStyle = '#ffe84d';
      ctx.beginPath();
      ctx.moveTo(-18, idx === 0 ? -4 : 3);
      ctx.lineTo(18, idx === 0 ? 4 : -5);
      ctx.lineTo(14, 11);
      ctx.lineTo(-14, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff1238';
      ctx.beginPath();
      ctx.arc(1, 3, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Jagged Warlord Brow
      ctx.fillStyle = '#0c291e';
      ctx.beginPath();
      ctx.moveTo(-22, idx === 0 ? -16 : -6);
      ctx.lineTo(20, idx === 0 ? -4 : -18);
      ctx.lineTo(18, idx === 0 ? -12 : -26);
      ctx.lineTo(-18, idx === 0 ? -24 : -14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Horned Bronze Vega War-Helmet + Glowing Magenta Forehead Crystal!
    ctx.fillStyle = '#d9961c';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-68, -28);
    ctx.lineTo(-122, -112);
    ctx.lineTo(-48, -62);
    ctx.lineTo(-22, -96);
    ctx.lineTo(0, -72);
    ctx.lineTo(22, -96);
    ctx.lineTo(48, -62);
    ctx.lineTo(122, -112);
    ctx.lineTo(68, -28);
    ctx.lineTo(0, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff1e7a';
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(13, -54);
    ctx.lineTo(0, -34);
    ctx.lineTo(-13, -54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  drawPopup(ctx, p) {
    const t = p.age / p.duration;
    const pop = t < 0.16 ? 0.5 + (t / 0.16) * 0.75 : t < 0.28 ? 1.25 - ((t - 0.16) / 0.12) * 0.25 : 1.0;
    const alpha = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1.0;

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(p.x * this.width, p.y * this.height - t * 44);
    ctx.rotate(-0.08);
    ctx.scale(pop * p.scale, pop * p.scale);

    ctx.font = '900 italic 48px "Russo One", "Impact", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#0d0614';
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, 0, 0);

    if (p.subtext) {
      ctx.font = '800 20px "Chakra Petch", sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeText(p.subtext, 0, 36);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(p.subtext, 0, 36);
    }
    ctx.restore();
  }
}

/**
 * Draws a crisp 1978 Anime Radio Comms Portrait onto a small HUD <canvas> (110x110)
 * Supports 'kenji', 'kenji_civ', 'tachibana', and 'drakul'!
 */
export function drawCommsPortrait(canvas, speaker = 'tachibana', mouthOpen = 0.4) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  // CRT Radar Grid Background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (speaker === 'drakul') {
    bg.addColorStop(0, '#2a0b3d');
    bg.addColorStop(1, '#10041c');
  } else if (speaker === 'tachibana') {
    bg.addColorStop(0, '#102e4a');
    bg.addColorStop(1, '#071426');
  } else {
    bg.addColorStop(0, '#4a101c');
    bg.addColorStop(1, '#180612');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle radar scanlines
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.translate(w * 0.5, h * 0.56);
  const s = w / 150;
  ctx.scale(s, s);
  const ink = '#120814';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';

  if (speaker === 'tachibana') {
    // Prof. Genzo Tachibana: White lab coat, orange turtle-neck, gray swept hair, stern mustache & tinted 70s amber glasses!
    ctx.fillStyle = '#eef3fa';
    ctx.beginPath();
    ctx.moveTo(-64, 70);
    ctx.lineTo(-46, 26);
    ctx.lineTo(46, 26);
    ctx.lineTo(64, 70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d95b1c';
    ctx.beginPath();
    ctx.moveTo(-22, 26);
    ctx.lineTo(0, 66);
    ctx.lineTo(22, 26);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = '#f2be99';
    ctx.beginPath();
    ctx.roundRect(-30, -38, 60, 68, 16);
    ctx.fill();
    ctx.stroke();

    // Swept Iron-Gray Professor Hair & Mustache
    ctx.fillStyle = '#8b97ad';
    ctx.beginPath();
    ctx.moveTo(-34, -14);
    ctx.lineTo(-36, -44);
    ctx.lineTo(0, -54);
    ctx.lineTo(36, -44);
    ctx.lineTo(34, -14);
    ctx.lineTo(24, -30);
    ctx.lineTo(-24, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mustache & talking mouth
    ctx.fillStyle = '#3a1218';
    ctx.fillRect(-10, 14, 20, 4 + mouthOpen * 8);
    ctx.fillStyle = '#7c889e';
    ctx.beginPath();
    ctx.moveTo(-18, 13);
    ctx.lineTo(0, 7);
    ctx.lineTo(18, 13);
    ctx.lineTo(14, 17);
    ctx.lineTo(-14, 17);
    ctx.closePath();
    ctx.fill();

    // Tinted 1978 Amber Square Glasses with white glint!
    ctx.fillStyle = 'rgba(255, 175, 36, 0.78)';
    ctx.fillRect(-26, -18, 22, 15);
    ctx.fillRect(4, -18, 22, 15);
    ctx.strokeRect(-26, -18, 22, 15);
    ctx.strokeRect(4, -18, 22, 15);
    ctx.beginPath();
    ctx.moveTo(-4, -11);
    ctx.lineTo(4, -11);
    ctx.stroke();
  } else if (speaker === 'drakul') {
    // General Drakul mini comms portrait
    ctx.fillStyle = '#521880';
    ctx.beginPath();
    ctx.moveTo(-66, 70);
    ctx.lineTo(-50, 14);
    ctx.lineTo(0, 42);
    ctx.lineTo(50, 14);
    ctx.lineTo(66, 70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#25a86a';
    ctx.beginPath();
    ctx.moveTo(-30, -34);
    ctx.lineTo(-26, 22);
    ctx.lineTo(0, 42);
    ctx.lineTo(26, 22);
    ctx.lineTo(30, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff194d';
    ctx.fillRect(-20, -12, 13, 6);
    ctx.fillRect(7, -12, 13, 6);

    ctx.fillStyle = '#4a0622';
    ctx.fillRect(-11, 16, 22, 4 + mouthOpen * 9);

    ctx.fillStyle = '#dea022';
    ctx.beginPath();
    ctx.moveTo(-34, -26);
    ctx.lineTo(-58, -62);
    ctx.lineTo(-16, -40);
    ctx.lineTo(0, -56);
    ctx.lineTo(16, -40);
    ctx.lineTo(58, -62);
    ctx.lineTo(34, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Kenji Kabuto (Civilian or Pilot Helmet!)
    const isCiv = speaker === 'kenji_civ';
    ctx.fillStyle = isCiv ? '#225cc9' : '#e01b24';
    ctx.beginPath();
    ctx.moveTo(-62, 70);
    ctx.lineTo(-46, 28);
    ctx.lineTo(46, 28);
    ctx.lineTo(62, 70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Yellow Scarf
    ctx.fillStyle = '#ffd018';
    ctx.beginPath();
    ctx.ellipse(0, 30, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = '#ffcca6';
    ctx.beginPath();
    ctx.roundRect(-28, -34, 56, 60, 18);
    ctx.fill();
    ctx.stroke();

    // Eyes & eyebrows
    ctx.fillStyle = '#180910';
    ctx.fillRect(-19, -11, 10, 8);
    ctx.fillRect(9, -11, 10, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-17, -10, 3, 3);
    ctx.fillRect(11, -10, 3, 3);

    // Mouth
    ctx.fillStyle = '#6b0b1c';
    ctx.fillRect(-9, 10, 18, 4 + mouthOpen * 9);

    if (isCiv) {
      // Spiky 70s Go Nagai brown hair!
      ctx.fillStyle = '#2b140f';
      ctx.beginPath();
      ctx.moveTo(-34, -12);
      ctx.lineTo(-44, -34);
      ctx.lineTo(-22, -48);
      ctx.lineTo(0, -58);
      ctx.lineTo(24, -48);
      ctx.lineTo(44, -32);
      ctx.lineTo(32, -10);
      ctx.lineTo(16, -26);
      ctx.lineTo(0, -18);
      ctx.lineTo(-16, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Red Winged Vyber Helmet + Amber Visor!
      ctx.fillStyle = 'rgba(255, 180, 24, 0.42)';
      ctx.fillRect(-30, -20, 60, 18);
      ctx.strokeRect(-30, -20, 60, 18);

      ctx.fillStyle = '#e01b24';
      ctx.beginPath();
      ctx.arc(0, -20, 34, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffbe14';
      ctx.beginPath();
      ctx.moveTo(-32, -16);
      ctx.lineTo(-54, -38);
      ctx.lineTo(-34, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(32, -16);
      ctx.lineTo(54, -38);
      ctx.lineTo(34, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}
