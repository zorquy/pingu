import sys,glob,os,numpy as np,cv2
from ai_edge_litert.interpreter import Interpreter
F='/home/user/pingu/app-movil/modules/lector/ios/recursos/huellas'; P=.716
def t(f): m=Interpreter(f'{F}/{f}',num_threads=4); m.allocate_tensors(); return m
E,H=t('esquinas.tflite'),t('huella.tflite')
b=open(f'{F}/indice.bin','rb').read(); n,d=np.frombuffer(b[4:12],'<i4'); G=np.frombuffer(b[32:],np.int8).reshape(n,d).astype(np.float32)/300
T=open(f'{F}/cartas.tsv').read().split('\n')
def corre(m,a): m.set_tensor(m.get_input_details()[0]['index'],cv2.cvtColor(a,cv2.COLOR_BGR2RGB)[None].astype(np.float32)); m.invoke(); return m.get_tensor(m.get_output_details()[0]['index'])[0]
def mira(a,c):
    x,y,w,h=c; M=np.float32([[144/w,0,-x*144/w],[0,192/h,-y*192/h]]); k=max(1,int(np.ceil(w/144)))
    g=cv2.warpAffine(a,M*k,(144*k,192*k)); s=corre(E,cv2.resize(g,(144,192),interpolation=cv2.INTER_AREA)); return (s[:8].reshape(4,2)+.5)*[w,h]+[x,y],s[8]
def busca(a):
    A,W=a.shape[:2]; q,h=mira(a,(0,0,W,W*4/3)); 
    if h<0: return None,h
    D=lambda i,j: np.hypot(*(q[i]-q[j])); w=max((D(0,1)+D(2,3))/2,(D(0,3)+D(1,2))/2*P)*1.3; c=q.mean(0); r,h2=mira(a,(c[0]-w/2,c[1]-w*2/3,w,w*4/3)); return (r if h2>0 else q),max(h,h2)
def recta(a,q,w,h): return cv2.resize(cv2.warpPerspective(a,cv2.getPerspectiveTransform(np.float32(q),np.float32([[0,0],[w*2,0],[w*2,h*2],[0,h*2]])),(w*2,h*2)),(w,h),interpolation=cv2.INTER_AREA)
def prueba(a):
    q,h=busca(a)
    if q is None: return None
    r=[]
    for g in (0,1):
        z=corre(H,recta(a,np.roll(q,2*g,0) if g else q,128,176)); z=z/np.linalg.norm(z); p=G@z; o=np.argsort(-p)[:5]; r.append((p[o],o))
    p,o=max(r,key=lambda x:x[0][0]); return dict(hay=float(h),p=[float(x) for x in p],n=[T[i].split('\t')[4]+' '+T[i].split('\t')[2] for i in o],q=q)
