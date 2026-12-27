import {clamp,mix,pi} from './render.js'
import {c,ink,ivory,yellow,red,seed,poly,fill,oval,line,grad,slash,glow,text,track,label,sans,mono,spark} from './art.js'
export const buttons=[],mouse={x:-1,y:-1,down:false},keys=new Set()
export function hot(x,y,w,h){return mouse.x>x&&mouse.y>y&&mouse.x<x+w&&mouse.y<y+h}
export function button(x,y,w,h,fn){buttons.push({x,y,w,h,fn});return hot(x,y,w,h)}
export function action(x,y,w,name,fn,small=false){
 let h=small?48:66,hover=button(x,y,w,h,fn),a=hover?ivory:yellow
 slash(ink,x-7,y+5,w+14,h+6,15);slash(a,x,y,w,h,15,ink,5)
 slash('#fff697',x+15,y+2,w-4,3,1)
 for(let i=0;i<2;i++){let u=x+20+i*13;poly(red,[u,y+13,u+10,y+13,u+21,y+h/2,u+5,y+h-13,u-5,y+h-13,u+10,y+h/2])}
 label(name,x+w*.54,y+h*.726,small?26:37,ink,'center',0,undefined,.095)
 let u=x+w-17,v=y+h*.5;line(ink,3,[u,v-9,u,v+3,u-17,v+3]);line(ink,3,[u-11,v-4,u-18,v+3,u-11,v+10])
}
export function tools(sound,full,quiet){
 for(let j=0;j<2;j++){
  let x=1162+61*j,y=658,h=button(x-26,y-26,52,52,j?full:sound),a=h?yellow:ivory
  slash('#090e23da',x-27,y-22,45,44,9,a,2.5)
  if(!j){
   poly(a,[x-13,y-4,x-8,y-4,x-1,y-11,x-1,y+11,x-8,y+4,x-13,y+4])
   if(quiet){line(a,2,[x+3,y-5,x+12,y+5]);line(a,2,[x+3,y+5,x+12,y-5])}
   else for(let r of [6,11]){c.beginPath();c.arc(x-1,y,r,-1,1);c.strokeStyle=a;c.lineWidth=2;c.stroke()}
  }else for(let i of [-1,1])for(let k of [-1,1])line(a,2.4,[x+4*i,y+10*k,x+10*i,y+10*k,x+10*i,y+4*k])
 }
}
export function prompt(name,note,active=false){
 let w=clamp(Math.max(name.length*15,note.length*10)+90,336,975)
 slash(ink,628-w/2,595,w,90,23,active?yellow:ivory,3)
 label(name,641,634,32,active?yellow:ivory,'center',0,undefined,.1)
 text(note,635,665,18,active?ivory:yellow,'center')
}
export function phase(no,name,t,pct,en){
 slash(ink,-25,32,339,64,17);slash(yellow,-21,32,95,64,17)
 label('0'+no,42,80,45,ink,'center',0,undefined,.09)
 label(name,111,75,33,ivory,'left',0,undefined,.1)
 if(pct>=0){slash('#131629',-12,100,317,9,3);slash(yellow,-12,100,317*pct,9,3)}
 slash(ink,1025,32,293,59,16)
 label('ENERGY',1066,70,26,ivory);label('+'+en,1225,74,38,'#53ffeb','right',0,undefined,.09)
}
export function rays(t,x=640,y=356,intensity=1,clr=ivory){
 let r=seed(t*15|0);c.save();c.translate(x,y)
 for(let j=0;j<132*intensity;j++){
  c.rotate(r()*pi);let w=r()*5+.3,d=194+r()*551
  poly(j%3?clr+'b3':ink+'99',[d,0,d+515,w,d+555,-w])
 }
 c.restore()
}
export function burst(x,y,t,scale=1,blue=false){
 let r=seed(242),a=blue?'#44eaff':'#ffb321',b=blue?'#227ac3':'#f24418'
 c.save();c.translate(x,y);c.scale(scale,scale)
 if(t<.64){
  c.save();c.rotate(t*.34)
  for(let j=0;j<23;j++){let s=(1-t)*r()*574;c.rotate(.273);poly(j%3?a:ivory,[0,0,s,0,s*.317,14,0,0])}
  c.restore()
 }
 for(let i=0;i<38;i++){
  let q=i*4.524,k=r()*182,age=clamp((t-r()*.395)/1.29),d=k*Math.sqrt(age)*1.62,u=d*Math.cos(q),v=d*Math.sin(q)-age*age*161,w=(44+57*r())*Math.sin(age*pi)**.56
  if(w<1)continue
  oval(age>.54?'#332338':b,u,v,w,w*.853,ink,3)
  oval(age>.54?'#67404a':a,u-w*.11,v-w*.15,w*.84,w*.65)
  if(age<.37)oval(ivory,u-w*.18,v-w*.28,w*.673,w*.48)
 }
 for(let i=0;i<64;i++){
  let u=r()*2-1,v=r()*1.86-1.28,k=t*(206+r()*594),w=r()*11
  poly(i%2?ink:a,[u*k,v*k+t*t*187,u*k+w,v*k+2+t*t*187,u*k+3,v*k+w+t*t*187])
 }
 c.restore()
}
export function flash(t,color=ivory,d=.26){if(t>=0&&t<d){c.save();c.globalAlpha=(1-t/d)**2;fill(color);c.restore()}}
export function reticle(x,y,r,col,t,bold=false){
 c.save();c.translate(x,y);c.rotate(t)
 for(let i=0;i<4;i++){
  c.rotate(pi/2);for(let w of [bold?13:7,bold?8:4]){
   c.strokeStyle=w===13||w===7?ink:col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,.117,1.46);c.stroke()}
  poly(col,[r-9,0,r+13,-7,r+13,7],ink,2)
 }
 c.restore()
}
export function gauge(t,p,win,hit,name,note){
 let good=Math.abs(p-.65)<win
 prompt(name,note,good||hit>0)
 slash(ink,395,552,477,32,10,ivory,3)
 slash('#cb282b',403,560,461,16,5);slash(yellow,403+461*(.65-win),560,922*win,16,5)
 if(hit===0)slash(ivory,397+461*p,542,10,51,13,ink,4)
 else label(hit>0?'PERFECT!':'MISS',640,532,59,hit>0?yellow:'#ff6344','center',9,undefined,.15)
}
