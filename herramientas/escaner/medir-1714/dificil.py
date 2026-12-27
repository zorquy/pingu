from mide import *
import json
from sim2 import escena
F=glob.glob('poke/*.webp'); r=np.random.default_rng(1); ID={l.split('\t')[0]:i for i,l in enumerate(T) if l}
S=[];M=[]
for f in F:
    img=cv2.imread(f); 
    if img is None: continue
    k=os.path.basename(f)[:-5]
    for s in range(3):
        g=np.random.default_rng(hash((k,s))%2**32); v=np.zeros(128); seen=0
        for fr in range(3):
            e,_=escena(img,[cv2.imread(F[int(g.integers(len(F)))])],g,W=240,suave=False); q,h=busca(e)
            if q is None: continue
            z=corre(H,recta(e,q,128,176)); v+=z/np.linalg.norm(z); seen+=1
        if not seen: S.append((0,0,False)); continue
        z=v/np.linalg.norm(v); p=G@z; o=np.argsort(-p)[:2]; art=T[o[0]].split('\t'); yo=T[ID[k]].split('\t') if k in ID else ['']*10
        S.append((float(p[o[0]]),float(p[o[0]]-p[o[1]]),art[0]==k or art[4]==yo[4]))
A=np.array([(x[0],x[2]) for x in S]); print('fotos difíciles',len(A),'acierta el Pokémon %.0f%%'%(100*A[:,1].mean()),'parecido p1 p5 p25 p50',np.quantile(A[A[:,1]==1,0],[.01,.05,.25,.5]).round(2))
R=np.load('R.npy',allow_pickle=True).item(); no=[x for g in R if 'Pok' not in g for x in R[g]]
for t in (.5,.6,.65,.7,.72,.75,.78): print(t,'cartas de verdad que pasan %.1f%%'%(100*np.mean(A[:,0]>=t)),'· no-cartas que preguntaría/metería %.1f%%'%(100*np.mean([bool(x) and x['p'][0]>=t for x in no])))
