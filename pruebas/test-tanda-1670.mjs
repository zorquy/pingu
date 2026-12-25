// 1670: la beta 1.0: contar un fallo, la bienvenida y lo que se abre sin datos previos.
import fs from 'fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil/src/'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')
const { enLaApp, ganchosTarde } = await import('../herramientas/app-sin-definir.mjs')
const t = enLaApp(ganchosTarde); ok('ningún gancho después de un return en toda la app (un torneo que ya no está cerraba la pantalla)', !t.length, t.join(', '))
ok('la comprobación caza el caso', ganchosTarde('function A() { const a = useState(1); if (a) return null; const b = usarX(); return b }').length === 1 && !ganchosTarde('function A() { const a = useMemo(() => { if (1) return 2; return useState }); return a }').length)
const g = lee(A + 'pantallas/Guia.js'); ok('una guía abierta desde un enlace no lee lo que aún no ha llegado', /\{g && <><Guardar id=\{g\.id\} \/>/.test(g))
const v = lee(A + 'base/version.js'), j = JSON.parse(lee(R + '/app-movil/app.json')).expo
ok('el número del APK sube y la versión es la 1.x', Number(v.match(/PAQUETE = (\d+)/)[1]) >= 8 && /VERSION = '1\.\d/.test(v) && /^1\.\d+\.\d+$/.test(j.version) && j.android.versionCode > 100)
const b = lee(A + 'piezas/Bienvenida.js'), m = lee(R + '/supabase-esquema-actual.sql'), tabla = m.slice(m.indexOf('CREATE TABLE public.client_errors'), m.indexOf(');', m.indexOf('CREATE TABLE public.client_errors')))
ok('contar un fallo escribe en columnas que existen y sin cuenta también', ['user_id', 'message', 'stack', 'page_url', 'user_agent'].every((c) => tabla.includes(c) && b.includes(`${c}:`)) && /client_errors_insert_anyone/.test(m))
ok('si no llega, no se pierde lo escrito', b.indexOf("if (error) return avisar") < b.indexOf("setX(''); cerrar()"))
const p = lee(A + 'pantallas/PanelTu.js'), c = lee(A + 'pantallas/Cuenta.js')
ok('se llega desde tu menú y desde Ajustes, y a Ajustes sin cuenta', /ContarFallo/.test(p) && /ContarFallo/.test(c) && /navigation\.navigate\('Ajustes'\)/.test(c))
ok('la bienvenida sale una vez', /leerPreferencia\('hola-beta'\) === '1'/.test(b) && /guardarPreferencia\('hola', '1'\)/.test(b))
console.log(mal ? `${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
