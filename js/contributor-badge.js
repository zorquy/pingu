import { supabase } from './supabase.js'
import { contributorTier } from './gamification.js'
import { escapeHtml } from './html.js'

const cache = new Map()

export async function contributorCounts(userIds) {
  const pendientes = [...new Set((userIds || []).filter((id) => id && !cache.has(id)))]
  if (pendientes.length > 0) {
    const { data, error } = await supabase
      .from('guides')
      .select('author_id')
      .eq('review_status', 'approved')
      .eq('kind', 'guide')
      .in('author_id', pendientes)

    const cuenta = {}
    if (!error) for (const g of data || []) cuenta[g.author_id] = (cuenta[g.author_id] || 0) + 1
    for (const id of pendientes) cache.set(id, cuenta[id] || 0)
  }
  return Object.fromEntries((userIds || []).filter(Boolean).map((id) => [id, cache.get(id) || 0]))
}

export function badgeHtml(aprobadas) {
  if (!aprobadas) return ''
  const { title, icon } = contributorTier(aprobadas)
  return `<span class="contributor-badge" title="${escapeHtml(title)} · ${aprobadas} ${
    aprobadas === 1 ? 'guía aprobada' : 'guías aprobadas'
  }">${icon}${escapeHtml(title)}</span>`
}

export async function contributorBadgeHtml(userId) {
  if (!userId) return ''
  const cuentas = await contributorCounts([userId])
  return badgeHtml(cuentas[userId])
}
