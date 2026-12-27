// VYBER 5 — 1978 Japanese Super Robot Cel-Shading & Ink Outline Toolkit
import * as THREE from '../vendor/three.module.js';

// Shared global sun direction (fiery Tokyo Bay twilight sunset from back-right-up)
export const ANIME_LIGHT_DIR = new THREE.Vector3(0.58, 0.72, 0.48).normalize();

const CEL_VERT = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPosition.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const CEL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uShadowColor;
  uniform vec3 uEmissive;
  uniform vec3 uRimColor;
  uniform float uRimStrength;
  uniform float uMetallic;
  uniform vec3 uLightDir;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uFlash;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 L = normalize(uLightDir);
    vec3 V = normalize(vViewDir);

    float ndl = dot(N, L);

    // Authentic 1978 Toei cel-animation 3-tone hard step shading
    float litMask = smoothstep(0.10, 0.14, ndl);
    float deepMask = smoothstep(-0.28, -0.23, ndl);

    vec3 midColor = mix(uShadowColor, uColor, 0.48);
    vec3 deepShadow = uShadowColor * 0.72;
    vec3 baseCol = mix(deepShadow, midColor, deepMask);
    baseCol = mix(baseCol, uColor * 1.08, litMask);

    // Classic 70s super-robot painted-metal crisp specular highlight band
    vec3 H = normalize(L + V);
    float ndh = max(dot(N, H), 0.0);
    float specBand = smoothstep(0.86, 0.89, ndh) * uMetallic * litMask;
    // Secondary diagonal cel gleam on glossy armor
    float gleam = smoothstep(0.955, 0.97, ndh) * uMetallic * 0.65;
    baseCol += vec3(1.0, 0.97, 0.88) * (specBand * 0.52 + gleam);

    // Fiery twilight silhouette rim highlight
    float fresnel = 1.0 - max(dot(N, V), 0.0);
    float rim = smoothstep(0.56, 0.64, fresnel) * uRimStrength * smoothstep(-0.35, 0.35, ndl + 0.35);
    baseCol += uRimColor * rim;

    // Emissive energy glow
    baseCol += uEmissive;

    // Hit-flash / anime impact frame override
    baseCol = mix(baseCol, vec3(1.0, 0.98, 0.92), uFlash);

    // Distance atmospheric sunset haze
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = clamp((dist - uFogNear) / max(1.0, (uFogFar - uFogNear)), 0.0, 1.0);
    baseCol = mix(baseCol, uFogColor, fogFactor * 0.85);

    gl_FragColor = vec4(baseCol, 1.0);
  }
`;

// Compute authentic cool-indigo/violet-tinted cel shadow color (like 1970s gouache cels!)
function computeCelShadow(hexColor) {
  const c = new THREE.Color(hexColor);
  const shadow = c.clone();
  shadow.multiplyScalar(0.52);
  shadow.r *= 0.86;
  shadow.g *= 0.84;
  shadow.b = Math.min(1.0, shadow.b * 1.15 + 0.06);
  return shadow;
}

export function createCelMaterial(hexColor, opts = {}) {
  const base = new THREE.Color(hexColor);
  const shadow = opts.shadowColor ? new THREE.Color(opts.shadowColor) : computeCelShadow(hexColor);
  const emissive = opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000);
  const rimColor = opts.rimColor ? new THREE.Color(opts.rimColor) : new THREE.Color(0xffb454);

  return new THREE.ShaderMaterial({
    vertexShader: CEL_VERT,
    fragmentShader: CEL_FRAG,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      uColor: { value: base },
      uShadowColor: { value: shadow },
      uEmissive: { value: emissive },
      uRimColor: { value: rimColor },
      uRimStrength: { value: opts.rimStrength ?? 0.55 },
      uMetallic: { value: opts.metallic ?? 0.72 },
      uLightDir: { value: ANIME_LIGHT_DIR.clone() },
      uFogColor: { value: new THREE.Color(opts.fogColor ?? 0xd86b42) },
      uFogNear: { value: opts.fogNear ?? 95.0 },
      uFogFar: { value: opts.fogFar ?? 340.0 },
      uFlash: { value: 0.0 },
    },
  });
}

// Inverted-hull black anime ink outline shader
const OUTLINE_VERT = /* glsl */ `
  uniform float uThickness;
  void main() {
    vec3 extruded = position + normal * uThickness;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
  }
`;

const OUTLINE_FRAG = /* glsl */ `
  uniform vec3 uOutlineColor;
  void main() {
    gl_FragColor = vec4(uOutlineColor, 1.0);
  }
`;

export function createOutlineMaterial(thickness = 0.055, color = 0x0b0a12) {
  return new THREE.ShaderMaterial({
    vertexShader: OUTLINE_VERT,
    fragmentShader: OUTLINE_FRAG,
    side: THREE.BackSide,
    uniforms: {
      uThickness: { value: thickness },
      uOutlineColor: { value: new THREE.Color(color) },
    },
  });
}

// Helper: creates a cel-shaded mesh with an attached crisp ink outline child
export function makeCelMesh(geometry, material, outlineThickness = 0.05, outlineColor = 0x0b0a12) {
  const mesh = new THREE.Mesh(geometry, material);
  if (outlineThickness > 0) {
    const outlineMat = createOutlineMaterial(outlineThickness, outlineColor);
    const outline = new THREE.Mesh(geometry, outlineMat);
    outline.name = 'inkOutline';
    outline.renderOrder = -1;
    mesh.add(outline);
  }
  return mesh;
}

// Flash all cel materials inside a 3D hierarchy (for anime hit-flash frames!)
export function setHierarchyFlash(root, amount) {
  root.traverse((obj) => {
    if (obj.isMesh && obj.material && obj.material.uniforms && obj.material.uniforms.uFlash) {
      obj.material.uniforms.uFlash.value = amount;
    }
  });
}

// Update fog tint across cel materials when transitioning environments (e.g. Chute -> Sunset -> Storm)
export function setSceneCelFog(root, fogHex, near = 95, far = 340) {
  const c = new THREE.Color(fogHex);
  root.traverse((obj) => {
    if (obj.isMesh && obj.material && obj.material.uniforms && obj.material.uniforms.uFogColor) {
      obj.material.uniforms.uFogColor.value.copy(c);
      obj.material.uniforms.uFogNear.value = near;
      obj.material.uniforms.uFogFar.value = far;
    }
  });
}

// Hand-painted 1978 Toei twilight/sunset anime sky dome generated onto a high-res canvas texture
export function createAnimeSkyDome(mode = 'sunset') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Rich cel-painted sky gradient (horizon sits at y=0.50 on SphereGeometry!)
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  if (mode === 'storm') {
    grad.addColorStop(0.0, '#070514');
    grad.addColorStop(0.18, '#1b0d38');
    grad.addColorStop(0.32, '#5a143a');
    grad.addColorStop(0.43, '#b82032');
    grad.addColorStop(0.50, '#ff6830');
    grad.addColorStop(0.58, '#4a1426');
    grad.addColorStop(1.0, '#140814');
  } else {
    grad.addColorStop(0.0, '#0c153c');
    grad.addColorStop(0.16, '#232b6d');
    grad.addColorStop(0.29, '#7a2f66');
    grad.addColorStop(0.39, '#d64734');
    grad.addColorStop(0.46, '#f68a32');
    grad.addColorStop(0.50, '#ffe07d');
    grad.addColorStop(0.56, '#c94c38');
    grad.addColorStop(1.0, '#23162b');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Iconic 70s sunbeams bursting RIGHT behind the Tokyo Bay horizon (y = 0.49)!
  const sunX = canvas.width * 0.50;
  const sunY = canvas.height * 0.49;
  ctx.save();
  ctx.translate(sunX, sunY);
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 520, angle, angle + 0.095);
    ctx.closePath();
    ctx.fillStyle = mode === 'storm' ? 'rgba(255, 85, 65, 0.12)' : 'rgba(255, 232, 140, 0.15)';
    ctx.fill();
  }
  // Blazing golden anime sun disc
  const sunGrad = ctx.createRadialGradient(0, 0, 14, 0, 0, 155);
  sunGrad.addColorStop(0, '#fffbe0');
  sunGrad.addColorStop(0.28, 'rgba(255, 210, 96, 0.92)');
  sunGrad.addColorStop(1, 'rgba(255, 110, 50, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 155, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Stylized painted 70s anime gouache cloud banks right across the upper-horizon sky!
  const cloudBands = [
    { y: 0.28, count: 14, col: mode === 'storm' ? '#2c1138' : '#4a265c', rim: '#ff964f', h: 28 },
    { y: 0.37, count: 18, col: mode === 'storm' ? '#521536' : '#a83440', rim: '#ffc46b', h: 24 },
    { y: 0.44, count: 22, col: mode === 'storm' ? '#7a1c2e' : '#e05e38', rim: '#ffe68a', h: 18 },
  ];
  cloudBands.forEach((band, bIdx) => {
    for (let i = 0; i < band.count; i++) {
      const cx = ((i + (bIdx * 0.37)) / band.count) * canvas.width;
      const cy = canvas.height * band.y + Math.sin(i * 2.1 + bIdx) * 18;
      const w = 75 + ((i * 37) % 85);
      const h = band.h + ((i * 19) % 24);
      // Sunlit bottom rim
      ctx.fillStyle = band.rim;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, w * 0.92, h * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Main cloud body
      ctx.fillStyle = band.col;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 2, w, h * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Twinkling twilight stars near zenith
  ctx.fillStyle = 'rgba(255, 250, 225, 0.8)';
  for (let s = 0; s < 55; s++) {
    const sx = (s * 197.3) % canvas.width;
    const sy = (s * 53.7) % (canvas.height * 0.32);
    const r = (s % 3 === 0) ? 1.8 : 1.0;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;

  const skyGeo = new THREE.SphereGeometry(420, 32, 20);
  const skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false });
  const dome = new THREE.Mesh(skyGeo, skyMat);
  dome.renderOrder = -100;
  return dome;
}
