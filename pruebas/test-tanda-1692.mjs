// 1692: en la app, el reto y sus opciones son del mismo día (entre las 00:00 y la 01:00 de España salía la silueta de hoy
// con las opciones de ayer), y lo que vale tu colección cuenta el producto sellado, como la web.
import fs from 'node:fs'
import { cambioDelMes } from '/home/user/pingu/js/hoy.js'
import { diaDeHoy, pedirTablero, vigencia } from '/home/user/pingu/app-movil/src/datos/reto-del-dia.js'
const A = '/home/user/pingu/app-movil/', lee = (f) => fs.readFileSync(A + f, 'utf8')
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : JSON.stringify(extra).slice(0, 300)); if (!si) mal++ }

ok('a las 00:30 de España sigue siendo el reto de ayer, como en el servidor', diaDeHoy(new Date('2026-12-24T23:30:00Z')) === '2026-12-24' && diaDeHoy(new Date('2026-12-25T00:01:00Z')) === '2026-12-25')
const falso = (dias) => { const pedidas = []; return [pedidas, async (u) => { pedidas.push(u); return { ok: true, json: async () => ({ dia: dias[Math.min(pedidas.length, dias.length) - 1] }) } }] }
let [P, pedir] = falso(['2026-12-25']); let t = await pedirTablero('quien-es', { hoy: '2026-12-25', pedir })
ok('el de hoy se pide una vez, con la misma dirección que la web', P.length === 1 && P[0].endsWith('/quien-es?v=3') && t.dia === '2026-12-25', P)
;[P, pedir] = falso(['2026-12-24', '2026-12-25']); t = await pedirTablero('quien-es', { hoy: '2026-12-25', pedir })
ok('si internet guarda aún el de ayer, se pide otra vez', P.length === 2 && t.dia === '2026-12-25', P)
;[P, pedir] = falso(['1950-01-01']); t = await pedirTablero('quien-es', { libre: 77, hoy: '2026-12-25', pedir })
ok('una de más, una vez y con su número', P.length === 1 && /\?libre=77$/.test(P[0]), P)
ok('el de otro día no se queda guardado como el de hoy', vigencia(null, '2026-12-25')({ state: { data: { dia: '2026-12-24' } } }) === 0 && vigencia(null, '2026-12-25')({ state: { data: { dia: '2026-12-25' } } }) === Infinity && vigencia(7, 'x')({ state: {} }) === Infinity)
const R = lee('src/pantallas/Retos.js')
ok('se juega el día del tablero que se ve', /const dia = \(!libre && pub\.data\?\.dia\) \|\| hoy/.test(R) && !/Europe\/Madrid/.test(R))
ok('los widgets cuentan el reto con el mismo día', /TimeZone\.getTimeZone\("UTC"\)/.test(lee('modules/casa/android/src/main/java/es/pokedoc/casa/Widgets.kt')) && /TimeZone\(identifier: "UTC"\)/.test(lee('targets/widgets/Widgets.swift')))

// ── Lo que vale ──
const C = lee('src/datos/coleccion.js')
const cambioDesde = new Function(`${C.match(/export const cambioDesde = [\s\S]*?\n}\n/)[0].replace('export ', '')}; return cambioDesde`)()
const d = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), H = [45, 33, 31, 20, 5, 0].map((n, i) => ({ dia: d(n), valor: 100 + i * 7 }))
ok('«este mes» es el mismo que en la web', cambioDesde(H, 30, true).euros === cambioDelMes(H).cambio, [cambioDesde(H, 30, true), cambioDelMes(H)])
ok('y si la historia no llega a un mes, no se dice', cambioDesde(H.slice(3), 30, true) === null && cambioDelMes(H.slice(3)) === null && cambioDesde(H.slice(3), 30).euros === 14)
ok('la cifra suma las cartas y el sellado', /valorParaElPanel\(yo\)/.test(C) && /cartas \+ sellado/.test(C) && /'valor-sellado'/.test(lee('src/datos/sellado.js')))
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
