// 1668: las pantallas nuevas de la app, el arranque con el logo y lo que pasa por encima (vuelo, mascota y fiesta).
import fs from 'fs'
import path from 'path'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil/src/'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')
const todos = fs.readdirSync(A, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => [f, lee(path.join(A, f))])
const { enLaApp } = await import('../herramientas/app-sin-definir.mjs')
const sin = enLaApp(); ok('ningún nombre sin importar en toda la app (Logros se cerraba por uno)', !sin.length, sin.join(', '))
const app = lee(A + 'App.js'), arr = lee(A + 'piezas/Arranque.js')
ok('el arranque: solo una vez, se salta tocando y no se queda puesto si algo falla', /let visto = false/.test(arr) && /onPress=\{saltar\}/.test(arr) && /const seguro = setTimeout/.test(arr) && /<Arranque \/>/.test(app))
ok('el logo del móvil se quita cuando el nuestro ya está puesto, no antes', !/hideAsync/.test(app) && /hideAsync/.test(arr))
ok('tirar para refrescar es la misma pieza en todas las listas', !todos.some(([n, s]) => n !== path.join('piezas', 'Tirar.js') && /<RefreshControl/.test(s)))
const rutas = new Set([...app.matchAll(/<Pila\.Screen (?:key=\{n\} )?name="([A-Za-z]+)"/g)].map((m) => m[1])); for (const m of app.matchAll(/\{\[([^\]]+)\]\.map\(\(n\) => <Pila\.Screen/g)) m[1].match(/[A-Za-z]+/g).forEach((x) => rutas.add(x))
for (const m of (app.match(/const SUELTAS_DE_TIENDA = \[(.*)\]/) || ['', ''])[1].matchAll(/\['([A-Za-z]+)'/g)) rutas.add(m[1])
const pide = todos.flatMap(([n, s]) => [...s.matchAll(/(?:navigate|replace|push|ir)\('([A-Z][A-Za-z]+)'/g)].map((m) => [n, m[1]])).filter(([, x]) => !rutas.has(x) && !['Inicio', 'Aprender', 'Colección', 'Comunidad', 'Jugar'].includes(x))
ok('todo lo que se abre tiene su pantalla', !pide.length, pide.map((x) => x.join(' → ')).join(', '))
ok('ningún botón sin hacer nada', !todos.some(([, s]) => /onPress=\{\(\) => \{\}\}/.test(s)))
const g = lee(R + '/js/gamification.js'); const i = g.indexOf('export function showAchievementModal'), j = g.indexOf('document.getElementById', i), k = g.indexOf("typeof document === 'undefined'", i)
ok('ganar un logro sin página no rompe: lo celebra la app', k > i && k < j && /celebrar-momento\.js'\)\]: aqui\('puentes\/celebrar\.js'\)/.test(lee(R + '/app-movil/metro.config.js')))
const pu = lee(A + 'puentes/celebrar.js'); ok('el puente tiene lo que la web pide', ['celebrarNivel', 'celebrarRacha', 'celebrarLogro'].every((x) => pu.includes(`export const ${x}`) || pu.includes(`export function ${x}`)))
const al = lee(A + 'datos/alEntrar.js'); ok('abrir la app cuenta el día de la racha y dice que estás en línea, menos las tiendas', /checkDailyStreak\(yo\)/.test(al) && /latido_en_linea/.test(al) && /tipo !== 'tienda'/.test(al) && /<AlEntrar \/>/.test(app))
const c = lee(A + 'datos/coleccion.js'); ok('la marca del vuelo no llega a la base', (c.match(/_vuela, \.\.\.l/g) || []).length === 2)
ok('la expansión entera solo se celebra si se ve llegar', /antes\.current < cartas\.length && n === cartas\.length/.test(lee(A + 'pantallas/Expansion.js')))
for (const f of ['saluda', 'baila']) ok(`mascota-${f}.webp está y pesa poco`, fs.statSync(R + `/app-movil/recursos/mascota-${f}.webp`).size < 6e5)
console.log(mal ? `${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
