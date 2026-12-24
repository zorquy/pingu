import cv2,numpy as np
def fondo(r,h,w):
    k=r.integers(0,4)
    if k==0: a=np.full((h,w,3),r.integers(20,235,3),np.float32)
    elif k==1:
        c=cv2.resize(r.integers(0,255,(6,6,3)).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC); a=c
    elif k==2:
        b=np.array([60,95,140])*r.uniform(.5,1.4); a=np.tile(b,(h,w,1)).astype(np.float32); a+= (np.sin(np.arange(h)/r.uniform(3,18))[:,None,None]*r.uniform(5,25))
    else: a=np.full((h,w,3),r.uniform(10,60),np.float32)
    return np.clip(a+r.normal(0,4,(h,w,3)),0,255)
def foto(img,r,W=480,fuerza=1.0):
    """Una carta (BGR) como la vería la cámara dentro del marco: descuadrada, girada, en perspectiva, con brillo, sombra, desenfoque y ruido."""
    H=int(W/0.716); h,w=img.shape[:2]
    s=r.uniform(.84,1.06) if fuerza else 1.; ang=np.deg2rad(r.normal(0,3.2)*fuerza); dx,dy=r.normal(0,.03,2)*fuerza
    p=np.array([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]])*[W*s,H*s]; R=np.array([[np.cos(ang),-np.sin(ang)],[np.sin(ang),np.cos(ang)]]); p=p@R.T+[W*(.5+dx),H*(.5+dy)]
    p+=r.normal(0,.014,(4,2))*[W,H]*fuerza
    M=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),np.float32(p))
    esq=np.zeros((h,w),np.uint8); rad=int(w*.045); cv2.rectangle(esq,(rad,0),(w-rad,h),255,-1); cv2.rectangle(esq,(0,rad),(w,h-rad),255,-1)
    for x,y in ((rad,rad),(w-rad-1,rad),(rad,h-rad-1),(w-rad-1,h-rad-1)): cv2.circle(esq,(x,y),rad,255,-1)
    c=cv2.warpPerspective(img,M,(W,H),flags=cv2.INTER_AREA).astype(np.float32); m=cv2.warpPerspective(esq,M,(W,H)).astype(np.float32)[...,None]/255
    a=c*m+fondo(r,H,W)*(1-m)
    # luz: color, contraste, sombra de lado a lado
    a=a*r.uniform(.55,1.25)*(1+r.normal(0,.09,3)); a=(a-128)*r.uniform(.7,1.15)+128
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); t=r.uniform(0,6.28); g=(np.cos(t)*xx/W+np.sin(t)*yy/H); a*= (1+r.uniform(-.35,.35)*(g-g.mean()))[...,None]
    # brillo de la funda: una banda o una mancha
    if r.random()<.65:
        if r.random()<.5: b=np.exp(-((g-r.uniform(g.min(),g.max()))/r.uniform(.03,.16))**2)
        else: b=np.exp(-(((xx-r.uniform(0,W))/(W*r.uniform(.06,.3)))**2+((yy-r.uniform(0,H))/(H*r.uniform(.05,.25)))**2))
        a=a+b[...,None]*r.uniform(40,200)
    a=np.clip(a,0,255).astype(np.uint8)
    k=r.uniform(0,1)
    if k<.45: a=cv2.GaussianBlur(a,(0,0),r.uniform(.4,1.8))
    elif k<.7:
        n=int(r.integers(3,9)); K=np.zeros((n,n),np.float32); K[n//2]=1/n; K=cv2.warpAffine(K,cv2.getRotationMatrix2D((n/2-.5,n/2-.5),r.uniform(0,180),1),(n,n)); a=cv2.filter2D(a,-1,K/max(K.sum(),1e-6))
    a=np.clip(a+r.normal(0,r.uniform(1,9),a.shape),0,255).astype(np.uint8)
    return cv2.imdecode(cv2.imencode('.jpg',a,[1,int(r.integers(55,92))])[1],1)
