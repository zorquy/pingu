// Un enlace de PokeDoc abre su pantalla; lo de fuera, el navegador del móvil.
import { Platform } from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import { WEB } from './base/arranque'
import { RETOS } from '../../js/retos-xp.js'
import { retaDeLaDireccion } from '../../js/reta-puro.js'

// Al navegador, por su nombre: la app abre los enlaces de pokedoc.es (1696), y sin decir cuál el sistema se los devolvía a
// ella misma y no pasaba nada.
let navegador
export async function fuera(url) {
  if (Platform.OS === 'android' && navegador === undefined) navegador = await WebBrowser.getCustomTabsSupportingBrowsersAsync().then((r) => r.preferredBrowserPackage || r.defaultBrowserPackage || r.servicePackages?.[0] || null, () => null)
  return WebBrowser.openBrowserAsync(url, navegador ? { browserPackage: navegador } : {}).catch(() => {})
}

// Lo dice la sesión: así no hay que llevarlo a cada enlace.
let esTienda = false, miUsuario = null
export const modoTienda = (v, usuario = null) => { esTienda = v; miUsuario = usuario }

// `tienda`: con una cuenta de tienda, su panel de la web lleva a su sitio de la app, y lo que no es
// suyo (el foro, las guías) se abre en el navegador, como en la web.
const DE_TIENDA = { ofertas: ['Pedidos', 'ofertas'], stock: ['Stock', 'stock'], ventas: ['Panel', 'ventas'], escaparate: ['Tienda', 'escaparate'] }
// Y lo que no es una parte de ninguna sección: se abre encima (1713).
const SUELTAS_DE_TIENDA = { datos: 'DatosDeTienda', torneos: 'TorneosDeTienda' }
// `/mi-coleccion?ver=…`: un trato, el cruce con alguien, o su pestaña.
const APARTE = { movimientos: 'Movimientos', estadisticas: 'Estadisticas', colores: 'Colores', ilustradores: 'Ilustradores', ranking: 'MisCartas', anadidas: 'MisCartas' }
function deMiColeccion(q, ancla) {
  const ver = q.get('ver'), oferta = ancla(/^#oferta-(.+)$/), de = ancla(/^#cruce-(.+)$/)
  if (oferta) return ['Trato', { id: oferta }]
  if (['cambios', 'quiero', 'mercado'].includes(ver)) return ['Colección', { parte: { id: 'cambios', dentro: ver === 'cambios' ? 'cruces' : ver, ...(de && { de }), en: Date.now() } }]
  if (ver === 'carpetas' && q.get('album')) return ['Album', { id: q.get('album') }]
  if (ver === 'album' && q.get('set')) return ['Expansion', { id: q.get('set') }]
  if (APARTE[ver]) return [APARTE[ver]]
  // Un Pokémon o una mecánica de la Pokédex (1759).
  const dex = Number(q.get('dex')), mec = q.get('mec')
  if (ver === 'pokedex' && (mec || (dex >= 1 && dex <= 1025))) return ['Especie', mec ? { mec } : { dex, cameos: q.get('cameos') === '1' }]
  return ['album', 'carpetas', 'pokedex', 'productos', 'cartas'].includes(ver) ? ['Colección', { parte: { id: 'cartas', en: Date.now() } }] : null
}
export function pantallaDe(url, tienda = esTienda) {
  let u
  try { u = new URL(url, WEB) } catch { return null }
  if (!/(^|\.)pokedoc\.es$/.test(u.hostname)) return null
  const p = decodeURIComponent(u.pathname).replace(/\.html$/, '').split('/').filter(Boolean)
  const q = u.searchParams
  const ancla = (r) => u.hash.match(r)?.[1]
  // Lo que anuncia el equipo se lee entero sobre los avisos: en la app no hay cartel en Inicio.
  if (q.get('aviso')) return ['Avisos', { aviso: q.get('aviso') }]
  if (p[0] === 'cartas' && q.get('producto')) return ['Producto', { id: q.get('producto') }]
  if (tienda) {
    if (!p.length || p[0] === 'tienda' || p[0] === 'index') { const suelta = q.get('caja') ? 'CajaDeTienda' : q.get('lotes') ? 'LotesDeTienda' : SUELTAS_DE_TIENDA[q.get('ver')]; if (suelta) return [suelta, {}]; const x = q.get('porponer') ? ['Stock', 'porponer'] : DE_TIENDA[q.get('ver')] || ['Panel', 'hoy']; return [x[0], { parte: { id: x[1], en: Date.now() } }] }
    if (p[0] === 'mensajes' && q.get('c')) return ['Conversacion', { id: q.get('c') }]
    if (p[0] === 'mensajes') return ['Pedidos', { parte: { id: 'mensajes', en: Date.now() } }]
    if (p[0] === 'torneo' && (p[1] || q.get('slug'))) return ['Torneo', { slug: p[1] || q.get('slug') }]
    if (p[0] === 'avisos') return ['Avisos']
    return null
  }
  if (!p.length || p[0] === 'index') return ['Inicio']
  if ((p[0] === 'guia' || p[0] === 'noticias') && p[1]) return ['Guia', { slug: p[1] }]
  if (p[0] === 'tema' && (p[1] || q.get('id'))) return ['Tema', { id: p[1] || q.get('id'), ...(ancla(/^#mensaje-(.+)$/) && { mensaje: ancla(/^#mensaje-(.+)$/) }) }]
  if (p[0] === 'foro' && p[1]) return ['Sala', { slug: p[1] }]
  if (p[0] === 'usuario' && p[1] && q.get('cambio')) return ['EnPersona', { username: p[1] }]
  if (p[0] === 'escaner') return ['Escaner', { para: q.get('para') }]
  // Una carta en el enlace de alguien es siempre la de una tienda (`tienda_la_tiene`).
  // El QR de un álbum de tienda (1745): directo al álbum.
  if ((p[0] === 'usuario' || p[0] === 'tiendas') && p[1] && /^[0-9a-f-]{36}$/i.test(q.get('album') || '')) return ['AlbumDeTienda', { id: q.get('album'), username: p[1], ...(q.get('utm_source') === 'qr' && { qr: true }) }]
  if ((p[0] === 'usuario' && p[1] && q.get('carta')) || (p[0] === 'tiendas' && p[1])) return ['Tienda', { username: p[1], ...(q.has('opiniones') && { opiniones: true }), ...(q.get('carta') && { carta: q.get('carta') }), ...(q.get('utm_source') === 'qr' && { qr: true }) }]
  if (p[0] === 'perfil' && q.get('ver') === 'logros') return ['Logros']
  if (p[0] === 'perfil') return miUsuario && !q.get('sugerencias') ? ['Persona', { username: miUsuario }] : null
  if (p[0] === 'usuario' && p[1]) return ['Persona', { username: p[1], ...(q.has('opiniones') && { opiniones: true }) }]
  if (p[0] === 'carta' && p[1]) return ['Carta', { ruta: p[1] }]
  if (p[0] === 'carta' && q.get('id')) return ['Carta', { id: q.get('id') }]
  if (p[0] === 'cartas' && q.get('set')) return ['Expansion', { id: q.get('set') }]
  if (p[0] === 'eventos' && p[1]) return ['Evento', { slug: p[1] }]
  if (p[0] === 'torneo' && p[2] === 'mesa') return ['TuMesa', { slug: p[1], ver: q.get('ver') }]
  if (p[0] === 'torneo' && q.get('slug')) return ['Torneo', { slug: q.get('slug') }]
  if (p[0] === 'torneo' && p[1]) return ['Torneo', { slug: p[1] }]
  if (p[0] === 'avisos') return ['Avisos']
  const reto = RETOS.find((r) => r.ruta === `/${p[0]}`)
  if (reto) return ['Reto', { juego: reto.juego, reta: retaDeLaDireccion(u.search) }]
  if (p[0] === 'curso' && p[1]) return ['Curso', { slug: p[1] }]
  if (p[0] === 'creadores' && p[1]) return null
  if (p[0] === 'retos' && u.hash === '#clasificacion') return ['Clasificacion']
  if (p[0] === 'mi-coleccion') { const x = deMiColeccion(q, ancla); if (x) return x }
  if (p[0] === 'tu-2026') return p[1] ? null : ['TuAnio']
  if (p[0] === 'rep' && p[1]) return ['Repeticion', { id: p[1] }]
  if (p[0] === 'repeticiones') return ['Repeticiones']
  if (p[0] === 'mensajes') return q.get('c') ? ['Conversacion', { id: q.get('c') }] : ['Mensajes']
  if (p[0] === 'ajustes') return { avisos: ['QueAvisos'], seguridad: ['Seguridad'] }[q.get('ver')] || ['Ajustes']
  const PARTE = { aprender: ['Aprender', 'guias'], curso: ['Aprender', 'cursos'], cursos: ['Aprender', 'cursos'], retos: ['Aprender', 'retos'], glosario: ['Aprender', 'glosario'], noticias: ['Inicio', 'noticias'], lanzamientos: ['Inicio', 'proximos'], novedades: ['Inicio', 'novedades'], foro: ['Comunidad', 'foro'], eventos: ['Comunidad', 'eventos'], usuarios: ['Comunidad', 'gente'], creadores: ['Comunidad', 'creadores'], 'mi-coleccion': ['Colección', 'panel'], cartas: ['Colección', 'cartas'], tiendas: ['Colección', 'tiendas'], torneos: ['Jugar', 'torneos'], meta: ['Jugar', 'meta'], mazos: ['Jugar', 'mazos'], 'mis-partidas': ['Jugar', 'partidas'] }[p[0]]
  return PARTE ? [PARTE[0], { parte: { id: PARTE[1], en: Date.now() } }] : null
}
// Las cinco secciones viven dentro de la primera pantalla: se llega a ellas a través de esa. `pop` vuelve a la que ya hay en
// vez de abrir otra encima (1675): encima de una carta, en el iPhone salía dentro de una hoja.
export const destino = ([n, d]) => (['Inicio', 'Aprender', 'Colección', 'Comunidad', 'Jugar', 'Panel', 'Stock', 'Pedidos', 'Tienda'].includes(n) && !(n === 'Tienda' && !d?.parte) ? ['Secciones', { screen: n, params: d }, { pop: true }] : [n, d])
// Un aviso de la campana. Sin sitio adonde ir devuelve null, y se lee entero en una hoja.
export function pantallaDeAviso({ type = '', link, title, body }, tienda = esTienda) {
  if (!link) return null
  const p = pantallaDe(link, tienda)
  if (p?.[0] === 'Avisos') return p[1]?.aviso ? ['Avisos', { aviso: p[1].aviso, titulo: title, texto: body }] : null
  // «Nueva respuesta en un tema»: lo que quieres leer es la última, no la primera.
  if (p?.[0] === 'Tema' && !p[1].mensaje && /^forum_/.test(type)) return ['Tema', { ...p[1], mensaje: 'ultimo' }]
  return p
}
export function abrirEnlace(nav, url) {
  const p = pantallaDe(url)
  if (p) return nav.navigate(...destino(p))
  return fuera(new URL(url, WEB).href)
}
