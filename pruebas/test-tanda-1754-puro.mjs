// Tanda 1754 — lo puro de /admin → La app: nombres de móvil, versiones, cifras, filtros y correos pegados. Y que la app diga su número bien.
import { readFileSync } from 'node:fs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const { nombreDeMovil: n, leerAgente, prepararFilas, cifras, versiones, filtrar, correosDe, repartir } = await import(`${RAIZ}/admin/js/app-puro.js`)
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok ? ' — ' + JSON.stringify(extra).slice(0, 300) : ''}`) }
const M = [['iPhone16,1', 'iphone', 'iPhone 15 Pro'], ['iPhone99,1', 'iphone', 'iPhone (99,1)'], ['phone', 'iphone', ''], ['iPad14,3', 'iphone', 'iPad'], ['samsung SM-S911B', 'android', 'Samsung Galaxy S23'], ['samsung SM-A546E', 'android', 'Samsung Galaxy A54'], ['samsung SM-T000', 'android', 'Samsung SM-T000'], ['motorola moto g22', 'android', 'Motorola moto g22'], ['Xiaomi Redmi Note 12', 'android', 'Xiaomi Redmi Note 12'], ['Google Pixel 8a', 'android', 'Google Pixel 8a'], ['tecno X6', 'android', 'Tecno X6'], ['Sin nombre', 'android', ''], [null, 'android', '']]
for (const [m, s, q] of M) check(`${m} → ${q || '(no se sabe)'}`, n(m, s) === q, n(m, s))
check('el agente de un fallo', JSON.stringify(leerAgente('PokeDoc app 25 · motorola moto g22 android 12')) === '{"numero":127,"modelo":"motorola moto g22","so":"12"}' && leerAgente('PokeDoc app 26 · phone ios 18.6').numero === 128 && leerAgente('Mozilla/5.0') === null && leerAgente(null) === null)

const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
const antes = [{ user_id: 'a', username: 'ane', display_name: 'Ané', sistema: 'android', ultima: hace(1), avisos: true, fallos: 0 }, { user_id: 'b', username: 'bea', sistema: 'android', ultima: hace(9), agente: 'PokeDoc app 25 · motorola moto g22 android 12', fallos: 2 }, { user_id: 'c', username: 'leo', sistema: 'iphone', ultima: hace(2) }]
let F = prepararFilas(antes)
check('antes de la 129 nadie es viejo y se dice lo que se sabe', F.every((f) => !f.vieja) && F[0].version === '128 o antes' && F[1].version === '127–128' && F[1].movil === 'Motorola moto g22' && F[1].sistemaTexto === 'Android 12', F)
F = prepararFilas([...antes, { user_id: 'd', username: 'iris', sistema: 'android', modelo: 'Google Pixel 8a', so: '16', numero: 130, ultima: hace(0) }, { user_id: 'a', username: 'ane', sistema: 'iphone', modelo: 'iPhone16,1', so: '18.6', numero: 129, ultima: hace(0) }, { user_id: 'e', username: 'pol', sistema: 'android', modelo: 'x y', so: '14', numero: 129, ultima: hace(20) }])
check('después, vieja es la que va por detrás en SU sistema', F.map((f) => +f.vieja).join('') === '111001', F.map((f) => f.vieja))
const c = cifras(F)
check('las cifras cuentan personas, no móviles', JSON.stringify(c) === '{"personas":5,"semana":3,"android":4,"iphone":2,"viejas":4}', c)
const V = versiones(F)
check('las versiones, de nueva a vieja y las que no se saben al final', V.map((v) => v.nombre + v.n).join('|') === 'Android 1301|Android 1291|iPhone 1291|Android 128 o antes2|iPhone 128 o antes1', V)
check('los filtros y el buscador', filtrar(F, 'iphone', '').length === 2 && filtrar(F, 'fallos', '').length === 1 && filtrar(F, 'todos', 'ane').length === 2 && filtrar(F, 'todos', 'pixel')[0].username === 'iris' && filtrar(F, 'vieja', '@pol').length === 1)
check('los correos de cualquier pegado, una vez', correosDe('Ana <ana@x.com>, LEO@x.com;\nleo@x.com\n«bea@y.es» basura @nada').join() === 'ana@x.com,leo@x.com,bea@y.es' || correosDe('Ana <ana@x.com>, LEO@x.com;\nleo@x.com\nbea@y.es basura @nada').join() === 'ana@x.com,leo@x.com,bea@y.es', correosDe('Ana <ana@x.com>, LEO@x.com;\nleo@x.com\nbea@y.es basura @nada'))
const R = repartir([{ correo: '1', user_id: 'a' }, { correo: '2', user_id: 'z' }, { correo: '3', user_id: null }], F)
check('los tres montones', R.con.length === 1 && R.sin[0].correo === '2' && R.nadie[0].correo === '3')

console.log('── Lo que manda la app ──')
const app = JSON.parse(readFileSync(`${RAIZ}/app-movil/app.json`, 'utf8')).expo, ver = readFileSync(`${RAIZ}/app-movil/src/base/version.js`, 'utf8')
check('su número es el de las tiendas', Number(/PAQUETE = (\d+)/.exec(ver)[1]) + 102 === app.android.versionCode && /NUMERO = PAQUETE \+ 102/.test(ver), app.android.versionCode)
const q = readFileSync(`${RAIZ}/app-movil/src/datos/en-que-movil.js`, 'utf8')
check('solo modelo, sistema y versión: nada del dueño', !/deviceName|device_name|token|uuid/i.test(q) && !/device_name|ANDROID_ID|identifierForVendor/.test(readFileSync(`${RAIZ}/app-movil/modules/casa/android/src/main/java/es/pokedoc/casa/CasaModule.kt`, 'utf8') + readFileSync(`${RAIZ}/app-movil/modules/casa/ios/CasaModule.swift`, 'utf8')))
check('y la página de privacidad lo cuenta', /Tu móvil, si usas la app/.test(readFileSync(`${RAIZ}/privacidad.html`, 'utf8')))
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ 1754 puro: todo bien')
process.exit(fails ? 1 : 0)
