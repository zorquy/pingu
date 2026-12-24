# El brillo de una carta holo o reverse bajo la luz: lo oscuro se aclara, salen rayas, estrellas y colores, y no
# donde estaban en el escaneo. Sin esto, las holo antiguas no se reconocían (el fondo negro se ve gris).
import cv2,numpy as np
def brillo(img,r):
    h,w=img.shape[:2]; a=img.astype(np.float32); que=r.random(); m=np.zeros((h,w),np.float32)
    # dónde brilla: la ventana del dibujo (holo de siempre), todo menos la ventana (reverse) o la carta entera
    y0,y1,x0,x1=int(h*r.uniform(.09,.13)),int(h*r.uniform(.46,.54)),int(w*r.uniform(.05,.1)),int(w*r.uniform(.9,.95))
    if que<.55: m[y0:y1,x0:x1]=1
    elif que<.78: m[:]=1; m[y0:y1,x0:x1]=0
    else: m[:]=1
    m=cv2.GaussianBlur(m,(0,0),1.2); yy,xx=np.mgrid[0:h,0:w].astype(np.float32); t=r.uniform(0,np.pi) if r.random()<.6 else r.choice([0,np.pi/2])+r.normal(0,.06); g=(np.cos(t)*xx+np.sin(t)*yy)/w; tipo=r.random()
    if tipo<.4: # rayas finas o anchas
        n=int(r.integers(6,60)); f=np.interp(((g-g.min())/(np.ptp(g)+1e-6)*n).ravel(),np.arange(n+1),cv2.GaussianBlur(r.random((1,n+1)).astype(np.float32),(0,0),r.uniform(.3,1.5))[0]).reshape(h,w); f=(f-f.min())/(np.ptp(f)+1e-6)
    elif tipo<.75: # manchas y estrellas
        k=r.uniform(2,14); f=cv2.resize(r.random((max(2,int(h/k)),max(2,int(w/k)))).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC); f=np.clip((f-r.uniform(.2,.7))*r.uniform(1.5,4),0,1)
    else: f=np.clip(.5+.5*np.sin(g*r.uniform(3,14)+r.uniform(0,6.28)),0,1) # un velo grande
    v=np.clip(.5+.5*np.cos(g*r.uniform(1,8)+r.uniform(0,6.28)),0,1)*r.uniform(.4,1)+r.uniform(0,.5) # la luz da en un trozo
    if r.random()<.55: # arcoíris
        tono=((g*r.uniform(40,400)+r.uniform(0,180)+f*r.uniform(0,60))%180).astype(np.uint8); c=cv2.cvtColor(np.dstack([tono,np.full_like(tono,int(r.uniform(30,170))),np.full_like(tono,255)]),cv2.COLOR_HSV2BGR).astype(np.float32)
    else: c=np.full((h,w,3),r.uniform(170,255),np.float32)*(1+r.normal(0,.07,3))
    gris=a.mean(2)/255; osc=np.clip(1.15-gris*r.uniform(.3,1),0,1) # lo oscuro es lo que más cambia
    k=(m*np.clip(r.uniform(.05,.6)+f*r.uniform(.25,.85),0,.92)*np.clip(v,0,1)*osc)[...,None]
    a=a*(1-k)+c*k
    if r.random()<.35: a=a+(a.mean(2,keepdims=True)-a)*m[...,None]*r.uniform(.2,.7) # y pierde color
    return np.clip(a,0,255).astype(np.uint8)
if __name__=='__main__':
    r=np.random.default_rng(3); S=[]
    for i in ('ex1-102','base1-4','sv06-214','neo1-9'):
        a=cv2.imread(f'low/{i}.webp'); a=cv2.resize(a,(200,275)); S.append(np.hstack([a]+[brillo(a,r) for _ in range(8)]))
    cv2.imwrite('brillo.png',np.vstack(S))
