import { icons, ICON_NAMES } from './icons.js'
import { escapeHtml } from './html.js'

const POR_EMOJI = {
  // Documentos y lectura
  '📘': 'bookOpen', '📗': 'bookOpen', '📙': 'bookOpen', '📕': 'bookOpen', '📖': 'bookOpen',
  '🗂️': 'folder', '🗂': 'folder', '🧾': 'receipt', '📐': 'ruler', '🔢': 'hash',
  // Buscar y examinar
  '🔍': 'search', '🔎': 'search', '🕵️': 'scan', '🕵': 'scan', '🔬': 'scan', '👁️': 'eye',
  // Valor y rareza
  '⭐': 'star', '🌟': 'star', '✨': 'sparkles', '💎': 'gem', '👑': 'crown',
  '🏆': 'trophy', '🏅': 'trophy', '🎯': 'target',
  // Dinero y mercado
  '💰': 'coins', '💶': 'coins', '💵': 'coins', '💸': 'coins', '📈': 'trendingUp',
  // Cartas y juego
  '🃏': 'cards', '🎴': 'cards', '🎮': 'gamepad', '🕹️': 'gamepad',
  // Protección y estado
  '🛡️': 'shield', '🛡': 'shield', '📦': 'package', '🔖': 'bookmark', '🔒': 'lock',
  '🧊': 'snowflake', '❄️': 'snowflake',
  // Tipos y naturaleza
  '⚡': 'zap', '🔥': 'flame', '💧': 'droplet', '🌿': 'leaf', '🌱': 'sprout',
  '🐉': 'flame', '🎨': 'palette',
  '🥪': 'layers',
  // Avisos
  '✅': 'checkCircle', '⚠️': 'triangleAlert', '⚠': 'triangleAlert', '❌': 'xCircle',
  '💡': 'lightbulb', '📌': 'pin', '🔁': 'refreshCw', '👋': 'sparkles',
  '🎉': 'sparkles', '🥳': 'sparkles', '📜': 'bookOpen', '📝': 'edit', '🧠': 'lightbulb',
}

export function isIconName(valor) {
  return typeof valor === 'string' && ICON_NAMES.includes(valor)
}

// Devuelve el nombre del icono que corresponde, o null si no hay ninguno.
export function iconNameFor(valor) {
  const v = String(valor ?? '').trim()
  if (!v) return null
  if (isIconName(v)) return v
  return POR_EMOJI[v] || POR_EMOJI[v.replace(/️/g, '')] || null
}

export function contentIconHtml(valor, size = 24, fallback = 'bookOpen') {
  const nombre = iconNameFor(valor)
  if (nombre) return icons[nombre](size)

  const v = String(valor ?? '').trim()
  if (v && !/^[a-z][a-zA-Z0-9]*$/.test(v)) return `<span style="font-size:${size}px; line-height:1;">${escapeHtml(v)}</span>`
  return icons[fallback] ? icons[fallback](size) : icons.bookOpen(size)
}

export function inlineIconHtml(valor, size = 16, fallback = 'bookOpen') {
  return `<span class="inline-content-icon">${contentIconHtml(valor, size, fallback)}</span>`
}
