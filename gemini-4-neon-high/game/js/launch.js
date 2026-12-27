// VYBER 5 — Playable 3-Stage 1978 Anime Launch Sequence!
// Stage 1A: Chute Slide (Kenji) -> Stage 1B: Canyon Jet Flight -> Stage 1C: Head Docking & Activation!
import * as THREE from '../vendor/three.module.js';
import {
  createKenjiPilot,
  createVyberJet,
  createVyber5,
  createChuteEnvironment,
  createCanyonEnvironment,
} from './models.js';
import { createAnimeSkyDome, setSceneCelFog } from './toon.js';
import { audio } from './audio.js';
import { showAnimeCutIn } from './vfx.js';

export class LaunchSequence {
  constructor(scene, camera, vfx, speedlines, uiCallbacks) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.speedlines = speedlines;
    this.ui = uiCallbacks;

    this.stage = 'idle'; // 'chute' | 'chute_jump' | 'catapult' | 'canyon' | 'docking' | 'activating' | 'done'
    this.time = 0;
    this.stageTime = 0;
    this.syncScore = 0; // 0..100+ -> converts into bonus EN & SPIRIT for Battle!
    this.ringsHit = 0;
    this.dronesDestroyed = 0;
    this.perfectDock = false;

    this.keys = {};
    this._onKeyDown = (e) => {
      this.keys[e.code] = true;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.handleActionPress();
      }
    };
    this._onKeyUp = (e) => {
      this.keys[e.code] = false;
    };
    this._onPointerDown = (e) => {
      if (e.target.closest('button')) return;
      this.handleActionPress();
    };

    // Scene containers
    this.root = new THREE.Group();
    this.chuteEnv = null;
    this.canyonEnv = null;
    this.skyDome = null;
    this.kenji = null;
    this.jet = null;
    this.vyber = null;

    // Gameplay objects
    this.chuteObjects = [];
    this.canyonRings = [];
    this.canyonDrones = [];
    this.lasers = [];
    this.playerX = 0;
    this.playerY = 0;
    this.catapultMeter = 0;
    this.dockCursor = new THREE.Vector2(0.85, -0.55);
    this.dockLocked = false;
    this.dockTimer = 0;
    this.fireCooldown = 0;
    this.shake = 0;
    this.finished = false;
  }

  start() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('pointerdown', this._onPointerDown);

    this.scene.add(this.root);
    audio.playKlaxon();
    setTimeout(() => audio.playBGM('launch'), 550);

    this.startChuteStage();
  }

  cleanup() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('pointerdown', this._onPointerDown);
    if (this.root.parent) this.root.parent.remove(this.root);
    this.vfx.clear();
    this.speedlines.setLines(0);
    this.ui.hideLaunchHUD();
  }

  clearRoot() {
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.vfx.clear();
  }

  // ============================================================
  // STAGE 1A: THE LAUNCH CHUTE (Playable 3D Slide!)
  // ============================================================
  startChuteStage() {
    this.clearRoot();
    this.stage = 'chute';
    this.stageTime = 0;
    this.playerX = 0;

    this.scene.background = new THREE.Color(0x0b1228);
    this.chuteEnv = createChuteEnvironment();
    this.root.add(this.chuteEnv.group);

    this.kenji = createKenjiPilot();
    this.kenji.root.position.set(0, -3.55, -2);
    this.root.add(this.kenji.root);

    // Spawn 7 Sync Boost Rings + 4 Moving Steam/Bulkhead Obstacles along the chute
    this.chuteObjects = [];
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x3ae8ff, side: THREE.DoubleSide });
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide });
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xff3040 });

    const ringLanes = [-1.7, 1.7, 0, -1.9, 1.8, 0, -1.4, 1.5, 0];
    ringLanes.forEach((laneX, idx) => {
      const z = -42 - idx * 42;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.14, 8, 18), idx % 2 === 0 ? ringMat : goldMat);
      ring.position.set(laneX, -2.85 + Math.abs(laneX) * 0.25, z);
      this.root.add(ring);
      this.chuteObjects.push({ type: 'ring', mesh: ring, laneX, hit: false });
    });

    const hazardLanes = [1.4, -1.5, 0.2, 1.6, -1.4];
    hazardLanes.forEach((laneX, idx) => {
      const z = -66 - idx * 66;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 0.75), hazardMat);
      bar.position.set(laneX, -3.15, z);
      this.root.add(bar);
      this.chuteObjects.push({ type: 'hazard', mesh: bar, laneX, hit: false });
    });

    this.ui.showLaunchHUD({
      phaseTag: 'STAGE 1 / 3 — LAUNCH CHUTE',
      title: 'SLIDE TO HANGAR BAY!',
      controls: '[A / D] or [← / →] STEER CHUTE   •   HIT CYAN SYNC RINGS',
      sync: this.syncScore,
      progress: 0,
    });

    this.ui.showComms(
      'assets/hayakawa.jpg',
      'DR. HAYAKAWA',
      'Alert! Alien Saucer Beast GALGORA-X has breached Tokyo Bay! Kenji — take the Launch Chute to the Vyber Jet now!'
    );

    this.speedlines.setLines(0.42, '#5ceeff', 'radial');
  }

  // ============================================================
  // STAGE 1B: HANGAR CATAPULT & CANYON FLIGHT
  // ============================================================
  startCatapultAndCanyon() {
    this.clearRoot();
    this.stage = 'catapult';
    this.stageTime = 0;
    this.catapultMeter = 0;

    this.scene.background = new THREE.Color(0x1f1735);
    this.skyDome = createAnimeSkyDome('sunset');
    this.root.add(this.skyDome);

    this.canyonEnv = createCanyonEnvironment();
    this.root.add(this.canyonEnv.group);

    // Towering Vyber 5 already waiting on the coastal launch silo at z = -520!
    this.vyber = createVyber5();
    this.vyber.root.position.set(0, -10.5, -520);
    this.vyber.setActivated(false);
    this.vyber.resetPose();
    this.root.add(this.vyber.root);

    // Playable Vyber Jet on the mountain catapult ramp!
    this.jet = createVyberJet();
    this.jet.root.position.set(0, 6, 20);
    this.root.add(this.jet.root);

    this.playerX = 0;
    this.playerY = 6;
    this.lasers = [];

    // Populate Canyon Flight with Aerial Wind Rings & Alien Recon Drones!
    this.canyonRings = [];
    this.canyonDrones = [];

    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide });
    const droneMat = new THREE.MeshBasicMaterial({ color: 0x9b28ff });
    const droneEyeMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });

    const ringPositions = [
      [-6, 8, -75],
      [7, 11, -145],
      [-5, 6, -215],
      [6, 12, -285],
      [0, 9, -355],
    ];
    ringPositions.forEach(([x, y, z]) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.35, 8, 22), ringMat);
      r.position.set(x, y, z);
      this.root.add(r);
      this.canyonRings.push({ mesh: r, hit: false });
    });

    const dronePositions = [
      [5, 7, -110],
      [-7, 10, -180],
      [4, 8, -250],
      [-4, 11, -320],
      [0, 9, -395],
    ];
    dronePositions.forEach(([x, y, z], idx) => {
      const dg = new THREE.Group();
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 0.85, 10), droneMat);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), droneEyeMat);
      dome.position.y = 0.35;
      dg.add(saucer, dome);
      dg.position.set(x, y, z);
      this.root.add(dg);
      this.canyonDrones.push({ mesh: dg, baseX: x, phase: idx * 1.4, alive: true });
    });

    this.ui.showLaunchHUD({
      phaseTag: 'STAGE 2 / 3 — HANGAR CATAPULT',
      title: 'PRESS [SPACE] AT MAX THRUST TO LAUNCH!',
      controls: 'TIME [SPACE] / CLICK IN THE GOLD ZONE',
      sync: this.syncScore,
      progress: 0.35,
    });
    this.ui.showPromptBar('IGNITE AFTERBURNERS! [SPACE]', 0);
    this.ui.showComms(
      'assets/kenji_ready.jpg',
      'KENJI TACHIBANA',
      'In the cockpit! Vyber Jet systems all green — opening mountain floodgates!'
    );
    this.speedlines.setLines(0.2, '#ffd066', 'radial');
  }

  // ============================================================
  // STAGE 1C: HEAD DOCKING ("VYBER-ON!") & ACTIVATION CLIMAX!
  // ============================================================
  startDockingStage() {
    this.stage = 'docking';
    this.stageTime = 0;
    this.dockLocked = false;
    this.dockCursor.set(0.68, 0.42);

    // Position Vyber 5 dramatically centered on the launch silo, eyes dark, crown beacon pulsing!
    this.vyber.root.position.set(0, -10.5, -520);
    this.vyber.root.rotation.y = 0; // Facing camera / sunset bay!
    this.vyber.setActivated(false);

    // Position Vyber Jet hovering above Vyber 5's crown for playable alignment!
    this.jet.root.position.set(4.5, 19.5, -514);
    this.jet.root.rotation.set(0.18, Math.PI, 0); // Facing forward with Vyber 5
    this.jet.setWingFold(0.35);

    this.ui.hidePromptBar();
    this.ui.showLaunchHUD({
      phaseTag: 'STAGE 3 / 3 — HEAD DOCKING',
      title: 'ALIGN JET WITH VYBER 5 CROWN!',
      controls: '[WASD / ARROWS] ALIGN RETICLE   •   [SPACE] LOCK VYBER-ON!',
      sync: this.syncScore,
      progress: 0.78,
    });
    this.ui.showDockingReticle(true);
    this.ui.showComms(
      'assets/hayakawa.jpg',
      'DR. HAYAKAWA',
      'Vyber 5 has reached surface elevation! Bring the Vyber Jet into the crown socket — initiate VYBER-ON!'
    );
    this.speedlines.setLines(0.28, '#40e8ff', 'radial');
  }

  async triggerActivationClimax(perfect = true) {
    if (this.stage === 'activating' || this.stage === 'done') return;
    this.stage = 'activating';
    this.stageTime = 0;
    this.perfectDock = perfect;
    if (perfect) this.addSync(25);

    this.ui.showDockingReticle(false);
    this.ui.hidePromptBar();
    this.ui.showLaunchHUD({
      phaseTag: 'SYNCHRONIZATION COMPLETE!',
      title: 'VYBER 5 — ACTIVATING!!',
      controls: '',
      sync: this.syncScore,
      progress: 1.0,
    });

    // Step 1: Jet folds wings & drops cleanly into crown socket!
    audio.playDockLock();
    this.shake = 0.55;
    await this._wait(1050);

    // Hide standalone jet, reveal docked jet inside Vyber 5's crown!
    this.jet.root.visible = false;
    this.vyber.dockedJet.root.visible = true;
    this.vyber.dockBeacon.visible = false;

    // Step 2: Iconic KENJI SHOUT CUT-IN!
    await showAnimeCutIn({
      portrait: 'assets/kenji_shout.jpg',
      title: 'VYBER FIVE — ACTIVATE!!',
      jpTitle: 'ヴァイバー5、起動！！',
      speaker: 'KENJI TACHIBANA',
      theme: 'ultimate',
      duration: 1550,
      speedlines: this.speedlines,
    });

    // Step 3: Iconic Eyes Blaze Gold with Starburst SHING!
    this.vyber.setActivated(true);
    this.vyber.setWingsSpread(1.0);
    audio.playActivateShing();
    this.speedlines.triggerFlash('#fff6b8', 0.85);
    this.speedlines.setLines(0.85, '#ffe047', 'radial');
    this.shake = 0.8;

    // Spawn crisp golden starburst SHING flares right on both optical eyes (never obscuring face!)
    this.vfx.spawnStarFlash(new THREE.Vector3(-0.45, 5.45, -518.4), 0xfff078, 0.72, 0.9);
    this.vfx.spawnStarFlash(new THREE.Vector3(0.45, 5.45, -518.4), 0xfff078, 0.72, 0.9);
    this.vfx.spawnExplosion(new THREE.Vector3(-8, -7, -520), 1.4, [0xffffff, 0x45f2ff, 0xffd740, 0x1a2a44]);
    this.vfx.spawnExplosion(new THREE.Vector3(8, -7, -520), 1.4, [0xffffff, 0x45f2ff, 0xffd740, 0x1a2a44]);

    await this._wait(1650);

    // Step 4: Rocket Launch Lift-off to Tokyo Bay!
    audio.playJetLaunch();
    this.speedlines.triggerFlash('#ffffff', 0.65);
    await this._wait(950);

    this.stage = 'done';
    this.finished = true;
    this.ui.onLaunchComplete({
      syncScore: Math.min(100, Math.round(this.syncScore)),
      ringsHit: this.ringsHit,
      dronesDestroyed: this.dronesDestroyed,
      perfectDock: this.perfectDock,
    });
  }

  _wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  addSync(pts) {
    this.syncScore = Math.min(100, this.syncScore + pts);
    this.ui.updateLaunchSync(Math.round(this.syncScore));
  }

  handleActionPress() {
    if (this.stage === 'chute_jump') {
      // Timed flip into Vyber Jet cockpit!
      audio.playRingBoost();
      this.addSync(18);
      this.speedlines.triggerFlash('#ffe26a', 0.7);
      this.ui.hidePromptBar();
      this.startCatapultAndCanyon();
    } else if (this.stage === 'catapult') {
      // Launch from catapult!
      const perfect = this.catapultMeter > 0.68 && this.catapultMeter < 0.96;
      if (perfect) this.addSync(16);
      else this.addSync(8);
      audio.playJetLaunch();
      this.speedlines.triggerFlash('#fff2a6', 0.72);
      this.ui.hidePromptBar();
      this.stage = 'canyon';
      this.stageTime = 0;
      this.ui.showLaunchHUD({
        phaseTag: 'STAGE 2 / 3 — CANYON INTERCEPT',
        title: 'FLY TO VYBER 5 LAUNCH SILO!',
        controls: '[WASD / ARROWS] FLY   •   [SPACE / CLICK] FIRE VULCAN LASERS',
        sync: this.syncScore,
        progress: 0.42,
      });
      this.ui.showComms(
        'assets/hayakawa.jpg',
        'DR. HAYAKAWA',
        'Vega scout drones ahead in the gorge! Blast through them and head straight for the coastal launch silo!'
      );
    } else if (this.stage === 'canyon') {
      this.fireJetLasers();
    } else if (this.stage === 'docking') {
      const dist = this.dockCursor.length();
      if (dist < 0.42) {
        this.triggerActivationClimax(true);
      } else {
        // Pull closer and lock!
        this.triggerActivationClimax(false);
      }
    }
  }

  fireJetLasers() {
    if (this.fireCooldown > 0) return;
    this.fireCooldown = 0.16;
    audio.playVulcan();

    const laserMat = new THREE.MeshBasicMaterial({ color: 0xffe44d });
    [-0.4, 0.4].forEach((offsetX) => {
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 3.8), laserMat);
      bolt.position.copy(this.jet.root.position).add(new THREE.Vector3(offsetX, -0.1, -2.2));
      this.root.add(bolt);
      this.lasers.push(bolt);
    });
  }

  // ============================================================
  // MAIN PER-FRAME UPDATE FOR ALL 3 LAUNCH STAGES
  // ============================================================
  update(dt) {
    this.time += dt;
    this.stageTime += dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.8);

    const shakeVec = new THREE.Vector3(
      (Math.random() - 0.5) * this.shake,
      (Math.random() - 0.5) * this.shake,
      0
    );

    // --- STAGE 1A: CHUTE SLIDE ---
    if (this.stage === 'chute' || this.stage === 'chute_jump') {
      const speed = this.stage === 'chute_jump' ? 14 : 38;

      // Infinite chute segment conveyor loop
      const { segments, segLen, segCount } = this.chuteEnv;
      segments.forEach((seg) => {
        seg.position.z += speed * dt;
        if (seg.position.z > segLen) {
          seg.position.z -= segLen * segCount;
        }
      });

      // Player steering along curved lower chute
      const moveX =
        (this.keys['ArrowRight'] || this.keys['KeyD'] ? 1 : 0) -
        (this.keys['ArrowLeft'] || this.keys['KeyA'] ? 1 : 0);
      this.playerX = THREE.MathUtils.clamp(this.playerX + moveX * 6.5 * dt, -2.55, 2.55);

      const curveY = -3.65 + (this.playerX * this.playerX) * 0.14;
      this.kenji.root.position.set(this.playerX, curveY, -2.2);
      this.kenji.animate(this.time, this.playerX * 0.48);

      // Update rings & hazards
      for (const obj of this.chuteObjects) {
        obj.mesh.position.z += speed * dt;
        if (obj.type === 'ring') obj.mesh.rotation.z += dt * 3.2;

        if (!obj.hit && Math.abs(obj.mesh.position.z - -2.2) < 1.9) {
          const dx = Math.abs(obj.mesh.position.x - this.playerX);
          if (obj.type === 'ring' && dx < 1.35) {
            obj.hit = true;
            obj.mesh.visible = false;
            this.ringsHit++;
            this.addSync(9);
            audio.playRingBoost();
            this.speedlines.triggerFlash('#52f2ff', 0.35);
          } else if (obj.type === 'hazard' && dx < 1.3) {
            obj.hit = true;
            this.shake = 0.6;
            audio.playParryClang();
            this.speedlines.triggerFlash('#ff3040', 0.45);
          }
        }
      }

      // Dynamic behind-Kenji anime camera!
      this.camera.position.set(this.playerX * 0.45, -1.15, 4.3).add(shakeVec);
      this.camera.lookAt(this.playerX * 0.55, -2.2, -26);

      const prog = Math.min(1, this.stageTime / 12.2);
      this.ui.updateLaunchProgress(prog * 0.33);

      // Climax jump prompt at end of chute!
      if (this.stage === 'chute' && this.stageTime > 11.4) {
        this.stage = 'chute_jump';
        this.stageTime = 0;
        this.ui.showPromptBar('EXIT CHUTE — PRESS [SPACE] TO VAULT INTO COCKPIT!', 0.85);
      } else if (this.stage === 'chute_jump' && this.stageTime > 3.2) {
        // Auto-vault so player never stalls!
        this.handleActionPress();
      }
    }

    // --- STAGE 1B PART 1: CATAPULT LAUNCH METER ---
    else if (this.stage === 'catapult') {
      this.jet.pulseFlames(this.time, 0.85 + Math.sin(this.time * 16) * 0.2);
      this.catapultMeter = (Math.sin(this.stageTime * 3.2 - Math.PI / 2) + 1) * 0.5;
      this.ui.showPromptBar('MAX THRUST CATAPULT! PRESS [SPACE] IN GOLD ZONE!', this.catapultMeter);

      // Dramatic sweeping low-angle hangar shot of Vyber Jet
      this.camera.position.set(
        Math.sin(this.stageTime * 0.7) * 5.2,
        7.8,
        26.5
      ).add(shakeVec);
      this.camera.lookAt(this.jet.root.position.x, this.jet.root.position.y, this.jet.root.position.z - 8);

      if (this.stageTime > 5.5) {
        // Auto-launch if player doesn't press in 5.5s
        this.handleActionPress();
      }
    }

    // --- STAGE 1B PART 2: PLAYABLE 3D CANYON FLIGHT ---
    else if (this.stage === 'canyon') {
      const flySpeed = 48;
      this.jet.root.position.z -= flySpeed * dt;
      this.jet.pulseFlames(this.time, 1.35);

      const moveX =
        (this.keys['ArrowRight'] || this.keys['KeyD'] ? 1 : 0) -
        (this.keys['ArrowLeft'] || this.keys['KeyA'] ? 1 : 0);
      const moveY =
        (this.keys['ArrowUp'] || this.keys['KeyW'] ? 1 : 0) -
        (this.keys['ArrowDown'] || this.keys['KeyS'] ? 1 : 0);

      this.playerX = THREE.MathUtils.clamp(this.playerX + moveX * 22 * dt, -14, 14);
      this.playerY = THREE.MathUtils.clamp(this.playerY + moveY * 15 * dt, 1, 18);

      this.jet.root.position.x = THREE.MathUtils.lerp(this.jet.root.position.x, this.playerX, dt * 8);
      this.jet.root.position.y = THREE.MathUtils.lerp(this.jet.root.position.y, this.playerY, dt * 8);
      this.jet.root.rotation.z = THREE.MathUtils.lerp(this.jet.root.rotation.z, -moveX * 0.58, dt * 9);
      this.jet.root.rotation.x = THREE.MathUtils.lerp(this.jet.root.rotation.x, moveY * 0.25, dt * 9);

      // Update Vulcan lasers & check drone hits
      for (let i = this.lasers.length - 1; i >= 0; i--) {
        const bolt = this.lasers[i];
        bolt.position.z -= 165 * dt;
        let remove = bolt.position.z < this.jet.root.position.z - 150;

        for (const d of this.canyonDrones) {
          if (d.alive && bolt.position.distanceTo(d.mesh.position) < 4.2) {
            d.alive = false;
            d.mesh.visible = false;
            remove = true;
            this.dronesDestroyed++;
            this.addSync(10);
            audio.playExplosion(false);
            this.vfx.spawnExplosion(d.mesh.position, 1.35);
            this.shake = 0.35;
          }
        }
        if (remove) {
          this.root.remove(bolt);
          this.lasers.splice(i, 1);
        }
      }

      // Check Boost Rings
      for (const r of this.canyonRings) {
        r.mesh.rotation.z += dt * 2.2;
        if (!r.hit && r.mesh.position.distanceTo(this.jet.root.position) < 5.6) {
          r.hit = true;
          r.mesh.visible = false;
          this.ringsHit++;
          this.addSync(9);
          audio.playRingBoost();
          this.speedlines.triggerFlash('#ffe066', 0.32);
        }
      }

      // Animate Drones
      for (const d of this.canyonDrones) {
        if (!d.alive) continue;
        d.mesh.position.x = d.baseX + Math.sin(this.time * 2.6 + d.phase) * 4.5;
        d.mesh.rotation.y += dt * 4.0;
      }

      // Sweep searchlights on launch silo ahead
      this.canyonEnv.searchlights.forEach((sl, idx) => {
        sl.rotation.z = (idx === 0 ? -0.35 : 0.35) + Math.sin(this.time * 1.4 + idx) * 0.25;
      });

      // Heroic trailing fighter jet camera
      this.camera.position.set(
        this.jet.root.position.x * 0.65,
        this.jet.root.position.y + 3.4,
        this.jet.root.position.z + 11.5
      ).add(shakeVec);
      this.camera.lookAt(
        this.jet.root.position.x * 0.7,
        this.jet.root.position.y + 0.6,
        this.jet.root.position.z - 45
      );

      const canyonProgress = THREE.MathUtils.clamp((20 - this.jet.root.position.z) / 485, 0, 1);
      this.ui.updateLaunchProgress(0.35 + canyonProgress * 0.42);
      this.speedlines.setLines(0.36, '#ffe49e', 'radial');

      if (this.jet.root.position.z <= -465) {
        this.startDockingStage();
      }
    }

    // --- STAGE 1C: PLAYABLE HEAD DOCKING ALIGNMENT ---
    else if (this.stage === 'docking') {
      const moveX =
        (this.keys['ArrowRight'] || this.keys['KeyD'] ? 1 : 0) -
        (this.keys['ArrowLeft'] || this.keys['KeyA'] ? 1 : 0);
      const moveY =
        (this.keys['ArrowUp'] || this.keys['KeyW'] ? 1 : 0) -
        (this.keys['ArrowDown'] || this.keys['KeyS'] ? 1 : 0);

      // Gentle magnetic drift + responsive player alignment
      this.dockCursor.x = THREE.MathUtils.clamp(
        this.dockCursor.x + moveX * 1.15 * dt + Math.sin(this.time * 2.1) * 0.14 * dt,
        -1,
        1
      );
      this.dockCursor.y = THREE.MathUtils.clamp(
        this.dockCursor.y - moveY * 1.15 * dt + Math.cos(this.time * 1.8) * 0.12 * dt,
        -1,
        1
      );

      // Smoothly move Vyber Jet above Vyber 5's crown based on alignment cursor
      const crownPos = new THREE.Vector3(0, 7.6, -520);
      this.jet.root.position.set(
        crownPos.x + this.dockCursor.x * 6.5,
        crownPos.y + 4.8 + Math.max(0, 1 - this.stageTime * 0.12) * 3.2 - this.dockCursor.y * 2.2,
        crownPos.z + this.dockCursor.y * 4.0
      );
      this.jet.root.rotation.z = -moveX * 0.25;
      this.jet.setWingFold(0.45 + Math.min(0.45, this.stageTime * 0.08));
      this.jet.pulseFlames(this.time, 0.7);

      const aligned = this.dockCursor.length() < 0.34;
      this.ui.updateDockingReticle(this.dockCursor.x, this.dockCursor.y, aligned);

      if (aligned) {
        this.ui.showPromptBar('LOCK ACHIEVED!! PRESS [SPACE] — VYBER-ON!!', 1.0);
        this.dockTimer += dt;
        if (this.dockTimer > 1.8) {
          this.triggerActivationClimax(true);
        }
      } else {
        this.ui.hidePromptBar();
      }

      // Dramatic high-angle over-shoulder view looking down at Vyber 5's massive crown & shoulders!
      this.camera.position.set(
        this.dockCursor.x * 3.5 + Math.sin(this.stageTime * 0.6) * 2.5,
        17.5,
        -502
      ).add(shakeVec);
      this.camera.lookAt(0, 5.5, -520);

      this.ui.updateLaunchProgress(0.78 + Math.min(0.18, this.stageTime * 0.02));

      // Gentle auto-assist after 11s so player never gets stuck
      if (this.stageTime > 11.5) {
        this.triggerActivationClimax(false);
      }
    }

    // --- STAGE 1C CLIMAX: VYBER-ON ACTIVATION ANIMATION ---
    else if (this.stage === 'activating') {
      const t = this.stageTime;
      if (t < 1.05) {
        // Jet descends directly into Vyber 5's crown bay & folds wings flush!
        const p = Math.min(1, t / 0.95);
        this.jet.root.position.lerp(new THREE.Vector3(0, 7.2, -520), p);
        this.jet.setWingFold(0.6 + p * 0.4);
        this.camera.position.set(6.5, 11.5, -509).add(shakeVec);
        this.camera.lookAt(0, 6.8, -520);
      } else if (t < 4.2) {
        // Iconic dramatic low-angle close-up on Vyber 5's head & blazing eyes!
        const zoom = Math.min(1, (t - 1.05) / 2.2);
        this.camera.position.set(
          Math.sin(t * 1.1) * 2.0,
          6.2 - zoom * 1.4,
          -507 - (1 - zoom) * 4.0
        ).add(shakeVec);
        this.camera.lookAt(0, 5.8, -520);
        this.vyber.animateIdle(this.time);
      } else {
        // Heroic skyward rocket liftoff!
        this.vyber.root.position.y += 42 * dt;
        this.camera.position.set(10, 4, -496).add(shakeVec);
        this.camera.lookAt(0, this.vyber.root.position.y + 10, -520);
      }
    }

    this.vfx.update(dt, this.camera);
  }
}
