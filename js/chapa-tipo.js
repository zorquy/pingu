import { escapeHtml } from './html.js'
import { icons } from './icons.js'

export const TIPOS_DE_TORNEO = {
  online: { texto: 'Online', icono: 'globe' },
  persona: { texto: 'En persona', icono: 'mapPin' },
  liga: { texto: 'Liga', icono: 'trophy' },
  oficial: { texto: 'Oficial', icono: 'star' },
  repite: { texto: 'Se repite', icono: 'refreshCw' },
  vivo: { texto: 'En juego', icono: null },
}

export function chapaTipoHtml(tipo, { texto = null, llena = false, titulo = '' } = {}) {
  const t = TIPOS_DE_TORNEO[tipo]
  if (!t) return ''
  const ico = tipo === 'vivo' ? '<span class="chapa-tipo-punto" aria-hidden="true"></span>' : icons[t.icono]?.(12) || ''
  const estado = tipo === 'vivo' && llena ? ' torneo-estado-jugando' : ''
  return `<span class="chapa-tipo${llena ? ' llena' : ''}${estado}" data-tipo-torneo="${tipo}"${titulo ? ` title="${escapeHtml(titulo)}"` : ''}>${ico}${escapeHtml(texto ?? t.texto)}</span>`
}

export function tipoPrincipal(t) {
  if (t?.format === 'league') return 'liga'
  return t?.modalidad === 'presencial' ? 'persona' : 'online'
}
