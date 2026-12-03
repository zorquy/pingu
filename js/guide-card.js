import { supabase } from './supabase.js'
import { escapeHtml, getSession, profileUrl } from './app.js'
import { icons } from './icons.js'
import { servidoPorGuia, frasePersonas } from './guias-servido.js'
import { medallasPorCurso, chipMedallaHtml } from './medallero.js'
import { atributosDeRango, COLUMNAS_RANGO } from './rangos.js'
import { leerPrivado, guardarGuias } from './perfil-privado.js'

// Los guardados son privados desde la 1306 (js/perfil-privado.js).
export async function toggleSaved(session, guideId) {
  const p = await leerPrivado(supabase, session.user.id)
  const isSaved = (p.saved_guides || []).includes(guideId)
  const next = isSaved ? p.saved_guides.filter((id) => id !== guideId) : [...(p.saved_guides || []), guideId]
  await guardarGuias(supabase, session.user.id, next, p.privado)
  return !isSaved
}

async function getSavedIds(session) {
  if (!session) return []
  return (await leerPrivado(supabase, session.user.id)).saved_guides || []
}

async function autoresPorId(ids) {
  const unicos = [...new Set(ids.filter(Boolean))]
  if (unicos.length === 0) return {}
  const { data } = await supabase.from('user_profiles').select(`id, username, display_name, ${COLUMNAS_RANGO}`).in('id', unicos)
  return Object.fromEntries((data || []).map((p) => [p.id, p]))
}

function autorHtml(autor) {
  if (!autor) return `<span class="autor-oficial">${icons.shield(13)} Guía oficial</span>`
  const nombre = autor.display_name || autor.username || 'un colaborador'
  return `<a href="${profileUrl(autor)}" class="autor-link" onclick="event.stopPropagation()"${atributosDeRango(autor)}>${icons.user(13)} ${escapeHtml(nombre)}</a>`
}

export async function decorateGuideCards(containerEl, session) {
  const cards = Array.from(containerEl.querySelectorAll('[data-guide-id]'))
  const ids = cards.map((c) => c.dataset.guideId)
  if (ids.length === 0) return

  const autorIds = cards.map((c) => c.dataset.authorId).filter(Boolean)
  const [stats, savedIds, autores, medallas] = await Promise.all([
    servidoPorGuia(ids),
    getSavedIds(session),
    autoresPorId(autorIds),
    session ? medallasPorCurso(session.user.id) : {},
  ])

  cards.forEach((card) => {
    const id = card.dataset.guideId
    const ratingEl = card.querySelector('[data-card-rating]')
    if (ratingEl) {
      const n = stats ? stats[id] || 0 : null
      ratingEl.innerHTML = n == null ? '' : n ? `<span title="${frasePersonas(n)}">${icons.sprout(12)} ${n}</span>` : ''
    }

    const medallaEl = card.querySelector('[data-card-medalla]')
    if (medallaEl && card.dataset.hasCourse && medallas[id]) medallaEl.innerHTML = chipMedallaHtml(medallas[id])

    const autorEl = card.querySelector('[data-card-author]')
    if (autorEl) autorEl.innerHTML = autorHtml(autores[card.dataset.authorId] || null)

    const saveBtn = card.querySelector('[data-card-save]')
    if (!saveBtn) return
    const isSaved = savedIds.includes(id)
    saveBtn.innerHTML = icons.bookmark(16, isSaved)
    saveBtn.setAttribute('aria-label', isSaved ? 'Quitar de guardados' : 'Guardar')
    saveBtn.classList.toggle('is-saved', isSaved)
    saveBtn.addEventListener('click', async (e) => {
      e.stopPropagation()
      if (!session) {
        window.location.href = 'auth.html'
        return
      }
      const nowSaved = await toggleSaved(session, id)
      saveBtn.innerHTML = icons.bookmark(16, nowSaved)
      saveBtn.setAttribute('aria-label', nowSaved ? 'Quitar de guardados' : 'Guardar')
      saveBtn.classList.toggle('is-saved', nowSaved)
      if (nowSaved) import('./efectos.js').then(({ latir }) => latir(saveBtn)).catch(() => {})
    })
  })
}

export function wireGuideCardClicks(containerEl) {
  containerEl.querySelectorAll('[data-guide-id]').forEach((card) => {
    const slug = card.dataset.slug
    if (!slug) return
    const destino = card.dataset.hasGuide
      ? `/guia/${encodeURIComponent(slug)}`
      : `curso.html?slug=${encodeURIComponent(slug)}`
    const ir = () => { window.location.href = destino }
    card.addEventListener('click', ir)
    // Con teclado: la tarjeta es un enlace a efectos prácticos.
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        ir()
      }
    })
  })
}
