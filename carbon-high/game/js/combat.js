import * as THREE from 'three';
import { buildVyber5, buildGorgos, createCelExplosion } from './models.js';
import { buildTokyoBayArena } from './environments.js';
import { createAnimeMaterial, setModelFlash, updateAnimeLighting } from './shaders.js';
import { AudioEngine } from './audio.js';

/**
 * PERSONA-5-STYLE GIANT ROBOT TURN-BASED JRPG COMBAT ENGINE
 * - Dynamic low-angle over-the-shoulder 3D camera & slanted Persona-5 command blades
 * - Full 3D attack choreographies + animated Kenji shout close-ups + colossal weapon lettering
 * - Weakness -> "1 MORE!" bonus turn tactical system + Spirit Commands (Scan, Hot Blood, Iron Wall)
 * - Active Defensive Response animations (Gauntlet Parry, Wing Thruster Evade, Photon Barrier)
 * - Phase-2 Saucer-Beast Transformation & Iconic Back-Turned Explosion Finisher ("CHŌDENJI THUNDER BLADE!")
 */

export const WEAPON_CATALOG = [
  {
    id: 'rocket',
    key: '1',
    name: 'ROCKET PUNCH',
    jpName: 'ロケットパンチ!!',
    shoutText: 'Rocket... PUNCH!!',
    type: 'KINETIC',
    cost: 0,
    power: 760,
    chodenjiGain: 22,
    enRestore: 15,
    desc: '0 EN • Fires detachable Rocket Gauntlet (+15 EN, +22% Finisher)',
    accent: '#ff2b1f',
    secondary: '#ffd21a'
  },
  {
    id: 'boomerang',
    key: '2',
    name: 'VYBER BOOMERANG',
    jpName: 'Vブーメラン!!',
    shoutText: 'Vyber... BOOMERANG!!',
    type: 'SLASH',
    cost: 25,
    power: 980,
    chodenjiGain: 26,
    enRestore: 0,
    desc: '25 EN • Hurls golden chest V-Crest [WEAK vs Saucer Blades!]',
    accent: '#ff4814',
    secondary: '#ffe438'
  },
  {
    id: 'thunder',
    key: '3',
    name: 'VYBER THUNDER',
    jpName: 'ヴァイバーサンダー!!',
    shoutText: 'Vyyyber... THUNDER!!',
    type: 'THUNDER',
    cost: 30,
    power: 1080,
    chodenjiGain: 28,
    enRestore: 0,
    desc: '30 EN • Horn-channeled 5,000,000V bolt [WEAK vs Plasma Core!]',
    accent: '#1a9eff',
    secondary: '#7cfaff'
  },
  {
    id: 'breastfire',
    key: '4',
    name: 'SOLAR BREAST FIRE',
    jpName: 'ソーラーブレストファイヤー!!',
    shoutText: 'Sooolar... BREAST FIRE!!',
    type: 'THERMAL',
    cost: 40,
    power: 1380,
    chodenjiGain: 32,
    enRestore: 0,
    desc: '40 EN • 30,000°C chest photon beam (Massive Heavy Melt Damage)',
    accent: '#ff1428',
    secondary: '#ffb81c'
  }
];

export const SPIRIT_CATALOG = [
  {
    id: 'scan',
    key: '1',
    name: 'PHOTON RADAR SCAN',
    jpName: '光子レーダースキャン',
    cost: 10,
    desc: '10 EN • Reveals Dread-Beast weak point & boosts Crit Rate +25% (Free Action!)'
  },
  {
    id: 'hotblood',
    key: '2',
    name: 'HOT BLOOD (熱血)',
    jpName: '熱血・気合MAX!!',
    cost: 20,
    desc: '20 EN • Kenji surges fighting spirit — Next Weapon deals 1.85x DAMAGE! (Free Action!)'
  },
  {
    id: 'ironwall',
    key: '3',
    name: 'SUPER-ALLOY WALL (鉄壁)',
    jpName: '超合金・鉄壁防御',
    cost: 15,
    desc: '15 EN • Repairs +950 HP and fortifies armor (+40% DEF for 2 turns, Free Action!)'
  }
];

export class CombatController {
  constructor({ scene, camera, sky, sakuga, ui, input, onVictory }) {
    this.scene = scene;
    this.camera = camera;
    this.sky = sky;
    this.sakuga = sakuga;
    this.ui = ui;
    this.input = input;
    this.onVictory = onVictory;

    this.root = new THREE.Group();
    this.active = false;

    this.arena = null;
    this.vyber = null;
    this.gorgos = null;
    this.explosions = [];
    this.vfxGroup = new THREE.Group();

    // Base Arena Coordinates
    this.vyberHome = new THREE.Vector3(-12.5, 0, 9.5);
    this.gorgosHome = new THREE.Vector3(12.5, 0, -9.5);
    this.vyberFacing = Math.atan2(this.gorgosHome.x - this.vyberHome.x, this.gorgosHome.z - this.vyberHome.z);
    this.gorgosFacing = Math.atan2(this.vyberHome.x - this.gorgosHome.x, this.vyberHome.z - this.gorgosHome.z);

    // Combatant Stats
    this.stats = {
      hp: 4800,
      maxHp: 4800,
      en: 80,
      maxEn: 120,
      chodenji: 20,
      enemyHp: 6800,
      enemyMaxHp: 6800,
      phase: 1,
      weakness: 'SLASH',
      scanned: false,
      hotBlood: false,
      ironWallTurns: 0,
      guarding: false,
      bonusTurnUsedThisRound: false,
      prepChoice: 'attack',
      syncRate: 85,
      turnsTaken: 1,
      totalDamageDealt: 0,
      countersLanded: 0
    };

    // State machine: 'INTRO' | 'PLAYER_MENU' | 'PLAYER_SUBMENU' | 'ANIM_ATTACK' | 'PHASE2_CUTSCENE' | 'ENEMY_ATTACK' | 'VICTORY_OUTRO'
    this.state = 'NONE';
    this.stateTimer = 0;
    this.currentAnim = null;
    this.shakeAmount = 0;
  }

  start({ syncRate = 85, prepChoice = 'attack' } = {}) {
    this.cleanup();
    this.active = true;
    this.scene.add(this.root);
    this.root.add(this.vfxGroup);

    this.sky.setMood('sunset');
    updateAnimeLighting(new THREE.Vector3(-0.5, 0.78, 0.45), 0xff8c38);
    AudioEngine.setMusicTheme('combat');

    // Build Burning Tokyo Bay Arena + Giant Mecha!
    this.arena = buildTokyoBayArena();
    this.root.add(this.arena.group);

    this.vyber = buildVyber5();
    this.vyber.setDocked(true);
    this.vyber.root.position.copy(this.vyberHome);
    this.vyber.root.rotation.y = this.vyberFacing;
    this.root.add(this.vyber.root);

    this.gorgos = buildGorgos();
    this.gorgos.setPhase2(false);
    this.gorgos.root.position.copy(this.gorgosHome);
    this.gorgos.root.rotation.y = this.gorgosFacing;
    this.root.add(this.gorgos.root);

    this.explosions = [createCelExplosion(), createCelExplosion(), createCelExplosion(), createCelExplosion()];
    this.explosions.forEach((e) => this.root.add(e.group));

    // Apply Launch Sync Rate & Briefing Prep Protocol Buffs!
    const syncBonusEn = Math.max(0, Math.round((syncRate - 70) * 0.8));
    const syncBonusGauge = Math.max(10, Math.round((syncRate - 65) * 0.6));

    this.stats = {
      hp: 4800,
      maxHp: 4800,
      en: Math.min(120, 65 + syncBonusEn + (prepChoice === 'attack' ? 25 : 0)),
      maxEn: 120,
      chodenji: Math.min(60, syncBonusGauge),
      enemyHp: 6800,
      enemyMaxHp: 6800,
      phase: 1,
      weakness: 'SLASH',
      scanned: prepChoice === 'radar',
      hotBlood: false,
      ironWallTurns: prepChoice === 'armor' ? 2 : 0,
      guarding: false,
      bonusTurnUsedThisRound: false,
      prepChoice,
      syncRate,
      turnsTaken: 1,
      totalDamageDealt: 0,
      countersLanded: 0
    };

    // Heroic Entry Landing Animation (2.2s)!
    this.state = 'INTRO';
    this.stateTimer = 0;
    this.vyber.root.position.y = 26;
    this.sakuga.setSpeedlines(true, 0.45, 'radial', '#ffd266');
    this.ui.showComms('tachibana', 'PROF. TACHIBANA', 'Vyber 5 has landed in Sector 4! Watch Gorgos\'s spinning Shoulder Saucers—a SLASH weapon could shear right through them!', 4.8);
    this.syncHUD();
  }

  cleanup() {
    this.active = false;
    this.ui.setCombatHUD({ visible: false });
    this.ui.hideCounterPrompt();
    if (this.root.parent) this.root.parent.remove(this.root);
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    while (this.vfxGroup.children.length > 0) {
      this.vfxGroup.remove(this.vfxGroup.children[0]);
    }
    this.sakuga.setSpeedlines(false);
  }

  clearVFX() {
    while (this.vfxGroup.children.length > 0) {
      this.vfxGroup.remove(this.vfxGroup.children[0]);
    }
  }

  triggerExplosion(pos, scale = 1.4) {
    const slot = this.explosions.find((e) => !e.group.visible) || this.explosions[0];
    slot.trigger(pos, scale);
  }

  isFinisherReady() {
    return this.stats.chodenji >= 100 || this.stats.enemyHp <= 1950;
  }

  syncHUD(menuMode = null) {
    this.ui.setCombatHUD({
      visible: this.active && this.state !== 'VICTORY_OUTRO',
      stats: this.stats,
      finisherReady: this.isFinisherReady(),
      menuMode: menuMode !== null ? menuMode : (this.state === 'PLAYER_MENU' ? 'MAIN' : this.state === 'PLAYER_SUBMENU' ? this.subMenuType : 'HIDDEN')
    });
  }

  // =========================================================================
  // PLAYER TURN COMMAND HANDLERS (Invoked by Click OR Number Keys 1-4 / ESC)
  // =========================================================================
  enterPlayerTurn(isOneMore = false) {
    this.clearVFX();
    this.sky.setMood('sunset');
    updateAnimeLighting(new THREE.Vector3(-0.5, 0.78, 0.45), 0xff8c38);

    this.vyber.root.position.copy(this.vyberHome);
    this.vyber.root.rotation.set(0, this.vyberFacing, 0);
    this.vyber.setHeroIdlePose(0);
    this.vyber.setThrusters(false);
    this.vyber.photonBarrier.visible = false;
    this.vyber.thunderBlade.visible = false;
    this.vyber.chestBoomerang.visible = true;
    this.vyber.rightArm.forearmGroup.visible = true;
    this.vyber.rightArm.rocketFlame.visible = false;

    this.gorgos.root.position.copy(this.gorgosHome);
    this.gorgos.root.rotation.set(0, this.gorgosFacing, 0);

    if (!isOneMore) {
      this.stats.guarding = false;
      this.stats.bonusTurnUsedThisRound = false;
      if (this.stats.prepChoice === 'armor') {
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 160);
      }
    }

    this.state = 'PLAYER_MENU';
    this.stateTimer = 0;
    this.sakuga.setSpeedlines(false);
    this.syncHUD('MAIN');
  }

  handleCommand(action, payload = null) {
    if (!this.active) return;

    if (this.state === 'PLAYER_MENU') {
      if (action === 'OPEN_WEAPONS') {
        AudioEngine.playMenuMove();
        this.state = 'PLAYER_SUBMENU';
        this.subMenuType = 'WEAPONS';
        this.syncHUD('WEAPONS');
      } else if (action === 'OPEN_SPIRIT') {
        AudioEngine.playMenuMove();
        this.state = 'PLAYER_SUBMENU';
        this.subMenuType = 'SPIRIT';
        this.syncHUD('SPIRIT');
      } else if (action === 'GUARD') {
        AudioEngine.playMenuConfirm();
        this.executeGuard();
      } else if (action === 'FINISHER') {
        if (this.isFinisherReady()) {
          AudioEngine.playMenuConfirm();
          this.launchWeaponAttack('finisher');
        } else {
          AudioEngine.playHazardHit();
          this.sakuga.spawnPopup({ text: 'CHARGE CHŌDENJI TO 100%!', subtext: 'OR WEAKEN BOSS BELOW 30% HP', x: 0.34, y: 0.52, color: '#ff5544', scale: 0.72 });
        }
      }
    } else if (this.state === 'PLAYER_SUBMENU') {
      if (action === 'BACK') {
        AudioEngine.playMenuMove();
        this.state = 'PLAYER_MENU';
        this.syncHUD('MAIN');
      } else if (action === 'USE_WEAPON') {
        const w = WEAPON_CATALOG.find((item) => item.id === payload);
        if (!w) return;
        if (this.stats.en < w.cost) {
          AudioEngine.playHazardHit();
          this.sakuga.spawnPopup({ text: 'LOW V-ENERGY!', subtext: 'USE ROCKET PUNCH OR V-GUARD TO RECHARGE!', x: 0.38, y: 0.5, color: '#ff4444', scale: 0.72 });
          return;
        }
        AudioEngine.playMenuConfirm();
        this.stats.en = Math.min(this.stats.maxEn, this.stats.en - w.cost + w.enRestore);
        this.launchWeaponAttack(w.id);
      } else if (action === 'USE_SPIRIT') {
        const sp = SPIRIT_CATALOG.find((item) => item.id === payload);
        if (!sp) return;
        if (this.stats.en < sp.cost) {
          AudioEngine.playHazardHit();
          this.sakuga.spawnPopup({ text: 'NOT ENOUGH V-ENERGY!', x: 0.38, y: 0.5, color: '#ff4444', scale: 0.75 });
          return;
        }
        AudioEngine.playSuitTransform();
        this.stats.en -= sp.cost;
        this.executeSpiritCommand(sp.id);
      }
    }
  }

  executeSpiritCommand(id) {
    if (id === 'scan') {
      this.stats.scanned = true;
      this.stats.chodenji = Math.min(100, this.stats.chodenji + 10);
      const weakMsg = this.stats.phase === 1
        ? 'WEAKNESS LOCKED: SLASH (VYBER BOOMERANG)!'
        : 'WEAKNESS LOCKED: THUNDER (VYBER THUNDER)!';
      this.sakuga.spawnPopup({ text: 'RADAR TARGET LOCKED!!', subtext: weakMsg, x: 0.5, y: 0.36, color: '#4df5ff', scale: 0.92, duration: 1.5 });
      this.ui.showComms('tachibana', 'PROF. TACHIBANA', this.stats.phase === 1
        ? 'Scan complete! Gorgos\'s Saucer Blades have an unshielded joint—slice them with VYBER BOOMERANG!'
        : 'Its Gravity Core is drawing atmospheric charge—overload it with VYBER THUNDER!', 4.2);
    } else if (id === 'hotblood') {
      this.stats.hotBlood = true;
      AudioEngine.shoutCallout('Burning Spirit! Next attack is full power!!', 'kenji');
      this.sakuga.triggerFlash('#ff4422', 0.48);
      this.sakuga.spawnPopup({ text: 'HOT BLOOD (熱血)!!', subtext: 'NEXT ATTACK 1.85x DAMAGE!', x: 0.45, y: 0.38, color: '#ffbe18', scale: 1.0, duration: 1.35 });
    } else if (id === 'ironwall') {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 950);
      this.stats.ironWallTurns = 2;
      AudioEngine.shoutCallout('Super-Alloy Z Armor, hold firm!', 'kenji');
      this.sakuga.triggerFlash('#5cf2ff', 0.45);
      this.sakuga.spawnPopup({ text: 'REPAIR +950 HP!!', subtext: 'IRON WALL +40% DEFENSE', x: 0.45, y: 0.38, color: '#4df5ff', scale: 0.95, duration: 1.35 });
    }
    // Spirit commands are a tactical Free Action in Super Robot Wars style — return straight to MAIN menu!
    this.state = 'PLAYER_MENU';
    this.syncHUD('MAIN');
  }

  executeGuard() {
    this.stats.guarding = true;
    this.stats.en = Math.min(this.stats.maxEn, this.stats.en + 42);
    this.stats.chodenji = Math.min(100, this.stats.chodenji + 24);
    this.vyber.photonBarrier.visible = true;
    AudioEngine.shoutCallout('Photon Barrier! Recharging Reactor!', 'kenji');
    this.sakuga.triggerFlash('#ffe455', 0.42);
    this.sakuga.spawnPopup({ text: 'V-GUARD & REACTOR CHARGE!', subtext: '+42 EN  •  +24% CHŌDENJI', x: 0.45, y: 0.4, color: '#ffe433', scale: 0.92, duration: 1.25 });
    this.syncHUD('HIDDEN');

    setTimeout(() => {
      if (this.active && this.state === 'PLAYER_MENU') {
        this.startEnemyTurn();
      }
    }, 950);
    // Temporarily lock menu until enemy attacks
    this.state = 'GUARD_WAIT';
  }

  // =========================================================================
  // PLAYER WEAPON ATTACKS & FULL 3D ANIME CHOREOGRAPHIES
  // =========================================================================
  launchWeaponAttack(weaponId) {
    this.state = 'ANIM_ATTACK';
    this.stateTimer = 0;
    this.syncHUD('HIDDEN');
    this.clearVFX();

    if (weaponId === 'finisher') {
      this.sky.setMood('finisher');
      updateAnimeLighting(new THREE.Vector3(0.0, 0.9, 0.4), 0xffe44d);
      AudioEngine.shoutCallout('Eat this, Gorgos!! Chodenji... Thunder Blade!! V-SLAAAASH!!', 'kenji');
      this.sakuga.triggerWeaponCutIn({
        jpName: '超電磁サンダーブレード・Vの字斬り!!',
        enName: 'CHŌDENJI THUNDER BLADE!!',
        accentColor: '#ff1824',
        secondaryColor: '#ffe838',
        duration: 2.35
      });
      this.sakuga.setSpeedlines(true, 0.85, 'diagonal', '#ffe655');

      this.currentAnim = {
        id: 'finisher',
        duration: 8.6,
        hitApplied: false,
        explosionTriggered: false,
        slashProp: null
      };
      return;
    }

    const w = WEAPON_CATALOG.find((item) => item.id === weaponId);
    if (weaponId === 'thunder') {
      this.sky.setMood('storm');
      updateAnimeLighting(new THREE.Vector3(0.2, 0.95, 0.2), 0x55f6ff);
    }

    // Trigger Animated Close-Up of Kenji Shouting + Giant Weapon Name Lettering!
    AudioEngine.shoutCallout(w.shoutText, 'kenji');
    this.sakuga.triggerWeaponCutIn({
      jpName: w.jpName,
      enName: `${w.name}!!`,
      accentColor: w.accent,
      secondaryColor: w.secondary,
      duration: 1.9
    });
    this.sakuga.setSpeedlines(true, 0.65, 'radial', w.secondary);

    // Build custom 3D projectile / beam prop for this weapon!
    const prop = this.createWeapon3DProp(weaponId);
    if (prop) this.vfxGroup.add(prop);

    this.currentAnim = {
      id: weaponId,
      weapon: w,
      duration: 4.15,
      sfxPlayed: false,
      hitApplied: false,
      prop
    };
  }

  createWeapon3DProp(weaponId) {
    if (weaponId === 'rocket') {
      // Flying Rocket Forearm & Crimson Iron Fist!
      const fistGroup = new THREE.Group();
      const matBlue = createAnimeMaterial({ color: 0x1947b5, metallic: 0.65 });
      const matRed = createAnimeMaterial({ color: 0xe81e25, metallic: 0.6 });
      const matGold = createAnimeMaterial({ color: 0xffc419, metallic: 0.8 });
      const matFlame = createAnimeMaterial({ color: 0xffaa22, emissive: 0xff5500, emissiveIntensity: 1.7, noOutline: true });

      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.76, 1.9, 8), matBlue);
      cyl.rotation.x = Math.PI / 2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.1, 6, 12), matGold);
      const fist = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.98, 1.05), matRed);
      fist.position.z = 1.25;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.56, 2.8, 8), matFlame);
      flame.rotation.x = -Math.PI / 2;
      flame.position.z = -2.1;
      fistGroup.add(cyl, ring, fist, flame);
      fistGroup.visible = false;
      return fistGroup;
    }

    if (weaponId === 'boomerang') {
      // Giant Blazing Golden V-Boomerang Blade!
      const shape = new THREE.Shape();
      shape.moveTo(0, -1.5);
      shape.lineTo(2.8, 1.3);
      shape.lineTo(2.0, 1.55);
      shape.lineTo(0, -0.35);
      shape.lineTo(-2.0, 1.55);
      shape.lineTo(-2.8, 1.3);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 });
      geo.center();
      const mat = createAnimeMaterial({ color: 0xffe033, emissive: 0xff9900, emissiveIntensity: 1.2, metallic: 0.9 });
      const blade = new THREE.Mesh(geo, mat);
      blade.rotation.x = Math.PI / 2;
      blade.visible = false;
      return blade;
    }

    if (weaponId === 'thunder') {
      // Twin Connected Jagged 3D Kanada Lightning Arcs (6 segments per bolt = 12 segments total)!
      const boltGroup = new THREE.Group();
      const matBolt = createAnimeMaterial({ color: 0xb8ffff, emissive: 0x38f2ff, emissiveIntensity: 2.1, noOutline: true });
      for (let b = 0; b < 12; b++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.0, 6), matBolt);
        boltGroup.add(seg);
      }
      boltGroup.visible = false;
      return boltGroup;
    }

    if (weaponId === 'breastfire') {
      // Colossal 30,000°C Crimson-Gold Thermal Beam + Shockwave Rings!
      const beamGroup = new THREE.Group();
      const matCore = createAnimeMaterial({ color: 0xfff399, emissive: 0xffaa11, emissiveIntensity: 1.9, noOutline: true });
      const matOuter = createAnimeMaterial({
        color: 0xff2819,
        emissive: 0xff1100,
        emissiveIntensity: 1.5,
        transparent: true,
        opacity: 0.78,
        noOutline: true
      });
      const len = 34;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, len, 10), matCore);
      core.rotation.x = Math.PI / 2;
      core.position.z = len * 0.5;
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.75, len, 10), matOuter);
      outer.rotation.x = Math.PI / 2;
      outer.position.z = len * 0.5;
      beamGroup.add(core, outer);
      beamGroup.visible = false;
      return beamGroup;
    }

    return null;
  }

  updateWeaponAttackAnim(dt, time) {
    const anim = this.currentAnim;
    const t = this.stateTimer;

    // --- ULTIMATE EPISODE FINISHER: CHŌDENJI THUNDER BLADE — V-SLASH! ---
    if (anim.id === 'finisher') {
      this.updateFinisherCinematic(t, dt, time);
      return;
    }

    const vyberChestPos = this.vyberHome.clone().add(new THREE.Vector3(0, 9.2, 0));
    const gorgosHitPos = this.gorgosHome.clone().add(new THREE.Vector3(0, 9.6, 0));

    // Phase 1 (0.0s -> 1.55s): Pilot Cut-In + Vyber 5 Heroic Wind-Up Pose!
    if (t < 1.55) {
      const p = t / 1.55;
      if (anim.id === 'rocket') {
        this.vyber.rightArm.shoulder.rotation.set(-1.35 * p, -0.2, 0.15);
        this.vyber.rightArm.elbow.rotation.set(-0.15, 0, 0);
      } else if (anim.id === 'boomerang') {
        this.vyber.rightArm.shoulder.rotation.set(-0.7, -0.65 * p, -0.35);
      } else if (anim.id === 'thunder') {
        this.vyber.leftArm.shoulder.rotation.set(-2.5 * p, 0, -0.35);
        this.vyber.rightArm.shoulder.rotation.set(-2.5 * p, 0, 0.35);
      } else if (anim.id === 'breastfire') {
        this.vyber.leftArm.shoulder.rotation.set(-0.4, 0, -1.15 * p);
        this.vyber.rightArm.shoulder.rotation.set(-0.4, 0, 1.15 * p);
        this.vyber.matBreastFire.uniforms.uEmissiveIntensity.value = p * 2.2;
      }

      // Heroic close-up camera on Vyber 5 winding up!
      const camTarget = this.vyberHome.clone().add(new THREE.Vector3(0, 9.8, 0));
      const camPos = this.vyberHome.clone().add(new THREE.Vector3(7.5, 8.2, 9.5));
      this.camera.position.lerp(camPos, 0.18);
      this.camera.lookAt(camTarget);
      return;
    }

    // Play weapon launch SFX at 1.55s!
    if (!anim.sfxPlayed) {
      anim.sfxPlayed = true;
      AudioEngine.playWeaponSFX(anim.id);
    }

    // Phase 2 (1.55s -> 2.75s): Weapon Projectile / Beam Launches across Tokyo Bay into Gorgos!
    if (t < 2.75) {
      const flightP = THREE.MathUtils.clamp((t - 1.55) / 0.92, 0, 1);

      if (anim.id === 'rocket') {
        this.vyber.rightArm.forearmGroup.visible = false;
        anim.prop.visible = true;
        const startP = vyberChestPos.clone().add(new THREE.Vector3(2.1, 0.5, 1.2));
        anim.prop.position.lerpVectors(startP, gorgosHitPos, flightP);
        anim.prop.lookAt(gorgosHitPos);
        anim.prop.rotateZ(time * 22);

        // Dynamic tracking camera flying alongside the Rocket Punch!
        const trackCam = anim.prop.position.clone().add(new THREE.Vector3(6.5, 2.2, 7.5));
        this.camera.position.lerp(trackCam, 0.25);
        this.camera.lookAt(anim.prop.position);
      } else if (anim.id === 'boomerang') {
        this.vyber.chestBoomerang.visible = false;
        anim.prop.visible = true;
        // Curved boomerang sweep!
        const curveSide = Math.sin(flightP * Math.PI) * 9.5;
        anim.prop.position.lerpVectors(vyberChestPos, gorgosHitPos, flightP);
        anim.prop.position.x += curveSide * 0.6;
        anim.prop.position.y += Math.sin(flightP * Math.PI) * 2.5;
        anim.prop.rotation.z = time * 28;

        this.camera.position.lerp(new THREE.Vector3(4, 13, 16), 0.16);
        this.camera.lookAt(anim.prop.position);
      } else if (anim.id === 'thunder') {
        anim.prop.visible = true;
        // Build two continuous connected zig-zag lightning chains from Vyber 5's horns straight into Gorgos!
        const hornL = this.vyberHome.clone().add(new THREE.Vector3(-1.4, 13.0, 0.6));
        const hornR = this.vyberHome.clone().add(new THREE.Vector3(1.4, 13.0, 0.6));
        [hornL, hornR].forEach((startNode, chainIdx) => {
          const pts = [startNode.clone()];
          const steps = 6;
          for (let s = 1; s < steps; s++) {
            const f = s / steps;
            const p = new THREE.Vector3().lerpVectors(startNode, gorgosHitPos, f);
            p.x += Math.sin(time * 38 + s * 2.7 + chainIdx * 3) * 1.65;
            p.y += Math.cos(time * 44 + s * 3.1 + chainIdx * 2) * 1.55 + Math.sin(f * Math.PI) * 2.4;
            pts.push(p);
          }
          pts.push(gorgosHitPos.clone());

          for (let s = 0; s < steps; s++) {
            const seg = anim.prop.children[chainIdx * 6 + s];
            const pA = pts[s];
            const pB = pts[s + 1];
            const dist = pA.distanceTo(pB);
            seg.position.lerpVectors(pA, pB, 0.5);
            seg.scale.set(1, dist, 1);
            seg.lookAt(pB);
            seg.rotateX(Math.PI / 2);
          }
        });
        // Classic 70s electrocution X-Ray flash on Gorgos!
        if (flightP > 0.2) {
          const flashOn = Math.floor(time * 18) % 2 === 0;
          setModelFlash(this.gorgos.root, flashOn ? 0.92 : 0.2, flashOn ? 0x99ffff : 0xffffff);
        }
        this.camera.position.lerp(new THREE.Vector3(-2, 11.5, 24), 0.16);
        this.camera.lookAt(1, 9.8, -1);
      } else if (anim.id === 'breastfire') {
        anim.prop.visible = true;
        anim.prop.position.copy(vyberChestPos);
        anim.prop.lookAt(gorgosHitPos);
        const pulse = 0.85 + Math.sin(time * 40) * 0.22;
        anim.prop.scale.set(pulse, pulse, Math.min(1, flightP * 1.7));

        this.camera.position.lerp(new THREE.Vector3(-4, 11, 21), 0.16);
        this.camera.lookAt(gorgosHitPos);
      }

      // Apply Hit Impact right at flightP >= 0.95!
      if (flightP >= 0.95 && !anim.hitApplied) {
        anim.hitApplied = true;
        this.applyDamageToGorgos(anim.weapon);
      }
      return;
    }

    // Phase 3 (2.75s -> 4.15s): Weapon Return & Gorgos Recoil Stagger!
    const recP = (t - 2.75) / 1.4;
    setModelFlash(this.gorgos.root, Math.max(0, (1 - recP * 2.5) * 0.8), 0xffffff);
    this.gorgos.torso.rotation.x = -0.35 * Math.sin(Math.min(1, recP * 1.6) * Math.PI);
    this.vyber.matBreastFire.uniforms.uEmissiveIntensity.value = 0;

    if (anim.id === 'rocket' && anim.prop) {
      // Rocket forearm flies smoothly back onto Vyber 5's elbow!
      const backP = Math.min(1, recP * 1.35);
      const elbowPos = vyberChestPos.clone().add(new THREE.Vector3(2.1, 0.5, 1.2));
      anim.prop.position.lerpVectors(gorgosHitPos, elbowPos, backP);
      if (backP >= 1) {
        anim.prop.visible = false;
        this.vyber.rightArm.forearmGroup.visible = true;
      }
    } else if (anim.id === 'boomerang' && anim.prop) {
      const backP = Math.min(1, recP * 1.35);
      anim.prop.position.lerpVectors(gorgosHitPos, vyberChestPos, backP);
      anim.prop.rotation.z = time * 28;
      if (backP >= 1) {
        anim.prop.visible = false;
        this.vyber.chestBoomerang.visible = true;
      }
    } else if (anim.prop) {
      anim.prop.visible = false;
    }

    this.camera.position.lerp(new THREE.Vector3(9, 10.5, 12.5), 0.14);
    this.camera.lookAt(gorgosHitPos);

    if (t >= anim.duration) {
      setModelFlash(this.gorgos.root, 0);
      this.resolvePostPlayerAttack();
    }
  }

  applyDamageToGorgos(weapon) {
    const isWeak = weapon.type === this.stats.weakness;
    let mult = 1.0;
    if (this.stats.prepChoice === 'attack') mult *= 1.2;
    if (isWeak) mult *= (this.stats.prepChoice === 'radar' ? 1.72 : 1.48);
    if (this.stats.scanned) mult *= 1.12;
    if (this.stats.hotBlood) {
      mult *= 1.85;
      this.stats.hotBlood = false;
    }

    const variance = 0.96 + Math.random() * 0.08;
    const dmg = Math.round(weapon.power * mult * variance);

    this.stats.enemyHp = Math.max(0, this.stats.enemyHp - dmg);
    this.stats.totalDamageDealt += dmg;
    this.stats.chodenji = Math.min(100, this.stats.chodenji + weapon.chodenjiGain + (isWeak ? 14 : 0));
    this.lastHitWasWeak = isWeak;

    // Kanada Impact Frame + 3D Cel Explosion + Camera Shake!
    AudioEngine.playExplosion(weapon.id === 'breastfire' || isWeak);
    this.ui.TriggerImpactFrame(isWeak ? 2 : 1, 0.13);
    this.shakeAmount = isWeak ? 1.25 : 0.75;
    this.triggerExplosion(this.gorgosHome.clone().add(new THREE.Vector3(0, 9.5, 1.5)), isWeak ? 1.85 : 1.35);

    this.sakuga.spawnPopup({
      text: isWeak ? `WEAK!! -${dmg}` : `-${dmg}`,
      subtext: isWeak ? 'ARMOR SHATTER  •  1 MORE READY!' : `${weapon.type} HIT`,
      x: 0.62,
      y: 0.36,
      color: isWeak ? '#ffe424' : '#ff8c38',
      scale: isWeak ? 1.22 : 1.0,
      duration: 1.45
    });

    this.syncHUD('HIDDEN');
  }

  resolvePostPlayerAttack() {
    this.sakuga.setSpeedlines(false);

    // If normal weapon dropped Gorgos to 0 HP, automatically chain straight into the iconic CHŌDENJI V-SLASH Finale!
    if (this.stats.enemyHp <= 0) {
      this.stats.enemyHp = 1;
      this.launchWeaponAttack('finisher');
      return;
    }

    // Check Mid-Fight Phase 2 Transformation (~51% HP = 3500 HP)!
    if (this.stats.phase === 1 && this.stats.enemyHp <= 3500) {
      this.startPhase2Transformation();
      return;
    }

    // Persona-5 "1 MORE!" Bonus Turn when exploiting Weakness (once per round)!
    if (this.lastHitWasWeak && !this.stats.bonusTurnUsedThisRound) {
      this.stats.bonusTurnUsedThisRound = true;
      AudioEngine.playSuitTransform();
      this.sakuga.triggerFlash('#ffe433', 0.55);
      this.sakuga.spawnPopup({
        text: '1 MORE!! BONUS TURN!',
        subtext: 'GORGOS STAGGERED — PRESS THE ATTACK!',
        x: 0.45,
        y: 0.32,
        color: '#4df5ff',
        scale: 1.15,
        duration: 1.5
      });
      this.enterPlayerTurn(true);
      return;
    }

    this.startEnemyTurn();
  }

  // =========================================================================
  // PHASE 2 MID-BOSS TRANSFORMATION ("GENERAL DRAKUL OVERRIDE!")
  // =========================================================================
  startPhase2Transformation() {
    this.state = 'PHASE2_CUTSCENE';
    this.stateTimer = 0;
    this.stats.phase = 2;
    this.stats.weakness = 'THUNDER';

    AudioEngine.playSiren();
    AudioEngine.shoutCallout('Foolish Kabuto! Gorgos Seven, unleash your Dorsal Plasma Spires!!', 'drakul');
    this.sakuga.triggerWeaponCutIn({
      jpName: '暗黒獣・第二形態覚醒!!',
      enName: 'VEGA CORE OVERDRIVE!!',
      accentColor: '#7a12b8',
      secondaryColor: '#38ffae',
      duration: 2.1,
      character: 'drakul'
    });
    this.ui.showComms('tachibana', 'PROF. TACHIBANA', 'Careful, Kenji! Its shoulder saucers broke, exposing its dorsal plasma coils—VYBER THUNDER will short-circuit its core!', 5.2);
  }

  updatePhase2Cutscene(dt, time) {
    const t = this.stateTimer;
    if (t > 1.2 && !this.gorgosPhase2Done) {
      this.gorgosPhase2Done = true;
      this.gorgos.setPhase2(true);
      AudioEngine.playExplosion(true);
      this.triggerExplosion(this.gorgosHome.clone().add(new THREE.Vector3(0, 11, 0)), 1.7);
      this.sakuga.triggerFlash('#45ffca', 0.75);
      this.shakeAmount = 0.9;
    }

    // Dramatic low-angle villain zoom on Gorgos extending its glowing dorsal spires!
    const camPos = this.gorgosHome.clone().add(new THREE.Vector3(-8.5, 7.5, 13.5));
    this.camera.position.lerp(camPos, 0.16);
    this.camera.lookAt(this.gorgosHome.clone().add(new THREE.Vector3(0, 10.5, 0)));

    if (t >= 3.3) {
      this.startEnemyTurn();
    }
  }

  // =========================================================================
  // ENEMY TURN & INTERACTIVE DEFENSIVE RESPONSE ("RESPONDING TO AN ATTACK"!)
  // =========================================================================
  startEnemyTurn() {
    this.state = 'ENEMY_ATTACK';
    this.stateTimer = 0;
    this.clearVFX();
    this.sky.setMood('sunset');

    // Pick signature Saucer-Beast attack!
    const attacks = this.stats.phase === 1
      ? [
          {
            id: 'saucers',
            name: 'TWIN SAUCER SLICERS',
            prompt: '[ PRESS SPACE / CLICK ] GAUNTLET COUNTER-PARRY!!',
            counterType: 'PARRY',
            baseDmg: 720
          },
          {
            id: 'eyebeam',
            name: 'VEGA GRAVITY EYE-BEAM',
            prompt: '[ PRESS SPACE / A / D / CLICK ] VYBER WING EVADE!!',
            counterType: 'EVADE',
            baseDmg: 790
          }
        ]
      : [
          {
            id: 'annihilation',
            name: 'DREAD-CORE ANNIHILATION RAY',
            prompt: '[ PRESS SPACE / CLICK ] DEPLOY PHOTON BARRIER!!',
            counterType: 'BARRIER',
            baseDmg: 980
          },
          {
            id: 'eyebeam',
            name: 'SUPER-GRAVITY EYE-BEAM',
            prompt: '[ PRESS SPACE / A / D / CLICK ] VYBER WING EVADE!!',
            counterType: 'EVADE',
            baseDmg: 860
          }
        ];

    const atk = attacks[this.stats.turnsTaken % attacks.length];
    this.enemyAtk = {
      ...atk,
      projectile: this.createEnemyAttackProp(atk.id),
      promptShown: false,
      responded: false,
      resolved: false
    };
    if (this.enemyAtk.projectile) this.vfxGroup.add(this.enemyAtk.projectile);

    // Flush any stale buffered action click before the counter window opens
    this.input.consumeAction();
    AudioEngine.playWeaponSFX(atk.id === 'saucers' ? 'boomerang' : 'breastfire');
    this.sakuga.spawnPopup({ text: `GORGOS: ${atk.name}!!`, x: 0.58, y: 0.24, color: '#ff3898', scale: 0.88, duration: 1.4 });
  }

  createEnemyAttackProp(id) {
    if (id === 'saucers') {
      const g = new THREE.Group();
      const matDisc = createAnimeMaterial({ color: 0xd926ff, emissive: 0x9900cc, emissiveIntensity: 1.2 });
      const matTeeth = createAnimeMaterial({ color: 0xe8eef7, metallic: 0.9 });
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.25, 14), matDisc));
      g.add(new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.18, 6, 12), matTeeth));
      return g;
    }
    // Plasma / Gravity Beam Orb + Trail
    const matBeam = createAnimeMaterial({ color: 0xff2488, emissive: 0xff0066, emissiveIntensity: 1.9, noOutline: true });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 12), matBeam));
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.35, 12, 8), matBeam);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -6;
    g.add(tail);
    return g;
  }

  updateEnemyTurn(dt, time) {
    const atk = this.enemyAtk;
    const t = this.stateTimer;
    const startP = this.gorgosHome.clone().add(new THREE.Vector3(0, 10.2, 0));
    const endP = this.vyberHome.clone().add(new THREE.Vector3(0, 9.2, 0));

    // 0.0s -> 0.85s: Gorgos rears back & fires!
    if (t < 0.85) {
      this.gorgos.leftArm.shoulder.rotation.x = -1.2;
      this.gorgos.rightArm.shoulder.rotation.x = -1.2;
      if (atk.projectile) atk.projectile.visible = false;

      const camPos = this.gorgosHome.clone().add(new THREE.Vector3(-7, 9.5, 12));
      this.camera.position.lerp(camPos, 0.18);
      this.camera.lookAt(startP);
      return;
    }

    // 0.85s -> 2.40s: Bullet-Time Incoming Attack & Interactive Player Response Window (1.55 seconds)!
    if (t < 2.40 && !atk.responded) {
      const flightP = (t - 0.85) / 1.55;
      if (atk.projectile) {
        atk.projectile.visible = true;
        atk.projectile.position.lerpVectors(startP, endP, flightP);
        atk.projectile.lookAt(endP);
        if (atk.id === 'saucers') atk.projectile.rotation.y = time * 26;
      }

      if (!atk.promptShown) {
        atk.promptShown = true;
        this.ui.showCounterPrompt(atk.prompt, 1.55);
      } else {
        this.ui.updateCounterTimer(1 - flightP);
      }

      // Dramatic incoming projectile angle showing Vyber 5 & incoming attack clearly!
      const camPos = this.vyberHome.clone().add(new THREE.Vector3(10.5, 8.8, 16.5));
      this.camera.position.lerp(camPos, 0.18);
      this.camera.lookAt(endP.clone().add(new THREE.Vector3(1.5, -0.5, -2.0)));

      // Check Player Counter / Evade Input (SPACE, Click, or A/D sidestep on Evade)!
      const dodgeKey = atk.counterType === 'EVADE' && Math.abs(this.input.getAxisX()) > 0.5;
      if (this.input.consumeAction() || dodgeKey) {
        atk.responded = true;
        atk.responseTime = t;
        this.stats.countersLanded++;
        this.stats.chodenji = Math.min(100, this.stats.chodenji + 24);
        this.stats.en = Math.min(this.stats.maxEn, this.stats.en + 15);
        this.ui.hideCounterPrompt();
        this.triggerDefensiveCounterAnim(atk);
      }
      return;
    }

    // 2.40s -> 3.85s: Resolve Counter Animation OR Direct Hit on Vyber 5!
    if (!atk.resolved) {
      atk.resolved = true;
      this.ui.hideCounterPrompt();

      if (!atk.responded) {
        // Player missed the counter window — calculate mitigated damage
        let dmg = atk.baseDmg;
        if (this.stats.guarding) dmg *= 0.38;
        if (this.stats.ironWallTurns > 0) dmg *= 0.6;
        if (this.stats.prepChoice === 'armor') dmg *= 0.78;
        dmg = Math.round(dmg);

        // Keep Kenji alive at 120 HP minimum on non-lethal story fights unless repeatedly taking hits, or heal via Iron Wall!
        this.stats.hp = Math.max(180, this.stats.hp - dmg);
        AudioEngine.playExplosion(false);
        this.shakeAmount = 0.95;
        this.triggerExplosion(endP, 1.35);
        setModelFlash(this.vyber.root, 0.85, 0xff3333);
        this.sakuga.triggerFlash('#ff2233', 0.45);
        this.sakuga.spawnPopup({
          text: this.stats.guarding ? `GUARDED! -${dmg}` : `HIT! -${dmg}`,
          x: 0.36,
          y: 0.42,
          color: '#ff4444',
          scale: 0.98
        });
        if (atk.projectile) atk.projectile.visible = false;
      }
      this.syncHUD('HIDDEN');
    }

    // Animate Vyber 5's bespoke 3D response pose (Parry / Wing Sidestep / Photon Barrier / Hit Recoil)!
    const postT = t - (atk.responded ? atk.responseTime : 2.40);
    // Keep camera framed heroically on Vyber 5's live position during his defensive maneuver!
    this.camera.position.lerp(this.vyber.root.position.clone().add(new THREE.Vector3(4.5, 7.6, 20.5)), 0.28);
    this.camera.lookAt(this.vyber.root.position.clone().add(new THREE.Vector3(3.2, 8.4, -2.5)));

    if (atk.responded) {
      if (atk.counterType === 'PARRY') {
        // Smashes saucer disc skyward with right iron gauntlet!
        this.vyber.rightArm.shoulder.rotation.set(-1.1, 0.35, 0.45);
        if (atk.projectile) {
          atk.projectile.position.add(new THREE.Vector3(18 * dt, 26 * dt, -10 * dt));
          atk.projectile.rotation.z += 15 * dt;
        }
      } else if (atk.counterType === 'EVADE') {
        // Ignites Wing Scrambler thrusters and dashes sideways!
        const slide = Math.sin(Math.min(1, postT * 1.1) * Math.PI) * 6.8;
        this.vyber.root.position.x = this.vyberHome.x - slide;
        this.vyber.root.rotation.z = 0.24 * Math.sin(Math.min(1, postT * 1.1) * Math.PI);
        this.vyber.setThrusters(true, time);
      } else if (atk.counterType === 'BARRIER') {
        this.vyber.photonBarrier.visible = true;
        this.vyber.photonBarrier.rotation.z = time * 4.5;
        if (atk.projectile) atk.projectile.visible = false;
      }
    } else {
      // Hit stagger recoil
      setModelFlash(this.vyber.root, Math.max(0, 0.8 - postT * 2.2), 0xff3333);
      this.vyber.torso.rotation.x = -0.35 * Math.sin(Math.min(1, postT * 1.5) * Math.PI);
    }

    if (postT >= 1.35) {
      setModelFlash(this.vyber.root, 0);
      if (this.stats.ironWallTurns > 0) this.stats.ironWallTurns--;
      this.stats.turnsTaken++;
      this.enterPlayerTurn(false);
    }
  }

  triggerDefensiveCounterAnim(atk) {
    if (atk.counterType === 'PARRY') {
      AudioEngine.playWeaponSFX('sword');
      AudioEngine.shoutCallout('Too slow!! Gauntlet Crush!!', 'kenji');
      this.ui.TriggerImpactFrame(1, 0.1);
      this.triggerExplosion(this.vyberHome.clone().add(new THREE.Vector3(1.5, 9.5, -1.5)), 0.95);
      this.sakuga.spawnPopup({ text: 'PERFECT PARRY!! 0 DMG', subtext: '+24% CHŌDENJI  •  +15 EN', x: 0.42, y: 0.36, color: '#ffe433', scale: 1.12 });
    } else if (atk.counterType === 'EVADE') {
      AudioEngine.playWeaponSFX('rocket');
      AudioEngine.shoutCallout('Vyber Wing... Scramble Evade!!', 'kenji');
      this.sakuga.setSpeedlines(true, 0.65, 'diagonal', '#66f7ff');
      // Missed enemy beam explodes BEHIND Vyber 5 as he jet-dashes sideways!
      this.triggerExplosion(this.vyberHome.clone().add(new THREE.Vector3(6.5, 6.0, -6.5)), 1.2);
      this.sakuga.spawnPopup({ text: 'JET SIDESTEP!! EVADED!', subtext: '+24% CHŌDENJI  •  +15 EN', x: 0.42, y: 0.36, color: '#4df5ff', scale: 1.12 });
    } else {
      // BARRIER against Phase 2 Annihilation Ray (reduces massive blast to scratch damage!)
      const scratch = 140;
      this.stats.hp = Math.max(200, this.stats.hp - scratch);
      AudioEngine.playVyberActivation();
      AudioEngine.shoutCallout('Photon Barrier!! Full Output!!', 'kenji');
      this.sakuga.triggerFlash('#ffe966', 0.65);
      this.sakuga.spawnPopup({ text: `PHOTON BARRIER!! -${scratch}`, subtext: 'ABSORBED +24% CHŌDENJI!', x: 0.42, y: 0.36, color: '#ffe433', scale: 1.1 });
    }
  }

  // =========================================================================
  // ULTIMATE 1978 ANIME FINALE: CHŌDENJI THUNDER BLADE — BACK-TURNED EXPLOSION!
  // =========================================================================
  updateFinisherCinematic(t, dt, time) {
    // Stage 1 (0.0s -> 2.7s): Cut-in finishes as Vyber 5 rockets 32m into the crimson sky & unsheathes Chōdenji Sword!
    if (t < 2.7) {
      const p = THREE.MathUtils.clamp((t - 0.6) / 2.0, 0, 1);
      if (t >= 0.6 && !this.currentAnim.swordDrawn) {
        this.currentAnim.swordDrawn = true;
        this.vyber.thunderBlade.visible = true;
        this.vyber.setThrusters(true, time);
        AudioEngine.playWeaponSFX('sword');
      }

      const skyApex = new THREE.Vector3(-4, 28, 2);
      this.vyber.root.position.lerpVectors(this.vyberHome, skyApex, Math.pow(p, 0.65));
      this.vyber.rightArm.shoulder.rotation.set(-2.6 * p, 0, 0.25);
      this.vyber.rightArm.elbow.rotation.set(-0.1, 0, 0);

      this.camera.position.set(-14, 14 + p * 8, 18);
      this.camera.lookAt(this.vyber.root.position.clone().add(new THREE.Vector3(0, 9, 0)));
      return;
    }

    // Stage 2 (2.7s -> 4.1s): Blazing Comet V-Slash Dive straight through Gorgos into foreground!
    if (t < 4.1) {
      const diveP = (t - 2.7) / 1.4;
      const skyApex = new THREE.Vector3(-4, 28, 2);
      // Vyber 5 lands in the FOREGROUND at (2, 0, 8) WITH ITS BACK TO GORGOS (facing camera +Z)!
      const finishSpot = new THREE.Vector3(1.5, 0, 8.5);

      this.vyber.root.position.lerpVectors(skyApex, finishSpot, Math.min(1, diveP * 1.15));
      this.vyber.root.rotation.y = THREE.MathUtils.lerp(this.vyberFacing, 0.18, Math.min(1, diveP * 1.3));
      this.vyber.rightArm.shoulder.rotation.set(-0.45, -0.35, 1.05); // Iconic diagonal low sword-follow-through pose!

      // Trigger Crimson-Black Kanada Impact Frame & Giant Golden 3D "V" Slash across Gorgos at diveP = 0.55!
      if (diveP >= 0.52 && !this.currentAnim.hitApplied) {
        this.currentAnim.hitApplied = true;
        this.stats.totalDamageDealt += 9999;
        this.stats.enemyHp = 0;
        this.syncHUD('HIDDEN');
        AudioEngine.playWeaponSFX('sword');
        AudioEngine.playWeaponSFX('thunder');
        this.ui.TriggerImpactFrame(2, 0.22); // Bold Crimson & Ink Kanada Sakuga flash!

        // Spawn giant glowing golden "V" slash emblem lingering across Gorgos's chest!
        const vMat = createAnimeMaterial({ color: 0xfff266, emissive: 0xffbb00, emissiveIntensity: 2.2, noOutline: true });
        const vGroup = new THREE.Group();
        const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 13, 0.65), vMat);
        bar1.position.set(-2.6, 0, 0);
        bar1.rotation.z = 0.38;
        const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 13, 0.65), vMat);
        bar2.position.set(2.6, 0, 0);
        bar2.rotation.z = -0.38;
        vGroup.add(bar1, bar2);
        vGroup.position.copy(this.gorgosHome).add(new THREE.Vector3(0, 10, 2.5));
        this.vfxGroup.add(vGroup);
        this.currentAnim.slashProp = vGroup;

        this.sakuga.spawnPopup({ text: '9999 OVERKILL!!', subtext: 'CHŌDENJI V-NO-JI GIRI!!', x: 0.62, y: 0.32, color: '#ffe838', scale: 1.35, duration: 1.8 });
      }

      this.camera.position.lerp(new THREE.Vector3(4.5, 5.2, 22.5), 0.22);
      this.camera.lookAt(5.5, 8.2, 0);
      return;
    }

    // Stage 3 (4.1s -> 8.6s): THE ICONIC 1978 ANIME ENDING SHOT!
    // Vyber 5 stands motionless in the left-center foreground facing the camera, sword extended diagonally,
    // while Dread-Beast Gorgos trembles behind him (4.1s -> 5.4s) and ERUPTS in a colossal cel explosion (5.4s)!
    this.vyber.setThrusters(false);
    this.sakuga.setSpeedlines(false);
    this.camera.position.lerp(new THREE.Vector3(3.8, 5.0, 22.0), 0.12);
    this.camera.lookAt(4.8, 8.4, 1.0);

    if (t < 5.4) {
      // Tense 1.3s pause: Gorgos shakes violently with golden electric cracks behind motionless Vyber 5!
      this.gorgos.root.position.x = this.gorgosHome.x + (Math.random() - 0.5) * 0.85;
      setModelFlash(this.gorgos.root, (Math.floor(time * 16) % 2) * 0.85, 0xffe855);
    } else if (!this.currentAnim.explosionTriggered) {
      this.currentAnim.explosionTriggered = true;
      if (this.currentAnim.slashProp) this.currentAnim.slashProp.visible = false;
      this.gorgos.root.visible = false;

      // Colossal Triple Toei Pink-Orange Cel Explosion behind Vyber 5's back!
      AudioEngine.playExplosion(true);
      this.shakeAmount = 1.65;
      this.sakuga.triggerFlash('#fff2aa', 0.88);
      this.explosions[0].trigger(this.gorgosHome.clone().add(new THREE.Vector3(0, 7, 0)), 2.8);
      this.explosions[1].trigger(this.gorgosHome.clone().add(new THREE.Vector3(-4, 12, 2)), 2.3);
      this.explosions[2].trigger(this.gorgosHome.clone().add(new THREE.Vector3(4, 10, -2)), 2.4);

      AudioEngine.setMusicTheme('victory');
      AudioEngine.shoutCallout('Target destroyed! Tokyo Bay is safe!!', 'kenji');
    }

    if (t >= 8.4) {
      this.state = 'VICTORY_OUTRO';
      this.ui.setCombatHUD({ visible: false });
      this.onVictory({
        syncRate: this.stats.syncRate,
        turnsTaken: this.stats.turnsTaken,
        totalDamageDealt: this.stats.totalDamageDealt,
        countersLanded: this.stats.countersLanded,
        hpRemaining: this.stats.hp
      });
    }
  }

  // =========================================================================
  // MAIN FRAME UPDATE
  // =========================================================================
  update(dt, time) {
    if (!this.active) return;
    this.stateTimer += dt;

    if (this.arena) this.arena.update(time);
    this.explosions.forEach((e) => e.update(dt));
    if (this.gorgos && this.gorgos.root.visible && this.state !== 'ANIM_ATTACK') {
      this.gorgos.updateIdle(time);
    }

    // Intro superhero landing from Launch Sequence!
    if (this.state === 'INTRO') {
      const p = Math.min(1, this.stateTimer / 1.35);
      const ease = 1 - Math.pow(1 - p, 3);
      this.vyber.root.position.y = THREE.MathUtils.lerp(26, 0, ease);

      if (p >= 1 && !this.introLanded) {
        this.introLanded = true;
        AudioEngine.playExplosion(false);
        this.shakeAmount = 0.85;
        this.sakuga.setSpeedlines(false);
      }

      this.camera.position.set(-20, 8.5, 22);
      this.camera.lookAt(-2, 9.0, 0);

      if (this.stateTimer >= 2.0) {
        this.enterPlayerTurn(false);
      }
    }
    // Dynamic Persona-5 Idle Camera during Player Command Selection!
    else if (this.state === 'PLAYER_MENU' || this.state === 'PLAYER_SUBMENU' || this.state === 'GUARD_WAIT') {
      this.vyber.setHeroIdlePose(time);

      // Keyboard quick shortcuts for snappy Persona-5 turn flow!
      this.pollMenuKeyboard();

      const swayX = Math.sin(time * 1.1) * 0.42;
      const swayY = Math.cos(time * 1.4) * 0.22;
      // Frame Vyber 5 heroically on the LEFT above the Persona-5 command blades while Gorgos looms unobstructed on the RIGHT!
      const desiredCam = this.subMenuType === 'WEAPONS' && this.state === 'PLAYER_SUBMENU'
        ? new THREE.Vector3(-6.2 + swayX, 7.8 + swayY, 19.2)
        : new THREE.Vector3(-7.4 + swayX, 7.2 + swayY, 21.4);

      this.camera.position.lerp(desiredCam, 0.12);
      this.camera.lookAt(1.8, 9.1, -3.2);
    }
    else if (this.state === 'ANIM_ATTACK') {
      this.updateWeaponAttackAnim(dt, time);
    }
    else if (this.state === 'PHASE2_CUTSCENE') {
      this.updatePhase2Cutscene(dt, time);
    }
    else if (this.state === 'ENEMY_ATTACK') {
      this.updateEnemyTurn(dt, time);
    }

    // Apply punchy anime impact camera shake!
    if (this.shakeAmount > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 3.4);
    }
  }

  pollMenuKeyboard() {
    if (this.state === 'PLAYER_MENU') {
      if (this.input.consumeKey('Digit1')) this.handleCommand('OPEN_WEAPONS');
      else if (this.input.consumeKey('Digit2')) this.handleCommand('OPEN_SPIRIT');
      else if (this.input.consumeKey('Digit3')) this.handleCommand('GUARD');
      else if (this.input.consumeKey('Digit4')) this.handleCommand('FINISHER');
    } else if (this.state === 'PLAYER_SUBMENU') {
      if (this.input.consumeKey('Escape') || this.input.consumeKey('Backspace')) {
        this.handleCommand('BACK');
        return;
      }
      if (this.subMenuType === 'WEAPONS') {
        WEAPON_CATALOG.forEach((w, idx) => {
          if (this.input.consumeKey(`Digit${idx + 1}`)) this.handleCommand('USE_WEAPON', w.id);
        });
      } else if (this.subMenuType === 'SPIRIT') {
        SPIRIT_CATALOG.forEach((sp, idx) => {
          if (this.input.consumeKey(`Digit${idx + 1}`)) this.handleCommand('USE_SPIRIT', sp.id);
        });
      }
    }
  }
}
