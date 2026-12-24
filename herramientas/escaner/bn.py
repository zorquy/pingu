# Rehace las medias de los BatchNorm con fotos como las de verdad, y mide.
import sys,numpy as np,tensorflow as tf
from multiprocessing import Pool
import esquinas as E
if __name__=='__main__':
    m=tf.keras.models.load_model('mod-esq.keras')
    for l in m.layers:
        if isinstance(l,tf.keras.layers.BatchNormalization): l.momentum=.9
    with Pool(3) as p: T=p.map(E.una,range(5*10**8,5*10**8+1500),chunksize=16); T2=p.map(E.una,range(10**9,10**9+500),chunksize=16)
    A=np.stack([x[0] for x in T]).astype(np.float32)
    f=tf.function(lambda a:m(a,training=True))
    for k in range(2):
        for i in range(0,1500-63,64): f(tf.constant(A[i:i+64]))
    m.save('mod-esq-bn.keras'); ta=np.stack([x[0] for x in T2]).astype(np.float32); tq=np.stack([x[1] for x in T2]); tc=np.array([x[2] for x in T2])
    z=m.predict(ta,verbose=0,batch_size=64); d=(z[:,:8]+.5-tq).reshape(-1,4,2)*[1,4/3]; er=np.linalg.norm(d,axis=2).max(1)[tc>0]
    print('peor esquina p50 %.4f p90 %.4f p98 %.4f presencia %.3f'%(*np.percentile(er,[50,90,98]),((z[:,8]>0)==(tc>0)).mean()))
