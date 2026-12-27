// Painted sets: sky, sea, bay city, the Kurogane institute cliff with its waterfall, and the launch chute.
import { Part, loft, box, cyl, sph, tor, plate, horn } from '../engine/geo.js';
import { toon, fxMat, THREE, U, NOISE } from '../engine/gfx.js';
import { rnd } from '../engine/seq.js';

const srand = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** Gouache sky dome. preset colours: zenith, mid, horizon, cloud light, cloud shade. */
export const SKY = {
  day: [0x2f73c4, 0x6fb0e0, 0xd6ecea, 0xfffbec, 0x9fb4d6], dusk: [0x3b3f86, 0xc0607a, 0xffc070, 0xffd9a0, 0x9a5078], war: [0x3a1c3c, 0x9c3a34, 0xf09040, 0xffb468, 0x5a2438],
  hell: [0x1a0c2c, 0x5a1440, 0xc83030, 0xff7a4a, 0x2c0c2c], dawn: [0x3f6fb8, 0xf0a088, 0xffe6a0, 0xfff2cc, 0xc884a0],
};
export function makeSky() {
  const u = { cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, cC: { value: new THREE.Color() }, cL: { value: new THREE.Color() }, cS: { value: new THREE.Color() }, sunD: U.uSun, uT: U.uT, disc: { value: new THREE.Vector4(0, 0, -1, 0) }, discC: { value: new THREE.Color(0xfff2c0) }, cov: { value: .2 } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'out vec3 vP; void main(){vP=normalize(position);vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `in vec3 vP; uniform vec3 cA,cB,cC,cL,cS,discC; uniform vec4 disc; uniform float uT,cov; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${NOISE}
    void main(){ vec3 d=normalize(vP); float h=d.y; float az=atan(d.x,-d.z);
      float br=(fbm(vec2(az*5.,h*34.))-.5)*.16+(fbm(vec2(az*16.,h*90.))-.5)*.05;
      float y=clamp(h+br*.7,0.,1.); vec3 c=mix(cC,cB,smoothstep(.0,.20,y)); c=mix(c,cA,smoothstep(.16,.62,y));
      float em=0.;
      if(disc.w>0.){ float a=distance(d,normalize(disc.xyz)); float q=smoothstep(disc.w,disc.w*.97,a+br*.004); c=mix(c,discC,.55*exp(-a*3.5/ (disc.w*6.))); c=mix(c,discC,q); em=q*.8; }
      // cumulus: stacked dabs, lit from the upper side
      for(int i=0;i<3;i++){ float fi=float(i); vec2 p=vec2(az*(2.2+fi*1.3)+fi*7.3+uT*(.004+.002*fi),h*(7.+fi*3.)+fi*2.7);
        float base=.05+fi*.07; float n=fbm(p*vec2(1.,1.25)); float bump=fbm(p*4.)*.24+vn(p*13.)*.055; float den=n+bump-.12-abs(h-base-.05)*(2.4-fi*.5);
        float t=1.02-cov*.72; float k=smoothstep(t,t+.03,den+.35); float li=fbm(p*4.+vec2(.10,-.22))*.24-fbm(p*4.)*.24+ (n-.45)*.35+ (h-base)*1.6;
        vec3 cc=mix(cS,mix(cS,cL,.6),smoothstep(-.06,-.03,li)); cc=mix(cc,cL,smoothstep(.02,.05,li)); cc=mix(cc,cC,.32-.08*fi);
        c=mix(c,cc,k*step(.0,h)); em*=1.-k; }
      c=mix(c,cC*.96,smoothstep(.02,-.03,h)); o0=vec4(c,em); o1=vec4(.5,.5,3500.,-1.);}` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), m); s.frustumCulled = false; s.renderOrder = -90;
  s.preset = (n, disc) => { const p = SKY[n]; ['cA', 'cB', 'cC', 'cL', 'cS'].forEach((k, i) => u[k].value.set(p[i])); U.uFogCol.value.set(p[2]).lerp(new THREE.Color(p[1]), .35); if (disc) { u.disc.value.set(...disc); } else u.disc.value.w = 0; }; s.u = u; s.preset('day'); return s;
}

export function makeSea(y = 0, s = 1800) {
  const u = { cD: { value: new THREE.Color(0x1f5fa8) }, cM: { value: new THREE.Color(0x3f8fc8) }, cW: { value: new THREE.Color(0xf4fbff) }, uFogCol: U.uFogCol, uFog: U.uFog, uFogMax: U.uFogMax, uT12: U.uT12, off: { value: new THREE.Vector2() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u,
    vertexShader: 'out vec3 vW; out float vZ; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader: `in vec3 vW; in float vZ; uniform vec3 cD,cM,cW,uFogCol; uniform vec2 uFog,off; uniform float uFogMax,uT12; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${NOISE}
    void main(){ vec2 p=vW.xz+off; float z=vZ; float n=fbm(p*vec2(.05,.12)+uT12*.08); float s=vn(p*vec2(.16,.62)+vec2(uT12*.5,sin(uT12*.7)))+.4*vn(p*vec2(.5,1.7)-uT12*.4);
      vec3 c=mix(cD,cM,smoothstep(.38,.44,n)); c=mix(c,cM*1.18,smoothstep(.52,.56,n)); float w=smoothstep(1.06,1.10,s+ .12*n)*(1.-smoothstep(60.,420.,z)*.8); c=mix(c,cW,w);
      float f=clamp((z-uFog.x*.4)/(uFog.y*.6),0.,1.)*uFogMax; c=mix(c,uFogCol,f); o0=vec4(c,0.); o1=vec4(.5,1.,z,-.5);}` }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.u = u; return m;
}

const BC = [0xe8dcc4, 0xcfd3d8, 0xb9c4d4, 0xe2c9a8, 0xc7a690, 0xdadfe0, 0x9fb0bf, 0xd8b6a0, 0xaebfae, 0xf0e6d0];
/** Bay city block field with a clearing for the fight. */
export function makeCity({ seed = 7, clear = 26, R = 230 } = {}) {
  const g = new THREE.Group(), rng = srand(seed); const mat = toon({ windows: true }), flat = toon({ tile: true });
  const near = []; // breakable buildings: individual meshes
  const p = new Part(); const add = (x, z, w, d, h, c, part) => {
    const q = part || p, id = .1 + rng() * .8; q.add(box(w, h, d, .05), { c, bg: 1, id, at: part ? [0, h / 2, 0] : [x, h / 2, z] });
    const o = part ? [0, 0] : [x, z];
    q.add(box(w * 1.04, .35, d * 1.04, .05), { c: 0x8d8f9c, bg: 1, at: [o[0], h, o[1]] });
    if (rng() > .4) q.add(box(w * .4, 1.1, d * .35, .05), { c: 0xb0a8a0, bg: 1, at: [o[0] + w * (.2 - rng() * .3), h + .6, o[1]] });
    if (rng() > .72) q.add(cyl(.55, .55, 1.0, 10), { c: 0xc05a48, bg: 1, at: [o[0] - w * .22, h + .7, o[1] + d * .2] });
    if (rng() > .8) q.add(cyl(.06, .06, 3, 5), { c: 0x60606c, bg: 1, at: [o[0] + w * .3, h + 1.5, o[1] - d * .2] });
  };
  for (let x = -R; x <= R; x += 9.4) for (let z = -R; z <= R * .55; z += 9.4) {
    const jx = x + (rng() - .5) * 1.5, jz = z + (rng() - .5) * 1.5, r = Math.hypot(jx * .72, jz); if (r > R || jz > 24 || (jz > 12 && Math.abs(jx) < 46)) continue; if (r < clear) continue;
    const t = r / R; const tall = rng(); let h = 3 + rng() * 5 + (tall > .82 ? 8 + rng() * 10 : 0); if (r < clear + 12) h = 2.5 + rng() * 5; if (jz > 12) h = Math.min(h, 6);
    const w = 4.6 + rng() * 2.6, d = 4.6 + rng() * 2.6, c = BC[Math.floor(rng() * BC.length)];
    if (r < clear + 22) { const q = new Part(); add(0, 0, w, d, h, c, q); const m = q.mesh(mat); m.position.set(jx, 0, jz); m.userData = { h, w, alive: true }; g.add(m); near.push(m); }
    else add(jx, jz, w, d, h, c);
  }
  const cm = p.mesh(mat); g.add(cm);
  // ground, avenues
  const gp = new Part(); gp.add(new THREE.PlaneGeometry(560, 330).toNonIndexed(), { c: 0xa9a294, bg: 1, r: [-90, 0, 0], at: [0, 0, -66] });
  gp.add(new THREE.PlaneGeometry(560, 13).toNonIndexed(), { c: 0x74727e, bg: 1, r: [-90, 0, 0], at: [0, .04, 6] }); gp.add(new THREE.PlaneGeometry(13, 330).toNonIndexed(), { c: 0x74727e, bg: 1, r: [-90, 0, 0], at: [-19, .05, -66] }); gp.add(new THREE.PlaneGeometry(13, 330).toNonIndexed(), { c: 0x74727e, bg: 1, r: [-90, 0, 0], at: [47, .05, -66] });
  for (let i = -28; i < 28; i++) gp.add(new THREE.PlaneGeometry(4, .4).toNonIndexed(), { c: 0xf3ecd8, bg: 1, r: [-90, 0, 0], at: [i * 9.4, .07, 6] });
  const gm = gp.mesh(flat); gm.castShadow = false; g.add(gm);
  // trees
  const tp = new Part(); for (let i = 0; i < 90; i++) { const a = rng() * 6.28, r = clear - 2 + rng() * 9, x = Math.cos(a) * r / .72, z = Math.sin(a) * r; if (Math.abs(z - 6) < 8) continue; const s = .8 + rng() * .7; tp.add(sph(1, 9, 7), { c: rng() > .5 ? 0x4f8a4a : 0x3c7446, bg: 1, at: [x, 1.4 * s, z], s: [s, s * 1.1, s] }); tp.add(cyl(.12, .16, 1, 6), { c: 0x6a4a34, bg: 1, at: [x, .4, z] }); } g.add(tp.mesh(flat));
  // red lattice tower landmark
  const tw = new Part(); const TX = -72, TZ = -96; for (let k = 0; k < 4; k++) { const sx = k & 1 ? 1 : -1, sz = k & 2 ? 1 : -1; tw.add(horn([[TX + sx * 9, 0, TZ + sz * 9], [TX + sx * 4, 16, TZ + sz * 4], [TX + sx * 1.6, 36, TZ + sz * 1.6], [TX, 62, TZ]], [.9, .7, .5, .25], 6, 12), { c: 0xe0503a, bg: 1 }); }
  for (const [y, w] of [[8, 13], [16, 8.6], [26, 5.6], [36, 3.8]]) tw.add(box(w, 1.1, w, .1), { c: y === 16 ? 0xf3ecd8 : 0xe0503a, bg: 1, at: [TX, y, TZ] }); g.add(tw.mesh(flat));
  // mountains
  const mp = new Part(); const mt = (x, z, w, h, c, sn) => { mp.add(loft([[0, w, w * .5, 2], [h * .35, w * .62, w * .32], [h * .72, w * .28, w * .15], [h, w * .09, w * .05]], 18, 60), { c, bg: 1, at: [x, -2, z] }); if (sn) mp.add(loft([[h * .70, w * .305, w * .165], [h * .74, w * .275, w * .15], [h, w * .095, w * .055]], 18, 60), { c: 0xf2f4fa, bg: 1, at: [x, -1.6, z + .5] }); };
  mt(60, -420, 230, 120, 0x6a7fb0, true); for (let i = 0; i < 9; i++) mt(-420 + i * 100, -330 - (i % 3) * 30, 90 + rng() * 40, 26 + rng() * 24, i % 2 ? 0x5a7f78 : 0x4f6f86); const mm = mp.mesh(flat); mm.castShadow = false; g.add(mm);
  g.near = near; g.mats = [mat, flat]; return g;
}

/** Kurogane Institute: cliff, dam-top laboratory, waterfall launch gate and the parting lake. */
export function makeBase() {
  const g = new THREE.Group(), flat = toon({ tile: true }), cel = toon(), rng = srand(99); const p = new Part();
  const rock = [0x8a7a6e, 0x9a8878, 0x77695f, 0xa3917e];
  // cliff wall behind waterfall: chunky slabs
  for (let i = 0; i < 74; i++) { const x = -95 + rng() * 190; if (Math.abs(x) < 13) continue; const h = 40 + rng() * 26, w = 9 + rng() * 12; p.add(loft([[0, w * .62, w * .5, 4], [h * .5, w * .55, w * .45, 4, rng() * 2, 0], [h, w * .42, w * .36, 4, rng() * 3, -1]], 10, 20), { c: rock[i % 4], bg: 1, at: [x, -8, -14 - rng() * 14 + Math.abs(x) * .16], r: [0, rng() * 90, 0] }); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) p.add(loft([[0, 6, 5, 4], [40, 5, 4.5, 4], [52, 3.5, 3.4, 4]], 10, 20), { c: rock[i % 4], bg: 1, at: [s * (15 + i * 2.6), -6 + i * 2, -8 + i], r: [0, i * 37, 0] });
  p.add(box(30, 16, 16, 1), { c: 0x6a5c54, bg: 1, at: [0, 50, -16] }); // lintel over tunnel
  p.add(box(240, 6, 60, .5), { c: 0x5f8f4e, bg: 1, at: [0, 55, -44] });
  for (let i = 0; i < 70; i++) { const s = 1.6 + rng() * 2.4; p.add(sph(1, 8, 6), { c: [0x3f7a42, 0x57924c, 0x2f6440][i % 3], bg: 1, at: [-90 + rng() * 180, 58 + s * .6, -22 - rng() * 30], s: [s, s * 1.2, s] }); }
  g.add(p.mesh(flat));
  // lab: domes and fins
  const q = new Part(); q.add(cyl(13, 14, 7, 32, .4), { c: 0xe6e8ee, gl: .3, at: [0, 61, -34] }); q.add(sph(11, 32, 14, 0, 6.283, 0, 1.57), { c: 0x8fd0ea, gl: .9, at: [0, 64.4, -34] }); q.add(tor(12.4, .7, 8, 40), { c: 0xdb2027, at: [0, 64.4, -34], r: [90, 0, 0] });
  for (const s of [-1, 1]) { q.add(cyl(5, 5.4, 11, 24, .3), { c: 0xd3d8e4, gl: .3, at: [s * 22, 63, -34] }); q.add(sph(5, 24, 10, 0, 6.283, 0, 1.57), { c: 0xdb2027, gl: .8, at: [s * 22, 68.4, -34] }); q.add(plate([[0, 0], [7, 0], [1.5, 18], [0, 19]], 1.2, .2), { c: 0xfbc21c, gl: .4, at: [s * 13, 62, -30], s: [s, 1, 1] }); }
  q.add(plate([[0, -4], [7, 3], [9, 7], [5.5, 6], [0, 1]], 1, .2), { c: 0xdb2027, gl: .6, at: [0, 60.5, -19.4], mx: 1 }); g.add(q.mesh(cel));
  // waterfall curtain
  const wf = fxMat(`float x=vUv.x; float y=vUv.y; float n=vn(vec2(x*46.,y*5.+uT12*7.))*.6+vn(vec2(x*110.,y*9.+uT12*11.))*.4; c=mix(vec3(.35,.62,.85),vec3(.62,.84,.96),step(.42,n)); c=mix(c,vec3(1.),step(.60,n)); a=1.; float hx=abs(x-.5)*2.; a*=step(hx+vn(vec2(y*12.+uT12*5.,3.))*.12,.98); float o=uOpen; a*=step(o,abs(x-.5)*2.+(1.-smoothstep(.0,.9,1.-y))*o*1.05+vn(vec2(x*30.,uT12*9.))*.06*step(.001,o)); em=.12*step(.6,n);`, { uOpen: { value: 0 } }, { add: false, head: 'uniform float uOpen;' });
  const wfm = new THREE.Mesh(new THREE.PlaneGeometry(27, 60), wf); wfm.position.set(0, 27, -5); g.add(wfm); g.fall = wf;
  // tunnel mouth
  const tm = new Part(); tm.add(cyl(10, 10, .5, 32), { c: 0x14121f, at: [0, 30, -7], r: [90, 0, 0] }); tm.add(tor(10, 1.1, 8, 40), { c: 0xaab2c4, gl: .5, at: [0, 30, -6.6] }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; tm.add(sph(.6, 10, 8), { c: 0xfff2a0, em: 1, at: [Math.cos(a) * 10, 30 + Math.sin(a) * 10, -5.4] }); } const tmm = tm.mesh(cel); g.add(tmm); g.mouth = tmm; tmm.visible = false;
  return g;
}

/** The launch chute: a long bending tube, u in metres along z (runs toward -Z). */
export function chuteCurve() { return z => { const k = Math.min(1, z / 60); return [k * (Math.sin(z * .021) * 7 + Math.sin(z * .047) * 2.4), k * (-z * .16 + Math.sin(z * .033) * 4)]; }; }
export function makeChute(len = 640, R = 3) {
  const f = chuteCurve(), g = new THREE.Group(); const seg = 24, st = Math.floor(len / 1.6), pos = [], col = [], mat = [], nor = []; const cA = new THREE.Color(0xc9d2e2), cB = new THREE.Color(0x8b9ab8), cR = new THREE.Color(0xdb2027), cY = new THREE.Color(0xfbc21c), cL = new THREE.Color(0xfff7c8), cT = new THREE.Color(0x5fb8e8);
  const P = (j, i) => { const z = j * 1.6 - 12, [x, y] = f(Math.max(z, 0)), a = i / seg * Math.PI * 2; return [x + Math.cos(a) * R, y + Math.sin(a) * R, -z]; }; let id = 0;
  for (let j = 0; j < st; j++) for (let i = 0; i < seg; i++) {
    const a = P(j, i), b = P(j, (i + 1) % seg), c = P(j + 1, i), d = P(j + 1, (i + 1) % seg); const an = (i + .5) / seg * Math.PI * 2; const ring = j % 8 === 0; const lamp = (i === 4 || i === 7) && j % 4 < 2; const strip = (i === 0 || i === 11 || i === 23 || i === 12);
    const cc = lamp ? cL : ring ? (j % 32 === 0 ? cR : cB) : strip ? cR : i >= 16 && i <= 19 ? cT : (j % 8 === 1 || j % 8 === 7) ? cB : cA; const em = lamp ? .8 : 0; const pid = lamp ? .9 : ring ? .3 + (j % 3) * .1 : strip ? .7 : i >= 16 && i <= 19 ? .15 : .5 + (Math.floor(j / 8) % 2) * .06;
    for (const v of [a, b, c, b, d, c]) { pos.push(...v); nor.push(-Math.cos(an), -Math.sin(an), 0); col.push(cc.r, cc.g, cc.b); mat.push(pid, .0, em, 0); }
  }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); ge.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 4));
  const m = new THREE.Mesh(ge, toon({ double: true })); m.receiveShadow = false; m.frustumCulled = false; g.add(m); g.f = f; g.R = R; g.len = len; return g;
}
