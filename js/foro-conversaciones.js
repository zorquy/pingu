import { escapeHtml } from './html.js'
import { avatarStyle, getInitial } from './app.js'
import { nombreDe } from './foro-comun.js'

// El texto de un mensaje, sin etiquetas y recortado. Puro.
export function fragmento(html, max = 90) {
  const t = String(html || '')
    .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t
}

export function ultimosPorTema(posts) {
  const m = new Map()
  for (const p of posts || []) if (!m.has(p.thread_id)) m.set(p.thread_id, p)
  return m
}

export function avatarSpan(perfil, tamano) {
  const estilo = `width:${tamano}px; height:${tamano}px; font-size:${Math.round(tamano * 0.45)}px; ${avatarStyle(perfil)}`
  return `<span class="mini-avatar" style="${estilo}" aria-hidden="true">${perfil?.avatar_url ? '' : escapeHtml(getInitial(nombreDe(perfil)))}</span>`
}
