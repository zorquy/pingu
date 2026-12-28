// Tanda 1720 — App: torneos con código, avisos, premios y el rival que no llega.
let fails = 0
const check = (l, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "  ok " : "  FALLA "} ${l}${!ok && extra !== "" ? " — " + JSON.stringify(extra).slice(0, 400) : ""}`) }
const fin = () => { console.log(fails ? `\n❌ ${fails} FALLAN` : "\n✅ TODO BIEN"); process.exit(fails ? 1 : 0) }
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs"
const R = process.env.PD_RAIZ || "/home/user/pingu", lee = (f) => readFileSync(`${R}/${f}`, "utf8"), A = "app-movil/src/"
const suelto = async (f) => { const d = mkdtempSync("/tmp/t-"); writeFileSync(`${d}/m.mjs`, lee(f).replaceAll("\x27../../../js/", `\x27${R}/js/`)); return import(`${d}/m.mjs`) }

const X = await suelto(A + 'datos/torneo-reglas.js')
const ya = Date.now(), iso = (min) => new Date(ya + min * 6e4).toISOString()
const d = (min, checkin, a, b) => [{ T: { swiss_bo: 1, checkin_minutes: checkin }, R: [], P: [], Rep: [], S: [] }, { id: 'r', status: 'active', phase: 'swiss', started_at: iso(-min) }, { id: 'm', status: 'active', player_a_id: 'yo', player_b_id: 'el', check_in_a_at: a, check_in_b_at: b }, 'yo']
const falta = X.tuMesa(...d(2, 5, iso(-1), null))
check('tú estás y él no: se cuenta hasta que acaba el check-in', Math.abs(falta.falta - (ya + 3 * 6e4)) < 50, falta)
check('si está él, no', !X.tuMesa(...d(2, 5, iso(-1), iso(-1))).falta)
check('si no estás tú, tampoco: primero di que estás', !X.tuMesa(...d(2, 5, null, null)).falta && X.tuMesa(...d(2, 5, null, null)).fase === 'estoy')
check('sin check-in no se espera a nadie', !X.tuMesa(...d(2, 0, null, null)).falta && !X.tuMesa(...d(2, 0, iso(-1), null)).falta)
const j = lee(A + 'pantallas/TorneoJugar.js'), T = lee(A + 'pantallas/Torneo.js'), J = lee(A + 'pantallas/Jugar.js'), p = lee(A + 'piezas/DelTorneo.js'), D = lee(A + 'datos/torneo.js')
check('al acabar, la app lo pide como la web', /torneos_reclamar_ausencia/.test(D) && /<NoLlega /.test(j))
check('los que piden código salen en la lista', !/is_private', false/.test(J) && /texto="Con código"/.test(J))
check('el código se escribe y se manda', /p_codigo: codigo \|\| null/.test(D) && /T\.is_private && !codigo\.trim\(\)/.test(T))
check('si el código está mal, la hoja no se cierra', /if \(await hacer\([^\n]*\)\) setApuntar\(false\)/.test(T))
check('«Tengo un código», solo si hay alguno abierto', /is_private && x\.status === 'registration_open'/.test(J) && /if \(!L\.length\) return null/.test(p))
const { podioDePremios, premiosDeTorneo } = await import(`${R}/js/torneos/comun.js`)
const P = premiosDeTorneo({ prizes: [{ puesto: '1.º', premio: 'Una caja' }, { puesto: '2.º', premio: '6 sobres' }, { puesto: '3.º', premio: '3 sobres' }, { puesto: 'Todos', premio: 'Un sobre' }] })
check('premios: podio de tres y el resto debajo', podioDePremios(P)?.length === 3 && P.length === 4 && /tres \? L\.slice\(3\) : L/.test(p))
check('solo los avisos escritos a mano', /\.eq\('kind', 'aviso'\)/.test(p))
fin()
