# photo of 5 cans -> wrap-around label textures + flat logo art.  python3 prep.py photo.jpg
import cv2,numpy as np,sys,os
here=os.path.dirname(os.path.abspath(__file__));im=cv2.imread(sys.argv[1]);H,W=im.shape[:2]
Y0,Y1=221,866;S=4
def shock(a,n):
    a=a.astype(np.float32);k=np.ones((3,3),np.uint8)
    for _ in range(n):
        g=cv2.GaussianBlur(a.mean(2),(0,0),2.2);l=cv2.Laplacian(g,cv2.CV_32F,ksize=5)[...,None]
        a=np.where(l<0,a+.35*(cv2.dilate(a,k)-a),a+.35*(cv2.erode(a,k)-a))
    return a.clip(0,255).astype(np.uint8)
prof=[]
for i,cx in enumerate((176.5,493.5,809.5,1124.5,1438.5)):
    x0=int(cx-145);c=im[:,x0:x0+290];m=c.max(2)>48
    L=[];Rr=[]
    for y in range(Y0,Y1+1):
        q=np.where(m[y])[0];L.append(q[0]);Rr.append(q[-1])
    L=np.array(L,float);Rr=np.array(Rr,float)
    f=lambda a:np.convolve(np.pad(cv2.medianBlur(a.astype(np.float32).reshape(-1,1),5).ravel(),6,mode='edge'),np.ones(13)/13,'valid')
    L,Rr=f(L),f(Rr)
    # mid-body is a straight cylinder: use its median extents
    a,b=300-Y0,830-Y0;mc=(np.median(L[a:b])+np.median(Rr[a:b]))/2;rad=(np.median(Rr[a:b])-np.median(L[a:b]))/2
    hw=np.minimum((Rr-L)/2,rad);hw[a:b]=rad;prof.append(hw/rad);print(i,round(mc+x0,1),round(rad,1),[round(v,2) for v in (hw/rad)[[0,10,20,30,40,50,60,-30,-20,-10,-1]]])
    den=cv2.bilateralFilter(cv2.medianBlur(cv2.bilateralFilter(c,9,60,4),3),9,45,4)
    up=shock(cv2.resize(den,None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC),11);up=cv2.GaussianBlur(up,(0,0),1.5)
    TW,TH=2048,2048
    th=(np.arange(TW)+.5)/TW*np.pi-np.pi/2;sn=np.sin(np.clip(th,-1.38,1.38))*.985
    ys=np.linspace(0,Y1-Y0,TH)
    mx=(mc+np.outer(np.interp(ys,np.arange(len(hw)),hw),sn)).astype(np.float32)*S+S/2
    my=np.repeat((ys+Y0)[:,None],TW,1).astype(np.float32)*S+S/2
    t=cv2.remap(up,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    # undo the photo's edge falloff, then lift
    t*=np.clip(1/np.maximum(.72,np.cos(th*.62)),1,1.3)[None,:,None]*(1.25 if i==0 else 1.08)
    base=np.median(c[430:540,120:170].reshape(-1,3),0)*(1.25 if i==0 else 1.08)
    w=np.clip((np.pi/2-np.abs(th))/.12,0,1);w=(w*w*(3-2*w))[None,:,None]
    t=t*w+base*(1-w);t=t.clip(0,255).astype(np.uint8)
    cv2.imwrite(f'{here}/tex/label{i}.jpg',np.hstack([t,t]),[1,93])
    if i==0:
        # flat art: white crown + wordmark, and grey face, as alpha masks
        big=cv2.resize(c[225:785,int(mc-128):int(mc+128)],None,fx=6,fy=6,interpolation=cv2.INTER_CUBIC).astype(np.float32)
        rg=cv2.GaussianBlur(big[...,2],(0,0),5) # red channel: 0 on blue, high on grey/white
        a=np.clip((rg-58)/20+.5,0,1);n,lab,st,ce=cv2.connectedComponentsWithStats((a>.5).astype(np.uint8))
        keep=[k for k in range(1,n) if st[k,4]>1500];h=len(a)
        for name,sel in(('face',lambda k:ce[k][1]<.68*h),('logo',lambda k:ce[k][1]>=.68*h)):
            m2=cv2.dilate(np.isin(lab,[k for k in keep if sel(k)]).astype(np.uint8),np.ones((9,9)));o=a*m2
            ys,xs=np.where(o>.5);o=o[ys.min():ys.max()+1,xs.min():xs.max()+1];print(name,o.shape)
            cv2.imwrite(f'{here}/tex/{name}.png',np.dstack([np.full_like(o,255)]*3+[o*255]).astype(np.uint8))
print('mean profile',[round(float(v),3) for v in np.mean(prof,0)[[0,6,12,18,24,30,36,42,48,55,65,-35,-28,-21,-14,-7,-1]]])
