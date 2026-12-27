// The city: gouache tower blocks, streets, a red lattice tower, fires and smoke.
import * as THREE from 'three';
import { gouache, custom, cel, fx, G } from '../engine/materials.js';
import { rnd, T } from '../engine/core.js';
import { makeSky } from './sky.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

export function setSunset(p) { // blood-red dusk
  G.uLight.value.set(-.62, .52, .58).normalize(); G.uLit.value.set(1.0, .955, .86); G.uShd.value.set(1.02, .84, .98); G.uFog.value.set(0xe8905c); G.uFogR.value.set(130, 900); G.uFogMax.value = .8;
}
export function buildCity(scene, fxs) {
  const g = new THREE.Group(), fg = new THREE.Group(); scene.add(g); fxs.add(fg); const R = seeded(77);
  const sky = makeSky({ top: 0x4a2a6e, mid: 0xd8553c, hor: 0xffc05a, lit: 0xffb27a, shade: 0xa8486a, dark: 0x5e2a62, sun: 0xfff0a8, sunDir: [.42, .13, -1], sunR: .13, cover: .53, band: 1, wind: .006 }); g.add(sky);
  // streets
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800, 1, 1).rotateX(-Math.PI / 2), gouache({ color: 0xa8909a, shade: 0x5e4468, brush: .25, vari: .22, brk: 0, fragBody: `
    vec2 q=vWP.xz; vec2 bl=vec2(34.,30.); vec2 w=abs(fract(q/bl+.5)-.5)*bl; float ds=length(q); float road=min(w.x,w.y); float av=abs(q.y);
    float isR=max(smoothstep(4.6,4.3,road), smoothstep(11.,10.6,av)); vec3 pav=vec3(.80,.70,.68); vec3 rd=vec3(.50,.44,.52);
    vec3 cc=mix(pav,rd,isR); float kerb=smoothstep(.35,.1,abs(road-4.6))*step(10.9,av)+smoothstep(.35,.1,abs(av-10.9)); cc=mix(cc,vec3(.92,.84,.76),kerb*.7);
    float dash=smoothstep(.28,.2,abs(av-0.))*step(.45,fract(q.x/7.)) + smoothstep(.2,.12,min(abs(w.x),abs(w.y)))*step(.5,fract((q.x+q.y)/5.))*step(12.,av)*isR; dash+=smoothstep(.22,.15,abs(av-5.3))*step(.4,fract(q.x/5.)); cc=mix(cc,vec3(.95,.88,.74),clamp(dash,0.,1.)*.8);
    float cr=abs(vn(q*.5)-.5); float cr2=smoothstep(.02,.005,cr)*smoothstep(26.,9.,ds)*step(.42,vn(q*.11+4.)); cc=mix(cc,vec3(.24,.17,.25),cr2*.85); cc*=.86+.28*fbm(q*.06);
    base=cc*vec3(1.05,.95,.92); shade=cc*vec3(.56,.44,.66);` })); ground.position.y = 0; g.add(ground);
  // ---- buildings
  const bg = new THREE.BoxGeometry(1, 1, 1); bg.translate(0, .5, 0); const list = [];
  const BL = [34, 30];
  for (let ix = -9; ix <= 9; ix++) for (let iz = -9; iz <= 9; iz++) {
    const cx = (ix + .5) * BL[0], cz = (iz + .5) * BL[1]; const d = Math.hypot(cx * .75, cz); if (d > 290) continue;
    if (Math.abs(cz) < 24 && Math.abs(cx) < 74) continue; if (cz > 0 && cz < 80 && Math.abs(cx) < 62) continue;
    const near = d < 85; const n = near ? 2 + (R() * 2 | 0) : 1 + (R() * 2.4 | 0);
    for (let k = 0; k < n; k++) for (let l = 0; l < (n > 1 ? 2 : 1); l++) {
      const w = 23 / n * (.72 + R() * .24), dd = (n > 1 ? 9 : 19) * (.8 + R() * .2); let h = near ? 5 + R() * 13 : 14 + R() ** 1.6 * 46; if (R() < .08 && !near) h += 30; if (iz < -1 && Math.abs(ix) < 3 && !near) h *= .62;
      if (iz >= 1 && Math.abs(ix) < 5) h = 4 + R() * 7;
      list.push({ x: cx + (k - (n - 1) / 2) * 23 / n, z: cz + (n > 1 ? (l - .5) * 11 : 0), w, d: dd, h, c: R(), y: 0, tilt: [0, 0], alive: true });
    }
  }
  const COL = [0xf0dcc0, 0xd9c2b0, 0xe8cfa8, 0xc9b4bc, 0xf4e6d0, 0xb9a3ac, 0xd8a888, 0xe0d2c8].map((c) => new THREE.Color(c));
  const bmat = gouache({ color: 0xffffff, shade: 0x7a5a86, line: .55, brush: .35, vari: .2, brk: .1, vertDecl: 'varying vec3 vSc; varying vec3 vLP; varying float vSd;', vertBody: `mat4 im=instanceMatrix; vSc=vec3(length(im[0].xyz),length(im[1].xyz),length(im[2].xyz)); vLP=position*vSc; vSd=fract(im[3].x*.137+im[3].z*.317);`,
    fragDecl: 'varying vec3 vSc; varying vec3 vLP; varying float vSd;', fragBody: `
    vec3 an=abs(normalize(cross(dFdx(vLP),dFdy(vLP)))); 
    if(an.y<.5){ float u=an.x>.5? vLP.z+vSc.z*.5 : vLP.x+vSc.x*.5, L=an.x>.5?vSc.z:vSc.x; float ww=mix(2.0,3.2,step(.5,vSd)), nn=max(1.,floor((L-1.)/ww)); float uu=(u-.5)/(L-1.)*nn; float fh=3.0; float vv=vLP.y/fh; vec2 id=vec2(floor(uu),floor(vv)), f=vec2(fract(uu),fract(vv)); float top=step(vLP.y,vSc.y-1.1)*step(.0,uu)*step(uu,nn);
      float win=0.; if(vSd<.38) win=step(.2,f.x)*step(f.x,.8)*step(.3,f.y)*step(f.y,.82); else if(vSd<.7) win=step(.36,f.y)*step(f.y,.84)*step(.05,f.x)*step(f.x,.97); else win=step(.3,f.x)*step(f.x,.75)*step(.06,f.y); win*=top; if(vLP.y<3.2) win*=.0;
      float hh=h21(id+floor(vSd*91.)); vec3 wc=mix(vec3(.22,.20,.38),vec3(.38,.34,.52),hh); wc=mix(wc,vec3(1.05,.72,.36),step(.80,hh)); wc=mix(wc,vec3(.98,.86,.62),step(.93,hh)); float gl=step(.62,fract((f.x*.8+f.y*.5)+hh)); wc=mix(wc,wc*1.35,gl*.5);
      base=mix(base,wc,win); shade=mix(shade,wc*vec3(.62,.55,.78),win); float bnd=step(.93,f.y)*top; base*=1.-bnd*.16; if(vLP.y<3.2){ float dr=step(.15,f.x)*step(f.x,.9)*step(vLP.y,2.5); vec3 sc=hh>.5?vec3(.75,.25,.2):vec3(.25,.42,.5); base=mix(base,mix(vec3(.3,.25,.35),sc,step(1.9,vLP.y)),dr*top); } base*=.90+.18*smoothstep(0.,vSc.y,vLP.y); }
    else { base*=.92; }` });
  const B = new THREE.InstancedMesh(bg, bmat, list.length); B.frustumCulled = false; const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const put = (i) => { const b = list[i]; q.setFromEuler(new THREE.Euler(b.tilt[0], 0, b.tilt[1])); m.compose(V(b.x, b.y, b.z), q, V(b.w, b.h, b.d)); B.setMatrixAt(i, m); }; list.forEach((b, i) => { put(i); B.setColorAt(i, COL[(b.c * COL.length) | 0]); }); B.layers.enable(1); g.add(B);
  // rooftop bits: tanks, stair boxes, billboards
  const roof = []; list.forEach((b) => { if (b.h > 7 && R() < .8) roof.push({ b, t: 0, x: (R() - .5) * b.w * .5, z: (R() - .5) * b.d * .5, s: 1.2 + R() * 1.3 }); if (R() < .5) roof.push({ b, t: 1, x: (R() - .5) * b.w * .5, z: (R() - .5) * b.d * .5, s: 1.1 + R() }); });
  const tk = roof.filter((r) => !r.t), bx = roof.filter((r) => r.t); const IM = (geo, arr, col, sh, fn) => { const im = new THREE.InstancedMesh(geo, gouache({ color: col, shade: sh, line: .5 }), arr.length); arr.forEach((r, i) => { m.compose(V(r.b.x + r.x, r.b.h, r.b.z + r.z), q.identity(), fn(r)); im.setMatrixAt(i, m); }); im.frustumCulled = false; g.add(im); return im; };
  const tank = new THREE.CylinderGeometry(1, 1, 2, 12).translate(0, 1.6, 0); const T1 = IM(tank, tk, 0xd86a50, 0x7a2f50, (r) => V(r.s, r.s, r.s)), T2 = IM(new THREE.BoxGeometry(2, 1.6, 2).translate(0, .8, 0), bx, 0xe6d3bc, 0x80658c, (r) => V(r.s, r.s, r.s));
  const signs = ['ロボ', '酒', '銀河', '喫茶', 'デパート', 'ネオン', '映画', 'ラジオ']; const sgn = []; for (let i = 0; i < 16; i++) { const c = document.createElement('canvas'); const tx = signs[i % signs.length]; c.width = 128; c.height = 128 * Math.max(1.4, tx.length); const x = c.getContext('2d'); x.fillStyle = ['#c8342c', '#f3e2c0', '#2c5a8c', '#e8a830'][i % 4]; x.fillRect(0, 0, 128, c.height); x.strokeStyle = '#f8ead0'; x.lineWidth = 7; x.strokeRect(8, 8, 112, c.height - 16); x.fillStyle = i % 4 === 1 ? '#a82428' : '#fff4d8'; x.font = '900 88px "Dela Gothic One","Hiragino Kaku Gothic StdN",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';[...tx].forEach((ch, k) => x.fillText(ch === 'ー' ? '｜' : ch, 64, (k + .5) * (c.height - 20) / tx.length + 14)); const t = new THREE.CanvasTexture(c); const h = 2.6 * tx.length; const me = new THREE.Mesh(new THREE.BoxGeometry(2.4, h, .5), cel({ color: 0xffffff, shade: 0x9a7aa0, map: t, paint: 1, line: .6 })); const cand = list.filter((b) => b.h > 8 && b.h < 30 && Math.abs(b.z) < 75 && Math.abs(b.x) < 130); const b = cand[(R() * cand.length) | 0]; if (!b) continue; me.position.set(b.x + (R() < .5 ? -1 : 1) * b.w * .5, Math.min(b.h, 6 + h / 2 + R() * 5), b.z + b.d * .5 + .4); g.add(me); sgn.push({ me, b }); }
  // lattice tower
  const tw = new THREE.Group(); const tm = cel({ color: 0xe8472f, shade: 0x8a2340, paint: 1, line: .4 }), tw2 = cel({ color: 0xf6e6d2, shade: 0xa87a98, paint: 1, line: .4 }); const bar = (a, b, r, mt) => { const L = a.distanceTo(b), me = new THREE.Mesh(new THREE.BoxGeometry(r, L, r), mt); me.position.copy(a).lerp(b, .5); me.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); tw.add(me); };
  const wd = (h) => 15 * Math.pow(1 - h / 135, 1.7) + 1.1; for (let k = 0; k < 11; k++) { const h0 = k * 11, h1 = h0 + 11, a = wd(h0), b = wd(h1), mt = k % 3 === 1 ? tw2 : tm; for (let s = 0; s < 4; s++) { const A = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; const [p, r] = [A[s], A[(s + 1) % 4]]; bar(V(p[0] * a, h0, p[1] * a), V(p[0] * b, h1, p[1] * b), 1.3, mt); bar(V(p[0] * a, h0, p[1] * a), V(r[0] * b, h1, r[1] * b), .7, mt); bar(V(r[0] * a, h0, r[1] * a), V(p[0] * b, h1, p[1] * b), .7, mt); bar(V(p[0] * b, h1, p[1] * b), V(r[0] * b, h1, r[1] * b), .7, mt); } } bar(V(0, 118, 0), V(0, 148, 0), 1.2, tw2); const deck = new THREE.Mesh(new THREE.BoxGeometry(13, 5, 13), tw2); deck.position.y = 58; tw.add(deck); tw.position.set(-120, 0, -210); g.add(tw);
  // far mountains
  const mt = new THREE.Mesh(new THREE.CylinderGeometry(1100, 1100, 260, 90, 1, true), custom({ side: THREE.BackSide, line: 0, paint: 1, body: `float a=atan(vWP.x,-vWP.z)*9.; float h=30.+95.*fbm(vec2(a,1.))+30.*vn(vec2(a*3.,2.)); if(vWP.y>h) discard; float sn=fbm(vec2(a*6.,vWP.y*.05)); c=mix(vec3(.42,.22,.42),vec3(.62,.30,.42),smoothstep(.45,.55,sn)); c=mix(c,vec3(.95,.55,.38),smoothstep(60.,0.,vWP.y)*.7);` })); mt.position.y = 120; mt.material.uniforms.uFogMax = { value: 0 }; g.add(mt);
  // smoke columns and fires
  const smokes = []; const addSmoke = (x, z, s = 1, y = 0) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), custom({ side: THREE.DoubleSide, line: 0, paint: 1, uniforms: { uS: { value: rnd(50) } }, decl: 'uniform float uS;', body: `float t=floor(uTime*8.)/8.; float x=(vUv.x-.5)*2., y=vUv.y; x-=.35*y*y+.12*sin(y*7.+uS); float w=.12+.62*y; float n=fbm(vec2(x*2.2+uS,y*5.-t*.55)); float d=abs(x)/w+ (n-.5)*1.5; if(d>.82-1.7*smoothstep(.62,1.,y)*smoothstep(.62,1.,y)) discard; float l=fbm(vec2(x*2.6+uS+.12,y*5.-t*.55+.1)); c=mix(vec3(.19,.10,.20),vec3(.42,.22,.30),smoothstep(-.02,.06,n-l+x*.12)); c=mix(c,vec3(.95,.42,.16),smoothstep(.22,.0,y)*.8);` })); me.position.set(x, y, z); me.scale.set(34 * s, 78 * s, 1); g.add(me); smokes.push(me); const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), fx({ add: false, uniforms: { uS: { value: rnd(50) } }, decl: 'uniform float uS;', body: `float t=floor(uTime*12.)/12.; vec2 q=vec2((vUv.x-.5)*2.,vUv.y); float n=fbm(vec2(q.x*2.5+uS,q.y*2.2-t*2.2)); float d=abs(q.x)*1.1+q.y*.9+(n-.5)*1.1; float a=smoothstep(.62,.6,d); vec3 k=mix(vec3(.90,.26,.08),vec3(1.1,.62,.12),smoothstep(.45,.42,d)); k=mix(k,vec3(1.5,1.2,.6),smoothstep(.24,.2,d)); o=vec4(k,a);` })); f.position.set(x, y, z + 1); f.scale.set(9 * s, 9 * s, 1); fg.add(f); smokes.push(f); return [me, f]; };
  let nS = 0; addSmoke(-62, -70, 1.1); addSmoke(88, -92, 1.35); addSmoke(20, -150, 1.6); addSmoke(-150, -120, 1.9); addSmoke(140, -30, .9); nS = smokes.length;
  // street furniture near the arena for scale
  const poles = []; for (let i = -6; i <= 6; i++) for (const z of [-13.2]) poles.push([i * 13 + 4, z]); const pg = new THREE.CylinderGeometry(.13, .18, 7, 6).translate(0, 3.5, 0); const P1 = new THREE.InstancedMesh(pg, cel({ color: 0x8a7078, shade: 0x4a3450, line: .5 }), poles.length); poles.forEach(([x, z], i) => P1.setMatrixAt(i, m.makeTranslation(x, 0, z))); P1.frustumCulled = false; g.add(P1); 
  const cars = []; const cg = new THREE.BoxGeometry(3.4, .9, 1.6).translate(0, .75, 0), cg2 = new THREE.BoxGeometry(1.8, .75, 1.4).translate(-.1, 1.5, 0); const CC = [0xe8d8b8, 0xc8402c, 0x4878a0, 0xe0a030]; for (let i = 0; i < 26; i++) { const c = new THREE.Group(), k = CC[i % 4]; c.add(new THREE.Mesh(cg, cel({ color: k, shade: 0x5a3458, line: .7 })), new THREE.Mesh(cg2, cel({ color: 0x3c3a58, shade: 0x241c38, line: .7 }))); c.position.set((R() - .5) * 150, 0, (R() < .5 ? -1 : 1) * (2.5 + R() * 6)); c.rotation.y = (R() - .5) * 1.4; g.add(c); cars.push(c); }
  const api = { g, fg, list, sky, sun: [.42, .13, -1], addSmoke, cars, burning: (v) => { for (let i = 0; i < nS; i++) smokes[i].visible = v; }, poles: P1, visible: (v) => { g.visible = v; fg.visible = v; },
    /** Knock down buildings around a point. */
    smash(x, z, r, kit, max = 4) { let n = 0; list.forEach((b, i) => { if (!b.alive || n >= max) return; if (Math.hypot(b.x - x, b.z - z) > r) return; n++; b.alive = false; const ax = (Math.random() - .5) * .5, az = (Math.random() - .5) * .5; const h0 = b.h; kit?.dust(V(b.x, 1, b.z), Math.max(6, b.w), 9); kit?.debris(V(b.x, b.h * .6, b.z), 8, .9, 14, [0xd8c4b0, 0xa8929a, 0xe8d8c0]); for (const r2 of [...tk, ...bx]) if (r2.b === b) { const im = r2.t ? T2 : T1, j = (r2.t ? bx : tk).indexOf(r2); m.makeScale(0, 0, 0); im.setMatrixAt(j, m); im.instanceMatrix.needsUpdate = true; } for (const s of sgn) if (s.b === b) s.me.visible = false; let a = 0; const f = (dt) => { a += dt; const u = Math.min(1, a / 1.5); b.y = -h0 * .86 * u * u; b.tilt = [ax * u, az * u]; put(i); B.instanceMatrix.needsUpdate = true; if (Math.random() < dt * 14) kit?.puff(V(b.x + rnd(-b.w, b.w) * .5, h0 * (1 - u) * .6, b.z + rnd(-b.d, b.d) * .5), V(rnd(-3, 3), 3, rnd(-3, 3)), rnd(2.5, 5), 1.2, 'dust'); if (u >= 1) { T.ups.delete(f); if (Math.random() < .5) addSmoke(b.x, b.z, .55); } }; T.ups.add(f); }); return n; },
    update(cam) { for (const s of smokes) s.rotation.y = Math.atan2(cam.position.x - s.position.x, cam.position.z - s.position.z); },
    dispose() { scene.remove(g); fxs.remove(fg); } };
  return api;
}
