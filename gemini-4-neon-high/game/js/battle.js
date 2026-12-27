// VYBER 5 — Persona-5-Meets-1970s-Anime Turn-Based Giant Robot JRPG Combat Engine
import * as THREE from '../vendor/three.module.js';
import { createVyber5, createGalgoraX, createCityEnvironment } from './models.js';
import { createAnimeSkyDome, setHierarchyFlash, setSceneCelFog } from './toon.js';
import { audio } from './audio.js';
import { showAnimeCutIn, spawnFloatingPopup } from './vfx.js';

export const WEAPONS = [
  {
    id: 'knuckle',
    name: 'KNUCKLE ROCKET',
    jpName: 'ロケットナックル！！',
    type: 'IMPACT',
    enCost: 18,
    baseDmg: 1050,
    spiritGain: 18,
    desc: 'Fires rocket-propelled fist. CRACKS VEGA ARMOR (Weakness in Phase 1 -> 1 MORE!).',
    accent: '#ff8a24',
  },
  {
    id: 'cyclone',
    name: 'PHOTON CYCLONE',
    jpName: '光子サイクロン！！',
    type: 'THERMAL',
    enCost: 30,
    baseDmg: 1520,
    spiritGain: 22,
    desc: 'Blazing twin-beam from chest V-plates. Massive thermal devastation.',
    accent: '#ff3b30',
  },
  {
    id: 'lancer',
    name: 'VYBER LANCER',
    jpName: 'ヴァイバーランサー！！',
    type: 'SLASH',
    enCost: 26,
    baseDmg: 1360,
    spiritGain: 24,
    desc: 'High-speed photonic halberd X-slash. EXPLOITS EXPOSED CORE (High Crit!).',
    accent: '#35e8ff',
  },
  {
    id: 'thunder',
    name: 'THUNDER CREST',
    jpName: 'サンダークレスト！！',
    type: 'SHOCK',
    enCost: 24,
    baseDmg: 1120,
    spiritGain: 20,
    desc: 'High-voltage horn lightning. DISRUPTS & STUNS charging alien super-attacks!',
    accent: '#ffe03b',
  },
  {
    id: 'nova',
    name: 'NOVA FINALIZER',
    jpName: 'ノヴァ・ファイナライザー！！',
    type: 'ULTIMATE',
    enCost: 0,
    requiresSpirit: 100,
    baseDmg: 3350,
    spiritGain: 0,
    desc: 'ULTIMATE FINISHER (100% SPIRIT). Obliterates Saucer Beasts in photonic fire!',
    accent: '#ffd700',
  },
];

export const TACTICS_ITEMS = [
  {
    id: 'capacitor',
    name: 'PHOTON CAPACITOR',
    tag: 'PREP BONUS',
    desc: 'Lab Upgrade: Restores +55 EN and +25 SPIRIT instantly.',
    uses: 2,
  },
  {
    id: 'alloy',
    name: 'SUPER ALLOY PATCH',
    tag: 'PREP BONUS',
    desc: 'Hangar Reserve: Repairs +1,800 HP and clears system shock.',
    uses: 2,
  },
  {
    id: 'radar',
    name: 'RADAR TARGET LOCK',
    tag: 'PREP BONUS',
    desc: 'Recon Intel: Guarantees CRITICAL HIT (+45% DMG) on next attack & grants 1 MORE!',
    uses: 2,
  },
];

export class BattleEngine {
  constructor(scene, camera, vfx, speedlines, uiCallbacks) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.speedlines = speedlines;
    this.ui = uiCallbacks;

    this.root = new THREE.Group();
    this.skyDome = null;
    this.city = null;
    this.vyber = null;
    this.boss = null;

    this.time = 0;
    this.shake = 0;
    this.camMode = 'menu'; // 'menu' | 'weapons' | 'action' | 'victory'
    this.camTargetPos = new THREE.Vector3(16, 12, 42);
    this.camTargetLook = new THREE.Vector3(0, 11, -8);
    this.camLerpSpeed = 3.2;

    // RPG Combat State
    this.state = 'intro'; // 'intro' | 'player_menu' | 'animating' | 'enemy_turn' | 'victory' | 'defeat'
    this.turnCount = 1;
    this.parryCount = 0;
    this.critCount = 0;
    this.oneMoreCount = 0;
    this.launchStats = null;

    this.player = {
      hp: 4200,
      maxHp: 4200,
      en: 120,
      maxEn: 120,
      spirit: 45,
      maxSpirit: 100,
      guarding: false,
      radarLocked: false,
      items: TACTICS_ITEMS.map((it) => ({ ...it })),
    };

    this.enemy = {
      name: 'GALGORA-X',
      jpName: '円盤獣 ガルゴラX',
      hp: 13200,
      maxHp: 13200,
      phase: 1,
      armorBroken: false,
      charging: false,
      stunned: false,
      turnIndex: 0,
    };

    // Active timing QTE state (for both Attack Crit Sync and Enemy Parry!)
    this.qte = null;

    this._onKeyDown = (e) => {
      if (this.qte && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        this._resolveQTEPress();
      }
    };
    this._onPointerDown = (e) => {
      if (this.qte && !e.target.closest('.battle-menu-btn')) {
        this._resolveQTEPress();
      }
    };
  }

  async start(launchStats = { syncScore: 60, ringsHit: 5, dronesDestroyed: 3, perfectDock: true }) {
    this.launchStats = launchStats;
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('pointerdown', this._onPointerDown);

    // Apply Launch Sequence Sync Bonus directly into Vyber 5's starting SPIRIT & EN!
    this.player.spirit = Math.min(65, 20 + Math.round((launchStats.syncScore || 50) * 0.45));
    this.player.en = this.player.maxEn;

    this.scene.add(this.root);
    this.scene.background = new THREE.Color(0x281734);

    this.skyDome = createAnimeSkyDome('sunset');
    this.root.add(this.skyDome);

    this.city = createCityEnvironment();
    this.root.add(this.city.group);

    // Spawn Vyber 5 (Activated, heroically facing Galgora-X!)
    this.vyber = createVyber5();
    this.vyber.root.position.set(0, 32, 22); // Drops down from sky in intro!
    this.vyber.root.rotation.y = Math.PI;
    this.vyber.setActivated(true);
    this.vyber.setWingsSpread(1.0);
    this.vyber.resetPose();
    this.root.add(this.vyber.root);

    // Spawn Galgora-X menacingly across Neo-Tokyo Bay Plaza!
    this.boss = createGalgoraX();
    this.boss.root.position.set(0, 0, -24);
    this.boss.root.rotation.y = 0;
    this.boss.resetPose();
    this.root.add(this.boss.root);

    setSceneCelFog(this.root, 0xd86b42, 95, 340);

    audio.playBGM('battle');
    this.ui.showBattleHUD(this.getHUDState());

    // Dramatic Hero Landing Intro!
    await this._playBattleIntro();
    this._beginPlayerTurn(false);
  }

  cleanup() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('pointerdown', this._onPointerDown);
    if (this.root.parent) this.root.parent.remove(this.root);
    this.vfx.clear();
    this.speedlines.setLines(0);
    this.ui.hideBattleHUD();
  }

  getHUDState() {
    return {
      player: { ...this.player, items: this.player.items.map((i) => ({ ...i })) },
      enemy: { ...this.enemy },
      turnCount: this.turnCount,
      weapons: WEAPONS,
      state: this.state,
    };
  }

  setMenuFocus(mode) {
    if (this.state !== 'player_menu') return;
    this.camMode = mode;
  }

  _wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async _playBattleIntro() {
    this.state = 'intro';
    this.camMode = 'action';
    this.camTargetPos.set(22, 9, 44);
    this.camTargetLook.set(0, 10, 4);
    this.camLerpSpeed = 4.5;

    // Vyber 5 descends heroically into Neo-Tokyo Bay!
    const dropStart = performance.now();
    while (performance.now() - dropStart < 780) {
      const p = Math.min(1, (performance.now() - dropStart) / 780);
      this.vyber.root.position.y = 32 * (1 - p * p);
      await this._wait(16);
    }
    this.vyber.root.position.y = 0;
    this.shake = 0.95;
    audio.playExplosion(false);
    this.vfx.spawnExplosion(new THREE.Vector3(0, 1.2, 22), 1.6, [0xffffff, 0xffd26b, 0xd98a4a, 0x3b3342]);
    this.speedlines.triggerFlash('#fff6d1', 0.45);

    this.ui.showBattleBanner('EPISODE 07 CLIMAX — BATTLE START!', '決戦！東京湾！！');

    await this._wait(900);

    // Villain taunt cut-in from General Zargos!
    await showAnimeCutIn({
      portrait: 'assets/zargos.jpg',
      title: 'CRUSH THEM, GALGORA-X!!',
      jpTitle: 'ゆけっ！円盤獣ガルゴラX！！',
      speaker: 'GENERAL ZARGOS',
      theme: 'villain',
      duration: 1450,
      speedlines: this.speedlines,
    });

    this.ui.showComms(
      'assets/hayakawa.jpg',
      'DR. HAYAKAWA',
      `Sync Bonus active (+${this.player.spirit}% SPIRIT)! Galgora-X's Vega Armor is tough — hit it with KNUCKLE ROCKET (IMPACT) to break its guard for a 1 MORE!!`
    );
  }

  _beginPlayerTurn(isOneMore = false) {
    this.state = 'player_menu';
    this.player.guarding = false;
    this.camMode = 'menu';
    this.camLerpSpeed = 3.2;

    if (!isOneMore) {
      // Natural photonic generator regen each turn
      this.player.en = Math.min(this.player.maxEn, this.player.en + 10);
    }

    this.ui.updateBattleHUD(this.getHUDState());
    this.ui.setBattleMenuOpen(true, isOneMore);
  }

  // ============================================================
  // ACTIVE TIMING QTE HELPER (Crit Sync / Defensive Parry!)
  // ============================================================
  _runTimingPrompt({ label, duration = 1150, sweetStart = 0.56, sweetEnd = 0.84, goodStart = 0.35, goodEnd = 0.95, mode = 'crit' }) {
    return new Promise((resolve) => {
      this.qte = {
        startTime: performance.now(),
        duration,
        sweetStart,
        sweetEnd,
        goodStart,
        goodEnd,
        mode,
        resolved: false,
        resolve: (result) => {
          if (this.qte && !this.qte.resolved) {
            this.qte.resolved = true;
            this.ui.hideQTE();
            const fn = resolve;
            this.qte = null;
            fn(result);
          }
        },
      };

      this.ui.showQTE(label, mode, sweetStart, sweetEnd);

      const tick = () => {
        if (!this.qte || this.qte.resolved) return;
        const p = (performance.now() - this.qte.startTime) / this.qte.duration;
        if (p >= 1) {
          this.qte.resolve('miss');
          return;
        }
        this.ui.updateQTE(p);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  _resolveQTEPress() {
    if (!this.qte || this.qte.resolved) return;
    const p = (performance.now() - this.qte.startTime) / this.qte.duration;
    if (p >= this.qte.sweetStart && p <= this.qte.sweetEnd) {
      this.qte.resolve('perfect');
    } else if (p >= this.qte.goodStart && p <= this.qte.goodEnd) {
      this.qte.resolve('good');
    } else {
      this.qte.resolve('miss');
    }
  }

  // ============================================================
  // PLAYER ACTION DISPATCHERS
  // ============================================================
  async performWeapon(weaponId) {
    if (this.state !== 'player_menu') return;
    const w = WEAPONS.find((x) => x.id === weaponId);
    if (!w) return;
    if (w.enCost > this.player.en) return;
    if (w.requiresSpirit && this.player.spirit < w.requiresSpirit) return;

    this.state = 'animating';
    this.ui.setBattleMenuOpen(false);
    audio.playUIConfirm();

    this.player.en = Math.max(0, this.player.en - w.enCost);
    if (w.requiresSpirit) {
      this.player.spirit = 0;
    }
    this.ui.updateBattleHUD(this.getHUDState());

    // 1. ICONIC ANIME WEAPON CALL-OUT CUT-IN!
    await showAnimeCutIn({
      portrait: 'assets/kenji_shout.jpg',
      title: `${w.name}!!`,
      jpTitle: w.jpName,
      speaker: 'KENJI TACHIBANA',
      theme: w.id === 'nova' ? 'ultimate' : 'hero',
      duration: w.id === 'nova' ? 1900 : 1450,
      speedlines: this.speedlines,
    });

    // 2. Choreograph 3D Super Robot Attack + Active Crit Sync Timing!
    let hitResult = { dmg: w.baseDmg, weak: false, stun: false, brokeArmor: false };
    let qteGrade = 'normal';

    if (w.id === 'knuckle') {
      qteGrade = await this._animKnuckleRocket();
    } else if (w.id === 'cyclone') {
      qteGrade = await this._animPhotonCyclone();
    } else if (w.id === 'lancer') {
      qteGrade = await this._animVyberLancer();
    } else if (w.id === 'thunder') {
      qteGrade = await this._animThunderCrest();
    } else if (w.id === 'nova') {
      qteGrade = await this._animNovaFinalizer();
    }

    // 3. Calculate Tactical JRPG Damage, Weakness, Armor Break & 1 MORE!
    let mult = 1.0;
    let grantOneMore = false;
    let isCrit = false;

    if (qteGrade === 'perfect') {
      mult *= 1.32;
      isCrit = true;
      this.critCount++;
    } else if (qteGrade === 'good') {
      mult *= 1.12;
    }

    if (this.player.radarLocked) {
      mult *= 1.42;
      isCrit = true;
      this.player.radarLocked = false;
      this.critCount++;
    }

    // Tactical Weaknesses!
    if (w.id === 'knuckle' && !this.enemy.armorBroken && this.enemy.phase === 1) {
      mult *= 1.35;
      hitResult.weak = true;
      hitResult.brokeArmor = true;
      this.enemy.armorBroken = true;
      this.boss.setArmorBroken(true);
      grantOneMore = true;
    } else if (w.id === 'thunder' && this.enemy.charging) {
      mult *= 1.4;
      hitResult.weak = true;
      hitResult.stun = true;
      this.enemy.charging = false;
      this.enemy.stunned = true;
      grantOneMore = true;
    } else if ((w.id === 'lancer' || w.id === 'cyclone') && (this.enemy.armorBroken || this.enemy.phase === 2)) {
      mult *= 1.28;
      hitResult.weak = true;
      if (w.id === 'lancer' && isCrit && !this.enemy.stunned) {
        grantOneMore = true;
      }
    }

    // Armored damage reduction if Phase 1 armor still intact and not using Knuckle/Ultimate
    if (!this.enemy.armorBroken && this.enemy.phase === 1 && w.id !== 'knuckle' && w.id !== 'nova') {
      mult *= 0.82;
    }

    const finalDmg = Math.round(w.baseDmg * mult * (0.96 + Math.random() * 0.08));
    this.enemy.hp = Math.max(0, this.enemy.hp - finalDmg);
    this.player.spirit = Math.min(
      this.player.maxSpirit,
      this.player.spirit + w.spiritGain + (qteGrade === 'perfect' ? 12 : 0)
    );

    // Impact Flash + Popups!
    const bossPos = new THREE.Vector3(0, 12.5, -24);
    await this._hitBossFeedback(bossPos, finalDmg, {
      crit: isCrit,
      weak: hitResult.weak,
      massive: w.id === 'nova',
      extraLabel: hitResult.brokeArmor
        ? 'ARMOR BROKEN!!'
        : hitResult.stun
        ? 'CHARGE DISRUPTED!!'
        : null,
    });

    this.vyber.resetPose();
    this.ui.updateBattleHUD(this.getHUDState());

    // Check Boss Defeat!
    if (this.enemy.hp <= 0) {
      await this._playVictorySequence();
      return;
    }

    // Check Mid-Battle Phase 2 Overdrive Shift (< 50% HP)!
    if (this.enemy.phase === 1 && this.enemy.hp <= this.enemy.maxHp * 0.52) {
      await this._triggerBossPhase2();
      this._beginPlayerTurn(false);
      return;
    }

    // Persona-5 Style "1 MORE!!" Bonus Turn!
    if (grantOneMore) {
      this.oneMoreCount++;
      this.ui.showBattleBanner('1 MORE!! PRESS THE ADVANTAGE!', 'チャンス！もう一回行動！！');
      audio.playRingBoost();
      await this._wait(1050);
      this._beginPlayerTurn(true);
      return;
    }

    // Otherwise hand over to Enemy Turn!
    await this._wait(550);
    await this._executeEnemyTurn();
  }

  async performStrike() {
    if (this.state !== 'player_menu') return;
    this.state = 'animating';
    this.ui.setBattleMenuOpen(false);
    audio.playUIConfirm();

    this.camMode = 'action';
    this.camTargetPos.set(16, 10, -2);
    this.camTargetLook.set(0, 10, -16);
    this.camLerpSpeed = 5.5;
    this.speedlines.setLines(0.55, '#ffffff', 'horizontal');

    // Vyber 5 dashes forward & delivers a heavy heroic haymaker!
    audio.playJetLaunch();
    await this._lerpVec(this.vyber.root.position, new THREE.Vector3(0, 0, -10), 420);
    this.vyber.rightArm.shoulder.rotation.set(-1.5, 0, 0.15);
    this.vyber.torso.rotation.y = 0.65;
    audio.playSlash();

    const dmg = Math.round(620 * (this.player.radarLocked ? 1.45 : 1.0));
    const wasLocked = this.player.radarLocked;
    this.player.radarLocked = false;
    this.enemy.hp = Math.max(0, this.enemy.hp - dmg);
    this.player.en = Math.min(this.player.maxEn, this.player.en + 22);
    this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + 16);

    await this._hitBossFeedback(new THREE.Vector3(0, 12, -24), dmg, { crit: wasLocked });
    spawnFloatingPopup(new THREE.Vector3(0, 15, 18), this.camera, '+22 EN  +16 SPIRIT', 'dmg-buff');

    await this._lerpVec(this.vyber.root.position, new THREE.Vector3(0, 0, 22), 450);
    this.vyber.resetPose();
    this.speedlines.setLines(0);
    this.ui.updateBattleHUD(this.getHUDState());

    if (this.enemy.hp <= 0) {
      await this._playVictorySequence();
      return;
    }
    if (this.enemy.phase === 1 && this.enemy.hp <= this.enemy.maxHp * 0.52) {
      await this._triggerBossPhase2();
      this._beginPlayerTurn(false);
      return;
    }
    await this._wait(400);
    await this._executeEnemyTurn();
  }

  async performTactic(itemId) {
    if (this.state !== 'player_menu') return;
    const item = this.player.items.find((i) => i.id === itemId);
    if (!item || item.uses <= 0) return;

    this.state = 'animating';
    this.ui.setBattleMenuOpen(false);
    audio.playRingBoost();
    item.uses--;

    this.camMode = 'action';
    this.camTargetPos.set(-12, 13, 36);
    this.camTargetLook.set(0, 11, 22);
    this.camLerpSpeed = 5.0;

    let grantOneMore = false;
    if (item.id === 'capacitor') {
      this.player.en = Math.min(this.player.maxEn, this.player.en + 55);
      this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + 25);
      this.vfx.spawnStarFlash(new THREE.Vector3(0, 12, 22), 0x45f2ff, 1.3, 0.7);
      spawnFloatingPopup(new THREE.Vector3(0, 15, 22), this.camera, '+55 EN  +25 SPIRIT!', 'dmg-buff');
      this.ui.showComms('assets/hayakawa.jpg', 'DR. HAYAKAWA', 'Photonic Capacitor discharged! Full weapon output restored!');
    } else if (item.id === 'alloy') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1800);
      this.vfx.spawnStarFlash(new THREE.Vector3(0, 12, 22), 0x52ff91, 1.3, 0.7);
      spawnFloatingPopup(new THREE.Vector3(0, 15, 22), this.camera, '+1,800 HP REPAIRED!', 'dmg-heal');
      this.ui.showComms('assets/kenji_ready.jpg', 'KENJI TACHIBANA', 'Super Alloy Patch sealed the hull! Still plenty of fight left!');
    } else if (item.id === 'radar') {
      this.player.radarLocked = true;
      grantOneMore = true;
      this.vfx.spawnStarFlash(new THREE.Vector3(0, 13, -24), 0xffd740, 1.5, 0.75);
      spawnFloatingPopup(new THREE.Vector3(0, 16, -24), this.camera, 'TARGET LOCKED! CRIT READY!', 'dmg-weak');
      this.ui.showComms('assets/hayakawa.jpg', 'DR. HAYAKAWA', 'Recon Radar locked onto Galgora-X! Fire immediately — 1 MORE turn!');
    }

    this.ui.updateBattleHUD(this.getHUDState());
    await this._wait(1050);

    if (grantOneMore) {
      this._beginPlayerTurn(true);
    } else {
      await this._executeEnemyTurn();
    }
  }

  async performGuard() {
    if (this.state !== 'player_menu') return;
    this.state = 'animating';
    this.ui.setBattleMenuOpen(false);
    audio.playParryClang();

    this.player.guarding = true;
    this.player.en = Math.min(this.player.maxEn, this.player.en + 25);
    this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + 12);
    this.vyber.barrier.visible = true;
    this.vyber.leftArm.shoulder.rotation.set(-1.1, 0.5, 0.4);
    this.vyber.rightArm.shoulder.rotation.set(-1.1, -0.5, -0.4);

    spawnFloatingPopup(new THREE.Vector3(0, 15, 22), this.camera, 'PHOTON GUARD! +25 EN', 'dmg-buff');
    this.ui.updateBattleHUD(this.getHUDState());
    await this._wait(750);
    await this._executeEnemyTurn();
  }

  // ============================================================
  // CHOREOGRAPHED 3D SUPER ROBOT WEAPON ANIMATIONS!
  // ============================================================
  async _animKnuckleRocket() {
    this.camMode = 'action';
    this.camTargetPos.set(11, 12, 34);
    this.camTargetLook.set(0, 12, 10);
    this.camLerpSpeed = 6.0;

    // Raise right arm straight forward at Galgora-X!
    this.vyber.rightArm.shoulder.rotation.set(-Math.PI / 2, 0, 0);
    this.vyber.rightArm.elbow.rotation.set(0, 0, 0);
    this.vyber.rightArm.rocketFlame.visible = true;
    await this._wait(260);

    // Launch forearm straight down the plaza!
    audio.playRocketPunch();
    this.speedlines.setLines(0.75, '#ffbe55', 'radial');
    this.camTargetPos.set(18, 12, 0);
    this.camTargetLook.set(0, 12, -24);

    const qtePromise = this._runTimingPrompt({
      label: 'CRITICAL SYNC! PRESS [SPACE] AT IMPACT!',
      duration: 920,
      sweetStart: 0.55,
      sweetEnd: 0.86,
      mode: 'crit',
    });

    // Rocket forearm flies in local -Y direction (which points at Galgora-X when shoulder.x = -PI/2!)
    const start = performance.now();
    while (performance.now() - start < 720) {
      const p = Math.min(1, (performance.now() - start) / 720);
      this.vyber.rightArm.forearmGroup.position.y = -p * 42;
      this.vyber.rightArm.forearmGroup.rotation.y = p * 18;
      await this._wait(16);
    }

    const qteGrade = await qtePromise;
    this.vfx.spawnExplosion(new THREE.Vector3(0, 12, -22), 2.1);

    // Boomerang return back to elbow!
    const retStart = performance.now();
    while (performance.now() - retStart < 420) {
      const p = Math.min(1, (performance.now() - retStart) / 420);
      this.vyber.rightArm.forearmGroup.position.y = -(1 - p) * 42;
      await this._wait(16);
    }
    this.vyber.rightArm.forearmGroup.position.set(0, 0, 0);
    this.vyber.rightArm.forearmGroup.rotation.set(0, 0, 0);
    this.vyber.rightArm.rocketFlame.visible = false;
    this.speedlines.setLines(0);
    return qteGrade;
  }

  async _animPhotonCyclone() {
    this.camMode = 'action';
    this.camTargetPos.set(-14, 13, 35);
    this.camTargetLook.set(0, 12.5, 16);
    this.camLerpSpeed = 5.5;

    // Classic Mazinger Breast Fire stance — arms thrown wide, chest V-plates blazing!
    this.vyber.leftArm.shoulder.rotation.set(0.15, 0, -1.15);
    this.vyber.rightArm.shoulder.rotation.set(0.15, 0, 1.15);
    this.vyber.torso.rotation.x = -0.18;
    this.vyber.setWingsSpread(1.0);

    for (let i = 0; i < 12; i++) {
      this.vyber.setChestGlow(i / 11);
      await this._wait(28);
    }

    const qtePromise = this._runTimingPrompt({
      label: 'OVERDRIVE CYCLONE! PRESS [SPACE]!',
      duration: 950,
      sweetStart: 0.52,
      sweetEnd: 0.84,
      mode: 'crit',
    });

    // Unleash massive blazing twin-beam from chest V-plates!
    audio.playBeamFire(false);
    this.speedlines.setLines(0.88, '#ff7722', 'radial');
    this.shake = 0.72;
    this.camTargetPos.set(22, 14, 4);
    this.camTargetLook.set(0, 12, -20);

    this.vfx.spawnBeam(new THREE.Vector3(-1.3, 12.6, 20), new THREE.Vector3(-0.8, 12, -23), {
      color: 0xff5511,
      coreColor: 0xfff3b0,
      radius: 1.5,
      duration: 1.05,
    });
    this.vfx.spawnBeam(new THREE.Vector3(1.3, 12.6, 20), new THREE.Vector3(0.8, 12, -23), {
      color: 0xff8811,
      coreColor: 0xffffff,
      radius: 1.5,
      duration: 1.05,
    });

    await this._wait(420);
    this.vfx.spawnExplosion(new THREE.Vector3(0, 12, -22), 2.3, [0xffffff, 0xffcc33, 0xff3b22, 0x2c1a24]);

    const qteGrade = await qtePromise;
    this.vyber.setChestGlow(0);
    this.speedlines.setLines(0);
    return qteGrade;
  }

  async _animVyberLancer() {
    this.camMode = 'action';
    this.vyber.lancer.visible = true;
    this.vyber.setWingsSpread(1.0);
    this.vyber.rightArm.shoulder.rotation.set(-0.8, 0, 0.9);
    this.camTargetPos.set(16, 13, 30);
    this.camTargetLook.set(0, 12, 16);
    this.camLerpSpeed = 6.5;

    audio.playActivateShing();
    this.vfx.spawnStarFlash(new THREE.Vector3(-3, 13, 21), 0x45f2ff, 1.1, 0.45);
    await this._wait(360);

    const qtePromise = this._runTimingPrompt({
      label: 'X-SLASH SYNC! PRESS [SPACE]!',
      duration: 950,
      sweetStart: 0.54,
      sweetEnd: 0.85,
      mode: 'crit',
    });

    // Rocket dash right past Galgora-X with twin blazing cyan X-slashes!
    audio.playJetLaunch();
    this.speedlines.setLines(0.92, '#45f2ff', 'horizontal');
    this.camTargetPos.set(24, 14, -10);
    this.camTargetLook.set(0, 12, -24);

    await this._lerpVec(this.vyber.root.position, new THREE.Vector3(0, 2.5, -13), 380);
    audio.playSlash();
    this.vyber.rightArm.shoulder.rotation.set(-2.1, 0.5, -0.8);
    this.vfx.spawnSlashArc(new THREE.Vector3(0, 12.5, -21), 0x45f2ff, 0.65, 0.5);
    this.speedlines.triggerFlash('#c4fbff', 0.45);

    await this._wait(220);
    audio.playSlash();
    this.vyber.rightArm.shoulder.rotation.set(-0.3, -0.5, 1.1);
    this.vfx.spawnSlashArc(new THREE.Vector3(0, 12.5, -21), 0xffe44d, -0.65, 0.5);
    this.vfx.spawnExplosion(new THREE.Vector3(0, 12.5, -23), 2.0, [0xffffff, 0x45f2ff, 0xffd740, 0x1d2336]);

    const qteGrade = await qtePromise;
    await this._lerpVec(this.vyber.root.position, new THREE.Vector3(0, 0, 22), 460);
    this.vyber.lancer.visible = false;
    this.speedlines.setLines(0);
    return qteGrade;
  }

  async _animThunderCrest() {
    this.camMode = 'action';
    this.camTargetPos.set(8, 17, 32);
    this.camTargetLook.set(0, 15.5, 22);
    this.camLerpSpeed = 6.0;

    // Horns crackle with golden storm voltage!
    this.vfx.spawnStarFlash(new THREE.Vector3(0, 16.5, 21.5), 0xffe44d, 1.25, 0.55);
    audio.playThunder();
    await this._wait(350);

    const qtePromise = this._runTimingPrompt({
      label: 'HIGH VOLTAGE SURGE! PRESS [SPACE]!',
      duration: 920,
      sweetStart: 0.52,
      sweetEnd: 0.85,
      mode: 'crit',
    });

    this.camTargetPos.set(22, 16, -2);
    this.camTargetLook.set(0, 13, -22);
    this.speedlines.setLines(0.85, '#ffe44d', 'radial');
    this.shake = 0.68;

    const from = new THREE.Vector3(0, 16.5, 20.5);
    const to = new THREE.Vector3(0, 13.5, -23);
    this.vfx.spawnLightning(from, to, 0xffe44d, 0.85);
    await this._wait(180);
    this.vfx.spawnLightning(from, to, 0x45f2ff, 0.72);
    this.vfx.spawnExplosion(to, 2.0, [0xffffff, 0xffe44d, 0x45f2ff, 0x1e2235]);

    const qteGrade = await qtePromise;
    this.speedlines.setLines(0);
    return qteGrade;
  }

  async _animNovaFinalizer() {
    this.camMode = 'action';
    this.vyber.setWingsSpread(1.0);
    this.vyber.leftArm.shoulder.rotation.set(-0.3, 0, -1.25);
    this.vyber.rightArm.shoulder.rotation.set(-0.3, 0, 1.25);

    // Dramatic heroic orbital sweep around Vyber 5 gathering photonic storm!
    this.camTargetPos.set(-15, 11, 36);
    this.camTargetLook.set(0, 13, 22);
    this.camLerpSpeed = 4.5;
    this.speedlines.setLines(0.95, '#ffd740', 'radial');
    audio.playActivateShing();

    for (let i = 0; i < 16; i++) {
      this.vyber.setChestGlow((i / 15) * 1.4);
      if (i % 4 === 0) {
        this.vfx.spawnStarFlash(new THREE.Vector3(0, 13.5, 20.2), 0xffe44d, 1.4 + i * 0.08, 0.45);
      }
      await this._wait(40);
    }

    const qtePromise = this._runTimingPrompt({
      label: 'FULL POWER NOVA FINALIZER!! PRESS [SPACE]!',
      duration: 1050,
      sweetStart: 0.48,
      sweetEnd: 0.86,
      mode: 'crit',
    });

    // Colossal Multi-Layered Prism Beam engulfs Galgora-X!
    audio.playBeamFire(true);
    this.speedlines.triggerFlash('#ffffff', 0.85);
    this.shake = 1.35;
    this.camTargetPos.set(30, 17, 2);
    this.camTargetLook.set(0, 12, -22);

    this.vfx.spawnBeam(new THREE.Vector3(0, 13, 19.5), new THREE.Vector3(0, 12.5, -24), {
      color: 0xffd700,
      coreColor: 0xffffff,
      radius: 3.8,
      duration: 1.7,
    });
    this.vfx.spawnBeam(new THREE.Vector3(0, 13, 19.5), new THREE.Vector3(0, 12.5, -24), {
      color: 0xff2a55,
      coreColor: 0x45f2ff,
      radius: 5.2,
      duration: 1.45,
    });

    for (let b = 0; b < 4; b++) {
      await this._wait(220);
      this.vfx.spawnExplosion(
        new THREE.Vector3((Math.random() - 0.5) * 6, 10 + Math.random() * 6, -22),
        2.6,
        [0xffffff, 0xffe44d, 0xff2a55, 0x26152b]
      );
      audio.playExplosion(b === 3);
    }

    const qteGrade = await qtePromise;
    this.vyber.setChestGlow(0);
    this.speedlines.setLines(0);
    return qteGrade;
  }

  async _hitBossFeedback(worldPos, dmg, { crit = false, weak = false, massive = false, extraLabel = null } = {}) {
    audio.playExplosion(massive);
    this.shake = Math.max(this.shake, massive ? 1.4 : crit ? 0.95 : 0.6);

    // Classic 1978 anime white-silhouette impact flash frames!
    setHierarchyFlash(this.boss.root, 1.0);
    this.boss.torso.rotation.x = -0.35;
    this.speedlines.triggerFlash(massive ? '#fff6bd' : '#ffffff', massive ? 0.72 : 0.35);

    const dmgClass = massive || crit ? 'dmg-crit' : weak ? 'dmg-weak' : 'dmg-normal';
    const prefix = massive ? 'NOVA!! ' : crit ? 'CRIT!! ' : weak ? 'WEAK! ' : '';
    spawnFloatingPopup(worldPos, this.camera, `${prefix}${dmg.toLocaleString()}`, dmgClass);

    if (extraLabel) {
      setTimeout(() => {
        spawnFloatingPopup(worldPos.clone().add(new THREE.Vector3(0, 3.8, 0)), this.camera, extraLabel, 'dmg-weak');
      }, 220);
    }

    await this._wait(140);
    setHierarchyFlash(this.boss.root, 0.0);
    await this._wait(120);
    setHierarchyFlash(this.boss.root, 0.75);
    await this._wait(110);
    setHierarchyFlash(this.boss.root, 0.0);
    this.boss.resetPose();
  }

  // ============================================================
  // MID-BATTLE PHASE 2 OVERDRIVE AWAKENING (< 50% BOSS HP!)
  // ============================================================
  async _triggerBossPhase2() {
    this.enemy.phase = 2;
    this.enemy.armorBroken = true;
    this.enemy.charging = true;
    this.boss.setArmorBroken(true);
    this.boss.setOverdrive(true);

    // Swap sunset sky to Crimson-Violet Alien Storm Sky!
    if (this.skyDome && this.skyDome.parent) this.skyDome.parent.remove(this.skyDome);
    this.skyDome = createAnimeSkyDome('storm');
    this.root.add(this.skyDome);
    setSceneCelFog(this.root, 0x992434, 90, 320);

    audio.playBGM('climax');
    this.shake = 1.1;
    this.vfx.spawnExplosion(new THREE.Vector3(0, 12, -24), 2.5, [0xffffff, 0xff2a85, 0x8c1dff, 0x1a0b24]);

    await showAnimeCutIn({
      portrait: 'assets/zargos.jpg',
      title: 'RELEASE OVERDRIVE CORE!!',
      jpTitle: '最終形態・メルトダウン解放！！',
      speaker: 'GENERAL ZARGOS',
      theme: 'villain',
      duration: 1650,
      speedlines: this.speedlines,
    });

    this.ui.showBattleBanner('PHASE 2 — GALGORA-X OVERDRIVE!', '警告！超破壊砲チャージ開始！！');
    this.ui.showComms(
      'assets/hayakawa.jpg',
      'DR. HAYAKAWA',
      'Galgora-X is charging its APOCALYPSE DISINTEGRATOR! Hit it with THUNDER CREST to disrupt the charge, or push SPIRIT to 100% for NOVA FINALIZER!!'
    );
    this.ui.updateBattleHUD(this.getHUDState());
    await this._wait(1200);
  }

  // ============================================================
  // ENEMY TURN + PLAYABLE ACTIVE PARRY & COUNTER-ATTACK!
  // ============================================================
  async _executeEnemyTurn() {
    this.state = 'enemy_turn';
    this.turnCount++;
    this.ui.updateBattleHUD(this.getHUDState());

    // If boss was STUNNED by Thunder Crest, skip its attack!
    if (this.enemy.stunned) {
      this.enemy.stunned = false;
      spawnFloatingPopup(new THREE.Vector3(0, 15, -24), this.camera, 'SYSTEMS STUNNED!', 'dmg-weak');
      this.ui.showComms('assets/kenji_ready.jpg', 'KENJI TACHIBANA', 'Galgora-X is short-circuited! Now is our chance!');
      await this._wait(1050);
      this._beginPlayerTurn(false);
      return;
    }

    // Choose Galgora-X's attack!
    let move;
    if (this.enemy.charging) {
      this.enemy.charging = false;
      move = {
        id: 'apocalypse',
        name: 'APOCALYPSE DISINTEGRATOR!!',
        jpName: '終末崩壊ビーム！！',
        baseDmg: 1550,
      };
    } else if (this.enemy.phase === 2 && this.enemy.turnIndex % 2 === 1) {
      // Telegraph big charge turn!
      this.enemy.charging = true;
      this.enemy.turnIndex++;
      this.camMode = 'action';
      this.camTargetPos.set(-14, 15, -4);
      this.camTargetLook.set(0, 13, -24);
      audio.playKlaxon();
      this.vfx.spawnStarFlash(new THREE.Vector3(0, 12.5, -22), 0xff1e7a, 1.8, 0.9);
      this.ui.showBattleBanner('WARNING: APOCALYPSE BEAM CHARGING!', 'サンダークレストで阻止せよ！！');
      this.ui.showComms('assets/hayakawa.jpg', 'DR. HAYAKAWA', 'Massive energy spike in Galgora-X’s chest core! Use THUNDER CREST right now to disrupt it!');
      this.ui.updateBattleHUD(this.getHUDState());
      await this._wait(1450);
      this._beginPlayerTurn(false);
      return;
    } else if (this.enemy.turnIndex % 2 === 0) {
      move = {
        id: 'mace',
        name: 'GRAVITON MACE CRUSH!!',
        jpName: '重力鉄球クラッシュ！！',
        baseDmg: 960,
      };
    } else {
      move = {
        id: 'eyebeam',
        name: 'PLASMA EYE-BEAM!!',
        jpName: '破壊光線・プラズマアイ！！',
        baseDmg: 1080,
      };
    }
    this.enemy.turnIndex++;

    // Villain Cut-In!
    await showAnimeCutIn({
      portrait: 'assets/zargos.jpg',
      title: move.name,
      jpTitle: move.jpName,
      speaker: 'GENERAL ZARGOS',
      theme: 'villain',
      duration: 1250,
      speedlines: this.speedlines,
    });

    this.camMode = 'action';
    this.camTargetPos.set(-16, 12, 34);
    this.camTargetLook.set(0, 11, 2);
    this.camLerpSpeed = 5.5;

    // Launch Active Defensive Response Prompt (PARRY / PHOTON BARRIER!)
    const parryPromise = this._runTimingPrompt({
      label: 'INCOMING ATTACK!! PRESS [SPACE] TO PARRY / COUNTER!',
      duration: 1180,
      sweetStart: 0.50,
      sweetEnd: 0.84,
      goodStart: 0.25,
      goodEnd: 0.96,
      mode: 'parry',
    });

    // Choreograph Galgora-X's 3D Attack!
    if (move.id === 'mace') {
      await this._lerpVec(this.boss.root.position, new THREE.Vector3(0, 0, 8), 520);
      this.boss.rightArm.rotation.set(-2.3, 0, 0.2);
      await this._wait(350);
      audio.playSlash();
      this.boss.rightArm.rotation.set(0.4, 0, 0.1);
    } else {
      audio.playBeamFire(move.id === 'apocalypse');
      const origin = move.id === 'apocalypse' ? new THREE.Vector3(0, 12.2, -21) : new THREE.Vector3(0, 15.5, -21);
      this.vfx.spawnBeam(origin, new THREE.Vector3(0, 11.5, 21), {
        color: move.id === 'apocalypse' ? 0xff1e7a : 0xc026ff,
        coreColor: 0xffffff,
        radius: move.id === 'apocalypse' ? 2.8 : 1.4,
        duration: 1.05,
      });
      await this._wait(680);
    }

    const parryGrade = await parryPromise;

    // Compute damage reduction & dramatic response!
    let mult = this.player.guarding ? 0.5 : 1.0;
    if (parryGrade === 'perfect') {
      mult *= 0.25;
      this.parryCount++;
    } else if (parryGrade === 'good') {
      mult *= 0.55;
    }

    const dmgTaken = Math.round(move.baseDmg * mult);
    this.player.hp = Math.max(120, this.player.hp - dmgTaken); // Heroic guts survival on final sliver!

    const vyberPos = new THREE.Vector3(0, 12, 22);

    if (parryGrade === 'perfect') {
      // DRAMATIC PERFECT PARRY + IMMEDIATE COUNTER-ATTACK!
      this.vyber.barrier.visible = true;
      audio.playParryClang();
      this.speedlines.triggerFlash('#52f2ff', 0.65);
      this.vfx.spawnStarFlash(new THREE.Vector3(0, 12, 18), 0x45f2ff, 1.7, 0.6);
      spawnFloatingPopup(vyberPos, this.camera, `PERFECT PARRY!! -${dmgTaken}`, 'dmg-parry');
      this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + 25);

      await this._wait(480);

      // Instant Kenji Counter Cut-In & Retaliation Strike!
      await showAnimeCutIn({
        portrait: 'assets/kenji_shout.jpg',
        title: 'COUNTER — NOT ON MY WATCH!!',
        jpTitle: '甘いぞ！カウンター！！',
        speaker: 'KENJI TACHIBANA',
        theme: 'counter',
        duration: 1050,
        speedlines: this.speedlines,
      });

      const counterDmg = 680;
      this.enemy.hp = Math.max(0, this.enemy.hp - counterDmg);
      this.vfx.spawnSlashArc(new THREE.Vector3(0, 12, this.boss.root.position.z + 3), 0xffe44d, 0.5, 0.45);
      await this._hitBossFeedback(
        new THREE.Vector3(0, 13, this.boss.root.position.z),
        counterDmg,
        { crit: true, extraLabel: 'COUNTER!!' }
      );
    } else if (parryGrade === 'good') {
      this.vyber.barrier.visible = true;
      audio.playParryClang();
      this.shake = 0.55;
      this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + 12);
      spawnFloatingPopup(vyberPos, this.camera, `GUARDED! -${dmgTaken}`, 'dmg-buff');
      this.vfx.spawnExplosion(new THREE.Vector3(0, 11.5, 20), 1.2, [0xffffff, 0x45f2ff, 0xffaa33, 0x222638]);
    } else {
      // Dramatic Heavy Hit!
      audio.playExplosion(false);
      this.shake = 1.1;
      setHierarchyFlash(this.vyber.root, 1.0);
      this.vyber.torso.rotation.x = -0.32;
      this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + 14);
      this.vfx.spawnExplosion(new THREE.Vector3(0, 12, 21), 1.9);
      spawnFloatingPopup(vyberPos, this.camera, `-${dmgTaken}`, 'dmg-enemy');
      this.ui.showComms('assets/kenji_brace.jpg', 'KENJI TACHIBANA', 'Ghhk—!! That alien armor hits hard... Vyber 5, hold together!!');
      await this._wait(180);
      setHierarchyFlash(this.vyber.root, 0.0);
    }

    // Return boss back to position if it lunged
    if (move.id === 'mace') {
      await this._lerpVec(this.boss.root.position, new THREE.Vector3(0, 0, -24), 480);
    }
    this.boss.resetPose();
    this.vyber.resetPose();
    this.ui.updateBattleHUD(this.getHUDState());

    if (this.enemy.hp <= 0) {
      await this._playVictorySequence();
      return;
    }

    if (this.enemy.phase === 1 && this.enemy.hp <= this.enemy.maxHp * 0.52) {
      await this._triggerBossPhase2();
      this._beginPlayerTurn(false);
      return;
    }

    await this._wait(480);
    this._beginPlayerTurn(false);
  }

  // ============================================================
  // CLIMACTIC 1978 ANIME VICTORY SEQUENCE!
  // ============================================================
  async _playVictorySequence() {
    this.state = 'victory';
    this.ui.setBattleMenuOpen(false);
    this.camMode = 'action';
    this.camTargetPos.set(22, 13, -6);
    this.camTargetLook.set(0, 11, -24);
    this.camLerpSpeed = 4.0;

    // Villain defeat scream!
    await showAnimeCutIn({
      portrait: 'assets/zargos.jpg',
      title: 'IMPOSSIBLE!! GALGORA-X!!',
      jpTitle: '馬鹿なっ！ガルゴラXがぁぁ！！',
      speaker: 'GENERAL ZARGOS',
      theme: 'villain',
      duration: 1350,
      speedlines: this.speedlines,
    });

    // Multi-Stage Iconic 1978 Super Robot Starburst Chain Explosions!
    for (let i = 0; i < 6; i++) {
      const offset = new THREE.Vector3((Math.random() - 0.5) * 9, 5 + Math.random() * 11, -24 + (Math.random() - 0.5) * 4);
      this.vfx.spawnExplosion(offset, 2.2 + i * 0.35, [0xffffff, 0xffe44d, 0xff2a55, 0x26122b]);
      audio.playExplosion(i >= 4);
      setHierarchyFlash(this.boss.root, i % 2 === 0 ? 1.0 : 0.0);
      this.shake = 1.25;
      this.boss.root.position.y -= 1.2;
      this.boss.root.rotation.z += (i % 2 === 0 ? 0.08 : -0.06);
      await this._wait(260);
    }

    // Final Blinding White-Gold Silhouette Detonation!
    this.speedlines.triggerFlash('#fff9d6', 1.0);
    this.boss.root.visible = false;
    this.vfx.spawnExplosion(new THREE.Vector3(0, 12, -24), 5.2, [0xffffff, 0xffd740, 0xff3b2e, 0x24162b]);

    // Restore warm peaceful Sunset Sky over saved Neo-Tokyo Bay!
    if (this.skyDome && this.skyDome.parent) this.skyDome.parent.remove(this.skyDome);
    this.skyDome = createAnimeSkyDome('sunset');
    this.root.add(this.skyDome);
    setSceneCelFog(this.root, 0xd86b42, 95, 340);

    audio.playBGM('victory');

    // Heroic Sunset Victory Pose!
    this.camMode = 'victory';
    this.vyber.resetPose();
    this.vyber.setWingsSpread(1.0);
    this.vyber.rightArm.shoulder.rotation.set(-0.35, 0, 2.45); // Heroic fist raised to the sky!
    this.vyber.leftArm.shoulder.rotation.set(0.15, 0, -0.35);

    this.ui.showBattleBanner('GALGORA-X DESTROYED!!', '東京湾の平和は守られた！！');
    this.ui.showComms(
      'assets/kenji_ready.jpg',
      'KENJI TACHIBANA',
      'We did it, Dr. Hayakawa! Neo-Tokyo is safe — as long as Vyber 5 stands, the Vega Empire will never win!'
    );

    await this._wait(2500);

    // Compute Episode Rank!
    const score = (this.launchStats?.syncScore || 60) + this.parryCount * 22 + this.critCount * 12 + this.oneMoreCount * 15;
    const rank = score >= 115 ? 'S' : score >= 75 ? 'A' : 'B';

    this.ui.onBattleVictory({
      rank,
      turns: this.turnCount,
      parries: this.parryCount,
      crits: this.critCount,
      oneMores: this.oneMoreCount,
      syncScore: this.launchStats?.syncScore || 60,
    });
  }

  _lerpVec(vec, target, ms) {
    return new Promise((resolve) => {
      const startVec = vec.clone();
      const t0 = performance.now();
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / ms);
        const ease = 1 - Math.pow(1 - p, 3);
        vec.lerpVectors(startVec, target, ease);
        if (p < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  // ============================================================
  // PER-FRAME BATTLE UPDATE (Smooth Persona-5 Camera + Animations)
  // ============================================================
  update(dt) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);

    if (this.city) this.city.animate(this.time);
    if (this.vyber && this.state !== 'animating') {
      this.vyber.animateIdle(this.time);
    }
    if (this.boss && this.boss.root.visible) {
      this.boss.animateIdle(this.time, this.enemy.phase === 2 || this.enemy.charging);
    }

    // Dynamic Persona-5-Style Combat Cameras!
    if (this.camMode === 'menu') {
      const sway = Math.sin(this.time * 0.55) * 4.5;
      this.camTargetPos.set(16.5 + sway, 10.5 + Math.cos(this.time * 0.4) * 1.2, 41.5);
      this.camTargetLook.set(-1.5, 11.2, -14);
    } else if (this.camMode === 'weapons') {
      // Snappy tighter low-angle hero close-up when browsing Weapons!
      this.camTargetPos.set(12.2 + Math.sin(this.time * 0.9) * 1.8, 9.2, 34.5);
      this.camTargetLook.set(-1.2, 12.2, 2);
    } else if (this.camMode === 'victory') {
      const orbit = this.time * 0.35;
      this.camTargetPos.set(Math.sin(orbit) * 24, 9.5, 22 + Math.cos(orbit) * 24);
      this.camTargetLook.set(0, 12.5, 22);
    }

    const shakeOffset = new THREE.Vector3(
      (Math.random() - 0.5) * this.shake,
      (Math.random() - 0.5) * this.shake,
      (Math.random() - 0.5) * this.shake * 0.4
    );

    this.camera.position.lerp(this.camTargetPos, Math.min(1, dt * this.camLerpSpeed));
    this.camera.position.add(shakeOffset);
    this.camera.lookAt(this.camTargetLook);

    this.vfx.update(dt, this.camera);
  }
}
