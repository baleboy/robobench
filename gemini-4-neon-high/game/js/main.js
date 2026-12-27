// VYBER 5 — Main Entry Point, Episode State Machine & Persona-5-Meets-1978-Anime UI Controller
import * as THREE from '../vendor/three.module.js';
import { audio } from './audio.js';
import { SpeedlinesOverlay, VFX3D } from './vfx.js';
import { LaunchSequence } from './launch.js';
import { BattleEngine, WEAPONS } from './battle.js';

// ============================================================
// THREE.JS RENDERER & ANIME VIEWPORT SETUP
// ============================================================
const canvas3D = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas: canvas3D, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.2, 900);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const speedlines = new SpeedlinesOverlay(document.getElementById('speedlines-canvas'));
const vfx = new VFX3D(scene);

// ============================================================
// GAME STATE & CONTROLLERS
// ============================================================
let mode = 'title'; // 'title' | 'launch' | 'battle' | 'outro'
let launchSeq = null;
let battle = null;
let commsTimeout = null;
let bannerTimeout = null;
let activeSubmenu = null; // null | 'weapons' | 'tactics'

// DOM references
const $ = (id) => document.getElementById(id);

const screens = {
  title: $('title-screen'),
  launchHud: $('launch-hud'),
  battleHud: $('battle-hud'),
  outro: $('outro-screen'),
};

function showScreen(active) {
  Object.entries(screens).forEach(([k, el]) => {
    if (!el) return;
    el.classList.toggle('hidden', k !== active);
  });
}

// ============================================================
// ANIME RADIO COMMS & DRAMATIC BANNER HELPERS
// ============================================================
function showComms(portraitSrc, speaker, text, duration = 6200) {
  const box = $('comms-box');
  $('comms-portrait').src = portraitSrc;
  $('comms-speaker').textContent = speaker;
  $('comms-text').textContent = text;
  box.classList.add('visible');
  clearTimeout(commsTimeout);
  commsTimeout = setTimeout(() => box.classList.remove('visible'), duration);
}

function hideComms() {
  clearTimeout(commsTimeout);
  $('comms-box').classList.remove('visible');
}

function showBattleBanner(enText, jpText, duration = 2200) {
  const b = $('battle-banner');
  $('banner-en').textContent = enText;
  $('banner-jp').textContent = jpText;
  b.classList.add('active');
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => b.classList.remove('active'), duration);
}

// ============================================================
// LAUNCH SEQUENCE UI CALLBACKS
// ============================================================
const launchUI = {
  showLaunchHUD({ phaseTag, title, controls, sync, progress }) {
    showScreen('launchHud');
    $('launch-phase-tag').textContent = phaseTag;
    $('launch-title').textContent = title;
    const ctrl = $('launch-controls');
    ctrl.textContent = controls;
    ctrl.classList.toggle('hidden', !controls);
    $('launch-sync-val').textContent = `${Math.round(sync)}%`;
    $('launch-progress-fill').style.width = `${Math.round(progress * 100)}%`;
  },
  hideLaunchHUD() {
    screens.launchHud.classList.add('hidden');
    $('launch-prompt-bar').classList.add('hidden');
    $('docking-reticle').classList.add('hidden');
  },
  updateLaunchSync(val) {
    $('launch-sync-val').textContent = `${val}%`;
    const badge = $('launch-sync-badge');
    badge.classList.remove('pop');
    void badge.offsetWidth;
    badge.classList.add('pop');
  },
  updateLaunchProgress(p) {
    $('launch-progress-fill').style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
  },
  showPromptBar(text, meterValue = 0) {
    const bar = $('launch-prompt-bar');
    bar.classList.remove('hidden');
    $('launch-prompt-text').textContent = text;
    $('launch-meter-fill').style.width = `${Math.round(meterValue * 100)}%`;
  },
  hidePromptBar() {
    $('launch-prompt-bar').classList.add('hidden');
  },
  showDockingReticle(show) {
    $('docking-reticle').classList.toggle('hidden', !show);
  },
  updateDockingReticle(nx, ny, aligned) {
    const cursor = $('dock-cursor');
    const ring = $('dock-ring');
    cursor.style.transform = `translate(${nx * 88}px, ${ny * 64}px)`;
    ring.classList.toggle('aligned', aligned);
    $('dock-status').textContent = aligned ? 'LOCK READY! [SPACE]' : 'ALIGNING CROWN...';
  },
  showComms,
  onLaunchComplete(stats) {
    if (launchSeq) {
      launchSeq.cleanup();
      launchSeq = null;
    }
    startBattle(stats);
  },
};

// ============================================================
// BATTLE UI CALLBACKS & PERSONA-5-STYLE ACTION MENU
// ============================================================
const battleUI = {
  showBattleHUD(state) {
    showScreen('battleHud');
    battleUI.updateBattleHUD(state);
  },
  hideBattleHUD() {
    screens.battleHud.classList.add('hidden');
    $('qte-overlay').classList.add('hidden');
  },
  updateBattleHUD(state) {
    const { player, enemy, turnCount } = state;

    // Boss HP & Phase Status
    const bossPct = Math.max(0, (enemy.hp / enemy.maxHp) * 100);
    $('boss-hp-fill').style.width = `${bossPct}%`;
    $('boss-hp-text').textContent = `${enemy.hp.toLocaleString()} / ${enemy.maxHp.toLocaleString()}`;
    $('boss-phase-badge').textContent = enemy.phase === 2 ? 'PHASE 2 — OVERDRIVE!!' : 'PHASE 1 — VEGA ARMOR';
    $('boss-phase-badge').classList.toggle('overdrive', enemy.phase === 2);

    const statusTags = [];
    if (!enemy.armorBroken && enemy.phase === 1) statusTags.push('ARMORED (WEAK: IMPACT)');
    if (enemy.armorBroken) statusTags.push('ARMOR BROKEN (WEAK: SLASH/THERMAL)');
    if (enemy.charging) statusTags.push('⚠ CHARGING APOCALYPSE (USE THUNDER CREST!)');
    if (enemy.stunned) statusTags.push('⚡ STUNNED');
    if (player.radarLocked) statusTags.push('🎯 RADAR LOCKED');
    $('boss-status-line').textContent = statusTags.join('  •  ');

    // Player Vyber 5 HP / EN / SPIRIT
    $('player-hp-fill').style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    $('player-hp-text').textContent = `${player.hp.toLocaleString()} / ${player.maxHp.toLocaleString()}`;

    $('player-en-fill').style.width = `${Math.max(0, (player.en / player.maxEn) * 100)}%`;
    $('player-en-text').textContent = `${player.en} / ${player.maxEn}`;

    $('player-spirit-fill').style.width = `${Math.max(0, (player.spirit / player.maxSpirit) * 100)}%`;
    $('player-spirit-text').textContent = `${player.spirit}%`;
    $('player-spirit-box').classList.toggle('max-spirit', player.spirit >= 100);
    $('turn-counter').textContent = `TURN ${turnCount}`;

    // Rebuild submenus cleanly
    renderWeaponsMenu(player);
    renderTacticsMenu(player);
  },
  setBattleMenuOpen(open, isOneMore = false) {
    const menu = $('battle-command-deck');
    menu.classList.toggle('hidden', !open);
    $('one-more-badge').classList.toggle('hidden', !isOneMore);
    if (open) {
      closeSubmenus();
    }
  },
  showQTE(label, mode, sweetStart, sweetEnd) {
    const ov = $('qte-overlay');
    ov.className = `qte-overlay qte-${mode}`;
    $('qte-label').textContent = label;
    const zone = $('qte-sweet-zone');
    zone.style.left = `${sweetStart * 100}%`;
    zone.style.width = `${(sweetEnd - sweetStart) * 100}%`;
    $('qte-needle').style.left = '0%';
  },
  updateQTE(p) {
    $('qte-needle').style.left = `${Math.min(100, p * 100)}%`;
  },
  hideQTE() {
    $('qte-overlay').classList.add('hidden');
  },
  showComms,
  showBattleBanner,
  onBattleVictory(summary) {
    mode = 'outro';
    hideComms();
    screens.battleHud.classList.add('hidden');
    $('outro-rank').textContent = summary.rank;
    $('outro-sync').textContent = `${summary.syncScore}%`;
    $('outro-turns').textContent = summary.turns;
    $('outro-parries').textContent = summary.parries;
    $('outro-crits').textContent = summary.crits;
    showScreen('outro');
  },
};

function closeSubmenus() {
  activeSubmenu = null;
  $('weapons-panel').classList.add('hidden');
  $('tactics-panel').classList.add('hidden');
  if (battle) battle.setMenuFocus('menu');
}

function renderWeaponsMenu(player) {
  const list = $('weapons-list');
  list.innerHTML = '';
  WEAPONS.forEach((w) => {
    const isUltimate = Boolean(w.requiresSpirit);
    const locked = isUltimate ? player.spirit < w.requiresSpirit : player.en < w.enCost;
    const btn = document.createElement('button');
    btn.className = `weapon-card battle-menu-btn ${isUltimate ? 'ultimate-card' : ''} ${locked ? 'disabled' : ''}`;
    btn.disabled = locked;
    btn.dataset.weapon = w.id;
    btn.innerHTML = `
      <div class="weapon-card-top">
        <span class="weapon-name">${w.name}</span>
        <span class="weapon-type" style="background:${w.accent}">${w.type}</span>
      </div>
      <div class="weapon-jp">${w.jpName}</div>
      <div class="weapon-desc">${w.desc}</div>
      <div class="weapon-cost">${
        isUltimate
          ? player.spirit >= 100
            ? '★ READY — 100% SPIRIT ★'
            : `NEEDS 100% SPIRIT (${player.spirit}%)`
          : `COST: ${w.enCost} EN`
      }</div>
    `;
    btn.addEventListener('mouseenter', () => audio.playUIHover());
    btn.addEventListener('click', () => {
      if (battle) battle.performWeapon(w.id);
    });
    list.appendChild(btn);
  });
}

function renderTacticsMenu(player) {
  const list = $('tactics-list');
  list.innerHTML = '';
  player.items.forEach((it) => {
    const btn = document.createElement('button');
    btn.className = `weapon-card battle-menu-btn ${it.uses <= 0 ? 'disabled' : ''}`;
    btn.disabled = it.uses <= 0;
    btn.dataset.item = it.id;
    btn.innerHTML = `
      <div class="weapon-card-top">
        <span class="weapon-name">${it.name}</span>
        <span class="weapon-type" style="background:#1fb57a">x${it.uses}</span>
      </div>
      <div class="weapon-jp">${it.tag}</div>
      <div class="weapon-desc">${it.desc}</div>
    `;
    btn.addEventListener('mouseenter', () => audio.playUIHover());
    btn.addEventListener('click', () => {
      if (battle) battle.performTactic(it.id);
    });
    list.appendChild(btn);
  });
}

// Wire Battle Command Deck Buttons
$('cmd-weapons').addEventListener('click', () => {
  audio.playUIConfirm();
  if (activeSubmenu === 'weapons') {
    closeSubmenus();
  } else {
    activeSubmenu = 'weapons';
    $('weapons-panel').classList.remove('hidden');
    $('tactics-panel').classList.add('hidden');
    if (battle) battle.setMenuFocus('weapons');
  }
});

$('cmd-strike').addEventListener('click', () => {
  closeSubmenus();
  if (battle) battle.performStrike();
});

$('cmd-tactics').addEventListener('click', () => {
  audio.playUIConfirm();
  if (activeSubmenu === 'tactics') {
    closeSubmenus();
  } else {
    activeSubmenu = 'tactics';
    $('tactics-panel').classList.remove('hidden');
    $('weapons-panel').classList.add('hidden');
    if (battle) battle.setMenuFocus('menu');
  }
});

$('cmd-guard').addEventListener('click', () => {
  closeSubmenus();
  if (battle) battle.performGuard();
});

document.querySelectorAll('.cmd-btn').forEach((b) => {
  b.addEventListener('mouseenter', () => audio.playUIHover());
});

// Keyboard shortcuts for snappy Persona-5-style combat!
window.addEventListener('keydown', (e) => {
  if (mode === 'battle' && battle && battle.state === 'player_menu') {
    if (e.code === 'KeyW') $('cmd-weapons').click();
    else if (e.code === 'KeyA') $('cmd-strike').click();
    else if (e.code === 'KeyS') $('cmd-tactics').click();
    else if (e.code === 'KeyD') $('cmd-guard').click();
    else if (e.code === 'Escape') closeSubmenus();
  }
});

// ============================================================
// EPISODE FLOW CONTROLS
// ============================================================
function startLaunch() {
  audio.init();
  audio.playUIConfirm();
  if (battle) {
    battle.cleanup();
    battle = null;
  }
  if (launchSeq) {
    launchSeq.cleanup();
    launchSeq = null;
  }
  hideComms();
  mode = 'launch';
  launchSeq = new LaunchSequence(scene, camera, vfx, speedlines, launchUI);
  launchSeq.start();
}

function startBattle(launchStats) {
  mode = 'battle';
  battle = new BattleEngine(scene, camera, vfx, speedlines, battleUI);
  battle.start(launchStats);
}

$('btn-start-sortie').addEventListener('click', () => startLaunch());
$('btn-replay').addEventListener('click', () => {
  if (battle) {
    battle.cleanup();
    battle = null;
  }
  showScreen('title');
  mode = 'title';
  audio.stopBGM();
});

$('btn-mute').addEventListener('click', () => {
  audio.init();
  const muted = audio.toggleMute();
  $('btn-mute').textContent = muted ? '🔇 SOUND OFF' : '🔊 SOUND ON';
});

// Expose debug/testing hooks cleanly on window for verification without altering gameplay
window.__vyber = {
  getMode: () => mode,
  getLaunchStage: () => (launchSeq ? launchSeq.stage : null),
  getBattleState: () => (battle ? battle.getHUDState() : null),
};

// ============================================================
// MAIN RENDER LOOP
// ============================================================
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (mode === 'launch' && launchSeq) {
    launchSeq.update(dt);
    renderer.render(scene, camera);
  } else if ((mode === 'battle' || mode === 'outro') && battle) {
    battle.update(dt);
    renderer.render(scene, camera);
  }

  speedlines.update(dt, now / 1000);
}

showScreen('title');
requestAnimationFrame(animate);
