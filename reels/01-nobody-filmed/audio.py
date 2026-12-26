# original soundtrack synthesised from scratch, 120 bpm, 16 s
import numpy as np, wave, os
sr=48000;N=16*sr;L=np.zeros(N);Rr=np.zeros(N);g=np.random.default_rng(3)
def add(x,t,v=1,pan=0):
    i=int(t*sr);x=x[:max(0,N-i)];L[i:i+len(x)]+=x*v*(1-max(0,pan));Rr[i:i+len(x)]+=x*v*(1+min(0,pan))
T=lambda d:np.arange(int(d*sr))/sr
def hp(x,k=1):
    for _ in range(k): x=np.diff(x,prepend=0)
    return x
def lp(x,fc):
    X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/sr);return np.fft.irfft(X/(1+(f/fc)**4),len(x))
def kick():
    t=T(.35);return np.sin(2*np.pi*(48*t+ 9*(1-np.exp(-t*28))))*np.exp(-t*9)+.3*hp(g.normal(size=len(t)))*np.exp(-t*300)
def clap():
    t=T(.22);n=hp(lp(g.normal(size=len(t)),5000));return n*(np.exp(-t*22)+sum(np.exp(-np.abs(t-d)*500) for d in(.0,.011,.022)))*1.6
def hat(d=60):
    t=T(.12);return hp(g.normal(size=len(t)),2)*np.exp(-t*d)*.25
def bass(f,d):
    t=T(d);x=sum(np.sin(2*np.pi*f*k*t)/k for k in range(1,14));return lp(x,520)*np.minimum(1,t*200)*np.exp(-t*3)*np.minimum(1,(d-t)*80)
def pluck(f,d=.45):
    t=T(d);return sum(np.sin(2*np.pi*f*k*t+.3*k)*np.exp(-t*(6+4*k))/k for k in range(1,7))
def fizz(d=.8):
    t=T(d);n=hp(g.normal(size=len(t)))*np.minimum(1,t*120)*np.exp(-t*5);c=(g.random(len(t))>.9985)*g.normal(size=len(t))*3*np.exp(-t*2);return n*.8+lp(c,9000)
def rise(d):
    t=T(d);n=hp(g.normal(size=len(t)));return n*(t/d)**3
def click():
    t=T(.03);return np.sin(2*np.pi*(1700+g.random()*900)*t)*np.exp(-t*190)
m=lambda n:440*2**((n-69)/12)
root=[33,33,29,31]
def groove(a,b,full=True):
    for i in range(int((b-a)*8)):
        t=a+i/8;s=i%16;ro=root[int(t//2)%4]
        if s%4==0:add(kick(),t,.85)
        if s%8==4 and full:add(clap(),t,.5)
        if s%2==0:add(hat(28 if s%4==2 else 80),t+(.008 if s%4 else 0),.55,.25)
        if s in(0,3,6,10,11,14):add(bass(m(ro+(12 if s in(6,14) else 0)),.2),t,.33)
        if full and s in(0,3,6,8,11,14):
            for j,n in enumerate((0,3 if ro==33 else 4,7)):add(pluck(m(ro+36+n+(12 if s==14 else 0))),t,.085,(-.4,0,.4)[j])
add(fizz(1.1),0,.55);groove(0,2,False)
for i in range(4):add(kick(),2+i*.5,.95);add(clap(),2+i*.5,.6);add(bass(m(33+[0,3,5,7][i]),.42),2+i*.5,.42)
for i in range(38):add(click(),4.15+i*2.2/38+g.random()*.02,.13,g.random()*.6-.3)
for i in range(4):add(bass(m(21+12),.9),4+i,.2);add(kick(),4+i,.4)
add(rise(1.8),6.1,.45)
groove(8,15.5)
for i in range(4):add(fizz(.6),8+i,.5,(-.3,.3)[i%2])
add(fizz(1),12,.5)
for n in(45,57,60,64,69):add(pluck(m(n),1),15.5,.13)
add(kick(),15.5,.9);add(clap(),13,.1)
x=np.stack([L,Rr],1);x=np.tanh(x*1.15);x/=np.abs(x).max()/.58;x[-2400:]*=np.linspace(1,0,2400)[:,None]
w=wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'audio.wav'),'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes())
