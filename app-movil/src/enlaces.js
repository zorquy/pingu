// Un enlace de PokeDoc abre su pantalla; lo de fuera, el navegador del móvil.
import * as WebBrowser from 'expo-web-browser'
import { WEB } from './base/arranque'
import { RETOS } from '../../js/retos-xp.js'
import { retaDeLaDireccion } from '../../js/reta-puro.js'

// Lo dice la sesión: así no hay que llevarlo a cada enlace.
let esTienda = false
export const modoTienda = (v) => { esTienda = v }

// `tienda`: con una cuenta de tienda, su panel de la web lleva a su sitio de la app, y lo que no es
// suyo (el foro, las guías) se abre en el navegador, como en la web.
const DE_TIENDA = { ofertas: ['Pedidos', 'ofertas'], stock: ['Stock', 'stock'], ventas: ['Panel', 'ventas'], datos: ['Tienda', 'datos'], escaparate: ['Tienda', 'escaparate'], torneos: ['Tienda', 'torneos'] }
export function pantallaDe(url, tienda = esTienda) {
  let u
  try { u = new URL(url, WEB) } catch { return null }
  if (!/(^|\.)pokedoc\.es$/.test(u.hostname)) return null
  const p = decodeURIComponent(u.pathname).replace(/\.html$/, '').split('/').filter(Boolean)
  const q = u.searchParams
  if (p[0] === 'cartas' && q.get('producto')) return ['Producto', { id: q.get('producto') }]
  if (tienda) {
    if (!p.length || p[0] === 'tienda' || p[0] === 'index') { const x = q.get('porponer') ? ['Stock', 'porponer'] : DE_TIENDA[q.get('ver')] || ['Panel', 'hoy']; return [x[0], { parte: { id: x[1], en: Date.now() } }] }
    if (p[0] === 'mensajes' && q.get('c')) return ['Conversacion', { id: q.get('c') }]
    if (p[0] === 'mensajes') return ['Pedidos', { parte: { id: 'mensajes', en: Date.now() } }]
    if (p[0] === 'torneo' && p[1]) return ['Torneo', { slug: p[1] }]
    if (p[0] === 'avisos') return ['Avisos']
    return null
  }
  if (!p.length || p[0] === 'index') return ['Inicio']
  if ((p[0] === 'guia' || p[0] === 'noticias') && p[1]) return ['Guia', { slug: p[1] }]
  if (p[0] === 'tema' && (p[1] || q.get('id'))) return ['Tema', { id: p[1] || q.get('id') }]
  if (p[0] === 'foro' && p[1]) return ['Sala', { slug: p[1] }]
  if (p[0] === 'usuario' && p[1] && q.get('cambio')) return ['EnPersona', { username: p[1] }]
  if (p[0] === 'escaner') return ['Escaner', { para: q.get('para') }]
  if (p[0] === 'usuario' && p[1]) return ['Persona', { username: p[1] }]
  if (p[0] === 'carta' && p[1]) return ['Carta', { ruta: p[1] }]
  if (p[0] === 'cartas' && q.get('set')) return ['Expansion', { id: q.get('set') }]
  if (p[0] === 'eventos' && p[1]) return ['Evento', { slug: p[1] }]
  if (p[0] === 'torneo' && p[2] === 'mesa') return ['TuMesa', { slug: p[1], ver: q.get('ver') }]
  if (p[0] === 'torneo' && p[1]) return ['Torneo', { slug: p[1] }]
  if (p[0] === 'avisos') return ['Avisos']
  const reto = RETOS.find((r) => r.ruta === `/${p[0]}`)
  if (reto) return ['Reto', { juego: reto.juego, reta: retaDeLaDireccion(u.search) }]
  if (p[0] === 'tu-2026') return p[1] ? null : ['TuAnio']
  if (p[0] === 'rep' && p[1]) return ['Repeticion', { id: p[1] }]
  if (p[0] === 'repeticiones') return ['Repeticiones']
  if (p[0] === 'mensajes') return q.get('c') ? ['Conversacion', { id: q.get('c') }] : ['Mensajes']
  if (p[0] === 'ajustes') return { avisos: ['QueAvisos'], seguridad: ['Seguridad'] }[q.get('ver')] || ['Ajustes']
  const PARTE = { aprender: ['Aprender', 'guias'], cursos: ['Aprender', 'cursos'], retos: ['Aprender', 'retos'], glosario: ['Aprender', 'glosario'], noticias: ['Inicio', 'noticias'], lanzamientos: ['Inicio', 'proximos'], novedades: ['Inicio', 'novedades'], foro: ['Comunidad', 'foro'], eventos: ['Comunidad', 'eventos'], usuarios: ['Comunidad', 'gente'], creadores: ['Comunidad', 'creadores'], 'mi-coleccion': ['Colección', 'panel'], cartas: ['Colección', 'cartas'], tiendas: ['Colección', 'tiendas'], torneos: ['Jugar', 'torneos'], meta: ['Jugar', 'meta'], mazos: ['Jugar', 'mazos'], 'mis-partidas': ['Jugar', 'partidas'] }[p[0]]
  return PARTE ? [PARTE[0], { parte: { id: PARTE[1], en: Date.now() } }] : null
}
// Las cinco secciones viven dentro de la primera pantalla: se llega a ellas a través de esa. `pop` vuelve a la que ya hay en
// vez de abrir otra encima (1675): encima de una carta, en el iPhone salía dentro de una hoja.
export const destino = ([n, d]) => (['Inicio', 'Aprender', 'Colección', 'Comunidad', 'Jugar', 'Panel', 'Stock', 'Pedidos', 'Tienda'].includes(n) && !(n === 'Tienda' && !d?.parte) ? ['Secciones', { screen: n, params: d }, { pop: true }] : [n, d])
export function abrirEnlace(nav, url) {
  const p = pantallaDe(url)
  if (p) return nav.navigate(...destino(p))
  return WebBrowser.openBrowserAsync(new URL(url, WEB).href).catch(() => {})
}
