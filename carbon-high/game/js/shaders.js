import * as THREE from 'three';

/**
 * 1978 Japanese Super Robot Cel-Shading & 35mm Broadcast Post-Processing Pipeline
 * Replicates hand-painted Toei/Sunrise gouache cels:
 * - Stepped 3-band lighting with deep ultramarine/burgundy shadow tinting
 * - Crisp hand-painted metallic specular bands (Super-Alloy Z sheen)
 * - Hard stepped rim lighting (sunset amber / photon cyan)
 * - Subtle 35mm Eastmancolor film curve, halation, and grain
 */

const CEL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vec4 mvPosition = viewMatrix * worldPosition;
    vViewPosition = -mvPosition.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const CEL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uShadowColor;
  uniform vec3 uRimColor;
  uniform vec3 uEmissive;
  uniform float uEmissiveIntensity;
  uniform vec3 uLightDir;
  uniform float uMetallic;
  uniform float uRimPower;
  uniform float uFlash;
  uniform vec3 uFlashColor;
  uniform float uOpacity;
  uniform float uPanelGrid;

  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPosition);
    vec3 L = normalize(uLightDir);
    vec3 H = normalize(L + V);

    // Diffuse cel bands (3 crisp gouache paint steps)
    float NdotL = dot(N, L);
    float lightBand = smoothstep(-0.08, -0.04, NdotL);
    float highBand  = smoothstep(0.52, 0.56, NdotL);

    // In 1978 anime cels, shadows shift toward cool Prussian blue / deep burgundy
    vec3 baseCol = mix(uShadowColor, uColor, lightBand);
    baseCol = mix(baseCol, uColor * 1.14 + vec3(0.04, 0.03, 0.02), highBand);

    // Crisp hand-painted anime specular strip (Alloy Z metallic band)
    float NdotH = max(dot(N, H), 0.0);
    float specThresh = mix(0.965, 0.88, uMetallic);
    float specBand1 = smoothstep(specThresh, specThresh + 0.015, pow(NdotH, mix(24.0, 14.0, uMetallic)));
    float specBand2 = smoothstep(0.985, 0.992, pow(NdotH, 42.0));
    vec3 specCol = mix(vec3(1.0, 0.97, 0.88), uColor * 0.4 + vec3(0.85), 0.35);
    baseCol += specCol * specBand1 * (0.22 + 0.52 * uMetallic) * lightBand;
    baseCol += vec3(1.0, 0.99, 0.94) * specBand2 * (0.35 * uMetallic);

    // Stepped dramatic rim kick (backlight silhouette edge)
    float fresnel = 1.0 - max(dot(N, V), 0.0);
    float rimMask = smoothstep(0.68, 0.73, pow(fresnel, uRimPower)) * smoothstep(-0.35, 0.25, NdotL + 0.45);
    baseCol = mix(baseCol, uRimColor, rimMask * 0.65);

    // Optional subtle painted panel-line seam via UV coordinates
    if (uPanelGrid > 0.5) {
      float gx = abs(fract(vUv.x * uPanelGrid) - 0.5);
      float gy = abs(fract(vUv.y * uPanelGrid) - 0.5);
      float lineMask = smoothstep(0.47, 0.49, max(gx, gy));
      baseCol = mix(baseCol, baseCol * 0.32, lineMask * 0.55);
    }

    // Emissive glow (robot eyes, photon core, thrusters)
    baseCol += uEmissive * uEmissiveIntensity;

    // Hit / activation flash override
    baseCol = mix(baseCol, uFlashColor, clamp(uFlash, 0.0, 1.0));

    gl_FragColor = vec4(baseCol, uOpacity);
  }
`;

// Shared global anime light direction & flash registry so scenes can animate lighting dynamically
export const AnimeLighting = {
  lightDir: new THREE.Vector3(0.65, 0.82, 0.55).normalize(),
  rimColor: new THREE.Color(0xff9e55),
  materials: new Set()
};

export function updateAnimeLighting(lightDir, rimHex) {
  if (lightDir) AnimeLighting.lightDir.copy(lightDir).normalize();
  if (rimHex !== undefined) AnimeLighting.rimColor.set(rimHex);
  for (const mat of AnimeLighting.materials) {
    if (!mat.userData.lockRim && rimHex !== undefined) {
      mat.uniforms.uRimColor.value.copy(AnimeLighting.rimColor);
    }
    if (lightDir) {
      // Transform world lightDir to view space happens per-frame in updateMaterialsForCamera
    }
  }
}

export function updateMaterialsForCamera(camera) {
  const viewLight = AnimeLighting.lightDir.clone().transformDirection(camera.matrixWorldInverse);
  for (const mat of AnimeLighting.materials) {
    mat.uniforms.uLightDir.value.copy(viewLight);
  }
}

/**
 * Creates a 1978 cel-shaded anime material compatible with OutlineEffect
 */
export function createAnimeMaterial({
  color = 0xd92525,
  shadowColor = null,
  rimColor = null,
  emissive = 0x000000,
  emissiveIntensity = 0.0,
  metallic = 0.45,
  rimPower = 1.35,
  outlineThickness = 0.0042,
  outlineColor = [0.07, 0.04, 0.10],
  noOutline = false,
  transparent = false,
  opacity = 1.0,
  side = THREE.FrontSide,
  panelGrid = 0.0
} = {}) {
  const base = new THREE.Color(color);
  // Compute authentic 70s cool cel-shadow color if not explicitly given
  let shadow;
  if (shadowColor !== null) {
    shadow = new THREE.Color(shadowColor);
  } else {
    const hsl = {};
    base.getHSL(hsl);
    // Shift hue slightly toward deep ultramarine/violet and darken cleanly
    const targetHue = hsl.s < 0.12 ? 0.64 : (hsl.h + (hsl.h < 0.5 ? -0.05 : 0.04) + 1.0) % 1.0;
    shadow = new THREE.Color().setHSL(
      targetHue,
      Math.min(1.0, Math.max(0.28, hsl.s * 1.15)),
      Math.max(0.06, hsl.l * 0.42)
    );
  }

  const rim = rimColor !== null ? new THREE.Color(rimColor) : AnimeLighting.rimColor.clone();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: base },
      uShadowColor: { value: shadow },
      uRimColor: { value: rim },
      uEmissive: { value: new THREE.Color(emissive) },
      uEmissiveIntensity: { value: emissiveIntensity },
      uLightDir: { value: new THREE.Vector3(0.5, 0.7, 0.5).normalize() },
      uMetallic: { value: metallic },
      uRimPower: { value: rimPower },
      uFlash: { value: 0.0 },
      uFlashColor: { value: new THREE.Color(0xffffff) },
      uOpacity: { value: opacity },
      uPanelGrid: { value: panelGrid }
    },
    vertexShader: CEL_VERTEX_SHADER,
    fragmentShader: CEL_FRAGMENT_SHADER,
    transparent,
    side
  });

  mat.userData.lockRim = rimColor !== null;
  mat.userData.outlineParameters = {
    thickness: noOutline ? 0.0 : outlineThickness,
    color: outlineColor,
    alpha: noOutline ? 0.0 : 1.0,
    visible: !noOutline,
    keepAlive: true
  };

  AnimeLighting.materials.add(mat);
  return mat;
}

/**
 * Sets flash intensity across an entire 3D model hierarchy (for hit impacts, electrocution, power-up)
 */
export function setModelFlash(object3D, amount, flashHex = 0xffffff) {
  object3D.traverse((child) => {
    if (child.isMesh && child.material && child.material.uniforms && child.material.uniforms.uFlash) {
      child.material.uniforms.uFlash.value = amount;
      child.material.uniforms.uFlashColor.value.set(flashHex);
    }
  });
}

/**
 * 1978 35mm Broadcast Cel Post-Processing Shader
 * Adds:
 * - Screen-space luminance ink accentuation (sharpens internal edges)
 * - Warm 1978 Toei Eastmancolor grade (lifted Prussian blue blacks, warm amber highlights)
 * - Subtle edge chromatic fringe & 35mm cel film grain
 * - Sakuga Impact Frame toggle (instant Kanada high-contrast B&W / Crimson impact inversion!)
 */
export const AnimeFilmShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0.0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uImpactMode: { value: 0.0 }, // 0 = normal, 1 = B&W sakuga flash, 2 = Crimson-black flash
    uVignette: { value: 0.34 },
    uChromatic: { value: 0.0014 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uImpactMode;
    uniform float uVignette;
    uniform float uChromatic;

    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float dist = length(centered);

      // Subtle optical lens chromatic shift near screen edges (classic 70s telephoto zoom lens look)
      vec2 caOffset = centered * dist * uChromatic;
      float r = texture2D(tDiffuse, uv + caOffset).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - caOffset).b;
      vec3 col = vec3(r, g, b);

      // Screen-space Sobel luminance ink reinforcement
      vec2 texel = 1.0 / uResolution;
      float lC = luma(col);
      float lL = luma(texture2D(tDiffuse, uv - vec2(texel.x, 0.0)).rgb);
      float lR = luma(texture2D(tDiffuse, uv + vec2(texel.x, 0.0)).rgb);
      float lU = luma(texture2D(tDiffuse, uv + vec2(0.0, texel.y)).rgb);
      float lD = luma(texture2D(tDiffuse, uv - vec2(0.0, texel.y)).rgb);
      float edge = abs(lL - lR) + abs(lU - lD);
      float inkMask = smoothstep(0.22, 0.52, edge);
      col = mix(col, vec3(0.06, 0.03, 0.09), inkMask * 0.42);

      // Sakuga Kanada Impact Frame modes (2-3 frame dramatic flash on heavy hits!)
      if (uImpactMode > 0.5) {
        float bw = step(0.42, lC - edge * 0.65);
        if (uImpactMode < 1.5) {
          // Mode 1: Pure stark ink Black & White negative burst
          col = mix(vec3(0.04, 0.02, 0.06), vec3(1.0, 0.98, 0.92), bw);
        } else {
          // Mode 2: Blazing Crimson & Ink Silhouette
          col = mix(vec3(0.05, 0.01, 0.04), vec3(1.0, 0.18, 0.08), bw);
        }
        gl_FragColor = vec4(col, 1.0);
        return;
      }

      // 1978 Toei Eastmancolor grade: rich Prussian-indigo shadow floor + warm sunset highlights
      vec3 shadowLift = vec3(0.035, 0.026, 0.062);
      col = max(col, vec3(0.0));
      col = col * vec3(1.04, 0.99, 0.96) + shadowLift * (1.0 - smoothstep(0.0, 0.45, lC));
      // Slight contrast S-curve for punchy gouache cel saturation
      col = mix(col, smoothstep(0.0, 1.0, col), 0.18);

      // Fine 35mm animation camera grain (12fps stepped time so grain feels like film frames!)
      float filmTick = floor(uTime * 12.0);
      float grain = (hash(uv * uResolution * 0.5 + filmTick) - 0.5) * 0.034;
      col += grain;

      // Subtle CRT/film corner vignette
      float vig = 1.0 - smoothstep(0.38, 0.92, dist) * uVignette;
      col *= vig;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `
};
