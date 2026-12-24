# El catálogo del escáner: todas las cartas visibles (occidentales y japonesas) y su foto pequeña. Lee la base como un
# visitante. Lo que ya está bajado no se vuelve a pedir, así que para meter una expansión nueva tarda poco.
#   python catalogo.py            → g3.json (las fichas) y g3_X.npy (las fotos a 128×176)
#   python catalogo.py --set dlr  → solo mira ese set, para probar
import asyncio,json,os,re,sys,urllib.parse,urllib.request
RAIZ=os.environ.get('PD_RAIZ','/home/user/pingu'); js=open(RAIZ+'/js/supabase.js').read()
URL=re.search(r"https://\w+\.supabase\.co",js).group(0); LLAVE=re.search(r"sb_publishable_\w+|eyJ[\w.-]+",js).group(0)
C="id,market,set_id,local_id,name,name_es,name_en,image_path,image_tcggo,image_scrydex,tcg_sets(name,name_en,oculto,release_date,tcg_online_code,card_count_official)"
def filas(m,s=None):
    ult=''; F=[]
    while True:
        q=f"select={C}&market=eq.{m}&order=id.asc&limit=1000"+(f"&set_id=eq.{s}" if s else '')+(f"&id=gt.{urllib.parse.quote(ult)}" if ult else '')
        r=json.load(urllib.request.urlopen(urllib.request.Request(f"{URL}/rest/v1/tcg_cards?{q}",headers={'apikey':LLAVE}))); F+=r
        if len(r)<1000: return F
        ult=r[-1]['id']
def urls(c):
    L=[]; p=c.get('image_path')
    if p: L.append(p if p.startswith('http') else f"https://assets.tcgdex.net/{'ja' if c['market']=='JP' else 'en'}/{p}/low.webp")
    if c.get('image_tcggo'): L.append(c['image_tcggo'])
    if c.get('image_scrydex'): L.append(c['image_scrydex'].rstrip('/')+'/small')
    return L
fich=lambda c:'low/'+c['id'].replace('/','_')+'.webp'
async def baja(L):
    import aiohttp,cv2,numpy as np
    s=asyncio.Semaphore(16); fuera=[]
    async with aiohttp.ClientSession(trust_env=True,timeout=aiohttp.ClientTimeout(total=40),headers={'User-Agent':'Mozilla/5.0'}) as ses:
        async def una(c):
            async with s:
                for u in urls(c):
                    for k in range(3):
                        try:
                            async with ses.get(u) as r:
                                if r.status!=200: break
                                a=cv2.imdecode(np.frombuffer(await r.read(),np.uint8),1)
                            if a is None: break
                            cv2.imwrite(fich(c),cv2.resize(a,(245,int(245*a.shape[0]/a.shape[1])),interpolation=cv2.INTER_AREA) if a.shape[1]>260 else a); return
                        except Exception: await asyncio.sleep(1+k)
                fuera.append(c['id'])
        await asyncio.gather(*[una(c) for c in L if not os.path.exists(fich(c))])
    return fuera
if __name__=='__main__':
    import cv2,numpy as np
    os.makedirs('low',exist_ok=True); s=sys.argv[sys.argv.index('--set')+1] if '--set' in sys.argv else None
    L=[c for m in ('WEST','JP') for c in filas(m,s) if not (c['tcg_sets'] or {}).get('oculto')]; fuera=asyncio.run(baja(L)); I=[]; X=[]
    for c in L:
        a=cv2.imread(fich(c)) if os.path.exists(fich(c)) else None
        if a is None or min(a.shape[:2])<60: continue
        I.append(c); X.append(cv2.cvtColor(cv2.resize(a,(128,176),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB))
    if not s: np.save('g3_X.npy',np.stack(X)); json.dump(I,open('g3.json','w'))
    print(len(L),'cartas;',len(I),'con foto; no se han podido bajar',len(fuera),fuera[:5])
