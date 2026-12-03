import { supabase } from './supabase.js'

const SLUG_MAX = 60

function limpiarSlug(valor) {
  return String(valor || '')
    .slice(0, SLUG_MAX)
    .replace(/[^a-zA-Z0-9_-]/g, '')
}

const POR_SLUG = { '/categoria': 'slug', '/guia': 'slug', '/curso': 'slug' }

export function normalizePath(pathname, search = '') {
  let ruta = String(pathname || '/').replace(/\/+$/, '') || '/'
  ruta = ruta.replace(/\.html$/i, '')
  ruta = ruta.replace(/\/index$/i, '') || '/'

  if (ruta === '/usuario' || ruta.startsWith('/usuario/') || ruta.startsWith('/tiendas/')) return '/usuario'

  if (ruta === '/tema' || ruta.startsWith('/tema/')) return '/tema'

  const clave = POR_SLUG[ruta]
  if (clave) {
    const slug = limpiarSlug(new URLSearchParams(search || '').get(clave))
    if (slug) return `${ruta}/${slug}`
  }
  return ruta
}

const NOMBRES = {
  '/': 'Inicio',
  '/aprender': 'Aprender',
  '/foro': 'Foro · portada',
  '/tema': 'Foro · temas',
  '/usuarios': 'Comunidad',
  '/perfil': 'Mi perfil',
  '/usuario': 'Perfiles de usuario',
  '/buscar': 'Buscador',
  '/guardados': 'Guardados',
  '/mensajes': 'Mensajes',
  '/auth': 'Entrar y registro',
  '/onboarding': 'Bienvenida',
  '/reset-password': 'Recuperar contraseña',
  '/terminos': 'Términos de uso',
  '/privacidad': 'Privacidad',
  '/editor-guia': 'Editor de guías',
  '/admin': 'Panel de admin',
  '/admin/editor-guia': 'Panel · editor de guías',
  '/categoria': 'Categoría · sin detalle (visitas antiguas)',
  '/guia': 'Guía · sin detalle (visitas antiguas)',
  '/curso': 'Curso · sin detalle (visitas antiguas)',
}

const PREFIJOS = [
  ['/categoria/', 'Categoría'],
  ['/guia/', 'Guía'],
  ['/curso/', 'Curso'],
  ['/foro/', 'Foro'],
]

// Nombre legible para la tabla del panel. "/" no le dice nada a nadie.
export function pageLabel(ruta) {
  if (NOMBRES[ruta]) return NOMBRES[ruta]
  for (const [prefijo, titulo] of PREFIJOS) {
    if (ruta.startsWith(prefijo)) return `${titulo} · ${ruta.slice(prefijo.length)}`
  }
  return ruta
}

export function pareceRobot(ua = navigator.userAgent, webdriver = navigator.webdriver) {
  if (webdriver) return true
  return /bot|crawl|spider|slurp|preview|headless|lighthouse|scrap|python-requests|curl\//i.test(String(ua || ''))
}

const ORIGENES = [
  [/(^|\.)google\./, 'google'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
  [/(^|\.)(instagram\.com|l\.instagram\.com)$/, 'instagram'],
  [/(^|\.)(t\.me|telegram\.org|telegram\.me)$/, 'telegram'],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, 'x'],
  [/(^|\.)(facebook\.com|fb\.com|l\.facebook\.com|m\.facebook\.com)$/, 'facebook'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)reddit\.com$/, 'reddit'],
  [/(^|\.)(discord\.com|discord\.gg|discordapp\.com)$/, 'discord'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'],
  [/(^|\.)ko-fi\.com$/, 'ko-fi'],
]
export function origenDe(referrer = '', host = '') {
  if (!referrer) return 'directo'
  let h
  try {
    h = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return 'directo'
  }
  if (!h) return 'directo'
  if (h === String(host || '').toLowerCase().replace(/^www\./, '')) return 'interno'
  for (const [re, nombre] of ORIGENES) if (re.test(h)) return nombre
  return h.slice(0, 60)
}

function desdeDePortada() {
  try {
    const d = sessionStorage.getItem('pd-desde')
    sessionStorage.removeItem('pd-desde')
    return /^portada-[a-z-]{1,30}$/.test(d || '') ? d : null
  } catch {
    return null
  }
}

// La etiqueta de campaña de un enlace que compartes (`?utm_source=telegram`).
export function campanaDe(search = '') {
  try {
    const v = new URLSearchParams(search).get('utm_source')
    const limpia = String(v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40)
    return limpia || null
  } catch {
    return null
  }
}

export function aparatoDe(ancho = 0, tactil = false) {
  if (ancho < 768) return 'movil'
  if (ancho < 1200 && tactil) return 'tablet'
  return 'pc'
}

export function modoDe(win = window) {
  try {
    return win.matchMedia?.('(display-mode: standalone)').matches || win.navigator?.standalone === true ? 'app' : 'web'
  } catch {
    return 'web'
  }
}
// Para contar las instalaciones por sistema: tres grupos, nada más.
export function plataformaDe(ua = navigator.userAgent, maxTouch = navigator.maxTouchPoints) {
  const u = String(ua || '')
  if (/iphone|ipad|ipod/i.test(u) || (/macintosh/i.test(u) && Number(maxTouch) > 1)) return 'ios'
  if (/android/i.test(u)) return 'android'
  return 'otro'
}
export const MEDIA_HORA = 30 * 60 * 1000
export function marcasDeVisita(guardado, { hoy, ms, modo }) {
  const g = guardado && typeof guardado === 'object' ? guardado : {}
  const marcas = {
    primera_del_dia: g.dia !== hoy,
    nueva_visita: !(Number(g.ultima) > 0 && ms - Number(g.ultima) < MEDIA_HORA),
    primera_en_app: modo === 'app' && !g.app,
  }
  return { marcas, guardar: { dia: hoy, ultima: ms, app: Boolean(g.app || modo === 'app') } }
}
const CLAVE_VISTO = 'pd-visto'
function marcasDeEsteNavegador(modo) {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_VISTO) || 'null')
    const d = new Date()
    const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const { marcas, guardar } = marcasDeVisita(guardado, { hoy, ms: d.getTime(), modo })
    localStorage.setItem(CLAVE_VISTO, JSON.stringify(guardar))
    return marcas
  } catch {
    return { primera_del_dia: null, nueva_visita: null, primera_en_app: null }
  }
}
const COLUMNAS_1065 = ['modo', 'primera_del_dia', 'primera_en_app', 'nueva_visita', 'plataforma']

export async function logPageView(session) {
  try {
    const fila = {
      path: normalizePath(window.location.pathname, window.location.search),
      user_id: session?.user?.id || null,
      is_bot: pareceRobot(),
      origen: origenDe(document.referrer, location.hostname),
      campana: campanaDe(location.search) || desdeDePortada(),
      aparato: aparatoDe(window.innerWidth, matchMedia?.('(pointer: coarse)').matches),
    }
    // Lo de la 1065: app o web, y las tres marcas del navegador.
    const modo = modoDe()
    Object.assign(fila, { modo, plataforma: plataformaDe(), ...marcasDeEsteNavegador(modo) })
    // Abrir la app no viene de ninguna web: era «directo». Va aparte.
    if (modo === 'app' && fila.origen === 'directo') fila.origen = 'app'
    let { error } = await supabase.from('page_views').insert(fila)
    // Sin la migración 1065 sus columnas no existen: se manda sin ellas.
    if (error && new RegExp(COLUMNAS_1065.join('|')).test(error.message || '')) {
      for (const c of COLUMNAS_1065) delete fila[c]
      ;({ error } = await supabase.from('page_views').insert(fila))
    }
    if (error && /origen|campana|aparato/.test(error.message || '')) {
      const { origen: _o, campana: _c, aparato: _a, ...sinNuevas } = fila
      ;({ error } = await supabase.from('page_views').insert(sinNuevas))
    }
    if (error && /is_bot/.test(error.message || '')) {
      const { is_bot: _fuera, ...sinColumna } = fila
      ;({ error } = await supabase.from('page_views').insert(sinColumna))
    }
    // Red o sesión caducada: no se apunta (1386).
    if (error && !esFalloDeVerdad(error)) return
    if (error) {
      const { logClientError } = await import('./error-log.js')
      logClientError(`No se pudo registrar la visita: ${error.message}`, error.code || error.details || null)
    }
  } catch {
    // Red caída o bloqueador: la visita se pierde y no pasa nada más.
  }
}

export function esFalloDeVerdad(error) {
  const m = String(error?.message || '')
  if (/Failed to fetch|Load failed|NetworkError|network connection was lost|JWT expired|Network request failed/i.test(m)) return false
  return true
}
