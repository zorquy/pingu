// TU SELLADO: las cajas, los sobres y las latas que tienes, por idioma y con lo que pagaste (user_products).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { avisar } from '../base/avisar'
import { lanzar } from '../base/datos'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { misProductos, productosPorIds } from '../../../js/productos-valor.js'

export function usarSellado() { const yo = usarYo(); return useQuery({ queryKey: ['sellado', yo], enabled: Boolean(yo), queryFn: async () => (await misProductos(yo)) || [] }) }
// Los de una expansión (1719). Cada una lleva el número que tiene en TCGGO; las que no, no tienen sellado nuestro.
export function usarProductosDeSet(set, si = true) {
  const ep = Number(set?.tcggo_id) || 0, market = set?.market || 'WEST'
  return useQuery({ queryKey: ['productos-de', market, ep], enabled: Boolean(ep && si), staleTime: 36e5, queryFn: async () => lanzar(await supabase.from('tcg_products').select('*').eq('episode_id', ep).eq('market', market).order('name').limit(500)) })
}
// Con su ficha, para pintarlo en una lista.
export function usarMiSellado() {
  const { data } = usarSellado(); const ids = [...new Set((data || []).map((x) => x.product_id))]
  return useQuery({ queryKey: ['sellado-fichas', ids.join()], enabled: Boolean(data), queryFn: async () => { const M = await productosPorIds(ids); return ids.map((id) => M.get(id)).filter(Boolean) } })
}
// Poner cuántas tienes de uno en un idioma (0 la quita), o lo que pagaste. Se ve al momento.
export function usarPonerSellado() {
  const yo = usarYo(); const qc = useQueryClient(); const k = ['sellado', yo]
  return useMutation({
    scope: { id: 'sellado' },
    mutationFn: async ({ product_id, idioma, cantidad, pagado }) => {
      const T = () => supabase.from('user_products')
      const ya = lanzar(await T().select('id').eq('user_id', yo).eq('product_id', product_id).eq('idioma', idioma).limit(1))[0]
      if (cantidad === 0) return ya && lanzar(await T().delete().eq('id', ya.id))
      const c = { ...(cantidad != null && { cantidad }), ...(pagado !== undefined && { pagado }) }
      return lanzar(ya ? await T().update(c).eq('id', ya.id) : await T().insert({ user_id: yo, product_id, idioma, cantidad: cantidad || 1, ...c }))
    },
    onMutate: async ({ product_id, idioma, cantidad, pagado }) => {
      await qc.cancelQueries({ queryKey: k }); const antes = qc.getQueryData(k)
      qc.setQueryData(k, (L = []) => { const i = L.findIndex((x) => x.product_id === product_id && x.idioma === idioma); if (cantidad === 0) return L.filter((_, n) => n !== i); const c = { ...(cantidad != null && { cantidad }), ...(pagado !== undefined && { pagado }) }; return i < 0 ? [...L, { id: `nuevo-${Date.now()}`, user_id: yo, product_id, idioma, cantidad: 1, ...c }] : L.map((x, n) => (n === i ? { ...x, ...c } : x)) })
      return { antes }
    },
    onError: (_, __, c) => { qc.setQueryData(k, c?.antes); avisar('No se ha podido guardar', 'error') },
    onSettled: () => { qc.invalidateQueries({ queryKey: k }); qc.invalidateQueries({ queryKey: ['valor-sellado', yo] }) },
  })
}
