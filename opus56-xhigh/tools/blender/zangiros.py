import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import math as m
reset(); OUT = sys.argv[sys.argv.index('--')+1]
pivot('root',(0,0,0)); pivot('hips',(0,.4,9.6),'root'); pivot('spine',(0,.4,10.6),'hips'); pivot('chest',(0,.5,11.6),'spine'); pivot('jaw',(0,-.2,12.7),'chest')
pivot('neck',(0,.2,18.2),'chest'); pivot('head',(0,-1.6,20.6),'neck'); pivot('tail',(0,2.2,9.6),'hips'); pivot('tail2',(0,6.4,8.6),'tail'); pivot('tail3',(0,9.6,11.4),'tail2')
# pelvis: insect abdomen
loft('pelvis',[dict(p=(0,.4,7.6),a=.6,b=.7),dict(p=(0,.4,8.3),a=1.5,b=1.5),dict(p=(0,.4,9.4),a=2.0,b=1.75),dict(p=(0,.4,10.4),a=1.6,b=1.5)],'shell','hips',smooth=50)
plate('loin',[(-.9,10.2),(.9,10.2),(1.2,8.8),(.0,6.7),(-1.2,8.8)],-1.55,-.8,'bone','hips',inset=.12)
for k in range(3): loft('seg%d'%k,[dict(p=(0,.45,10.2+k*.55),a=1.35+.1*k,b=1.25),dict(p=(0,.45,10.35+k*.55),a=1.62+.12*k,b=1.45),dict(p=(0,.45,10.7+k*.55),a=1.4+.12*k,b=1.3)],'flesh','spine',smooth=40)
# torso: a giant demon face
loft('torso',[dict(p=(0,.6,11.6),a=1.9,b=1.55,n=2.4),dict(p=(0,.6,12.6),a=3.0,b=2.2,n=2.6),dict(p=(0,.6,14.4),a=4.1,b=2.75,n=2.7),dict(p=(0,.7,16.2),a=4.35,b=2.8,n=2.6),dict(p=(0,.9,17.6),a=3.6,b=2.4,n=2.4),dict(p=(0,1.0,18.5),a=2.1,b=1.6,n=2.2),dict(p=(0,1.0,18.8),a=.8,b=.7)],'shell','chest',seg=48,smooth=45)
C=.085
for s in (1,-1):
    plate('brow',[(.1,15.55),(1.3,15.9),(3.0,16.9),(3.75,17.7),(3.5,16.5),(2.7,15.75),(1.2,15.1),(.1,14.95)],-2.85,-1.4,'bone','chest',s=s,inset=.12,curve=C)
    plate('esock',[(.45,14.75),(1.3,15.15),(2.75,15.95),(3.05,15.2),(2.2,14.35),(1.0,14.2)],-2.4,-1.3,'black','chest',s=s,curve=C)
    plate('belleye',[(.8,14.62),(1.5,15.0),(2.6,15.6),(2.72,15.15),(2.0,14.55),(1.15,14.42)],-2.5,-1.4,'evil','chest',s=s,curve=C)
    plate('cheek',[(2.2,13.9),(3.6,15.0),(3.75,13.9),(3.0,12.6),(2.2,12.9)],-2.2,-1.0,'flesh','chest',s=s,inset=.1,curve=C)
    # shoulder spikes + back plates
    for k,(x,y,z,dx,dy,dz,r) in enumerate([(3.3,.8,17.4,2.4,.8,3.6,.75),(2.0,2.2,17.9,1.2,2.2,3.4,.7),(3.6,2.2,15.6,2.6,2.6,1.4,.7)]):
        sweep('spike%d'%k,[((x,y,z),r,r),((x+dx*.45,y+dy*.4,z+dz*.35),r*.72,r*.72),((x+dx*.85,y+dy*.8,z+dz*.75),r*.35,r*.35),((x+dx,y+dy,z+dz*1.05),.02,.02)],'bone','chest',s=s,seg=14,smooth=60)
poly_loft('noseb',[[(-.35,-2.0,15.0),(.35,-2.0,15.0),(0,-2.75,15.0)],[(-.75,-2.0,13.95),(.75,-2.0,13.95),(0,-3.0,13.85)]],'bone','chest')
# mouth: dark cavity + cannon, upper teeth fixed, jaw drops
plate('maw',[(-2.35,13.75),(2.35,13.75),(2.55,13.2),(1.9,12.0),(-1.9,12.0),(-2.55,13.2)],-2.2,-1.0,'black','chest',curve=C)
sweep('gun',[((0,-1.6,12.95),.62,.62),((0,-2.5,12.95),.62,.62),((0,-2.55,12.95),.48,.48)],'steel','chest',seg=24)
sweep('gunglow',[((0,-2.5,12.95),.44,.44),((0,-2.6,12.95),.4,.4)],'evil','chest',seg=20)
for k in range(7):
    x=-2.1+k*.7; y=-2.42+C*x*x*1.0; h=.62+.25*(k%2)
    poly_loft('tooth',[[(x-.32,y,13.82),(x+.32,y,13.82),(x+.3,y+.5,13.82),(x-.3,y+.5,13.82)],[(x-.02,y+.05,13.82-h),(x+.02,y+.05,13.82-h),(x+.02,y+.12,13.82-h),(x-.02,y+.12,13.82-h)]],'bone','chest')
plate('jawb',[(-2.65,13.2),(-1.9,12.72),(1.9,12.72),(2.65,13.2),(2.3,11.9),(1.0,11.1),(-1.0,11.1),(-2.3,11.9)],-2.75,-1.2,'flesh','jaw',inset=.14,curve=C)
for k in range(6):
    x=-1.75+k*.7; y=-2.6+C*x*x; h=.55+.22*((k+1)%2)
    poly_loft('ltooth',[[(x-.3,y,12.68),(x+.3,y,12.68),(x+.28,y+.45,12.68),(x-.28,y+.45,12.68)],[(x-.02,y+.1,12.68+h),(x+.02,y+.1,12.68+h),(x+.02,y+.16,12.68+h),(x-.02,y+.16,12.68+h)]],'bone','jaw')
# neck + cyclops mantis head (the decoy)
for k in range(5):
    t=k/4; y=.2-1.5*t; z=18.4+2.1*t
    loft('nk%d'%k,[dict(p=(0,y+.05,z-.32),a=.6-.06*t,b=.6-.06*t),dict(p=(0,y,z-.12),a=.8-.12*t,b=.8-.12*t),dict(p=(0,y-.06,z+.2),a=.6-.06*t,b=.6-.06*t)],'flesh','neck',seg=20,smooth=40)
loft('skull',[dict(p=(0,-2.1,20.0),a=.45,b=.7),dict(p=(0,-2.1,20.6),a=1.0,b=1.25,n=2.3),dict(p=(0,-1.95,21.4),a=1.35,b=1.55,n=2.3),dict(p=(0,-1.8,22.1),a=1.15,b=1.4,n=2.2),dict(p=(0,-1.6,22.6),a=.5,b=.7)],'shell','head',seg=32,smooth=60)
plate('eyesock',[(-1.15,21.75),(0,21.2),(1.15,21.75),(.9,21.0),(0,20.7),(-.9,21.0)],-3.55,-2.4,'black','head',curve=.3)
sweep('cyclops',[((0,-3.0,21.2),.36,.36),((0,-3.6,21.2),.36,.36),((0,-3.74,21.2),.22,.22)],'evil','head',seg=24,smooth=60)
for s in (1,-1):
    sweep('sickle',[((.8,-1.8,22.0),.42,.5),((2.1,-1.7,22.9),.36,.46),((3.3,-1.9,24.4),.26,.36),((3.5,-2.3,26.0),.15,.2),((2.9,-2.7,27.2),.02,.02)],'bone','head',s=s,seg=14,smooth=60)
    sweep('mand',[((.55,-2.7,20.5),.22,.26),((.95,-3.4,19.8),.18,.22),((.55,-3.9,19.1),.1,.12),((.1,-3.9,18.7),.02,.02)],'bone','head',s=s,seg=10,smooth=60)
# tail with drill
def seg(par,pts,r0,r1,n,mt):
    for k in range(n):
        t0=k/n; t1=(k+.92)/n; P=lambda t: Vector(pts[0])*(1-t)**2+Vector(pts[1])*2*t*(1-t)+Vector(pts[2])*t*t
        r=lambda t: r0+(r1-r0)*t
        sweep('ts%d'%k,[(P(t0),r(t0)*.82,r(t0)*.82),(P(t0+.3/n),r(t0),r(t0)),(P(t1-.15/n),r(t1),r(t1)),(P(t1),r(t1)*.8,r(t1)*.8)],mt,par,seg=18,smooth=40)
seg('tail',[(0,2.0,9.6),(0,4.6,7.4),(0,6.4,8.6)],1.15,.92,4,'shell'); seg('tail2',[(0,6.4,8.6),(0,8.6,9.2),(0,9.6,11.4)],.9,.7,3,'shell')
D=Vector((0,.5,1)).normalized(); B=Vector((0,9.6,11.4))
sweep('drill',[(B+D*i*.55,(1.25-.21*i)*(1 if j==0 else .78),(1.25-.21*i)*(1 if j==0 else .78)) for i in range(6) for j in (0,1)][:-1]+[(B+D*3.9,.02,.02)],'steel','tail3',seg=18,smooth=20)
for s,N in ((1,'L'),(-1,'R')):
    pivot('shoulder'+N,(s*4.5,.6,16.2),'chest'); pivot('elbow'+N,(s*6.4,.6,12.4),'shoulder'+N); pivot('wrist'+N,(s*6.9,.2,8.6),'elbow'+N)
    ball('sball',(4.7,.6,16.2),1.75,'flesh','shoulder'+N,s=s,seg=28,rows=14)
    for a in (0,60,120): sweep('sthorn',[((4.9+1.3*m.cos(radians(a)),.6,16.4+1.3*m.sin(radians(a))),.42,.42),((4.9+3.1*m.cos(radians(a)),.6,16.4+3.1*m.sin(radians(a))),.02,.02)],'bone','shoulder'+N,s=s,seg=12,smooth=60)
    sweep('ua',[((4.9,.6,15.4),.95,.95),((5.6,.6,14.2),1.0,1.0),((5.7,.6,14.0),.8,.8),((5.8,.6,13.8),1.0,1.0),((6.4,.6,12.4),.85,.85)],'shell','shoulder'+N,s=s,seg=22,smooth=35)
    ball('eb',(6.4,.6,12.4),1.05,'black','elbow'+N,s=s,seg=20,rows=10)
    sweep('fa',[((6.42,.6,12.0),1.0,1.05),((6.6,.5,11.0),1.45,1.5),((6.8,.3,9.6),1.3,1.4),((6.9,.2,8.4),.9,1.0)],'shell','elbow'+N,s=s,seg=26,smooth=40)
    sweep('fring',[((6.86,.24,9.0),1.28,1.38),((6.8,.3,9.5),1.42,1.5)],'bone','elbow'+N,s=s,seg=26)
    # scythe: hooks forward then down
    pts=[]; NN=12
    for i in range(NN+1):
        t=i/NN; a=radians(100-150*t); r=5.2; cx,cz=(-.2-4.6,8.4-5.0); 
        yy=-(r*m.sin(radians(20+135*t))-1.6)*.95; zz=8.2-8.6*t+1.2*m.sin(pi*t); w=1.15*(1-t)**.65+.02
        pts.append((yy,zz,w))
    rings=[]
    for i,(yy,zz,w) in enumerate(pts):
        j=min(i+1,NN); k=max(i-1,0); d=Vector((0,pts[j][0]-pts[k][0],pts[j][1]-pts[k][1])).normalized(); nrm=Vector((0,d.z,-d.y)); c=Vector((6.9,yy+.2,zz)); th=.3*(w/1.15)+.01
        rings.append([c+nrm*w*.9, c+Vector((th,0,0))+nrm*w*.1, c-nrm*w*.95, c+Vector((-th,0,0))+nrm*w*.1])
    poly_loft('scythe',rings,'blade','wrist'+N,s=s,smooth=18)
    ball('wr',(6.9,.2,8.3),.95,'black','wrist'+N,s=s,seg=20,rows=8)
    # digitigrade legs
    pivot('hip'+N,(s*2.1,.4,9.0),'hips'); pivot('knee'+N,(s*3.1,-1.6,5.4),'hip'+N); pivot('ankle'+N,(s*3.4,1.0,2.2),'knee'+N)
    sweep('th',[((1.8,.4,9.3),1.3,1.4),((2.4,-.2,7.9),1.65,1.7),((2.9,-1.1,6.4),1.25,1.3),((3.1,-1.6,5.4),.85,.9)],'shell','hip'+N,s=s,seg=26,smooth=45)
    ball('kn',(3.1,-1.55,5.4),1.05,'flesh','knee'+N,s=s,seg=20,rows=10)
    sweep('knsp',[((3.1,-2.2,5.6),.5,.5),((3.2,-3.9,6.8),.02,.02)],'bone','knee'+N,s=s,seg=12,smooth=60)
    sweep('sh',[((3.12,-1.4,5.2),.8,.85),((3.25,-.5,4.2),1.1,1.15),((3.35,.4,3.1),.85,.9),((3.4,1.0,2.2),.62,.66)],'shell','knee'+N,s=s,seg=24,smooth=45)
    loft('ft',[dict(p=(3.45,.2,.55),a=1.15,b=1.5,n=2.4),dict(p=(3.45,.3,1.1),a=1.2,b=1.45,n=2.4),dict(p=(3.42,.8,2.4),a=.7,b=.75)],'flesh','ankle'+N,s=s,seg=24,smooth=45)
    for q,(dx,dy) in enumerate([(-1.5,-2.6),(0,-3.4),(1.5,-2.6),(.1,3.0)]):
        sweep('claw%d'%q,[((3.45+dx*.3,.2+dy*.3,.95),.55,.6),((3.45+dx*.7,.2+dy*.7,.75),.42,.5),((3.45+dx*1.05,.2+dy*1.05,.05),.03,.03)],'bone','ankle'+N,s=s,seg=12,smooth=60)
export(OUT+'/zangiros.glb')
