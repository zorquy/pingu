// Qué carta es la que ha leído el escáner, en nuestro catálogo (tanda 1665: sale de
// escaner-vivo.js para que la app nativa use la misma cuenta y no una copia).
import { supabase } from '../supabase.js'
import { formasDeNumero } from './escaner-leer.js'

// Buscar lo leído: por número y total; si la carta no lleva total, por el código
// de su expansión; y si no hay ni eso, por el nombre con ese número.
export async function buscarLeida(leido, { columnas, mercado = 'WEST', db = supabase } = {}) {
  const market = leido.idioma ? (['ja', 'zh', 'ko'].includes(leido.idioma) ? 'JP' : 'WEST') : mercado
  const formas = formasDeNumero(leido.numero)
  if (!formas.length) return []
  const conSet = columnas.replace('tcg_sets(', 'tcg_sets!inner(card_count_official,')
  const pedir = async (poner) => {
    const { data, error } = await poner(db.from('tcg_cards').select(conSet).eq('market', market).in('local_id', formas)).limit(40)
    if (error) throw error
    return data || []
  }
  if (leido.total) {
    const r = await pedir((q) => q.eq('tcg_sets.card_count_official', leido.total))
    if (r.length) return r
  }
  if (leido.codigo) {
    const r = await pedir((q) => q.eq('tcg_sets.tcg_online_code', leido.codigo))
    if (r.length) return r
  }
  const nombre = (leido.nombre || '').split(/\s+/).filter((p) => p.length > 2)[0]
  return nombre ? pedir((q) => q.or(['name', 'name_es', 'name_en'].map((c) => `${c}.ilike.*${nombre.replace(/[,()*%]/g, '')}*`).join(','))) : []
}
