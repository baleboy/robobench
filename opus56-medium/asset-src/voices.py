# Voice acting: Kokoro TTS (Apache-2.0) + WORLD resynthesis to turn calm speech into 70s super-robot shouting.
import json,sys,os,numpy as np,soundfile as sf,pyworld as pw,subprocess
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
from kokoro_onnx import Kokoro
from misaki import ja
S='/private/tmp/claude-501/s/570482160830/scratchpad/'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/audio/')
FF=S+'tools/node_modules/ffmpeg-static/ffmpeg'
k=Kokoro(S+'dl/kokoro.onnx',S+'dl/voices.bin'); g=ja.JAG2P(version='pyopenjtalk')
V={'ryo':('jm_kumo',1.10),'zargoth':('jm_kumo',.95),'kuze':('jm_kumo',1.02),'narr':('jm_kumo',1.0),'misaki':('jf_tebukuro',1.12)}
# f0 multiplier, f0 range expansion, formant warp, gain-tilt dB/oct
P={'ryo':[(1.12,1.2,1.03,1),(1.42,1.45,1.06,3.5),(1.72,1.5,1.08,5.5)],'zargoth':[(.74,1.2,.86,1),(.80,1.7,.85,3.5),(.8,1.8,.85,4)],'kuze':[(.86,1.15,.94,.5)]*3,'narr':[(.92,1.2,.95,1)]*3,'misaki':[(1.05,1.25,1.0,1)]*3}
def flt(x,lo,hi,sr,o=2): return sosfilt(butter(o,[lo,hi],'band',fs=sr,output='sos'),x)
dur={}
L=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lines.json')))
rng=np.random.default_rng(3)
only=sys.argv[1:]
for id,(who,jp,en,lvl) in L.items():
    if only and id not in only: continue
    parts=[]
    for seg in [s for s in jp.replace('。','。|').replace('！','！|').split('|') if s.strip()]:
        ph=g(seg.strip())[0]; ph=ph[:len(ph)//2] if any(c in ph for c in '^_') else ph
        ph=ph.translate(str.maketrans({'g':'ɡ','ᶉ':'ɾʲ','ᶄ':'kʲ','ᶃ':'ɡʲ','ᶆ':'mʲ','ᶀ':'bʲ','ᵽ':'pʲ','ᶁ':'dʲ','ᶇ':'ɲ'}))
        a,sr=k.create(ph,voice=V[who][0],speed=V[who][1]*(1.05 if lvl==2 else 1),is_phonemes=True)
        a=a.astype(np.float64); e=np.convolve(np.abs(a),np.ones(480)/480,'same'); on=np.where(e>.012)[0]
        if len(on): a=a[max(0,on[0]-300):min(len(a),on[-1]+900)]
        fm,rngx,warp,tilt=P[who][lvl]
        f0,t=pw.harvest(a,sr,f0_floor=60,f0_ceil=500); sp=pw.cheaptrick(a,f0,t,sr); ap=pw.d4c(a,f0,t,sr)
        n=len(f0); v=f0>0
        if v.sum()>5:
            med=np.median(f0[v]); f0[v]=med*fm*np.exp(np.log(f0[v]/med)*rngx)
            if lvl==2: # hold and lift the last vowel like a proper hero
                idx=np.where(v)[0]; last=idx[-1]; env=sp.sum(1); s0=max(0,last-34); seg_i=np.arange(s0,last)
                st=seg_i[np.argmax(np.convolve(env[seg_i],np.ones(6),'same'))]; reps=[]; extra=46 if 'ー' in seg else 10
                rep=np.clip(st+np.round(4*np.sin(np.arange(extra)*.5)).astype(int),0,n-1)
                order=np.concatenate([np.arange(0,st),rep,np.arange(st,n)]).astype(int)
                f0=f0[order]; sp=sp[order]; ap=ap[order]; m=len(f0)
                lift=np.ones(m); a0=st; b0=st+extra; lift[a0:b0]=1+.10*np.sin(np.linspace(0,np.pi*.75,b0-a0)); lift[b0:]=lift[b0-1]*np.linspace(1,.88,m-b0) if m>b0 else 1
                vib=1+.018*np.sin(np.arange(m)*.005*2*np.pi*6)*(np.arange(m)>a0+12); f0=f0*lift*vib
                f0[f0>0]=np.maximum(f0[f0>0],med*fm*.86)
            f0[f0>0]*=1+.006*rng.standard_normal((f0>0).sum())
        F=sp.shape[1]; fr=np.linspace(0,sr/2,F)
        if warp!=1: src=np.clip(np.arange(F)/warp,0,F-1); sp=np.array([np.interp(src,np.arange(F),r) for r in sp]); 
        tl=10**((tilt*np.clip(np.log2(np.maximum(fr,60)/500),-1.5,2.6))/10); sp=sp*tl
        if lvl==2: ap=np.clip(ap+.05+.10*(fr>2500),0,1)
        y=pw.synthesize(np.ascontiguousarray(f0),np.ascontiguousarray(sp),np.ascontiguousarray(ap),sr); y/=np.abs(y).max()+1e-9
        parts.append(y); parts.append(np.zeros(int(sr*(.05 if lvl==2 else .13))))
    y=np.concatenate(parts[:-1]); y=resample_poly(y,2,1); sr2=sr*2
    e=np.sqrt(np.convolve(y*y,np.ones(1200)/1200,'same'))+.02; y=y/(e**(.55 if lvl else .35)); y/=np.abs(y).max()
    dr=[1.5,2.4,3.4][lvl]; y=np.tanh(y*dr)/np.tanh(dr)
    y=flt(y,130,7200,sr2)
    if who=='zargoth': tt=np.arange(len(y))/sr2; y=y*.8+.35*y*np.sin(2*np.pi*42*tt); 
    rv={'zargoth':(1.3,.35),'narr':(.35,.07),'kuze':(.3,.06),'misaki':(.3,.07),'ryo':(.7,.2 if lvl==2 else .09)}[who]
    N=int(sr2*rv[0]); ir=rng.standard_normal(N)*np.exp(-np.arange(N)/N*6); ir=flt(ir,300,5000,sr2); ir/=np.sqrt((ir**2).sum())
    y=np.concatenate([y,np.zeros(int(sr2*rv[0]*.7))]); y=y+rv[1]*fftconvolve(y,ir)[:len(y)]
    y=y/np.abs(y).max()*.92; y[-2000:]*=np.linspace(1,0,2000)
    sf.write(S+'work/v.wav',y.astype(np.float32),sr2); subprocess.run([FF,'-y','-loglevel','error','-i',S+'work/v.wav','-c:a','libvorbis','-q:a','4',OUT+'v_'+id+'.ogg'],check=True)
    print(id,round(len(y)/sr2,2),flush=True)
