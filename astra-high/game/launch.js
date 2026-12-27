import {camera,render,group,rod,box,clamp,project,mix,pi} from './render.js'
import {c,fill,poly,oval,glow,line,ink,ivory,yellow,red,grad,label,text,spark,backdrop} from './art.js'
import {phase,reticle,rays,flash,gauge,keys,mouse,prompt} from './ui.js'
import {scene,hero,jet,canopy,man,torso,limbs,G,enter,show,ease,eyes,shine,cue} from './world.js'
import {sfx,speak} from './audio.js'
const {sin,cos,abs}=Math,teal='#57ffec'
let tunnel=group(scene),pad=group(scene),towers=group(scene)
for(let k=0;k<16;k++){
 let a=k*pi/8,u=group(tunnel,0,4,0);u.rotation.z=a
 let v=group(tunnel,0,4,0);v.rotation.z=a;v.name='wall'
 box(v,k%2?'dark':'metal',0,-6.35,-39,2.62,.12,90)
 if(k%4===2||k===0)box(v,'sky',0,-6.24,-39,.29,.14,90)
 for(let j=0;j<10;j++){
  box(u,'ink',0,-6.09,-j*10,2.59,.32,.61)
  if(k%2===1)box(u,j%2?'sun':'jade',0,-5.91,-j*10,1.62,.103,.635)
 }
}
for(let j=-16;j<10;j++)box(pad,'dark',0,-1,j*2,39,.49,2)
for(let i of [-1,1]){
 for(let j=-16;j<10;j++)box(pad,'gold',i*4,-.74,j*2,.32,.08,2)
 for(let j=-3;j<5;j++){
  box(pad,'metal',i*7,4,j*5,.775,14,1)
  box(pad,'sun',i*6.565,3,j*5,.26,4.5,.372)
  box(pad,'white',i*2.25,-.74,j*5,.21,.081,2.51)
 }
 for(let j=0;j<11;j++){
  let z=-j*22
  box(towers,'metal',i*15,-11,z,2.5,17,3.3)
  box(towers,'red',i*15,-2,z,2.6,2.2,3.43)
  box(towers,'ink',i*15,-.63,z,2.67,.62,3.54)
  rod(towers,'metal',[i*15,-.42,z],[i*15,4,z],.224,.104)
  box(towers,'pink',i*15,4,z,.45,.65,.45)
 }
}
const slide=[0,-1,0,1,1,-1,0,1,0,-1,1,0],flight=[[0,0],[-5,1],[-6,-3],[0,-2],[6,1.7],[2,3],[-4,2.4],[-6,-2],[0,0],[5,-2],[6,2.5],[0,0]]
let dragging=false
export function moveStart(){dragging=true}
export function launchKey(){
 let {stage,t}=G
 if(stage==='align'&&G.lock>=1){
  enter('dock');sfx('jet')
 }
 if(stage==='ignition'&&!G.grade&&t>.22){
  let p=power(t);G.hit=p;reward(abs(p-.65)<.151,5)
 }
}
function reward(ok,en){
 G.grade=ok?1:-1;G.flash=G.t
 if(ok){G.en+=en;G.good++;sfx('coin')}else sfx('bad')
}
const power=t=>.5-.5*cos(t*3.425)
function steering(dt,fly){
 let a=(...k)=>k.some(v=>keys.has(v))?1:0
 let x=a('ArrowRight','KeyD')-a('ArrowLeft','KeyA'),y=a('ArrowUp','KeyW')-a('ArrowDown','KeyS')
 if(!mouse.down)dragging=false
 let u=fly?8:3.96,v=4.35
 if(mouse.down&&dragging){
  x=clamp(((mouse.x-640)/(fly?50:81)-G.x)*1.52,-1,1)
  y=clamp(((360-mouse.y)/54-G.y)*1.8,-1,1)
 }
 let vel=fly?10:6
 G.dx=mix(G.dx,x*vel,1-Math.exp(-dt*15));G.dy=mix(G.dy,y*8,1-Math.exp(-dt*15))
 G.x=clamp(G.x+G.dx*dt,-u,u)
 if(fly)G.y=clamp(G.y+G.dy*dt,-v,v)
}
export function launchTick(dt,old){
 let {t,stage,ring}=G
 if(stage==='slide'||stage==='flight'){
  let fly=stage==='flight';steering(dt,fly)
  let at=fly?3+ring*2.08:2.36+ring*1.39
  if(ring<12&&t>=at){
   let dist=fly?Math.hypot(G.x-flight[ring][0],G.y-flight[ring][1]):abs(G.x-slide[ring]*3)
   reward(dist<(fly?2.14:1.32),fly?3:2)
   G.ring++
  }
  if(!fly&&t>18.31){enter('seat',{from:G.x});sfx('whoosh')}
  if(fly&&t>26.07){enter('align',{lock:0});sfx('charge')}
 }else if(stage==='align'){
  steering(dt,true)
  let stable=Math.hypot(G.x,G.y)<1.39
  if(stable&&G.lock<1&&G.lock+dt>=1)sfx('go')
  G.lock=stable?Math.min(1,G.lock+dt):0
 }else if(stage==='seat'){
  cue(old,2.14,'lock');cue(old,3.49,'lock')
  if(t>4.4)enter('ignition',{count:0})
 }else if(stage==='ignition'){
  if(G.grade&&t>G.flash+.78){
   if(G.count===2){enter('takeoff',{x:0,y:0,dx:0,dy:0});sfx('jet')}
   else enter('ignition',{count:G.count+1})
  }
 }else if(stage==='takeoff'){
  cue(old,1.36,'whoosh')
  if(t>3.45){enter('flight');eyes(false)}
 }else if(stage==='dock'){
  cue(old,2.69,'lock');cue(old,3.61,'charge');cue(old,5.04,'go');cue(old,6.51,'blast')
  if(old<4.17&&t>=4.17)speak('ヴァイバー、ファイブ！','Vyber Five!')
  if(t>9.15)enter('challenge')
 }
}
function gates(fly){
 let {t,ring,x,y,grade,flash:time}=G,at=fly?3+ring*2.08:2.36+ring*1.39
 let target=fly?flight[ring]:[slide[ring]*3,0]
 for(let j=Math.min(11,ring+2);j>=ring;j--){
  let [u,v]=fly?flight[j]:[slide[j]*3,0],s=at-t+(j-ring)*(fly?2.08:1.39)
  let [a,b,k]=project(null,u,fly?v:-.67+u*u*.089,-s*(fly?13:12))
  let d=k*(fly?2.16:1.31),col=j===ring?yellow:teal
  reticle(a,b,d,col,t*1.7,j===ring)
  if(j===ring){
   glow(a,b,d,'#ffda354d','#ffd73300')
   if(s>.19){
    c.save();c.translate(a,b);c.scale(d/90,d/90)
    poly(yellow,[-19,5,9,-41,2,-10,23,-10,-12,42,-4,5],ink,4);c.restore()
   }
  }
 }
 if(ring<12){
  let [u,v]=target,ok=Math.hypot(x-u,fly?y-v:0)<(fly?2.14:1.32)
  if(fly){
   let [a,b,k]=project(null,u,v,0);reticle(a,b,2.14*k,ok?teal:'#ffedab99',0)
   line(ok?teal:ivory,2,[a-9,b,a+9,b]);line(ok?teal:ivory,2,[a,b-9,a,b+9])
  }
 }
 if(t-time<.63){
  let ok=grade===1
  label(ok?(fly&&ring===12?'LOCKED!':'CHARGED!'):'MISSED',640,224-41*(t-time),51,ok?teal:'#ff8462','center',9,undefined,.14)
  flash(t-time,ok?'#ffec7188':'#ff142455',.21)
 }
}
function flames(size,t){
 for(let i of [-1,1]){
  let [x,y,k]=project(jet,i*.985,0,2.31),[a,b]=project(jet,i*.985,0,3.51+size*(1.2+sin(t*49)*.41))
  if(k<=0)continue
  glow(x,y,k*.937,'#fffdb6','#ff650400')
  let d=Math.atan2(b-y,a-x),s=Math.hypot(x-a,y-b)
  c.save();c.translate(x,y);c.rotate(d)
  for(let j=0;j<3;j++){
   let w=k*(.35-j*.081)
   poly(['#ff4c1d','#ffca14','#ffffdc'][j],[0,-w,s*(1-j*.19),0,0,w,-w*.39,0]);oval(j===2?ivory:'#ffe453',0,0,w*.7,w*.83)
  }c.restore()
 }
}
function slidePose(t){
 let {x,dx}=G
 man.position.set(x,-.893+x*x*.09,0);man.rotation.set(0,0,x*.16-dx*.014)
 torso.rotation.x=.61;torso.rotation.z=sin(t*7)*.074
 for(let {leg,arm,i} of limbs){
  leg.rotation.set(1.529+i*.067*sin(t*6),-i*.16,0);arm.rotation.set(-.43,0,i*(.973+sin(t*9)*.14))
 }
}
function hangar(t){
 fill(grad(0,720,['#14142e','#253471','#71ddfa','#182452']))
 for(let i=0;i<16;i++)fill('#0c123e99',0,38*i,1280,7)
}
export function launchDraw(){
 let {stage,t,x,y,dx,dy,grade,ring,en}=G
 if(stage==='slide'){
  show(man,tunnel);fill('#fffdd0');tunnel.position.z=(t*12)%10;for(let v of tunnel.children)if(v.name==='wall')v.position.z=-tunnel.position.z
  slidePose(t)
  camera([x*.53,2.5,8.35],[x*.39,.41,-6],58,640,344,x*.053)
  render(c,scene);rays(t,640,306,.38);gates(false)
  phase(1,'LAUNCH CHUTE',t,t/18.31,en)
  prompt('SLIDE THROUGH THE RINGS','←   →   Steer left or right    /    Drag to steer')
 }else if(stage==='seat'){
  hangar(t);show(jet,man,pad)
  let v=ease(t/2.16),u=ease((t-2.49)/.96)
  man.scale.setScalar(.43);man.rotation.set(0,0,0);man.position.set(mix(-4,0,v),mix(3.51,.375,v)+sin(pi*v)*1.24,mix(3,-.36,v))
  torso.rotation.set(.14,0,0);canopy.rotation.x=1.31*(1-u)
  for(let {leg,arm,i} of limbs){leg.rotation.set(1.3,0,0);arm.rotation.set(.86,0,i*(1-v))}
  man.visible=t<3.29
  if(t<2.04)camera([-5.1,3.45,-5.64],[-2*(1-v),man.position.y-.74,man.position.z],43)
  else camera([-3,2.2,-4.4],[0,.56,-.5],34)
  render(c,scene);flash(t-3.47);phase(2,'BOARD JET',t,t/4.4,en)
 }else if(stage==='ignition'||stage==='takeoff'){
  let go=stage==='takeoff';hangar(t);show(jet,pad)
  if(go){jet.position.z=-t*t*4.11;jet.position.y=.12*t*t;pad.position.z=jet.position.z%5}
  else jet.position.y=.08*sin(t*4)
  camera([go?-.74:5.24,go?2.4:2.67,go?8:7],[0,.07,0],go?53:44,640,go?411:341,go?0:-.13)
  render(c,scene);flames(go?1.8:.14,t)
  if(!go){
   phase(2,'JET IGNITION',t,G.count/3,en)
   gauge(t,grade?G.hit:power(t),.15,grade,'IGNITE  '+(G.count+1)+' / 3','SPACE   /   Tap as the needle hits gold')
   flash(t-G.flash,grade>0?ivory:'#d41d2c')
  }else{rays(t,640,355,.79);flash(3.46-t,ivory,.55)}
 }else if(stage==='align'){
  show(jet,hero.base);backdrop('sea')
  hero.base.scale.setScalar(2.68);hero.base.position.set(0,-32.02,-8)
  jet.scale.setScalar(.59);jet.position.set(x,y,0);jet.rotation.set(dy*.026,-dx*.022,-dx*.059)
  camera([x*.33,2.4+y*.44,12],[x*.3,y*.445,-4],57,640,319,-dx*.007)
  render(c,scene);flames(.24,t)
  let [a,b,k]=project(null,0,0,0),stable=Math.hypot(x,y)<1.39,done=G.lock===1
  let [u,v]=project(jet)
  if(!stable)line(ivory,2,[a,b,u,v])
  reticle(a,b,k*1.39,stable?teal:yellow,t,true)
  reticle(a,b,k*(2.7-1.31*G.lock),done?teal:ivory,-t*.4)
  phase(4,'HEAD DOCK',t,G.lock,en)
  prompt(done?'DOCK NOW!':stable?'HOLD POSITION':'CENTER THE JET',done?'SPACE   /   Tap to combine':'Steer into the target and hold for one second',stable)
 }else if(stage==='flight'){
  show(jet,towers,hero.base);backdrop('sea')
  towers.position.z=t*13%22;for(let o of towers.children)o.visible=o.position.z+towers.position.z<11
  hero.base.scale.setScalar(2.68);hero.base.position.set(0,-32.02,-(26.07-t)*13-8)
  jet.scale.setScalar(.62);jet.position.set(x,y,0);jet.rotation.set(dy*.026,-dx*.022,-dx*.059)
  camera([x*.33,2.4+y*.44,12],[x*.3,y*.445,-4],57,640,319,-dx*.007)
  render(c,scene);flames(.86,t);rays(t,640,285,.21)
  gates(true);phase(3,ring<11?'INTERCEPT':'DOCKING',t,t/26.07,en)
  prompt(ring<11?'FLY THROUGH THE RINGS':'ALIGN WITH THE CROWN','Arrow keys   /   WASD   /   Drag to fly')
  flash(t)
 }else{
  backdrop('air');show(jet,hero.base)
  let q=ease(t/2.69),v=ease((t-5.98)/2.69)
  hero.base.rotation.y=t<3.61?0:-.35*v;hero.chest.rotation.set(0,0,0);hero.head.rotation.set(.136*(1-v),-.09*v,0)
  jet.scale.setScalar(.326);jet.position.set(x*.362*(1-q),mix(11.9+y*.3,11.24,q)+sin(q*pi)*1.47,mix(7.92,.165,q))
  eyes(t>=5.04)
  if(t<1.48)camera([5.21,13,6.35],[0,12.14,jet.position.z-.94],46,640,381,-.16)
  else if(t<3.61)camera([-4.21,12.66,2.11],[0,11.85,1.28],42)
  else if(t<6.51)camera([-.33,10,3.51+(t-3.61)*.17],[0,10.13,0],32,640,360,.09)
  else{
   camera([-.42,4.1,9.7+v*9],[0,6.68,0],44,640,360,.037)
   for(let {a,i,elbow} of hero.arms){a.rotation.set(.071,0,i*(.44+(1-v)*.88));elbow.rotation.x=-1.33+v*.841}
   rays(t,640,359,.76)
  }
  render(c,scene,t>3.61&&t<6.51)
  if(t<2.44)flames(.44,t)
  if(t>5.04&&t<6.51){glow(640,326,538,'#fff665a0','#ffcf0700');fill('#ffffaaa1',0,315,1280,5)}
  for(let at of [2.69,5.04,6.51])flash(t-at)
  if(t>6.6){shine(hero,t,2);label('VYBER  5',644,653,103,yellow,'center',14,undefined,.17)}
 }
}
