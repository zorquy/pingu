// 1684: lo que la web tenía y la app no: de qué te avisa, los dos pasos, dónde la tienes abierta y comparar colecciones.
import fs from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu'
const { frenteAFrente } = await import(`${R}/js/mi-coleccion/frente-a-frente.js`), { nombreDeNavegador } = await import(`${R}/js/doble-factor.js`)
const lee = (f) => fs.readFileSync(`${R}/app-movil/src/${f}`, 'utf8')
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : JSON.stringify(extra).slice(0, 300)); if (!si) mal++ }
const l = (card_id, x = {}) => ({ card_id, market: 'WEST', idioma: 'es', ...x })
const f = frenteAFrente([l('a'), l('a', { idioma: 'en' }), l('b'), l('c', { market: 'JP' })], [l('a', { variante: 'reverse' }), l('c'), l('d')])
ok('te faltan, las dos y solo tú; una vez cada carta', f.faltan.map((x) => x.card_id + x.market).join() === 'bWEST,cJP' && f.dos.length === 1 && f.solo.map((x) => x.card_id).join() === 'c,d', f)
ok('sin nada no falla', frenteAFrente(null, undefined).faltan.length === 0)
ok('la app se reconoce entre tus sesiones', nombreDeNavegador('okhttp/4.12.0') === 'App de Android' && nombreDeNavegador('PokeDoc/112 CFNetwork/1568 Darwin/24.0') === 'App de iPhone' && /Chrome/.test(nombreDeNavegador('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36')))
const S = lee('pantallas/Seguridad.js'), A = lee('App.js'), E = lee('enlaces.js')
ok('usa las mismas preferencias que la web', /notification_prefs_disabled/.test(S) && /notification_email_disabled/.test(S) && /seccionesDeAvisos/.test(S))
ok('con dos pasos, el código se pide al entrar por donde sea', /<PideCodigo \/>/.test(A) && /estadoMfa\(supabase\)/.test(S))
ok('sin el código no se queda dentro', /const fuera = async \(\) => \{ setF\(null\); await salir\(\)/.test(S))
ok('quitar los dos pasos pide el código', /actual !== 'aal2'\) return setHoja\('quitar'\)/.test(S))
ok('un alta a medias se deshace', /if \(a\) await quitar\(supabase, a\.factorId\)/.test(S))
ok('los enlaces de ajustes abren lo suyo', /avisos: \['QueAvisos'\], seguridad: \['Seguridad'\]/.test(E))
// Lo que la app cambia por un puente tiene que dar todo lo que se le pide: comentar en una guía fallaba por eso.
const M = fs.readFileSync(`${R}/app-movil/metro.config.js`, 'utf8'), de = M.match(/\[((?:'[\w-]+\.js',? ?)+)\]\.map/)[1].match(/[\w-]+\.js/g), nada = lee('puentes/nada.js')
const todos = fs.readdirSync(`${R}/app-movil/src`, { recursive: true }).filter((x) => x.endsWith('.js')).map((x) => lee(x)).join('\n')
const piden = de.flatMap((x) => [...todos.matchAll(new RegExp(`import \\{([^}]+)\\} from '[^']*/js/${x.replace('.', '\\.')}'`, 'g'))].flatMap((y) => y[1].split(',').map((z) => z.trim().split(' as ')[0])))
ok('los puentes dan todo lo que la app les pide', piden.every((n) => new RegExp(`export (const|function|async function) ${n}\\b`).test(nada)), piden)
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
