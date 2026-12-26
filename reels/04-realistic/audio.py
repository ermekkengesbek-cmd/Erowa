# sound design for the photoreal latte film: ice on glass, milk pour, soft piano. 24 fps timing, 9 s
import numpy as np, wave, os
sr=48000;DUR=9.0;N=int(DUR*sr);L=np.zeros(N);Rr=np.zeros(N);g=np.random.default_rng(5)
def add(x,t,v=1,pan=0):
    i=max(0,int(t*sr));x=x[:max(0,N-i)];L[i:i+len(x)]+=x*v*(1-max(0,pan));Rr[i:i+len(x)]+=x*v*(1+min(0,pan))
T=lambda d:np.arange(int(d*sr))/sr
nz=lambda n:g.normal(size=n)
def filt(x,lo,hi):
    X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/sr);return np.fft.irfft(X/(1+(f/hi)**4)*((f/lo)**2/(1+(f/lo)**2)),len(x))
def ice(v=1):
    # inharmonic glass modes + a dull ice knock
    t=T(1.1);b=g.uniform(1750,2350)*(1.05 if v<.6 else 1);x=sum(a*np.sin(2*np.pi*b*r*t+g.uniform(0,6))*np.exp(-t*d) for r,a,d in((1,.5,7),(1.58,.35,11),(2.41,.3,16),(3.37,.18,24),(4.6,.1,34)))
    k=T(1.1);x+=filt(nz(len(k)),700,5200)*np.exp(-k*130)*3+np.sin(2*np.pi*430*k)*np.exp(-k*70)*.6
    return x*np.minimum(1,t*3000)
def pour(d):
    t=T(d);n=nz(len(t));pitch=np.linspace(330,720,len(t));ph=2*np.pi*np.cumsum(pitch*(1+.05*np.sin(2*np.pi*5.3*t)))/sr
    x=filt(n,20,260)*3.4*np.sin(ph)+filt(nz(len(t)),1500,6500)*.16
    for _ in range(int(d*34)):
        k=g.integers(0,len(t)-4000);tt=T(g.uniform(.03,.07));f=pitch[k]*g.uniform(.9,2.2);x[k:k+len(tt)]+=np.sin(2*np.pi*(f*tt+f*3*tt**2))*np.exp(-tt*65)*g.uniform(.1,.5)
    return x*np.minimum(1,t*9)*np.minimum(1,(d-t)*4)
def piano(n,d=4):
    t=T(d);f=440*2**((n-69)/12);x=sum(np.sin(2*np.pi*f*k*np.sqrt(1+.0004*k*k)*t)*np.exp(-t*(1.1+.55*k))/k**1.5 for k in range(1,10));return (x+filt(nz(len(t)),100,900)*np.exp(-t*60)*.5)*np.minimum(1,t*350)*np.minimum(1,(d-t)*3)
import json
last={}
for s,j,x in sorted(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'hits.json'))),key=lambda q:-q[1]): # strongest knock wins
    if s>2.55 or any(abs(s-q)<.06 for q in last):continue
    last[s]=1;v=min(1,.25+j*3.2);add(ice(v),s,v*.26,max(-.5,min(.5,x*1.8)))
add(pour(3.45),2.62,.42)
for k in range(4):add(ice(.3),3.2+k*.8+g.uniform(-.1,.1),.045,g.uniform(-.4,.4))
for t0,ns in((0,(45,60,64)),(2.583,(41,57,60,64)),(4.4,(48,55,64,67)),(6.167,(43,59,62,67)),(7.4,(48,60,64,67,71))):
    for j,n in enumerate(ns):add(piano(n),t0+j*.055,.13 if j else .17,(-.3,.25,-.1,.35,.1)[j])
for t0,n in((1.3,72),(3.5,69),(5.3,72),(6.8,74),(8.0,79)):add(piano(n,3),t0,.075,.3)
rm=filt(nz(N),60,900)*.012;L+=rm;Rr+=filt(nz(N),60,900)*.012
# small room
for ch in(L,Rr):
    ir=nz(int(.9*sr))*np.exp(-T(.9)*7);ir=filt(ir,200,5000);n=N+len(ir);w=np.fft.irfft(np.fft.rfft(ch,n)*np.fft.rfft(ir,n),n)[:N];ch+=w*.012
x=np.stack([L,Rr],1);x=np.tanh(x*1.6);x/=np.abs(x).max()/.75;x[-24000:]*=np.linspace(1,0,24000)[:,None]**1.5
w=wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'audio.wav'),'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes())
