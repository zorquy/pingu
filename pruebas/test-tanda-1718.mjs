// Tanda 1718 — Retos: la clasificación, los de hoy y los tuyos.
let fails = 0
const check = (l, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "  ok " : "  FALLA "} ${l}${!ok && extra !== "" ? " — " + JSON.stringify(extra).slice(0, 400) : ""}`) }
const fin = () => { console.log(fails ? `\n❌ ${fails} FALLAN` : "\n✅ TODO BIEN"); process.exit(fails ? 1 : 0) }
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs"
const R = process.env.PD_RAIZ || "/home/user/pingu", lee = (f) => readFileSync(`${R}/${f}`, "utf8"), A = "app-movil/src/"
const suelto = async (f) => { const d = mkdtempSync("/tmp/t-"); writeFileSync(`${d}/m.mjs`, lee(f).replaceAll("\x27../../../js/", `\x27${R}/js/`)); return import(`${d}/m.mjs`) }

const C = await suelto(A + 'datos/retos-cuentas.js')
check('acierto de sí o no: 14 de 34, el 41 %', C.aciertoDe('carta', { jugadores: 34, acertaron: 14 }) === 41)
check('acierto de cinco: 105 de 155, el 68 %', C.aciertoDe('caro', { jugadores: 31, aciertos: 105, total: 155 }) === 68)
check('Parejas no tiene, y sin nadie tampoco', C.aciertoDe('parejas', { jugadores: 9, aciertos: 1, total: 1 }) === null && C.aciertoDe('carta', { jugadores: 0 }) === null)
const h = C.hoyDeEseReto('silueta', { jugadores: 40, porIntentos: { 1: 10, 2: 8 } })
check('al acabar: «Hoy, a la primera», 25 %', h.texto === 'Hoy, a la primera' && h.por === 25, h)
check('…y en los de cinco, los cinco', C.hoyDeEseReto('caro', { jugadores: 20, porAciertos: { 5: 3 } }).por === 15 && C.hoyDeEseReto('caro', { jugadores: 20, porAciertos: {} }).por === 0)
check('con menos de cinco jugadores se calla', C.hoyDeEseReto('silueta', { jugadores: 4, porIntentos: { 1: 4 } }) === null && C.hoyDeEseReto('silueta', null) === null)
const S = C.cuatroSemanas({ '2026-12-28': 6, '2026-12-01': 9, '2026-11-30': 6 }, '2026-12-28')
check('28 días hasta hoy, como mucho seis cada uno', S.length === 28 && S[27].dia === '2026-12-28' && S[27].n === 6 && S[0].dia === '2026-12-01' && S[0].n === 6 && S[5].n === 0, S[0])
check('lo que falta: la base cuenta uno de más', C.aCuanto({ puesto: 4, faltan: 16, pasarA: 'Marta' }) === 'A 15 XP de Marta' && C.aCuanto({ puesto: 4, faltan: 1, pasarA: 'Marta' }) === 'Empatas con Marta' && C.aCuanto({ puesto: 1 }) === 'Vas en cabeza')
check('hoy contra ayer', C.comparadoConAyer(38, 32) === '6 más que ayer' && C.comparadoConAyer(2, 5) === '3 menos que ayer' && C.comparadoConAyer(0, 0) === '')
const app = lee(A + 'App.js'), en = lee(A + 'enlaces.js')
check('la pantalla existe y /retos#clasificacion la abre', /name="Clasificacion"/.test(app) && /u\.hash === '#clasificacion'\) return \['Clasificacion'\]/.test(en))
check('«Salir con mi nombre» guarda en retos_oculto', /retos_oculto: !si/.test(lee(A + 'datos/retos-de-todos.js')))
const html = lee('retos.html'), js = lee('js/retos.js')
check('web: la clasificación va fuera del historial, antes que él', html.indexOf('id="rtLiga"') > 0 && html.indexOf('id="rtLiga"') < html.indexOf('id="rtHistorial"'))
check('…y en el PC se guarda dentro', /if \(enPc\(\)\) guardarLigaEnElHistorial\(\)/.test(js))
fin()
