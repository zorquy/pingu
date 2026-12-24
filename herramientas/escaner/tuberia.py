# La cadena entera, como en el móvil: escena → dos miradas a las esquinas → enderezar → huella de cada fotograma y
# media → parecido contra indice.bin → texto (otro lector, de referencia) → escaner-decidir.js (decide.mjs).
import os,sys,json,time,numpy as np,cv2; os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
from multiprocessing import Pool
FIN=sys.argv[1]; QUE=sys.argv[2]; N=int(sys.argv[3]); SAL=sys.argv[4]
L=json.load(open('g3.json')); POS={c['id'].replace('/','_'):i for i,c in enumerate(L)}; P=.716
def ini(texto):
    global E,H,G,OCR
    cv2.setNumThreads(1); import tensorflow as tf
    t=lambda f:(lambda m:(m.allocate_tensors(),m)[1])(tf.lite.Interpreter(f'{FIN}/{f}',num_threads=1)); E,H=t('esquinas.tflite'),t('huella.tflite')
    b=open(f'{FIN}/indice.bin','rb').read(); n,d=np.frombuffer(b[4:12],'<i4'); G=np.frombuffer(b[32:],np.int8).reshape(n,d).astype(np.float32)/300
    if texto:
        from rapidocr_onnxruntime import RapidOCR; OCR=RapidOCR(intra_op_num_threads=1,inter_op_num_threads=1)
def corre(m,a): m.set_tensor(m.get_input_details()[0]['index'],cv2.cvtColor(a,cv2.COLOR_BGR2RGB)[None].astype(np.float32)); m.invoke(); return m.get_tensor(m.get_output_details()[0]['index'])[0]
def mira(a,c):
    x,y,w,h=c; M=np.float32([[144/w,0,-x*144/w],[0,192/h,-y*192/h]]); k=max(1,int(np.ceil(w/144))) # reducir haciendo la media
    g=cv2.warpAffine(a,M*k,(144*k,192*k)); s=corre(E,cv2.resize(g,(144,192),interpolation=cv2.INTER_AREA)); return (s[:8].reshape(4,2)+.5)*[w,h]+[x,y],s[8]
def busca(a):
    A,W=a.shape[:2]; q,hay=mira(a,(0,0,W,W*4/3))
    if hay<0: return None
    d=lambda i,j: np.hypot(*(q[i]-q[j])); w=max((d(0,1)+d(2,3))/2,(d(0,3)+d(1,2))/2*P)*1.3; c=q.mean(0); r,h2=mira(a,(c[0]-w/2,c[1]-w*2/3,w,w*4/3)); return r if h2>0 else q
def recta(a,q,w,h): k=2 if w<300 else 1; b=cv2.warpPerspective(a,cv2.getPerspectiveTransform(np.float32(q),np.float32([[0,0],[w*k,0],[w*k,h*k],[0,h*k]])),(w*k,h*k),flags=cv2.INTER_LINEAR); return cv2.resize(b,(w,h),interpolation=cv2.INTER_AREA) if k>1 else b
def una(a):
    from sim2 import escena
    i,f,l,s=a; r=np.random.default_rng(s); img=cv2.imread(f); otras=[cv2.imread('low/'+L[int(r.integers(len(L)))]['id'].replace('/','_')+'.webp')]; W=720 if QUE=='texto' else 240
    v=np.zeros(128); mejor=None; vistos=0; R1=None
    for k in range(3 if QUE=='texto' else 4):
        # la misma mesa y la misma luz, con el pulso de la mano entre fotograma y fotograma
        g=np.random.default_rng(s*31+(k if r.random()<2 else 0)); e,q=escena(img,otras,g,W=W,suave=QUE=='texto'); b=busca(e)
        if b is None: continue
        z=corre(H,recta(e,b,128,176)); z=z/np.linalg.norm(z); v+=z; vistos+=1; nit=cv2.Laplacian(cv2.cvtColor(e,cv2.COLOR_BGR2GRAY),cv2.CV_64F).var()
        if R1 is None: R1=int((G@z).argmax())
        if mejor is None or nit>mejor[0]: mejor=(nit,e,b)
    if not vistos: return dict(i=i,idioma=l,V=[],uno=None,lineas=[])
    z=v/np.linalg.norm(v); p=G@z; o=np.argsort(-p)[:12]; lin=[]
    if QUE=='texto':
        c=recta(mejor[1],mejor[2],1080,1508); x,_=OCR(c); lin=[dict(texto=t,y=float(np.mean([p[1] for p in b])/1508),h=float((b[3][1]-b[0][1])/1508)) for b,t,s in (x or [])]
    return dict(i=i,idioma=l,V=[[int(j),float(p[j])] for j in o],uno=R1,lineas=lin,z=[round(float(k),4) for k in z])
if __name__=='__main__':
    r=np.random.default_rng(77)
    if QUE=='texto':
        X=[]
        for f in sorted(os.listdir('high')):
            b=f[:-5]; l='en'
            if b not in POS: b,l=b.rsplit('.',1)
            if b in POS: X.append((POS[b],'high/'+f,l))
        J=[(POS[f[:-5]],'high_jp/'+f,'ja') for f in sorted(os.listdir('high_jp')) if f[:-5] in POS] if os.path.isdir('high_jp') else []
        r.shuffle(X); r.shuffle(J); X=[tuple(x) for x in X[:N-min(len(J),N//3)]]+[tuple(x) for x in J[:N//3]]; X=[(int(a),str(b),str(c)) for a,b,c in X]
    else: X=[(int(i),'low/'+L[i]['id'].replace('/','_')+'.webp','ja' if L[i]['market']=='JP' else 'en') for i in r.permutation(len(L))[:N]]
    t=time.time()
    with Pool(4,ini,(QUE=='texto',)) as p: R=p.map(una,[(*x,k+5000) for k,x in enumerate(X)],chunksize=4)
    json.dump(R,open(SAL,'w')); h=[x for x in R if x['V']]
    k=lambda n: 100*np.mean([x['i'] in [v[0] for v in x['V'][:n]] for x in R]); print(QUE,len(R),'sin ver %d'%(len(R)-len(h)),'un fotograma %.1f'%(100*np.mean([x['uno']==x['i'] for x in R])),'juntos: 1ª %.1f 3 %.1f 10 %.1f'%(k(1),k(3),k(10)),int(time.time()-t),'s')
