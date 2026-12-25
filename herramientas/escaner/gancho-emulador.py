# Un paquete SOLO para probar en el emulador: al abrir, mira cada foto de la carpeta de la app y cuenta qué carta dice.
import sys,json
p='/home/user/prop/app-movil/src/App.js'; s=open(p).read(); L=json.loads(open(sys.argv[1]).read())
a="import { Bienvenida } from './piezas/Bienvenida'\n"; assert a in s
s=s.replace(a,a+"""import { cartaDeUri } from './piezas/Camara'
import { versionDeHuellas } from '../modules/lector'
setTimeout(async () => { console.log('ESC empieza ' + versionDeHuellas()); for (const [f, id] of %s) { const a = Date.now(); try { const x = await cartaDeUri('file:///sdcard/Android/data/es.pokedoc.app/files/' + f, {}); console.log('ESC ' + JSON.stringify([f, id, x.carta?.id, x.segura, x.idioma, Math.round((x.fuerza || 0) * 100), (x.otras || []).slice(0, 2).map((y) => y.id), x.numero, x.nombre, Date.now() - a])) } catch (e) { console.log('ESC MAL ' + f + ' ' + e?.message) } } console.log('ESC fin') }, 9000)
"""%json.dumps(L)); open(p,'w').write(s)
