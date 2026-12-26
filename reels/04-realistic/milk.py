# 3D fluid simulation of milk poured into coffee -> wrap-around concentration maps, one per video frame.
# python3 milk.py frames pour_frames
import numpy as np,sys,time,os
from scipy.ndimage import minimum_filter as mnf,maximum_filter as mxf,map_coordinates as mc,gaussian_filter as gf
from scipy.fft import rfftn,irfftn,fftfreq,rfftfreq
from PIL import Image
NF,PF=int(sys.argv[1]),int(sys.argv[2]);OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'cache/milk')
B,LV=.09,1.04;nx,nz=(int(v) for v in os.environ.get('GRID','92,108').split(','));R=.45;dx=2*R/nx;dz=(LV-B)/nz
ri=lambda z:.375+.085*(np.maximum(0,z)/1.35)**.9
x=(np.arange(nx)+.5)*dx-R;z=(np.arange(nz)+.5)*dz+B
X,Y,Z=np.meshgrid(x,x,z,indexing='ij');X,Y,Z=(a.astype(np.float32) for a in(X,Y,Z))
solid=np.clip((ri(Z)-np.hypot(X,Y))/dx,0,1).astype(np.float32)
I=np.stack(np.meshgrid(*(np.arange(n,dtype=np.float32) for n in(nx,nx,nz)),indexing='ij'))
kx=2*np.pi*fftfreq(nx,dx)[:,None,None];ky=2*np.pi*fftfreq(nx,dx)[None,:,None];kz=2*np.pi*rfftfreq(2*nz,dz)[None,None,:]
k2=(kx**2+ky**2+kz**2);k2[0,0,0]=1
U=np.zeros((3,nx,nx,nz),np.float32);C=np.zeros((nx,nx,nz),np.float32);g=np.random.default_rng(2)
def project(U):
    # mirror in z so that the floor and the surface are walls
    V=[np.concatenate([U[0],U[0][...,::-1]],2),np.concatenate([U[1],U[1][...,::-1]],2),np.concatenate([U[2],-U[2][...,::-1]],2)]
    F=[rfftn(v,workers=4) for v in V];d=(kx*F[0]+ky*F[1]+kz*F[2])/k2
    return np.stack([irfftn(f-k*d,s=(nx,nx,2*nz),workers=4)[...,:nz].astype(np.float32) for f,k in zip(F,(kx,ky,kz))])
def adv(q,P,o=1):return mc(q,P,order=o,mode='nearest',prefilter=False)
th=(np.arange(1024)+.5)/1024*2*np.pi-np.pi;zz=np.linspace(B,LV,560)
def bake(C,f):
    # carry the last fluid cells into the wall so the glass surface samples clean values
    s0=(solid>.95).astype(np.float32);k=s0>0;E=C*s0
    for q in(1,2,3.5):
        W=gf(s0,q);F=gf(C*s0,q)/np.maximum(W,1e-6);n=(~k)&(W>.02);E=np.where(n,F,E);k=k|n
    # look into the drink: coffee dims what lies deeper, milk hides what is behind it
    C=E;o=0;w=0;tr=1.;tw=1.
    for d in np.linspace(.02,.27,14):
        r=(ri(zz)-d)[:,None];px=(np.sin(th)[None]*r+R)/dx-.5;py=(-np.cos(th)[None]*r+R)/dx-.5;pz=np.repeat(((zz-B)/dz-.5)[:,None],1024,1)
        a=np.clip(mc(C,[px,py,pz],order=1,mode='nearest'),0,1)*.42;q=np.exp(-(d-.02)/.11);o=o+tr*a*q;tr=tr*(1-a);w+=tw*.42*q;tw*=.58
    o=np.clip(o/w,0,1)[::-1];Image.fromarray((o*65535).astype(np.uint16)).save(f'{OUT}/{f:04d}.png')
if len(sys.argv)>3: # re-bake saved volumes only
    for f in range(NF):bake(np.load(f'{OUT}/{f:04d}.npy').astype(np.float32),f)
    sys.exit()
SUB=2;dt=1/24/SUB;t0=time.time()
for f in range(NF):
    for s in range(SUB):
        t=f+s/SUB
        jx,jy=.09+.03*np.sin(t*.13),-.29+.02*np.cos(t*.19);rr=np.hypot(X-jx,Y-jy)
        on=np.clip((PF-t)/4,0,1)*np.clip(t/3,0,1)
        if on>0:
            m=np.exp(-(rr/.062)**4)*(Z>LV-.12)*on;C=C+(1-C)*m.astype(np.float32);U[2]+=(-4.2-U[2])*m;U[0]+=m*g.normal()*.5;U[1]+=m*g.normal()*.5
        D=np.stack([U[0]*dt/dx,U[1]*dt/dx,U[2]*dt/dz])
        U=np.stack([adv(U[i],I-D) for i in range(3)])
        a=adv(C,I-D);b=adv(a,I+D);C=np.clip(a+.5*(C-b),adv(mnf(C,3),I-D),adv(mxf(C,3),I-D)).astype(np.float32)
        U[2]-=dt*8*(C-C.mean())
        # vorticity confinement keeps the billows crisp
        dU=[np.gradient(U[i],dx,dx,dz) for i in range(3)];w=np.stack([dU[2][1]-dU[1][2],dU[0][2]-dU[2][0],dU[1][0]-dU[0][1]]);n=np.sqrt((w**2).sum(0))
        N=np.stack(np.gradient(gf(n,1),dx,dx,dz));N/=np.sqrt((N**2).sum(0))+1e-3;U+=dt*(.5 if on>0 else .12)*dx*6*np.stack([N[1]*w[2]-N[2]*w[1],N[2]*w[0]-N[0]*w[2],N[0]*w[1]-N[1]*w[0]])
        U*=.995 if on>0 else .985
        for _ in range(2):U=project(U*solid)
    np.save(f'{OUT}/{f:04d}.npy',C.astype(np.float16));bake(C,f)
    if f%20==3 or f==NF-1:print(f,round(time.time()-t0,1),'s  milk',round(float((C*solid).sum()/solid.sum()),3),'vmax',round(float(np.abs(U).max()),2),flush=True)
