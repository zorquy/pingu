// 1682: los avisos del móvil. Qué suena y qué no, cuándo se sigue tu ronda, y que cada enlace abre su pantalla.
import fs from 'node:fs'
import { canalDe, paraSonar, tocaRonda } from '/home/user/pingu/app-movil/src/datos/avisos-reglas.js'
const A = `${process.env.PD_RAIZ || '/home/user/pingu'}/app-movil/`, lee = (f) => fs.readFileSync(A + f, 'utf8')
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : JSON.stringify(extra).slice(0, 300)); if (!si) mal++ }
const m = (id, sala, en, body = 'hola') => ({ id, conversation_id: sala, sender_id: 'x', body, created_at: en }), a = (id, type = 'forum_reply') => ({ id, type, title: '🔔 Te han contestado', body: 'Luna', link: '/tema/3' })

let r = paraSonar({ avisos: [a(1)], mensajes: [m(1, 's1', '2026-01-01T10:00')], vistos: [] })
ok('un mensaje y un aviso: dos, sin emojis, cada uno con su enlace', r.L.length === 2 && r.L[1].titulo === 'Te han contestado' && r.L[0].link === '/mensajes?c=s1', r)
r = paraSonar({ avisos: [a(1)], mensajes: [m(1, 's1', '2026-01-01T10:00')], vistos: r.ids })
ok('lo que ya sonó no vuelve a sonar', !r.L.length && !r.ids.length, r)
r = paraSonar({ avisos: [], mensajes: [m(3, 's1', '2026-01-01T10:02', 'tres'), m(2, 's1', '2026-01-01T10:01'), m(1, 's1', '2026-01-01T10:00')], vistos: [] })
ok('tres mensajes de la misma persona son un aviso', r.L.length === 1 && r.L[0].texto === '3 mensajes nuevos' && r.L[0].id === 'm-3', r)
r = paraSonar({ avisos: [1, 2, 3, 4, 5].map((n) => a(n)), mensajes: [], vistos: [] })
ok('más de tres se juntan en uno, y se apuntan los cinco', r.L.length === 1 && /^5 /.test(r.L[0].titulo) && r.L[0].link === '/avisos' && r.ids.length === 5, r)
ok('una foto sin texto también se dice', paraSonar({ avisos: [], mensajes: [m(1, 's', 'x', '')], vistos: [] }).L[0].texto === 'Te ha mandado una foto')
ok('cada aviso a su canal', canalDe('mensaje') === 'mensajes' && canalDe('torneo_ronda') === 'torneos' && canalDe('trade_match') === 'general')

const yo = { status: 'active' }, T = (x) => ({ format: 'standard', status: 'registration_closed', start_at: '2026-01-01T12:00Z', ...x }), en = (h) => Date.parse('2026-01-01T12:00Z') + h * 36e5
ok('se sigue mientras se juega, y desde dos horas antes', tocaRonda(T({ status: 'in_progress' }), yo, en(9)) && tocaRonda(T(), yo, en(-1)) && !tocaRonda(T(), yo, en(-3)))
ok('no se sigue si no juegas, en cola, en una liga o ya acabado', !tocaRonda(T({ status: 'in_progress' }), null) && !tocaRonda(T({ status: 'in_progress' }), { status: 'waitlisted' }) && !tocaRonda(T({ status: 'in_progress', format: 'league' }), yo) && !tocaRonda(T({ status: 'finished' }), yo, en(1)))

const K = lee('modules/casa/android/src/main/java/es/pokedoc/casa/Ronda.kt'), X = lee('modules/casa/android/src/main/AndroidManifest.xml'), E = lee('src/enlaces.js')
// Desde la 1727 no hay servicio: Google Play pide un vídeo por cada uno.
ok('la ronda es un aviso normal, sin servicio en primer plano', !/FOREGROUND_SERVICE|foregroundServiceType|"\.Ronda"/.test(X.replace(/<!--[\s\S]*?-->/g, '')) && !/Service\(\)|startForeground/.test(K))
ok('caduca sola: con la app cerrada nadie la corrige', /setTimeoutAfter\(if \(hasta > 0\) quedan else SIN_RELOJ\)/.test(K) && /mesa <= 0 \|\| \(hasta > 0 && quedan <= 0\)\) \{ quitar\(c\); return false/.test(K))
ok('sin permiso de avisos no se intenta', /POST_NOTIFICATIONS\) != PackageManager\.PERMISSION_GRANTED\) return false/.test(K))
ok('los enlaces de los avisos abren la mesa y la conversación', /'mesa'\) return \['TuMesa'/.test(E) && (E.match(/\['Conversacion', \{ id: q\.get\('c'\)/g) || []).length === 2)
ok('la tarea se declara al cargar, no dentro de una pantalla', /^if \(HAY_AVISOS\) \{\n  Tareas\.defineTask/m.test(lee('src/datos/avisos-movil.js')))
ok('la descripción del plugin está en app.json', /"expo-background-task"/.test(lee('app.json')))
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
