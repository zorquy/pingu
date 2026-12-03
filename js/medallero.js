import { supabase } from './supabase.js'
import { icons } from './icons.js'

const PESO = { oro: 3, plata: 2, bronce: 1 }

export function mejorMedalla(a, b) {
  return (PESO[b] || 0) > (PESO[a] || 0) ? b : a
}

// La mejor medalla de ESTA persona en cada curso: { guide_id: 'oro' }.
export async function medallasPorCurso(userId) {
  if (!userId) return {}
  try {
    const { data, error } = await supabase
      .from('course_attempts')
      .select('guide_id, medal')
      .eq('user_id', userId)
      .not('medal', 'is', null)
      .limit(1000)
    if (error || !data) return {}
    const por = {}
    for (const f of data) por[f.guide_id] = mejorMedalla(por[f.guide_id], f.medal)
    return por
  } catch {
    return {}
  }
}

export async function orosPorUsuario(userIds) {
  const unicos = [...new Set((userIds || []).filter(Boolean))]
  if (!unicos.length) return {}
  try {
    const { data, error } = await supabase
      .from('course_attempts')
      .select('user_id, guide_id')
      .eq('medal', 'oro')
      .in('user_id', unicos)
      .limit(2000)
    if (error || !data) return {}
    const cursosPor = {}
    for (const f of data) (cursosPor[f.user_id] = cursosPor[f.user_id] || new Set()).add(f.guide_id)
    return Object.fromEntries(unicos.map((u) => [u, cursosPor[u] ? cursosPor[u].size : 0]))
  } catch {
    return {}
  }
}

const NOMBRE = { oro: 'Oro', plata: 'Plata', bronce: 'Bronce' }

export function chipMedallaHtml(medalla, tam = 12) {
  if (!medalla || !NOMBRE[medalla]) return ''
  return `<span class="medalla-chip medalla-${medalla}" title="Tu mejor medalla en este curso">${icons.trophy(tam)} ${NOMBRE[medalla]}</span>`
}
