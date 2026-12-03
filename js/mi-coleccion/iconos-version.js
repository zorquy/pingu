import { icon } from '../icons.js'
import { dibujoElegido, nombreDeVariante } from './variantes.js'
import { escapeHtml } from '../html.js'

const destello = (x, y, r) => {
  const a = (r * 0.35).toFixed(2)
  const b = (r * 0.65).toFixed(2)
  return `<path d="M${x} ${y - r}l${a} ${b} ${b} ${a}-${b} ${a}L${x} ${y + r}l-${a}-${b}-${b}-${a} ${b}-${a}z" fill="currentColor" stroke="none"></path>`
}
const CARTA = '<rect x="5.5" y="2.5" width="13" height="19" rx="2.2"></rect><rect x="8" y="5.5" width="8" height="7" rx="1"></rect>'
const VENTANA = '<rect x="8" y="5.5" width="8" height="7" rx="1" fill="currentColor"></rect>'
const MARCO = '<path d="M7.7 2.5h8.6a2.2 2.2 0 0 1 2.2 2.2v14.6a2.2 2.2 0 0 1-2.2 2.2H7.7a2.2 2.2 0 0 1-2.2-2.2V4.7a2.2 2.2 0 0 1 2.2-2.2zM8 5.5v7h8v-7z" fill-rule="evenodd" fill="currentColor"></path>'

const DIBUJOS = {
  normal: CARTA,
  holo: CARTA + VENTANA,
  reverse: MARCO + CARTA,
  primera: '<circle cx="12" cy="12" r="8.5"></circle><path d="M10.4 9.2 12.6 7.6v8.8M10.2 16.4h4.6"></path>',
  cosmos: CARTA + destello(10, 7.8, 1.4) + destello(14, 9.6, 1.6) + destello(10.6, 11.2, 1),
  energia: '<circle cx="12" cy="12" r="8.5"></circle><path d="M13.2 6.6 9.4 12.6h3.2l-1 4.8 3.8-6h-3.2z"></path>',
  unlimited: '<circle cx="12" cy="12" r="8.5"></circle><path d="M8 12c0-1 .8-1.8 1.8-1.8 1.7 0 2.7 3.6 4.4 3.6 1 0 1.8-.8 1.8-1.8s-.8-1.8-1.8-1.8c-1.7 0-2.7 3.6-4.4 3.6-1 0-1.8-.8-1.8-1.8z"></path>',
  shadowless: CARTA + '<path d="M16.8 7v6.8H9.6" stroke-dasharray="1.6 1.6"></path>',
  metalica: CARTA + '<path d="M7.5 8.5l9 9M7.5 13.5l5.5 5.5M11 6l6.5 6.5"></path>',
  sello: '<circle cx="12" cy="12" r="8.5"></circle><circle cx="12" cy="12" r="4.5" stroke-dasharray="2 2"></circle>',
  estrella: '<path d="M12 4.5l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z" fill="currentColor" stroke="none"></path>',
  otra: destello(12, 12, 6),
}

// Los que se eligen para una versión a mano en /admin (934), con su nombre.
export const ICONOS_A_ELEGIR = [
  ['metalica', 'Metálica'], ['sello', 'Sello'], ['estrella', 'Estrella'], ['holo', 'Holo'], ['reverse', 'Reverse'],
  ['primera', '1.ª edición'], ['unlimited', 'Unlimited'], ['shadowless', 'Shadowless'], ['cosmos', 'Cosmos'], ['energia', 'Energía'], ['normal', 'Normal'], ['otra', 'Destello'],
]

export const BOLAS = ['poke-ball', 'great-ball', 'ultra-ball', 'master-ball', 'quick-ball', 'friend-ball', 'love-ball', 'dusk-ball', 'premier-ball', 'heal-ball', 'luxury-ball']

const BOLAS_POR_LARGO = [...BOLAS].sort((a, b) => b.length - a.length)
export function dibujoDeVersion(id) {
  const v = String(id || 'normal').toLowerCase()
  const elegido = dibujoElegido(v)
  if (elegido && (DIBUJOS[elegido] || BOLAS.includes(elegido))) return BOLAS.includes(elegido) ? { tipo: 'bola', clave: elegido } : { tipo: 'svg', clave: elegido }
  if (DIBUJOS[v] && v !== 'otra') return { tipo: 'svg', clave: v }
  const bola = BOLAS_POR_LARGO.find((b) => v.includes(b))
  if (bola) return { tipo: 'bola', clave: bola }
  if (/cosmos/.test(v)) return { tipo: 'svg', clave: 'cosmos' }
  if (/energy|energia/.test(v)) return { tipo: 'svg', clave: 'energia' }
  if (/(^|-)1st|first-edition|primera/.test(v)) return { tipo: 'svg', clave: 'primera' }
  if (/unlimited/.test(v)) return { tipo: 'svg', clave: 'unlimited' }
  if (/shadowless/.test(v)) return { tipo: 'svg', clave: 'shadowless' }
  if (/stamp|prerelease|winner|celebration|poketour/.test(v)) return { tipo: 'svg', clave: 'sello' }
  if (/reverse/.test(v)) return { tipo: 'svg', clave: 'reverse' }
  if (/holo/.test(v)) return { tipo: 'svg', clave: 'holo' }
  return { tipo: 'svg', clave: 'otra' }
}

export function iconoDeVersion(id, size = 16) {
  const d = dibujoDeVersion(id)
  if (d.tipo === 'bola') {
    const px = Math.round(size * 1.25)
    return `<img class="icono-version icono-bola" src="/assets/versiones/${d.clave}.png" width="${px}" height="${px}" style="width:${px}px;height:${px}px" alt="" loading="lazy" aria-hidden="true" />`
  }
  return icon(DIBUJOS[d.clave], size).replace('<svg ', `<svg class="icono-version" data-dibujo="${d.clave}" `)
}

export function chapaDeVersionHtml(id, { nombre = true, enLinea = false } = {}) {
  const v = id || 'normal'
  return `<span class="mc-chapa-variante${enLinea ? ' en-linea' : ''}" data-var="${escapeHtml(v)}" aria-hidden="true"><b>${iconoDeVersion(v, 12)}</b>${nombre ? `<span>${escapeHtml(nombreDeVariante(v))}</span>` : ''}</span>`
}
