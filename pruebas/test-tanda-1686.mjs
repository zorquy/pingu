// 1686: lo del iPhone fuera de la app: la ronda en la isla, los widgets, Siri y el buscador.
import fs from 'node:fs'
import { laRonda } from '/home/user/pingu/app-movil/src/datos/avisos-reglas.js'
const A = `${process.env.PD_RAIZ || '/home/user/pingu'}/app-movil/`, lee = (f) => fs.readFileSync(A + f, 'utf8')
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : JSON.stringify(extra).slice(0, 300)); if (!si) mal++ }
const de = new Map([['b', { username: 'luna', display_name: 'Luna 🌙' }]]), d = { T: { name: '🏆 Copa', slug: 'copa' }, R: [{}] }, ronda = { round_number: 3, phase: 'swiss', status: 'active', ends_at: '2026-01-01T12:00:00Z' }, mesa = { table_number: 4, status: 'active', player_a_id: 'a', player_b_id: 'b' }
let r = laRonda({ d, ronda, mesa, de }, 'a')
ok('mesa, rival y hasta cuándo, sin emojis', r.titulo === 'Mesa 4' && r.rival === 'Luna' && r.torneo === 'Copa' && r.ronda === 'Ronda 3' && r.hasta === Date.parse(ronda.ends_at), r)
ok('sin empezar no hay reloj', laRonda({ d, ronda: { ...ronda, status: 'pending' }, mesa, de }, 'a').hasta === null)
ok('entre rondas, descanso, terminada y sin mesa', [laRonda({ d, ronda: null, mesa: null, de }, 'a'), laRonda({ d, ronda, mesa: { ...mesa, status: 'bye' }, de }, 'a'), laRonda({ d, ronda, mesa: { ...mesa, status: 'finished' }, de }, 'a'), laRonda({ d, ronda, mesa: null, de }, 'a')].map((x) => x.titulo).join() === 'Esperando la siguiente,Descansas,Mesa terminada,Esta no la juegas')
const forma = (s) => s.match(/struct RondaAttributes: ActivityAttributes \{[\s\S]*?\n\}/)?.[0].replace(/\s+/g, ' ')
ok('la forma de la ronda es la misma en la app y en la isla', forma(lee('modules/casa/ios/CasaModule.swift')) && forma(lee('modules/casa/ios/CasaModule.swift')) === forma(lee('targets/widgets/Ronda.swift')))
const J = JSON.parse(lee('app.json')).expo, g = J.ios.entitlements['com.apple.security.application-groups'][0]
ok('el mismo grupo en los tres sitios', lee('modules/casa/ios/CasaModule.swift').includes(`"${g}"`) && lee('targets/widgets/_shared/Siri.swift').includes(`"${g}"`))
ok('la isla está permitida', J.ios.infoPlist.NSSupportsLiveActivities === true && J.plugins.includes('@bacons/apple-targets'))
ok('Siri no canta lo que has tapado', /v\.contains\("•"\)/.test(lee('targets/widgets/_shared/Siri.swift')))
ok('con la colección cerrada, el buscador del iPhone se vacía', /!yo \|\| cerrada \? 'nada'/.test(lee('src/datos/buscador-iphone.js')))
const B = lee('src/datos/buscador-iphone.js').match(/export function paraElBuscador[\s\S]*?\n\}/)[0]
ok('lo que busca el iPhone abre la carta', /\/carta\/\$\{encodeURIComponent\(c\.id\)\}/.test(B) && /p\[0\] === 'carta'/.test(lee('src/enlaces.js')))
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
