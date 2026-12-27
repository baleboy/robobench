import {camera,render,project,clamp} from './render.js'
import {c,ink,ivory,yellow,red,poly,fill,ferry,glow,line,grad,slash,label,text,track,spark,logo,film,backdrop} from './art.js'
import {buttons,mouse,keys,hot,button,action,tools,flash,burst} from './ui.js'
import {G,enter,show,ease,scene,hero,foe,shine,eyes} from './world.js'
import {start,music,mute,sfx} from './audio.js'
import {pilot} from './pilot.js'
import {launchKey,launchTick,launchDraw,moveStart} from './launch.js'
import {embers,combatKey,battleTick,battleDraw,initFight,resumeFight} from './battle.js'
const canvas=c.canvas,{sin,cos}=Math
let quiet=false,paused=false,last=0
const scenes={
 intro:[
 ['KURO BAY    /    17:42','The sirens fell silent. Then something rose from the sea.'],
 ['DR. HOSHINO','Rei! Goradon is heading for the harbor. The last ferry is still at the pier!'],
 ['REI AKAGI','That’s my sister’s ferry! Open the chute, Doctor. I’m going after it!'],
 ['DR. HOSHINO','Follow the gold rings. Each one feeds power to Vyber’s weapons.']
 ],
 challenge:[
 ['REI AKAGI','The ferry’s moving! I just have to keep that monster looking at me.'],
 ['DR. HOSHINO','Watch its core. Hit its weakness and time your strikes to build spirit.'],
 ['REI AKAGI','You want this city, Goradon? You’ll have to go through me!']
 ],
 crisis:[
 ['DR. HOSHINO','Its core is overheating! That next blow will be even stronger.'],
 ['REI AKAGI','I hear you, Doctor. But there’s still a light out on the water…'],
 ['MIO   /   FERRY RADIO','Rei! We made it past the breakwater! Now show him what Dad built!']
 ],
 ending:[
 ['MIO   /   FERRY RADIO','Look up, Rei! Everyone on deck is waving! Can you see us?'],
 ['REI AKAGI','Yeah, Mio. I see you. Tell them Vyber’s waving back.']
 ]
}
const battleStages=['command','reply','strike','defend','destroy']
function launch(){
 start();music(0);sfx('alarm');eyes(true)
 enter('intro',{en:0,good:0,stat:0,x:0,y:0,dx:0,dy:0})
}
function advance(){
 if(G.t<.19)return
 if(G.page+1<scenes[G.stage].length){G.page++;G.t=0;sfx('move');return}
 sfx('go')
 switch(G.stage){
 case 'intro':enter('slide');sfx('jet');break
 case 'challenge':initFight();break
 case 'crisis':resumeFight();break
 case 'ending':enter('clear');break
 }
}
function full(){
 if(document.fullscreenElement)document.exitFullscreen?.()
 else document.body?.requestFullscreen?.().catch(()=>{})
}
function sound(){quiet=!quiet;mute(quiet||paused);if(!quiet)start()}
function pause(){
 if(G.stage==='title'||G.stage==='clear'||G.stage==='defeat')return
 paused=!paused;keys.clear();mouse.down=false;mute(quiet||paused);last=0
}
function retry(){G.en=G.startEn-25;initFight();sfx('go')}
function toTitle(){enter('title');music(0);eyes(true);sfx('move')}
function key(code){
 let {stage}=G,ok=code==='Space'||code==='Enter'
 if(code==='KeyM')return sound()
 if(code==='KeyF')return full()
 if(code==='Escape'||code==='KeyP')return pause()
 if(paused){if(ok)pause();return}
 if(stage==='title'){if(ok)launch()}
 else if(scenes[stage]){if(ok)advance()}
 else if(stage==='clear'){if(ok)toTitle()}
 else if(stage==='defeat'){if(ok)retry()}
 else if(battleStages.includes(stage))combatKey(code,ok)
 else if(ok)launchKey()
}
window.addEventListener('keydown',e=>{
 if(['Space','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()
 if(e.repeat)return
 keys.add(e.code);key(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{keys.clear();mouse.down=false;if(!paused)pause()})
function point(e){
 let b=canvas.getBoundingClientRect();mouse.x=(e.clientX-b.left)*1280/b.width;mouse.y=(e.clientY-b.top)*720/b.height
}
canvas.addEventListener('pointermove',point)
canvas.addEventListener('pointerdown',e=>{
 e.preventDefault();point(e);mouse.down=true
 canvas.setPointerCapture?.(e.pointerId)
 for(let b of buttons)if(hot(b.x,b.y,b.w,b.h)){b.fn();return}
 if(paused)return
 if(G.stage==='align'&&G.lock>=1)launchKey()
 else if(['slide','flight','align'].includes(G.stage))moveStart()
 else if(scenes[G.stage]||['ignition','strike','defend'].includes(G.stage))key('Space')
})
for(let e of ['pointerup','pointercancel'])window.addEventListener(e,()=>{mouse.down=false})
function title(){
 let t=G.t;show(hero.base)
 hero.base.rotation.y=-.514;hero.chest.rotation.set(-.017,.13,0);hero.head.rotation.set(.014,-.262+.024*sin(.79*t),0)
 camera([0,8.7,6.57+.037*cos(t*.58)],[0,9.55,0],47,993,371,-.05)
 backdrop('title');render(c,scene,true);shine(hero,t)
 let [x,y]=project(hero.head,.414,.12,1.096)
 glow(x,y,81,'#fff14e6b','#ffca0900')
 embers(t)
 logo(t)
 c.save();c.translate(318,157);c.rotate(-.1)
 line(yellow,3,[-228,-11,-154,-11]);line(yellow,3,[153,-11,228,-11])
 track('超機神 ヴァイバー５',0,0,25,11,ivory,6)
 c.restore()
 let q=clamp(sin(t*2.24)**12)
 spark(728,97,12+23*q);spark(106,193,16*(1-q))
 let u=322
 slash(ink,216,406,201,35,10)
 track('EPISODE 01',u,431,18,4,yellow)
 label('THE BEAST OF KURO BAY',u,495,51,ivory,'center',9,undefined,.11)
 action(139,552,348,'START EPISODE',launch)
 tools(sound,full,quiet)
}
function dialog(){
 let {stage,page,t,time}=G,[name,words]=scenes[stage][page],isRei=name==='REI AKAGI',intro=stage==='intro',out=stage==='ending'
 let villain=intro&&page<2||stage==='crisis'&&page===0||stage==='challenge'&&page===1
 let r=villain?foe:hero
 show(r.base)
 backdrop(out?'day':'battle')
 r.base.rotation.y=villain?-.744:-.553
 if(intro&&page===0){
  camera([0,3.53,24-ease(t/6)*4],[0,7.9,0],39,780,353,.042)
  render(c,scene)
  for(let i=0;i<4;i++)burst(217+i*287,505,(time*.554+i*.413)%1.55,.62)
  slash('#bd1122',-29,50,365,60,18,ink,6)
  label('AIR RAID WARNING',36,94,37,ivory,'left',0,undefined,.13)
 }else if(out&&page===0||stage==='crisis'&&page===2){
  ferry(t,out)
 }else if(intro&&page>=2){
  fill(grad(0,720,['#0c1224','#234572','#6ba0c2']))
  for(let i=0;i<10;i++){
   slash('#0d1833',i*175-488,0,148,720,470)
   slash(i%2?'#ff4637':'#ffdf8d',i*175-480,0,28,720,470)
  }
  pilot(652,353,1.47,t,isRei&&t<3.3)
 }else{
  if(out&&page===1){
   hero.arms[1].a.rotation.z=1.861+.147*sin(t*4);hero.arms[1].elbow.rotation.z=.712
  }
  camera([0,6.8,11.1-ease(t/6)*1.56],[0,9,0],41,isRei?877:700,326,.061)
  render(c,scene,true);shine(r,time,1.61)
  if(isRei)pilot(323,323,1.055,t,t<3.57,false,out)
 }
 if(!out)embers(time)
 slash('#080d21f5',61,521,1119,151,38,ivory,4)
 slash(isRei?yellow:red,83,484,345,53,17,ink,5)
 label(name,119,522,32,isRei?ink:ivory,'left',0,undefined,.1)
 let lines=['']
 c.font='bold 26px Arial'
 for(let word of words.split(' ')){
  let i=lines.length-1,s=(lines[i]+' '+word).trim()
  if(c.measureText(s).width>939)lines.push(word);else lines[i]=s
 }
 lines.forEach((l,i)=>text(l,122,lines.length>1?587+37*i:607,26))
 let u=1139+sin(time*5)*5
 poly(yellow,[u-12,588,u+8,604,u-12,620])
 text('ENTER   /   NEXT',1080,651,14,'#abbcda','center')
 flash(t,ivory,.144)
}
function result(clear){
 let t=G.t
 show(hero.base);backdrop(clear?'day':'title')
 hero.base.rotation.y=-.67
 if(!clear){hero.head.rotation.x=.61;hero.body.rotation.x=.192}
 else{hero.arms[1].elbow.rotation.x=-2.35;hero.arms[1].a.rotation.z=1.3}
 camera([0,6.54,13.51],[0,8,0],40,938,336,.087)
 render(c,scene,true)
 if(!clear)fill('#56112670')
 slash('#080b20ed',-177,101,774,509,127)
 track('EPISODE 01',329,172,20,5,yellow)
 label(clear?'VICTORY!':'SYSTEM DOWN',318,277,clear?110:82,clear?yellow:salmonColor,'center',6,undefined,.15)
 let vals=[['Launch energy','+'+(G.startEn-25)],['Turns',G.turn],['Perfect timing',G.perfect]]
 vals.forEach(([k,v],j)=>{text(k,120,344+46*j,23);text(''+v,510,344+46*j,23,yellow,'right');fill('#6576a488',119,355+46*j,394,1)})
 action(139,481,328,clear?'TITLE SCREEN':'RETRY BATTLE',clear?toTitle:retry)
 if(clear)label('TO BE CONTINUED…',1222,669,45,ivory,'right',8,undefined,.09)
 flash(t)
}
const salmonColor='#ff6043'
export function update(dt){
 if(paused)return
 let old=G.t;G.t+=dt;G.time+=dt
 if(battleStages.includes(G.stage))battleTick(dt,old)
 else if(!scenes[G.stage])launchTick(dt,old)
}
export function draw(){
 buttons.length=0
 let stage=G.stage
 if(stage==='title')title()
 else if(scenes[stage])dialog()
 else if(battleStages.includes(stage))battleDraw()
 else if(stage==='clear'||stage==='defeat')result(stage==='clear')
 else launchDraw()
 if(!['title','clear','defeat'].includes(stage)){
  let h=button(1219,0,61,39,pause)
  fill(h?yellow:ink,1233,6,35,26)
  for(let j=0;j<2;j++)fill(h?ink:ivory,1244+j*9,12,4,14)
 }
 if(paused){
  buttons.length=0;fill('#090b20cc')
  label('PAUSED',640,284,95,ivory,'center',12,undefined,.1)
  action(461,330,339,'RESUME',pause)
  text('P   Pause      /      M   Sound      /      F   Fullscreen',640,474,21,ivory,'center')
  tools(sound,full,quiet)
 }
 canvas.style.cursor=buttons.some(b=>hot(b.x,b.y,b.w,b.h))||scenes[stage]||['strike','defend','ignition'].includes(stage)?'pointer':'default'
 film(G.time)
}
function frame(ms){
 if(!last||ms-last>=1000/31){
  update(last?clamp((ms-last)*.001,0,.125):0);last=ms;draw()
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
