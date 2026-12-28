// Quién tiene lo que buscas (1719): las tiendas, y los que van a un evento. Las mismas funciones de la base que la web.
import { useQuery } from '@tanstack/react-query'
import { lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { usarYo } from '../base/sesion'
import { cartasPorClaves, claveDeCarta } from '../../../js/mi-coleccion/datos.js'

// Cada tienda con sus tres primeras cartas de las que buscas: con la foto se entiende sin leer.
export function usarTiendasConLoMio() {
  const yo = usarYo()
  return useQuery({ queryKey: ['tiendas-con-lo-mio', yo], enabled: Boolean(yo), staleTime: 6e5, queryFn: async () => {
    const T = lanzar(await supabase.rpc('tiendas_con_mis_deseos', { p_limite: 6 })) || []
    const F = await Promise.all(T.map((t) => supabase.rpc('tienda_escaparate', { p_tienda: t.tienda_id, p_filtros: { de_tu_lista: true }, p_orden: 'recientes', p_desde: 0, p_cuantas: 9 }).then((r) => r.data?.filas || [])))
    const C = await cartasPorClaves(F.flat().filter((x) => x.card_id))
    return T.map((t, i) => ({ ...t, id: t.tienda_id, L: [...new Set(F[i].filter((x) => x.card_id).map((x) => claveDeCarta(x.card_id, x.market)))].map((k) => C.get(k)).filter(Boolean).slice(0, 3) }))
  } })
}
// Con quién te cruzas en un evento. La base solo cuenta a los que van y lo que ponen para cambio.
export function usarCrucesDelEvento(id, si) {
  const yo = usarYo()
  return useQuery({ queryKey: ['evento-cruces', id, yo], enabled: Boolean(id && yo && si), staleTime: 3e5, queryFn: async () => {
    const F = lanzar(await supabase.rpc('evento_cruces', { p_evento: id })) || []
    const C = await cartasPorClaves(F.flatMap((f) => [...(f.tiene || []).slice(0, 3), ...(f.busca || []).slice(0, 3)]).map((x) => ({ card_id: x.id, market: x.market || 'WEST' })))
    const de = (L) => (L || []).map((x) => C.get(claveDeCarta(x.id, x.market || 'WEST'))).filter(Boolean)
    return F.map((f) => ({ ...f, id: f.user_id, da: de(f.tiene), pide: de(f.busca) }))
  } })
}
