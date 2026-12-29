// Un tema de Aprender, entero (1591). Lo miran la web (js/curso.js) y la app al acabar un curso.
import { esPractica } from './curso-juego.js'

// El tema de esta guía, si ya tienes hechos todos sus cursos (este incluido).
export async function temasCompletosTras(supabase, yo, { guia, tema, slug }) {
  if (!yo || !slug || !tema) return []
  const { data: delTema } = await supabase.from('guides').select('id, blocks').eq('kind', 'guide').eq('category_id', tema).not('published_at', 'is', null)
  const ids = (delTema || []).filter((g) => Array.isArray(g.blocks) && g.blocks.some(esPractica)).map((g) => g.id)
  if (!ids.length) return []
  const { data: hechos } = await supabase.from('user_progress').select('guide_id').eq('user_id', yo).eq('status', 'completed').in('guide_id', ids)
  const tengo = new Set([guia, ...(hechos || []).map((h) => h.guide_id)])
  return ids.every((id) => tengo.has(id)) ? [slug] : []
}
