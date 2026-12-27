// Painted worlds: sky dome, the city, launch tube, canyon & lake.
import { THREE, toon, glowMat, V3, rnd, lerp, clamp, smooth, GU, GLSL_NOISE } from './engine.js';
import { loft, cyl, box, sph, plate, lathe, mesh, grp, crease, mergeGeometries } from './geo.js';
let seed = 7; const sr = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

export function makeSky() {
  const u = { ...GU, uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uCl: { value: new THREE.Color() }, uCs: { value: new THREE.Color() }, uCov: { value: .5 }, uDrift: { value: .004 }, uSunP: { value: V3(0, .3, -1) }, uSunC: { value: new THREE.Color(0) }, uSunR: { value: .05 }, uMt: { value: 1 }, uMtC: { value: new THREE.Color(0x7f9cc4) }, uStorm: { value: 0 } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, blending: THREE.NoBlending, uniforms: u,
    vertexShader: `varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position*1500.+cameraPosition,1.); gl_Position=p;}`,
    fragmentShader: `layout(location=0) out vec4 oC; layout(location=1) out vec4 oG; varying vec3 vD; ${GLSL_NOISE}
      uniform vec3 uTop,uMid,uHor,uCl,uCs,uSunP,uSunC,uMtC; uniform float uCov,uTime,uSunR,uDrift,uMt,uStorm,uTick;
      float cl(vec2 p){ return fbm(p)+.35*fbm(p*2.7+4.); }
      void main(){ vec3 d=normalize(vD); float h=d.y; float az=atan(d.x,-d.z);
        float br=(vn(vec2(az*22.,h*90.))-.5)*.05+(vn(vec2(az*70.,h*260.))-.5)*.025; // brush marks
        float k=h+br; vec3 c=mix(uHor,uMid,smoothstep(-.02,.22,k)); c=mix(c,uTop,smoothstep(.16,.7,k));
        float sd=acos(clamp(dot(d,normalize(uSunP)),-1.,1.)); c+=uSunC*.55*exp(-sd*4.5); c=mix(c,uSunC*1.5+vec3(.3),smoothstep(uSunR+.004,uSunR-.004,sd)*step(.01,uSunR));
        // cumulus: flat gouache shapes with a lit and a shaded side
        vec2 q=vec2(az*3.2,(h-.02)*7.5/(1.+h*1.8))+vec2(uTime*uDrift,0.); q.y*=1.15;
        float wk=.5*smoothstep(2.6,3.14159,abs(az)); vec2 qw=q-vec2(sign(az)*20.106,0.); float n=cl(q); float n2=cl(q+vec2(.10,.17)); if(wk>0.){ n=mix(n,cl(qw),wk); n2=mix(n2,cl(qw+vec2(.10,.17)),wk); } float th=mix(1.05,.45,uCov)+smoothstep(.12,.65,h)*.22-smoothstep(.0,-.1,h)*.2;
        float m=smoothstep(th,th+.05,n+br*.8); float lit=smoothstep(-.02,.06,n-n2+.03); 
        vec3 cc=mix(uCs,uCl,lit); cc=mix(cc,uCl,smoothstep(th+.34,th+.12,n)*.5); c=mix(c,cc,m*smoothstep(-.02,.05,h));
        // far mountains (one snow-capped cone, of course)
        if(uMt>0.){ float a=az*1.; float r=.045*fbm(vec2(a*5.+3.,1.))+.025*fbm(vec2(a*19.,2.)); r*=smoothstep(3.14,2.7,abs(a)); float fx=abs(a-.42); float fuji=.21*pow(max(0.,1.-fx*1.75),1.75); fuji=min(fuji,.172+.004*sin(a*160.)); 
          if(h<fuji){ float sn=step(.108+.03*vn(vec2(a*46.,2.))+.018*vn(vec2(a*130.,5.)),h); vec3 mc=mix(uMtC,uHor,smoothstep(.12,.0,h)*.55); float side=step(.0,a-.42+(vn(vec2(h*70.,a*20.))-.5)*.08); mc*=mix(1.,.86,side); c=mix(mc,mix(vec3(.97),vec3(.78,.83,.93),side)*mix(vec3(1.),uHor,.25),sn); }
          if(h<r) c=mix(uMtC*.82,uHor,.25+.3*smoothstep(.04,.0,h)); }
        c=mix(c,uHor,smoothstep(.0,-.06,h));
        if(uStorm>0.){ float f=fbm(vec2(az*2.5+uTime*.05,h*5.-uTime*.03)+fbm(vec2(az*4.,h*7.))); vec3 s=mix(uTop*.35,uMid*.8,smoothstep(.3,.7,f)); s=mix(s,uHor,smoothstep(.25,.0,h+br*2.)*.8); c=mix(c,s,uStorm); }
        oC=vec4(c,1.); oG=vec4(0.); }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); o.frustumCulled = false; o.renderOrder = -90; o.u = u;
  o.preset = n => { const P = SKIES[n]; for (const k in P.c) u[k].value.set(P.c[k]); for (const k in P.f) u[k].value = P.f[k]; u.uSunP.value.set(...P.sunp); GU.uTint.value.set(...P.tint); GU.uShTint.value.set(...P.sh); GU.uFogCol.value.set(P.fog); GU.uFog.value.set(...P.fd); GU.uRimCol.value.set(P.rim || 0); return V3(...P.sun).normalize(); };
  return o;
}
export const SKIES = {
  day: { c: { uTop: 0x2a6fbe, uMid: 0x6cb4e4, uHor: 0xd9ecec, uCl: 0xffffff, uCs: 0xa9c2dc, uSunC: 0xfff2c0, uMtC: 0x6f94c4 }, f: { uCov: .62, uSunR: 0, uMt: 1, uStorm: 0 }, sunp: [.6, .8, -.3], sun: [.55, .75, .5], tint: [1, 1, .98], sh: [1, 1, 1.04], fog: 0xc4dcec, fd: [90, 900] },
  city: { c: { uTop: 0x3f74b4, uMid: 0x90bcd8, uHor: 0xf3dcb4, uCl: 0xfff4dc, uCs: 0xc0a6ac, uSunC: 0xffd890, uMtC: 0x8494bc }, f: { uCov: .6, uSunR: 0, uMt: 1, uStorm: 0 }, sunp: [.6, .4, -.7], sun: [-.45, .62, .62], tint: [1.02, .99, .94], sh: [1.0, .96, 1.05], fog: 0xe8d6bc, fd: [70, 620] },
  attack: { c: { uTop: 0x7a2f3c, uMid: 0xd4603a, uHor: 0xffc46a, uCl: 0xffa050, uCs: 0x5c2c3c, uSunC: 0xff9040, uMtC: 0x6c3a4c }, f: { uCov: .85, uSunR: 0, uMt: 1, uStorm: 0 }, sunp: [-.3, .1, -1], sun: [-.55, .4, .35], tint: [1.04, .84, .68], sh: [.98, .72, .82], fog: 0xe88f56, fd: [50, 420], rim: 0x5a2208 },
  storm: { c: { uTop: 0x241a44, uMid: 0x5a3a7c, uHor: 0xe0705a, uCl: 0x8a6aa8, uCs: 0x2c2048, uSunC: 0, uMtC: 0x3a2a54 }, f: { uCov: .8, uSunR: 0, uMt: 1, uStorm: .85 }, sunp: [0, 1, 0], sun: [-.4, .6, .5], tint: [.86, .84, 1.02], sh: [.66, .6, .95], fog: 0x7a5078, fd: [60, 460], rim: 0x2a3a78 },
  sunset: { c: { uTop: 0x4a3a7a, uMid: 0xe0704a, uHor: 0xffd070, uCl: 0xffb060, uCs: 0xa04a5c, uSunC: 0xff8a30, uMtC: 0x7a4468 }, f: { uCov: .55, uSunR: .115, uMt: 1, uStorm: 0 }, sunp: [-.12, .075, -1], sun: [-.25, .3, -.85], tint: [1.08, .82, .6], sh: [.82, .55, .66], fog: 0xf0a060, fd: [50, 420], rim: 0xb05018 },
};

const winMain = `
  { vec3 an=abs(vOn); float sty=mod(vIdv,5.); 
    if(an.y<.5){ float uu=an.x>.5?vO.z:vO.x; float hgt=vScl.y; vec2 cs=sty<1.?vec2(1.5,2.4):(sty<2.?vec2(40.,2.7):(sty<3.?vec2(2.2,2.6):(sty<4.?vec2(1.1,3.2):vec2(3.1,2.5)))); 
      vec2 g=vec2(uu+50.*cs.x,vO.y-.9); vec2 id=floor(g/cs); vec2 f=fract(g/cs); 
      vec2 lo=sty<2.&&sty>=1.?vec2(-1.,.34):vec2(.16,.26), hi=sty<2.&&sty>=1.?vec2(2.,.82):vec2(.84,.80);
      vec2 fw=fwidth(g/cs); float far=smoothstep(.55,.2,max(fw.x*step(cs.x,30.),fw.y));
      float wi=smoothstep(lo.x-fw.x,lo.x+fw.x,f.x)*(1.-smoothstep(hi.x-fw.x,hi.x+fw.x,f.x))*smoothstep(lo.y-fw.y,lo.y+fw.y,f.y)*(1.-smoothstep(hi.y-fw.y,hi.y+fw.y,f.y));
      float edge=step(.6,vO.y)*step(vO.y,hgt-.9); wi*=edge; float hh=hash2(id+vIdv*3.1+an.x*17.);
      vec3 wc=mix(vec3(.20,.34,.50),vec3(.34,.52,.66),hh); float gl=step(.0,sin((f.x*cs.x+f.y*cs.y)*2.2+hh*9.)-.55); wc=mix(wc,vec3(.86,.95,1.),gl*.75*step(.3,hh)); wc=mix(wc,vec3(1.,.86,.5),step(.9,hh)*.7);
      base=mix(base,wc,wi*mix(.5,1.,far)*.92); shade=mix(shade,wc*.55,wi*mix(.5,1.,far)*.92);
      float ln=(1.-smoothstep(.0,.05+fw.y,abs(vO.y-(hgt-.75))))*.45; base*=1.-ln; shade*=1.-ln;
      float grime=smoothstep(3.,.0,vO.y)*.16; base*=1.-grime;
    } else { float bx=max(abs(vO.x)/vScl.x,abs(vO.z)/vScl.z); base*=mix(.86,1.05,step(.44,bx)); shade*=mix(.86,1.05,step(.44,bx)); } }`;

export function makeCity() {
  seed = 11; const G = new THREE.Group(); G.sway = [];
  // ground with painted streets
  const gm = toon(0xb9ae98, 0x7f7888, { ink: 0, paint: .16, main: `
    vec2 w=vW.xz; vec2 q=abs(fract(w/34.+.5)-.5)*34.; float road=1.-smoothstep(4.4,4.6,min(17.-q.x,17.-q.y)); 
    float side=1.-smoothstep(5.8,6.0,min(17.-q.x,17.-q.y));
    vec3 gr=mix(vec3(.73,.70,.60),vec3(.60,.66,.46),step(.56,fbm(floor(w/34.+.5)*7.3+.3)));
    base=mix(gr,vec3(.80,.78,.72),side); base=mix(base,vec3(.42,.42,.47),road);
    float dash=step(.5,fract((17.-q.x<17.-q.y?w.y:w.x)*.16))*(1.-smoothstep(.16,.24,min(17.-q.x,17.-q.y))); base=mix(base,vec3(.92,.90,.80),dash*road*smoothstep(260.,60.,vD));
    float plaza=1.-smoothstep(20.,23.,abs(w.y)+fbm(w*.2)*5.); plaza*=1.-smoothstep(46.,52.,abs(w.x)); base=mix(base,vec3(.70,.62,.50),plaza*.92);
    float cr=smoothstep(.035,.0,abs(fbm(w*.13)-.5))*plaza; base*=1.-cr*.42; base*=.93+.14*step(.5,fbm(w*.35+9.))*plaza;
    shade=base*vec3(.58,.54,.68);` });
  const gnd = mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), gm, null, null, null, G); gnd.castShadow = false;
  // buildings
  const cols = [0xe9dfc8, 0xd8c9b0, 0xc8d2d8, 0xe0b89a, 0xb9c4b0, 0xf0ead8, 0xcaa58c, 0xb4bccb, 0xdcd0dc]; const list = [];
  const free = (x, z, w, d) => !(Math.abs(z) < 24 + d / 2 && Math.abs(x) < 56) && !(z > 20 && Math.abs(x) < 80);
  for (let bx = -14; bx <= 14; bx++) for (let bz = -14; bz <= 5; bz++) for (let k = 0; k < 4; k++) {
    const x = bx * 34 + (k % 2 ? 6 : -6) + sr(-1, 1), z = bz * 34 + (k > 1 ? 6 : -6) + sr(-1, 1); const w = sr(7, 10.5), d = sr(7, 10.5); if (!free(x, z, w, d)) continue; if (sr() < .1) continue;
    const dist = Math.hypot(x, z); let h = sr(4, 11) + (sr() < .25 ? sr(3, 10) : 0) + smooth(130, 300, dist) * sr(0, 26); list.push([x, z, w, d, h, cols[Math.floor(sr(cols.length))]]);
  }
  const front = []; for (const [x, z, w, d, h] of [[-26, 31, 8, 7, 4.5], [-13, 34, 9, 7, 3.4], [4, 33, 8, 6, 4.2], [18, 36, 10, 8, 5], [31, 31, 8, 7, 4]]) front.push([x, z, w, d, h, cols[Math.floor(sr(cols.length))]]);
  const bg = box(1, 1, 1).translate(0, .5, 0); const bm = toon(0xffffff, 0x8b84a6, { main: winMain, ink: 1 }); const I = new THREE.InstancedMesh(bg, bm, list.length); const D = new THREE.Object3D(), C = new THREE.Color();
  const roofs = [];
  list.forEach((b, i) => { D.position.set(b[0], 0, b[1]); D.scale.set(b[2], b[4], b[3]); D.rotation.set(0, 0, 0); D.updateMatrix(); I.setMatrixAt(i, D.matrix); I.setColorAt(i, C.set(b[5])); if (Math.hypot(b[0], b[1]) < 260) { roofs.push([b[0] + sr(-2, 2), b[4], b[1] + sr(-2, 2), sr(1.6, 3.4), sr(.8, 1.8), sr(1.6, 3.2)]); if (sr() < .5) roofs.push([b[0] + sr(-3, 3), b[4], b[1] + sr(-3, 3), .9, sr(.6, 2.4), .9]); } });
  G.front = new THREE.InstancedMesh(bg, bm, front.length); front.forEach((b, i) => { D.position.set(b[0], 0, b[1]); D.scale.set(b[2], b[4], b[3]); D.updateMatrix(); G.front.setMatrixAt(i, D.matrix); G.front.setColorAt(i, C.set(b[5])); }); G.front.castShadow = G.front.receiveShadow = true; G.front.frustumCulled = false; G.front.visible = false; G.add(G.front);
  I.castShadow = I.receiveShadow = true; I.frustumCulled = false; G.add(I);
  const R = new THREE.InstancedMesh(bg, toon(0xd6d0c4, 0x827c96), roofs.length); roofs.forEach((b, i) => { D.position.set(b[0], b[1], b[2]); D.scale.set(b[3], b[4], b[5]); D.updateMatrix(); R.setMatrixAt(i, D.matrix); R.setColorAt(i, C.set([0xffffff, 0xd8e0ea, 0xe8a878, 0xb8d0c0][i % 4])); }); R.castShadow = true; R.frustumCulled = false; G.add(R);
  // trees
  const tg = mergeGeometries([new THREE.IcosahedronGeometry(1, 1).translate(0, 1.6, 0), new THREE.IcosahedronGeometry(.75, 1).translate(.7, 1.1, .2), new THREE.IcosahedronGeometry(.7, 1).translate(-.6, 1.2, -.2)]); tg.computeVertexNormals();
  const T = new THREE.InstancedMesh(tg, toon(0x6f9a4a, 0x35583f, { main: 'extraId=-vIdv;' }), 170); for (let i = 0; i < 170; i++) { let x, z; if (i < 60) { x = sr(-60, 60); z = -23 - sr(0, 3); } else { x = Math.round(sr(-7, 7)) * 34 + (sr() < .5 ? 5.4 : -5.4); z = -sr(24, 220); } D.position.set(x, 0, z); D.scale.setScalar(sr(.9, 1.7)); D.rotation.y = sr(6); D.updateMatrix(); T.setMatrixAt(i, D.matrix); } T.castShadow = true; T.frustumCulled = false; G.add(T); D.rotation.set(0, 0, 0);
  // the great red-and-white tower
  const tw = grp(G, [-62, 0, -120]); const tr = toon(0xe0482e, 0x8c2430, { deep: 0 }), tw2 = toon(0xf4ecdc, 0xa89cae); G.tower = tw;
  const strut = (a, b, r, m, par) => { const d = b.clone().sub(a); const o = mesh(cyl(r, r, d.length(), 6), m, null, null, null, par); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return o; };
  const wd = y => 9.5 * Math.pow(1 - y / 62, 2.1) + .7; const ys = [0, 8, 15, 21.5, 27, 32, 36.5, 41, 45, 49, 53]; for (let i = 0; i < ys.length - 1; i++) { const m = i % 3 === 2 ? tw2 : tr; const a = wd(ys[i]), b = wd(ys[i + 1]), y0 = ys[i], y1 = ys[i + 1]; for (let k = 0; k < 4; k++) { const c = [[1, 1], [1, -1], [-1, -1], [-1, 1]][k], n = [[1, 1], [1, -1], [-1, -1], [-1, 1]][(k + 1) % 4]; strut(V3(c[0] * a, y0, c[1] * a), V3(c[0] * b, y1, c[1] * b), .45, m, tw); strut(V3(c[0] * b, y1, c[1] * b), V3(n[0] * b, y1, n[1] * b), .25, m, tw); if (i) { strut(V3(c[0] * a, y0, c[1] * a), V3(n[0] * b, y1, n[1] * b), .2, m, tw); strut(V3(n[0] * a, y0, n[1] * a), V3(c[0] * b, y1, c[1] * b), .2, m, tw); } } }
  mesh(box(9, 3, 9), tw2, [0, 27.5, 0], null, null, tw); mesh(box(9.6, .6, 9.6), tr, [0, 29.2, 0], null, null, tw); mesh(cyl(.25, .5, 14, 8), tr, [0, 60, 0], null, null, tw); mesh(box(3, 1.6, 3), tw2, [0, 49.5, 0], null, null, tw);
  // elevated expressway
  const hw = toon(0xcfc9bd, 0x7d778e); const ex = grp(G, [0, 0, -58]); mesh(box(620, 1.3, 9), hw, [0, 7.2, 0], null, null, ex); mesh(box(620, .9, .4), hw, [0, 8.2, 4.4], null, null, ex); for (let i = -14; i <= 14; i++) mesh(box(2, 6.8, 4), hw, [i * 21, 3.4, 0], null, null, ex);
  // gas holders
  for (const [x, z, r] of [[74, -44, 7], [92, -52, 7]]) { const g = grp(G, [x, 0, z]); mesh(sph(r, 26, 18), toon(0x9fc6a8, 0x4f7a72, { gloss: .6 }), [0, r + 2.5, 0], null, null, g); mesh(new THREE.TorusGeometry(r + .1, .25, 6, 36), tw2, [0, r + 2.5, 0], [Math.PI / 2, 0, 0], null, g); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; strut(V3(Math.cos(a) * r, 0, Math.sin(a) * r), V3(Math.cos(a) * r, r + 2.5, Math.sin(a) * r), .3, tw2, g); } }
  // billboards
  const signs = [['バイバー', '#d62c22', '#fff6dc'], ['メロンソーダ', '#2a9a5c', '#fff6dc'], ['大東京銀行', '#224a9a', '#ffe25a'], ['純喫茶ハトヤ', '#f4e4b8', '#b02a22'], ['スター電器', '#ffd21f', '#1f2a6a'], ['映画館', '#6a2a7a', '#ffe9b0']];
  signs.forEach(([t, bgc, fg], i) => { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d'); x.fillStyle = bgc; x.fillRect(0, 0, 512, 160); x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(12, 12, 488, 136); x.fillStyle = fg; x.font = '96px Dela'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(t).width; x.save(); x.translate(256, 86); x.scale(Math.min(1, 440 / w), 1); x.fillText(t, 0, 0); x.restore(); const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
    const m = toon(0xffffff, 0x8d84a4, { uniforms: { tS: { value: tex } }, pars: 'uniform sampler2D tS;', main: 'if(vOn.z>.5){vec3 s=texture(tS,vO.xy/vec2(9.,2.8)+.5).rgb;base*=s;shade*=s;}' }); const p = [[-34, 11.5, -29], [-11, 13, -31], [14, 10.5, -30], [36, 13.5, -29], [58, 11, -31], [-56, 11, -30]][i]; mesh(box(9, 2.8, .4), m, p, null, null, G); mesh(box(.3, 3, .3), tw2, [p[0] - 3, p[1] - 2.2, p[2] - .3], null, null, G); mesh(box(.3, 3, .3), tw2, [p[0] + 3, p[1] - 2.2, p[2] - .3], null, null, G); });
  // rubble
  const rb = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), toon(0xb8ab98, 0x6a6076), 90); for (let i = 0; i < 90; i++) { D.position.set(sr(-55, 55), sr(-.2, .3), (sr() < .6 ? -1 : 1) * sr(15, 24)); D.scale.set(sr(.3, 1.5), sr(.3, 1), sr(.3, 1.4)); D.rotation.set(sr(3), sr(3), sr(3)); D.updateMatrix(); rb.setMatrixAt(i, D.matrix); } rb.castShadow = true; rb.frustumCulled = false; G.add(rb); G.rubble = rb;
  // breakable buildings
  G.brk = []; for (const [x, z, h, c] of [[-9, -17, 9, 0xe9dfc8], [6, -19, 12, 0xd2dbe0], [26, -18, 8, 0xe0b89a], [-28, -19, 10, 0xc8d2d8], [46, -18, 9, 0xe9dfc8], [-46, -18, 8, 0xd8c9b0], [16, -21, 6, 0xf0ead8], [-19, -21, 6, 0xcaa58c]]) { const m = new THREE.InstancedMesh(bg, bm, 1); D.position.set(0, 0, 0); D.rotation.set(0, 0, 0); D.scale.set(9, h, 8); D.updateMatrix(); m.setMatrixAt(0, D.matrix); m.setColorAt(0, C.set(c)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const g = grp(G, [x, 0, z]); g.add(m); g.h = h; G.brk.push(g); }
  G.crumble = (i, fx, quick) => { const b = G.brk[i]; if (!b || b.dead) return; b.dead = 1; if (quick) { b.visible = false; return; } const p = b.position.clone(); fx.explode(V3(p.x, b.h * .6, p.z), 3.4); fx.dust(p, 14, 4); const sx = rnd(-.25, .25), sz = rnd(-.25, .25); fx.add(1.5, k => { b.position.y = -b.h * 1.05 * k * k; b.rotation.set(sx * k, 0, sz * k); b.position.x = p.x + (Math.random() - .5) * .25; if (Math.random() < .3) fx.smoke(V3(p.x + rnd(-4, 4), rnd(1, b.h * (1 - k)), p.z + rnd(-3, 3)), 1, 3); }, () => b.visible = false); };
  G.reset = () => G.brk.forEach(b => { b.dead = 0; b.visible = true; b.position.y = 0; b.rotation.set(0, 0, 0); });
  return G;
}

// ---- launch tube ----
export function makeTube(R = 3.2) {
  const pts = []; let p = V3(0, 0, 0); let y = 0, a = 0; for (let i = 0; i < 26; i++) { pts.push(p.clone()); a += Math.sin(i * 1.13) * .34; const slope = -.42 - .3 * Math.max(0, Math.sin(i * .7)); p = p.clone().add(V3(Math.sin(a) * 34, slope * 34, -Math.cos(a) * 34)); }
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); c.arcLengthDivisions = 1200; const len = c.getLength(); const seg = 700, fr = [];
  // parallel up-vector frames so 'down' stays down
  const frame = u => { const q = c.getPointAt(clamp(u, 0, 1)), t = c.getTangentAt(clamp(u, 0, 1)); const r = V3().crossVectors(t, V3(0, 1, 0)).normalize(), up = V3().crossVectors(r, t); return { p: q, t, r, up }; };
  const pos = [], uv = [], nor = [], idx = [], S = 36; for (let i = 0; i <= seg; i++) { const f = frame(i / seg); for (let j = 0; j <= S; j++) { const th = j / S * 6.28318; const n = f.r.clone().multiplyScalar(Math.sin(th)).addScaledVector(f.up, -Math.cos(th)); pos.push(f.p.x + n.x * R, f.p.y + n.y * R, f.p.z + n.z * R); nor.push(-n.x, -n.y, -n.z); uv.push(j / S, i / seg * len); } } for (let i = 0; i < seg; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + 1, c2 = a + S + 1, d = c2 + 1; idx.push(a, b, c2, b, d, c2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const u = { ...GU, uFogC: { value: new THREE.Color(0x0a1230) } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: u, blending: THREE.NoBlending, vertexShader: `varying vec2 vUv; varying float vZ; varying vec3 vNv; void main(){vUv=uv; vec4 q=modelViewMatrix*vec4(position,1.); vZ=-q.z; vNv=normalMatrix*normal; gl_Position=projectionMatrix*q;}`,
    fragmentShader: `layout(location=0) out vec4 oC; layout(location=1) out vec4 oG; varying vec2 vUv; varying float vZ; varying vec3 vNv; uniform float uTime,uTick; uniform vec3 uFogC; ${GLSL_NOISE}
      void main(){ float a=vUv.x, s=vUv.y; float cell=floor(s/7.), f=fract(s/7.); 
        vec3 lite=vec3(.62,.70,.80), dark=vec3(.20,.25,.42); float sec=floor(s/112.); if(mod(sec,3.)==1.){lite=vec3(.86,.62,.42);dark=vec3(.42,.18,.20);} if(mod(sec,3.)==2.){lite=vec3(.52,.76,.70);dark=vec3(.12,.30,.36);}
        float up=cos((a)*6.28318); // +1 at floor
        float lit=smoothstep(-.02,.02,-up*.9+.25*sin(a*6.28318)+.1*sin(s*.09)); vec3 c=mix(dark,lite,lit);
        c=mix(c,lite*1.25+.05,smoothstep(.965,.975,cos((a-.36)*6.28318))); c=mix(c,dark*.6,smoothstep(.97,.98,cos((a-.80)*6.28318)));
        float seam=smoothstep(.018,.0,min(f,1.-f)); float lo=smoothstep(.004,.0,abs(fract(a*12.)-.5)/12.); c*=1.-.55*max(seam,lo*.8);
        float rib=smoothstep(.40,.41,f)*(1.-smoothstep(.56,.57,f)); c=mix(c,c*.62,rib);
        float glow=0.; vec3 gc=mod(cell,2.)<1.?vec3(.4,1.6,2.1):vec3(2.2,1.3,.35); 
        float strip=rib*step(.75,abs(cos(a*6.28318*4.)))*step(.45,f)*step(f,.52); c=mix(c,gc,strip);
        float fl=smoothstep(.09,.085,abs(a-.0))+smoothstep(.09,.085,abs(a-1.)); c=mix(c,c*vec3(.72,.76,.9),fl); float ar=fract(s*.12-abs(a<.5?a:a-1.)*7.+0.); c=mix(c,vec3(1.,.80,.22)*(up>0.?1.:0.),fl*smoothstep(.0,.03,ar)*(1.-smoothstep(.16,.19,ar))*smoothstep(.055,.05,min(a,1.-a)));
        float br=(vn(vec2(a*80.,s*.7))-.5)*.12; c*=1.+br;
        float sp=smoothstep(.80,.92,vn(vec2(a*120.,s*.05-uTime*2.5)))*smoothstep(8.,40.,vZ); c=mix(c,vec3(1.),sp*.55); // speed streaks
        c=mix(c,uFogC,1.-exp(-vZ*.012)); oC=vec4(c,1.); oG=vec4(normalize(vNv).xy,2.+rib*.0,vZ); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; const G = new THREE.Group(); G.add(o); G.c = c; G.len = len; G.frame = frame; G.R = R; return G;
}

// ---- canyon → lake (flight stage). Runs along -z. ----
export const LAKE_Z = -1700;
export const canyonX = z => Math.sin(z * .0062) * 58 + Math.sin(z * .0151 + 1) * 18;
export function terrainH(x, z) {
  const lake = smooth(LAKE_Z + 230, LAKE_Z + 60, z) ; const cx = canyonX(z) * (1 - lake); const d = Math.abs(x - cx); const w = lerp(26 + 7 * Math.sin(z * .021), 210, lake);
  const nz = Math.sin(x * .083 + z * .031) * Math.cos(z * .067 - x * .029) * 6 + Math.sin(x * .21 + 1.3) * Math.sin(z * .17) * 2.6; let h = smooth(w, w + 24, d) * (44 + nz * 1.6 + 14 * Math.sin(z * .011 + (x > cx ? 2 : 0))) + smooth(w + 40, w + 190, d) * 55;
  h = Math.floor(h / 9) * 9 * .45 + h * .55; return h - 9 + smooth(w * .7, w, d) * 7 + (d < w ? 0 : nz * .3);
}
export function makeCanyon() {
  seed = 5; const G = new THREE.Group(); const W = 640, L = 2500, nx = 120, nz = 420; const g = new THREE.PlaneGeometry(W, L, nx, nz).rotateX(-Math.PI / 2); g.translate(0, 0, -L / 2 + 120); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); let x = p.getX(i); const cx = canyonX(z) * (1 - smooth(LAKE_Z + 230, LAKE_Z + 60, z)); x += cx + Math.sin(z * .9 + x) * 1.2; p.setXYZ(i, x, terrainH(x, z), z); }
  const gg = crease(g, .32);
  mesh(gg, toon(0xd09a62, 0x7c4c58, { ink: 1, id: 2, paint: .2, th: .18, main: `float st=vW.y+fbm(vW.xz*.05)*7.; float b=fract(st*.085); vec3 r1=vec3(.86,.62,.40),r2=vec3(.74,.45,.32),r3=vec3(.92,.76,.54); base=mix(r1,r2,step(.45,b)); base=mix(base,r3,step(.82,b)); shade=base*vec3(.52,.42,.62);
     float gr=smoothstep(.60,.72,N.y+(fbm(vW.xz*.12)-.5)*.35)*step(6.,vW.y); base=mix(base,vec3(.56,.70,.36),gr); shade=mix(shade,vec3(.24,.42,.36),gr);` }), null, null, null, G);
  const water = mesh(new THREE.PlaneGeometry(1400, L + 900).rotateX(-Math.PI / 2).translate(0, 0, -L / 2), waterMat(), [0, 0, 0], null, null, G); water.castShadow = false; G.water = water;
  // trees on the rims
  const D = new THREE.Object3D(); const tg = new THREE.ConeGeometry(1, 3.4, 7).translate(0, 1.7, 0); const T = new THREE.InstancedMesh(crease(tg, .3), toon(0x4f8a48, 0x24503f, { main: 'extraId=-vIdv;' }), 900); let n = 0; while (n < 900) { const z = -sr(0, 2300), cx = canyonX(z); const x = cx + sr(-150, 150); const h = terrainH(x, z); if (h < 26) { if (sr() < .02) n++; continue; } D.position.set(x, h - .6, z); D.scale.setScalar(sr(1.4, 3.2)); D.updateMatrix(); T.setMatrixAt(n++, D.matrix); } T.frustumCulled = false; G.add(T);
  // rock arches & pillars to thread
  G.rocks = []; const rm = toon(0xc88a58, 0x70444e, { paint: .2, main: 'float b=fract((vW.y+fbm(vW.xz*.1)*4.)*.11); base=mix(base,base*vec3(.86,.72,.68),step(.5,b)); shade=base*vec3(.52,.42,.62);' });
  for (const [z, k] of [[-330, 0], [-620, 1], [-820, 0], [-1080, 1], [-1300, 0]]) { const cx = canyonX(z); if (k) { const x = cx + sr(-6, 6); mesh(loft([[-10, 6, 6], [6, 4.4, 4.6], [22, 3.4, 3.2, 1], [40, 4.6, 4.2, -1], [54, 2.6, 2.6]], { e: 2.2, seg: 11, crease: .3 }), rm, [x, 0, z], [0, sr(3), 0], null, G); G.rocks.push({ x, z, r: 5 }); } else { const cv = new THREE.CatmullRomCurve3([V3(-34, -10, 0), V3(-26, 24, 2), V3(-8, 40, -2), V3(12, 41, 1), V3(28, 25, -1), V3(35, -10, 0)]); mesh(crease(new THREE.TubeGeometry(cv, 18, 6.5, 8), .3), rm, [cx, 0, z], null, null, G); G.rocks.push({ x: cx, z, arch: 1 }); } }
  return G;
}
export function waterMat() {
  return toon(0x3f93c4, 0x2a6a9c, { ink: 0, main: `vec2 w=vW.xz; float t=uTick*.09; float n=fbm(w*vec2(.045,.13)+vec2(t*.4,t)); float m=vn(w*vec2(.16,.5)+vec2(-t*2.,t)); vec3 a=vec3(.17,.44,.66),b=vec3(.30,.64,.80); base=mix(a,b,smoothstep(.42,.5,n)); float dd=smoothstep(420.,40.,vD); base=mix(base,vec3(.93,.98,1.),smoothstep(.80,.84,m)*dd); shade=base*.78;` });
}
export function makeHangar() { // jet cradle: a hall of girders and lamps
  const G = new THREE.Group(); const st = toon(0x8f9cb4, 0x3c4668, { paint: .1 }), dk = toon(0x4c5878, 0x20284a), yl = toon(0xf4b820, 0x9a5a1a), rd = toon(0xc8382c, 0x6a1a2a), lamp = glowMat(0xffe6a8, 1.9, { add: false });
  const fl = mesh(box(26, 1, 130), toon(0x7c879e, 0x3a4262, { main: 'float h=step(.5,fract((vO.x+vO.z)*.35))*step(3.6,abs(vO.x))*step(abs(vO.x),4.4); base=mix(base,vec3(.95,.75,.15),h); base=mix(base,vec3(.9,.92,.95),step(abs(vO.x),.14)*step(.4,fract(vO.z*.2))); float g=step(.96,fract(vO.z*.125)); base*=1.-g*.4; shade=base*vec3(.45,.45,.62);' }), [0, -1.9, -40], null, null, G); fl.castShadow = false;
  mesh(box(1, 16, 130), dk, [-13, 5, -40], null, null, G); mesh(box(1, 16, 130), dk, [13, 5, -40], null, null, G); mesh(box(27, 1, 130), dk, [0, 13, -40], null, null, G);
  for (let i = 0; i < 13; i++) { const z = 18 - i * 9.5; for (const s of [1, -1]) { mesh(box(1.6, 15, 1.6), st, [s * 11.4, 5, z], null, null, G); mesh(box(9, 1, 1.2), st, [s * 8, 11, z], [0, 0, s * -.42], null, G); mesh(box(.5, .7, 5), lamp, [s * 10.4, 6.5, z - 4.7], null, null, G); mesh(box(.8, 1.8, 6.5), i % 2 ? rd : yl, [s * 12.2, 1.2, z - 4.7], null, null, G); } }
  // rear bulkhead: blast doors with hazard stripes
  mesh(box(27, 16, 1), dk, [0, 5, 24.5], null, null, G); for (const s of [1, -1]) { mesh(box(6.6, 10, .6), st, [s * 3.4, 3.4, 23.8], null, null, G); mesh(box(5, 1.2, .3), rd, [s * 3.4, 6.2, 23.4], null, null, G); mesh(box(1.2, 11, 1), yl, [s * 7.4, 3.6, 23.7], null, null, G); mesh(box(3.4, .5, .5), lamp, [s * 10, 8, 23.7], null, null, G); } mesh(box(16, 1.2, 1), yl, [0, 9.2, 23.7], null, null, G);
  G.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return G;
}
