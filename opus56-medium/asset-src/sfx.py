# Synthesised sound effects, 70s Toei flavour.
import numpy as np,os,subprocess,soundfile as sf
from scipy.signal import butter,sosfilt,sosfilt_zi,fftconvolve
S='/private/tmp/claude-501/s/570482160830/scratchpad/'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/audio/'); FF=S+'tools/node_modules/ffmpeg-static/ffmpeg'; R=44100; g=np.random.default_rng(5)
t_=lambda d:np.arange(int(d*R))/R
nz=lambda d:g.standard_normal(int(d*R))
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo,hi],'band',fs=R,output='sos'),x)
def lpf(x,h,o=2): return sosfilt(butter(o,h,'low',fs=R,output='sos'),x)
def hpf(x,h,o=2): return sosfilt(butter(o,h,'high',fs=R,output='sos'),x)
def sweep(x,f0,f1,q=.35): # moving band-pass
    n=len(x); y=np.zeros(n); B=1024; zi=None
    for i in range(0,n,B): f=f0*(f1/f0)**(i/n); s=butter(1,[f*(1-q),min(f*(1+q),R*.48)],'band',fs=R,output='sos'); zi=np.zeros((s.shape[0],2)) if zi is None else zi; y[i:i+B],zi=sosfilt(s,x[i:i+B],zi=zi)
    return y
def osc(f,d=None,k='sin'): f=np.asarray(f,float); f=np.full(int(d*R),float(f)) if f.ndim==0 else f; p=2*np.pi*np.cumsum(f)/R; return np.sin(p) if k=='sin' else (np.sign(np.sin(p)) if k=='sq' else 2*((p/2/np.pi)%1)-1)
gl=lambda a,b,d:a*(b/a)**(t_(d)/d)
ex=lambda d,k:np.exp(-t_(d)*k)
def rev(x,d=1.2,w=.3,lo=200,hi=6000): N=int(d*R); ir=bp(g.standard_normal(N)*np.exp(-np.arange(N)/N*6.5),lo,hi); ir/=np.sqrt((ir**2).sum()); x=np.concatenate([x,np.zeros(int(N*.7))]); return x+w*fftconvolve(x,ir)[:len(x)]
def mix(*a): n=max(len(x)+int(o*R) for x,o in a); y=np.zeros(n); [y.__setitem__(slice(int(o*R),int(o*R)+len(x)),y[int(o*R):int(o*R)+len(x)]+x) for x,o in a]; return y
def loopfade(x,f=.25): n=int(f*R); y=x[n:].copy(); y[-n:]=y[-n:]*np.linspace(1,0,n)**.5+x[:n]*np.linspace(0,1,n)**.5; return y
def save(n,y,dr=1.6,pk=.9,loop=False):
    y=y/np.abs(y).max(); y=np.tanh(y*dr)/np.tanh(dr)*pk; y=lpf(y,9000,1)
    if not loop: y[-800:]*=np.linspace(1,0,800)
    sf.write(S+'work/s.wav',y.astype(np.float32),R); subprocess.run([FF,'-y','-loglevel','error','-i',S+'work/s.wav','-c:a','libvorbis','-q:a','3',OUT+'s_'+n+'.ogg'],check=True)
def clang(d,fs,k): return sum(osc(f,d)*ex(d,k*(1+.25*i))*(.8**i) for i,f in enumerate(fs))
M=[211,318,467,623,911,1377,1893,2711]
save('boom',rev(mix((lpf(nz(1.8),900)*ex(1.8,3)*3,0),(osc(gl(130,28,1.2))*ex(1.2,3)*1.6,0),(bp(nz(.5),800,5000)*ex(.5,10)*1.2,0),(lpf(nz(1.4),400)*ex(1.4,3.5)*2,.12)),1.6,.4),2.6)
save('bigboom',rev(mix((lpf(nz(3.6),700)*ex(3.6,1.3)*3,0),(osc(gl(110,22,2.6))*ex(2.6,1.3)*1.8,0),(bp(nz(.9),700,6000)*ex(.9,6),0),*[(lpf(nz(1),900)*ex(1,4)*1.6,.25+i*.32) for i in range(6)]),2.4,.5),3)
save('hit',rev(mix((clang(.7,M,9),0),(lpf(nz(.3),1500)*ex(.3,16)*4,0),(osc(gl(190,50,.3))*ex(.3,10)*2.5,0)),1.,.3),2.4)
save('clang',rev(clang(1.3,[x*1.4 for x in M],4),1.4,.4),1.6)
save('step',rev(mix((osc(gl(95,34,.45))*ex(.45,8)*2.4,0),(lpf(nz(.4),500)*ex(.4,10)*3,0),(clang(.5,[m*.6 for m in M],11)*.5,.02),(bp(nz(.18),900,3000)*ex(.18,20)*.5,.16)),.9,.3),2.2)
save('servo',mix((osc(gl(240,520,.5)+18*np.sin(t_(.5)*160),k='saw')*.4*np.hanning(int(.5*R)),0),(clang(.25,M,16)*.5,.42)),1.4,.6)
save('whoosh',sweep(nz(.75),400,2600,.5)*np.hanning(int(.75*R))**1.2,1.5,.7)
save('jet',rev(mix((sweep(nz(2.6),500,3200,.6)*np.minimum(1,t_(2.6)*5)*ex(2.6,.9)*3,0),(lpf(nz(2.6),350)*ex(2.6,1.2)*4,0),(osc(gl(300,1500,2.6))*ex(2.6,1.4)*.25,0)),1.4,.3),2.2)
save('jetloop',loopfade(lpf(nz(3.25),500)*2+bp(nz(3.25),900,2400)*.8+.1*osc(620+6*np.sin(t_(3.25)*2*np.pi*4))),1.4,.6,True)
save('slide',loopfade(sweep(nz(2.25),1200,1200,.5)*(1+.35*np.sin(t_(2.25)*2*np.pi*8))+lpf(nz(2.25),300)*1.6),1.3,.6,True)
save('orb',rev(mix(*[(osc(f,.35)*ex(.35,12),i*.045) for i,f in enumerate([1047,1319,1568,2093])]),.7,.3),1.1,.5)
save('zap',rev((osc(gl(1700,120,.45)+300*np.sin(t_(.45)*600),k='sq')*.6+nz(.45)*.5)*ex(.45,6),.7,.3),1.8,.7)
save('laser',rev(osc(gl(2600,260,.22),k='saw')*ex(.22,9)+.5*osc(gl(1300,130,.22))*ex(.22,8),.5,.25),1.6,.42)
save('beam',rev(mix((osc(780+260*np.sin(t_(1.7)*2*np.pi*19),k='saw')*.45*np.minimum(1,t_(1.7)*14)*np.minimum(1,(1.7-t_(1.7))*6),0),(osc(1560+420*np.sin(t_(1.7)*2*np.pi*19))*.5*np.minimum(1,(1.7-t_(1.7))*6),0),(lpf(nz(1.7),600)*1.5*np.minimum(1,(1.7-t_(1.7))*6),0)),1.1,.35),1.8,.7)
save('charge',mix((osc(gl(90,1500,1.7)*(1+.04*np.sin(t_(1.7)*2*np.pi*24)))*np.linspace(.15,1,int(1.7*R)),0),(osc(gl(135,2250,1.7),k='saw')*.22*np.linspace(0,1,int(1.7*R)),0),(sweep(nz(1.7),300,5000)*np.linspace(0,1.4,int(1.7*R)),0)),1.4,.65)
save('nova',rev(mix((lpf(nz(2.4),1100)*2.6*np.minimum(1,t_(2.4)*8)*np.minimum(1,(2.4-t_(2.4))*3),0),(osc(70+8*np.sin(t_(2.4)*2*np.pi*9),k='saw')*1.2*np.minimum(1,(2.4-t_(2.4))*3),0),(osc(gl(400,900,2.4)*(1+.1*np.sin(t_(2.4)*2*np.pi*13)))*.5*np.minimum(1,(2.4-t_(2.4))*3),0)),1.4,.35),2.6)
save('roar',rev(mix((osc((95+45*np.sin(np.pi*t_(1.9)/1.9))*(1+.12*np.sin(t_(1.9)*2*np.pi*31)),k='saw')*np.hanning(int(1.9*R))**.5*(1+.5*np.sin(t_(1.9)*2*np.pi*47)),0),(bp(nz(1.9),300,1800)*np.hanning(int(1.9*R))*1.4,0),(osc(gl(620,240,1.9)*(1+.06*np.sin(t_(1.9)*2*np.pi*27)),k='saw')*.4*np.hanning(int(1.9*R)),0)),1.8,.5),2.8)
save('slash',rev(mix((sweep(nz(.4),1500,7000,.4)*np.hanning(int(.4*R))*2,0),(clang(1.1,[x*2.3 for x in M[:6]],5)*.6,.12)),1.2,.4),1.7,.8)
save('thunder',rev(mix((hpf(nz(.18),900)*ex(.18,14)*2.4,0),(lpf(nz(2.8),500)*ex(2.8,1.6)*(1+.6*np.sin(t_(2.8)*17))*4,.05),(bp(nz(.6),600,4000)*ex(.6,7)*1.4,.1)),2.2,.5),2.6)
save('alarm',np.concatenate([osc(gl(520,940,.42),k='sq')*.5+osc(gl(522,944,.42),k='saw')*.3,np.zeros(int(.08*R))]*3),1.2,.36)
save('radio',bp(nz(.16),1500,4500)*.6*ex(.16,8)+osc(1650,.16)*.4*(t_(.16)<.09),1.1,.35)
save('cur',osc(880,.06)*ex(.06,30)+.5*osc(1760,.06)*ex(.06,40),1.1,.32)
save('ok',mix((osc(880,.1)*ex(.1,18),0),(osc(1318,.25)*ex(.25,12),.06)),1.2,.42)
save('good',rev(mix(*[(osc(f,.5)*ex(.5,7)+.4*osc(f*2,.5)*ex(.5,9),i*.05) for i,f in enumerate([784,988,1175,1568])]),.8,.3),1.2,.5)
save('bad',osc(gl(220,120,.35),k='sq')*ex(.35,6),1.2,.4)
save('tick',osc(1500,.03)*ex(.03,60),1.,.3)
save('slam',rev(mix((osc(gl(150,42,.35))*ex(.35,9)*2,0),(bp(nz(.12),1000,6000)*ex(.12,30)*1.2,0),(clang(.5,[x*1.1 for x in M[:5]],10)*.5,0)),1.,.35),2,.75)
save('water',rev(sum(bp(nz(3.2),200*(i+1),1100*(i+1))*np.hanning(int(3.2*R))**(.6+i*.3) for i in range(3)),1.4,.3),1.5,.7)
save('dock',rev(mix((clang(1.2,[m*.8 for m in M],5)*1.4,0),(lpf(nz(.5),700)*ex(.5,9)*4,0),(osc(gl(120,40,.5))*ex(.5,6)*2.4,0),(clang(.7,M,9)*.8,.22),(bp(nz(1.1),2500,8000)*np.hanning(int(1.1*R))*.5,.3)),1.6,.4),2.4)
save('eyes',rev(mix((osc(gl(300,2400,.5))*np.hanning(int(.5*R)),0),(clang(1.2,[2093,2637,3136,4186],5),.32)),1.4,.45),1.2,.6)
save('henshin',rev(mix(*[(osc(gl(f,f*2,.5))*np.hanning(int(.5*R))*.6,i*.09) for i,f in enumerate([523,659,784,1047,1319])],(sweep(nz(1.1),800,7000)*np.hanning(int(1.1*R)),0)),1.4,.4),1.3,.6)
save('steps',mix(*[(bp(nz(.07),200,1800)*ex(.07,50)*2+osc(gl(180,80,.07))*ex(.07,40),i*.17) for i in range(9)]),1.4,.45)
save('fire',loopfade(lpf(nz(3.25),700)*1.5*(1+.4*np.interp(t_(3.25),np.linspace(0,3.25,60),g.standard_normal(60)))),1.3,.4,True)
save('hum',loopfade(osc(58,3.25,'saw')*.4+osc(116.6,3.25)*.4+lpf(nz(3.25),250)*.8),1.2,.35,True)
