# Dice que migraciones faltan en la base de verdad, solo leyendo: python3 herramientas/que-sql-falta.py 1480 (desde la raiz de pingu).
import re,glob,subprocess,json,sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote
K=re.search(r"eyJ[\w.-]+|sb_publishable[\w-]+",open('js/supabase.js').read()).group(0)
U='https://zqamujmfavwrsqlgbead.supabase.co/rest/v1/'
esq=open('supabase-esquema-actual.sql').read()
def q(path,body=None):
    c=['curl','-s','-m','20',U+path,'-H','apikey: '+K]
    if body is not None: c+=['-X','POST','-H','Content-Type: application/json','-d',body]
    return subprocess.run(c,capture_output=True,text=True).stdout
def tabla(t): r=q(f'{t}?select=*&limit=0'); return 'NO' if 'PGRST205' in r else 'si'
def col(t,c): r=q(f'{t}?select={c}&limit=0'); return 'NO' if ('42703' in r or 'PGRST205' in r or 'PGRST204' in r) else 'si'
# Con un parámetro inventado la función nunca se ejecuta: la respuesta dice si hay alguna con ese nombre.
def fun(f):
    # El nombre con una letra de más: si la base sugiere el de verdad, existe.
    for x in (f+'q', f+'zz', f[:-1]):
        h=(json.loads(q('rpc/'+x,'{"zz_no_existe":1}') or '{}').get('hint') or '')
        if re.search(rf"public\.{f}(?!\w)",h): return 'si'
    return 'NO'
desde=int(sys.argv[1]); fs=[]
for f in glob.glob('supabase-migration-*.sql'):
    m=re.match(r'supabase-migration-(\d+)',f)
    if m and int(m[1])>=desde: fs.append((int(m[1]),f))
def uno(x):
    n,f=x; s=re.sub(r'--.*','',open(f).read()); L=[]
    for t in set(re.findall(r'create table (?:if not exists )?(?:public\.)?(\w+)',s,re.I)): L.append(('tabla '+t,tabla(t)))
    for m in re.finditer(r'alter table (?:if exists )?(?:only )?(?:public\.)?(\w+)([^;]*);',s,re.I):
        for c in re.findall(r'add column (?:if not exists )?(\w+)',m[2],re.I): L.append((f'{m[1]}.{c}',col(m[1],c)))
    for g in sorted(set(re.findall(r'create (?:or replace )?function (?:public\.)?(\w+)',s,re.I))):
        trig=re.search(rf'FUNCTION public\.{g}\([^;]*?RETURNS trigger',esq)
        if re.search(rf'function (?:public\.)?{g}\s*\([^)]*\)\s*returns trigger',s,re.I): continue
        L.append((g+'()',fun(g)))
    return n,f,L
with ThreadPoolExecutor(12) as p:
    for n,f,L in p.map(uno,sorted(fs)):
        no=[a for a,b in L if b=='NO']; du=[a for a,b in L if b=='?']
        print(('FALTA' if no else 'ok   ' if L else 'sin mirar'),f[19:-4],'·',len(L),'· no están:' if no else '',', '.join(no),('· duda: '+', '.join(du)) if du else '')
