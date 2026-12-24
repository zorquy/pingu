# Dónde está la carta: sus cuatro esquinas, y si hay una.
import os,sys,time,glob,numpy as np,cv2; os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
from multiprocessing import Pool
W,H=144,192
F=sorted(glob.glob('low/*.webp'))
def una(s):
    from sim2 import escena
    cv2.setNumThreads(1); r=np.random.default_rng(s); ab=lambda: cv2.imread(F[int(r.integers(len(F)))]); im=ab()
    while im is None: im=ab()
    o=[x for x in (ab() for _ in range(3)) if x is not None]
    if r.random()<.06: # sin carta: mesa, manos, un trozo de otra
        from sim import fondo
        a=fondo(r,H,W)
        if r.random()<.5: b=cv2.resize(im[:im.shape[0]//3,:im.shape[1]//2],(W,H)); a=b
        return np.clip(a,0,255).astype(np.uint8)[...,::-1],np.zeros(8,np.float32),0.
    a,q=escena(im,o,r,W=192,suave=r.random()<.4); return cv2.resize(a,(W,H),interpolation=cv2.INTER_AREA)[...,::-1],q.reshape(8),1.
if __name__=='__main__':
    import tensorflow as tf
    N=int(sys.argv[1]); K=tf.keras; A=K.applications.MobileNetV3Small(input_shape=(H,W,3),include_top=False,weights='imagenet'); 
    x=A.get_layer('activation_17').output if False else A.output
    x=K.layers.Conv2D(48,1,activation='relu')(x); x=K.layers.Flatten()(x); x=K.layers.Dense(128,activation='relu')(x); x=K.layers.Dense(9)(x); m=K.Model(A.input,x); print(A.output.shape)
    P=N//48; lr=K.optimizers.schedules.CosineDecay(1e-5,P,alpha=.02,warmup_target=1.5e-3,warmup_steps=150); op=K.optimizers.AdamW(lr,weight_decay=1e-4)
    @tf.function
    def paso(a,q,c):
        with tf.GradientTape() as g:
            z=m(a,training=True); d=tf.abs(z[:,:8]+.5-q); l=tf.reduce_sum(tf.reduce_mean(tf.where(d<.02,d*d*25,d-.01),1)*c)/tf.reduce_sum(c)*10+tf.reduce_mean(tf.nn.sigmoid_cross_entropy_with_logits(c,z[:,8]))*.3
        op.apply_gradients(zip(g.gradient(l,m.trainable_variables),m.trainable_variables)); return l
    t=time.time()
    with Pool(3) as p:
        T=p.map(una,range(10**9,10**9+600)); ta=np.stack([x[0] for x in T]).astype(np.float32); tq=np.stack([x[1] for x in T]); tc=np.array([x[2] for x in T])
        def mide(e):
            z=m.predict(ta,verbose=0,batch_size=64); d=(z[:,:8]+.5-tq).reshape(-1,4,2)*[1,4/3]; er=np.linalg.norm(d,axis=2).max(1)[tc>0]; print(e,'peor esquina: media %.3f  p50 %.3f p90 %.3f p98 %.3f | presencia %.3f'%(er.mean(),*np.percentile(er,[50,90,98]),((z[:,8]>0)==(tc>0)).mean()),int(time.time()-t),flush=True); m.save('mod-esq.keras')
        it=p.imap(una,range(N),chunksize=16); s=0
        for i in range(P):
            B=[next(it) for _ in range(48)]; s+=float(paso(tf.constant(np.stack([b[0] for b in B]).astype(np.float32)),tf.constant(np.stack([b[1] for b in B])),tf.constant(np.array([b[2] for b in B],np.float32))))
            if i%100==99: print(i,'%.3f'%(s/100),int(time.time()-t),flush=True); s=0
            if i%300==299: mide(i)
        mide('final')
