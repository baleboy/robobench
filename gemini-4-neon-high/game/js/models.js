// VYBER 5 — High-Craft Articulated 1978 Super Robot Anime 3D Models & Environments
import * as THREE from '../vendor/three.module.js';
import { createCelMaterial, makeCelMesh } from './toon.js';

// Shared 1978 Super Robot Palette
function makeVyberPalette() {
  return {
    blue: createCelMaterial(0x1b4ec4, { metallic: 0.85, rimStrength: 0.6 }),
    darkBlue: createCelMaterial(0x132761, { metallic: 0.65, rimStrength: 0.45 }),
    white: createCelMaterial(0xf3f1e8, { metallic: 0.72, rimStrength: 0.55 }),
    red: createCelMaterial(0xe5242b, { metallic: 0.82, rimStrength: 0.65 }),
    gold: createCelMaterial(0xffca28, { metallic: 0.95, rimStrength: 0.75 }),
    gunmetal: createCelMaterial(0x3a4052, { metallic: 0.8, rimStrength: 0.4 }),
    eyeOff: createCelMaterial(0x1d2330, { metallic: 0.5, rimStrength: 0.2 }),
    eyeOn: createCelMaterial(0xffe042, { emissive: 0xffb300, metallic: 1.0, rimStrength: 1.0 }),
    chestGlow: createCelMaterial(0xe5242b, { emissive: 0x000000, metallic: 0.9, rimStrength: 0.7 }),
    cyanGlow: createCelMaterial(0x40e8ff, { emissive: 0x00b8ff, metallic: 1.0, rimStrength: 0.9 }),
    glass: createCelMaterial(0xffb838, { emissive: 0x552900, metallic: 1.0, rimStrength: 0.8 }),
  };
}

// ============================================================
// 1. VYBER JET (Playable Fighter Jet that docks into Vyber 5's head!)
// ============================================================
export function createVyberJet() {
  const pal = makeVyberPalette();
  const root = new THREE.Group();

  // Sleek fuselage nose-to-tail along -Z (forward)
  const nose = makeCelMesh(new THREE.ConeGeometry(0.45, 1.8, 6), pal.white, 0.035);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0, -1.65);
  root.add(nose);

  const body = makeCelMesh(new THREE.BoxGeometry(0.92, 0.52, 2.2), pal.white, 0.035);
  body.position.set(0, 0, 0.15);
  root.add(body);

  // Red dorsal spine stripe
  const spine = makeCelMesh(new THREE.BoxGeometry(0.28, 0.26, 2.1), pal.red, 0.025);
  spine.position.set(0, 0.24, 0.2);
  root.add(spine);

  // Iconic amber bubble cockpit canopy
  const canopy = makeCelMesh(new THREE.SphereGeometry(0.42, 12, 10), pal.glass, 0.025);
  canopy.scale.set(0.85, 0.65, 1.7);
  canopy.position.set(0, 0.34, -0.35);
  root.add(canopy);

  // Golden intake cheeks
  [-0.55, 0.55].forEach((x) => {
    const intake = makeCelMesh(new THREE.BoxGeometry(0.32, 0.36, 1.35), pal.blue, 0.03);
    intake.position.set(x, -0.02, 0.3);
    root.add(intake);

    const trim = makeCelMesh(new THREE.BoxGeometry(0.36, 0.12, 0.45), pal.gold, 0.02);
    trim.position.set(x, 0.1, -0.38);
    root.add(trim);
  });

  // Twin gold nose laser cannons
  [-0.28, 0.28].forEach((x) => {
    const gun = makeCelMesh(new THREE.CylinderGeometry(0.055, 0.075, 0.85, 6), pal.gold, 0.02);
    gun.rotation.x = Math.PI / 2;
    gun.position.set(x, -0.1, -1.35);
    root.add(gun);
  });

  // Folding swept crimson delta wings (true swept fighter-jet delta shape!)
  const makeDeltaWingGeo = (sign) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.75);
    shape.lineTo(sign * 1.95, 0.48);
    shape.lineTo(sign * 1.72, 0.92);
    shape.lineTo(0, 0.72);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
    geo.rotateX(Math.PI / 2);
    return geo;
  };
  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.56, 0.04, 0.15);
  const leftWing = makeCelMesh(makeDeltaWingGeo(-1), pal.red, 0.03);
  leftWingPivot.add(leftWing);
  const leftTip = makeCelMesh(new THREE.BoxGeometry(0.12, 0.48, 0.65), pal.gold, 0.02);
  leftTip.position.set(-1.82, 0.2, 0.66);
  leftWingPivot.add(leftTip);
  root.add(leftWingPivot);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.56, 0.04, 0.15);
  const rightWing = makeCelMesh(makeDeltaWingGeo(1), pal.red, 0.03);
  rightWingPivot.add(rightWing);
  const rightTip = makeCelMesh(new THREE.BoxGeometry(0.12, 0.48, 0.65), pal.gold, 0.02);
  rightTip.position.set(1.82, 0.2, 0.66);
  rightWingPivot.add(rightTip);
  root.add(rightWingPivot);

  // Twin tail fins
  [-0.36, 0.36].forEach((x, idx) => {
    const fin = makeCelMesh(new THREE.BoxGeometry(0.1, 0.72, 0.7), pal.red, 0.025);
    fin.position.set(x, 0.42, 0.98);
    fin.rotation.z = idx === 0 ? 0.25 : -0.25;
    root.add(fin);
  });

  // Twin Rear Afterburner Thrusters + Glowing Flame Cones
  const flames = [];
  [-0.3, 0.3].forEach((x) => {
    const nozzle = makeCelMesh(new THREE.CylinderGeometry(0.2, 0.26, 0.45, 8), pal.gunmetal, 0.025);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(x, -0.02, 1.38);
    root.add(nozzle);

    const flameMat = new THREE.MeshBasicMaterial({ color: 0x44f0ff, transparent: true, opacity: 0.92 });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.65, 8), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(x, -0.02, 2.35);
    root.add(flame);

    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.05, 8), coreMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(x, -0.02, 2.05);
    root.add(core);

    flames.push(flame, core);
  });

  return {
    root,
    leftWingPivot,
    rightWingPivot,
    flames,
    setWingFold(t) {
      // t = 0: spread flat for flight; t = 1: folded straight up for head docking!
      leftWingPivot.rotation.z = -t * (Math.PI * 0.46);
      rightWingPivot.rotation.z = t * (Math.PI * 0.46);
    },
    pulseFlames(time, boost = 1.0) {
      const flick = 0.85 + Math.sin(time * 42) * 0.22;
      flames.forEach((f, idx) => {
        const s = (idx % 2 === 0 ? 1.0 : 0.8) * boost * flick;
        f.scale.set(1, s, 1);
      });
    },
  };
}

// ============================================================
// 2. KENJI PILOT (3D Cel-Shaded Pilot for the Launch Chute!)
// ============================================================
export function createKenjiPilot() {
  const pal = makeVyberPalette();
  const skinMat = createCelMaterial(0xf7c9a6, { metallic: 0.15, rimStrength: 0.4 });
  const root = new THREE.Group();

  // Sliding seated/reclined pilot posture (feet forward along -Z!)
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Torso (sculpted athletic 70s racing jumpsuit silhouette)
  const torso = makeCelMesh(new THREE.CylinderGeometry(0.36, 0.28, 0.92, 10), pal.white, 0.03);
  torso.scale.set(1.15, 1, 0.72);
  torso.position.set(0, 0.56, 0.22);
  torso.rotation.x = 0.68;
  bodyGroup.add(torso);

  const chestStripe = makeCelMesh(new THREE.CylinderGeometry(0.39, 0.36, 0.32, 10), pal.red, 0.022);
  chestStripe.scale.set(1.15, 1, 0.75);
  chestStripe.position.set(0, 0.72, 0.08);
  chestStripe.rotation.x = 0.68;
  bodyGroup.add(chestStripe);

  // Sculpted shoulder pads on pilot suit
  [-0.38, 0.38].forEach((sx) => {
    const sh = makeCelMesh(new THREE.SphereGeometry(0.19, 8, 8), pal.red, 0.02);
    sh.position.set(sx, 0.78, 0.02);
    bodyGroup.add(sh);
  });

  // Iconic bright yellow scarf trailing dynamically behind Kenji!
  const scarfParts = [];
  for (let i = 0; i < 4; i++) {
    const seg = makeCelMesh(new THREE.BoxGeometry(0.24 - i * 0.03, 0.08, 0.42), pal.gold, 0.02);
    seg.position.set(0.18 + i * 0.06, 0.92 + i * 0.08, 0.55 + i * 0.36);
    bodyGroup.add(seg);
    scarfParts.push(seg);
  }

  // Head + 70s White & Red Pilot Helmet with Amber Visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.08, -0.05);
  bodyGroup.add(headGroup);

  const helmet = makeCelMesh(new THREE.SphereGeometry(0.32, 12, 10), pal.white, 0.03);
  headGroup.add(helmet);

  const helmetStripe = makeCelMesh(new THREE.BoxGeometry(0.14, 0.36, 0.62), pal.red, 0.02);
  helmetStripe.position.set(0, 0.14, 0);
  headGroup.add(helmetStripe);

  const visor = makeCelMesh(new THREE.BoxGeometry(0.46, 0.18, 0.26), pal.glass, 0.02);
  visor.position.set(0, 0.12, -0.22);
  visor.rotation.x = -0.3;
  headGroup.add(visor);

  const face = makeCelMesh(new THREE.BoxGeometry(0.32, 0.22, 0.16), skinMat, 0.015);
  face.position.set(0, -0.04, -0.24);
  headGroup.add(face);

  // Legs extended forward along chute (-Z)
  [-0.2, 0.2].forEach((x) => {
    const leg = makeCelMesh(new THREE.CylinderGeometry(0.14, 0.12, 1.1, 8), pal.white, 0.025);
    leg.rotation.x = Math.PI / 2 - 0.15;
    leg.position.set(x, 0.22, -0.55);
    bodyGroup.add(leg);

    const boot = makeCelMesh(new THREE.BoxGeometry(0.22, 0.28, 0.45), pal.red, 0.025);
    boot.position.set(x, 0.26, -1.12);
    bodyGroup.add(boot);
  });

  // Arms braced back/out for balance
  [-0.45, 0.45].forEach((x) => {
    const arm = makeCelMesh(new THREE.CylinderGeometry(0.1, 0.09, 0.72, 7), pal.red, 0.025);
    arm.rotation.z = x > 0 ? -0.45 : 0.45;
    arm.rotation.x = 0.4;
    arm.position.set(x, 0.65, 0.08);
    bodyGroup.add(arm);
  });

  return {
    root,
    bodyGroup,
    scarfParts,
    animate(time, tilt = 0) {
      bodyGroup.rotation.z = -tilt * 0.45;
      scarfParts.forEach((s, idx) => {
        s.position.y = 0.95 + idx * 0.08 + Math.sin(time * 22 - idx * 1.1) * 0.07;
        s.rotation.x = Math.sin(time * 20 - idx) * 0.22;
        s.rotation.z = -tilt * 0.3 + Math.cos(time * 16 - idx) * 0.15;
      });
    },
  };
}

// ============================================================
// 3. VYBER 5 — Heroic 50-Meter 1978 Super Robot!
// ============================================================
export function createVyber5() {
  const pal = makeVyberPalette();
  const root = new THREE.Group();

  // Pelvis / Center of mass (y = 8.4)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 8.4, 0);
  root.add(pelvis);

  // Crimson armored pelvic guard + golden waist V-crest
  const waistCore = makeCelMesh(new THREE.BoxGeometry(3.2, 1.8, 2.3), pal.red, 0.07);
  pelvis.add(waistCore);

  const beltWhite = makeCelMesh(new THREE.BoxGeometry(3.45, 0.52, 2.5), pal.white, 0.05);
  beltWhite.position.set(0, 0.72, 0);
  pelvis.add(beltWhite);

  const beltBuckle = makeCelMesh(new THREE.BoxGeometry(1.1, 1.05, 0.55), pal.gold, 0.05);
  beltBuckle.position.set(0, 0.55, 1.25);
  beltBuckle.rotation.z = Math.PI / 4;
  pelvis.add(beltBuckle);

  // --- LEGS (Heroic flared 1978 Mazinger/Grendizer proportions!) ---
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 1.35, -0.7, 0);
    pelvis.add(hip);

    // Ivory muscular thigh
    const thigh = makeCelMesh(new THREE.CylinderGeometry(0.82, 0.72, 3.6, 10), pal.white, 0.065);
    thigh.position.set(0, -1.8, 0);
    hip.add(thigh);

    // Knee joint
    const knee = new THREE.Group();
    knee.position.set(0, -3.7, 0);
    hip.add(knee);

    const kneeCap = makeCelMesh(new THREE.BoxGeometry(1.2, 1.1, 1.45), pal.red, 0.055);
    kneeCap.position.set(0, 0.1, 0.38);
    knee.add(kneeCap);

    // Flared Cobalt Blue armored shin
    const shin = makeCelMesh(new THREE.CylinderGeometry(0.88, 1.28, 3.8, 10), pal.blue, 0.07);
    shin.position.set(0, -1.9, 0);
    knee.add(shin);

    // Lateral gold leg-fins
    const fin = makeCelMesh(new THREE.BoxGeometry(0.24, 2.2, 1.0), pal.gold, 0.045);
    fin.position.set(side * 1.15, -1.6, -0.15);
    fin.rotation.z = side * -0.16;
    knee.add(fin);

    // Heavy Crimson Super-Robot Boots
    const foot = makeCelMesh(new THREE.BoxGeometry(2.15, 1.25, 3.35), pal.red, 0.07);
    foot.position.set(0, -3.65, 0.45);
    knee.add(foot);

    const toeCap = makeCelMesh(new THREE.BoxGeometry(1.8, 0.65, 1.1), pal.gold, 0.05);
    toeCap.position.set(0, -3.85, 1.9);
    knee.add(toeCap);

    return { hip, knee };
  }
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // --- UPPER TORSO (Broad Heroic V-Shape) ---
  const torso = new THREE.Group();
  torso.position.set(0, 1.0, 0);
  pelvis.add(torso);

  // Tapered abdomen
  const abs = makeCelMesh(new THREE.CylinderGeometry(1.8, 1.42, 1.9, 8), pal.white, 0.065);
  abs.position.set(0, 0.9, 0);
  torso.add(abs);

  // Massive Cobalt Blue Tapered Heroic Chest Core (matches title_bg.jpg!)
  const chest = makeCelMesh(new THREE.CylinderGeometry(2.85, 2.05, 3.6, 8), pal.blue, 0.08);
  chest.scale.set(1.06, 1.0, 0.66);
  chest.rotation.y = Math.PI / 8;
  chest.position.set(0, 3.2, 0.05);
  torso.add(chest);

  // Iconic Crimson V-Shaped PHOTON CYCLONE (Breast Fire!) Chest Chevron!
  const chestPlates = [];
  const vShape = new THREE.Shape();
  vShape.moveTo(0, -1.35);
  vShape.lineTo(2.75, 1.05);
  vShape.lineTo(2.45, 1.52);
  vShape.lineTo(0, -0.18);
  vShape.lineTo(-2.45, 1.52);
  vShape.lineTo(-2.75, 1.05);
  vShape.closePath();
  const vGeo = new THREE.ExtrudeGeometry(vShape, { depth: 0.55, bevelEnabled: false });
  const vChest = makeCelMesh(vGeo, pal.chestGlow, 0.055);
  vChest.position.set(0, 3.25, 1.48);
  torso.add(vChest);
  chestPlates.push(vChest);

  // Central Golden V-Crest emblem on sternum
  const sternum = makeCelMesh(new THREE.OctahedronGeometry(0.56, 0), pal.gold, 0.045);
  sternum.scale.set(0.85, 1.35, 0.55);
  sternum.position.set(0, 2.2, 1.98);
  torso.add(sternum);

  // High armored heroic collar
  const collar = makeCelMesh(new THREE.CylinderGeometry(1.5, 1.85, 0.95, 10), pal.gold, 0.055);
  collar.position.set(0, 5.15, 0);
  torso.add(collar);

  // --- ICONIC SUPER ROBOT HEAD (Sculpted Samurai Helmet + Crown Docking Socket!) ---
  const head = new THREE.Group();
  head.position.set(0, 6.25, 0.15);
  torso.add(head);

  // Sculpted Cobalt Samurai Helmet Dome (beveled cylinder + dome cap!)
  const helmet = makeCelMesh(new THREE.CylinderGeometry(1.22, 1.38, 2.15, 10), pal.blue, 0.065);
  helmet.rotation.y = Math.PI / 10;
  head.add(helmet);

  const helmetCrown = makeCelMesh(new THREE.SphereGeometry(1.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), pal.blue, 0.055);
  helmetCrown.position.y = 0.85;
  head.add(helmetCrown);

  // Classic Ivory Samurai Faceplate + Mouth-vent grille
  const faceplate = makeCelMesh(new THREE.BoxGeometry(1.48, 1.35, 0.52), pal.white, 0.045);
  faceplate.position.set(0, -0.25, 1.02);
  head.add(faceplate);

  // Chin guard (crimson)
  const chin = makeCelMesh(new THREE.BoxGeometry(0.65, 0.42, 0.58), pal.red, 0.035);
  chin.position.set(0, -0.92, 1.15);
  head.add(chin);

  // Mouth vents (dark gunmetal slits)
  for (let v = 0; v < 3; v++) {
    const vent = makeCelMesh(new THREE.BoxGeometry(0.85, 0.1, 0.15), pal.gunmetal, 0.015);
    vent.position.set(0, -0.45 - v * 0.17, 1.3);
    head.add(vent);
  }

  // Fierce Glowing Optical Eyes (Start OFF before Jet docking -> BLAZE GOLD on activation!)
  const eyeMat = pal.eyeOff.clone();
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.18), eyeMat);
  leftEye.position.set(-0.44, 0.18, 1.24);
  leftEye.rotation.z = -0.14;
  head.add(leftEye);

  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.18), eyeMat);
  rightEye.position.set(0.44, 0.18, 1.24);
  rightEye.rotation.z = 0.14;
  head.add(rightEye);

  // Twin Swept Golden V-Horns (THUNDER CREST!)
  [-1, 1].forEach((side) => {
    const horn = makeCelMesh(new THREE.BoxGeometry(2.2, 0.36, 0.26), pal.gold, 0.045);
    horn.position.set(side * 1.05, 1.15, 1.1);
    horn.rotation.z = side * 0.48;
    horn.rotation.y = side * -0.22;
    head.add(horn);

    // Side ear-pods (classic Mazinger/Grendizer thunder bolts!)
    const ear = makeCelMesh(new THREE.CylinderGeometry(0.42, 0.36, 0.55, 8), pal.red, 0.04);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(side * 1.28, 0.1, 0.1);
    head.add(ear);
  });

  // Crown Forehead Gem
  const foreheadGem = makeCelMesh(new THREE.OctahedronGeometry(0.34, 0), pal.red, 0.03);
  foreheadGem.position.set(0, 0.72, 1.28);
  head.add(foreheadGem);

  // Recessed Glowing Docking Bay on Top of Head (where Vyber Jet lands!)
  const dockBay = makeCelMesh(new THREE.BoxGeometry(1.25, 0.35, 1.65), pal.gunmetal, 0.03);
  dockBay.position.set(0, 1.12, -0.05);
  head.add(dockBay);

  const dockLightMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.85 });
  const dockBeacon = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 16), dockLightMat);
  dockBeacon.rotation.x = -Math.PI / 2;
  dockBeacon.position.set(0, 1.35, -0.05);
  head.add(dockBeacon);

  // Docked Vyber Jet model sitting neatly inside the crown (hidden until docking completes!)
  const dockedJet = createVyberJet();
  dockedJet.root.scale.setScalar(0.55);
  dockedJet.root.position.set(0, 1.35, 0.05);
  dockedJet.root.rotation.y = Math.PI; // Nose faces forward (+Z)
  dockedJet.setWingFold(1.0);
  dockedJet.flames.forEach((f) => (f.visible = false));
  dockedJet.root.visible = false;
  head.add(dockedJet.root);

  // --- DORSAL JET SCRANDER / PHOTONIC WINGS ---
  const backpack = new THREE.Group();
  backpack.position.set(0, 3.6, -1.75);
  torso.add(backpack);

  const packBody = makeCelMesh(new THREE.BoxGeometry(2.8, 2.5, 1.15), pal.gunmetal, 0.06);
  backpack.add(packBody);

  const wingLeft = new THREE.Group();
  wingLeft.position.set(-1.3, 0.5, -0.2);
  const wLMesh = makeCelMesh(new THREE.BoxGeometry(4.8, 1.5, 0.25), pal.red, 0.055);
  wLMesh.position.set(-2.3, 0.55, 0);
  wLMesh.rotation.z = -0.28;
  wingLeft.add(wLMesh);
  const wLGold = makeCelMesh(new THREE.BoxGeometry(4.5, 0.32, 0.32), pal.gold, 0.035);
  wLGold.position.set(-2.2, 1.2, 0);
  wLGold.rotation.z = -0.28;
  wingLeft.add(wLGold);
  backpack.add(wingLeft);

  const wingRight = new THREE.Group();
  wingRight.position.set(1.3, 0.5, -0.2);
  const wRMesh = makeCelMesh(new THREE.BoxGeometry(4.8, 1.5, 0.25), pal.red, 0.055);
  wRMesh.position.set(2.3, 0.55, 0);
  wRMesh.rotation.z = 0.28;
  wingRight.add(wRMesh);
  const wRGold = makeCelMesh(new THREE.BoxGeometry(4.5, 0.32, 0.32), pal.gold, 0.035);
  wRGold.position.set(2.2, 1.2, 0);
  wRGold.rotation.z = 0.28;
  wingRight.add(wRGold);
  backpack.add(wingRight);

  // --- ARMS (With Detachable Rocket Punch Right Forearm + Deployable Vyber Lancer!) ---
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 3.25, 4.35, 0.05);
    torso.add(shoulder);

    // Classic Super Robot Pauldron
    const pauldron = makeCelMesh(new THREE.BoxGeometry(1.9, 1.8, 2.2), pal.red, 0.065);
    pauldron.position.set(side * 0.25, 0.25, 0);
    pauldron.rotation.z = side * -0.18;
    shoulder.add(pauldron);

    const pauldronTrim = makeCelMesh(new THREE.BoxGeometry(2.05, 0.32, 2.3), pal.gold, 0.04);
    pauldronTrim.position.set(side * 0.25, 1.1, 0);
    pauldronTrim.rotation.z = side * -0.18;
    shoulder.add(pauldronTrim);

    // Upper Arm (Ivory White)
    const upperArm = makeCelMesh(new THREE.CylinderGeometry(0.68, 0.62, 2.6, 10), pal.white, 0.055);
    upperArm.position.set(side * 0.25, -1.55, 0);
    shoulder.add(upperArm);

    // Elbow Pivot
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.25, -2.95, 0);
    shoulder.add(elbow);

    // Detachable Rocket Forearm Group!
    const forearmGroup = new THREE.Group();
    elbow.add(forearmGroup);

    // Wrist collar ring (gold)
    const cuff = makeCelMesh(new THREE.CylinderGeometry(0.95, 0.95, 0.45, 10), pal.gold, 0.045);
    cuff.position.set(0, -0.35, 0);
    forearmGroup.add(cuff);

    // Forearm gauntlet (Blue with Crimson Blades!)
    const forearm = makeCelMesh(new THREE.CylinderGeometry(0.88, 0.72, 2.75, 10), pal.blue, 0.065);
    forearm.position.set(0, -1.8, 0);
    forearmGroup.add(forearm);

    const bladeFin = makeCelMesh(new THREE.BoxGeometry(0.22, 2.1, 0.85), pal.red, 0.04);
    bladeFin.position.set(side * 0.85, -1.75, -0.15);
    forearmGroup.add(bladeFin);

    // Heavy Armored Super-Robot Fist
    const fist = makeCelMesh(new THREE.BoxGeometry(1.35, 1.35, 1.4), pal.white, 0.06);
    fist.position.set(0, -3.5, 0.08);
    forearmGroup.add(fist);

    // Rocket thruster flame cone at back of forearm (visible during KNUCKLE ROCKET!)
    const rocketFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 3.6, 10),
      new THREE.MeshBasicMaterial({ color: 0xff9d2e, transparent: true, opacity: 0.92 })
    );
    rocketFlame.position.set(0, 1.85, 0);
    rocketFlame.visible = false;
    forearmGroup.add(rocketFlame);

    return { shoulder, elbow, forearmGroup, fist, rocketFlame };
  }
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // --- VYBER LANCER (Twin Crescent Halberd Blade attached to Right Fist!) ---
  const lancer = new THREE.Group();
  lancer.position.set(0, -3.6, 0.45);
  lancer.rotation.x = Math.PI / 2;
  rightArm.forearmGroup.add(lancer);

  const shaft = makeCelMesh(new THREE.CylinderGeometry(0.16, 0.16, 13.5, 8), pal.gold, 0.035);
  lancer.add(shaft);

  [-1, 1].forEach((end) => {
    const guard = makeCelMesh(new THREE.BoxGeometry(1.1, 0.65, 0.45), pal.red, 0.035);
    guard.position.set(0, end * 5.2, 0);
    lancer.add(guard);

    // Glowing photonic crescent blade!
    const blade = makeCelMesh(new THREE.ConeGeometry(1.05, 3.8, 4), pal.cyanGlow, 0.04, 0x0066aa);
    blade.scale.set(0.28, 1.0, 1.25);
    blade.position.set(0, end * 7.2, 0.35);
    blade.rotation.x = end === 1 ? 0 : Math.PI;
    lancer.add(blade);
  });
  lancer.visible = false;

  // --- PHOTON BARRIER SHIELD (visible during Guard / Parry!) ---
  const barrierMat = new THREE.MeshBasicMaterial({
    color: 0x3ae8ff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const barrier = new THREE.Mesh(new THREE.CircleGeometry(6.4, 6), barrierMat);
  barrier.position.set(0, 11.2, 4.2);
  barrier.visible = false;
  root.add(barrier);

  const state = {
    activated: false,
  };

  return {
    root,
    pelvis,
    torso,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    wingLeft,
    wingRight,
    dockedJet,
    dockBeacon,
    lancer,
    barrier,
    chestPlates,
    pal,
    eyeMat,
    setActivated(on) {
      state.activated = on;
      dockedJet.root.visible = on;
      dockBeacon.visible = !on;
      if (on) {
        eyeMat.uniforms.uColor.value.setHex(0xffe64d);
        eyeMat.uniforms.uEmissive.value.setHex(0xffb300);
      } else {
        eyeMat.uniforms.uColor.value.setHex(0x1d2330);
        eyeMat.uniforms.uEmissive.value.setHex(0x000000);
      }
    },
    setChestGlow(intensity) {
      // Glowing molten orange/gold during Photon Cyclone / Nova Finalizer!
      pal.chestGlow.uniforms.uEmissive.value.setRGB(
        intensity * 1.4,
        intensity * 0.65,
        intensity * 0.1
      );
    },
    setWingsSpread(t) {
      // t=0 folded back, t=1 dramatically flared wide!
      wingLeft.rotation.y = (1 - t) * 0.65;
      wingRight.rotation.y = -(1 - t) * 0.65;
      wingLeft.rotation.z = t * 0.18;
      wingRight.rotation.z = -t * 0.18;
    },
    resetPose() {
      pelvis.position.set(0, 8.4, 0);
      pelvis.rotation.set(0, 0, 0);
      torso.rotation.set(0, 0, 0);
      head.rotation.set(0, 0, 0);
      leftArm.shoulder.rotation.set(-0.22, 0.12, -0.25);
      leftArm.elbow.rotation.set(-0.55, 0, 0);
      rightArm.shoulder.rotation.set(-0.22, -0.12, 0.25);
      rightArm.elbow.rotation.set(-0.55, 0, 0);
      rightArm.forearmGroup.position.set(0, 0, 0);
      rightArm.forearmGroup.rotation.set(0, 0, 0);
      rightArm.rocketFlame.visible = false;
      leftLeg.hip.rotation.set(-0.08, 0.1, -0.09);
      leftLeg.knee.rotation.set(0.14, 0, 0);
      rightLeg.hip.rotation.set(0.08, -0.1, 0.09);
      rightLeg.knee.rotation.set(0.14, 0, 0);
      lancer.visible = false;
      barrier.visible = false;
      this.setChestGlow(0);
    },
    animateIdle(time) {
      // Powerful heroic breathing & subtle readiness stance
      const breath = Math.sin(time * 2.4);
      pelvis.position.y = 8.4 + breath * 0.14;
      torso.rotation.x = 0.03 + breath * 0.02;
      leftArm.shoulder.rotation.z = -0.26 - breath * 0.04;
      rightArm.shoulder.rotation.z = 0.26 + breath * 0.04;
      wingLeft.rotation.y = 0.12 + breath * 0.04;
      wingRight.rotation.y = -0.12 - breath * 0.04;
    },
  };
}

// ============================================================
// 4. GALGORA-X — Alien Saucer Beast / Mechanical Beast Boss!
// ============================================================
export function createGalgoraX() {
  const violet = createCelMaterial(0x4b2273, { metallic: 0.78, rimColor: 0xff4081, rimStrength: 0.7 });
  const obsidian = createCelMaterial(0x1f182a, { metallic: 0.82, rimColor: 0xc24dff, rimStrength: 0.55 });
  const crimson = createCelMaterial(0xd81b48, { metallic: 0.85, rimColor: 0xff9100, rimStrength: 0.7 });
  const boneGold = createCelMaterial(0xe3bd4c, { metallic: 0.72, rimColor: 0xffe082, rimStrength: 0.6 });
  const eyeGlow = createCelMaterial(0xff2a55, { emissive: 0xff1133, metallic: 1.0, rimStrength: 1.0 });
  const coreMat = createCelMaterial(0xff1e7a, { emissive: 0xc5005a, metallic: 1.0, rimStrength: 1.0 });

  const root = new THREE.Group();

  const pelvis = new THREE.Group();
  pelvis.position.set(0, 8.8, 0);
  root.add(pelvis);

  const hipBlock = makeCelMesh(new THREE.BoxGeometry(4.2, 2.2, 3.0), obsidian, 0.08);
  pelvis.add(hipBlock);

  // Heavy clawed alien legs
  function buildAlienLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 1.8, -0.8, 0);
    pelvis.add(hip);

    const thigh = makeCelMesh(new THREE.CylinderGeometry(1.15, 0.95, 3.9, 8), violet, 0.075);
    thigh.position.set(0, -1.9, 0);
    hip.add(thigh);

    const kneeSpike = makeCelMesh(new THREE.ConeGeometry(0.6, 1.8, 5), boneGold, 0.05);
    kneeSpike.rotation.x = Math.PI / 2;
    kneeSpike.position.set(0, -3.5, 1.15);
    hip.add(kneeSpike);

    const shin = makeCelMesh(new THREE.CylinderGeometry(1.05, 1.65, 4.1, 8), obsidian, 0.08);
    shin.position.set(0, -5.6, 0);
    hip.add(shin);

    const foot = makeCelMesh(new THREE.BoxGeometry(2.7, 1.4, 3.9), crimson, 0.08);
    foot.position.set(0, -7.6, 0.55);
    hip.add(foot);

    return { hip };
  }
  const leftLeg = buildAlienLeg(-1);
  const rightLeg = buildAlienLeg(1);

  // Massive hunched alien beast torso
  const torso = new THREE.Group();
  torso.position.set(0, 1.3, 0);
  pelvis.add(torso);

  const chest = makeCelMesh(new THREE.BoxGeometry(6.4, 4.6, 4.0), violet, 0.09);
  chest.position.set(0, 3.0, 0);
  torso.add(chest);

  // Glowing Disintegration Core Orb in chest (pulses ominously!)
  const chestCore = new THREE.Mesh(new THREE.SphereGeometry(1.42, 14, 12), coreMat);
  chestCore.position.set(0, 3.05, 1.85);
  torso.add(chestCore);

  // Breakable Vega Armor Rib Plates over chest & shoulders!
  const armorPlates = [];
  [-1, 1].forEach((side) => {
    for (let r = 0; r < 2; r++) {
      const rib = makeCelMesh(new THREE.BoxGeometry(2.3, 0.72, 0.68), boneGold, 0.055);
      rib.position.set(side * 1.45, 2.25 + r * 1.45, 2.25);
      rib.rotation.z = side * -0.25;
      torso.add(rib);
      armorPlates.push(rib);
    }
  });

  // Back saucer-ring fins (classic Vega Saucer Beast silhouette!)
  const saucerHalo = makeCelMesh(new THREE.TorusGeometry(4.6, 0.48, 8, 18), crimson, 0.065);
  saucerHalo.position.set(0, 4.2, -2.2);
  torso.add(saucerHalo);

  // Menacing Horned Oni-Saucer Head with glowing scanning Cyclops Mono-Eye!
  const head = new THREE.Group();
  head.position.set(0, 6.2, 0.5);
  torso.add(head);

  const skull = makeCelMesh(new THREE.OctahedronGeometry(1.85, 1), obsidian, 0.075);
  skull.scale.set(1.15, 0.95, 1.15);
  head.add(skull);

  const eyeSlit = makeCelMesh(new THREE.BoxGeometry(2.35, 0.52, 0.65), crimson, 0.04);
  eyeSlit.position.set(0, 0.1, 1.45);
  head.add(eyeSlit);

  const monoEye = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), eyeGlow);
  monoEye.position.set(0, 0.1, 1.78);
  head.add(monoEye);

  // Curved jagged demonic alien horns
  [-1, 1].forEach((side) => {
    const horn1 = makeCelMesh(new THREE.ConeGeometry(0.52, 3.5, 6), boneGold, 0.055);
    horn1.position.set(side * 1.55, 1.65, 0.2);
    horn1.rotation.z = side * -0.52;
    head.add(horn1);

    const horn2 = makeCelMesh(new THREE.ConeGeometry(0.35, 2.2, 6), crimson, 0.045);
    horn2.position.set(side * 2.1, 0.4, 0.1);
    horn2.rotation.z = side * -1.1;
    head.add(horn2);
  });

  // --- RIGHT ARM: GIGANTIC SPIKED GRAVITON MACE! ---
  const rightArm = new THREE.Group();
  rightArm.position.set(4.1, 4.5, 0.1);
  torso.add(rightArm);

  const rPauldron = makeCelMesh(new THREE.DodecahedronGeometry(1.75, 0), crimson, 0.075);
  rightArm.add(rPauldron);
  armorPlates.push(rPauldron);

  const rUpper = makeCelMesh(new THREE.CylinderGeometry(0.95, 0.85, 3.8, 8), obsidian, 0.07);
  rUpper.position.set(0.35, -2.1, 0);
  rightArm.add(rUpper);

  // Huge Spiked Wrecking Ball / Graviton Mace
  const maceHead = makeCelMesh(new THREE.DodecahedronGeometry(2.15, 0), obsidian, 0.085);
  maceHead.position.set(0.45, -5.2, 0.45);
  rightArm.add(maceHead);

  const spikeDirs = [
    [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    [0.7, -0.7, 0.5], [-0.7, -0.7, 0.5],
  ];
  spikeDirs.forEach(([dx, dy, dz]) => {
    const sp = makeCelMesh(new THREE.ConeGeometry(0.45, 1.55, 5), boneGold, 0.04);
    sp.position.set(0.45 + dx * 2.1, -5.2 + dy * 2.1, 0.45 + dz * 2.1);
    sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
    rightArm.add(sp);
  });

  // --- LEFT ARM: TRIPLE-CLAW PLASMA CANNON ---
  const leftArm = new THREE.Group();
  leftArm.position.set(-4.1, 4.5, 0.1);
  torso.add(leftArm);

  const lPauldron = makeCelMesh(new THREE.DodecahedronGeometry(1.75, 0), crimson, 0.075);
  leftArm.add(lPauldron);
  armorPlates.push(lPauldron);

  const lUpper = makeCelMesh(new THREE.CylinderGeometry(0.95, 1.15, 4.8, 8), violet, 0.075);
  lUpper.position.set(-0.35, -2.6, 0.25);
  leftArm.add(lUpper);

  const cannonMuzzle = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 10), coreMat);
  cannonMuzzle.position.set(-0.35, -5.2, 0.45);
  leftArm.add(cannonMuzzle);

  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2;
    const claw = makeCelMesh(new THREE.ConeGeometry(0.38, 2.2, 5), boneGold, 0.045);
    claw.position.set(-0.35 + Math.cos(a) * 0.95, -5.8, 0.45 + Math.sin(a) * 0.95);
    claw.rotation.x = Math.PI;
    leftArm.add(claw);
  }

  return {
    root,
    pelvis,
    torso,
    head,
    monoEye,
    chestCore,
    coreMat,
    saucerHalo,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    armorPlates,
    setArmorBroken(broken) {
      // Hide front rib plates when armor is cracked/broken!
      armorPlates.slice(0, 4).forEach((p) => {
        p.visible = !broken;
      });
    },
    setOverdrive(active) {
      if (active) {
        coreMat.uniforms.uEmissive.value.setHex(0xff3300);
        coreMat.uniforms.uColor.value.setHex(0xffdd44);
      } else {
        coreMat.uniforms.uEmissive.value.setHex(0xc5005a);
        coreMat.uniforms.uColor.value.setHex(0xff1e7a);
      }
    },
    resetPose() {
      pelvis.position.set(0, 8.8, 0);
      pelvis.rotation.set(0, 0, 0);
      torso.rotation.set(0.08, 0, 0);
      rightArm.rotation.set(-0.3, 0, 0.22);
      leftArm.rotation.set(-0.25, 0, -0.22);
    },
    animateIdle(time, overdrive = false) {
      const rate = overdrive ? 4.4 : 2.1;
      const b = Math.sin(time * rate);
      pelvis.position.y = 8.8 + b * 0.22;
      torso.rotation.x = 0.08 + b * 0.035;
      saucerHalo.rotation.z = time * (overdrive ? 2.4 : 0.7);
      monoEye.position.x = Math.sin(time * 2.7) * 0.62;
      const coreScale = 1.0 + Math.sin(time * (overdrive ? 12 : 5)) * (overdrive ? 0.18 : 0.08);
      chestCore.scale.setScalar(coreScale);
    },
  };
}

// ============================================================
// 5. ENVIRONMENTS: LAUNCH CHUTE, CANYON SILO & NEO-TOKYO BAY
// ============================================================
export function createChuteEnvironment() {
  const group = new THREE.Group();

  const wallMat = createCelMaterial(0x3a486e, { metallic: 0.75, fogColor: 0x0d1530, fogNear: 45, fogFar: 170 });
  const floorMat = createCelMaterial(0xd8dfe8, { metallic: 0.9, fogColor: 0x0d1530, fogNear: 45, fogFar: 170 });
  const stripeMat = createCelMaterial(0xffb822, { emissive: 0x442800, metallic: 0.6, fogColor: 0x0d1530, fogNear: 45, fogFar: 170 });
  const redLightMat = new THREE.MeshBasicMaterial({ color: 0xff3040 });
  const cyanStripMat = new THREE.MeshBasicMaterial({ color: 0x35e6ff });

  // Segmented scrolling tunnel rings so the chute stretches infinitely forward!
  const segments = [];
  const segLen = 12;
  const segCount = 16;

  for (let i = 0; i < segCount; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, 0, -i * segLen);

    // Full 360-degree closed futuristic 1978 tunnel tube (no open seam!)
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(4.85, 4.85, segLen + 0.2, 16, 1, true),
      wallMat
    );
    tube.rotation.x = Math.PI / 2;
    tube.material.side = THREE.BackSide;
    seg.add(tube);

    // Gleaming metallic curved slide trough directly underneath Kenji along the BOTTOM (-Y)!
    const slideFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(4.55, 4.55, segLen + 0.15, 12, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
      floorMat
    );
    slideFloor.rotation.x = Math.PI / 2;
    slideFloor.rotation.y = Math.PI;
    slideFloor.material.side = THREE.DoubleSide;
    seg.add(slideFloor);

    // Structural rib ring + hazard gold stripe
    const rib = makeCelMesh(new THREE.TorusGeometry(4.52, 0.26, 6, 18), stripeMat, 0.03);
    rib.position.set(0, 0, 0);
    seg.add(rib);

    // Overhead illuminated photonic skylight strip along ceiling (+Y)
    const skylight = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, segLen * 0.7), cyanStripMat);
    skylight.position.set(0, 4.35, 0);
    seg.add(skylight);

    // Glowing cyan guide rails & pulsing red klaxon beacons on left & right walls
    [-4.05, 4.05].forEach((x) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, segLen * 0.78), cyanStripMat);
      rail.position.set(x, -0.9, 0);
      seg.add(rail);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 1.8), redLightMat);
      lamp.position.set(x * 0.82, 2.75, 0);
      seg.add(lamp);
    });

    group.add(seg);
    segments.push(seg);
  }

  // Bright Hangar Drop-Gate light at end of tunnel
  const exitGlow = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd26b })
  );
  exitGlow.position.set(0, 0, -segLen * (segCount - 1));
  group.add(exitGlow);

  return { group, segments, segLen, segCount, exitGlow };
}

export function createCanyonEnvironment() {
  const group = new THREE.Group();

  const cliffMat = createCelMaterial(0x6b3f44, { metallic: 0.15, rimColor: 0xff9b4a, rimStrength: 0.65 });
  const darkRockMat = createCelMaterial(0x3f2438, { metallic: 0.12, rimColor: 0xff7043, rimStrength: 0.45 });
  const waterMat = createCelMaterial(0x1f4978, { metallic: 0.9, rimColor: 0xffb74d, rimStrength: 0.75 });
  const concreteMat = createCelMaterial(0x9ca4b4, { metallic: 0.35 });
  const gantryMat = createCelMaterial(0xe04832, { metallic: 0.65 });

  // Shimmering twilight canyon river & bay floor
  const river = new THREE.Mesh(new THREE.PlaneGeometry(520, 900), waterMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -14, -300);
  group.add(river);

  // Dramatic terraced cel-shaded mountain mesas & craggy anime cliffs framing the gorge!
  for (let i = 0; i < 24; i++) {
    const z = 40 - i * 28;
    [-1, 1].forEach((side) => {
      const h = 34 + ((i * 19 + (side > 0 ? 7 : 0)) % 34);
      const w = 22 + ((i * 13) % 16);
      // Flat-topped anime terraced canyon cliff (CylinderGeometry with flat top looks WAY more 1978 Toei!)
      const cliff = makeCelMesh(
        new THREE.CylinderGeometry(w * 0.42, w, h, 7),
        i % 2 === 0 ? cliffMat : darkRockMat,
        0.18
      );
      cliff.position.set(side * (38 + ((i * 11) % 14)), h * 0.38 - 16, z);
      cliff.rotation.y = i * 0.7;
      group.add(cliff);
    });
  }

  // Sunlit orange river shimmer reflection streak down the gorge center
  const shimmerMat = new THREE.MeshBasicMaterial({ color: 0xffc66b, transparent: true, opacity: 0.4 });
  const riverStreak = new THREE.Mesh(new THREE.PlaneGeometry(14, 580), shimmerMat);
  riverStreak.rotation.x = -Math.PI / 2;
  riverStreak.position.set(0, -13.7, -240);
  group.add(riverStreak);

  // Coastal Photonic Launch Silo Platform at end of canyon (z = -520)
  const siloGroup = new THREE.Group();
  siloGroup.position.set(0, -14, -520);
  group.add(siloGroup);

  const deck = makeCelMesh(new THREE.CylinderGeometry(28, 34, 6, 12), concreteMat, 0.15);
  deck.position.set(0, 2, 0);
  siloGroup.add(deck);

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffca28 });
  const hazardRing = new THREE.Mesh(new THREE.RingGeometry(15, 17.5, 24), ringMat);
  hazardRing.rotation.x = -Math.PI / 2;
  hazardRing.position.set(0, 5.15, 0);
  siloGroup.add(hazardRing);

  // Towering Industrial Launch Gantry Towers flanking Vyber 5!
  [-21, 21].forEach((x) => {
    const tower = makeCelMesh(new THREE.BoxGeometry(4.5, 34, 4.5), gantryMat, 0.14);
    tower.position.set(x, 20, -2);
    siloGroup.add(tower);

    const arm = makeCelMesh(new THREE.BoxGeometry(10, 2.2, 2.2), concreteMat, 0.1);
    arm.position.set(x * 0.72, 26, -2);
    siloGroup.add(arm);
  });

  // Sweeping twilight searchlight cones
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe89e,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const searchlights = [];
  [-26, 26].forEach((x, idx) => {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(8, 70, 12, 1, true), beamMat);
    beam.position.set(x, 34, -4);
    beam.rotation.z = idx === 0 ? -0.35 : 0.35;
    siloGroup.add(beam);
    searchlights.push(beam);
  });

  return { group, siloGroup, searchlights };
}

export function createCityEnvironment() {
  const group = new THREE.Group();

  const groundMat = createCelMaterial(0x4b4a59, { metallic: 0.2, rimStrength: 0.3 });
  const roadMat = createCelMaterial(0x2a2c38, { metallic: 0.25 });
  const waterMat = createCelMaterial(0x1e3f6e, { metallic: 0.92, rimColor: 0xff9e44, rimStrength: 0.8 });
  const bldgMats = [
    createCelMaterial(0x6b7b94, { metallic: 0.45 }),
    createCelMaterial(0x88767d, { metallic: 0.35 }),
    createCelMaterial(0x4e5c78, { metallic: 0.5 }),
    createCelMaterial(0xa88f7e, { metallic: 0.3 }),
  ];
  const towerRed = createCelMaterial(0xe53935, { metallic: 0.65 });
  const towerWhite = createCelMaterial(0xf5f5f5, { metallic: 0.65 });
  const windowLitMat = new THREE.MeshBasicMaterial({ color: 0xffdf7a });
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x241a26, transparent: true, opacity: 0.48 });

  // Reinforced Waterfront Battle Plaza
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(64, 68, 2.2, 24), groundMat);
  plaza.position.set(0, -1.1, 0);
  group.add(plaza);

  // Painted plaza tactical rings / road markings
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe6a838 });
  const crossRoad1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 120), roadMat);
  crossRoad1.rotation.x = -Math.PI / 2;
  crossRoad1.position.set(0, 0.04, 0);
  group.add(crossRoad1);

  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 118), lineMat);
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.set(0, 0.07, 0);
  group.add(stripe);

  // Expansive Tokyo Bay Twilight Water surrounding the waterfront
  const bay = new THREE.Mesh(new THREE.PlaneGeometry(760, 760), waterMat);
  bay.rotation.x = -Math.PI / 2;
  bay.position.set(0, -1.8, 0);
  group.add(bay);

  // Stylized Golden Sunset Reflection Shimmer Bands on the bay water
  const shimmerMat = new THREE.MeshBasicMaterial({ color: 0xffb74d, transparent: true, opacity: 0.36 });
  for (let i = 0; i < 8; i++) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(36 - i * 3, 2.5), shimmerMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(55 + i * 8, -1.65, -90 - i * 16);
    group.add(bar);
  }

  // Iconic 1970s Neo-Tokyo Skyscrapers ringing the arena (never blocking the combat camera!)
  const cityPlacements = [
    // Left skyline cluster
    [-56, -42, 12, 34, 12], [-72, -20, 14, 46, 14], [-58, 12, 13, 28, 12],
    [-82, 26, 16, 40, 14], [-62, 46, 12, 26, 12], [-86, -54, 15, 52, 15],
    // Right skyline cluster
    [56, -40, 12, 30, 12], [72, -16, 15, 44, 15], [60, 18, 13, 32, 12],
    [82, 32, 16, 48, 14], [64, 50, 12, 24, 12], [88, -58, 16, 54, 16],
    // Far backdrop skyscrapers behind Galgora-X
    [-38, -88, 16, 56, 14], [-14, -98, 18, 42, 15], [22, -96, 16, 48, 14],
    [46, -86, 15, 38, 14], [-68, -94, 18, 62, 16], [70, -92, 18, 58, 16],
  ];

  cityPlacements.forEach(([x, z, w, h, d], idx) => {
    const b = makeCelMesh(new THREE.BoxGeometry(w, h, d), bldgMats[idx % bldgMats.length], 0.16);
    b.position.set(x, h / 2 - 1.2, z);
    group.add(b);

    // Lit amber 1970s office window strips facing the arena
    const rows = Math.floor(h / 7);
    for (let r = 1; r < rows; r++) {
      if ((r + idx) % 3 === 0) continue;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.72, 1.35), windowLitMat);
      win.position.set(0, -h / 2 + r * 6.2, d / 2 + 0.08);
      b.add(win);

      const winSide = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.72, 1.35), windowLitMat);
      winSide.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
      winSide.position.set(x > 0 ? -w / 2 - 0.08 : w / 2 + 0.08, -h / 2 + r * 6.2, 0);
      b.add(winSide);
    }
  });

  // ICONIC 1970s TOKYO TOWER SILHOUETTE in the twilight distance!
  const tower = new THREE.Group();
  tower.position.set(-22, -1, -135);
  const segs = [
    { y: 14, r1: 11, r2: 6.8, h: 28, mat: towerRed },
    { y: 40, r1: 6.8, r2: 4.2, h: 24, mat: towerWhite },
    { y: 63, r1: 4.2, r2: 2.2, h: 22, mat: towerRed },
    { y: 82, r1: 2.2, r2: 0.7, h: 16, mat: towerWhite },
    { y: 98, r1: 0.5, r2: 0.15, h: 16, mat: towerRed },
  ];
  segs.forEach((s) => {
    const part = makeCelMesh(new THREE.CylinderGeometry(s.r2, s.r1, s.h, 4), s.mat, 0.18);
    part.position.y = s.y;
    part.rotation.y = Math.PI / 4;
    tower.add(part);
  });
  const obsDeck = makeCelMesh(new THREE.BoxGeometry(11.5, 5.5, 11.5), towerWhite, 0.16);
  obsDeck.position.y = 32;
  tower.add(obsDeck);
  group.add(tower);

  // Elevated coastal expressway piers
  const bridge = makeCelMesh(new THREE.BoxGeometry(190, 2.2, 9.5), groundMat, 0.14);
  bridge.position.set(0, 7.5, -66);
  group.add(bridge);
  for (let px = -75; px <= 75; px += 25) {
    const pier = makeCelMesh(new THREE.BoxGeometry(3.2, 9.5, 5.5), roadMat, 0.1);
    pier.position.set(px, 2.8, -66);
    group.add(pier);
  }

  // Rising anime smoke plumes from damaged city blocks
  const smokes = [];
  [[-48, -36], [52, -32], [32, -74]].forEach(([sx, sz]) => {
    for (let k = 0; k < 5; k++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(3.5 + k * 1.4, 0), smokeMat);
      puff.position.set(sx + k * 1.2, 4 + k * 7.5, sz);
      group.add(puff);
      smokes.push({ mesh: puff, baseY: 4 + k * 7.5, phase: k * 1.3 + sx });
    }
  });

  // Sweeping searchlight beams in dusk sky
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe49c,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const searchlights = [];
  [[-55, -62], [58, -58]].forEach(([lx, lz]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(9, 95, 10, 1, true), beamMat);
    cone.position.set(lx, 46, lz);
    group.add(cone);
    searchlights.push(cone);
  });

  return {
    group,
    animate(time) {
      smokes.forEach((s) => {
        s.mesh.position.y = s.baseY + ((time * 2.4 + s.phase) % 14);
        s.mesh.rotation.y = time * 0.4 + s.phase;
      });
      searchlights.forEach((sl, idx) => {
        sl.rotation.z = Math.sin(time * 0.75 + idx * 2.2) * 0.42;
      });
    },
  };
}
