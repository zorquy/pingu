const SLUG = /\/torneo\?slug=([^&#]+)/

export function slugDeAviso(aviso) {
  const m = SLUG.exec(aviso?.link || '')
  if (!m) return null
  try {
    return decodeURIComponent(m[1])
  } catch {
    return m[1]
  }
}

export const esAvisoDeTorneo = (a) => /^(torneo|tournament)_/.test(a?.type || '')

// Los que apuntan a un torneo que no está entre los que existen.
export function huerfanos(avisos, slugsQueExisten) {
  const hay = new Set(slugsQueExisten)
  return (avisos || []).filter((a) => {
    if (a.read_at || !esAvisoDeTorneo(a)) return false
    const slug = slugDeAviso(a)
    return slug != null && !hay.has(slug)
  })
}

export async function leerAvisosHuerfanos(supabase, userId) {
  if (!userId) return []
  const { data: avisos, error } = await supabase
    .from('user_notifications')
    .select('id, type, link, read_at')
    .eq('recipient_id', userId)
    .is('read_at', null)
    .or('type.like.torneo_*,type.like.tournament_*')
    .limit(200)
  if (error || !avisos?.length) return []
  const slugs = [...new Set(avisos.map(slugDeAviso).filter(Boolean))]
  if (!slugs.length) return []
  // Lo que la RLS deja ver: un borrador ajeno tampoco se puede abrir.
  const { data: torneos, error: e2 } = await supabase.from('tournaments').select('slug').in('slug', slugs)
  // Sin la lista no se sabe qué existe: no se marca nada a ciegas.
  if (e2 || !Array.isArray(torneos)) return []
  const sobran = huerfanos(avisos, torneos.map((t) => t.slug))
  if (!sobran.length) return []
  const ids = sobran.map((a) => a.id)
  const { error: e3 } = await supabase
    .from('user_notifications')
    .update({ read_at: new Date().toISOString() })
    .in('id', ids)
  if (e3) return []
  quitarDeLaCampana(ids)
  return ids
}

function quitarDeLaCampana(ids) {
  const fuera = new Set(ids)
  const limpiar = () => {
    const antes = window.__pdAvisos || []
    if (!antes.some((a) => fuera.has(a.id))) return
    window.__pdAvisos = antes.filter((a) => !fuera.has(a.id))
    window.dispatchEvent(new Event('pd-avisos-cambiados'))
  }
  limpiar()
  window.addEventListener('pd-avisos', limpiar)
}

const fechaCorta = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}
export function avisosDeTorneosHtml(avisos, esc) {
  if (!avisos?.length) return ''
  const filas = avisos.map((a) => `<li><a class="tav-aviso" href="${esc(a.link || '/torneos')}" data-tav-id="${esc(String(a.id))}"><b>${esc(a.title || 'Aviso de un torneo')}</b>${a.body ? `<span>${esc(a.body)}</span>` : ''}</a><small>${esc(fechaCorta(a.created_at))}</small></li>`).join('')
  return `<div class="tav-cab"><b>${avisos.length === 1 ? 'Tienes 1 aviso de torneos' : `Tienes ${avisos.length} avisos de torneos`}</b><button type="button" class="link-btn" data-tav-todos>Marcar como leídos</button></div><ul>${filas}</ul>`
}

async function marcarLeidos(supabase, ids) {
  if (!ids.length) return
  quitarDeLaCampana(ids)
  const { error } = await supabase.from('user_notifications').update({ read_at: new Date().toISOString() }).in('id', ids)
  if (error) console.warn('No se han podido marcar los avisos de torneos:', error.message)
}

export async function pintarAvisosDeTorneos(supabase, userId, caja, esc) {
  if (!userId || !caja) return
  // Primero los huérfanos (1406): esos no tienen a dónde llevar.
  const fuera = new Set(await leerAvisosHuerfanos(supabase, userId).catch(() => []))
  const { data, error } = await supabase
    .from('user_notifications')
    .select('id, type, title, body, link, created_at, read_at')
    .eq('recipient_id', userId)
    .is('read_at', null)
    .or('type.like.torneo_*,type.like.tournament_*')
    .order('created_at', { ascending: false })
    .limit(20)
  const avisos = error ? [] : (data || []).filter((a) => !fuera.has(a.id))
  caja.innerHTML = avisosDeTorneosHtml(avisos, esc)
  caja.classList.toggle('hidden', !avisos.length)
  if (!avisos.length) return
  caja.querySelector('[data-tav-todos]')?.addEventListener('click', () => {
    marcarLeidos(supabase, avisos.map((a) => a.id))
    caja.classList.add('hidden')
  })
  caja.querySelectorAll('[data-tav-id]').forEach((a) => a.addEventListener('click', () => {
    const id = avisos.find((x) => String(x.id) === a.dataset.tavId)?.id
    if (id != null) marcarLeidos(supabase, [id])
  }))
}
