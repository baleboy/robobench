import * as THREE from 'three';
import { createAnimeMaterial } from './shaders.js';

/**
 * Articulated 3D Late-70s Super Robot & Character Models
 * Built with hierarchical joints, cel-shaded Alloy-Z materials, ink outlines,
 * detachable Rocket Punch / V-Boomerang / Head Docking V-Hawk, and Phase-2 Boss parts.
 */

function mesh(geo, mat, pos = null, rot = null, scale = null) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) m.scale.set(scale[0], scale[1], scale[2]);
  return m;
}

/**
 * Builds a custom extruded V-crest geometry (used for Vyber 5's chest & boomerang)
 */
function createVShapeGeometry(width = 2.6, height = 1.65, thickness = 0.28, wingWidth = 0.48) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -height * 0.55);
  shape.lineTo(width * 0.5, height * 0.48);
  shape.lineTo(width * 0.5 - wingWidth, height * 0.55);
  shape.lineTo(0, -height * 0.12);
  shape.lineTo(-width * 0.5 + wingWidth, height * 0.55);
  shape.lineTo(-width * 0.5, height * 0.48);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2
  });
  geo.center();
  return geo;
}

/**
 * V-HAWK JET FIGHTER (Brain Condor / Hover Pilder homage)
 * Supports wing folding (0 -> 1), canopy opening (0 -> 1), and thruster flare
 */
export function buildVHawk({ scale = 1.0, isDockedMini = false } = {}) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const outlineT = isDockedMini ? 0.0028 : 0.0042;
  const matRed = createAnimeMaterial({ color: 0xe61e28, metallic: 0.55, outlineThickness: outlineT });
  const matWhite = createAnimeMaterial({ color: 0xf0f4fc, metallic: 0.5, outlineThickness: outlineT });
  const matGold = createAnimeMaterial({ color: 0xffc21c, metallic: 0.75, outlineThickness: outlineT });
  const matDark = createAnimeMaterial({ color: 0x1d2538, metallic: 0.35, outlineThickness: outlineT });
  const matGlass = createAnimeMaterial({
    color: 0x29d8ff,
    emissive: 0x1088cc,
    emissiveIntensity: 0.45,
    metallic: 0.9,
    transparent: true,
    opacity: 0.84,
    outlineThickness: outlineT * 0.6
  });
  const matFlame = createAnimeMaterial({
    color: 0x5ce8ff,
    emissive: 0x38c8ff,
    emissiveIntensity: 1.5,
    noOutline: true,
    transparent: true,
    opacity: 0.9
  });

  // Main sleek delta fuselage
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Pointed nose cone (pointing along -Z)
  const noseGeo = new THREE.ConeGeometry(0.42, 1.9, 6);
  noseGeo.rotateX(-Math.PI / 2);
  const nose = mesh(noseGeo, matWhite, [0, 0, -1.55], null, [1.15, 0.68, 1.0]);
  bodyGroup.add(nose);

  // Red racing nose tip & V-stripe
  const tipGeo = new THREE.ConeGeometry(0.24, 0.85, 6);
  tipGeo.rotateX(-Math.PI / 2);
  bodyGroup.add(mesh(tipGeo, matRed, [0, 0.01, -2.1], null, [1.1, 0.66, 1.0]));

  // Mid fuselage
  const midGeo = new THREE.CylinderGeometry(0.45, 0.58, 2.0, 6);
  midGeo.rotateX(Math.PI / 2);
  bodyGroup.add(mesh(midGeo, matRed, [0, 0, -0.15], null, [1.22, 0.72, 1.0]));

  // Golden side intakes
  const intakeGeo = new THREE.BoxGeometry(0.32, 0.28, 1.35);
  bodyGroup.add(mesh(intakeGeo, matGold, [-0.58, -0.02, 0.05]));
  bodyGroup.add(mesh(intakeGeo, matGold, [0.58, -0.02, 0.05]));

  // Nose twin vulcan barrels
  const gunGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6);
  gunGeo.rotateX(Math.PI / 2);
  bodyGroup.add(mesh(gunGeo, matDark, [-0.26, -0.06, -1.75]));
  bodyGroup.add(mesh(gunGeo, matDark, [0.26, -0.06, -1.75]));

  // Cockpit interior + tiny Kenji helmet
  const seat = mesh(new THREE.BoxGeometry(0.36, 0.24, 0.55), matDark, [0, 0.14, -0.35]);
  bodyGroup.add(seat);
  const pilotHelmet = new THREE.Group();
  pilotHelmet.position.set(0, 0.34, -0.32);
  pilotHelmet.add(mesh(new THREE.SphereGeometry(0.16, 10, 10), matRed));
  pilotHelmet.add(mesh(new THREE.BoxGeometry(0.22, 0.09, 0.16), matGold, [0, 0.01, -0.1]));
  bodyGroup.add(pilotHelmet);

  // Articulated bubble canopy (hinged at rear so Stage 1 chute jump-in can snap it shut!)
  const canopyPivot = new THREE.Group();
  canopyPivot.position.set(0, 0.24, 0.22);
  const canopyGeo = new THREE.SphereGeometry(0.34, 12, 10);
  const canopyMesh = mesh(canopyGeo, matGlass, [0, 0.06, -0.58], null, [0.88, 0.68, 1.85]);
  canopyPivot.add(canopyMesh);
  bodyGroup.add(canopyPivot);

  // Articulated folding delta wings (sweeping backward from nose -Z toward tail +Z!)
  function makeWing(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.54, 0.02, 0.05);

    const shape = new THREE.Shape();
    // Note: rotateX(PI/2) maps shape +Y -> world +Z (tail), shape -Y -> world -Z (nose)!
    shape.moveTo(0, -0.78);             // Inner leading root near nose
    shape.lineTo(sign * 1.68, 0.36);    // Swept outer wingtip leading corner
    shape.lineTo(sign * 1.62, 0.72);    // Outer wingtip trailing corner
    shape.lineTo(0, 0.62);              // Inner trailing root near thrusters
    shape.closePath();

    const wGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 1
    });
    wGeo.rotateX(Math.PI / 2);
    const wingMesh = mesh(wGeo, matWhite, [0, 0.03, 0]);
    pivot.add(wingMesh);

    // Flush crimson racing stripe & golden vertical stabilizer fin right on the wingtip!
    const tip = mesh(new THREE.BoxGeometry(0.28, 0.09, 0.42), matRed, [sign * 1.48, 0.01, 0.52]);
    const fin = mesh(new THREE.BoxGeometry(0.07, 0.42, 0.44), matGold, [sign * 1.64, 0.18, 0.54]);
    pivot.add(tip, fin);
    return pivot;
  }

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  bodyGroup.add(leftWing, rightWing);

  // Central tail fin
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(0.85, 0);
  tailShape.lineTo(1.05, 0.72);
  tailShape.lineTo(0.62, 0.72);
  tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.08, bevelEnabled: false });
  tailGeo.rotateY(Math.PI / 2);
  bodyGroup.add(mesh(tailGeo, matRed, [-0.04, 0.24, 0.05]));

  // Twin rear thruster nozzles + glowing plasma cones
  const thrusters = [];
  [-0.28, 0.28].forEach((x) => {
    bodyGroup.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.36, 8), matDark, [x, 0, 0.92], [Math.PI / 2, 0, 0]));
    const flameGeo = new THREE.ConeGeometry(0.19, 1.25, 8);
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 0.62);
    const flame = mesh(flameGeo, matFlame, [x, 0, 1.06]);
    bodyGroup.add(flame);
    thrusters.push(flame);
  });

  return {
    root,
    bodyGroup,
    leftWing,
    rightWing,
    canopyPivot,
    pilotHelmet,
    thrusters,
    setWingFold(t) {
      const a = THREE.MathUtils.clamp(t, 0, 1) * 1.28; // ~73 degrees upward fold!
      leftWing.rotation.z = -a;
      rightWing.rotation.z = a;
    },
    setCanopyOpen(t) {
      canopyPivot.rotation.x = THREE.MathUtils.clamp(t, 0, 1) * 0.95;
    },
    setPilotVisible(v) {
      pilotHelmet.visible = v;
    },
    setThrust(amount, time = 0) {
      const flicker = 0.88 + Math.sin(time * 48) * 0.14;
      thrusters.forEach((f, idx) => {
        f.visible = amount > 0.02;
        const s = Math.max(0.05, amount * flicker * (idx === 0 ? 1.0 : 0.96));
        f.scale.set(0.85 + amount * 0.25, 0.85 + amount * 0.25, s);
      });
    }
  };
}

/**
 * KENJI KABUTO 3D CHARACTER (for Stage 1 Emergency Chute Slide & Suit-Up Transformation!)
 */
export function buildKenji3D() {
  const root = new THREE.Group();

  const matSkin = createAnimeMaterial({ color: 0xffcfa8, shadowColor: 0xb87456, metallic: 0.1 });
  const matHair = createAnimeMaterial({ color: 0x2a1712, shadowColor: 0x12080a, metallic: 0.25 });
  const matCivBlue = createAnimeMaterial({ color: 0x2462d1, metallic: 0.2 });
  const matSuitRed = createAnimeMaterial({ color: 0xe61e28, metallic: 0.45 });
  const matWhite = createAnimeMaterial({ color: 0xf2f5fc, metallic: 0.35 });
  const matScarf = createAnimeMaterial({ color: 0xffd41c, emissive: 0x442800, emissiveIntensity: 0.2, metallic: 0.2 });
  const matVisor = createAnimeMaterial({ color: 0xffb81c, emissive: 0xff8800, emissiveIntensity: 0.55, metallic: 0.9 });

  const torso = new THREE.Group();
  torso.position.y = 1.05;
  root.add(torso);

  // Civilian vs Pilot Suit torso meshes
  const civChest = mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.72, 8), matCivBlue);
  const suitChest = new THREE.Group();
  suitChest.add(mesh(new THREE.CylinderGeometry(0.29, 0.22, 0.72, 8), matSuitRed));
  suitChest.add(mesh(createVShapeGeometry(0.46, 0.36, 0.12, 0.1), matWhite, [0, 0.08, 0.22]));
  torso.add(civChest, suitChest);

  // Fluttering iconic yellow 70s anime hero scarf!
  const scarfGroup = new THREE.Group();
  scarfGroup.position.set(0, 0.34, 0);
  scarfGroup.add(mesh(new THREE.TorusGeometry(0.21, 0.065, 6, 12), matScarf, [0, 0, 0], [Math.PI / 2, 0, 0]));
  const scarfTail = mesh(new THREE.BoxGeometry(0.18, 0.05, 0.85), matScarf, [0.06, 0.04, -0.46]);
  scarfGroup.add(scarfTail);
  torso.add(scarfGroup);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);
  torso.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.23, 12, 12), matSkin));

  // Spiky 70s Go Nagai hair (visible in civilian mode)
  const hairGroup = new THREE.Group();
  hairGroup.add(mesh(new THREE.SphereGeometry(0.245, 10, 10), matHair, [0, 0.05, -0.03]));
  for (let i = -2; i <= 2; i++) {
    const spike = mesh(new THREE.ConeGeometry(0.08, 0.28, 5), matHair, [i * 0.08, 0.18, 0.08], [0.45, 0, -i * 0.25]);
    hairGroup.add(spike);
  }
  head.add(hairGroup);

  // Winged Red Vyber Helmet (visible in pilot suit mode)
  const helmetGroup = new THREE.Group();
  helmetGroup.add(mesh(new THREE.SphereGeometry(0.265, 12, 12), matSuitRed, [0, 0.03, -0.01]));
  helmetGroup.add(mesh(new THREE.BoxGeometry(0.38, 0.14, 0.24), matVisor, [0, 0.02, 0.15]));
  helmetGroup.add(mesh(new THREE.BoxGeometry(0.08, 0.24, 0.34), matWhite, [0, 0.18, 0.02]));
  // Ear wings
  helmetGroup.add(mesh(new THREE.ConeGeometry(0.07, 0.34, 4), matScarf, [-0.27, 0.12, -0.04], [-0.35, 0, 0.45]));
  helmetGroup.add(mesh(new THREE.ConeGeometry(0.07, 0.34, 4), matScarf, [0.27, 0.12, -0.04], [-0.35, 0, -0.45]));
  head.add(helmetGroup);

  // Arms & Legs
  function makeLimb(isLeg) {
    const g = new THREE.Group();
    const len = isLeg ? 0.72 : 0.56;
    const r = isLeg ? 0.11 : 0.085;
    const upper = mesh(new THREE.CylinderGeometry(r, r * 0.9, len, 8), matWhite, [0, -len * 0.5, 0]);
    const boot = mesh(
      new THREE.CylinderGeometry(r * 1.05, r * 1.15, len * 0.55, 8),
      matSuitRed,
      [0, -len * 0.82, 0]
    );
    g.add(upper, boot);
    return { group: g, upper, boot };
  }

  const leftArm = makeLimb(false);
  leftArm.group.position.set(-0.34, 0.28, 0);
  const rightArm = makeLimb(false);
  rightArm.group.position.set(0.34, 0.28, 0);
  torso.add(leftArm.group, rightArm.group);

  const leftLeg = makeLimb(true);
  leftLeg.group.position.set(-0.14, -0.34, 0);
  const rightLeg = makeLimb(true);
  rightLeg.group.position.set(0.14, -0.34, 0);
  torso.add(leftLeg.group, rightLeg.group);

  function setPilotSuit(enabled) {
    civChest.visible = !enabled;
    hairGroup.visible = !enabled;
    suitChest.visible = enabled;
    helmetGroup.visible = enabled;
    leftArm.boot.material = enabled ? matSuitRed : matCivBlue;
    rightArm.boot.material = enabled ? matSuitRed : matCivBlue;
  }

  setPilotSuit(false);

  return {
    root,
    torso,
    head,
    scarfTail,
    leftArm: leftArm.group,
    rightArm: rightArm.group,
    leftLeg: leftLeg.group,
    rightLeg: rightLeg.group,
    setPilotSuit
  };
}

/**
 * VYBER 5 — 55-Meter Super-Electromagnetic Giant Robot!
 * Complete articulated rig with head docking cradle, detachable Rocket Punch,
 * detachable V-Boomerang, Chōdenji Thunder Blade, Wing Scrambler thrusters, and Photon Shield.
 */
export function buildVyber5() {
  const root = new THREE.Group();

  // Super-Alloy Z 1978 Cel Palette
  const matBlue = createAnimeMaterial({ color: 0x1947b5, shadowColor: 0x0b1747, metallic: 0.62, outlineThickness: 0.0046 });
  const matRed = createAnimeMaterial({ color: 0xe81e25, shadowColor: 0x5c081a, metallic: 0.55, outlineThickness: 0.0046 });
  const matSilver = createAnimeMaterial({ color: 0xe9eef7, shadowColor: 0x7386ad, metallic: 0.72, outlineThickness: 0.0044 });
  const matDark = createAnimeMaterial({ color: 0x1d2336, shadowColor: 0x0b0d17, metallic: 0.45, outlineThickness: 0.004 });
  const matGold = createAnimeMaterial({ color: 0xffc419, shadowColor: 0x8c4d08, metallic: 0.82, outlineThickness: 0.0044 });
  const matBreastFire = createAnimeMaterial({
    color: 0xe81e25,
    shadowColor: 0x63091c,
    emissive: 0xff4400,
    emissiveIntensity: 0.0,
    metallic: 0.6,
    outlineThickness: 0.0046
  });
  const matEyes = createAnimeMaterial({
    color: 0x262030,
    emissive: 0xffdd22,
    emissiveIntensity: 0.0, // Starts DARK until V-Hawk docks!
    metallic: 0.9,
    noOutline: true
  });
  const matBlade = createAnimeMaterial({
    color: 0x8cf6ff,
    emissive: 0x2ee2ff,
    emissiveIntensity: 1.25,
    metallic: 0.95,
    outlineThickness: 0.0035
  });
  const matFlame = createAnimeMaterial({
    color: 0xffaa22,
    emissive: 0xff5500,
    emissiveIntensity: 1.6,
    transparent: true,
    opacity: 0.92,
    noOutline: true
  });

  // Pelvis / Waist center at y = 6.6
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 6.6, 0);
  root.add(pelvis);

  // Silver pelvic block + crimson/gold championship belt buckle
  pelvis.add(mesh(new THREE.BoxGeometry(2.65, 1.25, 1.65), matSilver));
  pelvis.add(mesh(new THREE.BoxGeometry(2.82, 0.44, 1.78), matDark, [0, 0.36, 0]));
  pelvis.add(mesh(new THREE.OctahedronGeometry(0.46, 0), matRed, [0, 0.32, 0.92], null, [1.1, 0.9, 0.45]));
  pelvis.add(mesh(new THREE.BoxGeometry(0.85, 1.25, 1.72), matBlue, [0, -0.15, 0]));

  // Torso (waist + broad heroic cobalt chest)
  const torso = new THREE.Group();
  torso.position.set(0, 0.65, 0);
  pelvis.add(torso);

  // Silver abdominal waist cylinder (with classic black joint rings)
  torso.add(mesh(new THREE.CylinderGeometry(1.18, 1.08, 1.2, 10), matSilver, [0, 0.6, 0], null, [1.15, 1.0, 0.82]));
  torso.add(mesh(new THREE.TorusGeometry(1.14, 0.06, 6, 16), matDark, [0, 0.35, 0], [Math.PI / 2, 0, 0], [1.15, 0.82, 1.0]));
  torso.add(mesh(new THREE.TorusGeometry(1.19, 0.06, 6, 16), matDark, [0, 0.85, 0], [Math.PI / 2, 0, 0], [1.15, 0.82, 1.0]));

  // Broad Cobalt Blue Chest Block
  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 2.35, 0);
  torso.add(chestGroup);

  const chestGeo = new THREE.CylinderGeometry(1.85, 1.32, 2.35, 8);
  chestGeo.rotateY(Math.PI / 8);
  chestGroup.add(mesh(chestGeo, matBlue, [0, 0, 0], null, [1.18, 1.0, 0.78]));

  // Shoulder collar housings
  chestGroup.add(mesh(new THREE.BoxGeometry(4.3, 0.65, 1.72), matBlue, [0, 0.92, 0]));
  chestGroup.add(mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.45, 8), matSilver, [0, 1.32, 0]));

  // Crimson Solar Breast Fire Plates (Broad heroic crimson V-plates visible around the Golden V-Boomerang!)
  const breastPlates = mesh(createVShapeGeometry(3.75, 2.22, 0.34, 0.88), matBreastFire, [0, 0.14, 1.08]);
  chestGroup.add(breastPlates);

  // Detachable Golden V-Boomerang Crest mounted cleanly over the Crimson Breast Fire plates!
  const chestBoomerang = mesh(createVShapeGeometry(3.25, 1.75, 0.2, 0.34), matGold, [0, 0.26, 1.29]);
  chestGroup.add(chestBoomerang);

  // VYBER WING SCRAMBLER BACKPACK (Iconic Crimson & Gold Jet Wing Pack!)
  const wingPack = new THREE.Group();
  wingPack.position.set(0, 0.25, -1.05);
  chestGroup.add(wingPack);

  wingPack.add(mesh(new THREE.BoxGeometry(1.55, 1.75, 0.75), matRed));
  wingPack.add(mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.85, 8), matSilver, [-0.46, -0.1, -0.25]));
  wingPack.add(mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.85, 8), matSilver, [0.46, -0.1, -0.25]));

  // Swept Crimson Superhero Wings!
  [-1, 1].forEach((s) => {
    const wShape = new THREE.Shape();
    wShape.moveTo(0, -0.55);
    wShape.lineTo(s * 3.85, 0.85);
    wShape.lineTo(s * 3.45, 1.45);
    wShape.lineTo(0, 0.65);
    wShape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
    wingPack.add(mesh(wGeo, matRed, [s * 0.55, 0.15, -0.18], [0, -s * 0.14, 0]));
    // Gold leading edge strip
    wingPack.add(mesh(new THREE.BoxGeometry(3.4, 0.14, 0.18), matGold, [s * 2.15, 0.96, -0.12], [0, -s * 0.14, s * 0.23]));
  });

  // Backpack thruster cones
  const backFlames = [];
  [-0.46, 0.46].forEach((x) => {
    const fGeo = new THREE.ConeGeometry(0.32, 1.8, 8);
    fGeo.translate(0, -0.9, 0);
    const f = mesh(fGeo, matFlame, [x, -1.05, -0.25], [0.22, 0, 0]);
    f.visible = false;
    wingPack.add(f);
    backFlames.push(f);
  });

  // HEAD & CROWN DOCKING CRADLE ("VYBER ON!")
  const head = new THREE.Group();
  head.position.set(0, 1.95, 0.05);
  chestGroup.add(head);

  // Silver faceplate + Cobalt helmet cheeks & rear cowl
  head.add(mesh(new THREE.CylinderGeometry(0.68, 0.62, 1.15, 8), matSilver, [0, 0.15, 0.06]));
  // Helmet back & side armor
  head.add(mesh(new THREE.SphereGeometry(0.76, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), matBlue, [0, 0.22, -0.06]));
  head.add(mesh(new THREE.BoxGeometry(0.24, 0.88, 0.85), matBlue, [-0.66, 0.12, 0.02], [0, 0, 0.12]));
  head.add(mesh(new THREE.BoxGeometry(0.24, 0.88, 0.85), matBlue, [0.66, 0.12, 0.02], [0, 0, -0.12]));

  // Crimson chin guard & Mazinger-style mouthplate vents
  head.add(mesh(new THREE.BoxGeometry(0.68, 0.34, 0.45), matSilver, [0, -0.16, 0.48]));
  for (let i = -1; i <= 1; i++) {
    head.add(mesh(new THREE.BoxGeometry(0.46, 0.045, 0.08), matDark, [0, -0.12 + i * 0.08, 0.7]));
  }
  head.add(mesh(new THREE.BoxGeometry(0.42, 0.16, 0.36), matRed, [0, -0.34, 0.52]));

  // Recessed Dark Visor Cavity + Twin Angular Glowing Anime Eyes!
  head.add(mesh(new THREE.BoxGeometry(1.02, 0.32, 0.35), matDark, [0, 0.22, 0.48]));
  const leftEye = mesh(new THREE.BoxGeometry(0.38, 0.15, 0.12), matEyes, [-0.24, 0.22, 0.64], [0, 0.18, -0.16]);
  const rightEye = mesh(new THREE.BoxGeometry(0.38, 0.15, 0.12), matEyes, [0.24, 0.22, 0.64], [0, -0.18, 0.16]);
  head.add(leftEye, rightEye);

  // Heavy V-shaped Cobalt Brow Ridge
  head.add(mesh(new THREE.BoxGeometry(0.56, 0.14, 0.26), matBlue, [-0.26, 0.38, 0.62], [0, 0.15, -0.2]));
  head.add(mesh(new THREE.BoxGeometry(0.56, 0.14, 0.26), matBlue, [0.26, 0.38, 0.62], [0, -0.15, 0.2]));

  // Twin Sweeping Golden Super-Robot Horns + Ear Pods!
  [-1, 1].forEach((s) => {
    head.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 8), matSilver, [s * 0.78, 0.18, 0.02], [0, 0, Math.PI / 2]));
    const hornBase = mesh(new THREE.ConeGeometry(0.18, 1.35, 6), matGold, [s * 1.15, 0.58, 0.06], [0.1, 0, -s * 0.88]);
    const hornTip = mesh(new THREE.ConeGeometry(0.12, 0.95, 6), matGold, [s * 1.58, 1.12, 0.1], [0.1, 0, -s * 0.32]);
    head.add(hornBase, hornTip);
  });

  // OPEN CROWN DOCKING BAY (U-channel on top of head where V-Hawk lands!)
  const crownSlot = new THREE.Group();
  crownSlot.position.set(0, 0.68, -0.02);
  head.add(crownSlot);
  crownSlot.add(mesh(new THREE.BoxGeometry(0.22, 0.36, 1.15), matBlue, [-0.46, 0.05, 0]));
  crownSlot.add(mesh(new THREE.BoxGeometry(0.22, 0.36, 1.15), matBlue, [0.46, 0.05, 0]));
  crownSlot.add(mesh(new THREE.BoxGeometry(0.74, 0.12, 1.12), matDark, [0, -0.1, 0]));

  // Docked V-Hawk inside Vyber 5's crown!
  const dockedVHawk = buildVHawk({ scale: 0.42, isDockedMini: true });
  dockedVHawk.setWingFold(1.0);
  dockedVHawk.setThrust(0);
  dockedVHawk.root.position.set(0, 0.08, 0.12);
  // Point V-Hawk nose forward (+Z in Vyber 5 local coords -> V-Hawk nose is -Z, so rotate Y by PI)
  dockedVHawk.root.rotation.y = Math.PI;
  crownSlot.add(dockedVHawk.root);

  // ARMS (With detachable Rocket Punch Forearms!)
  function buildArm(sign) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sign * 2.45, 0.82, 0);

    // Heroic rounded cobalt/red shoulder pauldron
    shoulder.add(mesh(new THREE.SphereGeometry(0.78, 10, 10), matBlue));
    shoulder.add(mesh(new THREE.TorusGeometry(0.74, 0.09, 6, 12), matGold, [0, -0.12, 0], [Math.PI / 2, 0, sign * 0.25]));

    // Silver bicep
    shoulder.add(mesh(new THREE.CylinderGeometry(0.46, 0.42, 1.55, 8), matSilver, [0, -1.05, 0]));

    const elbow = new THREE.Group();
    elbow.position.set(0, -1.85, 0);
    shoulder.add(elbow);
    elbow.add(mesh(new THREE.SphereGeometry(0.42, 8, 8), matDark));

    // Detachable Rocket Punch Forearm Group!
    const forearmGroup = new THREE.Group();
    elbow.add(forearmGroup);

    // Flared cobalt rocket-gauntlet cylinder
    forearmGroup.add(mesh(new THREE.CylinderGeometry(0.52, 0.72, 1.85, 8), matBlue, [0, -1.0, 0]));
    // Golden spiked cuff rings + fins (classic Mazinger/Jeeg rocket gauntlet!)
    forearmGroup.add(mesh(new THREE.TorusGeometry(0.56, 0.08, 6, 12), matGold, [0, -0.3, 0], [Math.PI / 2, 0, 0]));
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      forearmGroup.add(
        mesh(
          new THREE.ConeGeometry(0.11, 0.34, 5),
          matGold,
          [Math.cos(a) * 0.68, -1.55, Math.sin(a) * 0.68],
          [Math.sin(a) * (Math.PI / 2), 0, -Math.cos(a) * (Math.PI / 2)]
        )
      );
    }

    // Heavy Crimson Iron Fist
    const fist = new THREE.Group();
    fist.position.set(0, -2.15, 0);
    forearmGroup.add(fist);
    fist.add(mesh(new THREE.BoxGeometry(0.95, 0.88, 0.95), matRed));
    // Knuckle ridges
    for (let f = -1.5; f <= 1.5; f += 1) {
      fist.add(mesh(new THREE.BoxGeometry(0.18, 0.28, 1.04), matRed, [f * 0.21, -0.24, 0]));
    }

    // Rocket Punch rear booster flame (hidden until detached!)
    const rocketFlameGeo = new THREE.ConeGeometry(0.48, 2.2, 8);
    rocketFlameGeo.rotateX(Math.PI);
    rocketFlameGeo.translate(0, 1.1, 0);
    const rocketFlame = mesh(rocketFlameGeo, matFlame, [0, -0.05, 0]);
    rocketFlame.visible = false;
    forearmGroup.add(rocketFlame);

    return { shoulder, elbow, forearmGroup, fist, rocketFlame };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  chestGroup.add(leftArm.shoulder, rightArm.shoulder);

  // CHŌDENJI THUNDER BLADE (Gripped cleanly in fist, extending straight outward along +Z!)
  const thunderBlade = new THREE.Group();
  thunderBlade.position.set(0, -0.05, 0.25);
  thunderBlade.rotation.x = Math.PI * 0.5;
  thunderBlade.visible = false;
  // Hilt & Golden V-Crossguard
  thunderBlade.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.6, 8), matDark, [0, -0.4, 0]));
  thunderBlade.add(mesh(createVShapeGeometry(1.85, 0.95, 0.22, 0.35), matGold, [0, 0.48, 0]));
  // Giant glowing 8.5-unit Super Robot Broadsword Blade!
  const bladeBody = mesh(new THREE.BoxGeometry(0.58, 7.6, 0.12), matBlade, [0, 4.35, 0]);
  const bladeTip = mesh(new THREE.ConeGeometry(0.42, 1.35, 4), matBlade, [0, 8.8, 0], [0, Math.PI / 4, 0], [1.0, 1.0, 0.3]);
  thunderBlade.add(bladeBody, bladeTip);
  rightArm.fist.add(thunderBlade);

  // LEGS (Silver thighs, Gold knee diamonds, Flared Cobalt Crusader Shins, Crimson Armored Boots)
  function buildLeg(sign) {
    const hip = new THREE.Group();
    hip.position.set(sign * 0.98, -0.45, 0);

    // Silver thigh
    hip.add(mesh(new THREE.CylinderGeometry(0.66, 0.56, 2.45, 8), matSilver, [0, -1.25, 0]));

    const knee = new THREE.Group();
    knee.position.set(0, -2.55, 0);
    hip.add(knee);
    knee.add(mesh(new THREE.SphereGeometry(0.54, 8, 8), matDark));
    // Golden knee guard crest
    knee.add(mesh(new THREE.OctahedronGeometry(0.46, 0), matGold, [0, 0.12, 0.56], null, [1.0, 1.25, 0.45]));

    // Flared Cobalt Shin
    knee.add(mesh(new THREE.CylinderGeometry(0.62, 0.96, 2.75, 8), matBlue, [0, -1.45, 0]));
    // Vertical crimson shin fin
    knee.add(mesh(new THREE.BoxGeometry(0.24, 2.1, 0.38), matRed, [0, -1.4, 0.72]));

    // Heavy Crimson Super-Robot Boot
    const foot = new THREE.Group();
    foot.position.set(0, -3.15, 0.25);
    knee.add(foot);
    foot.add(mesh(new THREE.BoxGeometry(1.38, 0.82, 2.15), matRed, [0, -0.05, 0.15]));
    foot.add(mesh(new THREE.BoxGeometry(1.46, 0.28, 2.28), matDark, [0, -0.42, 0.15]));

    return { hip, knee, foot };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  pelvis.add(leftLeg.hip, rightLeg.hip);

  // HEXAGONAL PHOTON BARRIER SHIELD (Appears in front of Vyber 5 during Guard / Counter!)
  const matBarrier = createAnimeMaterial({
    color: 0xffd53d,
    emissive: 0xffaa00,
    emissiveIntensity: 1.1,
    transparent: true,
    opacity: 0.52,
    noOutline: true,
    side: THREE.DoubleSide
  });
  const photonBarrier = new THREE.Group();
  photonBarrier.position.set(0, 8.2, 3.4);
  photonBarrier.visible = false;
  const hexGeo = new THREE.CircleGeometry(4.4, 6);
  photonBarrier.add(mesh(hexGeo, matBarrier));
  const ringMat = createAnimeMaterial({ color: 0xfff5aa, emissive: 0xffcc22, emissiveIntensity: 1.6, noOutline: true });
  photonBarrier.add(mesh(new THREE.RingGeometry(4.15, 4.48, 6), ringMat));
  photonBarrier.add(mesh(new THREE.RingGeometry(2.3, 2.52, 6), ringMat, [0, 0, 0.04]));
  root.add(photonBarrier);

  // Helper state controllers
  function setDocked(isDocked) {
    dockedVHawk.root.visible = isDocked;
    matEyes.uniforms.uColor.value.setHex(isDocked ? 0xffe84d : 0x221d2b);
    matEyes.uniforms.uEmissiveIntensity.value = isDocked ? 1.85 : 0.0;
  }

  function setHeroIdlePose(time = 0) {
    const breath = Math.sin(time * 2.2) * 0.08;
    pelvis.position.set(0, 6.6 + breath, 0);
    pelvis.rotation.set(0, 0.16, 0);
    torso.rotation.set(0.03, 0.05, 0);
    head.rotation.set(0.02, -0.14, 0);

    // Heroic wide stance
    leftLeg.hip.rotation.set(-0.08, 0.1, -0.14);
    leftLeg.knee.rotation.set(0.14, 0, 0);
    rightLeg.hip.rotation.set(0.1, -0.12, 0.15);
    rightLeg.knee.rotation.set(0.12, 0, 0);

    // Heroic bent combat fists
    leftArm.shoulder.rotation.set(-0.32, 0.15, -0.32 - Math.sin(time * 2.2) * 0.03);
    leftArm.elbow.rotation.set(-0.78, 0, 0.15);
    rightArm.shoulder.rotation.set(-0.42, -0.15, 0.34 + Math.sin(time * 2.2) * 0.03);
    rightArm.elbow.rotation.set(-0.92, 0, -0.15);
  }

  setDocked(true);
  setHeroIdlePose(0);

  return {
    root,
    pelvis,
    torso,
    chestGroup,
    head,
    crownSlot,
    dockedVHawk,
    chestBoomerang,
    breastPlates,
    matBreastFire,
    matEyes,
    wingPack,
    backFlames,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    thunderBlade,
    photonBarrier,
    setDocked,
    setHeroIdlePose,
    setThrusters(on, time = 0) {
      const s = 0.85 + Math.sin(time * 45) * 0.2;
      backFlames.forEach((f) => {
        f.visible = on;
        f.scale.set(1, s, 1);
      });
    }
  };
}

/**
 * DREAD-BEAST GORGOS-VII — Vega-Drakon Alien Saucer-Beast!
 * Features spinning Twin Saucer Buzzsaws, snapping mechanical jaw, glowing Gravity Furnace Core,
 * and Phase-2 Dorsal Electromagnetic Spires transformation.
 */
export function buildGorgos() {
  const root = new THREE.Group();

  const matViolet = createAnimeMaterial({ color: 0x56248a, shadowColor: 0x200a40, metallic: 0.55, outlineThickness: 0.0048 });
  const matEmerald = createAnimeMaterial({ color: 0x1a9660, shadowColor: 0x09382c, metallic: 0.5, outlineThickness: 0.0046 });
  const matBrass = createAnimeMaterial({ color: 0xdea026, shadowColor: 0x6b3a08, metallic: 0.78, outlineThickness: 0.0044 });
  const matSteel = createAnimeMaterial({ color: 0xa2afc7, shadowColor: 0x454e68, metallic: 0.82, outlineThickness: 0.0044 });
  const matDark = createAnimeMaterial({ color: 0x181326, shadowColor: 0x080510, metallic: 0.4, outlineThickness: 0.004 });
  const matCore = createAnimeMaterial({
    color: 0xff2277,
    emissive: 0xff1166,
    emissiveIntensity: 1.45,
    metallic: 0.8,
    noOutline: true
  });
  const matSpireGlow = createAnimeMaterial({
    color: 0x45ffca,
    emissive: 0x14e8a8,
    emissiveIntensity: 1.5,
    metallic: 0.9,
    noOutline: true
  });

  const body = new THREE.Group();
  body.position.set(0, 6.8, 0);
  root.add(body);

  // Sculpted Armored UFO-Saucer Waist & Spiked Battle Skirt
  body.add(mesh(new THREE.CylinderGeometry(1.55, 2.55, 1.65, 10), matViolet, [0, -0.25, 0], null, [1.18, 1.0, 0.88]));
  body.add(mesh(new THREE.TorusGeometry(2.28, 0.2, 6, 14), matBrass, [0, -0.62, 0], [Math.PI / 2, 0, 0], [1.15, 0.88, 1.0]));
  // Front armored loin-plate spike
  body.add(mesh(new THREE.ConeGeometry(0.68, 1.55, 4), matBrass, [0, -1.05, 1.85], [Math.PI, Math.PI / 4, 0], [1.1, 1.0, 0.45]));

  // V-Tapered Hulking Biomechanical Torso (narrow waist flaring up to broad predatory shoulders!)
  const torso = new THREE.Group();
  torso.position.set(0, 0.65, 0);
  body.add(torso);

  // Narrow armored waist core
  torso.add(mesh(new THREE.CylinderGeometry(1.65, 1.38, 1.35, 8), matDark, [0, 0.55, 0], null, [1.18, 1.0, 0.85]));
  // Broad V-flared Upper Chest Carapace
  torso.add(mesh(new THREE.CylinderGeometry(2.85, 1.68, 2.55, 8), matEmerald, [0, 2.15, 0], [0.06, Math.PI / 8, 0], [1.26, 1.0, 0.82]));

  // Exterior Ribbed Violet Pectoral Armor & Exposed Glowing Chest Gravity Plasma Core!
  for (let i = 0; i < 3; i++) {
    torso.add(mesh(new THREE.BoxGeometry(3.4 - i * 0.4, 0.32, 0.55), matViolet, [0, 1.15 + i * 0.88, 1.82]));
  }
  // Twin Golden Chest Tusks framing the Gravity Core!
  [-1, 1].forEach((s) => {
    torso.add(mesh(new THREE.ConeGeometry(0.26, 1.45, 5), matBrass, [s * 1.48, 2.15, 1.95], [0.35, 0, -s * 0.48]));
  });

  // Chest Gravity Plasma Core + Armored Shutters (mounted cleanly on exterior front chest at z = 2.05!)
  const coreSphere = mesh(new THREE.SphereGeometry(0.88, 12, 12), matCore, [0, 2.1, 2.02], null, [1.05, 1.05, 0.58]);
  torso.add(coreSphere);
  torso.add(mesh(new THREE.TorusGeometry(0.96, 0.15, 6, 12), matBrass, [0, 2.1, 2.12]));
  const coreShutterL = mesh(new THREE.BoxGeometry(0.56, 1.32, 0.22), matBrass, [-0.52, 2.1, 2.24]);
  const coreShutterR = mesh(new THREE.BoxGeometry(0.56, 1.32, 0.22), matBrass, [0.52, 2.1, 2.24]);
  torso.add(coreShutterL, coreShutterR);

  // Fierce Horned Mecha-Kaiju Demon Head + Twin Glowing Magenta V-Eyes + Snapping Steel-Fanged Jaw!
  const head = new THREE.Group();
  head.position.set(0, 3.85, 0.65);
  torso.add(head);

  head.add(mesh(new THREE.DodecahedronGeometry(1.25, 0), matViolet, [0, 0.28, 0], null, [1.22, 0.98, 1.15]));
  // Armored snout ridge
  head.add(mesh(new THREE.BoxGeometry(1.1, 0.48, 1.05), matEmerald, [0, 0.08, 0.85]));
  // Dark recessed visor + Fierce Twin Angled Glowing Crimson-Magenta Eyes + Forehead Jewel!
  head.add(mesh(new THREE.BoxGeometry(1.82, 0.44, 0.68), matDark, [0, 0.34, 0.82]));
  const monoEye = new THREE.Group();
  monoEye.add(mesh(new THREE.BoxGeometry(0.58, 0.18, 0.16), matCore, [-0.42, 0.36, 1.16], [0, 0.22, -0.24]));
  monoEye.add(mesh(new THREE.BoxGeometry(0.58, 0.18, 0.16), matCore, [0.42, 0.36, 1.16], [0, -0.22, 0.24]));
  monoEye.add(mesh(new THREE.OctahedronGeometry(0.26, 0), matSpireGlow, [0, 0.78, 1.02]));
  head.add(monoEye);

  // Sweeping Devil/Saucer-Beast Horns + Crown Blade!
  [-1, 1].forEach((s) => {
    head.add(mesh(new THREE.ConeGeometry(0.34, 2.55, 6), matBrass, [s * 1.48, 1.05, -0.05], [-0.18, 0, -s * 0.76]));
    head.add(mesh(new THREE.ConeGeometry(0.2, 1.45, 5), matBrass, [s * 0.58, 1.42, 0.35], [0.28, 0, -s * 0.22]));
  });
  head.add(mesh(new THREE.ConeGeometry(0.24, 1.75, 4), matEmerald, [0, 1.55, 0.15], [0.15, Math.PI / 4, 0]));

  // Articulated Lower Fang Jaw
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.22, 0.48);
  head.add(jaw);
  jaw.add(mesh(new THREE.BoxGeometry(1.22, 0.38, 1.08), matEmerald, [0, -0.14, 0.38]));
  [-0.44, -0.15, 0.15, 0.44].forEach((fx) => {
    jaw.add(mesh(new THREE.ConeGeometry(0.11, 0.38, 4), matSteel, [fx, 0.16, 0.78]));
  });

  // TWIN SPINNING SAUCER-BUZZSAW SHOULDERS & JOINTED MECHA-CLAW ARMS
  function buildBeastArm(sign) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sign * 3.55, 2.75, 0);

    // Spiked Violet Pauldron
    shoulder.add(mesh(new THREE.DodecahedronGeometry(1.12, 0), matViolet));
    shoulder.add(mesh(new THREE.ConeGeometry(0.28, 1.15, 5), matBrass, [sign * 0.35, 1.15, 0], [0, 0, -sign * 0.35]));

    // Giant Spinning UFO Buzzsaw Disc mounted on outer shoulder!
    const saucerShield = new THREE.Group();
    saucerShield.position.set(sign * 0.85, 0.28, 0.15);
    saucerShield.rotation.z = -sign * 0.62;
    saucerShield.rotation.x = 0.25;
    shoulder.add(saucerShield);

    saucerShield.add(mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.24, 14), matViolet));
    saucerShield.add(mesh(new THREE.SphereGeometry(0.76, 10, 8), matCore, [0, 0.19, 0], null, [1, 0.48, 1]));
    for (let t = 0; t < 10; t++) {
      const ang = (t / 10) * Math.PI * 2;
      saucerShield.add(
        mesh(
          new THREE.ConeGeometry(0.28, 0.78, 4),
          matSteel,
          [Math.cos(ang) * 2.08, 0, Math.sin(ang) * 2.08],
          [Math.PI / 2, -ang + 0.35, 0]
        )
      );
    }

    // Upper bicep + Bent Heavy Armored Claw Forearm
    shoulder.add(mesh(new THREE.CylinderGeometry(0.55, 0.5, 1.45, 7), matDark, [sign * 0.18, -1.05, 0.08]));
    const forearm = new THREE.Group();
    forearm.position.set(sign * 0.28, -2.15, 0.45);
    forearm.rotation.x = -0.42;
    shoulder.add(forearm);
    forearm.add(mesh(new THREE.CylinderGeometry(0.62, 0.92, 2.25, 7), matEmerald));
    forearm.add(mesh(new THREE.TorusGeometry(0.84, 0.12, 5, 10), matBrass, [0, -0.75, 0], [Math.PI / 2, 0, 0]));
    // 3 Curved Crusher Talons!
    [-0.36, 0, 0.36].forEach((cx, idx) => {
      forearm.add(
        mesh(
          new THREE.ConeGeometry(0.23, 1.45, 5),
          matBrass,
          [cx, -1.68, idx === 1 ? 0.38 : 0.18],
          [0.38, 0, (idx - 1) * 0.24]
        )
      );
    });

    return { shoulder, saucerShield, forearm };
  }

  const leftArm = buildBeastArm(-1);
  const rightArm = buildBeastArm(1);
  torso.add(leftArm.shoulder, rightArm.shoulder);

  // PHASE-2 DORSAL ELECTROMAGNETIC PLASMA SPIRES (Extend upward when Phase 2 triggers!)
  const dorsalSpires = new THREE.Group();
  dorsalSpires.position.set(0, 1.8, -0.85);
  dorsalSpires.scale.set(0.1, 0.1, 0.1);
  dorsalSpires.visible = false;
  torso.add(dorsalSpires);

  [-1.6, -0.65, 0.65, 1.6].forEach((sx, idx) => {
    const spire = new THREE.Group();
    spire.position.set(sx, Math.abs(sx) < 1 ? 1.1 : 0.4, -0.2);
    spire.rotation.z = -sx * 0.22;
    spire.rotation.x = -0.28;
    spire.add(mesh(new THREE.CylinderGeometry(0.18, 0.38, 3.2, 6), matBrass, [0, 1.4, 0]));
    spire.add(mesh(new THREE.OctahedronGeometry(0.48, 0), matSpireGlow, [0, 3.25, 0], null, [0.8, 1.6, 0.8]));
    dorsalSpires.add(spire);
  });

  // Heavy Armored Beast Legs with Spiked Knee Guards!
  function buildBeastLeg(sign) {
    const leg = new THREE.Group();
    leg.position.set(sign * 1.55, -0.95, 0);
    leg.rotation.z = sign * 0.08;
    leg.add(mesh(new THREE.CylinderGeometry(0.88, 0.68, 2.5, 8), matEmerald, [0, -1.25, -0.15], [-0.14, 0, 0]));
    // Spiked knee cap
    leg.add(mesh(new THREE.ConeGeometry(0.55, 1.05, 5), matBrass, [0, -2.4, 0.68], [Math.PI * 0.48, 0, 0]));
    leg.add(mesh(new THREE.CylinderGeometry(0.75, 1.32, 2.85, 8), matViolet, [0, -3.7, 0.05], [0.08, 0, 0]));
    // 3 brass talons
    [-0.48, 0, 0.48].forEach((tx) => {
      leg.add(mesh(new THREE.ConeGeometry(0.27, 1.05, 5), matBrass, [tx, -5.05, 1.18], [Math.PI * 0.46, 0, 0]));
    });
    return leg;
  }
  const leftLeg = buildBeastLeg(-1);
  const rightLeg = buildBeastLeg(1);
  body.add(leftLeg, rightLeg);

  // Whipping Tail
  const tailSegments = [];
  let parentTail = body;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? -0.4 : 0, i === 0 ? -1.4 : -1.15);
    const r = 0.68 - i * 0.09;
    seg.add(mesh(new THREE.CylinderGeometry(r * 0.85, r, 1.2, 7), i % 2 === 0 ? matViolet : matEmerald, [0, 0, -0.5], [Math.PI / 2, 0, 0]));
    if (i === 4) {
      seg.add(mesh(new THREE.ConeGeometry(0.45, 1.4, 4), matBrass, [0, 0, -1.3], [-Math.PI / 2, 0, 0]));
    }
    parentTail.add(seg);
    tailSegments.push(seg);
    parentTail = seg;
  }

  let isPhase2 = false;

  function setPhase2(active) {
    isPhase2 = active;
    dorsalSpires.visible = active;
    if (active) {
      dorsalSpires.scale.set(1, 1, 1);
      // Open chest core shutters wide & break outer saucer shields slightly
      coreShutterL.position.x = -1.05;
      coreShutterR.position.x = 1.05;
      leftArm.saucerShield.visible = false;
    } else {
      coreShutterL.position.x = -0.46;
      coreShutterR.position.x = 0.46;
      leftArm.saucerShield.visible = true;
    }
  }

  function updateIdle(time) {
    const breathe = Math.sin(time * 2.6) * 0.14;
    body.position.y = 6.8 + breathe;
    torso.rotation.x = 0.06 + Math.sin(time * 2.6) * 0.03;
    jaw.rotation.x = 0.12 + Math.max(0, Math.sin(time * 3.8)) * 0.18;

    // Spin saucer buzzsaws menacingly!
    const spinSpeed = isPhase2 ? 12.0 : 7.5;
    leftArm.saucerShield.rotation.y = time * spinSpeed;
    rightArm.saucerShield.rotation.y = -time * spinSpeed;

    leftArm.shoulder.rotation.set(-0.28 + Math.sin(time * 2.1) * 0.08, 0, -0.22);
    rightArm.shoulder.rotation.set(-0.28 - Math.sin(time * 2.1) * 0.08, 0, 0.22);

    tailSegments.forEach((seg, idx) => {
      seg.rotation.y = Math.sin(time * 3.2 - idx * 0.6) * 0.22;
      seg.rotation.x = 0.12 + Math.cos(time * 2.4 - idx * 0.5) * 0.06;
    });
  }

  setPhase2(false);

  return {
    root,
    body,
    torso,
    head,
    jaw,
    monoEye,
    coreSphere,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    dorsalSpires,
    tailSegments,
    setPhase2,
    updateIdle
  };
}

/**
 * VEGA MINI-SAUCER (Enemy intercept drones in Stage 2 Canyon Scramble!)
 */
export function buildMiniSaucer() {
  const g = new THREE.Group();
  const matDisc = createAnimeMaterial({ color: 0x6c2ba8, metallic: 0.65 });
  const matRim = createAnimeMaterial({ color: 0x26b872, metallic: 0.6 });
  const matDome = createAnimeMaterial({ color: 0xff2878, emissive: 0xff1166, emissiveIntensity: 1.2, noOutline: true });

  g.add(mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.42, 12), matDisc));
  g.add(mesh(new THREE.TorusGeometry(1.75, 0.18, 6, 12), matRim, [0, 0, 0], [Math.PI / 2, 0, 0]));
  g.add(mesh(new THREE.SphereGeometry(0.78, 10, 8), matDome, [0, 0.25, 0], null, [1, 0.55, 1]));
  return g;
}

/**
 * 3D CEL-SHADED ANIME EXPLOSION PLUME CLUSTER
 * Spawns billowing pink-orange-yellow Toei cel smoke spheres with black ink outlines!
 */
export function createCelExplosion() {
  const group = new THREE.Group();
  const puffs = [];
  const colors = [0xfff266, 0xff9424, 0xff3b2f, 0xf765a3];

  for (let i = 0; i < 14; i++) {
    const col = colors[i % colors.length];
    const mat = createAnimeMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: i < 5 ? 0.95 : 0.45,
      outlineThickness: 0.0055
    });
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 1), mat);
    const angle = (i / 14) * Math.PI * 2 + (i % 3) * 0.4;
    const elev = (i % 4) * 0.35;
    puff.userData.dir = new THREE.Vector3(
      Math.cos(angle) * (0.6 + (i % 3) * 0.45),
      0.35 + elev * 0.85,
      Math.sin(angle) * (0.6 + (i % 3) * 0.45)
    );
    puff.userData.baseScale = 1.1 + (i % 4) * 0.55;
    group.add(puff);
    puffs.push(puff);
  }

  group.visible = false;
  return {
    group,
    trigger(pos, scale = 1.0) {
      group.position.copy(pos);
      group.scale.setScalar(scale);
      group.visible = true;
      group.userData.age = 0;
    },
    update(dt) {
      if (!group.visible) return;
      group.userData.age = (group.userData.age || 0) + dt;
      const t = group.userData.age;
      if (t > 1.25) {
        group.visible = false;
        return;
      }
      const p = t / 1.25;
      puffs.forEach((puff, idx) => {
        const expand = Math.pow(p, 0.48) * 5.2;
        puff.position.copy(puff.userData.dir).multiplyScalar(expand);
        const s = puff.userData.baseScale * Math.sin(Math.min(1, p * 1.15) * Math.PI) * 1.45;
        puff.scale.setScalar(Math.max(0.01, s));
        puff.rotation.x += dt * (1.5 + (idx % 3));
        puff.rotation.y += dt * 2.0;
      });
    }
  };
}
