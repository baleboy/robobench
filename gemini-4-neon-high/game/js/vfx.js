// VYBER 5 — 3D Anime VFX, 2D Speedlines Overlay, Screen Shake & Pilot Cut-In Controller
import * as THREE from '../vendor/three.module.js';
import { audio } from './audio.js';

// ============================================================
// 1. 2D ANIME SPEEDLINES & IMPACT OVERLAY CANVAS
// ============================================================
export class SpeedlinesOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.intensity = 0; // 0..1
    this.color = '#ffffff';
    this.mode = 'radial'; // 'radial' | 'horizontal'
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  setLines(intensity, color = '#fff7d6', mode = 'radial') {
    this.intensity = intensity;
    this.color = color;
    this.mode = mode;
  }

  triggerFlash(color = '#ffffff', alpha = 0.85) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  update(dt, time) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Classic 1978 anime speedlines (集中線 / shuchusen)
    if (this.intensity > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, this.intensity * 0.72);
      ctx.strokeStyle = this.color;
      ctx.fillStyle = this.color;

      // Stepped 15fps cel animation jitter for authentic hand-drawn feel!
      const celSeed = Math.floor(time * 16);

      if (this.mode === 'radial') {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const outerR = Math.hypot(w, h) * 0.65;
        const innerR = Math.min(w, h) * (0.36 - this.intensity * 0.1);
        const lineCount = Math.floor(42 + this.intensity * 36);

        for (let i = 0; i < lineCount; i++) {
          const hash = Math.sin(i * 12.9898 + celSeed * 78.233) * 43758.5453;
          const rand = hash - Math.floor(hash);
          const angle = (i / lineCount) * Math.PI * 2 + (rand - 0.5) * 0.08;
          const startR = innerR + rand * 120;
          const thick = 0.004 + (rand > 0.72 ? 0.014 : 0.005) * this.intensity;

          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * startR, cy + Math.sin(angle) * startR);
          ctx.lineTo(cx + Math.cos(angle - thick) * outerR, cy + Math.sin(angle - thick) * outerR);
          ctx.lineTo(cx + Math.cos(angle + thick) * outerR, cy + Math.sin(angle + thick) * outerR);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // Horizontal high-speed manga streaks
        const count = Math.floor(28 + this.intensity * 26);
        for (let i = 0; i < count; i++) {
          const hash = Math.sin(i * 45.12 + celSeed * 19.3) * 19283.1;
          const r = hash - Math.floor(hash);
          const y = r * h;
          const len = w * (0.25 + r * 0.45);
          const x = ((celSeed * 140 + i * 213) % (w + len)) - len;
          ctx.lineWidth = 1.5 + (i % 4) * 1.4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + len, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Impact / Activation Screen Flash
    if (this.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.flashAlpha);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.6);
    }
  }
}

// ============================================================
// 2. ANIMATED PILOT WEAPON CALL-OUT CUT-IN CONTROLLER
// ============================================================
export function showAnimeCutIn({
  portrait = 'assets/kenji_shout.jpg',
  title = 'PHOTON CYCLONE!!',
  jpTitle = '光子サイクロン！！',
  speaker = 'KENJI TACHIBANA',
  theme = 'hero', // 'hero' | 'ultimate' | 'villain' | 'counter'
  duration = 1550,
  speedlines = null,
}) {
  return new Promise((resolve) => {
    const el = document.getElementById('cutin-overlay');
    const img = document.getElementById('cutin-img');
    const titleEl = document.getElementById('cutin-title');
    const jpEl = document.getElementById('cutin-jp');
    const speakerEl = document.getElementById('cutin-speaker');

    el.className = `cutin-overlay active theme-${theme}`;
    img.src = portrait;
    titleEl.textContent = title;
    jpEl.textContent = jpTitle;
    speakerEl.textContent = speaker;

    audio.playCutInShout(theme === 'villain');
    if (speedlines) {
      const lineCol =
        theme === 'villain' ? '#ff2a85' : theme === 'ultimate' ? '#ffe047' : '#ffffff';
      speedlines.setLines(0.95, lineCol, 'radial');
      speedlines.triggerFlash(theme === 'villain' ? '#ff2266' : '#fff8d6', 0.55);
    }

    setTimeout(() => {
      el.classList.remove('active');
      if (speedlines) speedlines.setLines(0);
      resolve();
    }, duration);
  });
}

// ============================================================
// 3. 3D CEL-SHADED PARTICLE, BEAM & EXPLOSION MANAGER
// ============================================================
export class VFX3D {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
  }

  clear() {
    this.items.forEach((it) => {
      if (it.mesh && it.mesh.parent) it.mesh.parent.remove(it.mesh);
    });
    this.items = [];
  }

  // Classic 1978 multi-stage cel starburst explosion!
  spawnExplosion(pos, scale = 1.0, colors = [0xffffff, 0xffd740, 0xff3d2e, 0x261a2b]) {
    const group = new THREE.Group();
    group.position.copy(pos);
    this.scene.add(group);

    // Expanding fiery cel spheres
    const coreMat = new THREE.MeshBasicMaterial({ color: colors[0], transparent: true, opacity: 1 });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2 * scale, 1), coreMat);
    group.add(core);

    const ringMat = new THREE.MeshBasicMaterial({
      color: colors[1],
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.5 * scale, 3.2 * scale, 16), ringMat);
    ring.rotation.x = Math.random() * Math.PI;
    ring.rotation.y = Math.random() * Math.PI;
    group.add(ring);

    // Jagged anime spark shards bursting outward
    const shards = [];
    for (let i = 0; i < 14; i++) {
      const sMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? colors[1] : colors[2],
        transparent: true,
        opacity: 1,
      });
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.55 * scale, 0), sMat);
      const dir = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 1.6 - 0.3,
        Math.random() * 2 - 1
      ).normalize();
      group.add(shard);
      shards.push({ mesh: shard, dir, speed: (14 + Math.random() * 18) * scale });
    }

    this.items.push({
      mesh: group,
      age: 0,
      life: 0.78 * Math.min(1.5, Math.sqrt(scale)),
      update(dt, p) {
        // Color shifts white -> gold -> crimson -> smoke (pure 1978 Toei explosion!)
        if (p < 0.22) coreMat.color.setHex(colors[0]);
        else if (p < 0.5) coreMat.color.setHex(colors[1]);
        else if (p < 0.78) coreMat.color.setHex(colors[2]);
        else coreMat.color.setHex(colors[3]);

        const s = 0.6 + Math.sin(p * Math.PI * 0.85) * 2.4;
        core.scale.setScalar(s);
        coreMat.opacity = 1 - Math.pow(p, 2.2);

        ring.scale.setScalar(0.8 + p * 3.6);
        ringMat.opacity = Math.max(0, 1 - p * 1.25);

        shards.forEach((sh) => {
          sh.mesh.position.addScaledVector(sh.dir, sh.speed * dt * (1 - p * 0.5));
          sh.mesh.rotation.x += dt * 9;
          sh.mesh.rotation.z += dt * 7;
          sh.mesh.material.opacity = Math.max(0, 1 - p * 1.15);
          sh.mesh.scale.setScalar(Math.max(0.05, 1 - p));
        });
      },
    });
  }

  // Dramatic Dual-Core Super Robot Beam (Breast Fire / Nova Finalizer / Alien Eye Beam)
  spawnBeam(fromPos, toPos, {
    color = 0xff7722,
    coreColor = 0xffffff,
    radius = 1.6,
    duration = 1.0,
  } = {}) {
    const group = new THREE.Group();
    const dir = new THREE.Vector3().subVectors(toPos, fromPos);
    const len = Math.max(1, dir.length());

    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.82,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: coreColor,
      transparent: true,
      opacity: 1.0,
    });

    const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.25, len, 12, 1, true), outerMat);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.48, radius * 0.58, len, 10), innerMat);

    // Energy rings racing along the beam!
    const rings = [];
    for (let i = 0; i < 6; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: coreColor,
        transparent: true,
        opacity: 0.88,
      });
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.35, radius * 0.16, 6, 14), rMat);
      rMesh.rotation.x = Math.PI / 2;
      group.add(rMesh);
      rings.push({ mesh: rMesh, offset: i / 6 });
    }

    group.add(outer, inner);

    // Orient cylinder from fromPos -> toPos
    const mid = new THREE.Vector3().addVectors(fromPos, toPos).multiplyScalar(0.5);
    group.position.copy(mid);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    this.scene.add(group);

    this.items.push({
      mesh: group,
      age: 0,
      life: duration,
      update(dt, p) {
        const pulse = 0.88 + Math.sin(p * 48) * 0.18;
        const env = p < 0.12 ? p / 0.12 : p > 0.78 ? (1 - p) / 0.22 : 1;
        outer.scale.set(pulse * env, 1, pulse * env);
        inner.scale.set(pulse * env, 1, pulse * env);
        outerMat.opacity = 0.82 * env;
        innerMat.opacity = env;

        rings.forEach((rg) => {
          const t = (rg.offset + p * 3.2) % 1;
          rg.mesh.position.y = (t - 0.5) * len;
          rg.mesh.scale.setScalar((0.9 + Math.sin(t * Math.PI) * 0.45) * env);
        });
      },
    });
  }

  // Crackling 3D Anime Lightning Bolt (THUNDER CREST!)
  spawnLightning(fromPos, toPos, color = 0xffe44d, duration = 0.75) {
    const group = new THREE.Group();
    this.scene.add(group);

    const makeBolt = (col, widthOffset) => {
      const pts = [];
      const steps = 11;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = new THREE.Vector3().lerpVectors(fromPos, toPos, t);
        if (i > 0 && i < steps) {
          p.x += (Math.random() - 0.5) * 4.5 + widthOffset;
          p.y += (Math.random() - 0.5) * 4.5;
          p.z += (Math.random() - 0.5) * 3.2;
        }
        pts.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.36, 5, false);
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1 });
      return new THREE.Mesh(tubeGeo, mat);
    };

    const bolts = [
      makeBolt(0xffffff, 0),
      makeBolt(color, 0.7),
      makeBolt(0x3ae8ff, -0.7),
    ];
    bolts.forEach((b) => group.add(b));

    this.items.push({
      mesh: group,
      age: 0,
      life: duration,
      update(dt, p) {
        const flick = Math.sin(p * 75) > -0.3 ? 1 : 0.25;
        const env = (1 - p) * flick;
        bolts.forEach((b, idx) => {
          b.material.opacity = env;
          b.rotation.z = Math.sin(p * 30 + idx) * 0.08;
        });
      },
    });
  }

  // Sweeping Glowing Crescent Slash Arc (VYBER LANCER!)
  spawnSlashArc(centerPos, color = 0x45f2ff, angleZ = 0.55, duration = 0.45) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const arc = new THREE.Mesh(new THREE.RingGeometry(4.2, 8.8, 18, 1, -0.4, Math.PI * 1.15), mat);
    arc.position.copy(centerPos);
    arc.rotation.z = angleZ;
    arc.rotation.y = 0.3;
    this.scene.add(arc);

    this.items.push({
      mesh: arc,
      age: 0,
      life: duration,
      update(dt, p) {
        arc.scale.setScalar(0.65 + p * 1.45);
        arc.rotation.z = angleZ - p * 1.5;
        mat.opacity = Math.max(0, 1 - p * 1.1);
      },
    });
  }

  // Glowing Starburst Eye Flash ("SHING!")
  spawnStarFlash(worldPos, color = 0xfff078, scale = 1.0, duration = 0.55) {
    const group = new THREE.Group();
    group.position.copy(worldPos);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: THREE.DoubleSide });
    const hBar = new THREE.Mesh(new THREE.PlaneGeometry(10 * scale, 0.65 * scale), mat);
    const vBar = new THREE.Mesh(new THREE.PlaneGeometry(0.65 * scale, 6.5 * scale), mat);
    const core = new THREE.Mesh(new THREE.CircleGeometry(1.1 * scale, 12), mat);
    group.add(hBar, vBar, core);
    this.scene.add(group);

    this.items.push({
      mesh: group,
      age: 0,
      life: duration,
      update(dt, p) {
        const env = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;
        hBar.scale.set(0.3 + env * 1.4, env, 1);
        vBar.scale.set(env, 0.3 + env * 1.4, 1);
        core.scale.setScalar(env * 1.3);
        mat.opacity = Math.max(0, env);
      },
    });
  }

  update(dt, camera) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      const p = Math.min(1, it.age / it.life);
      it.update(dt, p);
      if (it.billboard && camera) it.mesh.lookAt(camera.position);
      if (it.age >= it.life) {
        if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
        this.items.splice(i, 1);
      }
    }
  }
}

// ============================================================
// 4. FLOATING PERSONA-STYLE WORLD-TO-SCREEN DAMAGE POPUPS
// ============================================================
export function spawnFloatingPopup(worldPos, camera, text, styleClass = 'dmg-normal') {
  const layer = document.getElementById('popup-layer');
  if (!layer) return;

  const v = worldPos.clone().project(camera);
  const x = (v.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-v.y * 0.5 + 0.5) * window.innerHeight;

  const el = document.createElement('div');
  el.className = `battle-popup ${styleClass}`;
  el.textContent = text;
  el.style.left = `${Math.max(90, Math.min(window.innerWidth - 90, x))}px`;
  el.style.top = `${Math.max(80, Math.min(window.innerHeight - 100, y))}px`;
  layer.appendChild(el);

  setTimeout(() => el.remove(), 1450);
}
