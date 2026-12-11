// Las redes de una persona y la marca de creador (tanda 1556, PINGU eligió lo
// recomendado de «Perfil y Creadores»). Puro: lo usan el perfil, el editor del
// perfil y Comunidad → Creadores. En la base va el NOMBRE de la cuenta, nunca
// una dirección (lo exige la migración 1556); el enlace lo arma `REDES`.
import { escapeHtml } from './html.js'
import { icons } from './icons.js'

export const REDES = [
  { col: 'red_instagram', nombre: 'Instagram', icono: 'instagram', patron: /^[A-Za-z0-9._]{1,30}$/, url: (h) => `https://www.instagram.com/${h}/`, dominio: /instagram\.com\/([^/?#]+)/i },
  { col: 'red_x', nombre: 'X', icono: 'xLogo', patron: /^[A-Za-z0-9_]{1,15}$/, url: (h) => `https://x.com/${h}`, dominio: /(?:x|twitter)\.com\/([^/?#]+)/i },
  { col: 'red_tiktok', nombre: 'TikTok', icono: 'tiktok', patron: /^[A-Za-z0-9._]{2,24}$/, url: (h) => `https://www.tiktok.com/@${h}`, dominio: /tiktok\.com\/@?([^/?#]+)/i },
  { col: 'red_youtube', nombre: 'YouTube', icono: 'youtube', patron: /^[A-Za-z0-9._-]{3,30}$/, url: (h) => `https://www.youtube.com/@${h}`, dominio: /youtube\.com\/@?([^/?#]+)/i },
]

// Lo que escribe alguien («@pingu», «instagram.com/pingu/», «pingu») al nombre
// de la cuenta. '' si lo dejó vacío; null si no vale.
export function nombreDeCuenta(red, texto) {
  let t = String(texto || '').trim()
  if (!t) return ''
  const m = t.match(red.dominio)
  if (m) t = m[1]
  t = t.replace(/^@/, '').replace(/\/+$/, '')
  return red.patron.test(t) ? t : null
}

// ¿La base ya tiene las columnas? (sin la migración 1556 no se piden ni se guardan)
export const conRedes = (perfil) => Boolean(perfil) && 'red_instagram' in perfil

export function redesDe(perfil) {
  return REDES.filter((r) => perfil?.[r.col] && r.patron.test(perfil[r.col])).map((r) => ({ ...r, cuenta: perfil[r.col] }))
}

export function redesHtml(perfil, { tam = 16 } = {}) {
  const hay = redesDe(perfil)
  if (!hay.length) return ''
  return hay
    .map((r) => `<a class="perfil-red" href="${escapeHtml(r.url(r.cuenta))}" target="_blank" rel="noopener me" aria-label="${escapeHtml(`${r.nombre}: @${r.cuenta}`)}" title="${escapeHtml(`${r.nombre} · @${r.cuenta}`)}">${icons[r.icono](tam)}</a>`)
    .join('')
}

export const esCreador = (perfil) => Boolean(perfil?.is_creator) && !perfil?.is_banned

// El check junto al nombre (PINGU: «con un check… que si pones el ratón encima
// ponga que es creador»): el texto sale con el ratón encima o al tocarlo.
export const TEXTO_CHECK = 'Creador de contenido · Colabora con PokeDoc y comparte lo que hace aquí'
export function checkHtml({ tam = 14 } = {}) {
  return `<span class="creador-check" tabindex="0" role="img" aria-label="${escapeHtml(TEXTO_CHECK)}">${icons.check(tam)}<span class="creador-check-tip" aria-hidden="true"><b>Creador de contenido</b>Colabora con PokeDoc y comparte lo que hace aquí.</span></span>`
}

// La red de un enlace de post (para su chapa): «Instagram», «YouTube»…
export function redDeEnlace(url) {
  const u = String(url || '')
  if (/instagram\.com/i.test(u)) return 'Instagram'
  if (/tiktok\.com/i.test(u)) return 'TikTok'
  if (/youtube\.com|youtu\.be/i.test(u)) return 'YouTube'
  if (/(x|twitter)\.com/i.test(u)) return 'X'
  return ''
}

// El enlace de un post, como lo acepta la base (migración 1556).
export const ENLACE_DE_POST = /^https:\/\/(www[.]|m[.])?(instagram[.]com|tiktok[.]com|youtube[.]com|youtu[.]be|x[.]com|twitter[.]com)\/[A-Za-z0-9_./?=&%@~-]+$/

// De qué habla un creador (1557): los chips de Comunidad → Creadores. Los
// elige él en «Editar perfil»; la base solo deja estos (migración 1556).
export const TEMAS = [
  { id: 'precios', nombre: 'Precios' },
  { id: 'aperturas', nombre: 'Aperturas' },
  { id: 'japones', nombre: 'Japonés' },
  { id: 'competitivo', nombre: 'Competitivo' },
  { id: 'coleccion', nombre: 'Colección' },
  { id: 'gradeo', nombre: 'Gradeo' },
  { id: 'noticias', nombre: 'Noticias' },
]
export const nombreDeTema = (id) => TEMAS.find((t) => t.id === id)?.nombre || ''
