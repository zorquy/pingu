// EN QUÉ IDIOMAS SALIÓ CADA CARTA (1764): los de su expansión, como en la web (`idiomas_de_set`, 911). Dragon no salió en
// español, así que no se ofrece. Todo lo que añade, edita o busca una carta pregunta aquí; si aún no se sabe, todos.
import { useQueries } from '@tanstack/react-query'
import { cliente, lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { HAY_BANDERA } from '../piezas/Bandera'
import { IDIOMAS, idiomasParaAnadirEn } from '../../../js/cardmarket.js'

const OCCIDENTALES = IDIOMAS.filter((i) => ['es', 'en', 'fr', 'de', 'it', 'pt'].includes(i.id))
const de = (carta) => [carta?.market || 'WEST', carta?.set_id || null]
// Un fallo de red no se guarda como respuesta: a la siguiente se vuelve a pedir.
const consulta = ([market, set]) => ({ queryKey: ['idiomas-set', market, set], enabled: Boolean(set), retry: false, staleTime: 12 * 36e5, queryFn: async () => { const d = lanzar(await supabase.rpc('idiomas_de_set', { p_set: set, p_market: market })); return Array.isArray(d) ? d : [] } })
const lista = (market, delSet) => { const L = idiomasParaAnadirEn(market, OCCIDENTALES, delSet?.length ? delSet : null).map((i) => i.id); return HAY_BANDERA.filter((i) => L.includes(i)) }

// Con lo que ya se sabe, sin esperar.
export const idiomasDeCarta = (carta) => { const k = de(carta); return lista(k[0], cliente.getQueryData(consulta(k).queryKey)) }
export const IDIOMA_CLAVE = 'pd-app-idioma'
// El que se pone si nadie dice otro: el tuyo; si no salió en ese, español, inglés o el que haya.
export function idiomaPara(carta) {
  const L = idiomasDeCarta(carta), mio = (carta?.market || 'WEST') === 'JP' ? 'ja' : globalThis.localStorage?.getItem(IDIOMA_CLAVE) || 'es'
  return [mio, 'es', 'en'].find((i) => L.includes(i)) || L[0]
}
export const idiomaQueVale = (carta, idioma) => (idiomasDeCarta(carta).includes(idioma) ? idioma : idiomaPara(carta))
// Pedirlos ya. Con mala señal no se espera sin fin.
export const mirarIdiomas = (cartas) => Promise.race([Promise.all([...new Map(cartas.filter((c) => c?.set_id).map((c) => [de(c).join(), de(c)])).values()].map((k) => cliente.fetchQuery(consulta(k)).catch(() => null))), new Promise((r) => setTimeout(r, 4000))])
// Los de una o de varias cartas juntas. `suyo`: el que ya tiene la copia que se edita, que sale siempre.
export function usarIdiomas(cartas, suyo = null) {
  const C = (Array.isArray(cartas) ? cartas : [cartas]).filter(Boolean), K = [...new Map(C.map((c) => [de(c).join(), de(c)])).values()]
  const Q = useQueries({ queries: K.map(consulta) }), hay = new Set(K.flatMap((k, n) => lista(k[0], Q[n].data)))
  return { L: HAY_BANDERA.filter((i) => hay.has(i) || i === suyo), mirando: Q.some((q) => q.isPending && q.fetchStatus === 'fetching') }
}
