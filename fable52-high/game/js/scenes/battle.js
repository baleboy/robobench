// The duel: VYBER 5 vs Star-Beast GARGOLA. Turn-based with fully staged attack animations.
import * as THREE from 'three';
import { game } from '../stage.js';
import { ui } from '../ui.js';
import { sfx, music } from '../audio.js';
import { FX, makeBeam, makeFlame, addMat, hdr, FIRE, FIRE_BLUE, DUST, SMOKE } from '../fx.js';
import { makeVyber, makeJet, VP } from '../models/vyber.js';
import { makeGargola, GP } from '../models/gargola.js';
import { makeBattleWorld, wms } from '../world.js';
import { MatSet, G } from '../materials.js';
import { mesh, group, torus, cyl } from '../build.js';
import { input, wait, tween, par, E, clamp, lerp, rand, randS, TAU, DEG } from '../core.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const HX = 45, EX = -45; // robot x positions

export function* battle(opts = {}) {
  const { scene, cam, backdrop, film } = game;
  game.clearScene(); ui.clear();
  // ------------------------------------------------------------ set
  const world = makeBattleWorld(); scene.add(world);
  const V = makeVyber(); scene.add(V.root);
  const jet = makeJet(); jet.fold(1); jet.setFlame(0); V.dock.add(jet); jet.position.set(0, 0, -0.4);
  V.root.position.set(HX, 0, 0); V.root.rotation.y = -Math.PI / 2;
  const En = makeGargola(); scene.add(En.root);
  En.root.position.set(EX, 0, 0); En.root.rotation.y = Math.PI / 2;
  V.rig.set(VP.ready); En.rig.set(GP.stand);
  const shadowMat = wms.paint(0x5a7848, { noiseAmt: 0.2, soft: 0.5 });
  const shadows = group(); scene.add(shadows);
  const shV = mesh(new THREE.CircleGeometry(1, 24), shadowMat, [HX, 0.4, 0], [-90, 0, 0], [13, 9, 1]);
  const shE = mesh(new THREE.CircleGeometry(1, 24), shadowMat, [EX, 0.4, 0], [-90, 0, 0], [15, 12, 1]);
  shadows.add(shV, shE);
  // smoke columns over the wounded city
  const smokeSrc = [[-420, -520], [-560, -380], [-300, -700]];
  let smokeT = 0;
  for (const s of smokeSrc) for (let i = 0; i < 9; i++) FX.puff(V3(s[0] + randS(8), 24, s[1] + randS(8)), rand(16, 24), 8, SMOKE, V3(10, 28, 0), { grow: 0.2, drag: 0.05, rise: 1, age: i * 0.85 });
  // ------------------------------------------------------------ state
  const st = { hp: 6000, hpMax: 6000, en: 150, enMax: 150, sp: clamp(opts.sync ?? 20, 0, 40), ehp: 8000, ehpMax: 8000, barrier: true, stun: 0, turn: 0, etag: 'DARK BARRIER', hintGiven: false, beamSeen: false, finReady: false, eTurn: 0, dmgDealt: 0, dmgTaken: 0, turns: 0 };
  const hud = ui.makeHud({ name: 'VYBER 5', kana: 'ヴァイバー5' }, { name: 'GARGOLA', kana: '宇宙獣ガルゴラ' });
  hud.set(st); hud.show(false);
  let skyK = 0;
  const setSky = (k, storm = 0) => { skyK = k; backdrop.setSky('afternoon', 'sunset', k); if (storm > 0) { G.uTint.value.lerp(new THREE.Color(0x8a86b8), storm); } };
  setSky(0);
  backdrop.mode('sky');

  // idle life
  let tIdle = 0, vIdle = true, eIdle = true, sawSpin = 3;
  const upd = (dt) => {
    tIdle += dt;
    const q = Math.floor(tIdle * 8) / 8;
    if (vIdle) V.rig.joints.hips.position.y = V.rig.restPos.hips.y + Math.sin(q * 2.2) * 0.12;
    if (eIdle) { En.rig.joints.hips.position.y = En.rig.restPos.hips.y + Math.sin(q * 1.7 + 1) * 0.22; En.rig.joints.chest.rotation.z = Math.sin(q * 1.3) * 0.02; }
    if (En.sawDisc.parent === En.saw) En.sawDisc.rotation.x += sawSpin * dt;
    shV.position.x = V.root.position.x; shV.position.z = V.root.position.z; shE.position.x = En.root.position.x; shE.position.z = En.root.position.z;
    const sv = clamp(1 - V.root.position.y / 60, 0.2, 1); shV.scale.set(13 * sv, 9 * sv, 1);
    smokeT -= dt;
    if (smokeT <= 0 && world.visible) { smokeT = 0.22; const s = smokeSrc[(Math.random() * smokeSrc.length) | 0]; FX.puff(V3(s[0] + randS(8), 20 + rand(10), s[1] + randS(8)), rand(16, 24), rand(7, 9), SMOKE, V3(9 + rand(4), 26 + rand(6), 0), { grow: 0.2, drag: 0.05, rise: 1 }); }
  };
  game.updaters.add(upd);

  // ------------------------------------------------------------ helpers
  const bgAbstract = (mode, o) => { world.visible = false; shadows.visible = false; backdrop.mode(mode, o); };
  const bgWorld = () => { world.visible = true; shadows.visible = true; backdrop.mode('sky'); };
  const wp = (obj) => obj.getWorldPosition(new THREE.Vector3());
  const eChest = () => V3(En.root.position.x, 18, En.root.position.z);
  const vChest = () => V3(V.root.position.x, 21, V.root.position.z);
  function* flashModel(ms, dur = 0.3, color = 0xffffff) { ms.uFlashCol.value.set(color); yield* tween(dur, (k) => { ms.uFlash.value = 1 - k; }, E.lin); ms.uFlash.value = 0; }
  const camIdle = (base, look, fov, amp = 4) => { cam.set(base, look, fov); let t = 0; cam.follow = (dt) => { t += dt; cam.pos.set(base[0] + Math.sin(t * 0.25) * amp, base[1] + Math.sin(t * 0.18) * amp * 0.25, base[2]); }; };
  const CAM = {
    wide: () => camIdle([0, 5.5, 128], [0, 17.5, 0], 42, 5),
    shoulder: () => camIdle([96, 31, 50], [-34, 12, -10], 38, 3),
  };
  function hurtEnemy(dmg, o = {}) {
    let d = Math.round(dmg);
    const min = st.ehpMax * 0.06;
    if (!o.final && st.ehp - d < min) d = Math.max(0, Math.round(st.ehp - min));
    st.ehp = Math.max(0, st.ehp - d); st.dmgDealt += d;
    hud.set(st);
    ui.dmg(eChest().add(V3(0, 10, 0)), o.final ? '9999' : d, o.crit ? 'crit' : o.weak ? 'weak' : '', o.label || '');
    game.run(flashModel(En.ms, 0.35));
    setSkyTarget();
    return d;
  }
  function hurtHero(dmg, o = {}) {
    const d = Math.round(dmg);
    st.hp = Math.max(0, st.hp - d); st.dmgTaken += d; st.sp = Math.min(100, st.sp + (o.sp ?? 8));
    hud.set(st);
    ui.dmg(vChest().add(V3(0, 12, 0)), d, 'hero' + (o.weak ? ' weak' : ''), o.label || '');
    game.run(flashModel(V.ms, 0.35, 0xffd0d0));
  }
  let skyTask = null;
  function setSkyTarget() {
    const target = clamp((1 - st.ehp / st.ehpMax) * 0.9, 0, 0.9);
    const from = skyK;
    if (skyTask) skyTask.cancel();
    skyTask = game.run(tween(3, (k) => setSky(lerp(from, target, k))));
  }
  function* reset(dur = 0.4) {
    V.root.position.set(HX, 0, 0); V.root.rotation.set(0, -Math.PI / 2, 0);
    En.root.position.set(EX, 0, 0); En.root.rotation.set(0, Math.PI / 2, 0);
    vIdle = eIdle = true; film.uBars.value = 0;
    bgWorld();
    yield* par(V.rig.to(VP.ready, dur), En.rig.to(st.stun > 0 ? GP.stun : GP.stand, dur));
  }
  function impactAt(pos, size = 7, o = {}) {
    FX.explode(pos, size, o); FX.sparks(pos, 14, size * 9, size * 0.07);
    cam.shake(o.shake ?? 2.2, 0.6); sfx.play(o.sfx || 'hit');
    game.run(game.impact(o.frames || [1, 2, 0], 0.045));
  }
  const bars = (k) => { film.uBars.value = k; };

  // ------------------------------------------------------------ hero attacks
  function* meteorKnuckle(quick = false) {
    vIdle = false; hud.show(false); cam.follow = null;
    const fa = V.rig.forearmR, elbow = V.rig.joints.elbowR;
    // shot 1: wind-up against speed lines
    bgAbstract('lines', { a: 0x1c2f9c, b: 0x4a7af0, c: 0xbfe0ff, angle: 0.15, speed: 5, density: 10 });
    cam.set([14, 9, -30], [HX - 2, 21, 0], 44); bars(1);
    if (!quick) {
      yield* par(V.rig.to(VP.punchWind, 0.4, E.out3), cam.move(1.7, { pos: [18, 12, -26] }, E.out), ui.cutin(['METEOR', 'KNUCKLE!!'], 'メテオ・ナックル', { side: 'l' }));
    } else yield* V.rig.to(VP.punchWind, 0.25, E.out3);
    // fire!
    sfx.play('rocket');
    cam.set([HX - 40, 12, -12], [HX - 4, 20, 0], 42);
    yield* V.rig.to(VP.punchFire, 0.14, E.out, { fps: null });
    scene.attach(fa);
    const flame = makeFlame(1.2, 8, 0xfff0a0, 0xff7a18); flame.position.set(0, -0.2, 0); fa.add(flame);
    const start = fa.position.clone();
    const dir = V3(-1, 0, 0), q0 = fa.quaternion.clone(), qd = new THREE.Quaternion().setFromUnitVectors(V3(0, -1, 0), dir);
    FX.flash(start, 9, 0xffe0a0, 0.2); FX.ring(start, 10, 0.35, 0xffe8b0, dir);
    game.run(game.whiteFlash(0.25, 0.7));
    cam.shake(1.2, 0.4);
    let spin = 0;
    const fly = (from, to, dur, ease = E.lin) => tween(dur, (k) => { fa.position.lerpVectors(from, to, k); spin += 0.6; fa.quaternion.copy(qd); fa.rotateY(spin); }, ease);
    yield* par(fly(start, V3(HX - 26, start.y, start.z), 0.35, E.in), tween(0.35, (k) => fa.quaternion.slerpQuaternions(q0, qd, k)));
    // shot 2: the fist in flight
    bgAbstract('lines', { a: 0x10206a, b: 0x3a66e0, c: 0xffffff, angle: 0, speed: 14, density: 12 });
    const mid = V3(0, 20, 0);
    fa.position.copy(mid);
    cam.set([-9, 20.5, 15], [0, 20, 0], 40);
    yield* par(tween(quick ? 0.5 : 0.8, (k) => { spin += 0.6; fa.quaternion.copy(qd); fa.rotateY(spin); fa.position.set(lerp(3, -2, k), 20 + Math.sin(k * 20) * 0.1, 0); cam.pos.set(-9 - k * 3, 20.5, 15 - k * 2); }, E.lin));
    // shot 3: impact
    bgWorld();
    cam.set([-14, 6, 34], [EX + 2, 19, 0], 46);
    const hitP = V3(EX + 7, 19, 0);
    yield* fly(V3(EX + 60, 22, 2), hitP, 0.28, E.in);
    eIdle = false;
    const blocked = false;
    impactAt(hitP, 7, { shake: 2.6 });
    const dmg = hurtEnemy(quick ? 600 : rand(880, 960));
    yield* par(En.rig.to(GP.hit, 0.12, E.out, { fps: null }), tween(0.5, (k) => { En.root.position.x = EX - Math.sin(k * Math.PI) * 3 - k * 2; }, E.out), fly(hitP, V3(EX + 30, 40, 6), 0.5, E.out));
    yield* wait(0.45);
    // return to the arm
    fa.remove(flame);
    yield* reset(0.01);
    cam.set([20, 6, 38], [HX, 19, 0], 44);
    V.rig.set(VP.punchFire);
    elbow.add(fa); fa.position.set(0, 0, 0); fa.quaternion.identity(); fa.scale.set(1, 1, 1);
    sfx.play('dock');
    FX.sparks(wp(elbow), 8, 30, 0.4);
    yield* V.rig.to(VP.ready, 0.4, E.out);
    yield* wait(0.25);
    return dmg;
  }

  // the barrier lights up as a faceted dome
  function barrierFx(dur = 1.2) {
    const g = new THREE.Group();
    const geo = new THREE.IcosahedronGeometry(25, 1);
    const a = new THREE.Mesh(geo, addMat(0x9a30ff, 0.5, { side: THREE.FrontSide })); a.material.opacity = 0.7;
    const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hdr(0xff80ff, 2.5), wireframe: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    g.add(a, b); g.traverse((o) => o.layers.set(1));
    g.position.set(EX, 17, 0);
    sfx.play('barrier');
    FX.add(g, dur, (k, dt, o) => { const f = Math.floor(k * dur * 14) % 2 ? 1 : 0.55; a.material.opacity = 0.7 * f * (1 - k * k); b.material.opacity = (1 - k * k); o.rotation.y += dt * 0.5; o.scale.setScalar(1 + k * 0.04); });
  }

  function* photonBeam() {
    vIdle = false; hud.show(false); cam.follow = null;
    bgAbstract('radial', { a: 0xfff6c0, b: 0xffb020, c: 0xffffff, center: [0.1, 0.25] });
    const head = wp(V.head).add(V3(0, 2.5, 0));
    cam.set([head.x - 24, head.y - 8, 10], [head.x, head.y + 0.4, 0], 34); bars(1);
    V.eyeGlowOn(3.5); sfx.play('eyeOn');
    yield* par(V.rig.to(VP.beam, 0.4, E.out3), cam.move(1.7, { pos: [head.x - 19, head.y - 6, 8] }, E.out), ui.cutin(['PHOTON', 'BEAM!!'], 'フォトン・ビーム', { side: 'r' }));
    // fire: side view of the beams crossing the field
    bgWorld();
    cam.set([8, 9, 124], [0, 18, 0], 42);
    sfx.play('laser'); sfx.play('beam', 0.1);
    const beams = V.eyes.map(() => { const b = makeBeam(0xffd83a, 0.6); scene.add(b); return b; });
    const target = V3(EX + (st.barrier ? 24 : 6), 20, 0);
    game.run(game.whiteFlash(0.2, 0.5));
    if (st.barrier) barrierFx(1.6);
    let t = 0, hitT = 0;
    yield* tween(1.5, (k) => {
      t = k;
      V.eyes.forEach((e, i) => { const p = wp(e); const end = p.clone().lerp(target, clamp(k * 6)); beams[i].aim(p, end); });
      hitT += 1;
      if (k > 0.16 && hitT % 5 === 0) { FX.sparks(target, 3, 50, 0.4, st.barrier ? 0xff80ff : 0xffe890); if (!st.barrier) FX.puff(target.clone().add(V3(randS(3), randS(3), randS(3))), rand(2, 4), 0.6, FIRE, V3(randS(8), rand(10), randS(8))); }
      cam.pos.x = 8 - k * 10;
    }, E.lin);
    beams.forEach((b) => scene.remove(b));
    V.eyeGlowOn(1);
    eIdle = false;
    let dmg;
    if (st.barrier) {
      dmg = hurtEnemy(rand(90, 140), { weak: true, label: 'ABSORBED' });
      sfx.play('bad');
      yield* wait(0.9);
      if (!st.beamSeen) { st.beamSeen = true; yield* reset(0.3); CAM.wide(); yield* ui.say('ken', 'What?! That barrier swallowed the Photon Beam whole!', { expr: { brows: 'angry', eyes: 'wide' } }); }
    } else {
      impactAt(target, 8, { shake: 2.4, ramp: FIRE });
      dmg = hurtEnemy(rand(1500, 1650), { crit: true, label: 'WEAK POINT!' });
      yield* par(En.rig.to(GP.hit, 0.12, E.out, { fps: null }), tween(0.5, (k) => { En.root.position.x = EX - Math.sin(k * Math.PI) * 3; }));
      yield* wait(0.6);
    }
    yield* reset(0.35);
    return dmg;
  }

  function* vyberFlare() {
    vIdle = false; hud.show(false); cam.follow = null;
    bgAbstract('swirl', { a: 0xb01818, b: 0xff7a18, c: 0xffe45a, speed: 3, center: [0, 0.1] });
    cam.set([HX - 30, 11, 6], [HX, 21, 0], 44); bars(1);
    sfx.play('charge');
    game.run(tween(1.6, (k) => V.coreGlow(k * 1.5)));
    yield* par(V.rig.to(VP.flareWind, 0.5, E.out3), cam.move(1.8, { pos: [HX - 22, 15, 4], fov: 38 }, E.out), ui.cutin(['VYBER', 'FLARE!!'], 'ヴァイバー・フレア', { side: 'l', band: '#e0661a' }));
    // fire
    sfx.play('beam'); sfx.play('explode', 0.05);
    yield* V.rig.to(VP.flareFire, 0.12, E.out, { fps: null });
    game.run(game.whiteFlash(0.3, 0.9));
    game.run(game.impact([2, 0], 0.05));
    bgWorld();
    cam.set([6, 8, 120], [0, 18, 0], 44);
    cam.shake(1.4, 2.0);
    const core = wp(V.core);
    const outer = makeBeam(0xff6a18, 4.2, 1.2), inner = makeBeam(0xffe45a, 2.2, 1.7);
    scene.add(outer, inner);
    const target = V3(EX + (st.barrier ? 24 : 5), 19, 0);
    if (st.barrier) barrierFx(2.0);
    let n = 0;
    yield* tween(1.9, (k) => {
      const end = core.clone().lerp(target, clamp(k * 5));
      outer.aim(core, end); inner.aim(core, end);
      if (k > 0.2 && n++ % 4 === 0) {
        FX.puff(target.clone().add(V3(randS(5), randS(6), randS(6))), rand(3, 6), 0.7, FIRE, V3(-10 + randS(14), rand(22), randS(14)));
        // V-shaped pressure rings travelling down the beam
        FX.ring(core.clone().lerp(target, 0.2 + Math.random() * 0.6), 7, 0.3, 0xffe8a0, V3(1, 0, 0));
      }
      if (!st.barrier) En.root.position.x = EX - k * 5;
      cam.pos.x = 6 - k * 8;
    }, E.lin);
    scene.remove(outer, inner);
    V.coreGlow(0);
    eIdle = false;
    let dmg;
    if (st.barrier) {
      dmg = hurtEnemy(rand(480, 560), { weak: true, label: 'BARRIER' }); sfx.play('bad');
      yield* wait(0.8);
      if (!st.beamSeen) { st.beamSeen = true; yield* reset(0.3); CAM.wide(); yield* ui.say('ken', 'Even the Vyber Flare is being deflected by that barrier?!', { expr: { brows: 'angry', eyes: 'wide' } }); }
    } else {
      impactAt(target, 10, { shake: 3, ring: true, sfx: 'explode' });
      dmg = hurtEnemy(rand(2350, 2500), { crit: true, label: 'WEAK POINT!' });
      yield* En.rig.to(GP.hit, 0.12, E.out, { fps: null });
      yield* wait(0.7);
    }
    yield* reset(0.35);
    return dmg;
  }

  // lightning calls the saber into the raised hand
  function* summonSaber(big = false) {
    backdrop.setSky('storm');
    const hand = () => wp(V.rig.joints.wristR).add(V3(0, 3, 0));
    yield* V.rig.to(VP.saberRaise, 0.35, E.out3);
    for (let i = 0; i < (big ? 3 : 1); i++) {
      const h = hand();
      FX.bolt(h.clone().add(V3(randS(30), 150, randS(20))), h, 0.45, { width: 0.9, color: 0x80c8ff });
      sfx.play('thunder');
      game.run(game.whiteFlash(0.3, 0.9));
      game.run(game.impact([1, 0], 0.05));
      cam.shake(1.5, 0.4);
      if (i === 0) { V.saber.visible = true; V.saber.scale.setScalar(0.01); game.run(tween(0.3, (k) => V.saber.scale.setScalar(Math.max(0.01, k)), E.back)); FX.flash(h, 12, 0xbfe6ff, 0.3); }
      yield* wait(big ? 0.4 : 0.5);
    }
  }
  function slashArc(pos, rotZ, size = 26, color = 0xbfe6ff, flip = 1) {
    const g = new THREE.RingGeometry(0.72, 1, 40, 1, -0.9, 2.5);
    const m = new THREE.Mesh(g, addMat(color, 3, { depthTest: false })); m.layers.set(1); m.renderOrder = 60;
    m.position.copy(pos);
    FX.add(m, 0.28, (k, dt, o) => { o.quaternion.copy(game.camera.quaternion); o.rotateZ(rotZ); o.scale.set(size * (0.8 + k * 0.5) * flip, size * (0.8 + k * 0.5), 1); o.material.opacity = 1 - k * k; });
  }

  function* thunderSaber() {
    vIdle = false; hud.show(false); cam.follow = null;
    cam.set([HX - 22, 3, 18], [HX - 2, 26, 0], 50); bars(1);
    yield* par(summonSaber(false), cam.move(1.8, { pos: [HX - 26, 4, 14], look: [HX - 2, 30, 0] }, E.out), ui.cutin(['THUNDER', 'SABER!!'], 'サンダー・セイバー', { side: 'r', band: '#1c3a9a' }));
    // dash
    bgAbstract('lines', { a: 0x0c1450, b: 0x2a4ac0, c: 0x9ad0ff, angle: 0.0, speed: 16, density: 11 });
    yield* V.rig.to(VP.saberReady, 0.25, E.out3);
    V.setFlame(1); sfx.play('rocket');
    cam.set([HX - 34, 14, 24], [HX, 18, 0], 46);
    yield* tween(0.75, (k) => { V.root.position.x = HX - k * 6; V.root.position.y = 2 + Math.sin(k * 3) * 0.5; cam.pos.set(HX - 34 - k * 4, 14, 24 - k * 4); cam.look.set(V.root.position.x, 18, 0); }, E.lin);
    // strike
    bgWorld();
    V.root.position.set(EX + 30, 6, 2);
    cam.set([EX - 6, 7, 40], [EX + 8, 24, 0], 50);
    yield* par(V.rig.to(VP.saberHigh, 0.22, E.out3), tween(0.3, (k) => { V.root.position.x = EX + 30 - k * 10; V.root.position.y = 6 + k * 8; }, E.out));
    sfx.play('slash');
    eIdle = false;
    const cut = st.barrier ? wp(En.head).add(V3(0, 6, 0)) : eChest().add(V3(4, 2, 0));
    yield* par(V.rig.to(VP.saberSlash, 0.1, E.out, { fps: null }), tween(0.12, (k) => { V.root.position.y = 14 - k * 12; V.root.position.x = EX + 20 - k * 4; }, E.in));
    V.setFlame(0);
    slashArc(cut, 0.6, 30);
    game.run(game.impact([1, 0, 2, 0], 0.05));
    cam.shake(2.5, 0.5); sfx.play('heavy');
    FX.sparks(cut, 20, 90, 0.5, 0xbfe6ff); FX.star(cut, 18, 0.16);
    let dmg;
    if (st.barrier) {
      // the horns are severed — barrier collapses
      for (const [i, h] of En.horns.entries()) {
        scene.attach(h);
        const v = V3(-8 + randS(6), 34 + rand(10), (i ? -1 : 1) * (16 + rand(8))), av = V3(randS(6), randS(6), randS(6));
        FX.add(h, 2.6, (k, dt, o) => { o.position.addScaledVector(v, dt); v.y -= 46 * dt; o.rotation.x += av.x * dt; o.rotation.z += av.z * dt; if (o.position.y < 2 && v.y < 0) { v.set(0, 0, 0); av.set(0, 0, 0); o.position.y = 2; } });
      }
      yield* En.rig.to(GP.hit, 0.12, E.out, { fps: null });
      yield* wait(0.5);
      sfx.play('shatter');
      barrierFx(0.7);
      game.run(game.whiteFlash(0.4, 0.8));
      st.barrier = false; st.etag = 'STUNNED'; st.stun = 1; st.sp = Math.min(100, st.sp + 15);
      dmg = hurtEnemy(rand(1450, 1550), { crit: true, label: 'HORNS SEVERED!' });
      yield* par(ui.banner('BARRIER BROKEN!', 'バリア破壊！'), En.rig.to(GP.stun, 0.5, E.bounce));
    } else {
      impactAt(cut, 7, { shake: 2 });
      dmg = hurtEnemy(rand(1450, 1550));
      yield* En.rig.to(GP.hit, 0.12, E.out, { fps: null });
      yield* wait(0.6);
    }
    // leap back
    backdrop.setSky('afternoon', 'sunset', skyK);
    cam.set([10, 8, 86], [6, 16, 0], 44);
    V.setFlame(0.6);
    yield* par(V.rig.to(VP.land, 0.3), tween(0.55, (k) => { V.root.position.x = lerp(EX + 16, HX, k); V.root.position.y = 2 + Math.sin(k * Math.PI) * 26; V.root.position.z = lerp(2, 0, k); }, E.inOut));
    V.setFlame(0); sfx.play('step'); FX.dust(V3(HX, 1, 0), 6, 8); cam.shake(1, 0.3);
    game.run(tween(0.3, (k) => V.saber.scale.setScalar(Math.max(0.01, 1 - k)), E.in));
    yield* wait(0.3); V.saber.visible = false; V.saber.scale.setScalar(1);
    yield* reset(0.3);
    return dmg;
  }

  // ------------------------------------------------------------ finisher
  function* finalCrash() {
    vIdle = false; eIdle = false; hud.show(false); cam.follow = null;
    music.play('hero', { from: 32, restart: true });
    // 1. the call
    cam.set([HX - 24, 3, 20], [HX - 2, 24, 0], 52); bars(1);
    game.run(tween(1.2, (k) => { V.ms.uFlash.value = 0; }));
    yield* par(summonSaber(true), cam.move(2.4, { pos: [HX - 30, 4, 12], look: [HX - 2, 32, 0] }, E.out), ui.cutin(['FINAL', 'V-CRASH!!'], '必殺！ファイナル・Ｖクラッシュ', { side: 'l', dur: 2.3, band: '#d8a010' }));
    // blade ignites gold
    V.bladeMat.uniforms.uColor.value.set(0xfff6a0); V.bladeMat.uniforms.uShade.value.set(0xffc020); V.bladeMat.uniforms.uEmissive.value.setRGB(1.2, 0.9, 0.2);
    sfx.play('powerUp');
    bgAbstract('radial', { a: 0xfff0a0, b: 0xff7a18, c: 0xffffff, center: [0.15, 0.3] });
    cam.set([HX - 44, 10, 26], [HX - 3, 22, 0], 44);
    game.run(tween(0.9, (k) => { V.saber.scale.set(1 + k * 0.25, 1 + k * 0.25, 1 + k * 0.45); }, E.out));
    yield* par(V.rig.to(VP.saberReady, 0.4, E.out3), cam.move(0.9, { pos: [HX - 38, 12, 22] }, E.out));
    // 2. the charge
    bgAbstract('lines', { a: 0xb01010, b: 0xff8a1e, c: 0xfff0a0, angle: 0.0, speed: 18, density: 12 });
    V.setFlame(1.3); sfx.play('rocket'); sfx.play('jetBy');
    cam.set([HX - 40, 16, 20], [HX, 18, 0], 48);
    yield* tween(0.9, (k) => { V.root.position.x = HX - k * 8; V.root.position.y = 3; cam.pos.set(HX - 40 - k * 6, 16 - k * 4, 20 - k * 6); cam.look.set(V.root.position.x, 19, 0); }, E.lin);
    // 3. first cut: down-left stroke of the V
    bgAbstract('flat', { a: 0x100818, b: 0x40102a });
    cam.set([EX + 34, 16, 0.01], [EX, 19, 0], 50);
    En.rig.set(GP.hit);
    V.root.position.set(EX + 16, 20, 9); V.rig.set(VP.saberHigh);
    const c1 = V3(EX + 10.5, 28, 6.5), c2 = V3(EX + 10.5, 9, 0), c3 = V3(EX + 10.5, 28, -6.5);
    yield* wait(0.12);
    sfx.play('slash'); V.rig.set(VP.saberSlash); V.root.position.set(EX + 16, 6, 2);
    const vBeamA = makeBeam(0xffe060, 0.9); scene.add(vBeamA); vBeamA.aim(c1, c2);
    slashArc(c1.clone().lerp(c2, 0.5), -1.2, 34, 0xfff0a0);
    game.run(game.impact([1, 2, 0], 0.06)); cam.shake(3, 0.4); sfx.play('heavy');
    yield* wait(0.38);
    // second cut: up-right stroke
    V.root.position.set(EX + 16, 20, -9); V.rig.set(VP.saberHigh);
    sfx.play('slash', 0.02);
    const vBeamB = makeBeam(0xffe060, 0.9); scene.add(vBeamB); vBeamB.aim(c2, c3);
    slashArc(c2.clone().lerp(c3, 0.5), 1.2, 34, 0xfff0a0, -1);
    game.run(game.impact([2, 1, 0], 0.06)); cam.shake(3, 0.4); sfx.play('heavy', 0.03);
    yield* wait(0.2);
    V.root.visible = false;
    // 4. hold on the burning V
    cam.set([EX + 46, 17, 0.01], [EX, 19, 0], 44);
    music.duck(0.12, 2.6);
    yield* par(En.rig.to(GP.death, 0.8, E.out), cam.move(1.5, { pos: [EX + 36, 18, 0.01] }, E.out));
    for (let i = 0; i < 6; i++) { const p = c1.clone().lerp(i % 2 ? c3 : c2, Math.random()); FX.sparks(p, 6, 40, 0.4); FX.puff(p, rand(2, 3.5), 0.5, FIRE, V3(rand(10), rand(10), randS(10))); sfx.play('zap'); yield* wait(0.12); }
    // 5. Vyber lands beyond, back to the beast
    bgWorld();
    setSky(0.92);
    V.root.visible = true; V.root.position.set(EX - 62, 0, 0); V.root.rotation.y = -Math.PI / 2; V.setFlame(0);
    V.rig.set(VP.saberSlash);
    cam.set([EX - 128, 5, 40], [EX - 40, 19, 0], 40);
    sfx.play('step'); FX.dust(V3(EX - 62, 1, 0), 7, 8);
    yield* par(V.rig.to({ ...VP.hero, shoulderR: [20, 0, -50], elbowR: [-30, 0, 0], wristR: [50, 0, 0], neck: [0, 0, 0] }, 0.7, E.out3), cam.move(1.6, { pos: [EX - 136, 4, 34] }, E.out));
    yield* ui.say('zarkon', 'N-no... impossible! Curse you, Vyber 5!!', { hold: 1.4 });
    // 6. the explosion
    scene.remove(vBeamA, vBeamB);
    hurtEnemy(st.ehp, { final: true, crit: true, label: 'FINISH!' });
    sfx.play('bigExplode');
    game.run(game.impact([1, 0, 2, 0, 3, 0], 0.06));
    game.run(game.whiteFlash(0.9, 1));
    cam.shake(4.5, 2.6);
    const boom = eChest();
    En.root.visible = false; shE.visible = false;
    for (const h of En.horns) h.visible = false;
    // core fireball: a huge cel dome that swells, then breaks into smoke
    const bm = new MatSet();
    const domeMat = bm.cel(0xfff6c0, { shade: 0xffc23a, noHaze: true, thresh: -0.1 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), domeMat); dome.position.copy(boom).setY(4);
    const dome2 = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), bm.cel(0xff8a1e, { shade: 0xd8381a, noHaze: true, thresh: -0.1 })); dome2.position.copy(boom).setY(4);
    FX.add(dome, 2.2, (k, dt, o) => { const s = 46 * E.out5(clamp(k * 2.2)) * (k > 0.6 ? 1 - E.in((k - 0.6) / 0.4) : 1); o.scale.set(s, s * 1.05, s); });
    FX.add(dome2, 2.6, (k, dt, o) => { const s = 58 * E.out5(clamp(k * 1.8)) * (k > 0.65 ? 1 - E.in((k - 0.65) / 0.35) : 1); o.scale.set(s, s * 0.95, s); });
    FX.ring(V3(boom.x, 2, 0), 150, 1.1, 0xffe8b0);
    FX.ring(V3(boom.x, 2, 0), 90, 0.7, 0xffffff);
    const LONG = [[0xfffbe0, 0xffe45a], [0xffe45a, 0xff9a1e], [0xffb52e, 0xf0641a], [0xffa51e, 0xe2441a], [0xe2541a, 0x8a2a2a], [0x6a5560, 0x3a2c40]];
    for (let i = 0; i < 6; i++) {
      FX.explode(boom.clone().add(V3(8 + rand(26), 4 + i * 9, randS(22))), 14 + i * 3, { count: 12, life: 2.2, debrisCount: 16, ramp: LONG, bias: V3(0.9, 0.3, 0) });
      if (i % 2 === 0) sfx.play('explode');
      if (i < 5) yield* wait(0.18);
    }
    // rising pillar of fire and smoke
    for (let i = 0; i < 18; i++) FX.puff(boom.clone().add(V3(6 + rand(16), 10 + i * 8, randS(12))), rand(14, 24), rand(2.4, 3.6), LONG, V3(rand(8), 30, randS(6)), { delay: i * 0.07, drag: 0.4, rise: 8 });
    V.ms.uSilCol.value.set(0x1a0c18);
    yield* tween(0.4, (k) => { V.ms.uSil.value = k * 0.9; }, E.out);
    yield* wait(1.9);
    yield* tween(1.0, (k) => { V.ms.uSil.value = 0.9 * (1 - k); });
    yield* wait(0.4);
  }

  // ------------------------------------------------------------ enemy attacks + responses
  function* respond(label, kana, warn) {
    hud.show(true);
    yield* ui.banner(label, kana, { enemy: true, dur: 0.9, top: 16, sfx: 'evilSting' });
    const r = yield* ui.menu([
      { name: 'GUARD', kana: 'ガード', desc: '<b>Brace for impact.</b> Damage greatly reduced. Spirit +8.' },
      { name: 'DODGE', kana: 'かわす', desc: '<b>Timing!</b> Hit the ring to slip the attack entirely. Miss and take it all.' },
      { name: 'COUNTER', kana: 'カウンター', desc: `<b>Take the hit, strike back</b> with a quick Meteor Knuckle. EN 10.${st.en < 10 ? ' <span class="res">Not enough EN!</span>' : ''}`, disabled: st.en < 10 },
    ], { cls: 'respond', head: warn || 'INCOMING!' });
    hud.show(false);
    let res = { mode: ['guard', 'dodge', 'counter'][r], mul: 1 };
    if (r === 0) { res.mul = 0.35; }
    if (r === 1) { const q = yield* ui.timing({ label: 'DODGE!', dur: 1.15 }); if (q >= 0.6) { res.mul = 0; ui.result(q === 1 ? 'PERFECT!' : 'DODGED!'); sfx.play('good'); } else if (q > 0) { res.mul = 0.6; ui.result('GRAZED', true); sfx.play('bad'); } else { res.mul = 1.1; ui.result('MISS...', true); sfx.play('bad'); } }
    if (r === 2) { st.en -= 10; }
    return res;
  }
  function* afterHit(res, dmg, hitPos) {
    if (res.mul === 0) { st.sp = Math.min(100, st.sp + 12); hud.set(st); return; }
    const d = dmg * res.mul;
    if (res.mode === 'guard') { FX.sparks(hitPos, 24, 80, 0.45); FX.star(hitPos, 10, 0.12); cam.shake(1.2, 0.4); sfx.play('hit'); hurtHero(d, { weak: true, label: 'GUARD' }); }
    else { impactAt(hitPos, 7, { shake: 3, frames: [3, 0, 1, 0] }); sfx.play('hurt'); hurtHero(d, { sp: 12 }); yield* V.rig.to(VP.hit, 0.1, E.out, { fps: null }); game.run(tween(0.5, (k) => { V.root.position.x = HX + Math.sin(k * Math.PI) * 3 + k * 2; })); }
    yield* wait(0.7);
  }

  function* deathSaw() {
    eIdle = false; cam.follow = null; hud.show(false);
    cam.set([EX + 30, 5, 30], [EX, 20, 0], 46); bars(1);
    sawSpin = 30; sfx.play('saw');
    yield* par(En.rig.to(GP.sawWind, 0.6, E.out3), cam.move(1.2, { pos: [EX + 24, 6, 26] }, E.out));
    const res = yield* respond('DEATH SAW', 'デス・ソーサー');
    if (res.mode === 'guard') yield* V.rig.to(VP.guard, 0.2, E.out3);
    // throw
    yield* En.rig.to(GP.sawThrow, 0.12, E.out, { fps: null });
    const disc = En.sawDisc; scene.attach(disc);
    const from = disc.position.clone(), target = V3(HX - 7, 21, 0);
    let ang = 0;
    const spinTo = (a, b, dur, ease = E.lin, arc = 0) => tween(dur, (k) => { disc.position.lerpVectors(a, b, k); disc.position.y += Math.sin(k * Math.PI) * arc; ang += 0.9; disc.rotation.set(0, Math.PI / 2, 0); disc.rotateX(ang); disc.scale.setScalar(1.5); }, ease);
    sfx.play('saw');
    bgAbstract('lines', { a: 0x2a1048, b: 0x7a2ac0, c: 0xc8f24a, angle: 0, speed: -14, density: 11 });
    cam.set([8, 21, 16], [0, 21, 0], 40);
    yield* tween(0.7, (k) => { disc.position.set(lerp(-3, 2, k), 21, 0); ang += 0.9; disc.rotation.set(0, Math.PI / 2, 0); disc.rotateX(ang); disc.scale.setScalar(1.5); cam.pos.x = 8 + k * 3; }, E.lin);
    bgWorld();
    cam.set([HX - 26, 7, 34], [HX, 20, 0], 46);
    if (res.mul === 0) {
      // sidestep
      game.run(par(V.rig.to(VP.land, 0.18, E.out3), tween(0.35, (k) => { V.root.position.z = -Math.sin(k * Math.PI * 0.5) * 16; }, E.out)));
      yield* spinTo(V3(HX - 60, 21, 0), V3(HX + 50, 23, 0), 0.5);
      sfx.play('whoosh');
      yield* afterHit(res, 0, target);
      yield* tween(0.3, (k) => { V.root.position.z = -16 * (1 - k); });
    } else {
      yield* spinTo(V3(HX - 60, 21, 0), target, 0.28, E.in);
      if (res.mode === 'guard') {
        // saw grinds against the crossed arms
        yield* par(tween(0.6, (k) => { ang += 0.9; disc.rotation.set(0, Math.PI / 2, 0); disc.rotateX(ang); if (Math.random() < 0.6) FX.sparks(target.clone().add(V3(1, randS(2), randS(2))), 3, 70, 0.4); V.root.position.x = HX + k * 2.5; cam.shake(0.6, 0.1); }, E.lin));
      }
      yield* afterHit(res, 950, target);
    }
    // saw boomerangs home
    yield* spinTo(disc.position.clone(), V3(HX - 90, 40, 10), 0.4, E.out, 6);
    En.saw.add(disc); disc.position.set(0, 0, 0); disc.rotation.set(0, 0, 0); disc.scale.setScalar(1); sawSpin = 3;
    if (res.mode === 'counter' && st.hp > 0) { yield* reset(0.2); st.sp = Math.min(100, st.sp + 6); yield* meteorKnuckle(true); }
    yield* reset(0.3);
  }

  function* devilRay() {
    eIdle = false; cam.follow = null; hud.show(false);
    bgAbstract('radial', { a: 0x300840, b: 0xa01850, c: 0x100010, center: [-0.1, 0.2] });
    const hp = wp(En.head);
    cam.set([hp.x + 20, hp.y - 8, 12], [hp.x, hp.y + 1, 0], 40); bars(1);
    sfx.play('charge');
    yield* par(En.rig.to(GP.beamCharge, 0.6, E.out3), tween(1.2, (k) => { En.eyeGlow(k * 2); En.pupil.scale.setScalar(1 + k * 2); }), cam.move(1.2, { pos: [hp.x + 14, hp.y - 5, 9] }, E.out));
    bgWorld();
    const res = yield* respond('DEVIL RAY', 'デビル・レイ', 'HEAVY ATTACK!');
    if (res.mode === 'guard') yield* V.rig.to(VP.guard, 0.2, E.out3);
    cam.set([-6, 9, 122], [0, 18, 0], 44);
    sfx.play('laser'); sfx.play('beam', 0.05);
    yield* En.rig.to(GP.beamFire, 0.1, E.out, { fps: null });
    const beam = makeBeam(0xff2a6a, 2.2); scene.add(beam);
    const target = V3(HX - 6, 21, 0);
    game.run(game.whiteFlash(0.2, 0.5));
    const dodge = res.mul === 0;
    if (dodge) game.run(par(V.rig.to(VP.fly, 0.2, E.out3), tween(0.5, (k) => { V.root.position.y = Math.sin(k * Math.PI * 0.5) * 34; V.setFlame(1); }, E.out)));
    let n = 0;
    yield* tween(1.3, (k) => {
      const p = wp(En.eye); const far = dodge ? V3(HX + 200, 24, 0) : target;
      beam.aim(p, p.clone().lerp(far, clamp(k * 5)));
      if (!dodge && k > 0.2 && n++ % 4 === 0) { FX.sparks(target, 4, 60, 0.4, 0xff80a0); if (res.mode !== 'guard') FX.puff(target.clone().add(V3(randS(3), randS(4), randS(4))), rand(2, 4), 0.6, FIRE, V3(rand(14), rand(12), randS(10))); V.root.position.x = HX + k * 4; }
      cam.pos.x = -6 + k * 8;
    }, E.lin);
    scene.remove(beam); En.eyeGlow(0); En.pupil.scale.setScalar(1);
    if (dodge) { sfx.play('whoosh'); yield* afterHit(res, 0, target); yield* tween(0.4, (k) => { V.root.position.y = 34 * (1 - k); }, E.in); V.setFlame(0); sfx.play('step'); FX.dust(V3(HX, 1, 0), 5, 6); }
    else yield* afterHit(res, 1400, target);
    if (res.mode === 'counter' && st.hp > 0) { yield* reset(0.2); st.sp = Math.min(100, st.sp + 6); yield* meteorKnuckle(true); }
    yield* reset(0.3);
  }

  function* hellClaw() {
    eIdle = false; cam.follow = null; hud.show(false);
    cam.set([-4, 4, 46], [EX + 10, 17, 0], 48); bars(1);
    sfx.play('roar');
    // lumber forward
    yield* par(En.rig.to(GP.roar, 0.4, E.out3), cam.move(0.6, { pos: [0, 4, 44] }));
    for (let i = 0; i < 3; i++) {
      yield* par(En.rig.to(i % 2 ? GP.stand : GP.clawWind, 0.26, E.inOut), tween(0.26, (k) => { En.root.position.x = EX + (i + k) * 18; cam.look.x = En.root.position.x + 14; }));
      sfx.play('step'); cam.shake(0.9, 0.25); FX.dust(V3(En.root.position.x, 1, 4), 4, 5);
    }
    yield* En.rig.to(GP.clawWind, 0.2, E.out3);
    const res = yield* respond('HELL CLAW', 'ヘル・クロー');
    if (res.mode === 'guard') yield* V.rig.to(VP.guard, 0.2, E.out3);
    cam.set([HX - 34, 5, 34], [HX - 8, 19, 0], 50);
    const target = V3(HX - 6, 22, 0);
    if (res.mul === 0) game.run(par(V.rig.to(VP.land, 0.15, E.out3), tween(0.3, (k) => { V.root.position.x = HX + k * 22; V.root.position.y = Math.sin(k * Math.PI) * 6; }, E.out)));
    sfx.play('slash');
    yield* par(En.rig.to(GP.clawStrike, 0.12, E.out, { fps: null }), tween(0.12, (k) => { En.root.position.x = EX + 54 + k * 8; }));
    slashArc(target.clone().add(V3(-2, 2, 0)), -0.5, 22, 0xc8f24a);
    if (res.mul === 0) { sfx.play('whoosh'); yield* afterHit(res, 0, target); yield* wait(0.3); }
    else yield* afterHit(res, 1100, target);
    // retreat
    yield* par(En.rig.to(GP.stand, 0.4), tween(0.5, (k) => { En.root.position.x = lerp(EX + 62, EX, k); En.root.position.y = Math.sin(k * Math.PI) * 10; if (res.mul === 0) V.root.position.x = lerp(HX + 22, HX, k); }));
    sfx.play('step'); FX.dust(V3(EX, 1, 0), 6, 6); cam.shake(1, 0.3);
    if (res.mode === 'counter' && st.hp > 0) { yield* reset(0.2); st.sp = Math.min(100, st.sp + 6); yield* meteorKnuckle(true); }
    yield* reset(0.3);
  }

  // scripted story beat: chains from the maw, electrocution, break free
  function* hellChain() {
    eIdle = false; vIdle = false; cam.follow = null; hud.show(false);
    cam.set([EX + 30, 8, 22], [EX, 16, 0], 46); bars(1);
    En.mawOn(1); sfx.play('roar');
    yield* par(En.rig.to(GP.bindFire, 0.6, E.out3), cam.move(1.5, { pos: [EX + 24, 10, 18] }, E.out), ui.cutin(['HELL', 'CHAIN!!'], 'ヘル・チェーン', { enemy: true, face: 'zarkon', side: 'r', expr: [{ mouth: 'open' }, {}], dur: 1.5 }));
    // chains fly
    const cm = new MatSet();
    const linkMat = cm.cel(0x4a4458, { shade: 0x2a2436 });
    const chains = group(); scene.add(chains);
    const linkG = torus(1.3, 0.38, 10, 6);
    const maw = V3(EX + 7, 16, 0);
    const ends = [V3(HX - 5, 24, 4), V3(HX - 5, 20, -4)];
    const N = 26;
    const links = ends.map((e, ci) => { const arr = []; for (let i = 0; i < N; i++) { const l = new THREE.Mesh(linkG, linkMat); l.visible = false; chains.add(l); arr.push(l); } return arr; });
    const layChains = (k, sag = 5) => ends.forEach((e, ci) => links[ci].forEach((l, i) => {
      const u = i / (N - 1);
      l.visible = u <= k;
      l.position.lerpVectors(maw, e, u); l.position.y -= Math.sin(u * Math.PI) * sag;
      l.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, Math.PI / 2 + (i % 2 ? 0.3 : 0));
    }));
    bgWorld();
    cam.set([0, 10, 80], [0, 18, 0], 46);
    sfx.play('chain');
    yield* tween(0.45, (k) => layChains(k), E.lin);
    sfx.play('heavy'); cam.shake(1.5, 0.3);
    // binding rings
    const rings = [];
    for (const y of [18, 21.5, 25]) { const r = new THREE.Mesh(torus(7.4, 0.5, 26, 6), linkMat); r.position.set(HX, y, 0); r.rotation.x = Math.PI / 2 + randS(0.12); scene.add(r); rings.push(r); }
    yield* V.rig.to(VP.bound, 0.2, E.out, { fps: null });
    cam.set([HX - 30, 9, 30], [HX, 19, 0], 46);
    yield* wait(0.3);
    // shock!
    let shockT = 0, bound = true;
    const shock = (dt) => {
      if (!bound) return;
      shockT -= dt;
      if (shockT <= 0) {
        shockT = 0.16;
        const a = vChest().add(V3(randS(8), randS(12), randS(6))), b = vChest().add(V3(randS(8), randS(12), randS(6)));
        FX.bolt(a, b, 0.15, { width: 0.35, color: 0xff60ff, jag: 0.2, segs: 5 });
        V.ms.uFlashCol.value.set(0xffc0ff); V.ms.uFlash.value = Math.random() < 0.5 ? 0.6 : 0;
        V.root.position.x = HX + randS(0.4); V.root.position.z = randS(0.4);
        sfx.play('zap');
      }
    };
    game.updaters.add(shock);
    game.run(game.impact([3, 0], 0.06));
    hurtHero(500, { sp: 6 });
    yield* ui.cutin(['UGWAAAH!!'], '', { face: 'ken', side: 'l', dur: 1.2, expr: [{ brows: 'pain', eyes: 'pain', mouth: 'grit' }, { brows: 'pain', eyes: 'pain', mouth: 'shoutB' }], band: '#6a2a96' });
    let drainT = 0;
    const ok = yield* ui.mash({ label: 'BREAK FREE!', dur: 6, onTick: (v, t) => { drainT += 1 / 60; if (drainT > 1) { drainT = 0; hurtHero(140, { sp: 4, weak: true }); } cam.pos.x = HX - 30 + v * 6; }, onHit: (v) => { cam.shake(0.4 + v, 0.15); } });
    bound = false; game.updaters.delete(shock);
    V.ms.uFlash.value = 0; V.root.position.set(HX, 0, 0);
    // burst out
    sfx.play('shatter'); sfx.play('explode');
    game.run(game.whiteFlash(0.4, 1)); game.run(game.impact([1, 2, 0], 0.05));
    cam.shake(3, 0.6);
    for (const r of rings) { scene.remove(r); }
    FX.debris(vChest(), 26, 60, 0.8, 0x4a4458);
    FX.ring(vChest(), 30, 0.4, 0xffffff, V3(0, 1, 0));
    scene.remove(chains); En.mawOn(0.25);
    yield* V.rig.to(VP.breakFree, 0.12, E.out, { fps: null });
    st.sp = Math.min(100, st.sp + 12); hud.set(st);
    if (ok) ui.result('BROKE FREE!');
    yield* wait(0.9);
    yield* reset(0.4);
  }

  // ------------------------------------------------------------ intro
  function* intro() {
    music.play('alert');
    yield* game.fade(1, 0.01);
    V.root.position.set(HX, 260, 0); V.rig.set(VP.fly); V.root.rotation.set(0, -Math.PI / 2, 0); V.setFlame(1);
    V.root.rotation.x = 0;
    cam.set([EX + 48, 3, 30], [EX, 20, 0], 50); bars(1);
    En.rig.set(GP.roar); eIdle = false;
    game.run(game.fade(0, 0.6));
    sfx.play('roar');
    FX.explode(V3(EX - 30, 12, -26), 9, { count: 8 }); sfx.play('explode', 0.3);
    yield* par(cam.move(2.6, { pos: [EX + 36, 5, 40], look: [EX, 18, 0] }, E.out), seq2(En.rig.to(GP.clawStrike, 0.5, E.out3), wait(0.3), En.rig.to(GP.roar, 0.5, E.out3)));
    yield* ui.say('zarkon', 'Gwahaha! Crush it all, Star-Beast Gargola! Grind the Earthlings\' city into dust!');
    // hero arrives
    music.play('battle');
    cam.set([HX - 40, 3, 26], [HX, 60, 0], 50);
    sfx.play('jetBy');
    yield* par(tween(1.0, (k) => { V.root.position.y = lerp(200, 0, k); cam.look.y = lerp(90, 16, k); }, E.in3), wait(0.6));
    V.setFlame(0); V.rig.set(VP.land);
    sfx.play('heavy'); cam.shake(3.2, 0.7); FX.dust(V3(HX, 1, 0), 9, 12); game.run(game.impact([3, 0], 0.05));
    yield* wait(0.5);
    yield* par(V.rig.to(VP.hero, 0.6, E.out3), cam.move(1.4, { pos: [HX - 30, 4, 22], look: [HX, 20, 0], fov: 46 }, E.out));
    yield* ui.say('ken', 'That\'s far enough, Gargola! Vyber 5 will be your opponent!', { expr: { brows: 'angry' } });
    yield* par(V.rig.to(VP.ready, 0.4, E.out3), En.rig.to(GP.stand, 0.4));
    eIdle = true; vIdle = true;
    CAM.wide(); bars(0);
    yield* ui.banner('BATTLE START!', 'バトル・スタート', { dur: 1.2 });
    if (opts.syncPct !== undefined) ui.result(`SYNC ${Math.round(opts.syncPct)}% → SPIRIT +${Math.round(st.sp)}`);
  }
  function* seq2(...g) { for (const x of g) yield* x; }

  // ------------------------------------------------------------ turn loop
  function weaponMenu() {
    const bar = st.barrier, known = st.hintGiven;
    const beamNote = bar ? (st.beamSeen || known ? ' <span class="res">Blocked by the Dark Barrier!</span>' : '') : ' <span class="weak">Weak point exposed!</span>';
    const items = [
      { id: 'knuckle', name: 'METEOR KNUCKLE', kana: 'メテオ・ナックル', cost: 'EN 10', en: 10, desc: '<b>Rocket-propelled fist.</b> Reliable physical strike.' },
      { id: 'beam', name: 'PHOTON BEAM', kana: 'フォトン・ビーム', cost: 'EN 20', en: 20, desc: '<b>Twin eye beams.</b> Energy attack.' + beamNote },
      { id: 'flare', name: 'VYBER FLARE', kana: 'ヴァイバー・フレア', cost: 'EN 45', en: 45, desc: '<b>Chest heat ray.</b> Massive energy attack.' + beamNote },
      { id: 'saber', name: 'THUNDER SABER', kana: 'サンダー・セイバー', cost: 'EN 30', en: 30, desc: '<b>Lightning blade.</b> Heavy physical slash.' + (bar && known ? ' <span class="weak">Sever the horns!</span>' : '') },
      { id: 'charge', name: 'CHARGE', kana: 'チャージ', cost: '', en: 0, desc: '<b>Gather power.</b> EN +70, Spirit +15.' },
    ];
    for (const it of items) if (st.en < it.en) { it.disabled = true; it.desc += ' <span class="res">Not enough EN!</span>'; }
    if (st.finReady) items.unshift({ id: 'final', name: 'FINAL V-CRASH', kana: '必殺！', cost: 'SPIRIT MAX', fin: true, desc: '<b>The finishing blow!</b> Unleash Ken\'s burning spirit through the Thunder Saber.' });
    return items;
  }
  function* playerTurn() {
    st.turn++; st.turns++;
    st.en = Math.min(st.enMax, st.en + (st.turn > 1 ? 15 : 0)); hud.set(st);
    CAM.shoulder(); bars(0); hud.show(true);
    const items = weaponMenu();
    const start = st.finReady ? 0 : (st.barrier && st.hintGiven ? 3 : 0);
    const i = yield* ui.menu(items, { head: `TURN ${st.turn} — COMMAND`, start });
    const it = items[i];
    st.en -= it.en || 0; hud.set(st);
    if (it.id !== 'charge' && it.id !== 'final') st.sp = Math.min(100, st.sp + 12);
    if (it.id === 'knuckle') yield* meteorKnuckle();
    else if (it.id === 'beam') yield* photonBeam();
    else if (it.id === 'flare') yield* vyberFlare();
    else if (it.id === 'saber') yield* thunderSaber();
    else if (it.id === 'final') { yield* finalCrash(); return 'win'; }
    else if (it.id === 'charge') {
      hud.show(false); cam.follow = null;
      cam.set([HX - 30, 6, 22], [HX, 19, 0], 46);
      sfx.play('charge');
      bgAbstract('radial', { a: 0x1c2f9c, b: 0x60c0ff, c: 0xffffff, center: [0.2, 0.2] });
      yield* par(V.rig.to(VP.breakFree, 0.5, E.out3), tween(0.9, (k) => V.coreGlow(Math.sin(k * Math.PI))), wait(1.0));
      st.en = Math.min(st.enMax, st.en + 70); st.sp = Math.min(100, st.sp + 15);
      ui.pop('EN +70', 60, 40);
      yield* reset(0.3);
    }
    hud.set(st);
  }
  function* checkBeats() {
    // enemy on the ropes -> finisher unlocked
    if (!st.finReady && st.ehp <= st.ehpMax * 0.27) {
      st.finReady = true; st.sp = 100; hud.set(st); hud.show(true);
      CAM.wide();
      eIdle = false; yield* En.rig.to(GP.stun, 0.5, E.bounce);
      sfx.play('powerUp');
      yield* ui.say('prof', 'Gargola is staggering! Now, Ken — finish it!', { expr: { brows: 'angry' } });
      yield* ui.say('ken', 'Roger! All power to the Thunder Saber... this ends NOW!', { expr: { brows: 'angry', eyes: 'wide' } });
      music.play('hero');
      yield* ui.banner('SPIRIT MAX!', '闘志 最大！', { dur: 1.1 });
    }
  }
  function* enemyTurn() {
    if (st.stun > 0) {
      st.stun--; hud.show(true); CAM.wide();
      yield* ui.banner('GARGOLA IS STUNNED!', '行動不能', { enemy: true, dur: 1.0 });
      if (st.stun === 0) { st.etag = ''; hud.set(st); yield* En.rig.to(GP.stand, 0.4); }
      return;
    }
    st.eTurn++;
    CAM.wide(); hud.show(true);
    yield* ui.banner('ENEMY TURN', 'エネミー・ターン', { enemy: true, dur: 0.8 });
    if (st.eTurn === 1) yield* deathSaw();
    else if (st.eTurn === 2 && st.barrier) {
      yield* hellChain();
      if (st.hp > 0) {
        st.hintGiven = true;
        CAM.wide(); hud.show(true);
        yield* ui.say('prof', 'Ken! Our analysis is complete — the Dark Barrier is generated by its horns!');
        yield* ui.say('prof', 'Energy weapons are useless. Sever the horns with the Thunder Saber!', { expr: { brows: 'angry' } });
        yield* ui.say('ken', 'The horns... Got it, Professor!', { expr: { brows: 'angry' } });
      }
    } else {
      const pick = [devilRay, hellClaw, deathSaw][(st.eTurn - (st.barrier ? 3 : 2) + 30) % 3];
      yield* pick();
    }
    hud.set(st);
  }

  // ------------------------------------------------------------ run
  window.__bst = st;
  if (opts.debug) { window.__b = { st, V, En, hud, run: (n) => game.run(({ meteorKnuckle, photonBeam, vyberFlare, thunderSaber, finalCrash, deathSaw, devilRay, hellClaw, hellChain, intro })[n]()) }; while (true) yield; }
  if (!opts.skipIntro) yield* intro();
  else {
    // rematch (or debug start): straight to the stand-off
    music.play('battle'); CAM.wide(); eIdle = true; vIdle = true;
    yield* game.fade(0, 0.5);
    if (opts.rematch) { yield* ui.say('ken', 'Not yet... Vyber 5 does not go down that easily!', { expr: { brows: 'angry', mouth: 'grit' } }); yield* ui.banner('ROUND 2!', 'もう一度！', { dur: 1.1 }); }
  }
  let outcome = null;
  while (!outcome) {
    const r = yield* playerTurn();
    if (r === 'win') { outcome = 'win'; break; }
    yield* checkBeats();
    yield* enemyTurn();
    if (st.hp <= 0) { outcome = 'lose'; break; }
    yield* checkBeats();
  }
  if (outcome === 'lose') {
    hud.show(false); cam.follow = null;
    music.stop(1);
    cam.set([HX - 34, 5, 30], [HX, 14, 0], 46);
    vIdle = false;
    yield* V.rig.to(VP.kneel, 0.8, E.bounce);
    sfx.play('heavy'); FX.dust(V3(HX, 1, 0), 6, 8);
    V.eyeGlowOn(0.1);
    yield* wait(0.8);
    const go = ui.el('gameover', `<div class="t">VYBER 5 HAS FALLEN</div><div class="s">But a hero always stands back up!</div><div class="press" style="bottom:3.5em;font-size:3.4em">PRESS <span class="key">SPACE</span> TO FIGHT AGAIN</div>`);
    yield;
    while (!input.pressed.ok) yield;
    ui.kill(go);
    yield* game.fade(1, 0.4);
    return { outcome: 'retry', sync: opts.sync };
  }
  return { outcome: 'win', st, V, world, setSky, hud };
}
