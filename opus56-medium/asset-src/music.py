# Original score for VYBER 5: 70s super-robot march idiom. Rendered from GeneralUser GS.
import sys,types,os,subprocess,numpy as np,soundfile as sf
sys.modules['pyaudio']=types.ModuleType('pyaudio')
import tinysoundfont as T
from scipy.signal import butter,sosfilt,fftconvolve
S='/private/tmp/claude-501/s/570482160830/scratchpad/'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../game/audio/'); FF=S+'tools/node_modules/ffmpeg-static/ffmpeg'; SR=44100
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def nt(s):
    p=N[s[0]]; i=1
    while s[i] in '#b': p+=1 if s[i]=='#' else -1; i+=1
    return p+12*(int(s[i:])+1)
CH={'':(0,4,7),'m':(0,3,7),'7':(0,4,7,10),'m7':(0,3,7,10),'dim':(0,3,6),'sus':(0,5,7),'M7':(0,4,7,11),'aug':(0,4,8)}
def chord(c):
    r=c[0]; i=1
    while i<len(c) and c[i] in '#b': r+=c[i]; i+=1
    return N[r[0]]+(r.count('#')-r.count('b')), CH[c[i:]]
class Song:
    def __init__(s,bpm): s.b=60/bpm; s.ev=[]; s.pr={}
    def inst(s,ch,prog,vol=100,pan=64,bank=0): s.pr[ch]=(prog,vol,pan,bank)
    def n(s,ch,t,p,d,v=100): s.ev.append((t*s.b,1,ch,p,v)); s.ev.append(((t+d)*s.b-.012,0,ch,p,0))
    def mel(s,chs,t,txt,v=105,tr=0,leg=.92):
        for tok in txt.split():
            if tok=='|': continue
            a,d=tok.split(':'); d=float(d)
            if a!='r':
                for c,o,vv in chs: s.n(c,t,nt(a)+tr+o,d*leg,int(v*vv))
            t+=d
        return t
    def drum(s,t,pat,step=.25,v=100):
        for k,row in pat.items():
            for i,c in enumerate(row):
                if c!='.': s.n(9,t+i*step,k,.1,int(v*{'x':1,'o':.7,'-':.45,'X':1.2}[c]) if v*1.2<127 else min(127,int(v*{'x':1,'o':.7,'-':.45,'X':1.2}[c])))
    def render(s,name,beats,loop=True,tail=2.5,wet=.16,gain=1.0,lo=70,hi=9500):
        sy=T.Synth(samplerate=SR,gain=-6); f=sy.sfload(S+'dl/GU.sf2')
        for ch,(p,vol,pan,bank) in s.pr.items(): sy.program_select(ch,f,bank,p,ch==9); sy.control_change(ch,7,vol); sy.control_change(ch,10,pan)
        L=beats*s.b; reps=2 if loop else 1; ev=sorted([(t+r*L,k,c,p,v) for r in range(reps) for t,k,c,p,v in s.ev],key=lambda e:(e[0],e[1])); out=[]; cur=0
        for t,k,c,p,v in ev:
            n=int(t*SR)-cur
            if n>0: out.append(np.frombuffer(bytes(sy.generate(n)),np.float32).copy()); cur+=n
            sy.noteon(c,p,min(127,max(1,v))) if k else sy.noteoff(c,p)
        n=int((L*reps+tail)*SR)-cur; out.append(np.frombuffer(bytes(sy.generate(n)),np.float32).copy()); y=np.concatenate(out).reshape(-1,2).astype(np.float64)
        rng=np.random.default_rng(1); M=int(SR*1.5); ir=rng.standard_normal((M,2))*np.exp(-np.arange(M)/M*6.5)[:,None]; ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum(0))
        w=np.stack([fftconvolve(y[:,i],ir[:,i])[:len(y)] for i in (0,1)],1); y=y+wet*w
        y=sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),y,axis=0); m=y.mean(1,keepdims=True); y=m+(y-m)*.7 # narrow 70s stereo
        if loop: a=int(L*SR); y=y[a:2*a]
        else: y[-SR//2:]*=np.linspace(1,0,SR//2)[:,None]
        y/=np.sqrt((y**2).mean())*7.2; y=np.tanh(y*1.25)*.86*gain; print(name,round(len(y)/SR,3),'peak',round(np.abs(y).max(),2),flush=True)
        sf.write(S+'work/m.wav',y.astype(np.float32),SR); subprocess.run([FF,'-y','-loglevel','error','-i',S+'work/m.wav','-c:a','libvorbis','-q:a','4.5',OUT+'m_'+name+'.ogg'],check=True)
def band(s):
    s.inst(0,56,108,56); s.inst(1,61,96,72); s.inst(2,57,92,44); s.inst(3,48,84,80); s.inst(4,33,112,64); s.inst(5,28,72,30); s.inst(6,29,60,98); s.inst(7,52,80,64); s.inst(8,60,86,84); s.inst(9,0,108,64,128); s.inst(10,47,110,60); s.inst(11,73,84,36); s.inst(12,11,78,90); s.inst(13,30,58,40); s.inst(14,24,90,50); s.inst(15,22,100,64)
TP=[(0,0,1),(1,-12,.85)]
def rhythm(s,t,chs,style='march',v=96):
    # chs: list of (chord,beats)
    for c,b in chs:
        r,q=chord(c); lo=36+r if r<8 else 24+r
        for i in range(int(b*2)):
            o=[0,0,12,0,0,7,12,7][i%8] if style!='gallop' else [0,12][i%2]
            s.n(4,t+i*.5,lo+o,.42,v+(8 if i%4==0 else 0))
        pc=[60+((r+x)%12) for x in q]
        for i in range(int(b)):   # wah-chuck guitar offbeats
            for p in pc: s.n(5,t+i+.5,p,.18,82); 
            if i%2: 
                for p in pc: s.n(5,t+i+.75,p,.12,62)
        for p in pc: s.n(3,t,p,b*.96,64); s.n(3,t,p+12,b*.96,52)
        t+=b
    return t
MARCH={36:'x...x.x.x...x...',38:'....x.......x..o',42:'x-x-x-x-x-x-x-x-',60:'..x...xx..x...x.',61:'x...x...x..x.x..',54:'..x...x...x...x.'}
FILL={36:'x...x...x...x...',38:'x.xxx.xxx.xxxxxx',47:'....x.x.........',45:'........x.x.....',43:'............x.x.',49:'x...............'}
def hits(s,t,c,d=.4,v=112):
    r,q=chord(c)
    for x in q: p=58+((r+x-10)%12); s.n(1,t,p,d,v); s.n(8,t,p+12,d,v-6); s.n(2,t,p-12,d,v)
A_ch=[('Dm',4),('Dm',4),('Bb',4),('C',4),('Gm',4),('Dm',4),('Em7',2),('A7',2),('A7',4)]
A_mel='D5:1.5 C5:.5 D5:1 A4:1 | F5:1.5 E5:.5 D5:2 | D5:1.5 C5:.5 Bb4:1 D5:1 | C5:3 r:.5 A4:.5 | Bb4:1.5 C5:.5 D5:1 G5:1 | F5:1.5 E5:.5 D5:1 A4:1 | E5:1 F5:1 E5:1 C#5:1 | E5:3 r:1'
B_ch=[('F',4),('C',4),('Dm',4),('Bb',4),('Gm',4),('A7',4),('Dm',2),('Bb',1),('C',1),('Dm',4)]
B_mel='A5:1.5 G5:.5 F5:1 C5:1 | G5:1.5 F5:.5 E5:2 | F5:1.5 E5:.5 D5:1 A4:1 | D5:3 D5:.5 E5:.5 | F5:1 D5:1 G5:1.5 F5:.5 | E5:1 C#5:1 A5:2 | D5:.75 D5:.25 F5:1 G5:.5 F5:.5 G5:1 | A5:3.5 r:.5'
def fanfare(s,t):
    s.mel([(0,0,1),(1,-12,.9),(2,-12,.9)],t,'D5:.5 D5:.25 D5:.25 A5:1.5 G5:.25 A5:.25 F5:1 | C5:.5 C5:.25 C5:.25 G5:1.5 F5:.25 G5:.25 E5:1 | D5:.5 D5:.25 D5:.25 F5:.5 G5:.5 A5:1 C6:1 | A5:3 r:1',114)
    s.mel([(8,-12,.9)],t,'A4:4 G4:4 F4:2 G4:2 E4:4',100)
    for i,c in enumerate(['Dm','C','Bb','A']): r,q=chord(c); [s.n(4,t+i*4+k*.5,36+r-(12 if r>7 else 0),.4,104) for k in range(8)]; [s.n(3,t+i*4,60+((r+x)%12),3.9,70) for x in q]; s.n(10,t+i*4,38+(r-2)%12-0,1,110)
    for i in range(3): s.drum(t+i*4,MARCH)
    s.drum(t+12,FILL); s.n(9,t,49,1,115)
def themeA(s,t,choir=False):
    rhythm(s,t,A_ch); s.mel(TP+([(7,-12,.8)] if choir else []),t,A_mel,106)
    for b in range(8): s.drum(t+b*4,FILL if b==7 else MARCH)
    for b,c in [(3,'C'),(7,'A7')]: # brass answers
        for o in (2,2.5,3): hits(s,t+b*4+o-.0,c,.22,96)
    s.mel([(3,12,.9)],t+4,'r:2 A4:.25 B4:.25 C#5:.25 D5:.25 E5:.25 F5:.25 G5:.25 A5:.25',84); s.mel([(11,12,1)],t+12,'r:1 G4:.25 A4:.25 Bb4:.25 C5:.25 D5:.25 E5:.25 F5:.25 G5:.25',90)
def themeB(s,t):
    rhythm(s,t,B_ch,v=102); s.mel(TP+[(7,-12,.95),(8,-12,.7)],t,B_mel,112); s.n(9,t,49,1,118)
    for b in range(8): s.drum(t+b*4,FILL if b in(3,7) else MARCH)
    s.mel([(3,0,1)],t,'A4:2 C5:2 | G4:2 C5:2 | A4:2 F4:2 | F4:2 Bb4:2 | Bb4:2 D5:2 | C#5:2 E5:2 | D5:2 D5:1 E5:1 | F5:4',80)
    for x in (2,3): hits(s,t+4+x,'C',.3,100)
    for o in (0,.75,1.5): hits(s,t+28+o,'Dm',.3,112)
def mk_theme():
    s=Song(138); band(s); fanfare(s,0); themeA(s,16); themeA(s,48,True); themeB(s,80); s.render('theme',112)
def mk_launch(): # bongos, vamp, rising brass
    s=Song(144); band(s)
    for k,(c,tr) in enumerate([('Dm',0),('Dm',0),('Fm',3),('Gm',5)]):
        t=k*16; rhythm(s,t,[(c,16)],v=100)
        for b in range(4): s.drum(t+b*4,{36:'x...x...x...x...',42:'x-xxx-xxx-xxx-xx',60:'x.xx.xx.x.xx.xxx',61:'.x..x..x.x..x...',64:'..x...x...x...x.',38:'....x.......x...'} if b<3 or k<3 else FILL)
        m='D4:.5 r:.5 D4:.5 F4:.5 r:.5 G4:.5 A4:1 | r:2 C5:.5 A4:.5 G4:.5 F4:.5 | D4:.5 r:.5 D4:.5 F4:.5 r:.5 G4:.5 A4:1 | C5:1 D5:3'
        s.mel([(1,0,1),(2,-12,1),(8,0,.8)]+([(0,12,.9)] if k>1 else []),t,m,104,tr); s.mel([(3,12,1)],t+4,'D4:.25 E4:.25 F4:.25 G4:.25 A4:.25 B4:.25 C5:.25 D5:.25',84,tr)
        s.mel([(11,12,.9)],t+8,'r:2 A4:.25 C5:.25 D5:.25 F5:.25 A5:1',90,tr); s.n(9,t,49,1,110)
    s.render('launch',64)
def mk_battle():
    s=Song(156); band(s)
    s1=[('Dm',4),('Dm',4),('Eb',4),('Dm',4),('Dm',4),('F',4),('Gm',2),('Eb',2),('A7',4)]
    for r in range(2):
        t=r*32; rhythm(s,t,s1,v=106); m='D5:.5 D5:.5 r:.5 D5:.5 F5:.5 D5:.5 A5:1 | Ab5:.5 G5:.5 F5:.5 D5:2.5 | Eb5:.5 Eb5:.5 r:.5 Eb5:.5 G5:.5 Eb5:.5 Bb5:1 | A5:.5 G5:.5 F5:.5 D5:2.5 | D5:.5 D5:.5 r:.5 D5:.5 F5:.5 D5:.5 A5:1 | C6:1.5 A5:.5 F5:2 | G5:1 Bb5:1 G5:1 Eb5:1 | E5:1 C#5:1 A4:2'
        s.mel([(0,0,1),(8,-12,1)] if r else [(1,-12,1),(2,-12,.9),(8,-12,.8)],t,m,108); s.n(9,t,49,1,116)
        for b in range(8): s.drum(t+b*4,FILL if b==7 else {36:'x..x..x.x..x..x.',38:'....x.......x...',42:'x-x-x-x-x-x-x-x-',60:'x.xx.xx.x.xx.xx.',61:'.x..x..x.x..x..x',56:'x...x...x...x...'})
        for b in (1,3): 
            for o in (2,2.5,3.25): hits(s,t+b*4+o,'Dm',.2,104)
        s.mel([(3,12,1)],t+16,'D4:.25 F4:.25 A4:.25 D5:.25 F5:.25 D5:.25 A4:.25 F4:.25 D4:.25 F4:.25 A4:.25 D5:.25 F5:.25 A5:.25 D6:.5 | F4:.25 A4:.25 C5:.25 F5:.25 A5:.25 F5:.25 C5:.25 A4:.25 F4:.25 A4:.25 C5:.25 F5:.25 A5:1',86)
    t=64 # bridge: tension riff
    for b,c in enumerate(['Bb','C','Dm','Dm','Bb','C','A7','A7']): rhythm(s,t+b*4,[(c,4)],v=106); s.drum(t+b*4,FILL if b==7 else MARCH); 
    s.mel([(0,0,1),(7,-12,.9),(1,-12,.8)],t,'F5:2 D5:1 F5:1 | G5:2 E5:1 G5:1 | A5:3 G5:.5 F5:.5 | D5:4 | F5:2 D5:1 F5:1 | G5:2 E5:1 G5:1 | A5:2 C#6:2 | A5:3 r:1',108)
    s.render('battle',96)
def mk_menace():
    s=Song(96); band(s); s.inst(2,58,118,60); s.inst(3,44,96,64); s.inst(12,14,90,64)
    for r in range(2):
        t=r*16; m='D2:1 D2:.5 Eb2:.5 D2:1 Ab2:1 | G2:1.5 F2:.5 Eb2:2 | D2:1 D2:.5 Eb2:.5 D2:1 A2:1 | Bb2:1 A2:1 Ab2:2'; s.mel([(2,0,1),(1,0,.9),(2,12,.9)],t,m,118)
        for b in range(16): s.n(10,t+b,38,.5,112 if b%4==0 else 84); s.n(4,t+b,26,.5,108); s.n(4,t+b+.5,26,.4,84)
        for b,c in enumerate([(62,68),(63,69),(62,68),(65,71)]): [s.n(3,t+b*4,p+o,3.9,74+r*12) for p in c for o in (0,12)]
        for b in range(4): s.drum(t+b*4,{36:'x.......x.......',49:'x...............' if b==0 else '.',66:'....x.x.....x.xx',38:'............o.oo'}); s.n(12,t+b*4,50,3,96)
        s.mel([(0,0,1),(8,-12,.8)],t+2,'r:.5 D5:.25 D5:.25 Ab5:1.5 r:5.5 | r:.5 D5:.25 D5:.25 A5:1.5',104)
    s.render('menace',32)
def mk_crisis():
    s=Song(76); band(s); s.inst(3,48,100,70)
    ch=['Dm','Bb','Gm','A7']
    for b,c in enumerate(ch): r,q=chord(c); [s.n(3,b*4,55+((r+x-7)%12),3.95,78) for x in q]; s.n(4,b*4,(36 if r<8 else 24)+r,3.8,84); s.n(10,b*4,38,1,74); s.n(10,b*4+.75,38,1,52)
    s.mel([(8,0,.9),(3,0,.9)],0,'A4:1.5 D5:.5 F5:1 E5:1 | D5:3 r:1 | D5:1.5 C5:.5 Bb4:1 G4:1 | A4:4',88); s.render('crisis',16)
def mk_hero(): # main theme at full blast for the comeback
    s=Song(146); band(s); themeB(s,0); themeA(s,32,True); themeB(s,64); s.render('hero',96)
def mk_sunset():
    s=Song(80); band(s); s.inst(0,56,84,60); s.inst(14,25,100,48); s.inst(3,49,86,72)
    ch=['Dm','Bb','C','F','Gm','Dm','Em7','A7','D','G','D','D']; ch=ch
    for b,c in enumerate(ch): 
        r,q=chord(c); base=48+r if r<8 else 36+r; nn=[base,base+12+0,]; ar=[base]+[60+((r+x)%12) for x in (q*2)[:5]]
        for i,k in enumerate([0,1,2,3,2,1,3,2]): s.n(14,b*4+i*.5,ar[k],.9,78)
        for x in q: s.n(3,b*4,60+((r+x)%12),3.95,58)
        s.n(4,b*4,(36 if r<8 else 24)+r,3.6,82)
    s.mel([(15,0,1)],0,'D5:1.5 C5:.5 D5:1 A4:1 | F5:1.5 E5:.5 D5:2 | E5:1.5 D5:.5 C5:1 G4:1 | A4:3 r:1',92); s.mel([(0,0,1),(7,-12,.6)],16,'Bb4:1.5 C5:.5 D5:1 G5:1 | F5:1.5 E5:.5 D5:1 A4:1 | E5:1 F5:1 G5:1 E5:1 | C#5:3 r:1 | F#5:1.5 E5:.5 D5:1 A5:1 | B5:2 G5:1 B5:1 | A5:4 | r:4',96); s.n(9,32,49,2,80); s.n(10,32,38,2,90); s.render('sunset',48,loop=False,tail=3)
def mk_jingles():
    s=Song(140); band(s); s.mel([(0,0,1),(1,-12,1),(7,-12,1),(8,-12,.9)],0,'D5:.5 D5:.25 D5:.25 F5:.5 A5:.5 r:.5 A5:.25 A5:.25 D6:3',116); [hits(s,o,'Dm',.3,112) for o in (0,1,1.5,2.5)]; hits(s,3,'D',3,116); s.drum(0,{36:'x.x.x.x...x.x...',38:'xxxxx.x...xxx...',60:'x.xx.xx.x.xx.xx.',49:'............x...'}); s.n(4,0,38,1,110); s.n(4,3,26,3,115); s.n(10,3,38,2,120); s.render('eyecatch',6,loop=False,tail=1.6)
    s=Song(112); band(s); s.mel([(0,0,1),(1,-12,1),(8,-12,.9)],0,'A4:.33 A4:.33 A4:.34 D5:2 C5:.5 D5:.5 | F5:1.5 E5:.25 F5:.25 A5:4',114); hits(s,1,'Dm',2,108); hits(s,4,'Bb',1.8,108); hits(s,6,'A',3.6,116); [s.n(10,x,38+o,1,112) for x,o in ((1,0),(4,-4),(6,-5))]; s.drum(5,{38:'xxxxX',49:'....x'}); [s.n(4,x,p,1.8,110) for x,p in ((1,38),(4,34),(6,33))]; s.render('title',10,loop=False,tail=1.5)
    s=Song(146); band(s); fanfare(s,0); s.ev=[e for e in s.ev if e[0]<11.9*s.b]; s.mel([(0,0,1),(1,-12,1),(2,-12,.9),(7,-12,.9),(8,-12,.9)],12,'A5:.5 A5:.5 D6:4',118); hits(s,12,'A',.8,112); hits(s,13,'D',4,120); s.drum(12,{38:'xxxxX',49:'....X',36:'x...x'}); s.n(10,13,38,3,122); s.n(4,13,26,4,118); s.render('victory',17,loop=False,tail=2)
    s=Song(126); band(s); s.mel([(0,0,1),(1,-12,1),(7,-12,.9)],0,'D5:.5 D5:.25 D5:.25 A5:1.5 F5:.5 G5:.5 A5:.5 | D6:4',118); hits(s,0,'Dm',.3); hits(s,1,'Bb',1.4); hits(s,2.5,'C',1.4); hits(s,4,'D',4,120); s.drum(0,{36:'x...x.....x.....x',38:'xxxxx.....x.xxxxx',49:'....x...........X'}); s.n(10,4,38,3,122); [s.n(4,x,p,1.4,112) for x,p in ((0,38),(1,34),(2.5,36),(4,26))]; s.render('gattai',8,loop=False,tail=2)
W=sys.argv[1:] or ['theme','launch','battle','menace','crisis','hero','sunset','jingles']
for w in W: globals()['mk_'+w]()
