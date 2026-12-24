# La huella: que la foto y el escaneo de la misma carta den lo mismo, y dos cartas que se parecen, no.
import os,sys,time,json,numpy as np,cv2; os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
from multiprocessing import Pool
W,H=128,176; BR=.5
L=json.load(open('g3.json')); F=['low/'+c['id'].replace('/','_')+'.webp' for c in L]; N=len(L)
def aum(a):
    from sim import foto; from sim2 import escena,endereza
    i,s=a; cv2.setNumThreads(1); r=np.random.default_rng(s*1000003+i+77); img=cv2.imread(F[i])
    if r.random()<BR:
        from brillo import brillo; img=brillo(img,r)
    if r.random()<.3: b=foto(img,r,W=176)
    else:
        o=[cv2.imread(F[int(r.integers(N))])]; e,q=escena(img,o,r,W=int(r.integers(190,300)),suave=r.random()<.5); q=q+r.normal(0,.008,(4,2)); b=endereza(e,q,W,H)
    return cv2.cvtColor(cv2.resize(b,(W,H),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB)
if __name__=='__main__':
    EP,mins=int(sys.argv[1]),float(sys.argv[2])
    import tensorflow as tf
    X=np.load('g3_X.npy',mmap_mode='r'); mod=tf.keras.models.load_model(sys.argv[3] if len(sys.argv)>3 else 'mod-mnv3s.keras')
    # El modelo trae una memoria de mil pasos para sus medias: con entrenamientos cortos se queda en las de antes.
    for l in mod.layers:
        if isinstance(l,tf.keras.layers.BatchNormalization): l.momentum=.98
    sets=np.array([c['set_id'] for c in L]); orden=np.argsort(sets,kind='stable'); pasos=EP*N//64
    lr=tf.keras.optimizers.schedules.CosineDecay(1e-5,int(sys.argv[4]) if len(sys.argv)>4 else pasos,alpha=.03,warmup_target=5e-4,warmup_steps=80); op=tf.keras.optimizers.AdamW(lr,weight_decay=1e-4)
    @tf.function(reduce_retracing=True)
    def paso(a,b):
        with tf.GradientTape() as g:
            z=tf.math.l2_normalize(mod(tf.concat([a,b],0),training=True),1); p,q=tf.split(z,2); s=p@tf.transpose(q)*24.; y=tf.range(tf.shape(s)[0])
            l=.5*(tf.reduce_mean(tf.nn.sparse_softmax_cross_entropy_with_logits(y,s))+tf.reduce_mean(tf.nn.sparse_softmax_cross_entropy_with_logits(y,tf.transpose(s))))
        op.apply_gradients(zip(g.gradient(l,mod.trainable_variables),mod.trainable_variables)); return l
    def vec(A):
        f=tf.function(lambda a: mod(a,training=False),reduce_retracing=True); V=np.concatenate([f(tf.constant(A[i:i+128].astype(np.float32))).numpy() for i in range(0,len(A),128)]); return V/np.linalg.norm(V,axis=1,keepdims=True)
    rt=np.random.default_rng(9); ti=rt.permutation(N)[:900]
    with Pool(3) as p:
        TA=np.stack(p.map(aum,[(int(i),999) for i in ti],chunksize=16))
        def mide(t):
            G=vec(X); V=vec(TA); o=np.argsort(-(V@G.T),1)[:,:10]; ok=o==ti[:,None]; print(t,'1ª %.1f 3 %.1f 10 %.1f'%tuple(100*ok[:,:k].any(1).mean() for k in (1,3,10)),int(time.time()-t0),flush=True); return G
        t0=time.time(); r=np.random.default_rng(5); G=mide('antes'); n=0
        for e in range(EP):
            # las que más se parecen, juntas en el lote: son las que hay que saber distinguir
            sem=r.permutation(N); vec2=np.empty(N,np.int32)
            for i in range(0,N,2048):
                s=G[i:i+2048]@G.T; s[np.arange(len(s)),np.arange(i,i+len(s))]=-9; s[s>.975]=-9; k=np.argpartition(-s,3,1)[:,:3]; vec2[i:i+len(s)]=k[np.arange(len(s)),r.integers(0,3,len(s))]
            par=np.stack([sem,vec2[sem]],1); blo=orden[:N//16*16].reshape(-1,16); L2=[]
            for i in range(0,N//2,16): L2.append(np.unique(np.concatenate([par[i:i+16].reshape(-1),blo[int(r.integers(len(blo)))],r.integers(0,N,16)]))[:60])
            r.shuffle(L2); L2=[x for x in L2 if len(x)==60]; pl=np.concatenate(L2); it=p.imap(aum,[(int(i),e+10) for i in pl],chunksize=32); s=0
            for b in L2:
                A=np.stack([next(it) for _ in b]).astype(np.float32); s+=float(paso(tf.constant(A),tf.constant(X[np.sort(b)][np.argsort(np.argsort(b))].astype(np.float32)))); n+=1
                if n%100==0: print(e,n,len(L2),'%.3f'%(s/100),int(time.time()-t0),flush=True); s=0
                if n%400==0: mod.save('mod-h3.keras')
                if time.time()-t0>mins*60: break
            mod.save('mod-h3.keras'); G=mide(f'época {e}')
            if time.time()-t0>mins*60: break
    np.save('g3_G.npy',G)
