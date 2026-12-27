import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';

import { AnimeFilmShader, updateMaterialsForCamera, updateAnimeLighting } from './shaders.js';
import { createAnimeSkyDome, buildTokyoBayArena } from './environments.js';
import { buildVyber5, buildGorgos } from './models.js';
import { SakugaOverlay, drawCommsPortrait } from './cutin.js';
import { AudioEngine } from './audio.js';
import { LaunchSequenceController } from './launch.js';
import { CombatController, WEAPON_CATALOG, SPIRIT_CATALOG } from './combat.js';

/**
 * Custom EffectComposer Pass that renders Three.js Scene + Inverted-Hull Cel Ink Outlines
 */
class OutlineRenderPass extends Pass {
  constructor(scene, camera, outlineEffect) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.outlineEffect = outlineEffect;
    this.needsSwap = false;
  }

  render(renderer, writeBuffer, readBuffer) {
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.clear(true, true, true);
    this.outlineEffect.render(this.scene, this.camera);
  }
}

/**
 * Unified Keyboard + Mouse Input Manager
 */
class InputManager {
  constructor() {
    this.keys = {};
    this.justPressed = {};
    this.actionQueued = false;
    this.mouseDown = false;
    this.mouseActive = false;
    this.mouseNDC = { x: 0, y: 0 };

    window.addEventListener('keydown', (e) => {
      if (!this.keys[e.code]) {
        this.justPressed[e.code] = true;
        if (e.code === 'Space' || e.code === 'Enter') {
          this.actionQueued = true;
        }
      }
      this.keys[e.code] = true;
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('mousemove', (e) => {
      this.mouseActive = true;
      this.mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseNDC.y = -((e.clientY / window.innerHeight) * 2 - 1);
    });

    window.addEventListener('mousedown', (e) => {
      // Only queue world action if not clicking a UI menu button (except prompt/QTE buttons which explicitly trigger action!)
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (e.button === 0 && tag !== 'button') {
        this.mouseDown = true;
        this.actionQueued = true;
      }
    });

    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
  }

  getAxisX() {
    let x = 0;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;
    return x;
  }

  getAxisY() {
    let y = 0;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) y -= 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) y += 1;
    return y;
  }

  isActionHeld() {
    return !!(this.keys['Space'] || this.mouseDown);
  }

  triggerAction() {
    this.actionQueued = true;
  }

  consumeAction() {
    if (this.actionQueued) {
      this.actionQueued = false;
      return true;
    }
    return false;
  }

  consumeKey(code) {
    if (this.justPressed[code]) {
      this.justPressed[code] = false;
      return true;
    }
    return false;
  }

  endFrame() {
    this.justPressed = {};
  }
}

/**
 * UI Bridge connecting HTML Persona-5 / 1978 Mecha HUD, Animated Radio Comms, and Sakuga Post-FX
 */
class UIManager {
  constructor(filmPass, input) {
    this.filmPass = filmPass;
    this.input = input;

    this.elTitle = document.getElementById('title-screen');
    this.elBriefing = document.getElementById('briefing-screen');
    this.elVictory = document.getElementById('victory-screen');
    this.elLaunchHud = document.getElementById('launch-hud');
    this.elCombatHud = document.getElementById('combat-hud');

    // Comms state
    this.elCommsBox = document.getElementById('comms-box');
    this.elCommsCanvas = document.getElementById('comms-canvas');
    this.elCommsSpeaker = document.getElementById('comms-speaker');
    this.elCommsText = document.getElementById('comms-text');
    this.commsTimer = 0;
    this.commsSpeakerId = 'tachibana';

    // Impact Frame timer
    this.impactTimer = 0;

    // Briefing portrait
    this.briefingCanvas = document.getElementById('briefing-portrait');

    // Clickable Launch Prompt & Combat QTE Counter Buttons -> directly queue Action!
    const launchPromptBtn = document.getElementById('launch-prompt-btn');
    launchPromptBtn.addEventListener('click', () => this.input.triggerAction());

    this.elCounterBtn = document.getElementById('counter-qte-btn');
    this.elCounterLabel = document.getElementById('qte-label');
    this.elCounterBar = document.getElementById('qte-bar-fill');
    this.elCounterBtn.addEventListener('click', () => this.input.triggerAction());
  }

  showScreen(name) {
    this.elTitle.classList.toggle('active', name === 'TITLE');
    this.elBriefing.classList.toggle('active', name === 'BRIEFING');
    this.elVictory.classList.toggle('active', name === 'VICTORY');
  }

  TriggerImpactFrame(mode = 1, duration = 0.12) {
    this.filmPass.uniforms.uImpactMode.value = mode;
    this.impactTimer = duration;
  }

  showComms(speakerId, speakerName, text, duration = 4.0) {
    this.commsSpeakerId = speakerId;
    this.commsTimer = duration;
    this.elCommsSpeaker.textContent = speakerName;
    this.elCommsText.textContent = `“${text}”`;
    this.elCommsBox.classList.remove('hidden');
    drawCommsPortrait(this.elCommsCanvas, speakerId, 0.5);
  }

  hideComms() {
    this.commsTimer = 0;
    this.elCommsBox.classList.add('hidden');
  }

  setLaunchHUD({
    visible = false,
    stageTitle = '',
    objective = '',
    syncRate = 82,
    progress = 0,
    promptText = '',
    reticle = null
  }) {
    this.elLaunchHud.classList.toggle('hidden', !visible);
    if (!visible) return;

    document.getElementById('launch-stage-title').textContent = stageTitle;
    document.getElementById('launch-objective').textContent = objective;
    document.getElementById('launch-sync-val').textContent = `${syncRate}%`;
    document.getElementById('launch-progress-fill').style.width = `${Math.round(THREE.MathUtils.clamp(progress, 0, 1) * 100)}%`;

    const promptBtn = document.getElementById('launch-prompt-btn');
    if (promptText) {
      promptBtn.textContent = promptText;
      promptBtn.classList.remove('hidden');
    } else {
      promptBtn.classList.add('hidden');
    }

    const retWrap = document.getElementById('dock-reticle-wrap');
    if (reticle && reticle.visible) {
      retWrap.classList.remove('hidden');
      const ring = retWrap.querySelector('.dock-outer-ring');
      ring.classList.toggle('aligned', !!reticle.aligned);
      const pip = document.getElementById('dock-pip');
      const px = THREE.MathUtils.clamp(reticle.offsetX, -1, 1) * 82;
      const py = THREE.MathUtils.clamp(reticle.offsetY, -1, 1) * 82;
      pip.style.transform = `translate(${px}px, ${py}px) rotate(45deg)`;
    } else {
      retWrap.classList.add('hidden');
    }
  }

  setCombatHUD({ visible = false, stats = null, finisherReady = false, menuMode = 'HIDDEN' }) {
    this.elCombatHud.classList.toggle('hidden', !visible);
    if (!visible || !stats) return;

    // Boss Status
    const bossPct = Math.max(0, (stats.enemyHp / stats.enemyMaxHp) * 100);
    document.getElementById('boss-hp-fill').style.width = `${bossPct}%`;
    document.getElementById('boss-hp-text').textContent = `${stats.enemyHp} / ${stats.enemyMaxHp} HP`;
    document.getElementById('boss-phase-tag').textContent = stats.phase === 1
      ? 'PHASE I // SAUCER BUZZSAW GUARD'
      : 'PHASE II // DORSAL PLASMA OVERDRIVE';
    document.getElementById('boss-weak-badge').textContent = stats.scanned
      ? `WEAK: ${stats.weakness}`
      : (stats.phase === 1 ? 'WEAK: ??? (TRY SLASH / SCAN)' : 'WEAK: ??? (CORE EXPOSED!)');

    // Vyber 5 Gauges
    document.getElementById('vyber-hp-text').textContent = `${stats.hp} / ${stats.maxHp}`;
    document.getElementById('vyber-hp-fill').style.width = `${Math.round((stats.hp / stats.maxHp) * 100)}%`;

    document.getElementById('vyber-en-text').textContent = `${stats.en} / ${stats.maxEn} EN`;
    document.getElementById('vyber-en-fill').style.width = `${Math.round((stats.en / stats.maxEn) * 100)}%`;

    document.getElementById('vyber-ult-text').textContent = finisherReady ? 'MAX READY!!' : `${stats.chodenji}%`;
    document.getElementById('vyber-ult-fill').style.width = `${Math.min(100, stats.chodenji)}%`;

    // Active Buff Chips
    const buffsEl = document.getElementById('vyber-buffs');
    const chips = [];
    if (stats.prepChoice === 'attack') chips.push('OVERDRIVE +20% ATK');
    if (stats.prepChoice === 'armor') chips.push('AUTO-REPAIR');
    if (stats.prepChoice === 'radar') chips.push('RADAR +25% WEAK');
    if (stats.hotBlood) chips.push('HOT BLOOD 1.85x!!');
    if (stats.ironWallTurns > 0) chips.push(`IRON WALL (${stats.ironWallTurns}T)`);
    buffsEl.innerHTML = chips.map((c) => `<span class="buff-chip">${c}</span>`).join('');

    // Persona-5 Command Menu Visibility & Submenus
    const menuWrap = document.getElementById('p5-menu-wrap');
    const mainList = document.getElementById('p5-main-commands');
    const subDrawer = document.getElementById('p5-sub-commands');
    const finisherBtn = document.getElementById('btn-finisher-cmd');
    const finisherTag = document.getElementById('finisher-sub-tag');

    finisherBtn.classList.toggle('locked', !finisherReady);
    finisherTag.textContent = finisherReady ? '超電磁必殺剣・発動可能!!' : `超電磁必殺 (${stats.chodenji}/100%)`;

    if (menuMode === 'HIDDEN') {
      menuWrap.classList.add('hidden');
    } else if (menuMode === 'MAIN') {
      menuWrap.classList.remove('hidden');
      mainList.classList.remove('hidden');
      subDrawer.classList.add('hidden');
    } else {
      menuWrap.classList.remove('hidden');
      mainList.classList.add('hidden');
      subDrawer.classList.remove('hidden');
      this.populateSubmenu(menuMode, stats);
    }
  }

  populateSubmenu(mode, stats) {
    const titleEl = document.getElementById('sub-title');
    const listEl = document.getElementById('sub-items-list');
    listEl.innerHTML = '';

    if (mode === 'WEAPONS') {
      titleEl.textContent = 'VYBER 5 // SUPER WEAPON ARSENAL';
      WEAPON_CATALOG.forEach((w) => {
        const canAfford = stats.en >= w.cost;
        const isKnownWeak = w.type === stats.weakness && (stats.scanned || stats.turnsTaken > 1);
        const btn = document.createElement('button');
        btn.className = `sub-item-btn ${canAfford ? '' : 'disabled'}`;
        btn.dataset.weapon = w.id;
        btn.innerHTML = `
          <div class="sub-top-line">
            <span>[${w.key}] ${w.name} ${isKnownWeak ? '<span class="weak-pill">WEAK!!</span>' : ''}</span>
            <span>${w.cost === 0 ? '0 EN' : `${w.cost} EN`}</span>
          </div>
          <div class="sub-desc-line">${w.desc}</div>
        `;
        btn.addEventListener('click', () => {
          if (this.onCombatCommand) this.onCombatCommand('USE_WEAPON', w.id);
        });
        listEl.appendChild(btn);
      });
    } else if (mode === 'SPIRIT') {
      titleEl.textContent = 'KENJI KABUTO // SPIRIT & TACTICAL RADAR';
      SPIRIT_CATALOG.forEach((sp) => {
        const canAfford = stats.en >= sp.cost;
        const btn = document.createElement('button');
        btn.className = `sub-item-btn ${canAfford ? '' : 'disabled'}`;
        btn.dataset.spirit = sp.id;
        btn.innerHTML = `
          <div class="sub-top-line">
            <span>[${sp.key}] ${sp.name}</span>
            <span>${sp.cost} EN</span>
          </div>
          <div class="sub-desc-line">${sp.desc}</div>
        `;
        btn.addEventListener('click', () => {
          if (this.onCombatCommand) this.onCombatCommand('USE_SPIRIT', sp.id);
        });
        listEl.appendChild(btn);
      });
    }
  }

  showCounterPrompt(label, durationSec) {
    this.elCounterLabel.textContent = label;
    this.elCounterBar.style.width = '100%';
    this.elCounterBtn.classList.remove('hidden');
  }

  updateCounterTimer(remainingFrac) {
    this.elCounterBar.style.width = `${Math.round(THREE.MathUtils.clamp(remainingFrac, 0, 1) * 100)}%`;
  }

  hideCounterPrompt() {
    this.elCounterBtn.classList.add('hidden');
  }

  update(dt, time) {
    // Decay Sakuga Kanada Impact Flash Frame
    if (this.impactTimer > 0) {
      this.impactTimer -= dt;
      if (this.impactTimer <= 0) {
        this.filmPass.uniforms.uImpactMode.value = 0.0;
      }
    }

    // Animate 12fps talking mouth on active Comms Box & Briefing Portrait!
    const mouthFlap = (Math.floor(time * 10) % 3) * 0.42;
    if (this.commsTimer > 0) {
      this.commsTimer -= dt;
      drawCommsPortrait(this.elCommsCanvas, this.commsSpeakerId, mouthFlap);
      if (this.commsTimer <= 0) {
        this.elCommsBox.classList.add('hidden');
      }
    }

    if (this.elBriefing.classList.contains('active')) {
      drawCommsPortrait(this.briefingCanvas, 'tachibana', mouthFlap);
    }
  }
}

/**
 * MASTER VYBER 5 GAME APPLICATION
 */
class Vyber5Game {
  constructor() {
    this.container = document.getElementById('webgl-container');
    this.fxCanvas = document.getElementById('fx-canvas');

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.autoClear = false;
    this.container.appendChild(this.renderer.domElement);

    // Three.js Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.25, 950);

    // 1978 Painted Sky Dome
    this.sky = createAnimeSkyDome();
    this.scene.add(this.sky.mesh);

    // Inverted-Hull Ink Outline Effect + 1978 Broadcast Cel Post-Processing Composer
    this.outlineEffect = new OutlineEffect(this.renderer, {
      defaultThickness: 0.0042,
      defaultColor: [0.07, 0.04, 0.10],
      defaultAlpha: 1.0,
      defaultKeepAlive: true
    });

    this.composer = new EffectComposer(this.renderer);
    this.outlinePass = new OutlineRenderPass(this.scene, this.camera, this.outlineEffect);
    this.composer.addPass(this.outlinePass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.34, // Subtle 1978 optical backlight halation ONLY on emissive eyes, photon beams & explosions!
      0.5,
      0.98
    );
    this.composer.addPass(this.bloomPass);

    this.filmPass = new ShaderPass(AnimeFilmShader);
    this.filmPass.uniforms.uResolution.value.set(
      window.innerWidth * this.renderer.getPixelRatio(),
      window.innerHeight * this.renderer.getPixelRatio()
    );
    this.composer.addPass(this.filmPass);

    // 2D Sakuga Overlay + Input + UI
    this.sakuga = new SakugaOverlay(this.fxCanvas);
    this.input = new InputManager();
    this.ui = new UIManager(this.filmPass, this.input);

    // Game Phase State: 'TITLE' | 'BRIEFING' | 'LAUNCH' | 'COMBAT' | 'VICTORY'
    this.gamePhase = 'TITLE';
    this.selectedProtocol = 'attack';

    // Diorama group used on Title, Briefing & Victory screens
    this.dioramaGroup = new THREE.Group();
    this.scene.add(this.dioramaGroup);
    this.buildTitleDiorama();

    // Playable Launch Sequence & Persona-5 JRPG Combat Controllers
    this.launchCtrl = new LaunchSequenceController({
      scene: this.scene,
      camera: this.camera,
      sky: this.sky,
      sakuga: this.sakuga,
      ui: this.ui,
      input: this.input,
      onComplete: ({ syncRate }) => this.enterCombat(syncRate)
    });

    this.combatCtrl = new CombatController({
      scene: this.scene,
      camera: this.camera,
      sky: this.sky,
      sakuga: this.sakuga,
      ui: this.ui,
      input: this.input,
      onVictory: (summary) => this.enterVictory(summary)
    });

    this.ui.onCombatCommand = (cmd, payload) => this.combatCtrl.handleCommand(cmd, payload);

    this.bindUIEvents();
    window.addEventListener('resize', () => this.onResize());

    this.clock = new THREE.Clock();
    this.elapsed = 0;

    // Expose inspection state for automated verification & debugging
    window.__VYBER_GAME__ = this;

    this.animate();
  }

  buildTitleDiorama() {
    while (this.dioramaGroup.children.length > 0) {
      this.dioramaGroup.remove(this.dioramaGroup.children[0]);
    }
    this.sky.setMood('sunset');
    updateAnimeLighting(new THREE.Vector3(-0.5, 0.78, 0.45), 0xff8c38);

    this.dioramaArena = buildTokyoBayArena();
    this.dioramaGroup.add(this.dioramaArena.group);

    this.dioramaVyber = buildVyber5();
    this.dioramaVyber.setDocked(true);
    this.dioramaVyber.root.position.set(4.5, 0, 5.5);
    this.dioramaVyber.root.rotation.y = -0.38;
    this.dioramaGroup.add(this.dioramaVyber.root);

    this.dioramaGorgos = buildGorgos();
    this.dioramaGorgos.root.position.set(16, 0, -22);
    this.dioramaGorgos.root.rotation.y = -0.45;
    this.dioramaGroup.add(this.dioramaGorgos.root);
  }

  bindUIEvents() {
    // Mute toggle
    const muteBtn = document.getElementById('btn-mute');
    muteBtn.addEventListener('click', () => {
      const muted = AudioEngine.toggleMute();
      muteBtn.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
    });

    // Title -> Start Episode Briefing
    document.getElementById('btn-start-episode').addEventListener('click', () => {
      this.enterBriefing();
    });

    // Briefing Protocol Cards -> Start Playable Launch Sequence!
    document.querySelectorAll('.protocol-card').forEach((card) => {
      card.addEventListener('click', () => {
        const proto = card.dataset.protocol || 'attack';
        this.startLaunchWithProtocol(proto);
      });
    });

    // Combat Main Persona-5 Blades
    document.querySelectorAll('#p5-main-commands .p5-blade').forEach((blade) => {
      blade.addEventListener('click', () => {
        this.combatCtrl.handleCommand(blade.dataset.cmd);
      });
    });

    document.getElementById('btn-sub-back').addEventListener('click', () => {
      this.combatCtrl.handleCommand('BACK');
    });

    // Victory Replay
    document.getElementById('btn-replay').addEventListener('click', () => {
      this.enterBriefing();
    });
  }

  enterBriefing() {
    AudioEngine.init();
    AudioEngine.playMenuConfirm();
    AudioEngine.playSiren();
    AudioEngine.setMusicTheme('alert');

    this.combatCtrl.cleanup();
    this.launchCtrl.cleanup();
    this.dioramaGroup.visible = true;

    this.gamePhase = 'BRIEFING';
    this.ui.hideComms();
    this.ui.showScreen('BRIEFING');
    this.input.consumeAction();

    AudioEngine.shoutCallout('Red Alert! Dread-Beast Gorgos Seven has landed in Tokyo Bay! Kenji, scramble Vyber Five!', 'tachibana');
  }

  startLaunchWithProtocol(proto) {
    this.selectedProtocol = proto;
    AudioEngine.playMenuConfirm();
    AudioEngine.shoutCallout('Roger, Professor! Kenji Kabuto... Vyber Scramble!!', 'kenji');

    this.dioramaGroup.visible = false;
    this.ui.showScreen('NONE');
    this.gamePhase = 'LAUNCH';
    this.launchCtrl.start();
  }

  enterCombat(syncRate) {
    this.dioramaGroup.visible = false;
    this.ui.showScreen('NONE');
    this.gamePhase = 'COMBAT';
    this.combatCtrl.start({
      syncRate,
      prepChoice: this.selectedProtocol
    });
  }

  enterVictory(summary) {
    this.combatCtrl.cleanup();
    this.dioramaGroup.visible = true;
    this.dioramaGorgos.root.visible = false; // Gorgos defeated!
    this.dioramaVyber.thunderBlade.visible = true;
    this.dioramaVyber.root.position.set(0, 0, 6);
    this.dioramaVyber.root.rotation.y = 0.15;

    this.gamePhase = 'VICTORY';
    this.ui.hideComms();
    this.ui.showScreen('VICTORY');

    document.getElementById('vic-sync').textContent = `${summary.syncRate}%`;
    document.getElementById('vic-counters').textContent = `${summary.countersLanded}`;
    document.getElementById('vic-dmg').textContent = summary.totalDamageDealt.toLocaleString();
    const rank = (summary.syncRate >= 88 && summary.countersLanded >= 1) ? 'S' : 'A';
    document.getElementById('vic-rank').textContent = rank;
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(w, h);
    this.outlineEffect.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    this.filmPass.uniforms.uResolution.value.set(
      w * this.renderer.getPixelRatio(),
      h * this.renderer.getPixelRatio()
    );
    this.sakuga.resize();
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;
    const time = this.elapsed;

    this.sky.update(time);
    this.filmPass.uniforms.uTime.value = time;

    // Keyboard shortcuts on Title & Briefing screens
    if (this.gamePhase === 'TITLE') {
      if (this.input.consumeKey('Enter') || this.input.consumeKey('Space')) {
        this.enterBriefing();
      }
      // Heroic low-angle sweeping diorama camera framing Vyber 5 & Gorgos against the burning sunset horizon!
      this.dioramaArena.update(time);
      this.dioramaVyber.setHeroIdlePose(time);
      this.dioramaGorgos.updateIdle(time);
      updateAnimeLighting(new THREE.Vector3(0.42, 0.72, 0.65), 0xff8c38);
      this.camera.position.set(
        4.2 + Math.sin(time * 0.25) * 2.8,
        5.2 + Math.cos(time * 0.35) * 0.4,
        21.0
      );
      this.camera.lookAt(1.8, 9.6, 1.5);
    } else if (this.gamePhase === 'BRIEFING') {
      if (this.input.consumeKey('Digit1')) this.startLaunchWithProtocol('attack');
      else if (this.input.consumeKey('Digit2')) this.startLaunchWithProtocol('armor');
      else if (this.input.consumeKey('Digit3')) this.startLaunchWithProtocol('radar');

      // Frame Dread-Beast Gorgos rampaging on the RIGHT side of the screen while Briefing Modal sits bottom-left!
      this.dioramaArena.update(time);
      this.dioramaGorgos.updateIdle(time);
      updateAnimeLighting(new THREE.Vector3(-0.35, 0.75, 0.65), 0xff6e38);
      this.camera.position.set(9.5 + Math.sin(time * 0.45) * 2.2, 6.2, -3.5);
      this.camera.lookAt(11.0, 10.2, -22);
    } else if (this.gamePhase === 'LAUNCH') {
      this.launchCtrl.update(dt, time);
    } else if (this.gamePhase === 'COMBAT') {
      this.combatCtrl.update(dt, time);
    } else if (this.gamePhase === 'VICTORY') {
      this.dioramaArena.update(time);
      this.dioramaVyber.setHeroIdlePose(time);
      this.dioramaVyber.root.position.set(6.8, 0, 6.0);
      this.dioramaVyber.root.rotation.y = -0.28;
      this.dioramaVyber.rightArm.shoulder.rotation.set(-0.55, -0.25, 0.95);
      updateAnimeLighting(new THREE.Vector3(0.45, 0.75, 0.65), 0xffb838);
      this.camera.position.set(1.5 + Math.sin(time * 0.3) * 1.8, 5.4, 21.5);
      this.camera.lookAt(2.2, 9.5, 6);
    }

    // Keep sky dome centered on camera & update cel shader light direction in view space!
    this.sky.mesh.position.copy(this.camera.position);
    updateMaterialsForCamera(this.camera);

    // Render 3D Cel + Outlines + Bloom + 1978 Film Shader!
    this.composer.render();

    // Render 2D Sakuga Animated Pilot Cut-Ins, Giant Weapon Lettering & Speedlines!
    this.sakuga.updateAndRender(dt, time);

    // Update UI timers & animated comms portraits
    this.ui.update(dt, time);
    this.input.endFrame();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Vyber5Game();
});
