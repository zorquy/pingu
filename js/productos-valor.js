import { supabase } from './supabase.js'
import { valorDeProductos, terminosDeProducto, filtroDeTermino } from './productos.js'

export async function misProductos(userId) {
  if (!userId) return []
  const { data, error } = await supabase.from('user_products').select('*').eq('user_id', userId)
  if (error) return null
  return data || []
}

export async function productosPorIds(ids) {
  const unicos = [...new Set(ids)].filter((x) => x != null)
  const mapa = new Map()
  for (let i = 0; i < unicos.length; i += 150) {
    const { data, error } = await supabase.from('tcg_products').select('*').in('id', unicos.slice(i, i + 150))
    if (error) throw error
    for (const f of data || []) mapa.set(f.id, f)
  }
  return mapa
}

// Lo que valen, aparte de las cartas. `null` si no se sabe (sin migración).
export async function valorParaElPanel(userId) {
  const lista = await misProductos(userId)
  if (!lista?.length) return lista ? { total: 0, sinPrecio: 0, unidades: 0 } : null
  const porId = await productosPorIds(lista.map((m) => m.product_id)).catch(() => null)
  if (!porId) return null
  return valorDeProductos(lista, porId)
}

export async function buscarProductos(crudo, { mercado = null, limite = 60, cliente = supabase } = {}) {
  const terminos = terminosDeProducto(crudo)
  if (!terminos.length) return { data: [], error: null }
  let q = cliente.from('tcg_products').select('*')
  for (const t of terminos) q = q.or(filtroDeTermino(t))
  if (mercado) q = q.eq('market', mercado)
  return q.order('release_date', { ascending: false, nullsFirst: false }).order('name').limit(limite)
}

// Lo último que ha salido, con foto y con precio: lo que enseña «Sellado» de
// una tienda antes de escribir (1732), en la web y en las apps. De la misma
// fecha, antes lo que más se vende: el sobre y la caja, no el cartón de diez.
export function ultimosProductos({ limite = 24, cliente = supabase } = {}) {
  return cliente.from('tcg_products').select('*').eq('market', 'WEST').not('image', 'is', null).not('cm_lowest', 'is', null)
    .lte('release_date', new Date().toLocaleDateString('sv')).order('release_date', { ascending: false }).order('cm_disponibles', { ascending: false, nullsFirst: false }).limit(limite)
}
