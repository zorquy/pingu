from mide import *
import skimage.data as sd
r=np.random.default_rng(3); I=[]
for k in ['astronaut','coffee','chelsea','rocket','retina','hubble_deep_field','immunohistochemistry','colorwheel','cat']:
    try: a=getattr(sd,k)(); I.append((k,cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2BGR)))
    except Exception as e: pass
def corta(a):
    A,W=a.shape[:2]; w=int(W*r.uniform(.4,.9)); h=int(w*4/3)
    if h>A: h=A; w=int(h*3/4)
    x,y=int(r.integers(0,max(1,W-w))),int(r.integers(0,max(1,A-h))); return cv2.resize(a[y:y+h,x:x+w],(240,320))
R={}
def apunta(g,a):
    x=prueba(a); R.setdefault(g,[]).append(x)
for k,a in I:
    for _ in range(40): apunta('fotos de cosas',corta(a))
# objetos de un color sobre una mesa: cajas, libros, móviles, una taza
for _ in range(400):
    a=np.full((320,240,3),r.integers(20,230,3),np.uint8); a=cv2.GaussianBlur((a+r.normal(0,14,a.shape)).clip(0,255).astype(np.uint8),(5,5),0)
    c=tuple(int(x) for x in r.integers(0,255,3)); c=(int(r.integers(0,60)),int(r.integers(0,60)),int(r.integers(150,255))) if r.random()<.4 else c
    w=r.uniform(90,170); h=w/r.uniform(.6,.85); box=cv2.boxPoints(((120+r.uniform(-15,15),160+r.uniform(-15,15)),(w,h),r.uniform(-15,15))); cv2.fillConvexPoly(a,box.astype(np.int32),c); a=cv2.GaussianBlur(a,(3,3),0)
    apunta('objeto liso (caja, funda, libro)',a)
for f in glob.glob('otras/*'):
    c=cv2.imread(f)
    if c is None: continue
    for _ in range(6):
        a=np.full((320,240,3),r.integers(40,200,3),np.uint8); w=int(r.uniform(140,190)); h=int(w/ (c.shape[1]/c.shape[0])); h=min(h,300); x,y=(240-w)//2,(320-h)//2; a[y:y+h,x:x+w]=cv2.resize(c,(w,h),interpolation=cv2.INTER_AREA); apunta('carta de otro juego',a)
for f in glob.glob('poke/*'):
    c=cv2.imread(f)
    if c is None: continue
    for _ in range(3):
        a=np.full((320,240,3),r.integers(40,200,3),np.uint8); w=int(r.uniform(140,190)); h=int(w*c.shape[0]/c.shape[1]); x,y=(240-w)//2,(320-h)//2; a[y:y+h,x:x+w]=cv2.resize(c,(w,h),interpolation=cv2.INTER_AREA); a=cv2.GaussianBlur(a,(3,3),0); apunta('carta Pokémon',a)
import collections
for g,L in R.items():
    V=[x for x in L if x]; p=np.array([x['p'][0] for x in V] or [0]); s=[x for x in V if x['p'][0]>=.5 and x['p'][0]-x['p'][1]>=.06]
    print(f"{g}: {len(L)} · ve carta {100*len(V)/len(L):.0f}% · parecido p50 {np.median(p):.2f} p95 {np.quantile(p,.95):.2f} máx {p.max():.2f} · la daría por buena {100*len(s)/len(L):.0f}% · {collections.Counter(x['n'][0].split(' ')[0] for x in s).most_common(6)}")
np.save('R.npy',R,allow_pickle=True)
