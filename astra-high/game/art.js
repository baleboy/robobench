import {canvas,pi,clamp,mix} from './render.js'
export const c=document.querySelector('canvas').getContext('2d')
c.scale(c.canvas.width/1280,c.canvas.height/720)
export const ink='#0c1024',ivory='#fff6d7',yellow='#ffce32',red='#ed3828'
export function seed(s){return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
export function fill(color,x=0,y=0,w=1280,h=720,g=c){g.fillStyle=color;g.fillRect(x,y,w,h)}
export function grad(y,end,colors,g=c){let f=g.createLinearGradient(0,y,0,end);colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v));return f}
export function glow(x,y,r,a,b='#ff823000',g=c){let f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,a);f.addColorStop(1,b);fill(f,x-r,y-r,r*2,r*2,g)}
export function poly(s,a,k,w=2,g=c){g.beginPath();g.moveTo(a[0],a[1]);for(let j=2;j<a.length;j+=2)g.lineTo(a[j],a[j+1]);g.closePath();finish(g,s,k,w)}
export function oval(s,x,y,a,b=a,k,w=2,g=c){g.beginPath();g.ellipse(x,y,a,b,0,0,pi*2);finish(g,s,k,w)}
export function line(s,w,a,g=c){g.beginPath();g.moveTo(a[0],a[1]);for(let j=2;j<a.length;j+=2)g.lineTo(a[j],a[j+1]);g.lineWidth=w;g.strokeStyle=s;g.stroke()}
export function finish(g,s,k,w){if(k){g.lineWidth=w;g.strokeStyle=k;g.stroke()}if(s){g.fillStyle=s;g.fill()}}
export function path(s,d,k,w=3,g=c){
 let a=d.match(/[MLQCZ]|-?[0-9.]+/g),i=0,v=()=>+a[i++]
 g.beginPath();while(i<a.length)switch(a[i++]){
 case'M':g.moveTo(v(),v());break
 case'L':g.lineTo(v(),v());break
 case'Q':g.quadraticCurveTo(v(),v(),v(),v());break
 case'C':g.bezierCurveTo(v(),v(),v(),v(),v(),v());break
 case'Z':g.closePath();break}
 finish(g,s,k,w)
}
export function label(t,x,y,size,color=ivory,align='left',edge=0,font='Impact, "Arial Black", sans-serif',skew=0,wide=1){
 c.save();c.translate(x,y);c.transform(wide,0,-skew,1,0,0);c.font=size+'px '+font
 if(font.startsWith('Impact')&&c.measureText('VYBER').width>size*2.98){
  c.font='900 '+size+'px "Arial Black", Arial, sans-serif'
  c.scale(2.41*size/c.measureText('VYBER').width,1)
 }
 c.textAlign=align;c.lineJoin='round'
 if(edge){c.strokeStyle=ink;c.lineWidth=edge;c.strokeText(t,0,0)}
 c.fillStyle=color;c.fillText(t,0,0);c.restore()
}
export const sans='bold Arial, sans-serif',mono='bold "Courier New", monospace'
export function text(t,x,y,size,color=ivory,align='left',edge=0){label(t,x,y,size,color,align,edge,sans)}
export function track(t,x,y,size,gap,color=ivory,edge=0){let a=[...t],w=size*.71+gap;for(let j=0;j<a.length;j++)text(a[j],x+(j-a.length/2+.5)*w,y,size,color,'center',edge)}
export function slash(s,x,y,w,h,d=12,k,l){poly(s,[x+d,y,x+w+d,y,x+w,y+h,x,y+h],k,l)}
export function spark(x,y,r,color=ivory){poly(color,[x-r,y,x-r*.09,y-r*.09,x,y-r*1.36,x+r*.09,y-r*.09,x+r,y,x+r*.09,y+r*.09,x,y+r*1.36,x-r*.09,y+r*.09])}
const paintings={}
function paint(key){
 const cs=canvas(1920,1080),g=cs.getContext('2d'),rand=seed(5296),R=n=>rand()*n
 g.scale(1.5,1.5)
 let title=key==='title',air=key==='air'||key==='sea',day=key==='day'
 let h=key==='sea'?376:air?637:day?478:title?518:474,sx=title?534:661
 const f=(...a)=>fill(...a,g),o=(s,x,y,w,h)=>oval(s,x,y,w,h,null,0,g),p=(s,a)=>poly(s,a,null,0,g),ln=(s,w,a)=>line(s,w,a,g)
 f(grad(0,h,day?['#12388a','#237ac3','#69c4eb','#a2f0ed','#ffe8be']:['#23255e','#684780','#c9677c','#ff8156','#ffb544','#fff2a2'],g),0,0,1280,720)
 if(!day){
  glow(sx,h-86,412,'#fffa61cc','#ff5d1200',g)
  glow(sx,h-86,177,'#fffeddff','#ffdf5900',g)
  o('#ffface',sx,h-86,74,74)
 }
 function bank(x,y,w,b){
  let high=y<h*.43,cols=day?['#faffee','#d9f7fa','#9acbea','#749acc']:high?['#ffad82','#d8757c','#894779','#48356b']:['#fff098','#ffab52','#f4764e','#af4961']
  let lumps=[]
  for(let i=0;i<23;i++){
   let u=rand(),a=Math.sin(u*pi),r=(.12+rand()*.23)*a+.045
   lumps.push([x+w*u,y-a*R(b)*.64,r*(b+w*.14),b*r])
  }
  for(let j=0;j<4;j++){
   for(let [a,q,r,t] of lumps){
    let u=a-j*b*.059,v=q+j*b*.087
    o(cols[j],u,v,r,t)
    for(let l=0;l<13;l++){let th=R(pi*2)
     o(cols[j],u+Math.cos(th)*r*.92,v+Math.sin(th)*t*.89,r*(.05+R(.24)),t*(.07+R(.18)))}
   }
  }
  for(let i=0;i<50;i++){let a=x+R(w*1.2),q=y+R(b*.54)-b*.17,r=w*(.04+R(.44))
   p(cols[i%4]+(i%3?'99':'55'),[a-r,q,a+r*.68,q-1-R(3),a+r,q,a,q+R(4)])}
 }
 for(let i=0;i<25;i++)bank(R(1740)-340,R(h*.81),84+R(332),6+R(29))
 bank(-293,h*.38,541,169);bank(758,h*.29,759,194)
 bank(-244,h*.74,591,109);bank(730,h*.78,506,107);bank(995,h*.65,606,184)
 for(let i=0;i<110;i++){let x=R(1400),y=h*(.4+R(.55)),w=R(316)
  p((day?'#fffde5':'#ffce75')+'87',[x-w,y,x,y-R(3),x+w*.6,y-1,x-w*.3,y+R(3)])}
 if(!day)for(let j=0;j<5;j++){let y=h-67+j*9;f('#ffb34499',sx-111,y,202+R(63),1+j*.6)}
 f(grad(h,720,day?['#a6ecff','#3985c2','#144391']:['#ff994c','#bd5367','#51426d','#232446'],g),0,h,1280,720-h)
 for(let i=0;i<1800;i++){
  let y=R(720-h),x=R(1280),w=R(60)
  f(Math.abs(x-sx)<R(44+y)?'#ffed90bb':i%2?'#ffd7aa55':'#28275744',x,y+h,w,.2+R(1.7))
 }
 for(let k=0;k<3;k++){
  let a=[-5,h],v=0
  for(let x=-5;x<=1290;x+=3){v=clamp(v+R(6)-3,-12,12);a.push(x,h-(.1+.9*Math.abs(Math.sin((x-sx)*.0034)))*(101-k*36+18*Math.sin(x*.023+k*5)+16*Math.sin(x*.012))+v)}
  a.push(1290,h)
  p((day?['#809dc8','#4a7ea3','#395c80']:['#e17559','#a55161','#68385a'])[k],a)
 }
 if(!air){
  for(let k=0;k<4;k++){
   let y=h+12+k*38
   let col=(day?['#657da8','#4e6287','#253d64','#192941']:['#9f5261','#693955','#392443','#181831'])[k]
   for(let x=-30;x<1290;){
    let w=6+R(14+k*10),b=8+R(25+k*18)*(1+Math.sin(x*.014)*.37)
    if(Math.abs(x-sx)<105+k*65&&k<3){x+=w;continue}
    if(rand()<.1)b*=1.65
    f(col,x,y-b,w,b+26);f(col,x+w*.2,y-b-6,w*.36,6)
    f(day?'#95a7bc':'#ff9461',x+(x<sx?w-3:0),y-b,3,b)
    for(let i=0;i<3;i++){let u=x+R(w);f(col,u,y-b-R(17),1,19)}
    for(let j=3;j<b;j+=5)for(let l=4;l<w-4;l+=5)if(rand()<.43)f(day?'#c2e6f575':rand()<.4?'#ffaf5c':'#ed766476',x+l,y-b+j,2.6,1.7)
    x+=w
   }
  }
  f(day?'#152340':'#17132b',0,h+151,1280,240)
  function tower(x,y,s){
   g.save();g.translate(x,y);g.scale(s,s)
   const a='#171225'
   for(let i of [-1,1]){
    ln(a,4,[i*37,28,i*13,-103,i*5,-168,0,-221])
    for(let j=0;j<3;j++){
     let v=-160+j*29,r=34+j*7
     ln(a,3,[0,v-9,i*r,v,0,v,i*r,v+7]);ln(a,1,[i*r,v,i*r,v+15])
     g.beginPath();g.moveTo(i*r,v+15);g.quadraticCurveTo(i*277,v+154,i*629,v+36);g.lineWidth=1.2;g.strokeStyle=a;g.stroke()
    }
   }
   for(let i=0;i<10;i++){let w=32-i*3,y=-i*18;ln(a,2,[-w,y,w-3,y-18,3-w,y-18,w,y])}
   g.restore()
  }
  tower(76,h+136,1.14);tower(1122,h+162,1.34);tower(350,h+139,.51)
 }
 return cs
}
export function backdrop(key,y=0){c.drawImage(paintings[key]??=paint(key),0,y,1280,720)}
const noise=canvas(640,360),nc=noise.getContext('2d'),ni=nc.createImageData(640,360)
for(let j=0;j<ni.data.length;j+=4){let b=Math.random()>.5?255:0;ni.data[j]=ni.data[j+1]=ni.data[j+2]=b;ni.data[j+3]=Math.random()*17}
nc.putImageData(ni,0,0)
export function film(t){
 c.save();if((t*12|0)%2){c.translate(1280,0);c.scale(-1,1)}
 c.drawImage(noise,0,0,1280,720);c.restore()
 let v=c.createRadialGradient(640,360,335,640,360,804);v.addColorStop(0,'#100d2800');v.addColorStop(1,'#1007246e');fill(v)
}
export function logo(t){
 c.save();c.translate(54,219);c.rotate(-.1);c.transform(1,0,-.227,1,0,0);c.scale(.855,1.06)
 let glyphs=[
 [0,-18,50,-7,71,94,94,0,136,0,92,152,43,152],
 [126,0,172,0,191,56,212,0,257,0,210,95,210,152,169,152,169,95],
 [250,0,339,0,364,20,364,62,346,74,365,86,365,132,340,152,250,152],
 [375,0,477,0,477,33,417,33,417,58,469,58,469,91,417,91,417,119,479,119,479,152,375,152],
 [487,0,580,0,602,21,602,72,581,90,616,152,568,152,538,96,528,96,528,152,487,152],
 [626,-30,789,-48,775,3,670,10,666,39,684,28,755,28,781,53,771,137,733,172,622,172,595,141,600,106,658,106,658,125,706,125,715,118,721,78,715,71,673,71,658,86,611,86]]
 let l=grad(-6,152,['#fffde1','#ffea59','#ffb20b','#ff6d13','#f43819']),s=grad(-32,170,['#ffed86','#ff8033','#ff3e1f','#dd1633','#a70d2e'])
 c.lineJoin='round'
 for(let a=0;a<glyphs.length;a++){
  let pts=glyphs[a]
  c.beginPath();c.moveTo(pts[0],pts[1]);for(let j=2;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);c.closePath()
  if(a===2||a===4){c.beginPath()
   let loop=v=>{c.moveTo(v[0],v[1]);for(let j=2;j<v.length;j+=2)c.lineTo(v[j],v[j+1]);c.closePath()}
   if(a===2){loop(pts.slice(0,18));loop([290,30,290,60,320,60,324,55,324,37,317,30]);loop([290,91,290,121,318,121,325,115,325,96,318,91])}
   else{loop(pts.slice(0,22));loop([528,32,528,65,553,65,561,59,561,38,554,32])}
  }
  c.lineWidth=23;c.strokeStyle=ink;c.stroke();c.lineWidth=14;c.strokeStyle=ivory;c.stroke();c.lineWidth=7;c.strokeStyle=ink;c.stroke();c.fillStyle=a===5?s:l;c.fill('evenodd')
 }
 c.restore()
}

// The Kuro Bay ferry, seen from the cockpit.
export function ferry(t,home){
 backdrop('sea')
 const r=seed(756),{sin}=Math
 for(let j=0;j<159;j++){
  let x=r()*1340-30,y=380+r()*126,d=3+r()*73
  poly('#ffdc7c77',[x-d,y,x,y-1.7,x+d,y,x,y+1.3])
 }
 for(let j=0;j<9;j++){
  let x=(320+r()*860+t*31)%1340,y=88+r()*159,w=r()*16+6,h=sin(t*6+j)*w*.5
  line(ink,2,[x-w,y-h,x-w*.31,y-5,x,y,x+w*.45,y-3,x+w,y-h])
 }
 c.save()
 c.translate((home?636:542)+Math.sin(t*.28)*76,435+3*Math.sin(t*2.7))
 c.rotate(-.025+.009*Math.sin(t*3));c.scale(home?1.14:.92,home?1.14:.92)
 const wall='#ffe0a2',shadow='#ad5b52',k='#21203a'
 // Wake and reflections
 for(let j=0;j<71;j++){
  let x=282-r()*782,y=r()*49,w=r()*104
  let u=x+12*sin(t*4+j)
  poly(x<-211?'#fff5bb9e':'#531e4088',[u-w,y,u,y-3,u+w,y+2])
 }
 line(k,4,[42,-113,42,-213]);line(k,3,[11,-178,74,-178]);line(k,1,[-153,-92,42,-210,210,-75])
 poly(red,[42,-211,17,-215,-3,-208,-21,-213,-17,-190,8,-187,27,-193,42,-188],k,3)
 poly(wall,[25,-193,11,-207,6,-205,19,-191])
 poly(red,[-123,-83,-139,-157,-80,-157,-58,-81],k,4)
 poly(k,[-139,-157,-80,-157,-74,-135,-133,-135])
 fill(wall,-29,-137,150,45);fill(shadow,-29,-137,29,45)
 poly(k,[-38,-145,142,-145,133,-135,-36,-135])
 for(let j=0;j<6;j++)fill('#463752',5+19*j,-129,14,15)
 poly(wall,[-209,-102,158,-102,179,-52,-207,-52],k,4)
 fill(shadow,-207,-100,46,49)
 for(let j=0;j<17;j++)fill(k,-156+18*j,-94,13,22)
 line(k,4,[-219,-105,176,-105])
 for(let j=0;j<34;j++){
  let x=-203+j*12.47,y=-76-r()*11,f=sin(t*5+j)
  oval(k,x,y,4.5);fill(k,x-5,y+4,10,21)
  line(k,2.6,[x-6,y+14,x+1,y+6,x+5,y+3,x+5+f*6,y-8])
 }
 for(let j=0;j<28;j++)line(k,1.5,[-213+16*j,-50,-213+16*j,-76])
 line(k,2,[-211,-76,216,-76])
 poly(wall,[-233,-66,163,-66,287,-84,241,-33,-224,-33],k,4)
 poly(k,[-226,-44,162,-44,270,-66,215,2,-209,2])
 poly(red,[-219,-12,230,-12,209,3,-209,3])
 for(let j=0;j<18;j++)oval(k,-199+j*20,-55,4)
 text('KURO',97,-21,15,ivory,'center')
 for(let j=0;j<55;j++){
  let x=-275+r()*529,w=r()*46,y=6+r()*5
  poly(ivory,[x-w,y,x,y-4-5*sin(t*5+j),x+w,y+1])
 }
 c.restore()
 for(let j=0;j<23;j++)spark(393+r()*511,455+r()*58,Math.max(0,9*sin(j+4*t)))
}
