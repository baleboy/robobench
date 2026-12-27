// Effects animation: cel sprites, beams, lightning, shockwaves, debris, speed streaks.
import * as THREE from 'three';
import { toon } from './engine/toon.js';
import { part, box, ext, tagId } from './engine/geo.js';
import { smokeSheet, blastSheet, glowSprite, starSprite } from './art/paint.js';
import { onUpdate, rnd, lerp, clamp, TAU } from './engine/core.js';

const spriteVert = /* glsl */`
uniform vec2 uScale;
uniform float uRot;
out vec2 vUv;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float c = cos(uRot), s = sin(uRot);
  vec2 p = mat2(c, s, -s, c) * (position.xy * uScale);
  mv.xy += p;
  gl_Position = projectionMatrix * mv;
}`;
const meshVert = /* glsl */`
out vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const occl = /* glsl */`
uniform sampler2D uDepth;
uniform float uDepthBias;
bool hidden() {
  float d = texture(uDepth, gl_FragCoord.xy / vec2(1440.0, 1080.0)).x;
  return gl_FragCoord.z - uDepthBias > d;
}`;

const spriteFrag = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uMap;
uniform float uFrame, uFrames, uOpacity, uGlow, uAdd;
uniform vec3 uTint;
${occl}
void main() {
  if (hidden()) discard;
  vec4 t = texture(uMap, vec2((vUv.x + uFrame) / uFrames, vUv.y));
  float a = t.a * uOpacity;
  if (a < 0.004) discard;
  vec3 c = t.rgb * uTint;
  o = uAdd > 0.5 ? vec4(c * a, a * uGlow) : vec4(c * a, a);
  if (uAdd < 0.5) o = vec4(c * a, a);
}`;

const beamFrag = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 o;
uniform vec3 uColor, uCore;
uniform float uTime, uOpacity, uGlow, uBands;
${occl}
void main() {
  if (hidden()) discard;
  float t = floor(uTime * 24.0) / 24.0;
  float wob = sin(vUv.y * uBands - t * 38.0 + vUv.x * 12.566);
  float ring = step(0.3, wob);
  vec3 c = mix(uColor, uCore, ring * 0.75);
  o = vec4(c * uOpacity, uGlow * uOpacity);
}`;

export class FX {
  constructor(pipe) {
    this.pipe = pipe;
    this.scene = pipe.fxScene;
    this.items = new Set();
    this.depth = pipe.depthUniform;
    this.sheets = {
      smoke: smokeSheet(), dust: smokeSheet(['#9a7a70', '#cfae90', '#f4dcb4']),
      white: smokeSheet(['#8aa0c8', '#cfdcf0', '#ffffff']), black: smokeSheet(['#140c1c', '#2e2038', '#52405a']),
      blast: blastSheet(), glow: glowSprite(), cyan: glowSprite('#ffffff', '#7ef0ff', 'rgba(20,90,255,0)'),
      red: glowSprite('#fff2d0', '#ff5a30', 'rgba(200,0,40,0)'), star: starSprite(),
    };
    this.plane = new THREE.PlaneGeometry(1, 1);
    onUpdate((dt, t) => {
      for (const it of [...this.items]) {
        it.age += dt;
        if (it.age >= it.life || it.dead) { this.kill(it); continue; }
        it.update(it, dt, it.age / it.life, t);
      }
    });
  }
  add(obj, life, update) {
    const it = { obj, life, age: 0, update, dead: false, kill: () => it.dead = true };
    this.scene.add(obj);
    this.items.add(it);
    update(it, 0, 0, 0);
    return it;
  }
  kill(it) {
    this.items.delete(it);
    this.scene.remove(it.obj);
    it.obj.traverse(o => {
      if (o.material) o.material.dispose();
      if (o.geometry && o.geometry !== this.plane) o.geometry.dispose();
    });
  }
  clear() { for (const it of [...this.items]) this.kill(it); }

  spriteMat(sheet, additive) {
    const s = this.sheets[sheet];
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: spriteVert, fragmentShader: spriteFrag,
      uniforms: {
        uMap: { value: s.tex }, uFrames: { value: s.frames }, uFrame: { value: 0 }, uOpacity: { value: 1 }, uGlow: { value: 1 },
        uScale: { value: new THREE.Vector2(1, 1) }, uRot: { value: 0 }, uAdd: { value: additive ? 1 : 0 },
        uTint: { value: new THREE.Color(1, 1, 1) }, uDepth: this.depth, uDepthBias: { value: 0 },
      },
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor,
      blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: additive ? THREE.OneFactor : THREE.ZeroFactor,
      blendDstAlpha: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    });
  }
  /** single animated billboard */
  sprite(sheet, pos, o = {}) {
    const additive = o.add ?? ['glow', 'cyan', 'red', 'star'].includes(sheet);
    const m = new THREE.Mesh(this.plane, this.spriteMat(sheet, additive));
    m.frustumCulled = false;
    m.position.copy(pos);
    m.renderOrder = o.order ?? (additive ? 5 : 2);
    const u = m.material.uniforms;
    const size = o.size ?? 4, grow = o.grow ?? 1, vel = o.vel || new THREE.Vector3();
    const frames = this.sheets[sheet].frames, rot = o.rot ?? (frames > 1 ? rnd(-.5, .5) : 0), spin = o.spin ?? 0;
    u.uDepthBias.value = o.bias ?? 0;
    if (o.tint) u.uTint.value.set(o.tint);
    const v = vel.clone();
    let delay = o.delay || 0;
    return this.add(m, (o.life ?? .8) + delay, (it, dt) => {
      const a = it.age - delay;
      m.visible = a >= 0;
      if (a < 0) return;
      const k = clamp(a / (it.life - delay));
      v.y += (o.rise ?? 0) * dt;
      v.multiplyScalar(Math.exp(-(o.drag ?? 0) * dt));
      m.position.addScaledVector(v, dt);
      if (o.follow) o.follow(m.position);
      u.uFrame.value = frames > 1 ? Math.min(frames - 1, Math.floor(Math.floor(a * 12) / Math.max(1, Math.floor((it.life - delay) * 12)) * frames)) : 0;
      const s = size * lerp(1, grow, 1 - (1 - k) * (1 - k));
      u.uScale.value.set(s * (o.flipX && rnd() < .5 ? -1 : 1), s);
      u.uRot.value = rot + spin * Math.floor(a * 12) / 12;
      u.uOpacity.value = (o.opacity ?? 1) * (o.fade === false ? 1 : clamp((1 - k) * 3));
    });
  }
  explosion(pos, size = 8, n = 7, spread = 1) {
    this.sprite('glow', pos, { size: size * 1.7, life: .26, grow: 1.35, opacity: .8 });
    this.sprite('blast', pos, { size: size * 1.35, life: .8, grow: 1.35, bias: .002 });
    for (let i = 0; i < n; i++) {
      const d = new THREE.Vector3(rnd(-1, 1), rnd(-.5, 1), rnd(-.4, .8)).multiplyScalar(size * .42 * spread);
      this.sprite('blast', pos.clone().add(d), { size: size * rnd(.6, 1.0), life: rnd(.55, .95), grow: 1.4, delay: rnd(.02, .3), vel: d.multiplyScalar(.5) });
    }
    for (let i = 0; i < n + 2; i++) {
      const d = new THREE.Vector3(rnd(-1, 1), rnd(-.2, 1), rnd(-1, 1)).multiplyScalar(size * .4 * spread);
      this.sprite('smoke', pos.clone().add(d), { size: size * rnd(.6, 1.1), life: rnd(1.3, 2.3), grow: 1.7, delay: rnd(.25, .55), vel: d.multiplyScalar(.55), rise: 2.2, drag: 1.4 });
    }
  }
  puff(sheet, pos, n, size, spread, o = {}) {
    for (let i = 0; i < n; i++) {
      const d = new THREE.Vector3(rnd(-1, 1), rnd(-.2, .5), rnd(-1, 1)).multiplyScalar(spread);
      this.sprite(sheet, pos.clone().add(d), { size: size * rnd(.7, 1.2), life: rnd(.8, 1.5), grow: 1.8, vel: d.multiplyScalar(1.2), rise: 1.2, drag: 2, ...o });
    }
  }
  sparks(pos, n = 30, speed = 26, color = '#ffe27a', life = .55) {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 9);
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 6), 2));
    const ps = [];
    for (let i = 0; i < n; i++) ps.push({ p: pos.clone(), v: new THREE.Vector3(rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(.35, 1)) });
    const m = new THREE.Mesh(geo, this.flatMat(color));
    m.frustumCulled = false;
    this.add(m, life, (it, dt, k) => {
      ps.forEach((s, i) => {
        s.v.y -= 22 * dt; s.v.multiplyScalar(Math.exp(-2.4 * dt)); s.p.addScaledVector(s.v, dt);
        const tail = s.p.clone().addScaledVector(s.v, -.09 * (1 - k));
        const side = new THREE.Vector3(-s.v.y, s.v.x, 0).normalize().multiplyScalar(.17 * (1 - k));
        arr.set([s.p.x + side.x, s.p.y + side.y, s.p.z, s.p.x - side.x, s.p.y - side.y, s.p.z, tail.x, tail.y, tail.z], i * 9);
      });
      geo.attributes.position.needsUpdate = true;
    });
  }
  flatMat(color, glow = 1) {
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: meshVert, fragmentShader: /* glsl */`
        precision highp float; in vec2 vUv; out vec4 o; uniform vec3 uColor; uniform float uOpacity, uGlow; ${occl}
        void main() { if (hidden()) discard; o = vec4(uColor * uOpacity, uGlow * uOpacity); }`,
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 }, uGlow: { value: glow }, uDepth: this.depth, uDepthBias: { value: 0 } },
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
  }
  beamMat(color, core, glow = 1, bands = 30) {
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: meshVert, fragmentShader: beamFrag,
      uniforms: {
        uColor: { value: new THREE.Color(color) }, uCore: { value: new THREE.Color(core) }, uTime: { value: 0 },
        uOpacity: { value: 1 }, uGlow: { value: glow }, uBands: { value: bands }, uDepth: this.depth, uDepthBias: { value: 0 },
      },
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
  }
  /** beam from a() to b(); grows from the source, then holds. */
  beam(a, b, o = {}) {
    const life = o.life ?? 1.2, width = o.width ?? 1, travel = o.travel ?? .18;
    const g = new THREE.Group();
    const geo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).toNonIndexed();
    geo.translate(0, .5, 0);
    const outer = new THREE.Mesh(geo, this.beamMat(o.color ?? '#ff8a1e', o.color2 ?? '#ffd23f', .9, o.bands ?? 40));
    const core = new THREE.Mesh(geo.clone(), this.beamMat(o.core ?? '#fffbe0', '#ffffff', 1.2, 10));
    core.renderOrder = 7; outer.renderOrder = 6;
    g.add(outer, core);
    return this.add(g, life, (it, dt, k, t) => {
      const p0 = a(), p1 = b();
      const dir = p1.clone().sub(p0);
      const len = dir.length() * clamp(it.age / travel) * (o.over ?? 1);
      g.position.copy(p0);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      const env = clamp(it.age / .08) * clamp((life - it.age) / .22);
      const fl = 1 + (Math.floor(it.age * 24) % 2) * .14;
      outer.scale.set(width * env * fl, len, width * env * fl);
      core.scale.set(width * .46 * env, len * 1.002, width * .46 * env);
      outer.material.uniforms.uTime.value = t; core.material.uniforms.uTime.value = t;
    });
  }
  /** jagged bolts, redrawn on every "cel" */
  lightning(a, b, o = {}) {
    const life = o.life ?? .8, n = o.segments ?? 12, bolts = o.bolts ?? 3, width = o.width ?? .45;
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(bolts * n * 18);
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bolts * n * 12), 2));
    const geo2 = geo.clone();
    const m1 = new THREE.Mesh(geo, this.flatMat(o.color ?? '#ffe22a', 1));
    const m2 = new THREE.Mesh(geo2, this.flatMat('#ffffff', 1.2));
    m1.frustumCulled = m2.frustumCulled = false; m1.renderOrder = 8; m2.renderOrder = 9;
    const g = new THREE.Group(); g.add(m1, m2);
    let step = -1;
    return this.add(g, life, it => {
      const s = Math.floor(it.age * 16);
      if (s === step) return;
      step = s;
      const p0 = a(), p1 = b(), arr2 = geo2.attributes.position.array;
      const d = p1.clone().sub(p0), len = d.length();
      let off = 0;
      for (let bi = 0; bi < bolts; bi++) {
        const pts = [p0.clone()];
        for (let i = 1; i < n; i++) {
          const k = i / n;
          pts.push(p0.clone().addScaledVector(d, k).add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(len * .075 * Math.sin(k * Math.PI) + .2)));
        }
        pts.push(p1.clone());
        for (let i = 0; i < n; i++) {
          const q = pts[i], r = pts[i + 1], dir = r.clone().sub(q);
          const side = new THREE.Vector3(-dir.y, dir.x, 0).normalize();
          for (const [target, w] of [[arr, width * (bi ? .6 : 1)], [arr2, width * .34 * (bi ? .6 : 1)]]) {
            const s0 = side.clone().multiplyScalar(w);
            const v = [q.clone().add(s0), q.clone().sub(s0), r.clone().sub(s0), q.clone().add(s0), r.clone().sub(s0), r.clone().add(s0)];
            v.forEach((p, j) => target.set([p.x, p.y, p.z], off + j * 3));
          }
          off += 18;
        }
      }
      geo.attributes.position.needsUpdate = true; geo2.attributes.position.needsUpdate = true;
    });
  }
  shockwave(pos, size = 20, color = '#fff3c0', life = .5, flat = false) {
    const geo = new THREE.RingGeometry(.82, 1, 48).toNonIndexed();
    const m = new THREE.Mesh(geo, this.flatMat(color, .8));
    m.position.copy(pos);
    if (flat) m.rotation.x = -Math.PI / 2;
    this.add(m, life, (it, dt, k) => {
      const s = size * (1 - Math.pow(1 - k, 3)) + .5;
      m.scale.setScalar(s);
      m.material.uniforms.uOpacity.value = 1 - k * k;
    });
  }
  /** chunks of armour and masonry */
  debris(pos, n = 14, colors = ['#e8dcc0', '#b8cce0', '#8a5060'], speed = 24, size = 1) {
    const scene = this.pipe.scene;
    for (let i = 0; i < n; i++) {
      const g = box(rnd(.4, 1.6) * size, rnd(.3, 1.1) * size, rnd(.3, 1.2) * size, .1);
      tagId(g);
      const m = new THREE.Mesh(g, toon(colors[i % colors.length]));
      m.position.copy(pos);
      const v = new THREE.Vector3(rnd(-1, 1), rnd(.2, 1.3), rnd(-.8, 1)).multiplyScalar(speed * rnd(.4, 1));
      const w = new THREE.Vector3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9));
      scene.add(m);
      let age = 0;
      const off = onUpdate(dt => {
        age += dt;
        v.y -= 34 * dt;
        m.position.addScaledVector(v, dt);
        const s = Math.floor(age * 12) / 12;
        m.rotation.set(w.x * s, w.y * s, w.z * s);
        if (age > 2.2 || m.position.y < -1) { scene.remove(m); g.dispose(); off(); }
      });
    }
  }
  /** streaks rushing past along +z (flight, chute) */
  streaks(getCenter, dir, o = {}) {
    const n = o.n ?? 60, R = o.radius ?? 18, speed = o.speed ?? 120, len = o.len ?? 8;
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 9);
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 6), 2));
    const seeds = Array.from({ length: n }, () => [rnd(TAU), rnd(o.inner ?? .45, 1) * R, rnd(1)]);
    const m = new THREE.Mesh(geo, this.flatMat(o.color ?? '#ffffff', .3));
    m.frustumCulled = false;
    m.material.uniforms.uOpacity.value = o.opacity ?? .55;
    const d = dir.clone().normalize();
    const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const w = new THREE.Vector3().crossVectors(d, u);
    return this.add(m, o.life ?? 1e9, (it, dt, k, t) => {
      const c = getCenter();
      const span = R * 6;
      seeds.forEach(([a, r, ph], i) => {
        const z = ((ph + it.age * speed / span) % 1) * span - span / 2;
        const base = c.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r).addScaledVector(d, z);
        const tip = base.clone().addScaledVector(d, len);
        const side = new THREE.Vector3().crossVectors(d, base.clone().sub(c)).normalize().multiplyScalar(o.thick ?? .08);
        arr.set([base.x + side.x, base.y + side.y, base.z + side.z, base.x - side.x, base.y - side.y, base.z - side.z, tip.x, tip.y, tip.z], i * 9);
      });
      geo.attributes.position.needsUpdate = true;
    });
  }
  /** persistent glow that follows a point (engine flames, charging orbs) */
  aura(sheet, getPos, size, o = {}) {
    const m = new THREE.Mesh(this.plane, this.spriteMat(sheet, true));
    m.frustumCulled = false; m.renderOrder = 10;
    const u = m.material.uniforms;
    u.uDepthBias.value = o.bias ?? .0015;
    return this.add(m, o.life ?? 1e9, it => {
      m.position.copy(getPos());
      const flick = 1 + (Math.floor(it.age * 24) % 2) * (o.flicker ?? .18);
      const s = (typeof size === 'function' ? size(it.age) : size) * flick;
      u.uScale.value.set(s, s);
      u.uRot.value = Math.floor(it.age * 12) * .4;
    });
  }
}
