import * as THREE from 'three';
import { buildKenji3D, buildVHawk, buildVyber5, buildMiniSaucer, createCelExplosion } from './models.js';
import { buildChuteEnvironment, buildCanyonEnvironment } from './environments.js';
import { createAnimeMaterial, updateAnimeLighting } from './shaders.js';
import { AudioEngine } from './audio.js';

/**
 * PLAYABLE 3-STAGE 1978 SUPER ROBOT LAUNCH SEQUENCE
 * Stage 1: Subterranean Emergency Chute Slide + Mid-Tube Photon Suit-Up + Cockpit Drop-In
 * Stage 2: Waterfall Catapult Ignition + Coastal Canyon Scramble vs Vega Mini-Saucers
 * Stage 3: Precision Crown Head-Docking ("VYBER ON!!") + Full 3D Robot Activation Cinematic
 */

export class LaunchSequenceController {
  constructor({ scene, camera, sky, sakuga, ui, input, onComplete }) {
    this.scene = scene;
    this.camera = camera;
    this.sky = sky;
    this.sakuga = sakuga;
    this.ui = ui;
    this.input = input;
    this.onComplete = onComplete;

    this.root = new THREE.Group();
    this.active = false;
    this.stage = 'NONE';
    this.stageTime = 0;

    // Player performance Sync Rate (feeds bonus starting V-Energy & Turn-1 Morale into JRPG combat!)
    this.syncRate = 82;

    // Stage 1 state
    this.chuteEnv = null;
    this.kenji = null;
    this.hangarJet = null;
    this.chuteU = 0.015;
    this.bankAngle = 0;
    this.bankVel = 0;
    this.hopHeight = 0;
    this.hopVel = 0;
    this.suitEquipped = false;
    this.suitFreezeTimer = 0;
    this.jumpingToCockpit = false;
    this.jumpProgress = 0;
    this.jumpStartPos = new THREE.Vector3();

    // Stage 2 & 3 state
    this.canyonEnv = null;
    this.vHawk = null;
    this.seaVyber = null;
    this.catapultCharge = 0;
    this.catapultLaunched = false;
    this.jetPos = new THREE.Vector3(0, 9.2, 14);
    this.jetVel = new THREE.Vector2(0, 0);
    this.lasers = [];
    this.saucers = [];
    this.enemyBolts = [];
    this.explosions = [];
    this.laserCooldown = 0;

    // Stage 3 Docking & Activation state
    this.dockDistance = 600;
    this.dockOffset = new THREE.Vector2(1.8, 1.2);
    this.turbulencePhase = 0;
    this.wingsFolded = false;
    this.activationStep = 0;
  }

  start() {
    this.cleanup();
    this.active = true;
    this.syncRate = 82;
    this.scene.add(this.root);

    AudioEngine.setMusicTheme('launch');
    this.startStage1Chute();
  }

  cleanup() {
    this.active = false;
    if (this.root.parent) this.root.parent.remove(this.root);
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.lasers = [];
    this.saucers = [];
    this.enemyBolts = [];
    this.explosions = [];
    this.sakuga.setSpeedlines(false);
  }

  addSync(delta) {
    this.syncRate = Math.max(60, Math.min(120, Math.round(this.syncRate + delta)));
  }

  // =========================================================================
  // STAGE 1: EMERGENCY CHUTE SLIDE & PHOTON SUIT-UP
  // =========================================================================
  startStage1Chute() {
    this.stage = 'CHUTE';
    this.stageTime = 0;
    this.chuteU = 0.015;
    this.bankAngle = 0;
    this.bankVel = 0;
    this.hopHeight = 0;
    this.hopVel = 0;
    this.suitEquipped = false;
    this.suitFreezeTimer = 0;
    this.jumpingToCockpit = false;
    this.jumpProgress = 0;

    this.sky.setMood('hangar');
    updateAnimeLighting(new THREE.Vector3(0.4, 0.85, 0.45), 0x38d8ff);

    this.chuteEnv = buildChuteEnvironment();
    this.root.add(this.chuteEnv.group);

    this.kenji = buildKenji3D();
    this.kenji.setPilotSuit(false);
    this.root.add(this.kenji.root);

    // Waiting V-Hawk Jet Fighter parked on catapult rails below end of chute with canopy wide open!
    this.hangarJet = buildVHawk({ scale: 1.45 });
    this.hangarJet.setCanopyOpen(1.0);
    this.hangarJet.setPilotVisible(false);
    this.hangarJet.setThrust(0.2);
    const hp = this.chuteEnv.hangarPos;
    this.hangarJet.root.position.set(hp.x, hp.y + 1.55, hp.z - 2.0);
    this.root.add(this.hangarJet.root);

    this.sakuga.setSpeedlines(true, 0.38, 'radial', '#8cf4ff');
    this.ui.setLaunchHUD({
      visible: true,
      stageNum: 1,
      stageTitle: 'STAGE 1 // EMERGENCY TRANSFER CHUTE',
      objective: 'STEER [A/D or ARROWS or MOUSE]  •  HOP BAFFLES [SPACE / CLICK]',
      syncRate: this.syncRate,
      progress: 0,
      promptText: ''
    });
    this.ui.showComms('kenji_civ', 'KENJI KABUTO', 'Dropping down the transfer chute! Hold steady—Photon Suit gate ahead!', 3.6);
  }

  updateStage1Chute(dt, time) {
    // Rotate Photon Suit-Up Gate rings
    if (this.chuteEnv && this.chuteEnv.suitGateGroup) {
      this.chuteEnv.suitGateGroup.rotation.z = time * 2.6;
    }

    // Mid-chute Photon Suit-Up transformation dramatic spin!
    if (this.suitFreezeTimer > 0) {
      this.suitFreezeTimer -= dt;
      this.kenji.root.rotation.y += dt * 16.0;
      return;
    }

    // Final acrobatic somersault into V-Hawk open cockpit!
    if (this.jumpingToCockpit) {
      this.jumpProgress += dt * 0.88;
      const p = Math.min(1, this.jumpProgress);
      const targetPos = this.hangarJet.root.position.clone().add(new THREE.Vector3(0, 0.55, -0.45));

      // High dramatic arc into the cockpit seat
      this.kenji.root.position.lerpVectors(this.jumpStartPos, targetPos, p);
      this.kenji.root.position.y += Math.sin(p * Math.PI) * 5.2;
      this.kenji.torso.rotation.x = p * Math.PI * 2.0;

      // Sweeping anime camera orbiting the V-Hawk cockpit landing!
      const camPos = targetPos.clone().add(new THREE.Vector3(5.5 * Math.cos(p * 1.4), 3.4 - p * 0.8, 6.2 * Math.sin(p * 1.4 + 0.4)));
      this.camera.position.lerp(camPos, 0.16);
      this.camera.lookAt(targetPos);

      if (p >= 1.0) {
        this.kenji.root.visible = false;
        this.hangarJet.setPilotVisible(true);
        this.hangarJet.setCanopyOpen(0.0);
        AudioEngine.playHazardHit(); // Canopy lock clank!
        this.sakuga.triggerFlash('#88f2ff', 0.55);
        this.startStage2Canyon();
      }
      return;
    }

    // Steer left/right up the curved chute walls (Keyboard OR Mouse X!)
    let steer = this.input.getAxisX();
    if (Math.abs(steer) < 0.05 && this.input.mouseActive) {
      const targetAngle = THREE.MathUtils.clamp(this.input.mouseNDC.x * 1.15, -1.08, 1.08);
      steer = THREE.MathUtils.clamp((targetAngle - this.bankAngle) * 3.2, -1, 1);
    }

    this.bankVel += steer * dt * 5.6;
    this.bankVel *= Math.pow(0.06, dt);
    this.bankAngle = THREE.MathUtils.clamp(this.bankAngle + this.bankVel * dt * 2.2, -1.12, 1.12);

    // Hop / Dash boost over red baffles!
    if (this.input.consumeAction() && this.hopHeight <= 0.05) {
      this.hopVel = 6.8;
      AudioEngine.playMenuMove();
    }
    if (this.hopHeight > 0 || this.hopVel > 0) {
      this.hopHeight += this.hopVel * dt;
      this.hopVel -= 18.5 * dt;
      if (this.hopHeight <= 0) {
        this.hopHeight = 0;
        this.hopVel = 0;
      }
    }

    // Advance down the 240m spiral chute (~28–32s exciting slide + suit-up + vault!)
    const slideSpeed = 0.036;
    this.chuteU = Math.min(1.0, this.chuteU + slideSpeed * dt);

    // Check Mid-Chute Photon Suit-Up Transformation Gate!
    if (!this.suitEquipped && this.chuteU >= this.chuteEnv.suitGateU) {
      this.suitEquipped = true;
      this.suitFreezeTimer = 0.65;
      this.kenji.setPilotSuit(true);
      this.addSync(8);
      AudioEngine.playSuitTransform();
      AudioEngine.shoutCallout('Vyber Pilot Suit... Equip!', 'kenji');
      this.sakuga.triggerFlash('#ffe666', 0.85);
      this.sakuga.spawnPopup({ text: 'PHOTON SUIT EQUIP!!', subtext: 'SYNC RATE +8%', x: 0.5, y: 0.34, color: '#ffe438' });
      this.ui.showComms('kenji', 'KENJI KABUTO', 'Pilot Suit locked! V-Hawk Hangar right below us—get ready to jump!', 3.4);
    }

    // Position & pose 3D Kenji sliding feet-first along the curved tube!
    const tf = this.chuteEnv.getChuteSurfaceTransform(this.chuteU, this.bankAngle);
    const charPos = tf.surfacePos.clone().addScaledVector(tf.inwardUp, 0.25 + this.hopHeight);
    this.kenji.root.position.copy(charPos);

    // Orient Kenji feet-first down the chute tangent, leaning into the bank!
    const lookTarget = charPos.clone().add(tf.tangent);
    this.kenji.root.up.copy(tf.inwardUp);
    this.kenji.root.lookAt(lookTarget);
    // Recline torso into heroic feet-first chute slide pose!
    this.kenji.torso.rotation.set(-1.05, 0, -this.bankVel * 0.25);
    this.kenji.head.rotation.set(0.82, 0, 0);
    this.kenji.leftArm.rotation.set(0.45, 0, -0.55);
    this.kenji.rightArm.rotation.set(0.45, 0, 0.55);
    this.kenji.leftLeg.rotation.set(0.25, 0, -0.1);
    this.kenji.rightLeg.rotation.set(0.15, 0, 0.1);
    this.kenji.scarfTail.rotation.x = Math.sin(time * 24) * 0.28;

    // Check Golden Sync Rings & Red Baffle Hazards!
    this.chuteEnv.rings.forEach((r) => {
      if (!r.collected && Math.abs(this.chuteU - r.u) < 0.018) {
        if (Math.abs(this.bankAngle - r.angle) < 0.42) {
          r.collected = true;
          r.mesh.visible = false;
          this.addSync(3);
          AudioEngine.playRingPickup();
          this.sakuga.spawnPopup({ text: 'SYNC +3%', x: 0.5 + (r.angle * 0.18), y: 0.42, color: '#4df5ff', scale: 0.72, duration: 0.7 });
        }
      }
    });

    this.chuteEnv.hazards.forEach((hz) => {
      if (!hz.hit && Math.abs(this.chuteU - hz.u) < 0.015) {
        if (Math.abs(this.bankAngle - hz.angle) < 0.36 && this.hopHeight < 0.75) {
          hz.hit = true;
          this.addSync(-4);
          AudioEngine.playHazardHit();
          this.sakuga.triggerFlash('#ff2233', 0.42);
          this.sakuga.spawnPopup({ text: 'SPARK HIT!', subtext: 'HOP WITH SPACE!', x: 0.5, y: 0.45, color: '#ff4444', scale: 0.8, duration: 0.85 });
        }
      }
    });

    // Chase Camera strictly INSIDE the curved chute centerline so it never clips outside a turn wall!
    const behindU = Math.max(0, this.chuteU - 0.028);
    const camTf = this.chuteEnv.getChuteSurfaceTransform(behindU, this.bankAngle * 0.22);
    const desiredCam = camTf.center.clone().add(new THREE.Vector3(0, 0.85, 0)).addScaledVector(camTf.right, this.bankAngle * 0.45);
    this.camera.position.lerp(desiredCam, 0.28);
    this.camera.up.set(0, 1, 0);
    const aheadTf = this.chuteEnv.getChuteSurfaceTransform(Math.min(1, this.chuteU + 0.042), this.bankAngle * 0.35);
    this.camera.lookAt(aheadTf.center.clone().add(new THREE.Vector3(0, -0.65, 0)));

    // End-of-chute Cockpit Jump Prompt!
    let promptText = '';
    if (this.chuteU >= 0.91) {
      promptText = '[ PRESS SPACE / CLICK ] VAULT INTO V-HAWK COCKPIT!!';
      if (this.input.consumeAction() || this.chuteU >= 0.992) {
        const bonus = this.chuteU < 0.99 ? 6 : 2;
        this.addSync(bonus);
        this.jumpingToCockpit = true;
        this.jumpProgress = 0;
        this.jumpStartPos.copy(this.kenji.root.position);
        AudioEngine.playMenuConfirm();
        AudioEngine.shoutCallout('Tooooh! Cockpit... IN!', 'kenji');
        if (bonus >= 6) {
          this.sakuga.spawnPopup({ text: 'PERFECT VAULT!!', subtext: 'SYNC +6%', x: 0.5, y: 0.36, color: '#ffe228' });
        }
      }
    }

    this.ui.setLaunchHUD({
      visible: true,
      stageNum: 1,
      stageTitle: 'STAGE 1 // EMERGENCY TRANSFER CHUTE',
      objective: 'COLLECT GOLDEN RINGS  •  DODGE OR HOP RED BAFFLES [SPACE]',
      syncRate: this.syncRate,
      progress: this.chuteU,
      promptText
    });
  }

  // =========================================================================
  // STAGE 2: WATERFALL CATAPULT IGNITION & COASTAL CANYON SCRAMBLE
  // =========================================================================
  startStage2Canyon() {
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }

    this.stage = 'CATAPULT';
    this.stageTime = 0;
    this.catapultCharge = 0.18;
    this.catapultLaunched = false;

    this.sky.setMood('sunset');
    // Key light illuminates Vyber 5's heroic chest, golden V-crest & face (+Z) while rim-lighting edges in sunset amber!
    updateAnimeLighting(new THREE.Vector3(0.42, 0.72, 0.68), 0xff9442);

    this.canyonEnv = buildCanyonEnvironment();
    this.root.add(this.canyonEnv.group);

    this.vHawk = buildVHawk({ scale: 1.45 });
    this.vHawk.setCanopyOpen(0);
    this.vHawk.setPilotVisible(true);
    this.vHawk.setWingFold(0);
    this.jetPos.set(0, 10.5, 16);
    this.vHawk.root.position.copy(this.jetPos);
    this.root.add(this.vHawk.root);

    // Towering unactivated Vyber 5 rising on the sea-elevator at z = -520!
    this.seaVyber = buildVyber5();
    this.seaVyber.setDocked(false); // Eyes DARK, crown cradle OPEN!
    this.seaVyber.root.scale.setScalar(2.15);
    this.seaVyber.root.position.set(0, -18, -520); // Rises out of the sea as V-Hawk approaches!
    this.root.add(this.seaVyber.root);

    // Pre-build 3D cel explosions pool + Vega Mini-Saucer interceptors!
    this.explosions = [createCelExplosion(), createCelExplosion(), createCelExplosion()];
    this.explosions.forEach((ex) => this.root.add(ex.group));

    this.saucers = [];
    const saucerSpawns = [
      [-6, 15, -115],
      [7, 16, -185],
      [-9, 18, -235],
      [5, 14, -290],
      [0, 19, -345],
      [-7, 15, -390],
      [8, 17, -420]
    ];
    saucerSpawns.forEach(([sx, sy, sz], i) => {
      const m = buildMiniSaucer();
      m.position.set(sx, sy, sz);
      this.root.add(m);
      this.saucers.push({ mesh: m, baseX: sx, baseY: sy, phase: i * 1.3, alive: true, shotTimer: 1.2 + (i % 3) * 0.7 });
    });

    this.sakuga.setSpeedlines(false);
    this.ui.showComms('tachibana', 'PROF. TACHIBANA', 'Waterfall blast doors unlocking! Rev V-Hawk afterburners to MAX and punch through the Vega intercept squadron!', 4.2);
  }

  updateStage2Catapult(dt, time) {
    this.canyonEnv.update(time);

    // Charge afterburners rapidly when holding/pressing Space, W, Up, or Mouse Down — plus steady auto-spool!
    const boosting = this.input.isActionHeld() || this.input.consumeAction() || this.input.keys['KeyW'] || this.input.keys['ArrowUp'];
    this.catapultCharge = Math.min(1.0, this.catapultCharge + dt * (boosting ? 0.68 : 0.24));

    this.canyonEnv.setDoorsOpen(Math.max(0, (this.catapultCharge - 0.25) * 1.35));
    this.vHawk.setThrust(0.35 + this.catapultCharge * 1.2, time);

    // Rumble jet on catapult rail
    this.vHawk.root.position.set(
      (Math.random() - 0.5) * 0.12 * this.catapultCharge,
      10.5 + (Math.random() - 0.5) * 0.1 * this.catapultCharge,
      16 - this.catapultCharge * 4.0
    );

    // Dramatic low-angle hangar camera behind V-Hawk twin thrusters looking toward the waterfall!
    this.camera.position.set(2.2, 12.0, 23.5 - this.catapultCharge * 2.5);
    this.camera.lookAt(0, 11.5, -25);

    this.ui.setLaunchHUD({
      visible: true,
      stageNum: 2,
      stageTitle: 'STAGE 2 // CATAPULT AFTERBURNER IGNITION',
      objective: 'HOLD OR TAP [SPACE / CLICK] TO IGNITE MAX AFTERBURNERS!',
      syncRate: this.syncRate,
      progress: this.catapultCharge,
      promptText: `[ HOLD SPACE / CLICK ] THRUST OUTPUT: ${Math.round(this.catapultCharge * 100)}%`
    });

    if (this.catapultCharge >= 1.0 && !this.catapultLaunched) {
      this.catapultLaunched = true;
      AudioEngine.playExplosion(false);
      AudioEngine.shoutCallout('V-Hawk... LAUNCH!!', 'kenji');
      this.sakuga.triggerWeaponCutIn({
        jpName: 'Vホーク発進!!',
        enName: 'V-HAWK LAUNCH!!',
        accentColor: '#ff2b1f',
        secondaryColor: '#38e8ff',
        duration: 1.45
      });
      this.sakuga.setSpeedlines(true, 0.55, 'radial', '#fff4cc');
      this.jetPos.copy(this.vHawk.root.position);
      this.stage = 'FLIGHT';
      this.stageTime = 0;
    }
  }

  updateStage2Flight(dt, time) {
    this.canyonEnv.update(time);
    this.explosions.forEach((ex) => ex.update(dt));

    // Raise Vyber 5 majestically out of Tokyo Bay ahead as V-Hawk closes distance!
    const progress = THREE.MathUtils.clamp((-this.jetPos.z) / 445, 0, 1);
    this.seaVyber.root.position.y = THREE.MathUtils.lerp(-18, 2.1, Math.min(1, progress * 1.45));

    // Forward high-speed flight (~18–20s canyon run)
    const forwardSpeed = 23.5;
    const prevZ = this.jetPos.z;
    this.jetPos.z -= forwardSpeed * dt;

    // burst through waterfall curtain at z = -23!
    if (prevZ > -23 && this.jetPos.z <= -23) {
      this.sakuga.triggerFlash('#aef6ff', 0.78);
      AudioEngine.playExplosion(false);
    }

    // 2D Flight Steering (WASD / Arrows / Mouse NDC)
    let ax = this.input.getAxisX();
    let ay = this.input.getAxisY();
    if (Math.abs(ax) < 0.05 && Math.abs(ay) < 0.05 && this.input.mouseActive) {
      const targetX = this.input.mouseNDC.x * 13.5;
      const targetY = 15.5 + this.input.mouseNDC.y * 7.5;
      ax = THREE.MathUtils.clamp((targetX - this.jetPos.x) * 0.25, -1, 1);
      ay = THREE.MathUtils.clamp((targetY - this.jetPos.y) * 0.25, -1, 1);
    }

    this.jetVel.x = THREE.MathUtils.lerp(this.jetVel.x, ax * 16.5, dt * 7.0);
    this.jetVel.y = THREE.MathUtils.lerp(this.jetVel.y, ay * 13.5, dt * 7.0);

    this.jetPos.x = THREE.MathUtils.clamp(this.jetPos.x + this.jetVel.x * dt, -14.5, 14.5);
    this.jetPos.y = THREE.MathUtils.clamp(this.jetPos.y + this.jetVel.y * dt, 6.5, 25.5);

    this.vHawk.root.position.copy(this.jetPos);
    // Crisp anime banking & pitch!
    this.vHawk.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.vHawk.bodyGroup.rotation.z, -this.jetVel.x * 0.048, dt * 10);
    this.vHawk.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.vHawk.bodyGroup.rotation.x, this.jetVel.y * 0.032, dt * 10);
    this.vHawk.setThrust(1.15, time);

    // Fire Twin Nose Vulcan Lasers [SPACE / CLICK]!
    this.laserCooldown -= dt;
    if ((this.input.isActionHeld() || this.input.consumeAction()) && this.laserCooldown <= 0) {
      this.laserCooldown = 0.17;
      this.spawnVulcanPair();
      AudioEngine.playLaserPew();
    }

    // Update Vulcan Laser Bolts & Check Mini-Saucer Hits (with generous anime lock-on hitbox!)
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const b = this.lasers[i];
      b.mesh.position.addScaledVector(b.vel, dt);
      b.life -= dt;

      let hit = false;
      for (const s of this.saucers) {
        if (s.alive && b.mesh.position.distanceTo(s.mesh.position) < 3.6) {
          s.alive = false;
          s.mesh.visible = false;
          hit = true;
          this.addSync(4);
          this.triggerExplosion(s.mesh.position, 1.1);
          AudioEngine.playExplosion(false);
          this.sakuga.spawnPopup({ text: 'SAUCER DOWN!', subtext: 'SYNC +4%', x: 0.5, y: 0.35, color: '#ffd828', scale: 0.8, duration: 0.8 });
          break;
        }
      }

      if (hit || b.life <= 0) {
        this.root.remove(b.mesh);
        this.lasers.splice(i, 1);
      }
    }

    // Update Vega Mini-Saucers & Enemy Flak Orbs!
    this.saucers.forEach((s) => {
      if (!s.alive) return;
      s.mesh.rotation.y = time * 6.0;
      s.mesh.position.x = s.baseX + Math.sin(time * 2.2 + s.phase) * 4.5;
      s.mesh.position.y = s.baseY + Math.cos(time * 1.8 + s.phase) * 2.2;

      const distZ = this.jetPos.z - s.mesh.position.z;
      if (distZ > 15 && distZ < 135) {
        s.shotTimer -= dt;
        if (s.shotTimer <= 0) {
          s.shotTimer = 2.1;
          this.spawnEnemyBolt(s.mesh.position);
        }
      }
      // Body collision check
      if (s.mesh.position.distanceTo(this.jetPos) < 2.8) {
        s.alive = false;
        s.mesh.visible = false;
        this.addSync(-5);
        this.triggerExplosion(s.mesh.position, 0.9);
        AudioEngine.playHazardHit();
        this.sakuga.triggerFlash('#ff3344', 0.45);
      }
    });

    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const eb = this.enemyBolts[i];
      eb.mesh.position.addScaledVector(eb.vel, dt);
      eb.life -= dt;
      if (eb.mesh.position.distanceTo(this.jetPos) < 1.9) {
        this.addSync(-3);
        AudioEngine.playHazardHit();
        this.sakuga.triggerFlash('#d926ff', 0.38);
        eb.life = 0;
      }
      if (eb.life <= 0) {
        this.root.remove(eb.mesh);
        this.enemyBolts.splice(i, 1);
      }
    }

    // Check Golden Canyon Trajectory Gates!
    this.canyonEnv.flightGates.forEach((g) => {
      g.mesh.rotation.z = time * 1.8;
      if (!g.passed && Math.abs(this.jetPos.z - g.mesh.position.z) < 2.8) {
        if (this.jetPos.distanceTo(g.mesh.position) < 6.4) {
          g.passed = true;
          g.mesh.scale.setScalar(1.35);
          this.addSync(4);
          AudioEngine.playRingPickup();
          this.sakuga.spawnPopup({ text: 'VECTOR LOCK!', subtext: 'SYNC +4%', x: 0.5, y: 0.32, color: '#4df5ff', scale: 0.78, duration: 0.75 });
        }
      }
    });

    // Dynamic behind-the-jet arcade chase camera!
    const desiredCam = new THREE.Vector3(
      this.jetPos.x * 0.62,
      this.jetPos.y + 3.2,
      this.jetPos.z + 11.2
    );
    this.camera.position.lerp(desiredCam, 0.18);
    this.camera.lookAt(this.jetPos.x * 0.4, this.jetPos.y + 0.6, this.jetPos.z - 45);

    this.ui.setLaunchHUD({
      visible: true,
      stageNum: 2,
      stageTitle: 'STAGE 2 // COASTAL CANYON INTERCEPT',
      objective: 'FLY [WASD / ARROWS / MOUSE]  •  FIRE VULCANS [SPACE / CLICK]',
      syncRate: this.syncRate,
      progress,
      promptText: progress > 0.82 ? 'VYBER 5 VISUAL AHEAD — PREPARE FOR HEAD DOCKING!' : ''
    });

    if (this.jetPos.z <= -442) {
      this.startStage3Docking();
    }
  }

  spawnVulcanPair() {
    const matLaser = createAnimeMaterial({ color: 0xffe84d, emissive: 0xffaa00, emissiveIntensity: 1.8, noOutline: true });
    // Slight auto-aim assist toward nearest saucer ahead so combat flying feels heroic!
    let aimDir = new THREE.Vector3(0, 0, -1);
    let bestDist = 115;
    for (const s of this.saucers) {
      if (!s.alive) continue;
      const dz = this.jetPos.z - s.mesh.position.z;
      if (dz > 8 && dz < bestDist) {
        const toSaucer = s.mesh.position.clone().sub(this.jetPos);
        if (Math.hypot(toSaucer.x, toSaucer.y) < 12.0) {
          aimDir = toSaucer.normalize();
          bestDist = dz;
        }
      }
    }

    [-0.55, 0.55].forEach((ox) => {
      const boltGeo = new THREE.CylinderGeometry(0.11, 0.11, 2.8, 6);
      boltGeo.rotateX(Math.PI / 2);
      const bolt = new THREE.Mesh(boltGeo, matLaser);
      bolt.position.copy(this.jetPos).add(new THREE.Vector3(ox, -0.1, -2.2));
      this.root.add(bolt);
      this.lasers.push({ mesh: bolt, vel: aimDir.clone().multiplyScalar(115), life: 1.2 });
    });
  }

  spawnEnemyBolt(origin) {
    const matOrb = createAnimeMaterial({ color: 0xff38b8, emissive: 0xd914ff, emissiveIntensity: 1.6, noOutline: true });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), matOrb);
    orb.position.copy(origin);
    const dir = this.jetPos.clone().sub(origin).normalize();
    this.root.add(orb);
    this.enemyBolts.push({ mesh: orb, vel: dir.multiplyScalar(44), life: 3.0 });
  }

  triggerExplosion(pos, scale = 1.0) {
    const slot = this.explosions.find((e) => !e.group.visible) || this.explosions[0];
    slot.trigger(pos, scale);
  }

  // =========================================================================
  // STAGE 3: PRECISION CROWN HEAD-DOCKING ("VYBER ON!!") & ACTIVATION
  // =========================================================================
  startStage3Docking() {
    this.stage = 'DOCKING';
    this.stageTime = 0;
    this.dockDistance = 420;
    this.dockOffset.set(2.4, 1.5);
    this.wingsFolded = false;

    // Clear leftover canyon projectiles
    this.lasers.forEach((b) => this.root.remove(b.mesh));
    this.enemyBolts.forEach((b) => this.root.remove(b.mesh));
    this.saucers.forEach((s) => { s.alive = false; s.mesh.visible = false; });
    this.lasers = [];
    this.enemyBolts = [];

    // Ensure Vyber 5 is standing tall on the sea elevator at z = -520 facing toward camera (+Z)!
    this.seaVyber.root.position.set(0, 2.2, -520);
    this.seaVyber.root.rotation.y = 0;
    this.seaVyber.setDocked(false);

    // Add holographic Golden Docking Ring above Vyber 5's crown!
    const crownWorld = new THREE.Vector3();
    this.seaVyber.crownSlot.getWorldPosition(crownWorld);
    this.crownTargetPos = crownWorld;

    const ringMat = createAnimeMaterial({ color: 0xffe033, emissive: 0xffaa00, emissiveIntensity: 1.7, noOutline: true });
    this.dockBeaconGroup = new THREE.Group();
    this.dockBeaconGroup.position.copy(crownWorld).add(new THREE.Vector3(0, 2.2, 1.5));
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(1.8 + k * 1.4, 0.09, 6, 18), ringMat);
      r.position.z = k * 7.5;
      this.dockBeaconGroup.add(r);
    }
    this.root.add(this.dockBeaconGroup);

    this.sakuga.setSpeedlines(true, 0.35, 'radial', '#ffe999');
    this.ui.showComms('tachibana', 'PROF. TACHIBANA', 'Vyber 5 is in position! Align V-Hawk with the Crown Docking Slot against the sea crosswinds—then FOLD WINGS to dock!', 4.8);
  }

  updateStage3Docking(dt, time) {
    this.canyonEnv.update(time);
    this.explosions.forEach((ex) => ex.update(dt));
    if (this.dockBeaconGroup) {
      this.dockBeaconGroup.children.forEach((r, i) => {
        r.rotation.z = time * (1.8 - i * 0.5);
      });
    }

    // Approach from 420m -> 0m over ~18 seconds!
    const approachRate = 24.5;
    this.dockDistance = Math.max(0, this.dockDistance - approachRate * dt);
    const p = 1 - this.dockDistance / 420;

    // Crosswind turbulence gently nudges V-Hawk off center; player steers back to (0, 0)!
    const windX = Math.sin(time * 2.1) * 1.9 + Math.cos(time * 3.7) * 0.9;
    const windY = Math.cos(time * 1.8) * 1.4;

    let ax = this.input.getAxisX();
    let ay = this.input.getAxisY();
    if (Math.abs(ax) < 0.05 && Math.abs(ay) < 0.05 && this.input.mouseActive) {
      const desiredX = this.input.mouseNDC.x * 5.0;
      const desiredY = this.input.mouseNDC.y * 3.8;
      ax = THREE.MathUtils.clamp((desiredX - this.dockOffset.x) * 0.65, -1, 1);
      ay = THREE.MathUtils.clamp((desiredY - this.dockOffset.y) * 0.65, -1, 1);
    }

    this.dockOffset.x = THREE.MathUtils.clamp(this.dockOffset.x + (ax * 6.4 + windX * 0.52) * dt, -6.0, 6.0);
    this.dockOffset.y = THREE.MathUtils.clamp(this.dockOffset.y + (ay * 5.4 + windY * 0.48) * dt, -4.2, 4.5);

    const errDist = this.dockOffset.length();
    const isAligned = errDist < 2.35;

    // Map dockDistance & dockOffset to actual 3D world space approaching Vyber 5's Crown!
    const zSpan = (this.dockDistance / 420) * 64.0 + 2.5;
    const yArc = (this.dockDistance / 420) * 7.5 + 2.4;
    const worldJetPos = this.crownTargetPos.clone().add(new THREE.Vector3(
      this.dockOffset.x,
      yArc + this.dockOffset.y,
      zSpan
    ));

    this.vHawk.root.position.copy(worldJetPos);
    this.vHawk.root.scale.setScalar(THREE.MathUtils.lerp(1.45, 0.92, p));
    this.vHawk.bodyGroup.rotation.z = -ax * 0.32;
    this.vHawk.bodyGroup.rotation.x = -0.18 + ay * 0.15;
    this.vHawk.setThrust(0.85, time);

    // Precision behind-the-jet docking camera framing Vyber 5's towering horned head & shoulders!
    const camPos = worldJetPos.clone().add(new THREE.Vector3(this.dockOffset.x * 0.15, 2.25, 8.6));
    this.camera.position.lerp(camPos, 0.2);
    this.camera.lookAt(this.crownTargetPos.clone().add(new THREE.Vector3(0, -0.8, 0)));

    let promptText = isAligned
      ? `ALIGNMENT LOCKED (${Math.round(this.dockDistance)}m) — HOLD STEADY!`
      : `CROSSWIND DRIFT! STEER TO CENTER CROWN RETICLE (${Math.round(this.dockDistance)}m)`;

    if (this.dockDistance <= 125) {
      promptText = '[ PRESS SPACE / CLICK ] FOLD WINGS — VYBER DOCK!!';
      if (this.input.consumeAction() || this.dockDistance <= 6) {
        if (isAligned && this.dockDistance > 6) {
          this.addSync(10);
          this.sakuga.spawnPopup({ text: 'PERFECT CROWN LOCK!!', subtext: 'SYNC +10%', x: 0.5, y: 0.34, color: '#ffe433' });
        } else if (isAligned) {
          this.addSync(5);
        }
        this.startActivationCinematic();
        return;
      }
    }

    this.ui.setLaunchHUD({
      visible: true,
      stageNum: 3,
      stageTitle: 'STAGE 3 // FINAL CROWN DOCKING APPROACH',
      objective: 'ALIGN NOSE WITH CROWN CRADLE  •  PRESS [SPACE / CLICK] AT <125m',
      syncRate: this.syncRate,
      progress: p,
      promptText,
      reticle: {
        visible: true,
        offsetX: this.dockOffset.x / 6.0,
        offsetY: -this.dockOffset.y / 4.5,
        aligned: isAligned
      }
    });
  }

  // =========================================================================
  // ICONIC 1978 "VYBER... ON!!" HEAD-DOCKING & EYE-FLASH ACTIVATION CINEMATIC
  // =========================================================================
  startActivationCinematic() {
    this.stage = 'ACTIVATION';
    this.stageTime = 0;
    this.activationStep = 0;
    if (this.dockBeaconGroup) this.dockBeaconGroup.visible = false;

    this.ui.setLaunchHUD({ visible: false });
    this.sakuga.setSpeedlines(true, 0.7, 'diagonal', '#ffe24d');

    // Step 0: Kenji Animated Shout Cut-In slamming twin docking levers forward!
    AudioEngine.playMenuConfirm();
    AudioEngine.shoutCallout('V-Hawk Docking! VYBER... ON!!', 'kenji');
    this.sakuga.triggerWeaponCutIn({
      jpName: 'パイルダー・ヴァイバー・オン!!',
      enName: 'VYBER ON!!',
      accentColor: '#e61924',
      secondaryColor: '#ffd91c',
      duration: 2.1
    });

    this.dockStartPos = this.vHawk.root.position.clone();
  }

  updateActivationCinematic(dt, time) {
    const t = this.stageTime;
    const crownPos = this.crownTargetPos;

    // Phase A (0.0s -> 3.6s): V-Hawk folds wings upward & descends cleanly into Vyber 5's open crown!
    if (t < 3.6) {
      const foldT = THREE.MathUtils.clamp((t - 0.5) / 1.1, 0, 1);
      this.vHawk.setWingFold(foldT);
      this.vHawk.root.scale.setScalar(0.9);
      this.vHawk.bodyGroup.rotation.set(0, 0, 0);

      // Hover above crown then descend straight down into the cradle!
      const hoverPos = crownPos.clone().add(new THREE.Vector3(0, 3.8, 0.3));
      const lockPos = crownPos.clone().add(new THREE.Vector3(0, 0.18, 0.2));

      if (t < 2.0) {
        const p1 = THREE.MathUtils.clamp(t / 2.0, 0, 1);
        this.vHawk.root.position.lerpVectors(this.dockStartPos, hoverPos, p1);
      } else {
        const p2 = THREE.MathUtils.clamp((t - 2.0) / 1.55, 0, 1);
        // Smooth ease-in-out vertical docking lock
        const ease = p2 * p2 * (3 - 2 * p2);
        this.vHawk.root.position.lerpVectors(hoverPos, lockPos, ease);
        this.vHawk.setThrust(1.0 - ease * 0.85, time);
      }

      // Dramatic close-up camera beside Vyber 5's golden horns watching the V-Hawk lock into the head!
      this.camera.position.set(crownPos.x + 5.6, crownPos.y + 2.4, crownPos.z + 7.2);
      this.camera.lookAt(crownPos.x, crownPos.y + 0.6, crownPos.z);
    }
    // Phase B (3.6s): CLANG-SHING!! Electromagnetic lock + GOLDEN EYE VISOR BLAZE!
    else if (t < 6.8) {
      if (this.activationStep === 0) {
        this.activationStep = 1;
        this.vHawk.root.visible = false;
        this.seaVyber.setDocked(true); // Built-in crown V-Hawk locks in + TWIN EYES BLAZE GOLDEN!
        AudioEngine.playVyberActivation();
        this.sakuga.triggerFlash('#fff7aa', 0.92);
        this.sakuga.setSpeedlines(true, 0.82, 'radial', '#ffe866');
        this.ui.TriggerImpactFrame(1, 0.14); // 2-frame Kanada Sakuga B&W impact flash!
        this.sakuga.spawnPopup({
          text: 'PHOTON REACTOR MAX!!',
          subtext: `SYNC RATE ${this.syncRate}% — ALL SYSTEMS GO!`,
          x: 0.5,
          y: 0.24,
          color: '#ffe433',
          scale: 1.05,
          duration: 2.2
        });
      }

      // Extreme front close-up on Vyber 5's blazing golden eyes, pulling out dynamically to full-body hero shot!
      const pull = THREE.MathUtils.clamp((t - 3.6) / 3.1, 0, 1);
      const easePull = 1 - Math.pow(1 - pull, 3);

      const startCam = crownPos.clone().add(new THREE.Vector3(0.4, -0.45, 5.2));
      const endCam = new THREE.Vector3(12.5, 11.5, -520 + 28.5);
      this.camera.position.lerpVectors(startCam, endCam, easePull);

      const lookStart = crownPos.clone().add(new THREE.Vector3(0, -0.5, 0));
      const lookEnd = new THREE.Vector3(0, 17.5, -520);
      this.camera.lookAt(lookStart.lerp(lookEnd, easePull));

      // Heroic power-up pose: Vyber 5 throws both arms wide and tilts head skyward!
      const poseT = Math.min(1, (t - 3.8) / 1.2);
      this.seaVyber.leftArm.shoulder.rotation.set(-0.65 * poseT, 0, -0.78 * poseT);
      this.seaVyber.rightArm.shoulder.rotation.set(-0.65 * poseT, 0, 0.78 * poseT);
      this.seaVyber.head.rotation.x = -0.18 * Math.sin(poseT * Math.PI);
      this.seaVyber.setThrusters(true, time);
    }
    // Phase C (6.8s -> 8.2s): Vyber 5 ignites Wing Scrambler & rockets skyward toward Tokyo Bay!
    else if (t < 8.3) {
      if (this.activationStep === 1) {
        this.activationStep = 2;
        AudioEngine.playWeaponSFX('rocket');
        AudioEngine.shoutCallout('Hold on, Tokyo Bay! Vyber 5 is on the way!!', 'kenji');
      }
      const launchP = (t - 6.8) / 1.4;
      this.seaVyber.root.position.y = 2.2 + launchP * launchP * 48.0;
      this.seaVyber.root.position.z = -520 + launchP * 24.0;
      this.seaVyber.root.rotation.x = 0.28 * launchP;
      this.camera.lookAt(this.seaVyber.root.position.clone().add(new THREE.Vector3(0, 14, 0)));
    } else {
      // Transition cleanly into Act 2: Persona-5-Style Giant Robot JRPG Combat in Tokyo Bay!
      const finalSync = this.syncRate;
      this.cleanup();
      this.onComplete({ syncRate: finalSync });
    }
  }

  update(dt, time) {
    if (!this.active) return;
    this.stageTime += dt;

    if (this.stage === 'CHUTE') {
      this.updateStage1Chute(dt, time);
    } else if (this.stage === 'CATAPULT') {
      this.updateStage2Catapult(dt, time);
    } else if (this.stage === 'FLIGHT') {
      this.updateStage2Flight(dt, time);
    } else if (this.stage === 'DOCKING') {
      this.updateStage3Docking(dt, time);
    } else if (this.stage === 'ACTIVATION') {
      this.updateActivationCinematic(dt, time);
    }
  }
}
