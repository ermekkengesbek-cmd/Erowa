# original soundtrack: warm electric-piano groove + pours, ice, glass. 120 bpm, 16 s, synthesised
import numpy as np, wave, os
sr=48000;N=16*sr;L=np.zeros(N);Rr=np.zeros(N);g=np.random.default_rng(3)
def add(x,t,v=1,pan=0):
    i=int(t*sr);x=x[:max(0,N-i)];L[i:i+len(x)]+=x*v*(1-max(0,pan));Rr[i:i+len(x)]+=x*v*(1+min(0,pan))
T=lambda d:np.arange(int(d*sr))/sr
nz=lambda n:g.normal(size=n)
hp=lambda x:np.diff(x,prepend=0)
def lp(x,fc):
    X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/sr);return np.fft.irfft(X/(1+(f/fc)**4),len(x))
m=lambda n:440*2**((n-69)/12)
def ep(n,d):
    t=T(d);f=m(n);return np.sin(2*np.pi*f*t+1.3*np.exp(-t*5)*np.sin(2*np.pi*f*t)+.35*np.exp(-t*14)*np.sin(2*np.pi*f*9*t))*np.exp(-t*2.2)*np.minimum(1,(d-t)*30)*np.minimum(1,t*300)
def bass(n,d):
    t=T(d);f=m(n);return np.tanh(1.5*(np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)*np.exp(-t*8)))*np.exp(-t*2.5)*np.minimum(1,(d-t)*50)*np.minimum(1,t*300)
def kick():
    t=T(.3);return np.sin(2*np.pi*(50*t+6*(1-np.exp(-t*30))))*np.exp(-t*10)
def rim():
    t=T(.15);return (np.sin(2*np.pi*820*t)*.5+hp(nz(len(t)))*.8)*np.exp(-t*38)
def shk():
    t=T(.09);return hp(hp(nz(len(t))))*np.sin(np.pi*t/.09)*.16
def pour(d,a,b):
    t=T(d);n=nz(len(t));o=np.zeros(len(t));f=np.linspace(a,b,len(t));ph=2*np.pi*np.cumsum(f)/sr
    o=lp(n,240)*7*np.sin(ph)+lp(hp(n),5000)*.35
    for _ in range(int(d*45)):
        k=g.integers(0,max(1,len(t)-2500));tt=T(.045);ff=g.uniform(.8,1.5)*f[k];o[k:k+len(tt)]+=np.sin(2*np.pi*(ff*tt+ff*4*tt**2))*np.exp(-tt*80)*.5
    return o*np.sin(np.pi*t/d)**.4
def ice():
    t=T(.5);b=g.uniform(1900,2900);return sum(np.sin(2*np.pi*b*r*t)*np.exp(-t*(18+9*r))/r for r in(1,1.52,2.31,3.4))*.5
def whoosh(d=.35):
    t=T(d);return lp(hp(nz(len(t))),4500)*np.sin(np.pi*(t/d)**1.6)
def pop(f=420):
    t=T(.09);return np.sin(2*np.pi*(f*t+f*5*t*t))*np.exp(-t*42)
# dull opening: a lonely clock and room hum
t=T(2);add(lp(nz(len(t)),220)*.5,0,.12)
for i in range(4):
    c=T(.04);add(np.sin(2*np.pi*(1300 if i%2 else 1050)*c)*np.exp(-c*160),i*.5,.35)
for i in range(6):add(pop(300-i*28),.5+i*.2,.45,(-.3,.3)[i%2])
add(whoosh(.4),1.82,.8)
CH=[([60,64,67,71],36),([57,60,64,67],33),([62,65,69,72],38),([59,65,67,74],31)]
sw=lambda i:i*.25+(.035 if i%2 else 0)
for b in range(7):
    t0=2+b*2;ch,ro=CH[b%4]
    if b==6:ch,ro=CH[0]
    for s in(0,3,6):
        if b==6 and s:continue
        for j,n in enumerate(ch):add(ep(n,2 if b==6 else(.7 if s else .8)),t0+sw(s)+j*.006,.13,(-.35,.3,-.15,.35)[j])
    for s,o in((0,0),(3,0),(4,12),(6,7),(7,10)):
        if b==6 and s:continue
        add(bass(ro+o,.42),t0+sw(s),.42)
    if b==6:add(kick(),t0,.7)
    for s in range(8):
        if s in(0,3,4)and b<6:add(kick(),t0+sw(s),.62)
        if s in(2,6):add(rim(),t0+sw(s),.4,.15)
        add(shk(),t0+sw(s),.7 if s%2 else .4,-.3)
        add(shk(),t0+s*.25+.14,.3,-.3)
nl=[3,3,3,2]
for i,n in enumerate(nl):
    for j in range(n):add(pour(.34,280+j*190,430+j*210),2+2*i+.1+j*.3,.36,.1);add(pop(380+j*110),2+2*i+.3+j*.3,.35,.3)
    if i:add(whoosh(.3),1.8+2*i,.45)
for k in range(4):add(ice(),8+.95+k*.06,.4,(-.4,.3,-.1,.4)[k])
add(whoosh(.3),9.8,.45)
for k in range(4):add(pop(330+90*k),10+k*.12,.5,(-.4,.4)[k%2])
add(pop(240),10.75,.8);add(whoosh(.35),12.8,.5)
for k in(0,.12):add(ice(),13.4+k,.35)
add(pop(520),13.85,.6)
x=np.stack([L,Rr],1);x=np.tanh(x*1.1);x/=np.abs(x).max()/.52;x[-9600:]*=np.linspace(1,0,9600)[:,None]
w=wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'audio.wav'),'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes())
