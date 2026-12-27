import * as THREE from 'three';
import { custom } from '../engine/materials.js';
/** Painted sky dome: gradient wash, layered gouache clouds, optional huge sun. */
export function makeSky(o = {}) {
  const c = (v) => ({ value: new THREE.Color(v) });
  const m = custom({ side: THREE.BackSide, line: 0, paint: 1, uniforms: { uTop: c(o.top ?? 0x2f6fb8), uMid: c(o.mid ?? 0x7fbfe0), uHor: c(o.hor ?? 0xf4e2b8), uCl: c(o.lit ?? 0xfffaf0), uCs: c(o.shade ?? 0x9fb4d4), uCd: c(o.dark ?? 0x7f94c0), uSunC: c(o.sun ?? 0xfff0c0), uSunD: { value: new THREE.Vector3(...(o.sunDir ?? [0, .1, -1])).normalize() }, uSunR: { value: o.sunR ?? 0 }, uCov: { value: o.cover ?? .5 }, uWind: { value: o.wind ?? .004 }, uBand: { value: o.band ?? 0 } },
    decl: `uniform vec3 uTop,uMid,uHor,uCl,uCs,uCd,uSunC,uSunD; uniform float uSunR,uCov,uWind,uBand;
      vec3 skyN(float a,float h){ float wa=fbm(vec2(a*3.,h*14.)); vec2 p=uBand>.5?vec2(a*1.5,h*16.):vec2(a*2.6,h*7.); p.x+=uTime*uWind; float w=fbm(p*1.1+3.); return vec3(wa,fbm(p*vec2(1.,1.5)+w*1.3),fbm(p*vec2(1.,1.5)+w*1.3+vec2(.05,-.13))); }`,
    body: `vec3 d=normalize(vOP); float h=d.y, az=atan(d.x,-d.z); vec3 sn=skyN(az,h); if(az>2.4) sn=mix(sn,skyN(az-6.2831853,h),smoothstep(2.4,3.1415,az)); float wash=(sn.x-.5)*.10; float t=h+wash; c=mix(uHor,uMid,smoothstep(.0,.20,t)); c=mix(c,uTop,smoothstep(.14,.62,t));
      float sd=dot(d,uSunD), ang=acos(clamp(sd,-1.,1.)); if(uSunR>0.){ c=mix(c,uSunC*1.0,smoothstep(uSunR*5.,uSunR*.9,ang)*.45); float disc=smoothstep(uSunR,uSunR*.985,ang); c=mix(c,uSunC*1.12,disc); }
      float n=sn.y, n2=sn.z; float env=smoothstep(-.02,.06,h)*smoothstep(.62,.12,h); float k=n+ (env-1.)*.6 + (uCov-.5);
      float edge=smoothstep(.50,.545,k); float lt=smoothstep(-.03,.05,(n-n2)*1.6+(k-.62)*.35); vec3 cl=mix(uCd,uCs,smoothstep(-.10,-.02,(n-n2)*1.6+(k-.62)*.3)); cl=mix(cl,uCl,lt); if(uSunR>0.) cl=mix(cl,uSunC,smoothstep(.7,.0,ang)*.35*lt); c=mix(c,cl,edge*step(-.02,h));` });
  m.vertexShader = m.vertexShader.replace('gl_Position = projectionMatrix * mv;', 'mv = vec4(mat3(viewMatrix)*(position), 1.); gl_Position = projectionMatrix * mv; gl_Position.z = gl_Position.w*.999995; vVD = 0.; vOP = position;');
  m.depthWrite = false; const s = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), m); s.frustumCulled = false; s.renderOrder = -20; return s;
}
