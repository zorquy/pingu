// 1699: una cuenta creada en la app tiene nombre, se puede borrar, y Apple no deja a nadie en una cuenta vacía.
import { readFileSync } from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = `${R}/app-movil/src/`, lee = (p) => readFileSync(A + p, 'utf8')
let fails = 0; const check = (q, ok) => { console.log(ok ? '✅' : '❌ FALLA', q); if (!ok) fails++ }
const E = lee('piezas/Estrenar.js'), S = lee('base/sesion.js'), T = lee('piezas/TuCuenta.js'), C = lee('pantallas/Cuenta.js'), P = lee('puentes/app.js')
// Las dos reglas puras, ejecutadas.
const saca = (s, re) => s.match(re)[0].replace('export ', '')
const { faltaNombre, nombreSugerido } = new Function(`${saca(E, /export const faltaNombre[^\n]+/)}\n${saca(E, /export function nombreSugerido[\s\S]+?\n\}/)}\nreturn { faltaNombre, nombreSugerido }`)()
const u = { user: { id: 'a', email: 'ash@ejemplo.es', user_metadata: {} } }, p = { id: 'a', username: null, tipo: 'persona' }
check('sin usuario se pregunta', faltaNombre({ sesion: u, perfil: p, fresco: true }))
check('con usuario, no', !faltaNombre({ sesion: u, perfil: { ...p, username: 'ash' }, fresco: true }))
check('con la ficha guardada en el móvil, no: puede ser vieja', !faltaNombre({ sesion: u, perfil: p, fresco: false }))
check('una tienda, no', !faltaNombre({ sesion: u, perfil: { ...p, tipo: 'tienda' }, fresco: true }))
check('ni con la ficha de la cuenta de antes', !faltaNombre({ sesion: u, perfil: { ...p, id: 'b' }, fresco: true }) && !faltaNombre({ sesion: null, perfil: p, fresco: true }))
check('sugiere el nombre de Google o Apple', nombreSugerido({ user: { user_metadata: { full_name: 'Ash K' } } }) === 'Ash K' && nombreSugerido(u) === 'ash')
check('un correo oculto de Apple no es un nombre', nombreSugerido({ user: { email: 'x8k2f@privaterelay.appleid.com' } }) === '')
check('el nombre de usuario se hace igual que en la web', (() => { const f = new Function(`${saca(P, /export const slugify[^\n]+/)}\nreturn slugify`)(), w = new Function(`${saca(readFileSync(`${R}/js/app.js`, 'utf8'), /export function slugify[\s\S]+?\n\}/)}\nreturn slugify`)(); return ['Ñandú  Pérez', 'Ash_99!', '--a  b', 'ピカチュウ', 'x'.repeat(99)].every((x) => f(x) === w(x)) })())
check('pide los 14 años y lo apunta como la web', /Tengo 14 años o más/.test(E) && /edad_14_aceptada/.test(E) && /&& edad/.test(E))
check('la pantalla está puesta en la app', /<Estrenar nav=\{nav\} \/>/.test(lee('App.js')))
check('solo se quita una cuenta sin cartas ni deseos', /quitarVacia[\s\S]+user_collection[\s\S]+user_wants[\s\S]+cuenta_borrar_ya/.test(S) && /Boolean\(route\.params\?\.siempre\)/.test(C))
const { tocaUnir } = new Function(`${saca(E, /export const tocaUnir[^\n]+/)}\nreturn { tocaUnir }`)(), mia = { ...p, username: 'ash' }
check('1700: tras quitar la vacía, al entrar en la tuya se ofrece unir Apple', tocaUnir({ sesion: u, perfil: mia, fresco: true }, true) && /<UnirAlEntrar \/>/.test(lee('App.js')) && /if \(deApple\) guardarPreferencia\('unir-apple', '1'\)/.test(E))
check('1700: y solo entonces', !tocaUnir({ sesion: u, perfil: mia, fresco: true }, false) && !tocaUnir({ sesion: u, perfil: p, fresco: true }, true) && !tocaUnir({ sesion: null, perfil: null, fresco: true }, true))
check('unir Apple a la de siempre, en Ajustes', /linkIdentity\(ficha\)/.test(S) && /identity_already_exists/.test(S) && /<UnirApple \/>/.test(C))
check('sin nombre de usuario también se puede borrar la cuenta', /perfil\?\.username \|\| 'borrar'/.test(T))
check('una cuenta cerrada no entra en la app', /is_banned\) \{ await salir/.test(S))
check('un logro que no se guarda no da XP en bucle', /if \(error\) return \[\]\s+const bonusXp/.test(readFileSync(`${R}/js/gamification.js`, 'utf8')))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
