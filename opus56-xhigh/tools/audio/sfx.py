# Analog-synth flavoured sound effects, all synthesised. usage: python sfx.py <outDir>
import numpy as np, sys, wave
from scipy.signal import butter, sosfilt, fftconvolve
OUT=sys.argv[1]; SR=32000; rng=np.random.default_rng(5)
t=lambda d: np.arange(int(d*SR))/SR
nz=lambda d: rng.uniform(-1,1,int(d*SR))
def f(x,lo=None,hi=None,o=2):
    if lo: x=sosfilt(butter(o,lo/(SR/2),'high',output='sos'),x)
    if hi: x=sosfilt(butter(o,min(.98,hi/(SR/2)),'low',output='sos'),x)
    return x
def sw(d,f0,f1,k=1,w='sin',vib=0,vr=8):
    u=t(d)/d; fr=f0*(f1/f0)**(u**k); fr=fr*(1+vib*np.sin(2*np.pi*vr*t(d))); ph=2*np.pi*np.cumsum(fr)/SR
    return {'sin':np.sin,'saw':lambda p:2*((p/(2*np.pi))%1)-1,'sq':lambda p:np.sign(np.sin(p)),'tri':lambda p:2*abs(2*((p/(2*np.pi))%1)-1)-1}[w](ph)
def ad(x,a=.005,p=3,s=0): n=len(x); u=np.arange(n)/n; return x*np.minimum(1,np.arange(n)/(a*SR+1))*(s+(1-s)*(1-u)**p)
def swell(x,a=.3,r=.3): n=len(x); u=np.arange(n)/n; return x*np.clip(u/a,0,1)*np.clip((1-u)/r,0,1)
def mix(*L): n=max(int(o*SR)+len(x) for x,o in L); y=np.zeros(n)
def add(L):
    n=max(int(o*SR)+len(x) for x,o in L); y=np.zeros(n)
    for x,o in L: i=int(o*SR); y[i:i+len(x)]+=x
    return y
def rev(x,d=1.2,w=.3): ir=nz(d)*np.exp(-np.arange(int(d*SR))/SR*5/d); ir=f(ir,200,4500); ir/=np.sqrt((ir**2).sum()); return add([(x,0),(fftconvolve(x,ir)*w,0.01)])
def ring(d,fs,p=4): return sum(ad(np.sin(2*np.pi*q*t(d)+i),.001,p+i*.6)*a for i,(q,a) in enumerate(fs))
def out(n,x,g=.9,dr=1.5):
    x=np.tanh(x/np.abs(x).max()*dr); x=f(x,45,11000); x=x/np.abs(x).max()*g; k=int(.01*SR); x[-k:]*=np.linspace(1,0,k)
    w=wave.open(f'{OUT}/{n}.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype(np.int16).tobytes()); w.close(); print(n,round(len(x)/SR,2),end='  ')
metal=lambda d,b=1,p=4: ring(d,[(b*311,1),(b*523,.8),(b*847,.7),(b*1371,.5),(b*2213,.35),(b*3307,.2)],p)
boom=lambda d,lo=48: add([(ad(sw(d,130,lo-12,.4),.002,2.2)*1.6,0),(ad(f(nz(d),30,900),.002,2.4)*1.5,0),(ad(f(nz(d*.5),600,5000),.001,5)*.9,0),(ad(f(nz(d),20,180),.05,1.4)*1.4,.05)])
out('move',ad(sw(.06,880,1180,1,'sq'),.002,1.5),.35); out('ok',add([(ad(sw(.09,740,760,1,'sq'),.002,1),0),(ad(sw(.26,1480,1490,1,'sq'),.002,2),.08)]),.45); out('back',ad(sw(.16,620,300,1,'sq'),.002,1),.35)
out('step',rev(add([(boom(.7,40),0),(metal(.5,.55,5)*.35,.015),(ad(f(nz(.35),300,2500),.002,3)*.5,.03)]),.9,.25))
out('servo',swell(sw(.42,180,420,1,'saw',.02,30)*.4+sw(.42,900,1700,1,'tri')*.25+f(nz(.42),1500,6000)*.15,.15,.3),.6)
out('clang',rev(add([(metal(1.3,1,4),0),(ad(f(nz(.12),800,9000),.001,3)*1.2,0),(boom(.4,60)*.7,0)]),1.4,.35)); out('hit',rev(add([(boom(.8,45),0),(metal(.8,.7,4)*.7,.005),(ad(f(nz(.2),500,8000),.001,4)*1.3,0)]),1.,.3))
out('guard',rev(add([(metal(1.6,1.6,3),0),(ad(sw(1.2,2400,2350,1,'sin',.004,14),.002,2)*.8,0),(ad(f(nz(.1),2000,9000),.001,3),0)]),1.4,.4))
out('boom',rev(boom(1.8),1.6,.35)); out('boom2',rev(add([(boom(2.6,38),0),(boom(2.0,50)*.8,.22),(boom(2.4,34)*.9,.5),(f(nz(3.2),20,140)*np.exp(-t(3.2)*1.1)*1.6,.1)]),2.4,.45))
out('beam',swell(sw(2.6,220,330,1,'saw',.22,23)*.5+sw(2.6,880,1250,1,'sq',.18,31)*.22+f(nz(2.6),900,7000)*.35+sw(2.6,60,75,1,'sq')*.5,.05,.2),.8)
out('beam2',swell(sw(2.0,1400,500,1,'saw',.3,17)*.45+sw(2.0,95,70,1,'sq',.1,40)*.6+f(nz(2.0),500,5000)*.4,.04,.25),.8)
out('rocket',add([(ad(f(nz(.5),200,6000),.001,3)*1.6,0),(ad(sw(.5,90,45),.001,2)*1.5,0),(swell(f(nz(1.7),300,4200)*.9+sw(1.7,420,980,.6,'saw',.05,26)*.35,.05,.55),.06)]),.85)
out('jet',swell(f(nz(2.6),180,5200)*1.0+sw(2.6,300,1250,.7,'saw',.02,40)*.25+sw(2.6,70,95,1,'saw')*.5,.35,.3),.85)
x=f(nz(3.0),150,3000)*.9+sw(3.0,92,92,1,'saw')*.35+sw(3.0,640,640,1,'saw',.015,12)*.12; k=int(.5*SR); x[:k]=x[:k]*np.linspace(0,1,k)+x[-k:]*np.linspace(1,0,k); out('jetloop',x[:-k],.6)
x=f(nz(2.5),500,5200)*(.75+.25*np.sin(2*np.pi*3.2*t(2.5)))+sw(2.5,150,150,1,'tri')*.25; x[:k]=x[:k]*np.linspace(0,1,k)+x[-k:]*np.linspace(1,0,k); out('slideloop',x[:-k],.5)
out('charge',np.linspace(.15,1,int(1.8*SR))*(sw(1.8,160,1650,1.4,'saw',.03,18)*.45+sw(1.8,320,3300,1.4,'sin')*.4+f(nz(1.8),1500,8000)*.2),.75)
out('eye',rev(add([(ad(sw(.9,1250,3400,.35,'sin',.02,22),.01,1.2),0),(ad(sw(.9,2500,5100,.35,'tri'),.01,1.6)*.4,.0),(ring(.9,[(3136,1),(4186,.8),(6272,.5)],3)*.5,.12)]),1.6,.6),.75)
out('slash',rev(add([(swell(f(nz(.32),900,9000),.35,.4)*1.3,0),(ad(sw(.32,3000,500,.6,'saw'),.01,1.5)*.3,0),(metal(1.1,2.3,3.5)*.6,.16)]),1.2,.35)); out('whoosh',swell(f(nz(.55),250,3000),.45,.4),.7)
out('thunder',rev(add([(ad(f(nz(.35),1200,10000),.001,2)*np.sign(np.sin(2*np.pi*47*t(.35)))*1.2,0),(boom(2.2,44)*1.1,.08),(ad(f(nz(.3),900,9000),.001,3),.22),(ad(f(nz(.5),700,8000),.001,3)*.8,.45)]),2.,.4))
out('zap',swell(f(nz(1.6),1500,9000)*(np.sin(2*np.pi*60*t(1.6))>0)*.7+sw(1.6,120,118,1,'sq',.2,33)*.5+sw(1.6,1900,1500,1,'saw',.35,45)*.2,.02,.15),.7)
out('dock',rev(add([(boom(.5,60),0),(metal(.9,.8,4),.0),(metal(.7,1.25,5)*.9,.26),(boom(.3,80)*.8,.26),(ad(f(nz(.7),2500,9000),.01,1.5)*.5,.36)]),1.2,.35))
out('alarm',np.concatenate([sw(.42,520,1040,1,'sq')*.6+sw(.42,522,1046,1,'saw')*.4]*4),.45); out('gem',rev(ring(.7,[(1568,1),(2093,.7),(3136,.6),(4186,.3)],3),1.,.4),.55); out('gem2',rev(add([(ring(.6,[(1568,1),(3136,.5)],3),0),(ring(.6,[(2093,1),(4186,.5)],3),.07),(ring(.9,[(3136,1),(6272,.4)],3),.14)]),1.2,.4),.6)
out('henshin',rev(add([(ad(sw(1.4,400,2600,.5,'tri',.05,16),.02,.8)*.6,0)]+[(ring(.8,[(f0,1),(f0*2,.5)],3)*.5,i*.09) for i,f0 in enumerate([1047,1319,1568,2093,2637,3136,4186])]),1.8,.5),.7)
out('splash',rev(ad(f(nz(2.6),250,6500),.08,1.6)+ad(f(nz(2.6),30,240),.05,1.5)*1.3,1.4,.3),.85); out('hurt',rev(add([(boom(.9,50),0),(ad(sw(.7,900,120,.5,'sq',.2,28),.002,1.5)*.5,0),(ad(f(nz(.5),1000,9000),.001,2)*.7,.02)]),1.,.3))
d=1.9; g=np.sin(2*np.pi*31*t(d)); r=sw(d,150,62,.8,'saw',.09,11)*(1+.7*g)+sw(d,233,97,.8,'saw',.12,9)*.8+f(nz(d),300,2600)*.8; out('roar',rev(swell(f(r,90,3600),.08,.45),1.6,.4),.9)
r=sw(1.0,320,110,.8,'saw',.12,15)*(1+.7*np.sin(2*np.pi*43*t(1.0)))+f(nz(1.0),600,4200)*.8; out('screech',rev(swell(f(r+sw(1.0,1900,700,.7,'saw',.1,24)*.5,200,7000),.05,.5),1.2,.4),.85)
out('power',rev(add([(ad(sw(.8,220,880,.5,'saw',.01,9),.01,1)*.5,0),(ad(sw(.8,440,1760,.5,'sq'),.01,1.2)*.25,0),(boom(.6,55)*.8,0)]),1.4,.45),.8); out('heal',rev(sum(add([(ring(.6,[(q,1),(q*2,.3)],2.5),i*.08)]+[(np.zeros(int(1.4*SR)),0)])[:int(1.4*SR)] for i,q in enumerate([523,659,784,1047,1319])),1.2,.4),.6)
out('fail',add([(ad(sw(.22,220,180,1,'sq'),.002,.8),0),(ad(sw(.34,160,120,1,'sq'),.002,1),.18)]),.45)
