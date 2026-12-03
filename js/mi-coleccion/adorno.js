import { icons } from '../icons.js'
import { urlDeSprite, atributosDeRespaldo } from '../torneos/sprites-pokemon.js'

const escapeHtml = (t) =>
  String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export const ICONOS = [
  'folder', 'star', 'bookmark', 'cards', 'layers', 'package', 'gem', 'crown',
  'sparkles', 'flame', 'zap', 'droplet', 'leaf', 'snowflake', 'target', 'trophy',
  'heart', 'coins', 'lock', 'pin', 'eye', 'gamepad', 'palette', 'hash',
].filter((n) => icons[n])

export const EMOJIS = [
  '🔥', '💧', '🌿', '⚡', '🌙', '⭐', '💎', '🏆',
  '📕', '📘', '📗', '📙', '🎴', '🧢', '🎒', '🗺️',
  '🥇', '🥈', '🥉', '❤️', '💜', '💙', '💚', '🧡',
]

export const COLORES = [
  '#2a6b96', '#1e5175', '#3f7d6b', '#4a7c3f', '#7a7a2e', '#9a6b2e',
  '#a1560a', '#9a3f3f', '#8c3f6b', '#7040b8', '#4a4fa8', '#2f6f7a',
]

export function colorDe(a) {
  if (a?.color) return a.color
  const semilla = String(a?.dex_id ?? a?.emoji ?? a?.icono ?? '')
  if (!semilla) return COLORES[0]
  let n = 0
  for (const ch of semilla) n = (n * 31 + ch.codePointAt(0)) >>> 0
  return COLORES[n % COLORES.length]
}

// El dibujo de dentro de la burbuja.
export function iconoHtml(a, tamano = 44) {
  if (a?.dex_id) {
    const url = urlDeSprite(a.dex_id)
    if (url) return `<img src="${escapeHtml(url)}" alt="" width="${tamano}" height="${tamano}" loading="lazy" ${atributosDeRespaldo(url)} />`
  }
  if (a?.emoji) return `<span class="mc-burbuja-emoji">${escapeHtml(a.emoji)}</span>`
  const dibuja = icons[a?.icono] || icons.folder
  return dibuja(tamano)
}

export function burbujaHtml({ id, nombre, pie, adorno, barra = null, dibujo = null, atributo = 'data-carpeta', clase = 'mc-burbuja' }) {
  const color = colorDe(adorno)
  return `<article class="${clase}" ${atributo}="${escapeHtml(id)}" style="--burbuja-color:${escapeHtml(color)}">
    <button type="button" class="mc-burbuja-abrir" data-abrir="${escapeHtml(id)}">
      <span class="mc-burbuja-cabecera" aria-hidden="true">${dibujo || iconoHtml(adorno)}</span>
      <span class="mc-burbuja-info">
        <span class="mc-burbuja-nombre">${escapeHtml(nombre)}</span>
        <span class="mc-burbuja-pie">${escapeHtml(pie)}</span>
        ${barra != null ? `<span class="mc-barra" aria-hidden="true"><i style="--ancho:${Math.max(0, Math.min(100, Math.round(barra)))}%"></i></span>` : ''}
      </span>
    </button>
    <button type="button" class="mc-burbuja-mas" data-ajustes="${escapeHtml(id)}" aria-label="Opciones de ${escapeHtml(nombre)}">···</button>
  </article>`
}
