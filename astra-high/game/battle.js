import {pi,clamp,mix,group,plate,rod,box,camera,project,render} from './render.js'
import {c,fill,poly,oval,glow,line,ink,ivory,yellow,red,grad,label,text,track,spark,slash,seed,backdrop,mono} from './art.js'
import {button,rays,flash,gauge,burst,reticle} from './ui.js'
import {G,enter,ease,scene,hero,foe,show,shine,cue} from './world.js'
import {sfx,speak,music} from './audio.js'
import {pilot} from './pilot.js'
const {sin,cos,abs,min,max}=Math,aqua='#66f9e7',salmon='#ff6542',maxHP=4200,maxBoss=19500
export const arsenal=[
 ['ROCKET FIST','ロケット、フィスト！',1080,-20,'Detach a fist and fire it like a shell. Restores energy.'],
 ['SOLAR SABER','ソーラー、セイバー！',1590,18,'Draw a blade of sunlight and cut through armor.'],
 ['VOLT CANNON','ボルト、キャノン！',2010,36,'Fire a particle beam straight from the core.'],
 ['VYBER NOVA','ヴァイバー、ノヴァー！',4210,0,'Spend 100 spirit to unleash the power of all five stars.']
]
const guards=[
 ['GUARD','Easy','Reduce damage by 55% or 85% on perfect timing. Gain 15 energy.'],
 ['EVADE','Normal','Sidestep the attack to avoid all damage. A miss takes the full hit.'],
 ['COUNTER','Hard','Return 900 damage and halve the hit. A miss takes the full hit.']
]
const enemyMoves=[['TITAN CLAW',710],['DEATH RAY',840],['HELL STORM',980]]
const sword=group(hero.arms[0].fist,0,-2.36,.168)
rod(sword,'gold',[-.74,0,0],[.74,0,0],.16)
rod(sword,'red',[0,0,-1.18],[0,0,.29],.138)
sword.rotation.x=-pi/2
plate(sword,'gold',[[-.42,0,.107],[-.243,4.656,.107],[0,5.714,.107],[.254,4.614,.107],[.42,0,.107]],.216)
plate(sword,'glow',[[-.224,.088,.127],[0,5.524,.127],[.224,.088,.127]],.034)
sword.visible=false
export function initFight(){
 Object.assign(G,{hp:maxHP,boss:maxBoss,en:min(100,25+G.en),sp:0,turn:1,rage:false,perfect:0,sel:0,damage:0,attack:0,response:0})
 G.startEn=G.en;foe.core.tint='pink';music(1);menu()
}
function menu(){
 if(G.boss<=0){enter('destroy');sfx('blast');return}
 if(G.hp<=0){enter('defeat');sfx('bad');music(3);return}
 if(G.boss<=maxBoss*.52&&!G.rage){G.rage=true;enter('crisis');music(2);sfx('alarm');return}
 enter('command',{sel:0,weak:[0,1,2,0,2,1][(G.turn-1)%6]})
}
export function resumeFight(){menu()}
const available=i=>i===3?G.sp>=100:arsenal[i][3]<=G.en
export function select(i){
 if(G.stage!=='command'&&G.stage!=='reply')return
 let attack=G.stage==='command'
 G.sel=i
 if(attack&&!available(i)){sfx('bad');G.flash=G.t;return}
 if(attack){
  G.en=clamp(G.en-arsenal[i][3],0,100)
  if(i===3)G.sp=0
  enter('strike',{attack:i,damage:0})
  sfx('whoosh');speak(arsenal[i][1],arsenal[i][0]+'!')
 }else{
  enter('defend',{response:i,damage:0});sfx('lock')
 }
}
export function combatKey(code,ok){
 if(['strike','defend'].includes(G.stage)){
  let [p,w,st]=timing()
  if(ok&&G.t>=st-.27&&!G.grade){
   G.grade=abs(p-.65)<w?1:-1;G.hit=p
   if(G.grade>0){G.perfect++;sfx('coin')}else sfx('bad')
  }
 }else{
  let n=G.stage==='command'?4:3
  if(ok)select(G.sel)
  else if(/^Digit[1-4]$/.test(code)&&+code[5]<=n)select(+code[5]-1)
  else if(/^Arrow|^Key[WASD]$/.test(code)){G.sel=(G.sel+(/Left|Up|KeyA|KeyW/.test(code)?n-1:1))%n;sfx('move')}
 }
}
function timing(){
 let a=G.stage==='strike',st=a?2.93:2.19,w=a?.119:[.204,.115,.084][G.response]
 return [clamp((G.t-st)/(a?1.67:1.68)),w,st]
}
export function battleTick(dt,old){
 let {stage,t,attack,response,weak,enemy}=G
 if(stage==='strike'||stage==='defend'){
  let a=stage==='strike',hit=a?6.37:5.58,fire=a?4.65:3.95
  cue(old,a?2.48:.56,'charge')
  if(old<fire&&t>=fire){
   if(!G.grade)G.grade=-1
   sfx((a?attack:enemy)===0?'whoosh':'beam')
  }
  if(old<hit&&t>=hit){
   let success=G.grade>0
   if(a){
    G.damage=Math.round(arsenal[attack][2]*(weak===attack?1.3:1)*(success?1.22:1))
    G.boss=max(0,G.boss-G.damage)
    if(attack!==3)G.sp=min(100,G.sp+16+(success?6:0)+(weak===attack?6:0))
   }else{
    let value=enemyMoves[enemy][1]*(G.rage?1.23:1)
    G.damage=Math.round(value*(success?[.15,0,.5][response]:[.45,1,1][response]))
    if(success&&response===2)G.boss=max(0,G.boss-900)
    if(!response)G.en=min(100,G.en+15)
    G.hp=max(0,G.hp-G.damage);G.sp=min(100,G.sp+7+(success?4:0))
   }
   sfx(!G.damage?'whoosh':'blast')
  }
  if(t>hit+2.48){
   if(a&&G.boss>0){enter('reply',{sel:0,enemy:[0,1,2,1,0,2,2][(G.turn-1)%7]});sfx('bad')}
   else{if(!a&&G.hp>0&&G.boss>0)G.turn++;menu()}
  }
 }else if(stage==='destroy'){
  cue(old,.92,'blast');cue(old,1.91,'blast');cue(old,2.93,'blast')
  if(t>5.8){music(3);enter('ending')}
 }
}
function bars(){
 let {turn,hp,boss,en,sp,rage}=G
 for(let i of [0,1]){
  c.save()
  if(i){c.translate(1280,0);c.scale(-1,1)}
  slash('#080d22eb',-44,18,474,79,22)
  slash(i?salmon:yellow,-10,18,43,79,22)
  slash('#532335',45,62,357,19,6)
  slash(i?'#ff4e35':aqua,45,62,357*(i?boss/maxBoss:hp/maxHP),19,6)
  for(let j=1;j<10;j++)slash('#0a092659',45+j*35.7,62,2,19,6)
  c.restore()
 }
 label('VYBER 5',61,54,34,ivory,'left',0,undefined,.12)
 label('GORADON',1212,54,34,ivory,'right',0,undefined,.12)
 text(hp+' / '+maxHP,401,51,19,ivory,'right');text(boss+' / '+maxBoss,876,51,19)
 slash(ink,-20,101,351,33,10)
 text('EN  '+en,55,124,18,aqua);text('SPIRIT  '+sp+'%',155,124,18,sp===100?yellow:ivory)
 if(rage){slash('#c71a36',1082,99,225,34,9);text('ENRAGED',1178,123,18,ivory,'center')}
 slash(ink,554,20,160,45,13)
 label('TURN  '+String(turn).padStart(2,'0'),640,53,28,yellow,'center',0,undefined,.1)
}
function commands(defend){
 let {sel,weak,enemy}=G,list=defend?guards:arsenal
 let w=defend?376:282
 fill(grad(450,720,['#05092300','#050923ba','#070d21']),0,450,1280,270)
 if(defend){
  let name=enemyMoves[enemy][0],d=Math.round(enemyMoves[enemy][1]*(G.rage?1.23:1))
  slash('#ac1530',380,444,510,45,16,ink,5)
  label(name+'    /    '+d+' DAMAGE',640,477,30,ivory,'center',0,undefined,.09)
 }else{
  slash(ink,481,456,301,43,14)
  label('WEAK TO',514,486,23,ivory);label(arsenal[weak][0],617,487,24,yellow,'left',0,undefined,.08)
 }
 for(let i=0;i<list.length;i++){
  let x=62+w*i,y=526-(sel===i?14:0),on=sel===i,ok=defend||available(i),a=on?ink:ok?ivory:'#9e9bad'
  let hover=button(x,y,w-1,108,()=>select(i))
  slash('#050922',x-3,y+7,w-10,100,22)
  slash(on?yellow:'#111a35',x,y,w-12,98,22,on?ivory:hover?yellow:'#677699',on?6:3)
  slash(on?red:ink,x+14,y+9,31,32,8)
  text(''+(i+1),x+33,y+32,19,ivory,'center')
  label(list[i][0],x+61,y+43,defend?37:30,a,'left',0,undefined,.115)
  if(defend)text(list[i][1]+' timing',x+60,y+77,18,a)
  else{
   let cost=i===3?'100 SP':i===0?'+20 EN':arsenal[i][3]+' EN'
   text(cost,x+24,y+77,17,on?ink:!ok?salmon:aqua)
   text(list[i][2]+' ATK',x+w-33,y+77,17,a,'right')
  }
 }
 let info=list[sel][defend?2:4]
 if(!defend&&!available(sel))info=sel===3?'Build spirit with attacks, counters and perfect timing.':'Low energy. Rocket Fist restores 20 EN. Guard restores 15 EN.'
 text(info,640,666,21,ivory,'center',3)
 text('←  →   Choose      /      ENTER   Confirm      /      Click a command',640,700,16,'#b9c8e7','center')
}
function road(){
 fill(grad(473,720,['#925665','#623748','#24192c']),0,473,1280,247)
 let r=seed(71)
 for(let i=0;i<177;i++){
  let x=r()*1280,y=r()*242+475,w=r()*94
  poly(i%2?'#391c32a3':'#ec836759',[x,y,x+w,y-2,x+w*.348,y+2])
 }
 for(let i=0;i<11;i++)line('#20162a77',2,[i*128,473,i*354-1130,720])
 for(let i of [-1,1])oval('#170f27af',640+i*308,505,195,24)
}
export function embers(t){
 let r=seed(946)
 for(let i=0;i<68;i++){
  let u=r()*1440,v=r()*860,w=r()*2.46+1,y=772-(v+t*(61+r()*105))%863,x=(u+t*43)%1440-80+sin(t*1.75+i)*33
  poly(i%3?'#ffd568b8':'#ff7138cf',[x-w,y,x+w*1.2,y-w*2.5,x,y+w])
 }
}
function battleScene(){
 show(hero.base,foe.base)
 hero.base.position.x=-8.7;foe.base.position.x=8.7
 hero.base.rotation.y=.87;foe.base.rotation.y=-.89
 foe.core.tint=G.rage?'glow':'pink'
 if(G.rage){foe.base.scale.setScalar(1.047);foe.body.rotation.x=.16}
 backdrop('battle')
 if(G.rage){
  fill(grad(0,550,['#671145ac','#fc381111']))
  let r=seed(Math.floor(G.time*7))
  for(let j=0;j<4;j++){
   let x=830+r()*304,y=60+r()*80
   for(let i=0;i<7;i++){
    let u=x+r()*54-27,v=y+43
    line('#ffad5e',2,[x,y,u,v]);x=u;y=v
   }
  }
 }
}
function duel(){
 let {time,t,stage}=G
 battleScene();road()
 camera([cos(time*.5)*1.59,4.73,35.8],[0,6.74,0],33.5,640,287)
 if(stage==='reply'){foe.arms[0].elbow.rotation.x=-1.96;foe.chest.rotation.y=-.126}
 render(c,scene);shine(hero,time);shine(foe,time,G.rage?2.1:1)
 embers(time);bars();commands(stage==='reply')
}
function cutin(){
 let {t,attack:i}=G,p=ease(t/.34),s=1.26+p*.44+t*.064
 fill(grad(0,720,i===2?['#130e55','#2bdffc','#2334af']:['#410c45','#f52e20','#ffbf16']))
 let r=seed(t*19|0)
 for(let j=0;j<143;j++){
  let x=r()*1810,y=r()*905-104
  poly(j%3?'#ffedaa8a':'#421532aa',[x,y,x-1166,y+164,x-433,y+47-r()*7])
 }
 rays(t,642,300,.77)
 c.save();c.translate(615,257);c.rotate(-.124);c.scale(p*.13+1,1)
 pilot(-73,36,s,t,true,true);c.restore()
 poly(ink,[0,0,1280,0,0,81]);poly(ink,[0,720,1280,584,1280,720])
 c.save();c.translate(647+550*(1-ease((t-.14)/.28)),606);c.rotate(-.092)
 label(arsenal[i][0]+'!',0,7,130,red,'center',26,undefined,.16)
 label(arsenal[i][0]+'!',0,-7,130,yellow,'center',12,undefined,.16)
 c.restore();flash(t)
}
function beam(x,y,u,v,t,color,size){
 c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
 let d=Math.hypot(x-u,y-v),w=size*(1+.12*cos(t*51))
 for(let i=0;i<3;i++){
  let a=[color+'66',color,ivory][i]
  poly(a,[0,-w*.7,d,-w,d,w,0,w*.7]);oval(a,0,0,w*.77,w*.72);w*=.678
 }
 c.restore();glow(x,y,size*2.51,ivory,color+'00');spark(u,v,size*2.41)
}
function slashFX(x,y,t,clr,count=1){
 for(let i=0;i<count;i++){
  c.save();c.translate(x+i*55,y);c.rotate(-.91)
  let d=clamp(t*3),w=1-clamp(t-.56)
  poly(clr,[-609,-200,-75,0,759*d,-166,546*d,7,0,128*w,-225,54]);poly(ivory,[-414,-115,0,34,799*d,-193,0,91*w]);c.restore()
 }
}
function windup(a,i,t,m){
 let u=ease(t/1.257)
 if(a){
  let {a:arm,elbow}=m.arms[0]
  if(i===0){arm.rotation.set(-.34-u*.956,.22,-.49);elbow.rotation.x=-.37-u*.126}
  if(i===1){arm.rotation.set(-.69-u*.53,.13,-.72);elbow.rotation.x=-.47;sword.visible=true;sword.rotation.x=1.25+u*.5;sword.scale.y=.09+u*.91}
  if(i>=2)for(let {a:b,elbow,i:q} of m.arms){
   b.rotation.set(.26+u*.55,0,q*(.46+u*.65));elbow.rotation.x=-1.1
  }
 }else{
  if(i===0){m.arms[1].a.rotation.set(.39,0,1.62*u+.361);m.arms[1].elbow.rotation.x=-.443}
  if(i===2)for(let {a:b,i:q,elbow} of m.arms){b.rotation.z=q*(1+u*1.6);elbow.rotation.x=-.54}
 }
}
function choreography(a){
 let {attack,enemy,response,t,grade,time}=G,i=a?attack:enemy,fire=a?4.65:3.95,hit=a?6.37:5.58,z=t-fire,h=t-hit
 let dir=a?1:-1,m=a?hero:foe,n=a?foe:hero,fast=z/(hit-fire),finish=!a&&grade>0,evade=finish&&response===1
 let who=a?arsenal[i][0]:enemyMoves[i][0]
 if(a&&t<2.49){cutin();return}
 battleScene()
 if(z<0){
  n.base.visible=false;m.base.position.x=0;m.base.rotation.y=dir*.49
  windup(a,i,t-(a?2.49:0),m)
  let close=!a&&i===1,saber=a&&i===1
  if(saber)camera([-1.41,6.05,14.21],[0,8.62,0],42,762,372,-.14)
  else camera([0,close?9:6.1,(close?6.8:11.95)-ease((z+2)/2)*1.71],[0,close?10:8.36,0],43,640-dir*83,339,.121*dir)
  rays(t,640,376,.57)
  render(c,scene,true)
  let [x,y]=a&&i<2?project(hero.arms[0].fist,0,-2.6,0):close?project(foe.head,0,.26,1.45):project(m.core)
  let r=84+41*sin(t*37)+ease((z+2)/2)*103
  glow(x,y,r,ivory,a?'#12dbff00':'#ff365600');spark(x,y,r*.52)
  if(saber){
   let [x1,y1]=project(sword,0,.54,0),[x2,y2]=project(sword,0,5.68,0)
   beam(x1,y1,x2,y2,t,yellow,10);spark(x2,y2,59)
  }
  if(a&&i===3)for(let j=0;j<5;j++){
   let angle=t*2.52+j*1.257,d=210+34*sin(t*5)
   let u=x+cos(angle)*d,v=y+sin(angle)*d
   glow(u,v,91,'#ffcc23');spark(u,v,52)
  }
  if(!a){
   label(who+'!',642,128,80,salmon,'center',13,undefined,.15)
   if(t<1.76)label(guards[response][0]+' READY',640,638,50,ivory,'center',9,undefined,.12)
  }
  let [p,w,st]=timing()
  if(t>=st-.43)gauge(t,grade?G.hit:p,w,grade,a?'POWER BOOST':guards[response][0],'SPACE   /   Tap once in the gold zone')
  flash(t-(a?2.49:0))
  return
 }
 let run=ease((fast-.03)/.94),melee=i===Number(a),fist=a&&i===0
 let mx=dir*(-8.7+(melee?11.74*run:0))
 m.base.position.x=mx;m.base.rotation.y=dir*1.4;m.chest.rotation.y=dir*.05
 let d=evade?sin(clamp((h+.62)/2.67)*pi):0
 n.base.position.set((8.7+ease(h/.56)*2.11)*dir,3.72*d,-d*6)
 if(!a){
  if(!response||response===2){
   for(let {a:b,i:q,elbow} of n.arms){
    b.rotation.set(-.675,-q*.696,q*.41);elbow.rotation.set(-1.791,0,-q*.308)
   }
  }else if(evade)n.body.rotation.x=.55*d
 }
 if(h>0&&!evade){
  n.body.rotation.x-=sin(clamp(h/2)*pi)*.371
  n.chest.rotation.z=dir*sin(h*19)*.092*clamp(1-h)
 }
 windup(a,i,2,m)
 if(fist){
  let {a:b,elbow,fist:f}=m.arms[0];b.rotation.set(-pi/2,0,0);elbow.rotation.set(0,0,0)
  f.position.y=-14.52*ease(fast)*clamp(1-h/1.67)
 }else if(melee){
  let b=m.arms[a?0:1],swing=ease((fast-.545)/.54)
  b.a.rotation.set(mix(a?-1.961:-2.85,-1.009,swing),0,-.413*dir);b.elbow.rotation.x=-.216
  if(a)sword.rotation.x=1.682+swing*1.419
 }else if(a&&i===3){m.base.position.y=sin(run*pi)*5;m.chest.rotation.x=.22}
 let q=ease((fast-.33)/.72),shake=h>0?clamp(1-h/.59):0
 camera([dir*mix(-1,8.6,q),mix(4,7,q),mix(27,12,q)],[dir*mix(.3,8.6,q),7.64,0],39,640+sin(h*119)*shake*23,360+cos(h*66)*shake*21,-dir*.084)
 if(fast<.67){
  c.save();c.globalAlpha=clamp((.67-fast)*5)
  for(let robot of [hero,foe]){
   let [x,y,k]=project(null,robot.base.position.x,0,0)
   oval('#130f26af',x,y,k*3.5,k*.59)
  }
  c.restore()
 }
 rays(t,620,360,.54);render(c,scene)
 if(a&&i===1){
  let [x1,y1]=project(sword,0,.39,0),[x2,y2]=project(sword,0,5.55,0)
  beam(x1,y1,x2,y2,t,yellow,12)
 }
 let [ex,ey]=project(null,8.7*dir,8.269,0)
 if(h<.71){
  if(fist){
   let [x,y,k]=project(m.arms[0].fist)
   if(h<0){poly('#ff6114',[x,y-k*.51,x-6*k,y,x,y+k*.51]);poly(ivory,[x,y-k*.33,x-4*k,y,x,y+k*.33]);glow(x,y,k*1.4,'#fff690')}
  }else if(melee){if(h>-.22)slashFX(ex,ey,h+.22,a?yellow:salmon,a?1:3)}
  else{
   let [x,y]=a?project(m.core):project(m.head,0,.26,1.4),v=ease(fast)
   if(!a&&i===2){
    let r=seed(t*12|0)
    for(let j=-1;j<2;j++){
     let u=ex+j*144,b=-14
     for(let k=1;k<=10;k++){
      let a=u+130*(r()-.5),y=mix(-12,ey,k/10*v)
      beam(u,b,a,y,t,'#ab60ff',13);u=a;b=y
     }
    }
   }else{
    let u=mix(x,ex,v),b=mix(y,ey,v)
    beam(x,y,u,b,t,a?i===2?'#13d9ff':'#ff9712':'#f32154',i===3?117:43)
    if(i===3)for(let j of [-1,1])beam(u-313,b+219*j,u,b,t,'#ffc120',47)
   }
  }
 }
 if(h>=0){
  if(!evade)burst(ex,ey,h,a?(i===3?1.6:1.13):.752,a?i===2:!response)
  if(finish&&response===2){
   let [x,y]=project(n.core)
   beam(x,y,x+1310,y-117,t,aqua,51)
  }
  flash(h,ivory,.232)
  if(h>.21){
   let word=a?(G.weak===i?'WEAK POINT!':grade>0?'CRITICAL!':'HIT!'):evade?'EVADED!':finish&&response===2?'COUNTER!   −900':!response?'GUARDED!':'HIT!'
   label(word,640,237,61,yellow,'center',12,undefined,.135)
   label(G.damage?'−'+G.damage:'0',640,411,clamp(179+(h-.21)*-66,117,179),a?ivory:salmon,'center',20,undefined,.12)
   bars()
  }
 }else label(who,640,665,48,ivory,'center',10,undefined,.12)
}
export function battleDraw(){
 let {stage,t}=G;sword.visible=false
 if(stage==='strike'||stage==='defend')choreography(stage==='strike')
 else if(stage==='destroy'){
  battleScene();hero.base.visible=false;foe.base.position.x=0;foe.base.visible=t<3.02
  foe.body.rotation.x=-.258;foe.body.rotation.z=.15*sin(t*19)
  camera([0,3,13+t*3.52],[0,7,0],39,640,344,.13);render(c,scene)
  for(let j=0;j<10;j++)if(t>j*.381&&t<j*.381+1.78)burst(639+202*sin(j*4),388+145*cos(j*9),t-j*.381,.78+j*.14)
  flash(t-2.93,ivory,.85);flash(5.81-t,ivory,1.28)
 }else duel()
 sword.visible=false
}
