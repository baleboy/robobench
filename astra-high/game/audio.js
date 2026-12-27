// Original score, sequenced in sixteenth notes.
let ac,bus,noise,beat=0,next=0,theme=0,muted=false,voice
export function start(){
 if(!window.AudioContext)return
 if(ac){ac.resume();return}
 ac=new AudioContext();bus=ac.createGain();bus.gain.value=muted?0:.39
 let limiter=ac.createDynamicsCompressor()
 limiter.threshold.value=-11;limiter.ratio.value=8;limiter.attack.value=.005
 bus.connect(limiter);limiter.connect(ac.destination)
 noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
 let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
 next=ac.currentTime;setInterval(score,50)
}
export function music(n){theme=n;beat=0}
export function mute(m){muted=m;if(ac){bus.gain.cancelScheduledValues(ac.currentTime);bus.gain.value=m?0:.39}if(m)window.speechSynthesis?.cancel()}
function tone(a,b,len,v,type='square',when=0,cut=2600){
 if(!ac)return
 let t=ac.currentTime+when,s=type==='noise'?ac.createBufferSource():ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter()
 if(type==='noise'){s.buffer=noise;s.loop=true;f.type='bandpass';f.frequency.setValueAtTime(a,t);f.frequency.exponentialRampToValueAtTime(b,t+len)}
 else{s.type=type;s.frequency.setValueAtTime(a,t);s.frequency.exponentialRampToValueAtTime(b,t+len);f.frequency.value=cut}
 s.connect(f);f.connect(g);g.connect(bus)
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.013);g.gain.exponentialRampToValueAtTime(.0001,t+len)
 s.start(t);s.stop(t+len+.01)
}
export function sfx(k){
 switch(k){
 case 'move':tone(685,920,.114,.19);break
 case 'go':for(let j=0;j<3;j++)tone(440*1.5**j,460*1.5**j,.39,.244,'square',j*.071);break
 case 'coin':tone(880,880,.251,.24);tone(1320,1320,.45,.246,'sine',.084);break
 case 'bad':tone(154,57,.45,.47,'sawtooth');tone(140,46,.45,.26,'square',.115);break
 case 'blast':tone(180,28,1.23,1.65,'sine');tone(5100,55,1.98,2.44,'noise');tone(920,56,2.81,1.7,'noise',.13);break
 case 'whoosh':tone(300,2800,1.19,1.43,'noise');tone(740,64,.724,.32,'sawtooth');break
 case 'jet':tone(80,620,4.34,1.75,'noise');tone(45,101,4.04,.65,'sawtooth');break
 case 'alarm':for(let j=0;j<3;j++)tone(495,720,.62,.37,'sawtooth',j*.544);break
 case 'lock':tone(220,64,.51,.6);tone(2000,130,.409,1.18,'noise');tone(98,98,1.3,.65,'sawtooth',.06);break
 case 'beam':for(let j=0;j<8;j++)tone(1611-j*33,70,.642,.33,'sawtooth',j*.095);tone(2100,170,1.56,1.45,'noise');break
 case 'charge':for(let j=0;j<4;j++)tone(78+j*48,1430+j*286,1.4,.25,'sawtooth',.144*j);break
 }
}
let riffs=[
 [62,62,65,69,74,0,72,69,70,0,69,65,67,0,64,0],
 [69,0,69,67,65,67,69,72,74,0,0,69,77,76,74,72],
 [74,69,74,77,76,0,72,69,70,72,74,69,67,65,64,61],
 [62,0,65,0,69,0,72,0,70,0,69,0,67,0,64,0]
]
function score(){
 let step=[.132,.109,.099,.168][theme],hz=k=>440*2**((k-69)/12)
 if(next<ac.currentTime)next=ac.currentTime
 while(next<ac.currentTime+.17){
  let n=beat++%128,j=n%16,bar=n>>4,b=[38,34,36,33,38,41,31,33][bar],d=next-ac.currentTime
  if(!(n%4))tone(148,47,.3,.72,'sine',d)
  if(j===4||j===12||bar===7&&j>12)tone(2600,630,.31,.436,'noise',d)
  if(!(n%2))tone(9500,5100,.132,.19,'noise',d)
  if([0,3,6,8,10,14].includes(j)){
   let a=hz(b+(j===6||j===14?12:0));tone(a,a,.42,.256,'sawtooth',d,680);tone(a,a,.35,.26,'sine',d)
  }
  if(j===0||j===10)for(let k of [0,7,12])tone(hz(b+k+12),hz(b+k+12),1,.069,'sawtooth',d,1240)
  if(!(n%2)){
   let m=riffs[theme===3?3:(Math.floor(bar/2)+theme)%3][n/2%16]
   if(m){let a=hz(m);tone(a*.986,a,.623,.132,'sawtooth',d,1650);tone(a,a*1.003,.48,.083,'square',d+.012,1340);tone(a/2,a/2,.51,.092,'triangle',d)}
  }
  next+=step
 }
}
// Prefer a locally installed Japanese voice for the pilot's attack calls.
export function speak(jp,en){
 let sp=window.speechSynthesis
 if(!sp||muted)return
 let vs=sp.getVoices(),ja=vs.filter(v=>v.lang.startsWith('ja')),us=vs.filter(v=>v.lang.startsWith('en'))
 voice=ja.find(v=>/Ichiro|Otoya|Keita|Reed|Hattori|Takumi/i.test(v.name))||ja.find(v=>v.localService)||ja[0]||us.find(v=>/Daniel|Alex|David|Mark/.test(v.name))||us[0]
 if(ac){
  let t=ac.currentTime
  bus.gain.cancelScheduledValues(t);bus.gain.setValueAtTime(.2,t)
  bus.gain.setValueAtTime(.2,t+1.61);bus.gain.linearRampToValueAtTime(.39,t+2.11)
 }
 let u=new SpeechSynthesisUtterance(ja.length?jp:en)
 if(voice)u.voice=voice;u.lang=ja.length?'ja-JP':'en-US';u.rate=1.02;u.pitch=.88;u.volume=1
 sp.cancel();sp.speak(u)
}
window.speechSynthesis?.getVoices()
