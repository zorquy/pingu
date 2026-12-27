from mide import *
import sys
from sim2 import pega
F=sorted(glob.glob('poke/*.webp')); ID={l.split('\t')[0]:i for i,l in enumerate(T) if l}; IM={f:cv2.imread(f) for f in F}; F=[f for f in F if IM[f] is not None and os.path.basename(f)[:-5] in ID]
def pagina(s,torcida,filas=3,cols=3,W=900):
    r=np.random.default_rng(s); H=int(W*4/3); im=np.full((H,W,3),r.uniform(10,70),np.float32); pw=W*(r.uniform(.86,.97) if not torcida else r.uniform(.66,.9)); cw=pw/cols; ch=cw/P*1.02; ph=ch*filas
    if ph>H*.98: k=H*.95/ph; cw*=k;ch*=k;pw*=k;ph*=k
    m=.012 if not torcida else .05; x0=(W-pw)/2+r.normal(0,W*m); y0=(H-ph)/2+r.normal(0,H*m); a=0 if not torcida else np.deg2rad(r.uniform(-9,9)); q0=np.float32([[x0,y0],[x0+pw,y0],[x0+pw,y0+ph],[x0,y0+ph]]); c0=q0.mean(0); Ro=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]]); q1=np.float32((q0-c0)@Ro.T+c0+r.normal(0,W*(.02 if not torcida else .035),(4,2))); X=cv2.getPerspectiveTransform(q0,q1); que=[]
    for i in range(filas*cols):
        f,c=divmod(i,cols)
        if r.random()<.1: que.append(None); continue
        k=F[int(r.integers(len(F)))]; w=cw*.9; h=w/P; cx,cy=x0+(c+.5)*cw,y0+(f+.5)*ch; q=np.array([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]])*[w,h]+[cx,cy]; q=cv2.perspectiveTransform(np.float32(q)[None],X)[0]; im=pega(im,IM[k],q,r); que.append(ID[os.path.basename(k)[:-5]])
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    for _ in range(int(r.integers(1,4))): t=r.uniform(0,6.28); g=np.cos(t)*xx/W+np.sin(t)*yy/H; im=im+(np.exp(-((g-r.uniform(g.min(),g.max()))/r.uniform(.015,.08))**2)*r.uniform(30,130))[...,None]
    return cv2.GaussianBlur(np.clip(im,0,255).astype(np.uint8),(0,0),.8),que,cv2.perspectiveTransform(np.float32([[[x0+(i%cols+.5)*cw,y0+(i//cols+.5)*ch] for i in range(filas*cols)]]),X)[0]
D=lambda q,i,j: np.hypot(*(q[i]-q[j]))
def mirahueco(im,cx,cy,w):
    q,h=mira(im,(cx-w/2,cy-w*2/3,w,w*4/3))
    if h<0: return None
    v=max((D(q,0,1)+D(q,2,3))/2,(D(q,0,3)+D(q,1,2))/2*P)*1.3; o=q.mean(0); q2,h2=mira(im,(o[0]-v/2,o[1]-v*2/3,v,v*4/3)); return q2 if h2>0 else q
def cual(im,q): z=corre(H,recta(im,q,128,176)); z=z/np.linalg.norm(z); p=G@z; o=np.argsort(-p)[:3]; return o,float(p[o[0]])
def ahora(im,filas=3,cols=3):
    A,W=im.shape[:2]; gw=W*.94/cols; gh=gw/P*1.02
    if gh*filas>A*.97: k=A*.95/(gh*filas); gw*=k; gh*=k
    X0,Y0=(W-gw*cols)/2,(A-gh*filas)/2; R=[]
    for i in range(filas*cols):
        f,c=divmod(i,cols); cx,cy=X0+(c+.5)*gw,Y0+(f+.5)*gh; q=mirahueco(im,cx,cy,gw*1.3)
        R.append(None if q is None or abs(q.mean(0)[0]-cx)>gw*.45 or abs(q.mean(0)[1]-cy)>gh*.45 else cual(im,q))
    return R
def nuevo(im,filas=3,cols=3):
    # 1: por toda la foto, a dos tamaños, las cartas que se vean. 2: con ellas, dónde está la rejilla. 3: cada hueco.
    A,W=im.shape[:2]; Q=[]
    for w in (W/cols*.95,W/cols*1.25):
        for cy in np.arange(w*.5,A,w*.62):
            for cx in np.arange(w*.4,W,w*.5):
                q,h=mira(im,(cx-w/2,cy-w*2/3,w,w*4/3))
                if h<0: continue
                a=D(q,0,1); b=D(q,0,3); o=q.mean(0)
                if not .55<a/max(b,1)<.9 or a<W*.12 or np.hypot(o[0]-cx,o[1]-cy)>w*.22 : continue
                Q.append((o,a,b,np.arctan2(*(q[1]-q[0])[::-1]),q))
    if len(Q)<3: return [None]*(filas*cols),None
    a=np.median([x[1] for x in Q]); an=np.median([x[3] for x in Q]); Q=[x for x in Q if abs(x[1]-a)<a*.25 and abs(x[3]-an)<.25]; C=[]
    for x in Q:
        for g in C:
            if np.hypot(*(np.mean([y[0] for y in g],0)-x[0]))<a*.45: g.append(x); break
        else: C.append([x])
    C=[np.median([y[0] for y in g],0) for g in C if len(g)>=1]
    if len(C)<3: return [None]*(filas*cols),None
    pw,ph=a/.9,a/.9/P*1.02; ro=np.array([[np.cos(an),np.sin(an)],[-np.sin(an),np.cos(an)]]); U=np.array(C)@ro.T; mejor=None
    for u in U:
        for f0 in range(filas):
            for c0 in range(cols):
                g=np.array([[u[0]+(c-c0)*pw,u[1]+(f-f0)*ph] for f in range(filas) for c in range(cols)]); d=np.hypot(*(U[:,None]-g[None]).transpose(2,0,1)); j=d.argmin(1); ok=d.min(1)<pw*.3; n=len(set(j[ok])); fuera=((g@ro)<[-pw*.2,-pw*.2]).any()or((g@ro)>[W+pw*.2,A+pw*.2]).any(); v=n-.5*(~ok).sum()-d.min(1)[ok].sum()/pw*.3-(3 if fuera else 0)
                if mejor is None or v>mejor[0]: mejor=(v,g,j,ok)
    _,g,j,ok=mejor; pts=np.float32([[(i%cols),(i//cols)] for i in range(filas*cols)])
    if ok.sum()>=5:
        M,_=cv2.findHomography(pts[j[ok]],np.float32(np.array(C)[ok]),cv2.RANSAC,a*.2)
        if M is not None: G2=cv2.perspectiveTransform(pts[None],M)[0]; g=G2@ro.T if np.abs(G2-(g@ro)).max()<a*.8 else g
    S=g@ro; R=[]
    for i,(cx,cy) in enumerate(S):
        q=mirahueco(im,cx,cy,a*1.3); R.append(None if q is None or np.hypot(*(q.mean(0)-[cx,cy]))>a*.5 else cual(im,q))
    return R,S
if __name__=='__main__':
    ini=int(sys.argv[1])
    for tor in (False,True):
        N={'ahora':[0,0,0],'nuevo':[0,0,0]}
        for s in range(ini,ini+6):
            im,que,cen=pagina(s,tor); 
            for n,R in (('ahora',ahora(im)),('nuevo',nuevo(im)[0])):
                for i,k in enumerate(que):
                    if k is None: continue
                    N[n][0]+=1; N[n][1]+= bool(R[i]) and k in R[i][0]; N[n][2]+= bool(R[i]) and R[i][1]>=.75
            if s==ini and tor: cv2.imwrite(f'hoja-{ini}.jpg',im)
        print('torcida' if tor else 'encajada',N)
