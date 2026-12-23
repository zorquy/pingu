// 1675: la app en el iPhone. Lo que se ve en el simulador lo saca herramientas/app-ios (GitHub); aquí, lo que se puede
// comprobar sin Mac: el punto de los miles, volver a la sección sin apilar otra y la carta con su propia pila.
import fs from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = `${R}/app-movil/src/`
let mal = 0
const ok = (que, si) => { console.log(si ? '✅' : '❌', que); if (!si) mal++ }
const lee = (f) => fs.readFileSync(A + f, 'utf8')

const arr = lee('base/arranque.js'), i = arr.indexOf('export const conPunto')
ok('arranque.js trae el punto de los miles', i > 0)
// Se ejecuta de verdad el trozo, con un Intl que no entiende «always» (como el del iPhone).
const Real = Intl.NumberFormat, trozo = arr.slice(i).replace('export const', 'const')
const falso = { NumberFormat: function (l, o = {}) { const { useGrouping, ...r } = o; return new Real(l, useGrouping === false ? o : r) } }
const Num = { prototype: { toLocaleString (l, o = {}) { const { useGrouping, ...r } = o; return new Real(l, useGrouping === false ? o : r).format(Number(this)) } } }
new Function('Intl', 'Number', trozo)(falso, Num)
const euros = new falso.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' })
ok('2436,29 lleva su punto', euros.format(2436.29).replace(/\s/g, ' ') === '2.436,29 €')
ok('12345 no lleva dos', euros.format(12345).replace(/\s/g, ' ') === '12.345,00 €')
ok('88 se queda igual', euros.format(88).replace(/\s/g, ' ') === '88,00 €')
ok('suelto (toLocaleString) también', Num.prototype.toLocaleString.call(4612, 'es-ES') === '4.612')
ok('sin agrupar se respeta', Num.prototype.toLocaleString.call(2026, 'es-ES', { useGrouping: false }) === '2026')
ok('en inglés no se toca', Num.prototype.toLocaleString.call(1234.5, 'en-US') === '1,234.5')

const enl = lee('enlaces.js')
ok('ir a una sección vuelve a la que hay (pop)', /\['Secciones', \{ screen: n, params: d \}, \{ pop: true \}\]/.test(enl))
for (const f of fs.readdirSync(A + 'pantallas')) for (const m of lee('pantallas/' + f).matchAll(/(?:navigate|ir)\('Secciones'[^\n]{0,140}/g)) ok(`${f}: a Secciones con pop`, /pop: true/.test(m[0]))
const app = lee('App.js')
ok('en el iPhone la carta lleva su pila', /name="Carta" component=\{Platform\.OS === 'ios' \? CartaEnSuPila : Carta\}/.test(app))
ok('dentro de ella están todas las pantallas', /name="LaCarta"[\s\S]{0,260}\{lasPantallas\}/.test(app) && app.split('{lasPantallas}').length === 3)
ok('«LaCarta» no sale en los fallos', app.split('nombreReal(').length >= 3)
const hoja = lee('piezas/Hoja.js')
ok('la hoja sube con el teclado, en los dos', /useReanimatedKeyboardAnimation/.test(hoja) && /marginBottom: k/.test(hoja) && /const k = Math\.max\(0, -teclado\.value\)/.test(hoja))
const capa = lee('piezas/Capa.js')
ok('lo de encima va en <Capa>: en el iPhone, capa propia y no ventana', /Platform\.OS === 'ios'\) return <FullWindowOverlay>/.test(capa) && /<Modal /.test(capa))
const conModal = ['piezas', 'pantallas'].flatMap((d) => fs.readdirSync(A + d).filter((f) => f !== 'Capa.js' && /<Modal\b/.test(lee(`${d}/${f}`))))
ok('nadie más usa Modal suelto', !conModal.length, conModal.join())
const g = lee('piezas/Grafica.js')
const P = (v, suelo, alto = 104) => { const abajo = Math.min(...v), max = Math.max(...v), r = Math.max(max - abajo, max * suelo) || max * 0.1 || 1, min = Math.max(0, abajo - (r - (max - abajo)) / 2); return v.map((x) => 14 + (1 - (x - min) / r) * (alto - 34)) }
ok('la cuenta de la gráfica es la de aquí', g.includes('abajo = Math.min(...v), max = Math.max(...v), r = Math.max(max - abajo, max * suelo) || max * 0.1 || 1, min = Math.max(0, abajo - (r - (max - abajo)) / 2)'))
const y = P([88, 88, 85, 88], 0.16), y0 = P([88, 88, 85, 88], 0), y2 = P([10, 90], 0.16)
ok('3 € en 88 no parecen un desplome', Math.abs(y[2] - y[0]) < 20 && Math.abs(y0[2] - y0[0]) > 60)
ok('un cambio grande sigue llenando la altura, sin salirse', Math.abs(y2[0] - y2[1]) === 70 && [...y, ...y2].every((n) => n >= 14 && n <= 84))
const j = JSON.parse(fs.readFileSync(`${R}/app-movil/app.json`, 'utf8')).expo
ok('permisos del iPhone, explicados en español', ['Camera', 'PhotoLibrary', 'Motion', 'FaceID'].every((x) => /^Para /.test(j.ios.infoPlist[`NS${x}UsageDescription`])) && j.ios.infoPlist.CFBundleDevelopmentRegion === 'es')
ok('ni micrófono ni ponerse encima de otras apps', ['RECORD_AUDIO', 'SYSTEM_ALERT_WINDOW', 'WRITE_SETTINGS'].every((x) => j.android.blockedPermissions.includes('android.permission.' + x)) && j.plugins.some((x) => x[0] === 'expo-camera' && x[1].microphonePermission === false))
console.log(mal ? `FALLAN ${mal}` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
