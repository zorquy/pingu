import { supabase } from './supabase.js'

export async function servidoPorGuia(ids, cliente = supabase) {
  if (!ids?.length) return {}
  const { data, error } = await cliente.from('guide_helpful').select('guide_id').in('guide_id', ids)
  if (error) return null
  const cuenta = {}
  for (const f of data || []) cuenta[f.guide_id] = (cuenta[f.guide_id] || 0) + 1
  return cuenta
}

export async function servidoDeAutor(authorId, cliente = supabase) {
  if (!authorId) return null
  const { data: guias, error } = await cliente.from('guides').select('id').eq('author_id', authorId).eq('review_status', 'approved').eq('kind', 'guide')
  if (error) return null
  const ids = (guias || []).map((g) => g.id)
  if (!ids.length) return 0
  const { count, error: e2 } = await cliente.from('guide_helpful').select('*', { count: 'exact', head: true }).in('guide_id', ids)
  return e2 ? null : count || 0
}

// «A 1 persona le ha servido» / «A 13 personas les ha servido».
export const frasePersonas = (n, verbo = 'servido') => (n === 1 ? `A 1 persona le ha ${verbo}` : `A ${n} personas les ha ${verbo}`)
