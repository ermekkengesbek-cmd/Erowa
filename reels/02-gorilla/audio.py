# original soundtrack: gorilla chest-beats as the drum kit. 120 bpm, 16 s, synthesised
import numpy as np, wave, os
sr=48000;N=16*sr;L=np.zeros(N);Rr=np.zeros(N);g=np.random.default_rng(3)
def add(x,t,v=1,pan=0):
    i=int(t*sr);x=x[:max(0,N-i)];L[i:i+len(x)]+=x*v*(1-max(0,pan));Rr[i:i+len(x)]+=x*v*(1+min(0,pan))
T=lambda d:np.arange(int(d*sr))/sr
nz=lambda n:g.normal(size=n)
hp=lambda x:np.diff(x,prepend=0)
def lp(x,fc):
    X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/sr);return np.fft.irfft(X/(1+(f/fc)**4),len(x))
def chest(f=92,d=.4):
    t=T(d);b=np.sin(2*np.pi*(f*t+3.2*(1-np.exp(-t*30))))*np.exp(-t*11)+.5*np.sin(2*np.pi*f*2.3*t)*np.exp(-t*24)
    return np.tanh(2*(b+lp(nz(len(t)),1500)*np.exp(-t*55)*1.6))*.8
def boom(d=1.8):
    t=T(d);return np.tanh(2.2*np.sin(2*np.pi*(34*t+7*(1-np.exp(-t*14))))*np.exp(-t*2.3))+lp(nz(len(t)),2600)*np.exp(-t*7)*.9
def kick():
    t=T(.3);return np.tanh(2.5*np.sin(2*np.pi*(46*t+9*(1-np.exp(-t*30))))*np.exp(-t*10))
def snare():
    t=T(.25);return hp(lp(nz(len(t)),7000))*np.exp(-t*18)*1.5+np.sin(2*np.pi*190*t)*np.exp(-t*25)*.6
def hat(d):
    t=T(.1);return hp(hp(nz(len(t))))*np.exp(-t*d)*.25
def bass(f,d):
    t=T(d);x=np.tanh(3*sum(np.sin(2*np.pi*f*k*t*(1+.004*(k%2)))/k for k in range(1,16)));return lp(x,900)*np.minimum(1,t*250)*np.minimum(1,(d-t)*60)*np.exp(-t*2)
def growl(d):
    t=T(d);f=58+14*np.sin(np.pi*t/d);ph=2*np.pi*np.cumsum(f)/sr;x=sum(np.sin(ph*k+2*np.sin(2*np.pi*27*t))/k**.7 for k in range(1,22))
    x=x*(1+.8*np.sin(2*np.pi*27*t))+nz(len(t))*1.2;return np.tanh(lp(hp(lp(x,1100))*14,1300)*.5)*np.sin(np.pi*t/d)**.8
def whoosh(d=.3):
    t=T(d);return lp(hp(nz(len(t))),6000)*np.sin(np.pi*(t/d)**2)*1.2
m=lambda n:440*2**((n-69)/12)
for t0 in(0,1):add(chest(86),t0,.95,-.25);add(chest(98),t0+.25,.8,.25)
add(growl(1.7),.25,.5)
for i in range(4):add(chest(84+i*5),2+i*.5,1);add(boom(.45),2+i*.5,.4);add(whoosh(.2),2.3+i*.5,.35,(-.5,.5)[i%2])
for i in range(3):add(chest(100+i*6),3.625+i*.125,.6)
add(boom(2),4,1);add(growl(1.5),4.1,.75)
add(whoosh(.45),5.55,.6);add(chest(95),5.5,.7,-.2);add(chest(105),5.75,.7,.2)
def groove(a,b,r):
    for i in range(round((b-a)*8)):
        t=a+i/8;s=i%8
        if s in(0,3,6):add(kick(),t,.75)
        if s==4:add(snare(),t,.55)
        if s in(2,5):add(chest(96+s*4),t,.5,(-.3,.3)[s==5])
        add(hat(30 if s==6 else 90),t,.45,.2)
        if s in(0,1,3,4,6):add(bass(m(r[(i//8)%len(r)]+(12 if s==4 else 0)),.13),t,.3)
groove(6,11,[31,31,34,29,30])
for i in range(5):add(boom(.5),6+i,.35);add(whoosh(.25),6.8+i,.4)
for i in range(5):add(chest(80+i*7),11+i*.25,.95,(-.5,.5,-.3,.3,0)[i])
add(boom(1.4),12,.8)
groove(12,13.75,[31,29])
add(whoosh(.4),13.6,.6);add(boom(2),14,1);add(growl(1.3),14.05,.6)
add(chest(88),15,.8,-.2);add(chest(100),15.25,.8,.2)
x=np.stack([L,Rr],1);x=np.tanh(x*1.1);x/=np.abs(x).max()/.5;x[-3600:]*=np.linspace(1,0,3600)[:,None]
w=wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'audio.wav'),'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes())
