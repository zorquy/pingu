import { idiomaDeMercado, MERCADOS, MERCADO_POR_DEFECTO } from './mercados.js'

const ASSETS = 'https://assets.tcgdex.net'

export function rutaDeCarta(carta) {
  const id = String(carta?.id ?? '')
  if (!id) return '/cartas'
  const nombre = (typeof carta?.name_es === 'string' && carta.name_es.trim()) || carta?.name
  const m = carta?.market
  const catalogo = m && m !== MERCADO_POR_DEFECTO ? `?catalogo=${encodeURIComponent(m)}` : ''
  return `/carta/${aSlug(nombre)}-${id}${catalogo}`
}

export function rutaDeCartaEnBuscar(carta, q = '') {
  const id = String(carta?.id ?? '')
  if (!id) return '/cartas?ver=buscar'
  const p = new URLSearchParams({ ver: 'buscar' })
  if (String(q || '').trim()) p.set('q', String(q).trim())
  p.set('carta', id)
  const m = carta?.market
  if (m && m !== MERCADO_POR_DEFECTO) p.set('catalogo', m)
  return `/cartas?${p}`
}

export function mercadoDeRuta(search = '') {
  const m = String(new URLSearchParams(search).get('catalogo') || '').toUpperCase()
  return Object.prototype.hasOwnProperty.call(MERCADOS, m) ? m : MERCADO_POR_DEFECTO
}
export function elegirCartaDeRuta(filas, mercado = MERCADO_POR_DEFECTO) {
  const lista = (filas || []).filter(Boolean)
  return lista.find((f) => (f.market || MERCADO_POR_DEFECTO) === mercado) || lista.find((f) => (f.market || MERCADO_POR_DEFECTO) === MERCADO_POR_DEFECTO) || lista[0] || null
}

export function aSlug(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'carta'
}

// TCGdex les cambió el código a las cuatro Trainer Gallery (`swsh12.5tg` → `swsh12tg`,
// 1752): lo que lleve el viejo (un enlace, el escáner de la app) es la de hoy.
export const codigoDeHoy = (id) => String(id ?? '').replace(/^(swsh(?:9|10|11|12))\.5tg(?=-|$)/, '$1tg')

export function candidatosDeRuta(ruta) {
  const m = String(ruta ?? '').match(/^\/carta\/([^/?#]+)/)
  if (!m) return []
  const trozos = decodeURIComponent(m[1]).split('-').filter(Boolean)
  const fuera = []
  for (const cuantos of [2, 3, 4]) {
    if (trozos.length < cuantos) break
    fuera.push(codigoDeHoy(trozos.slice(-cuantos).join('-')))
  }
  return fuera
}

export function urlDeImagen(imagePath, calidad = 'high', mercado = 'WEST') {
  if (!imagePath) return null
  if (/^https?:\/\//.test(imagePath)) return imagePath
  return `${ASSETS}/${idiomaDeMercado(mercado)}/${imagePath}/${calidad}.webp`
}

export function rutaDeColeccion(set) {
  const clave = String(set?.tcg_online_code || set?.id || '')
  if (!clave) return '/cartas'
  return `/coleccion/${encodeURIComponent(clave.toLowerCase())}`
}

export function idDeRutaDeColeccion(ruta) {
  const m = String(ruta ?? '').match(/^\/coleccion\/([^/?#]+)/)
  return m ? decodeURIComponent(m[1]) : null
}

// Lo que hay que preguntarle a la base para resolver esa dirección: son
// DOS columnas, y el filtro sale de aquí para que el navegador y el
// borde no puedan decir cosas distintas.
//
// Se limpia lo que llega: un `or=(…)` de PostgREST se parte por comas y
// paréntesis, así que una clave con uno de esos dentro no rompe la
// consulta — se queda sin él y no encuentra nada, que es lo correcto.
//
// OJO AL `toLowerCase()` SI /coleccion DEJA DE SER SOLO OCCIDENTAL (tanda
// 486). Baja la clave a minúsculas porque los identificadores de set del
// catálogo occidental lo son (`sv08`, `me05`) — pero **el japonés los
// nombra en MAYÚSCULAS**: TCGdex contesta `SV1a` con serie `SV`. Su API no
// distingue caja, pero `id.eq.` de Postgres sí, así que `id.eq.sv1a` no
// casaría con `SV1a` y la ficha de una colección japonesa daría un 404 sin
// que nada diera error.
//
// Hoy no pasa, y por un motivo concreto y no por suerte: `js/coleccion.js`
// lleva `const MERCADO = 'WEST'`, o sea que esta función solo resuelve
// direcciones del catálogo occidental. El día que esa línea cambie, hay que
// cambiar esta — y como un comentario que justifica un atajo caduca y nadie
// vuelve a leerlo (la lección de la 471), lo vigila `test-tanda-486.mjs`:
// si `coleccion.js` deja de ser de un solo mercado y esto sigue bajando la
// caja, la prueba se pone roja.
export function filtroDeColeccion(clave) {
  const limpia = String(clave ?? '').replace(/[^A-Za-z0-9.\-_]/g, '')
  return `id.eq.${limpia.toLowerCase()},tcg_online_code.eq.${limpia.toUpperCase()}`
}

const CALIDAD_SCRYDEX = { low: 'small', high: 'large', medium: 'medium' }

export function urlDeFotoScrydex(base, calidad = 'high') {
  if (!base || !/^https:\/\/images\.scrydex\.com\//.test(String(base))) return null
  return `${base}/${CALIDAD_SCRYDEX[calidad] || 'large'}`
}

export function urlDeLogo(logoPath, mercado = 'WEST') {
  if (!logoPath) return null
  return `${ASSETS}/${idiomaDeMercado(mercado)}/${logoPath}.webp`
}

export function urlDeLogoPorPartes(serieId, setId, mercado = 'WEST') {
  if (!serieId || !setId) return null
  if ([serieId, setId].some((v) => /[/?#\s]/.test(String(v)))) return null
  return `${ASSETS}/${idiomaDeMercado(mercado)}/${String(serieId).trim()}/${String(setId).trim()}/logo.webp`
}

export function slugDeIlustrador(nombre) {
  return String(nombre || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
}

export function rutaDeIlustrador(nombre) {
  const slug = slugDeIlustrador(nombre)
  return slug ? `/ilustrador/${slug}` : ''
}
