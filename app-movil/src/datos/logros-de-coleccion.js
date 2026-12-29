// Los logros de coleccionista (tu primera joya, una expansión entera, una región, cincuenta de un
// ilustrador, tus tratos). La web los mira al abrir Mi colección; la app solo contaba cuántas cartas
// tenías y los demás no llegaban nunca (1737). Las cuentas, las mismas: js/logros-coleccion.js.
import { cliente } from '../base/datos'
import { supabase } from '../base/supabase'
import { mirarLogros } from '../base/logros'
import * as D from '../../../js/mi-coleccion/datos.js'
import { statsDeColeccion } from '../../../js/logros-coleccion.js'
import { especiesDeLaCarta } from '../../../js/mi-coleccion/pokedex.js'
import { setsDelCatalogo } from '../../../js/sets-catalogo.js'
import { padreDeColeccion } from '../../../js/catalogo-series.js'
import { valorDeLinea } from '../../../js/cardmarket.js'
import { nivelDe, reputacionDe } from '../../../js/cambios-hechos.js'
import { getAllAchievements } from '../../../js/gamification.js'

const fichas = new Map() // de una vez para otra solo se piden las cartas nuevas
const DE_COLECCION = /^(collection_|trades_)/
export async function numerosDeTuColeccion(yo) {
  const lineas = cliente.getQueryData(['lineas', yo]) || (await D.lineasDeTodo(yo))
  const faltan = lineas.filter((l) => !fichas.has(D.claveDeLineaEnMercado(l)))
  if (faltan.length) for (const [k, c] of await D.cartasPorClaves(faltan)) fichas.set(k, c)
  const [precios, rep, ...sets] = await Promise.all([D.preciosGuardados([...new Set(lineas.map((l) => l.card_id))]), reputacionDe(yo).catch(() => null), setsDelCatalogo('WEST'), setsDelCatalogo('JP')])
  const totales = new Map(sets.flat().map((s) => [s.id, s.card_count_total || s.card_count_official || 0]))
  const porId = new Map(), cuantas = new Map(), especies = new Set()
  for (const l of lineas) {
    const c = fichas.get(D.claveDeLineaEnMercado(l))
    if (!c || porId.has(l.card_id)) continue
    porId.set(l.card_id, c)
    const set = padreDeColeccion(c.set_id) || c.set_id
    cuantas.set(set, (cuantas.get(set) || 0) + 1)
    for (const n of especiesDeLaCarta(c) || []) especies.add(Number(n))
  }
  return statsDeColeccion({
    lineas, especies, cambiosHechos: Number(rep?.hechos) || 0, muyDeFiar: rep ? nivelDe(rep) === 'muy' : false,
    cartaDe: (id) => porId.get(id), cuantasPorSet: cuantas, totalDeSet: (id) => totales.get(id) || 0,
    unidad: (l) => valorDeLinea({ ...l, cantidad: 1 }, D.precioDeLinea(l, precios, new Map())) || 0,
  })
}
let turno = null, ultima = 0
// Al meter cartas también, pero como mucho una vez por minuto: hay que releer los precios de todas.
export function mirarLogrosDeColeccion(yo, luego, espera = 4000) {
  if (!yo) return
  clearTimeout(turno)
  const falta = Math.max(espera, ultima + 60_000 - Date.now())
  turno = setTimeout(async () => {
    ultima = Date.now()
    try {
      // Si ya los tienes todos, no se baja nada.
      const [todos, { data }] = await Promise.all([getAllAchievements(), supabase.from('user_profiles').select('achievements').eq('id', yo).maybeSingle()])
      const tengo = new Set(data?.achievements || [])
      if (!data || !todos.some((a) => DE_COLECCION.test(a.condition?.type || '') && !tengo.has(a.id))) return
      mirarLogros(yo, { coleccion: await numerosDeTuColeccion(yo) }, luego)
    } catch { /* se mira otra vez la próxima */ }
  }, falta)
}
