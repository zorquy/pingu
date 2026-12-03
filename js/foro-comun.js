import { supabase } from './supabase.js'
import { atributosDeRango, COLUMNAS_RANGO } from './rangos.js'
import { escapeHtml, getInitial, profileUrl, avatarStyle } from './app.js'
import { contributorCounts, badgeHtml } from './contributor-badge.js'

export function haceCuanto(iso) {
  if (!iso) return ''
  const segundos = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (segundos < 60) return 'hace un momento'
  const minutos = Math.floor(segundos / 60)
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `hace ${horas} h`
  const dias = Math.floor(horas / 24)
  if (dias === 1) return 'ayer'
  if (dias < 30) return `hace ${dias} días`
  const meses = Math.floor(dias / 30)
  return meses === 1 ? 'hace un mes' : `hace ${meses} meses`
}

export function fechaLarga(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' })
}

export const PERFIL_POKEDOC = Object.freeze({ id: null, display_name: 'PokeDoc', avatar_url: '/assets/icon-192.png', esPokedoc: true })

export function firmaPokedoc(tema, autorId, esPrimero = (tema?.post_count ?? 1) <= 1) {
  return Boolean(tema?.de_pokedoc && !autorId && esPrimero)
}

export function nombreDe(perfil) {
  return perfil?.display_name || perfil?.username || 'Alguien'
}

export async function perfilesPorId(ids) {
  const unicos = [...new Set((ids || []).filter(Boolean))]
  if (unicos.length === 0) return {}
  const { data } = await supabase
    .from('user_profiles')
    .select(`id, username, display_name, avatar_url, level, total_xp, hide_activity, ${COLUMNAS_RANGO}`)
    .in('id', unicos)
  return Object.fromEntries((data || []).map((p) => [p.id, p]))
}

export function avatarHtml(perfil, tamano = 20) {
  const nombre = nombreDe(perfil)
  const estilo = `width:${tamano}px; height:${tamano}px; font-size:${Math.round(tamano * 0.45)}px; ${avatarStyle(perfil)}`
  const contenido = perfil?.avatar_url ? '' : escapeHtml(getInitial(nombre))
  if (!perfil || perfil.esPokedoc) return `<span class="mini-avatar" style="${estilo}">${contenido}</span>`
  return `<a class="mini-avatar" href="${profileUrl(perfil)}" style="${estilo}">${contenido}</a>`
}

export function enlacePerfil(perfil) {
  const nombre = escapeHtml(nombreDe(perfil))
  if (perfil?.esPokedoc) return `<span>${nombre}</span>`
  return perfil ? `<a href="${profileUrl(perfil)}"${atributosDeRango(perfil)}>${nombre}</a>` : `<span>${nombre}</span>`
}

export async function reaccionesRecibidas(userId) {
  try {
    const { count, error } = await supabase
      .from('forum_post_reactions')
      .select('post_id, post:forum_posts!inner(author_id)', { count: 'exact', head: true })
      .eq('post.author_id', userId)
    return error ? null : count || 0
  } catch {
    return null
  }
}

export { contributorCounts, badgeHtml }

const COLORES_ETIQUETA = {
  Duda: '#5b9cf8',
  Ayuda: '#2dd4bf',
  Debate: '#a78bfa',
  Opinión: '#f472b6',
  Noticia: '#f87171',
  Guía: '#34d399',
  Muestra: '#fbbf24',
  Colección: '#f59e0b',
  Intercambio: '#22d3ee',
  'Compra/Venta': '#fb923c',
  Mazo: '#818cf8',
  Torneo: '#eab308',
  Encuesta: '#e879f9',
  'Off-topic': '#9ca3af',
  Oficial: '#60a5fa',
}

export function colorDeEtiqueta(prefix) {
  const directo = COLORES_ETIQUETA[prefix]
  if (directo) return directo
  const paleta = Object.values(COLORES_ETIQUETA)
  let hash = 0
  for (const c of String(prefix || '')) hash = (hash * 31 + c.charCodeAt(0)) % 997
  return paleta[hash % paleta.length]
}

export function etiquetaHtml(prefix) {
  if (!prefix) return ''
  return `<span class="foro-etiqueta" style="--chapa:${colorDeEtiqueta(prefix)}">${escapeHtml(prefix)}</span>`
}

export const ETIQUETAS = [
  'Duda',
  'Ayuda',
  'Debate',
  'Opinión',
  'Noticia',
  'Guía',
  'Muestra',
  'Colección',
  'Intercambio',
  'Compra/Venta',
  'Mazo',
  'Torneo',
  'Encuesta',
  'Off-topic',
]

export const urlForo = (slug) => `/foro/${encodeURIComponent(slug)}`
export const urlTema = (id, pagina) => `/tema/${encodeURIComponent(id)}${pagina && pagina > 1 ? `?p=${pagina}` : ''}`

export function foroDeLaRuta() {
  const enLaRuta = window.location.pathname.match(/\/foro\/([^/?#]+)/)
  if (enLaRuta) return decodeURIComponent(enLaRuta[1])
  return new URLSearchParams(window.location.search).get('f')
}

export function temaDeLaRuta() {
  const enLaRuta = window.location.pathname.match(/\/tema\/([^/?#]+)/)
  if (enLaRuta) return decodeURIComponent(enLaRuta[1])
  return new URLSearchParams(window.location.search).get('t')
}

export async function esDelEquipo(sesion) {
  return (await rolEnElEquipo(sesion)).staff
}

export async function rolEnElEquipo(sesion) {
  if (!sesion) return { staff: false, admin: false }
  const { data, error } = await supabase
    .from('user_profiles')
    .select('is_admin, is_moderator')
    .eq('id', sesion.user.id)
    .maybeSingle()
  if (!error) return { staff: !!(data?.is_admin || data?.is_moderator), admin: !!data?.is_admin }

  const { data: solo } = await supabase.from('user_profiles').select('is_admin').eq('id', sesion.user.id).maybeSingle()
  return { staff: !!solo?.is_admin, admin: !!solo?.is_admin }
}

export function faltaElForo(error) {
  if (!error) return false
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /forum_/.test(`${error.message || ''} ${error.details || ''}`)
  )
}
