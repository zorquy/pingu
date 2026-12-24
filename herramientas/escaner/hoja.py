# Una hoja de álbum entera (tanda 1683): se inventa la foto, se mira cada hueco como hará el móvil y se cuenta.
import sys,json,time,numpy as np,cv2,os
sys.argv=['x','final3','dibujo','0','x']; exec(open('tuberia.py').read().split("if __name__")[0])
from sim import fondo
from sim2 import pega
def pagina(a):
    s,filas,cols,W=a; r=np.random.default_rng(s); H=int(W*4/3); im=fondo(r,H,W).astype(np.float32)*.6 if r.random()<.5 else np.full((H,W,3),r.uniform(10,70),np.float32)
    pw=W*r.uniform(.86,.97); cw=pw/cols; ch=cw/P*r.uniform(1.0,1.04); ph=ch*filas
    if ph>H*.98: k=H*.95/ph; cw*=k; ch*=k; pw*=k; ph*=k
    x0=(W-pw)/2+r.normal(0,W*.012); y0=(H-ph)/2+r.normal(0,H*.012); q0=np.float32([[x0,y0],[x0+pw,y0],[x0+pw,y0+ph],[x0,y0+ph]]); q1=q0+r.normal(0,W*.02,(4,2)).astype(np.float32); T=cv2.getPerspectiveTransform(q0,q1); que=[]
    for i in range(filas*cols):
        f,c=divmod(i,cols)
        if r.random()<.1: que.append(None); continue
        j=int(r.integers(len(L))); g=cv2.imread('low/'+L[j]['id'].replace('/','_')+'.webp')
        if g is None: que.append(None); continue
        m=.045+r.uniform(0,.02); cx,cy=x0+(c+.5)*cw+r.normal(0,cw*.01),y0+(f+.5)*ch+r.normal(0,ch*.01); w=cw*(1-2*m); h=w/P; t=r.normal(0,.012); R=np.array([[np.cos(t),-np.sin(t)],[np.sin(t),np.cos(t)]])
        q=np.array([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]])*[w,h]@R.T+[cx,cy]; q=cv2.perspectiveTransform(np.float32(q)[None],T)[0]; im=pega(im,g,q,r); que.append(j)
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    for f in range(filas):                       # el plástico: costuras y brillos que cruzan la hoja
        for c in range(cols):
            p=cv2.perspectiveTransform(np.float32([[[x0+c*cw,y0+f*ch],[x0+c*cw+cw,y0+f*ch],[x0+c*cw+cw,y0+f*ch+ch],[x0+c*cw,y0+f*ch+ch]]]),T)[0]; o=im.copy(); cv2.polylines(o,[np.int32(p)],True,(190,190,190),max(1,W//500)); im=im*.6+o*.4
    for _ in range(int(r.integers(1,4))): t=r.uniform(0,6.28); g=np.cos(t)*xx/W+np.sin(t)*yy/H; im=im+(np.exp(-((g-r.uniform(g.min(),g.max()))/r.uniform(.015,.08))**2)*r.uniform(30,150))[...,None]
    im=im*r.uniform(.6,1.2)*(1+r.normal(0,.06,3)); im=cv2.GaussianBlur(np.clip(im,0,255).astype(np.uint8),(0,0),r.uniform(.4,1.6)*W/1200); im=np.clip(im+r.normal(0,r.uniform(1,7),im.shape),0,255).astype(np.uint8)
    # lo que hace el móvil: la rejilla en el centro, con el margen de su marco
    R=[]; mw=W*.94; gw=mw/cols; gh=gw/P*1.02
    if gh*filas>H*.97: k=H*.95/(gh*filas); gw*=k; gh*=k
    X,Y=(W-gw*cols)/2,(H-gh*filas)/2
    for i in range(filas*cols):
        f,c=divmod(i,cols); cx,cy=X+(c+.5)*gw,Y+(f+.5)*gh; mejor=None
        for k in ESC:
            w=gw*k; q,hay=mira(im,(cx-w/2,cy-w*2/3,w,w*4/3))
            if hay<0: continue
            d=lambda i,j: np.hypot(*(q[i]-q[j])); w=max((d(0,1)+d(2,3))/2,(d(0,3)+d(1,2))/2*P)*1.3; o=q.mean(0); q2,h2=mira(im,(o[0]-w/2,o[1]-w*2/3,w,w*4/3)); q=q2 if h2>0 else q; o=q.mean(0)
            if abs(o[0]-cx)>gw*.45 or abs(o[1]-cy)>gh*.45: continue
            z=corre(H_(),recta(im,q,128,176)); z/=np.linalg.norm(z); p=G@z; u=np.argsort(-p)[:3]
            if mejor is None or p[u[0]]>mejor[1]: mejor=(u.tolist(),float(p[u[0]]),float(p[u[0]]-p[u[1]]))
            if mejor[1]>.8: break
        R.append((que[i],mejor))
    if s<3: cv2.imwrite(f'hoja{s}.jpg',im)
    return R
def H_(): return globals()['H']
if __name__=='__main__':
    for ESC in ([1.3],[1.3,1.15,1.5]):
        for f,c in ((3,3),(3,4),(2,2)):
            t=time.time()
            with Pool(4,ini,(False,)) as p: R=sum(p.map(pagina,[(k,f,c,1100) for k in range(12)]),[])
            con=[x for x in R if x[0] is not None]; sin=[x for x in R if x[0] is None]; b=[x for x in con if x[1]]
            print(ESC,f'{f}x{c}',len(con),'vistas %.0f'%(100*len(b)/len(con)),'1ª %.1f'%(100*np.mean([bool(x[1]) and x[1][0][0]==x[0] for x in con])),'en 3 %.1f'%(100*np.mean([bool(x[1]) and x[0] in x[1][0] for x in con])),'segura y no era %.1f'%(100*np.mean([bool(x[1]) and x[1][0][0]!=x[0] and x[1][1]>.5 and x[1][2]>.06 for x in con])),'hueco vacío que parece carta %.0f'%(100*np.mean([bool(x[1]) and x[1][1]>.5 for x in sin])) if sin else '',int(time.time()-t),'s',flush=True)
