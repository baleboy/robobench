import {group,project,mix,clamp,pi} from './render.js'
import {glow,spark} from './art.js'
import {robot,rider,plane,stance} from './models.js'
import {sfx} from './audio.js'
export const scene=group(),hero=robot(scene),foe=robot(scene,true),{man,torso,limbs}=rider(scene),{jet,canopy}=plane(scene)
export const G={stage:'title',t:0,time:0,page:0,en:0,x:0,y:0,dx:0,dy:0,hit:0,good:0,stat:0,best:0,flash:-9,grade:0,ring:0}
export const ease=a=>(a=clamp(a),a*a*(3-2*a))
export function enter(stage,attrs={}){
 Object.assign(G,{stage,t:0,hit:0,flash:-9,grade:0,ring:0,page:0},attrs)
}
export function show(...objs){
 for(let a of scene.children)a.visible=objs.includes(a)
 for(let r of [hero,foe]){
  stance(r,G.time);r.base.scale.setScalar(1);r.base.rotation.set(0,0,0);r.base.position.set(0,0,0)
 }
 jet.scale.setScalar(1);jet.rotation.set(0,0,0);jet.position.set(0,0,0);canopy.rotation.x=0
}
export function eyes(on){hero.head.traverse(o=>{if(o.name==='lens')o.tint=on?'glow':'dark'});hero.core.tint=on?'jade':'dark'}
export function shine(r,t,bright=1){
 let [x,y,k]=project(r.core,0,0,.17),s=k*(.68+.15*Math.sin(t*5))*bright
 if(s>0)glow(x,y,s,r.bad?'#ff4265c7':'#56ffefa8',r.bad?'#ff030000':'#12ffee00')
}
export function cue(old,at,kind){if(old<at&&G.t>=at)sfx(kind)}
