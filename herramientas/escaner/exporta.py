# Saca los dos modelos y el índice con su ficha, listos para la app (modules/lector/ios/recursos/huellas).
import os,sys,json,struct,time,numpy as np; os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
import tensorflow as tf
W,H=128,176; FIN,mod=sys.argv[1],sys.argv[2]; os.makedirs(FIN,exist_ok=True)
def tfl(k,alto,ancho,f):
    m=tf.keras.models.load_model(k); fn=tf.function(lambda x: m(x,training=False),input_signature=[tf.TensorSpec([1,alto,ancho,3],tf.float32)])
    # Con los pesos ya dentro: si no, el fichero sale sin ellos y da NaN.
    from tensorflow.python.framework.convert_to_constants import convert_variables_to_constants_v2 as fijar
    c=tf.lite.TFLiteConverter.from_concrete_functions([fijar(fn.get_concrete_function())]); c.optimizations=[tf.lite.Optimize.DEFAULT]; c.target_spec.supported_types=[tf.float16]
    b=c.convert(); open(f'{FIN}/{f}','wb').write(b); print(f,len(b)); return b
tfl('mod-esq-bn.keras',192,144,'esquinas.tflite'); b=tfl(mod,H,W,'huella.tflite')
L=json.load(open('g3.json')); X=np.load('g3_X.npy',mmap_mode='r'); m=tf.keras.models.load_model(mod); f=tf.function(lambda a: m(a,training=False))
G=np.concatenate([f(tf.constant(X[i:i+128].astype(np.float32))).numpy() for i in range(0,len(X),128)]); G/=np.linalg.norm(G,axis=1,keepdims=True); np.save('G-'+os.path.basename(mod)+'.npy',G)
# el .tflite da lo mismo que el modelo
t=tf.lite.Interpreter(model_content=b); t.allocate_tensors(); d=[]
for i in range(0,40):
    t.set_tensor(t.get_input_details()[0]['index'],X[i*900:i*900+1].astype(np.float32)); t.invoke(); v=t.get_tensor(t.get_output_details()[0]['index'])[0]; d.append(float(v/np.linalg.norm(v)@G[i*900]))
assert min(d)>.995; print('igual que el modelo, de peor a mejor',min(d),np.mean(d))
Q=np.clip(np.round(G*300),-127,127).astype(np.int8); print('recortadas %.4f'%float((np.abs(G*300)>127).mean()))
ver=(sys.argv[3] if len(sys.argv)>3 else time.strftime('%Y-%m-%d')).ljust(20)[:20].encode()
open(f'{FIN}/indice.bin','wb').write(b'PDH1'+struct.pack('<ii',len(L),Q.shape[1])+ver+Q.tobytes())
lim=lambda x: str(x if x is not None else '').replace('\t',' ').replace('\n',' ').replace('\r',' ').strip()
with open(f'{FIN}/cartas.tsv','w',encoding='utf8',newline='\n') as o:
    for c in L:
        s=c.get('tcg_sets') or {}
        o.write('\t'.join(lim(x) for x in (c['id'],c['market'],c['set_id'],c['local_id'],c['name'],c.get('name_es'),c.get('name_en'),s.get('card_count_official'),s.get('tcg_online_code'),s.get('name') if not any('\u3040'<=k<='\u9fff' for k in (s.get('name') or '')) else (s.get('name_en') or s.get('name'))))+'\n')
print(len(L),[ (x,os.path.getsize(f'{FIN}/{x}')) for x in os.listdir(FIN)])
