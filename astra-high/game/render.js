// Cel renderer. Vertex lighting, a depth buffer, and a second pass for the ink.
import {Group,Mesh,BoxGeometry,SphereGeometry,BufferGeometry,Float32BufferAttribute,Matrix4,Vector3,ShapeUtils,Vector2} from './three.js'
export const V=Vector3,pi=Math.PI,clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)),mix=(a,b,t)=>a+(b-a)*t
export function canvas(w=1280,h=720){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
export function group(p,x=0,y=0,z=0){let a=new Group();p?.add(a);a.position.set(x,y,z);return a}
function mesh(p,g,c,x,y,z){let m=new Mesh(g,nullMat);m.tint=c;m.position.set(x,y,z);p.add(m);return m}
const nullMat={},cube=new BoxGeometry(),orb=new SphereGeometry(1,24,16)
export function box(p,c,x,y,z,w,h,d){let m=mesh(p,cube,c,x,y,z);m.scale.set(w,h,d);return m}
export function ball(p,c,x,y,z,w,h=w,d=w){let m=mesh(p,orb,c,x,y,z);m.scale.set(w,h,d);return m}
function geom(a,idx){let g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(a,3));g.setIndex(idx);g.computeVertexNormals();return g}
// Each ring in a turned piece can have its own eccentricity and centre.
export function turn(p,c,x,y,z,rings,n=24,power=1){
 let a=[],idx=[]
 for(let i=1;i<rings.length;i++){
  let b=a.length/3
  for(let k=i-1;k<=i;k++){
   let [h,w,d=w,dz=0,dx=0]=rings[k],s=v=>Math.sign(v)*Math.pow(Math.abs(v),power)
   for(let j=0;j<n;j++){let t=j*2*pi/n;a.push(dx+w*s(Math.sin(t)),h,dz+d*s(Math.cos(t)))}
  }
  for(let j=0;j<n;j++){let u=j+b,v=(j+1)%n+b;idx.push(u,v,u+n,v,v+n,u+n)}
 }
 for(let k of [0,1]){
  let off=k?(a.length/3-n):0,b=a.length/3;a.push(...a.slice(off*3,(off+n)*3))
  for(let j=1;j<n-1;j++)idx.push(b,b+j+k,b+j+1-k)
 }
 return mesh(p,geom(a,idx),c,x,y,z)
}
export function cyl(p,c,x,y,z,r,h,t=r,n=24){return turn(p,c,x,y,z,[[-h/2,r],[h/2,t]],n)}
export function plate(p,c,pts,d=.08){
 let a=[],idx=[],l=pts.length,tri=ShapeUtils.triangulateShape(pts.map(([x,y])=>new Vector2(x,y)),[])
 for(let k of [0,1]){
  for(let [x,y,z] of pts)a.push(x,y,z-k*d)
  for(let [i,j,h] of tri)idx.push(k*l+i,k*l+(k?h:j),k*l+(k?j:h))
 }
 for(let j=0;j<l;j++){
  let i=a.length/3,[x,y,z]=pts[j],[u,v,w]=pts[(j+1)%l]
  a.push(x,y,z,x,y,z-d,u,v,w,u,v,w-d)
  idx.push(i,i+1,i+2,i+2,i+1,i+3)
 }
 return mesh(p,geom(a,idx),c,0,0,0)
}
export function rod(p,c,a,b,r,t=r,n=16){let v=new V(...b).sub(new V(...a)),m=cyl(p,c,0,0,0,r,v.length(),t,n);m.position.set(...a).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());return m}
const colors={
 ink:'080b1b 0b1020 141a31 212a4a 37476d 58638b',
 dark:'080b1b 121531 212650 323e72 5568a1 8995c4',
 blue:'090e29 111b51 163479 1c58b6 408ae4 97dfff',
 sky:'132057 174c86 2299c4 42d4ea 92fbff ffffff',
 red:'370f29 791632 b91e30 eb3026 ff5941 ffb48b',
 wine:'200e27 4f1230 861635 b92348 f14661 ffad78',
 gold:'803025 c5511e f39718 ffc62c ffe757 fffbc0',
 sun:'ff8b22 ffc52e ffe930 fffa83 ffffbf ffffff',
 white:'282548 515478 858fb2 c9d5e5 fff6df ffffff',
 metal:'16172b 303352 59648a 8c9dc1 c1d8e8 fff6e6',
 purple:'100c21 2c143e 50246b 7f3d95 b85bb1 ff9cbb',
 sea:'0b1025 142243 194058 24687d 4ca7ae a1e6d2',
 jade:'054847 008678 08dfb6 74ffda d6fffb ffffff',
 pink:'e22253 ff2260 ff5560 ff9282 fff97b ffffff',
 glow:'ffd325 fff140 ffff75 ffffa4 ffffb4 fffff1',
 black:'080919 080919 080919 080919 080919 080919'
}
const rgba=h=>{let a=parseInt(h,16);return (0xff000000|a>>16|(a&65280)|(a&255)<<16)>>>0}
const palettes={}
for(let k in colors)palettes[k]=colors[k].split(' ').map(rgba)
const W=1600,H=900,surface=canvas(W,H),ctx=surface.getContext('2d'),im=ctx.createImageData(W,H),pixels=new Uint32Array(im.data.buffer),depth=new Float32Array(W*H),ids=new Uint16Array(W*H)
let cam=new Matrix4(),focal=1200,cx=W/2,cy=H/2,mat=new Matrix4(),pr=new Float64Array(20000),minX,minY,maxX,maxY
export function camera(from,at,lens=46,x=640,y=360,roll=0){
 let eye=new V(...from)
 cam.lookAt(eye,new V(...at),new V(Math.sin(roll),Math.cos(roll),0)).setPosition(eye).invert()
 focal=H*.5/Math.tan(lens*pi/360);cx=x*1.25;cy=y*1.25
}
export function project(obj,x=0,y=0,z=0){
 let v=new V(x,y,z);if(obj)v.applyMatrix4(obj.matrixWorld);v.applyMatrix4(cam)
 return [(cx-v.x*focal/v.z)*.8,(cy+v.y*focal/v.z)*.8,-focal/v.z*.8]
}
function drawMesh(o){
 const pal=palettes[o.tint],g=o.geometry,pts=g.attributes.position.array,nm=g.attributes.normal.array,idx=g.index.array,e=mat.multiplyMatrices(cam,o.matrixWorld).elements
 const m0=e[0],m1=e[1],m2=e[2],m4=e[4],m5=e[5],m6=e[6],m8=e[8],m9=e[9],m10=e[10],sx=1/(m0*m0+m1*m1+m2*m2),sy=1/(m4*m4+m5*m5+m6*m6),sz=1/(m8*m8+m9*m9+m10*m10)
 let l=W,r=0,t=H,b=0
 for(let i=0,k=0;i<pts.length;i+=3,k+=4){
  let x=pts[i],y=pts[i+1],z=pts[i+2],w=-1/(x*m2+y*m6+z*m10+e[14])
  let u=pr[k]=cx+(x*m0+y*m4+z*m8+e[12])*w*focal,v=pr[k+1]=cy-(x*m1+y*m5+z*m9+e[13])*w*focal
  pr[k+2]=w;l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v)
  x=nm[i]*sx;y=nm[i+1]*sy;z=nm[i+2]*sz
  let a=m0*x+m4*y+m8*z,d=m1*x+m5*y+m9*z,h=m2*x+m6*y+m10*z
  let len=1/Math.sqrt(a*a+d*d+h*h+.00000001)
  pr[k+3]=(-a*.64+d*.68+h*.36)*len
 }
 if(l>W||r<0||t>H||b<0)return
 minX=Math.min(l,minX);maxX=Math.max(r,maxX);minY=Math.min(t,minY);maxY=Math.max(b,maxY)
 let id=o.id
 for(let i=0;i<idx.length;i+=3){
  let a=idx[i]*4,b=idx[i+1]*4,c=idx[i+2]*4
  if(pr[a+2]<=0||pr[b+2]<=0||pr[c+2]<=0)continue
  let x=pr[a],y=pr[a+1],x1=pr[b],y1=pr[b+1],x2=pr[c],y2=pr[c+1],u=x1-x,v=y1-y,s=x2-x,h=y2-y,D=u*h-v*s
  if(Math.abs(D)<.001)continue
  let xlo=Math.max(0,Math.ceil(Math.min(x,x1,x2))),xhi=Math.min(W-1,Math.floor(Math.max(x,x1,x2))),ylo=Math.max(0,Math.ceil(Math.min(y,y1,y2))),yhi=Math.min(H-1,Math.floor(Math.max(y,y1,y2)))
  let dz1=pr[b+2]-pr[a+2],dz2=pr[c+2]-pr[a+2],dc1=pr[b+3]-pr[a+3],dc2=pr[c+3]-pr[a+3]
  let du=h/D,dv=-v/D
  for(let j=ylo;j<=yhi;j++){
   let p=((xlo-x)*h-(j-y)*s)/D,q=((j-y)*u-(xlo-x)*v)/D
   for(let k=j*W+xlo,last=j*W+xhi;k<=last;k++,p+=du,q+=dv){
    if(p<-.00001||q<-.00001||p+q>1.00001)continue
    let z=pr[a+2]+dz1*p+dz2*q
    if(z<=depth[k])continue
    let f=pr[a+3]+dc1*p+dc2*q
    pixels[k]=pal[f<-.38?0:f<-.12?1:f<.22?2:f<.66?3:f<.9?4:5];depth[k]=z;ids[k]=id
   }
  }
 }
}
export function render(c,scene,thick=false){
 depth.fill(0);ids.fill(0);pixels.fill(0);minX=W;maxX=0;minY=H;maxY=0
 scene.updateMatrixWorld()
 scene.traverseVisible(o=>{if(o.isMesh)drawMesh(o)})
 let edge=rgba('0b0a1b'),d=thick?2:1,h=d*W
 let r=Math.min(W-d,maxX+2),b=Math.min(H-d,maxY+2)
 for(let y=Math.max(d,(minY|0)-2);y<b;y++)for(let x=Math.max(d,(minX|0)-2),i=y*W+x;x<r;x++,i++){
  let id=ids[i]
  if(id===ids[i+d]&&id===ids[i-d]&&id===ids[i+h]&&id===ids[i-h])continue
  if(!id||depth[i]<=Math.max(depth[i+d],depth[i-d],depth[i+h],depth[i-h])+.00005||thick&&(ids[i+1]!==id||ids[i-1]!==id||ids[i+W]!==id||ids[i-W]!==id))pixels[i]=edge
 }
 ctx.putImageData(im,0,0);c.drawImage(surface,0,0,1280,720)
}
