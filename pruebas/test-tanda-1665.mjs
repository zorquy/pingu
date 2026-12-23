// 1665 (APK 5): de carta en carta, el menú al mantener, el álbum que se hojea, la mesa y el escáner.
import fs from 'fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil/src/', N = R + '/app-movil/modules/lector/'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')
const app = lee(A + 'App.js'), carta = lee(A + 'pantallas/Carta.js'), abrir = lee(A + 'piezas/abrir.js')
// Las vecinas: se prueba la función de verdad, con React fingido.
const tmp = fs.mkdtempSync('/tmp/abrir-')
fs.writeFileSync(tmp + '/a.mjs', abrir.replace(/import .*'react'\n/, 'const createContext = () => ({ Provider: null }), useRef = (v) => ({ current: v }), useContext = () => globalThis.__L\n').replace(/export function Vecinas[\s\S]*?\n}\n/, ''))
const X = await import(tmp + '/a.mjs')
const C = ['a', 'b', 'c'].map((id) => ({ id, market: 'WEST' })); globalThis.__L = { current: [C[0], null, C[1], C[1], C[2]] }
const idas = [], nav = { navigate: (...x) => idas.push(x) }; let dos = 0; const quita = X.alSegundoToque(() => { dos++ })
const u = X.usarAbrir(nav, C[1]); u.tocar()
let v = X.vecinasDe(C[1])
ok('al abrir una carta, sabe cuáles tiene al lado, sin huecos ni repetidas', v.i === 1 && v.L.length === 3, JSON.stringify(v))
u.tocar(); ok('el segundo toque seguido no la abre otra vez: va a Quiero', idas.length === 1 && dos === 1); quita()
ok('abierta desde otro sitio, va sola', X.vecinasDe({ id: 'z' }).L.length === 1)
let menu = null; X.alPedirMenu((m) => { menu = m }); u.mantener(); ok('mantener pulsada pide su menú', menu?.carta.id === 'b')
const listas = ['Coleccion', 'Expansion', 'Cambios', 'Buscar', 'Cuenta', 'Persona', 'Vistas', 'Album']
ok('todas las listas de cartas dicen cuáles son las vecinas', listas.every((f) => /<Vecinas L=/.test(lee(`${A}pantallas/${f}.js`))), listas.filter((f) => !/<Vecinas L=/.test(lee(`${A}pantallas/${f}.js`))).join())
ok('el menú va una vez, para toda la app', /<MenuDeCarta nav=\{nav\} \/>/.test(app))
ok('lo que se mueve en la carta y en el álbum solo cambia de sitio, tamaño u opacidad', ![carta, lee(A + 'piezas/Hojear.js')].some((s) => /useAnimatedStyle\(\(\) => \(\{[^}]*(width|height|top|left):/.test(s)))
// El color de la carta: el catálogo mezcla tipos en inglés y en español.
ok('el color sale también con los tipos en español', ['Oscura', 'Metálica', 'Fuego', 'Agua'].every((x) => new RegExp(`'?${x}'?: COLOR_TIPO\\.`).test(carta)))
// La mesa: la balanza cuenta la que llevas encima.
const trato = lee(A + 'pantallas/Trato.js')
ok('la balanza cuenta la carta que llevas encima', /balanceDe\(IV, dinero\)/.test(trato) && /activateAfterLongPress/.test(trato))
// El escáner: una sola cuenta para la web y la app, y la foto no sale del móvil.
const esc = lee(A + 'pantallas/Escaner.js'), kt = fs.readdirSync(N + 'android/src/main/java/es/pokedoc/lector').map((f) => lee(N + 'android/src/main/java/es/pokedoc/lector/' + f)).join('\n'), sw = lee(N + 'ios/LectorModule.swift'), vivo = lee(R + '/js/mi-coleccion/escaner-vivo.js')
ok('qué carta es se decide con la cuenta de la web', /escaner-buscar\.js/.test(esc) && /escaner-leer\.js/.test(esc) && /escaner-buscar\.js/.test(vivo) && !/function buscarLeida/.test(vivo))
ok('el lector no manda nada a ningún sitio', !/https?:\/\/(?!schemas)|HttpURL|URLSession/.test(kt + sw) && !/fetch\(/.test(esc))
const franjas = (s) => [...s.matchAll(/(-?0\.04)\D+(0\.15)\D+(0\.83)\D+(1\.03)/g)].map((m) => m.slice(1).join())[0]
ok('Android, iPhone y web leen las mismas dos franjas', new Set([kt, sw, vivo].map(franjas)).size === 1 && franjas(kt), [kt, sw, vivo].map(franjas).join(' | '))
const props = (s) => [...s.matchAll(/Prop\("(\w+)"\)/g)].map((m) => m[1]).sort().join()
ok('Android y iPhone entienden lo mismo', props(kt) === props(sw) && ['marco', 'idioma', 'leyendo', 'luz'].every((p) => props(kt).includes(p) && new RegExp(`${p}=\\{`).test(esc)))
ok('cerrar el escáner con una lectura a medias no apaga el hilo que la recibe', !/shutdown\(\)/.test(kt) && /ocupado\.get\(\)/.test(kt) && /addOnSuccessListener\(Lectores\.resultados\)/.test(kt))
ok('la cámara se apaga al salir de la pantalla', /permiso\?\.granted && enfocada && /.test(esc) && /OnViewDestroys/.test(kt))
// Y busca de verdad, con la base fingida: por total, por código y por nombre.
fs.writeFileSync(tmp + '/b.mjs', lee(R + '/js/mi-coleccion/escaner-buscar.js').replace("import { supabase } from '../supabase.js'", 'const supabase = null').replace("'./escaner-leer.js'", `'${R}/js/mi-coleccion/escaner-leer.js'`))
const { buscarLeida } = await import(tmp + '/b.mjs'); const pide = []
const db = { from: () => ({ select: (s) => { const q = { f: [s] }; for (const k of ['eq', 'in', 'or']) q[k] = (...a) => { q.f.push([k, ...a].join(' ')); return q }; q.limit = async () => { pide.push(q.f); return { data: pide.length === 2 ? [{ id: 'x' }] : [] } }; return q } }) }
const r = await buscarLeida({ numero: '5', total: 197, codigo: 'OBF', idioma: 'es' }, { columnas: 'id,tcg_sets(id)', db })
ok('primero por número y total; si no sale, por el código', r.length === 1 && pide[0].some((x) => /card_count_official 197/.test(x)) && pide[1].some((x) => /tcg_online_code OBF/.test(x)) && pide[0].some((x) => /local_id 5,05,005/.test(x)), JSON.stringify(pide))
console.log(mal ? `❌ ${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
