import { supabase } from '../supabase.js'

const TRAMO = 150
const clave = (c) => `${c.id}|${c.market || 'WEST'}`

async function pedir(cartas, columnas, filtro = null) {
  const tramos = []
  const porMercado = new Map()
  for (const c of cartas) {
    const m = c.market || 'WEST'
    if (!porMercado.has(m)) porMercado.set(m, [])
    porMercado.get(m).push(c.id)
  }
  for (const [market, ids] of porMercado) {
    for (let i = 0; i < ids.length; i += TRAMO) {
      let q = supabase.from('tcg_card_colores').select(columnas).eq('market', market).in('card_id', ids.slice(i, i + TRAMO))
      if (filtro) q = filtro(q)
      tramos.push(q)
    }
  }
  // Todos a la vez (1709): de uno en uno, mil cartas eran catorce esperas seguidas.
  const R = await Promise.all(tramos)
  return R.some((r) => r.error) ? null : R.flatMap((r) => r.data || [])
}

// Las huellas ya calculadas: Map id → huella (las que no tienen, fuera).
export async function huellasDelServidor(cartas) {
  const filas = await pedir(cartas || [], 'card_id,market,huella', (q) => q.not('huella', 'is', null))
  const quiero = new Set((cartas || []).map(clave))
  return new Map((filas || []).filter((f) => f.huella && quiero.has(`${f.card_id}|${f.market || 'WEST'}`)).map((f) => [f.card_id, f.huella]))
}

export async function coloresDelEquipo(cartas) {
  const filas = await pedir(cartas || [], 'card_id,market,color_admin', (q) => q.not('color_admin', 'is', null))
  return new Map((filas || []).map((f) => [f.card_id, f.color_admin]))
}
