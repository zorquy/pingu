# La escena: lo que ve la cámara en el marco y un poco más alrededor, con la carta donde sea.
import cv2,numpy as np
from sim import fondo
AR=0.716
def quad(cx,cy,w,ang,r,per):
    h=w/AR; p=np.array([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]])*[w,h]; R=np.array([[np.cos(ang),-np.sin(ang)],[np.sin(ang),np.cos(ang)]]); return p@R.T+[cx,cy]+r.normal(0,per,(4,2))*[w,h]
def pega(a,img,q,r):
    H,W=a.shape[:2]; h,w=img.shape[:2]; M=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),np.float32(q))
    esq=np.zeros((h,w),np.uint8); rad=max(1,int(w*r.uniform(.03,.055))); cv2.rectangle(esq,(rad,0),(w-rad,h),255,-1); cv2.rectangle(esq,(0,rad),(w,h-rad),255,-1)
    for x,y in ((rad,rad),(w-rad-1,rad),(rad,h-rad-1),(w-rad-1,h-rad-1)): cv2.circle(esq,(x,y),rad,255,-1)
    m=cv2.warpPerspective(esq,M,(W,H)).astype(np.float32)[...,None]/255
    if r.random()<.6: # sombra en la mesa
        s=cv2.GaussianBlur(np.roll(m,(int(r.integers(0,5)),int(r.integers(-4,5))),(0,1)),(0,0),r.uniform(1,5)); a=a*(1-(s if s.ndim==3 else s[...,None])*r.uniform(.2,.7))
    return a*(1-m)+cv2.warpPerspective(img,M,(W,H),flags=cv2.INTER_AREA).astype(np.float32)*m
def escena(img,otras,r,W=192,suave=False):
    """Devuelve la foto (BGR) y las cuatro esquinas de 0 a 1. suave = la carta bien puesta en el marco."""
    H=int(round(W*4/3)); k=r.random()
    if k<.25 and otras:
        o=otras[int(r.integers(len(otras)))]; z=int(r.integers(6,min(o.shape[:2])//2)); y,x=int(r.integers(0,o.shape[0]-z)),int(r.integers(0,o.shape[1]-z)); a=cv2.resize(o[y:y+z,x:x+z],(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32)
    else: a=fondo(r,H,W)
    w=W*(r.uniform(.66,.82) if suave else r.uniform(.5,.97)); ang=np.deg2rad(r.normal(0,2.5 if suave else 6)); 
    if not suave and r.random()<.08: ang=np.deg2rad(r.uniform(-30,30))
    cx,cy=W*(.5+r.normal(0,.025 if suave else .06)),H*(.5+r.normal(0,.02 if suave else .05)); q=quad(cx,cy,w,ang,r,.012 if suave else .022)
    # las vecinas de una hoja de álbum
    if otras and r.random()<.3:
        g=w*r.uniform(1.02,1.12); gh=w/AR*r.uniform(1.02,1.1); c,s=np.cos(ang),np.sin(ang)
        for i,j in ((-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,1),(-1,1),(1,-1)):
            if r.random()<.75: dx,dy=i*g,j*gh; a=pega(a,otras[int(r.integers(len(otras)))],quad(cx+c*dx-s*dy,cy+s*dx+c*dy,w,ang,r,.004),r)
        if r.random()<.6: a=a*r.uniform(.7,1)+r.uniform(0,60)
    # funda o cartón: un reborde claro alrededor
    if r.random()<.35: e=1+r.uniform(.02,.12); m=np.zeros((H,W),np.float32); cv2.fillPoly(m,[np.int32((q-q.mean(0))*e+q.mean(0))],1.); a=a*(1-m[...,None]*r.uniform(.1,.7))+m[...,None]*r.uniform(0,200)
    a=pega(a,img,q,r)
    # un dedo que la sujeta
    if r.random()<.3:
        i=int(r.integers(4)); t=r.uniform(.15,.85); p=q[i]*(1-t)+q[(i+1)%4]*t; f=(p-q.mean(0)); f/=np.linalg.norm(f); d=w*r.uniform(.1,.2); m=np.zeros((H,W),np.float32); cv2.line(m,tuple(int(v) for v in p-f*d*r.uniform(-.2,.6)),tuple(int(v) for v in p+f*W),1.,max(3,int(d))); m=cv2.GaussianBlur(m,(0,0),1)[...,None]; a=a*(1-m)+m*np.array([110,150,210])*r.uniform(.45,1.1)
    a=a*r.uniform(.5,1.25)*(1+r.normal(0,.09,3)); a=(a-128)*r.uniform(.7,1.15)+128
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); t=r.uniform(0,6.28); g=(np.cos(t)*xx/W+np.sin(t)*yy/H); a*=(1+r.uniform(-.4,.4)*(g-g.mean()))[...,None]
    for _ in range(int(r.integers(0,3))):
        if r.random()<.5: b=np.exp(-((g-r.uniform(g.min(),g.max()))/r.uniform(.02,.12))**2)
        else: b=np.exp(-(((xx-r.uniform(0,W))/(W*r.uniform(.04,.25)))**2+((yy-r.uniform(0,H))/(H*r.uniform(.04,.2)))**2))
        a=a+b[...,None]*r.uniform(30,200)
    a=np.clip(a,0,255).astype(np.uint8); k=r.random(); z=W/240
    if k<.45: a=cv2.GaussianBlur(a,(0,0),max(.2,r.uniform(.3,1.5)*z))
    elif k<.65:
        n=max(2,int(r.integers(3,8)*z)); K=np.zeros((n,n),np.float32); K[n//2]=1/n; K=cv2.warpAffine(K,cv2.getRotationMatrix2D((n/2-.5,n/2-.5),r.uniform(0,180),1),(n,n)); a=cv2.filter2D(a,-1,K/max(K.sum(),1e-6))
    a=np.clip(a+r.normal(0,r.uniform(1,9),a.shape),0,255).astype(np.uint8)
    return cv2.imdecode(cv2.imencode('.jpg',a,[1,int(r.integers(55,93))])[1],1),(q/[W,H]).astype(np.float32)
def endereza(a,q,W,H): return cv2.warpPerspective(a,cv2.getPerspectiveTransform(np.float32(q)*np.float32([a.shape[1],a.shape[0]]),np.float32([[0,0],[W,0],[W,H],[0,H]])),(W,H),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
