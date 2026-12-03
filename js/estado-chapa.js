import { ESTADOS } from './cardmarket.js'
import { escapeHtml } from './html.js'

const POR_ID = new Map(ESTADOS.map((e) => [e.id, e]))

export const datosDeEstado = (id) => POR_ID.get(String(id || '').toUpperCase()) || null

export function textoDeEstado(id) {
  const e = datosDeEstado(id)
  return e ? `${e.nombre} · ${e.que}` : ''
}

export function chapaDeEstadoHtml(id, { clase = '' } = {}) {
  const e = datosDeEstado(id)
  if (!e) return ''
  return `<span class="chapa-estado${clase ? ` ${clase}` : ''}" data-estado="${e.id}" title="${escapeHtml(textoDeEstado(e.id))}">${e.id}<span class="sr-only"> · ${escapeHtml(e.nombre)}</span></span>`
}
