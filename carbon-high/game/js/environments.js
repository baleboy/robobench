import * as THREE from 'three';
import { createAnimeMaterial } from './shaders.js';

/**
 * 1978 Super Robot 3D Environments:
 * 1. Subterranean Emergency Chute & V-Hawk Hangar Bay (Launch Stage 1)
 * 2. Waterfall Secret Catapult & Coastal Canyon to Sea Elevator (Launch Stages 2 & 3)
 * 3. Burning Tokyo Bay Sunset Battleground with Mt. Fuji & Dynamic Storm Sky (Briefing & JRPG Combat)
 */

function placeMesh(geo, mat, pos = null, rot = null) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  return m;
}

/**
 * Custom Painted 1978 Gouache Sky Dome Shader (supports Sunset, Thunder Storm, and Eclipse Finisher moods!)
 */
export function createAnimeSkyDome() {
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x140d36) },
      uMidColor: { value: new THREE.Color(0xb81d38) },
      uHorizonColor: { value: new THREE.Color(0xff8e2b) },
      uSunColor: { value: new THREE.Color(0xffe97d) },
      uSunDir: { value: new THREE.Vector3(-0.14, 0.17, -0.97).normalize() },
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y * 1.35 + 0.08, 0.0, 1.0);

        // Stepped/banded painterly gouache sky gradient
        float bandH = floor(h * 14.0) / 14.0;
        float smoothH = mix(h, bandH, 0.28);

        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.36, smoothH));
        sky = mix(sky, uTopColor, smoothstep(0.32, 0.85, smoothH));

        // Giant iconic 1978 anime setting sun / eclipse moon disc
        float sunDot = dot(d, normalize(uSunDir));
        float sunDisc = smoothstep(0.982, 0.985, sunDot);
        float sunHalo = smoothstep(0.90, 0.984, sunDot) * 0.42;
        sky += uSunColor * sunHalo;
        sky = mix(sky, uSunColor, sunDisc);

        // Stylized horizontal cel cloud bands near horizon
        float cloudWave = sin(d.x * 9.0 + uTime * 0.15) * 0.5 + cos(d.z * 7.0 - uTime * 0.1) * 0.5;
        float cloudBand = smoothstep(0.12, 0.15, abs(d.y - 0.16 + cloudWave * 0.025));
        sky = mix(uMidColor * 0.62, sky, cloudBand);

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 24), skyMat);

  const presets = {
    sunset: {
      top: 0x160e3b,
      mid: 0xc21e3a,
      horizon: 0xff922e,
      sun: 0xffe875
    },
    storm: {
      top: 0x07061a,
      mid: 0x2b1654,
      horizon: 0x592682,
      sun: 0x6ef7ff
    },
    finisher: {
      top: 0x090414,
      mid: 0x6e0b22,
      horizon: 0xff3b1f,
      sun: 0xfff394
    },
    hangar: {
      top: 0x090d1c,
      mid: 0x141d38,
      horizon: 0x2b1728,
      sun: 0xff4422
    }
  };

  return {
    mesh: dome,
    material: skyMat,
    setMood(name) {
      const p = presets[name] || presets.sunset;
      skyMat.uniforms.uTopColor.value.setHex(p.top);
      skyMat.uniforms.uMidColor.value.setHex(p.mid);
      skyMat.uniforms.uHorizonColor.value.setHex(p.horizon);
      skyMat.uniforms.uSunColor.value.setHex(p.sun);
    },
    update(time) {
      skyMat.uniforms.uTime.value = time;
    }
  };
}

/**
 * STAGE 1 ENVIRONMENT: Subterranean Spiral Emergency Chute -> V-Hawk Hangar Bay
 */
export function buildChuteEnvironment() {
  const group = new THREE.Group();

  // Create a smooth 3D winding CatmullRom spline descending 145m into the underground V-Hawk Hangar
  const points = [];
  const totalPoints = 28;
  for (let i = 0; i <= totalPoints; i++) {
    const t = i / totalPoints;
    const x = Math.sin(t * Math.PI * 3.2) * 16.0 * (1.0 - t * 0.45);
    const y = 92.0 - t * 86.0;
    const z = -t * 240.0;
    points.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(points);

  // Build open-top U-channel half-pipe + upper glass structural ribs along curve
  const tubeRadius = 3.4;
  const segments = 160;
  const radialSegs = 14;
  const frames = curve.computeFrenetFrames(segments, false);

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  // Half-pipe arc from -125 deg to +125 deg around bottom
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const P = curve.getPointAt(u);
    const T = frames.tangents[i];
    // Keep "up" world-aligned so banking in the chute feels natural and never twists upside-down!
    const worldUp = new THREE.Vector3(0, 1, 0);
    const B = new THREE.Vector3().crossVectors(T, worldUp).normalize();
    const N = new THREE.Vector3().crossVectors(B, T).normalize();

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const angle = (v - 0.5) * Math.PI * 1.42; // -128° to +128°
      const dir = new THREE.Vector3()
        .addScaledVector(B, Math.sin(angle))
        .addScaledVector(N, -Math.cos(angle));
      const vert = P.clone().addScaledVector(dir, tubeRadius);
      positions.push(vert.x, vert.y, vert.z);
      // Inward normal
      normals.push(-dir.x, -dir.y, -dir.z);
      uvs.push(v, u * 40.0);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const chuteGeo = new THREE.BufferGeometry();
  chuteGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  chuteGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  chuteGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  chuteGeo.setIndex(indices);

  const matChute = createAnimeMaterial({
    color: 0x22386e,
    shadowColor: 0x0e1633,
    rimColor: 0x38d4ff,
    metallic: 0.65,
    panelGrid: 2.0,
    side: THREE.DoubleSide,
    noOutline: true
  });
  group.add(new THREE.Mesh(chuteGeo, matChute));

  // Overhead Industrial Arch Ribs & Neon Emergency Lights along the chute!
  const matArch = createAnimeMaterial({ color: 0x3a4666, metallic: 0.5 });
  const matAlert = createAnimeMaterial({ color: 0xff3b1f, emissive: 0xff2200, emissiveIntensity: 1.4, noOutline: true });
  const matCyanStrip = createAnimeMaterial({ color: 0x29ecff, emissive: 0x10b8ff, emissiveIntensity: 1.2, noOutline: true });

  for (let i = 4; i < segments; i += 6) {
    const u = i / segments;
    const P = curve.getPointAt(u);
    const T = curve.getTangentAt(u);
    const archGroup = new THREE.Group();
    archGroup.position.copy(P);
    archGroup.lookAt(P.clone().add(T));

    const arch = new THREE.Mesh(new THREE.TorusGeometry(tubeRadius + 0.25, 0.22, 6, 14), matArch);
    archGroup.add(arch);

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.35), i % 12 === 0 ? matAlert : matCyanStrip);
    beacon.position.set(0, tubeRadius - 0.1, 0);
    archGroup.add(beacon);

    group.add(archGroup);
  }

  // Background subterranean reactor pillars & glowing magma conduits outside the chute
  const matPillar = createAnimeMaterial({ color: 0x161d33, metallic: 0.3, noOutline: true });
  const matCorePipe = createAnimeMaterial({ color: 0xff551a, emissive: 0xff3300, emissiveIntensity: 1.1, noOutline: true });
  for (let k = 0; k < 20; k++) {
    const z = -12 - k * 12;
    const side = k % 2 === 0 ? -1 : 1;
    const px = side * (16 + (k % 3) * 5);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 120, 8), matPillar);
    pillar.position.set(px, 45, z);
    group.add(pillar);

    if (k % 3 === 0) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 110, 6), matCorePipe);
      pipe.position.set(px - side * 2.5, 45, z);
      group.add(pipe);
    }
  }

  // PHOTON SUIT-UP TRANSFORMATION GATE at u = 0.46! (Spinning star-prism ring where Kenji transforms into his Pilot Suit!)
  const suitGateU = 0.46;
  const suitGateGroup = new THREE.Group();
  const gateP = curve.getPointAt(suitGateU);
  const gateT = curve.getTangentAt(suitGateU);
  suitGateGroup.position.copy(gateP);
  suitGateGroup.lookAt(gateP.clone().add(gateT));

  const matSuitRing = createAnimeMaterial({ color: 0xffe44d, emissive: 0xffb800, emissiveIntensity: 1.7, noOutline: true });
  const outerGate = new THREE.Mesh(new THREE.TorusGeometry(tubeRadius - 0.15, 0.28, 8, 16), matSuitRing);
  const innerStar = new THREE.Mesh(new THREE.RingGeometry(1.2, tubeRadius - 0.35, 6), createAnimeMaterial({
    color: 0x4df4ff,
    emissive: 0x1ac8ff,
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    noOutline: true
  }));
  suitGateGroup.add(outerGate, innerStar);
  group.add(suitGateGroup);

  // Interactive Boost Rings & Hazard Baffles along the chute!
  const rings = [];
  const hazards = [];

  const matRing = createAnimeMaterial({ color: 0xffd926, emissive: 0xffaa00, emissiveIntensity: 1.5, noOutline: true });
  const matHazard = createAnimeMaterial({ color: 0xff2233, emissive: 0xcc0018, emissiveIntensity: 1.35 });

  // Place 9 golden Sync Rings and 8 red Laser/Baffle Hazards at banked angles!
  const itemLayout = [
    { u: 0.11, type: 'ring', angle: 0.0 },
    { u: 0.18, type: 'hazard', angle: 0.35 },
    { u: 0.23, type: 'ring', angle: -0.48 },
    { u: 0.30, type: 'hazard', angle: -0.32 },
    { u: 0.36, type: 'ring', angle: 0.52 },
    { u: 0.41, type: 'hazard', angle: 0.05 },
    // 0.46 is Suit-Up Gate!
    { u: 0.54, type: 'ring', angle: -0.45 },
    { u: 0.60, type: 'hazard', angle: -0.38 },
    { u: 0.65, type: 'ring', angle: 0.45 },
    { u: 0.71, type: 'hazard', angle: 0.36 },
    { u: 0.76, type: 'ring', angle: 0.0 },
    { u: 0.81, type: 'hazard', angle: -0.12 },
    { u: 0.86, type: 'ring', angle: 0.42 },
    { u: 0.91, type: 'ring', angle: 0.0 }
  ];

  function getChuteSurfaceTransform(u, bankAngle) {
    const P = curve.getPointAt(u);
    const T = curve.getTangentAt(u).normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const B = new THREE.Vector3().crossVectors(T, worldUp).normalize();
    const N = new THREE.Vector3().crossVectors(B, T).normalize();

    const radialDir = new THREE.Vector3()
      .addScaledVector(B, Math.sin(bankAngle))
      .addScaledVector(N, -Math.cos(bankAngle));

    const surfacePos = P.clone().addScaledVector(radialDir, tubeRadius - 0.55);
    const inwardUp = radialDir.clone().negate();
    return { center: P, tangent: T, surfacePos, inwardUp, right: B };
  }

  itemLayout.forEach((item) => {
    const tf = getChuteSurfaceTransform(item.u, item.angle);
    if (item.type === 'ring') {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.13, 8, 14), matRing);
      m.position.copy(tf.surfacePos).addScaledVector(tf.inwardUp, 0.55);
      m.lookAt(m.position.clone().add(tf.tangent));
      group.add(m);
      rings.push({ u: item.u, angle: item.angle, mesh: m, collected: false });
    } else {
      const hg = new THREE.Group();
      hg.position.copy(tf.surfacePos).addScaledVector(tf.inwardUp, 0.45);
      hg.lookAt(hg.position.clone().add(tf.tangent));
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.05, 0.35), matHazard);
      hg.add(bar);
      group.add(hg);
      hazards.push({ u: item.u, angle: item.angle, mesh: hg, hit: false });
    }
  });

  // V-HAWK UNDERGROUND CATAPULT HANGAR AT THE END OF THE CHUTE (u = 1.0 -> z = -240, y = 6)!
  const endP = curve.getPointAt(1.0);
  const hangar = new THREE.Group();
  hangar.position.set(endP.x, endP.y - 7.5, endP.z - 10.0);
  group.add(hangar);

  const matFloor = createAnimeMaterial({ color: 0x1d2640, metallic: 0.45, panelGrid: 4.0, noOutline: true });
  hangar.add(new THREE.Mesh(new THREE.BoxGeometry(34, 1.2, 46), matFloor));
  // Glowing yellow catapult rails leading forward (-Z)
  hangar.add(placeMesh(new THREE.BoxGeometry(0.45, 0.3, 42), matRing, [-1.6, 0.7, -4]));
  hangar.add(placeMesh(new THREE.BoxGeometry(0.45, 0.3, 42), matRing, [1.6, 0.7, -4]));
  // Hangar walls & blast portal ahead
  hangar.add(placeMesh(new THREE.BoxGeometry(1.5, 22, 46), matArch, [-16.5, 10, 0]));
  hangar.add(placeMesh(new THREE.BoxGeometry(1.5, 22, 46), matArch, [16.5, 10, 0]));

  return {
    group,
    curve,
    tubeRadius,
    suitGateU,
    suitGateGroup,
    rings,
    hazards,
    hangarPos: hangar.position.clone(),
    getChuteSurfaceTransform
  };
}

/**
 * STAGE 2 & 3 ENVIRONMENT: Secret Waterfall Catapult -> Coastal Canyon -> Tokyo Bay Sea Elevator
 */
export function buildCanyonEnvironment() {
  const group = new THREE.Group();

  const matWater = createAnimeMaterial({
    color: 0x154ca3,
    shadowColor: 0x0b2159,
    rimColor: 0xffa64d,
    metallic: 0.75,
    noOutline: true
  });
  const matCliff = createAnimeMaterial({
    color: 0x4d3442,
    shadowColor: 0x221426,
    metallic: 0.15,
    outlineThickness: 0.0035
  });
  const matWaterfall = createAnimeMaterial({
    color: 0x9cf0ff,
    emissive: 0x3ec8ff,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.78,
    noOutline: true,
    side: THREE.DoubleSide
  });
  const matGate = createAnimeMaterial({
    color: 0xffd524,
    emissive: 0xff9900,
    emissiveIntensity: 1.4,
    noOutline: true
  });

  // Expansive Tokyo Bay Water Plane
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(900, 1200), matWater);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, 0, -420);
  group.add(ocean);

  // Stylized cel-animated white ocean wave foam strips
  const foamStrips = [];
  const matFoam = createAnimeMaterial({ color: 0xffd8b0, emissive: 0xffaa66, emissiveIntensity: 0.35, noOutline: true });
  for (let i = 0; i < 45; i++) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(8 + (i % 5) * 4, 0.55), matFoam);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(((i * 37) % 160) - 80, 0.08, -20 - i * 18);
    group.add(strip);
    foamStrips.push(strip);
  }

  // Catapult Hangar Tunnel at z = +20 -> z = -25 exiting through a giant roaring Waterfall Cliff!
  const matTunnel = createAnimeMaterial({ color: 0x25304d, metallic: 0.5, noOutline: true });
  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(18, 12, 55), matTunnel);
  tunnel.position.set(0, 12, 5);
  // Flip normals by adding inner walls
  const innerWallL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 12, 55), matTunnel);
  innerWallL.position.set(-8.5, 12, 5);
  const innerWallR = new THREE.Mesh(new THREE.BoxGeometry(1.2, 12, 55), matTunnel);
  innerWallR.position.set(8.5, 12, 5);
  const floorRail = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 55), matTunnel);
  floorRail.position.set(0, 6.2, 5);
  const ceilRail = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 55), matTunnel);
  ceilRail.position.set(0, 18.2, 5);
  group.add(innerWallL, innerWallR, floorRail, ceilRail);

  // Blast doors & Roaring Secret Waterfall Curtain at z = -22!
  const matDoor = createAnimeMaterial({ color: 0xd93829, metallic: 0.6 });
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(8.5, 11, 1.2), matDoor);
  doorL.position.set(-4.2, 12, -20);
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(8.5, 11, 1.2), matDoor);
  doorR.position.set(4.2, 12, -20);
  group.add(doorL, doorR);

  const waterfallCurtain = new THREE.Mesh(new THREE.PlaneGeometry(24, 38), matWaterfall);
  waterfallCurtain.position.set(0, 18, -23);
  group.add(waterfallCurtain);

  // Framing Waterfall Cliffs
  const cliffL = new THREE.Mesh(new THREE.ConeGeometry(28, 68, 7), matCliff);
  cliffL.position.set(-28, 28, -24);
  const cliffR = new THREE.Mesh(new THREE.ConeGeometry(28, 68, 7), matCliff);
  cliffR.position.set(28, 28, -24);
  group.add(cliffL, cliffR);

  // Craggy Cel-Shaded Volcanic Sea Cliffs along Coastal Canyon from z = -60 to z = -435
  for (let i = 0; i < 18; i++) {
    const z = -55 - i * 22;
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (27 + (i % 3) * 8);
    const h = 32 + (i % 4) * 12;

    const cragGroup = new THREE.Group();
    cragGroup.position.set(x, 0, z);
    const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(13 + (i % 3) * 3, 0), matCliff);
    baseRock.scale.set(1.1, 1.85, 1.0);
    baseRock.position.y = h * 0.28;
    const peakRock = new THREE.Mesh(new THREE.ConeGeometry(8 + (i % 3) * 2.5, h * 0.85, 5), matCliff);
    peakRock.position.set(-side * 2.2, h * 0.55, 1.5);
    peakRock.rotation.z = side * 0.12;
    peakRock.rotation.y = i * 1.1;
    cragGroup.add(baseRock, peakRock);
    group.add(cragGroup);
  }

  // Trajectory Sync Gates along the canyon flight path
  const flightGates = [];
  const gateCoords = [
    [0, 14, -85],
    [-8, 17, -165],
    [9, 15, -245],
    [-5, 19, -325],
    [0, 18, -405]
  ];
  gateCoords.forEach(([gx, gy, gz]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.32, 8, 18), matGate);
    ring.position.set(gx, gy, gz);
    group.add(ring);
    flightGates.push({ mesh: ring, passed: false });
  });

  // Hydraulic Sea-Elevator Platform at z = -520 where Vyber 5 rises out of Tokyo Bay for Stage 3 Head Docking!
  const elevatorPlatform = new THREE.Group();
  elevatorPlatform.position.set(0, 0.2, -520);
  const matPlat = createAnimeMaterial({ color: 0x2c3957, metallic: 0.55 });
  elevatorPlatform.add(placeMesh(new THREE.CylinderGeometry(11, 13, 2.4, 12), matPlat, [0, 0.5, 0]));
  elevatorPlatform.add(placeMesh(new THREE.TorusGeometry(10.5, 0.35, 6, 16), matGate, [0, 1.75, 0], [Math.PI / 2, 0, 0]));
  // Twin gantry towers flanking Vyber 5
  [-9.5, 9.5].forEach((tx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.8, 15, 2.2), matPlat);
    tower.position.set(tx, 7.5, -1.5);
    elevatorPlatform.add(tower);
  });
  group.add(elevatorPlatform);

  return {
    group,
    doorL,
    doorR,
    waterfallCurtain,
    flightGates,
    elevatorPlatform,
    foamStrips,
    setDoorsOpen(t) {
      const open = THREE.MathUtils.clamp(t, 0, 1);
      doorL.position.x = -4.2 - open * 8.2;
      doorR.position.x = 4.2 + open * 8.2;
    },
    update(time) {
      waterfallCurtain.position.y = 18 - ((time * 12) % 2.0) * 0.4;
      foamStrips.forEach((s, idx) => {
        s.scale.x = 0.85 + Math.sin(time * 2.5 + idx) * 0.2;
      });
    }
  };
}

/**
 * ACT 0 & ACT 2 BATTLE ARENA: Burning 1978 Tokyo Bay Coastal Cityscape & Mt. Fuji Horizon!
 */
export function buildTokyoBayArena() {
  const group = new THREE.Group();

  // Coastal concrete pier & battleground plaza + shimmering bay water alongside
  const matGround = createAnimeMaterial({
    color: 0x3b354a,
    shadowColor: 0x1d172b,
    metallic: 0.2,
    panelGrid: 6.0,
    noOutline: true
  });
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(140, 2.0, 110), matGround);
  plaza.position.set(0, -1.0, 0);
  group.add(plaza);

  // Highway road markings & seawall edge
  const matRoad = createAnimeMaterial({ color: 0x242030, noOutline: true });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(130, 10), matRoad);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.04, 15);
  group.add(road);

  // Shimmering Tokyo Bay ocean stretching to the horizon behind the seawall
  const matBay = createAnimeMaterial({
    color: 0x1a428a,
    shadowColor: 0x0b1945,
    rimColor: 0xff7b38,
    metallic: 0.85,
    noOutline: true
  });
  const bayWater = new THREE.Mesh(new THREE.PlaneGeometry(750, 500), matBay);
  bayWater.rotation.x = -Math.PI / 2;
  bayWater.position.set(0, -0.45, -180);
  group.add(bayWater);

  // Iconic Mount Fuji Silhouette on the distant sunset horizon!
  const matFuji = createAnimeMaterial({ color: 0x331c4a, shadowColor: 0x1c0d30, metallic: 0.1, noOutline: true });
  const matSnow = createAnimeMaterial({ color: 0xffb899, shadowColor: 0xc4646c, metallic: 0.2, noOutline: true });
  const fuji = new THREE.Group();
  fuji.position.set(-75, -2, -265);
  fuji.add(placeMesh(new THREE.ConeGeometry(88, 52, 8), matFuji, [0, 25, 0]));
  fuji.add(placeMesh(new THREE.ConeGeometry(28, 17, 8), matSnow, [0, 42.6, 0]));
  group.add(fuji);

  // Rainbow/Tokyo Bay Suspension Bridge Towers in mid-background
  const matBridge = createAnimeMaterial({ color: 0xc92c2c, shadowColor: 0x521024, metallic: 0.5, outlineThickness: 0.003 });
  [-42, 42].forEach((bx) => {
    const tower = new THREE.Group();
    tower.position.set(bx, 0, -82);
    tower.add(placeMesh(new THREE.BoxGeometry(2.2, 36, 2.2), matBridge, [-5, 18, 0]));
    tower.add(placeMesh(new THREE.BoxGeometry(2.2, 36, 2.2), matBridge, [5, 18, 0]));
    tower.add(placeMesh(new THREE.BoxGeometry(12, 2.0, 2.4), matBridge, [0, 14, 0]));
    tower.add(placeMesh(new THREE.BoxGeometry(12, 2.0, 2.4), matBridge, [0, 28, 0]));
    group.add(tower);
  });
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(150, 1.4, 5.5), matBridge);
  bridgeDeck.position.set(0, 11, -82);
  group.add(bridgeDeck);

  // 1978 Tokyo Skyline Buildings (flanking the battleground for massive giant-robot scale!)
  const bldgColors = [0x46405e, 0x594a63, 0x384566, 0x6b4f5b];
  const matWindowGlow = createAnimeMaterial({
    color: 0xffd266,
    emissive: 0xff9922,
    emissiveIntensity: 0.85,
    noOutline: true
  });
  const matFire = createAnimeMaterial({
    color: 0xff621a,
    emissive: 0xff3300,
    emissiveIntensity: 1.4,
    noOutline: true
  });

  const buildingPositions = [
    // Left flank city blocks
    [-34, -26, 7.5, 18, 7.5],
    [-46, -12, 9, 25, 8],
    [-38, 12, 8, 15, 8],
    [-52, 24, 10, 22, 9],
    [-26, -42, 8, 21, 8],
    // Right flank city blocks
    [35, -28, 8.5, 22, 8],
    [48, -10, 9.5, 28, 9],
    [38, 14, 7.5, 14, 7.5],
    [52, 26, 11, 20, 9],
    [25, -45, 7.5, 17, 7.5],
    // Foreground-side low warehouses (give awesome giant-scale framing without blocking camera!)
    [-24, 26, 6.5, 6.5, 5.5],
    [26, 28, 7.0, 5.8, 5.5]
  ];

  const fires = [];
  buildingPositions.forEach(([x, z, w, h, d], idx) => {
    const bMat = createAnimeMaterial({
      color: bldgColors[idx % bldgColors.length],
      metallic: 0.25,
      panelGrid: 3.0,
      outlineThickness: 0.0035
    });
    const bGroup = new THREE.Group();
    bGroup.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
    body.position.y = h * 0.5;
    bGroup.add(body);

    // Lit window strips
    for (let wy = 3; wy < h - 2; wy += 3.6) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.75, d + 0.14), matWindowGlow);
      win.position.y = wy;
      bGroup.add(win);
    }

    // Tokyo Tower-style red/white radio spire on select skyscrapers
    if (idx % 3 === 0) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 6.5, 5), matBridge);
      spire.position.y = h + 3.2;
      bGroup.add(spire);
    }

    // Flickering battle fires & drifting cel smoke on damaged coastal towers
    if (idx % 2 === 1) {
      const flame = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), matFire);
      flame.position.set(0, h + 0.6, 0);
      bGroup.add(flame);
      fires.push(flame);
    }

    group.add(bGroup);
  });

  // Dramatic Sweeping Civil-Defense Searchlights!
  const matBeam = createAnimeMaterial({
    color: 0xfff0aa,
    emissive: 0xffdd66,
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.16,
    noOutline: true,
    side: THREE.DoubleSide
  });
  const searchlights = [];
  [-32, 34].forEach((sx, i) => {
    const beamGeo = new THREE.ConeGeometry(6.5, 75, 10, 1, true);
    beamGeo.translate(0, 37.5, 0);
    const beam = new THREE.Mesh(beamGeo, matBeam);
    beam.position.set(sx, 0.5, -36);
    beam.rotation.z = i === 0 ? -0.35 : 0.35;
    group.add(beam);
    searchlights.push(beam);
  });

  return {
    group,
    fires,
    searchlights,
    update(time) {
      fires.forEach((f, idx) => {
        const s = 0.85 + Math.sin(time * 14 + idx * 2.1) * 0.25;
        f.scale.set(s, s * 1.35, s);
        f.rotation.y = time * 3.0;
      });
      searchlights.forEach((b, idx) => {
        b.rotation.z = (idx === 0 ? -0.25 : 0.25) + Math.sin(time * 0.85 + idx * 2.0) * 0.32;
        b.rotation.x = 0.12 + Math.cos(time * 0.6 + idx) * 0.12;
      });
    }
  };
}
