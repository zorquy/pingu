export const TIPOS = [
  { id: 'etb', nombre: 'Caja de Entrenador Élite', patron: /elite trainer box|\betb\b/i },
  { id: 'caja', nombre: 'Caja de sobres', patron: /booster (box|display|case)|\bdisplay\b|\bbooster box\b/i },
  { id: 'bundle', nombre: 'Bundle de sobres', patron: /booster bundle|\bbundle\b/i },
  { id: 'blister', nombre: 'Blíster', patron: /blister|checklane|\b\d-pack\b/i },
  { id: 'lata', nombre: 'Lata', patron: /\btin\b/i },
  { id: 'mazo', nombre: 'Mazo', patron: /\bdeck\b/i },
  { id: 'coleccion', nombre: 'Colección', patron: /collection|premium|\bbox\b|binder|poster|stacking/i },
  { id: 'sobre', nombre: 'Sobre', patron: /booster|\bpack\b/i },
]
export const OTRO = { id: 'otro', nombre: 'Otros' }

export function tipoDeProducto(nombre) {
  const n = String(nombre || '')
  return (TIPOS.find((t) => t.patron.test(n)) || OTRO).id
}
export const nombreDeTipo = (id) => (TIPOS.find((t) => t.id === id) || OTRO).nombre

const numero = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))

export function filaDeProducto(p, { ahora = new Date() } = {}) {
  if (!p || !Number.isInteger(Number(p.id)) || !String(p.name || '').trim()) return null
  const cm = p.prices?.cardmarket || {}
  const ep = p.episode || {}
  const sale = /^\d{4}-\d{2}-\d{2}/.test(String(ep.released_at || '')) ? String(ep.released_at).slice(0, 10) : null
  return {
    id: Number(p.id),
    episode_id: Number.isInteger(Number(ep.id)) ? Number(ep.id) : null,
    lang: String(p.lang || ep.lang || 'en').slice(0, 8),
    name: String(p.name).trim().slice(0, 300),
    slug: p.slug ? String(p.slug).slice(0, 300) : null,
    tipo: tipoDeProducto(p.name),
    image: typeof p.image === 'string' ? p.image : null,
    cardmarket_id: Number.isInteger(Number(p.cardmarket_id)) ? Number(p.cardmarket_id) : null,
    tcgplayer_id: Number.isInteger(Number(p.tcgplayer_id)) ? Number(p.tcgplayer_id) : null,
    tcggo_url: typeof p.tcggo_url === 'string' ? p.tcggo_url : null,
    cm_lowest: numero(cm.lowest),
    cm_lowest_eu: numero(cm.lowest_EU_only),
    cm_lowest_es: numero(cm.lowest_ES),
    cm_lowest_de: numero(cm.lowest_DE),
    cm_lowest_fr: numero(cm.lowest_FR),
    cm_lowest_it: numero(cm.lowest_IT),
    cm_avg30: numero(cm['30d_average']),
    cm_avg7: numero(cm['7d_average']),
    cm_disponibles: Number.isInteger(Number(cm.available_items)) ? Number(cm.available_items) : null,
    pvp_eur: p.msrp?.eu?.currency === 'EUR' ? numero(p.msrp.eu.price) : null,
    release_date: sale,
    updated_at: ahora.toISOString(),
  }
}

export const COLUMNAS_1026 = ['pvp_eur']

export function filasDeContenido(p, { productId, ahora = new Date(), idDe = (id) => id } = {}) {
  if (!Array.isArray(p?.contained_items) || !Number.isInteger(Number(productId))) return []
  const vistas = new Set()
  const filas = []
  for (const c of p.contained_items) {
    const tipo = c?.type === 'product' ? 'product' : c?.type === 'card' ? 'card' : null
    const id = Number(c?.id)
    if (!tipo || !Number.isInteger(id) || id <= 0 || !String(c.name || '').trim()) continue
    const contenidoId = tipo === 'product' ? idDe(id) : id
    const clave = `${tipo}:${contenidoId}`
    if (vistas.has(clave)) continue
    vistas.add(clave)
    const cantidad = Math.min(10000, Math.max(1, Math.round(Number(c.quantity) || 1)))
    const cm = c.prices?.cardmarket || {}
    const tp = c.prices?.tcg_player || c.prices?.tcgplayer || {}
    filas.push({
      product_id: Number(productId),
      contenido_tipo: tipo,
      contenido_id: contenidoId,
      cantidad,
      nombre: String(c.name).trim().slice(0, 300),
      image: typeof c.image === 'string' ? c.image : null,
      cm_lowest: numero(cm.lowest ?? cm.lowest_near_mint),
      tp_market: tp.currency === 'EUR' ? numero(tp.market_price) : null,
      updated_at: ahora.toISOString(),
    })
  }
  return filas
}

export function cuentaDelPack(precioDelPack, contenido) {
  const filas = Array.isArray(contenido) ? contenido : []
  if (!filas.length || numero(precioDelPack) == null) return null
  let suelto = 0
  let conPrecio = 0
  let sinPrecio = 0
  for (const f of filas) {
    const n = Math.max(1, Number(f.cantidad) || 1)
    const precio = numero(f.cm_lowest) ?? numero(f.tp_market)
    if (precio == null) { sinPrecio += n; continue }
    suelto += precio * n
    conPrecio += n
  }
  if (!conPrecio) return null
  suelto = Math.round(suelto * 100) / 100
  const diferencia = Math.round((suelto - Number(precioDelPack)) * 100) / 100
  // Con todo contado, el veredicto; con algo sin precio, solo la cuenta.
  const veredicto = sinPrecio ? 'parcial' : diferencia > 0 ? 'mejor' : diferencia < 0 ? 'peor' : 'igual'
  return { suelto, pack: Number(precioDelPack), diferencia, conPrecio, sinPrecio, veredicto }
}

export function porUnidad(precioDelPack, cantidad) {
  const precio = numero(precioDelPack)
  const n = Number(cantidad)
  if (precio == null || !Number.isFinite(n) || n <= 0) return null
  return Math.round((precio / n) * 100) / 100
}

export function relacionConPvp(precio, pvp) {
  const p = numero(precio)
  const v = numero(pvp)
  if (p == null || v == null || v <= 0) return null
  const tanto = Math.round(((p - v) / v) * 100)
  if (Math.abs(tanto) <= 5) return { tanto, texto: 'hoy en el PVP' }
  if (tanto >= 95 && tanto < 150) return { tanto, texto: 'hoy al doble' }
  if (tanto >= 150) return { tanto, texto: `hoy a ${(p / v).toLocaleString('es-ES', { maximumFractionDigits: 1 })}×` }
  return { tanto, texto: tanto > 0 ? `hoy un ${tanto} % por encima` : `hoy un ${-tanto} % por debajo` }
}

const NOMBRE_DE_IDIOMA = { es: 'español', en: 'inglés', ja: 'japonés', de: 'alemán', fr: 'francés', it: 'italiano', ko: 'coreano', zh: 'chino' }
export const idiomaDelProducto = (f) => (NOMBRE_DE_IDIOMA[String(f?.lang || 'en').slice(0, 2)] ? String(f?.lang || 'en').slice(0, 2) : 'en')
const suIdioma = (f) => numero(f?.cm_lowest_eu) ?? numero(f?.cm_lowest)

export function precioDeProducto(f) {
  if (!f) return null
  if (numero(f.cm_lowest_es) != null) return { valor: Number(f.cm_lowest_es), donde: NOMBRE_DE_IDIOMA.es, idioma: 'es' }
  const propio = suIdioma(f)
  if (propio != null) return { valor: propio, donde: NOMBRE_DE_IDIOMA[idiomaDelProducto(f)], idioma: idiomaDelProducto(f) }
  return null
}

export function idiomasDeProducto(f) {
  return idiomaDelProducto(f) === 'ja' || f?.market === 'JP' ? ['ja'] : ['es', 'en', 'de', 'fr', 'it']
}
// El idioma en que se apunta un sellado: el último que se usó, si ese producto
// sale en él; si no, el primero suyo (1731). Uno para la colección y la tienda.
const CLAVE_IDIOMA = 'pokedoc-prod-idioma'
export function idiomaParaApuntar(f) {
  const suyos = idiomasDeProducto(f)
  let visto = null
  try { visto = localStorage.getItem(CLAVE_IDIOMA) } catch {}
  return suyos.includes(visto) ? visto : suyos[0]
}
export function recordarIdiomaDeProducto(id) {
  try { localStorage.setItem(CLAVE_IDIOMA, id) } catch {}
}
export const nombreDeIdioma = (id) => {
  const n = NOMBRE_DE_IDIOMA[id] || String(id || '')
  return n ? n[0].toUpperCase() + n.slice(1) : ''
}

export function precioDeProductoEnIdioma(f, idioma) {
  if (!f) return null
  if (idioma) {
    const v = preciosPorIdioma(f).find((x) => x.id === idioma)
    if (v) return { valor: v.valor, donde: NOMBRE_DE_IDIOMA[idioma], idioma }
  }
  return precioDeProducto(f)
}

export function pagadoDeLineas(f, lineas) {
  const con = (lineas || []).filter((m) => m?.pagado != null && Number.isFinite(Number(m.pagado)) && Number(m.cantidad) > 0)
  if (!con.length) return null
  let pagado = 0
  let vale = 0
  let sinPrecio = 0
  for (const m of con) {
    const n = Number(m.cantidad)
    pagado += Number(m.pagado) * n
    const v = precioDeProductoEnIdioma(f, m.idioma || null)?.valor
    if (v == null) sinPrecio += n
    else vale += v * n
  }
  const r = (x) => Math.round(x * 100) / 100
  return { pagado: r(pagado), vale: sinPrecio ? null : r(vale), unidades: con.reduce((t, m) => t + Number(m.cantidad), 0) }
}

// En preventa: sale después de hoy (la fecha de su expansión).
export function esPreventa(f, hoy = new Date().toISOString().slice(0, 10)) {
  return Boolean(f?.release_date) && String(f.release_date) > hoy
}

export function valorDeProductos(mios, porId) {
  let total = 0
  let sinPrecio = 0
  let unidades = 0
  for (const m of mios || []) {
    const n = Math.max(0, Number(m.cantidad) || 0)
    unidades += n
    const p = precioDeProductoEnIdioma(porId.get(m.product_id), m.idioma)
    if (p) total += p.valor * n
    else if (n) sinPrecio += n
  }
  return { total: Math.round(total * 100) / 100, sinPrecio, unidades }
}

export const COLUMNAS_POR_PAIS = ['cm_lowest_de', 'cm_lowest_fr', 'cm_lowest_it']

const COLUMNA_DE_IDIOMA = { es: 'cm_lowest_es', de: 'cm_lowest_de', fr: 'cm_lowest_fr', it: 'cm_lowest_it' }
export function preciosPorIdioma(f) {
  const propio = idiomaDelProducto(f)
  const orden = ['es', propio, 'de', 'fr', 'it'].filter((id, i, l) => l.indexOf(id) === i)
  return orden
    .map((id) => ({ id, nombre: NOMBRE_DE_IDIOMA[id][0].toUpperCase() + NOMBRE_DE_IDIOMA[id].slice(1), valor: id === propio ? suIdioma(f) : numero(f?.[COLUMNA_DE_IDIOMA[id]]) }))
    .filter((x) => x.valor != null)
}

export function enlaceCardmarketDeProducto(f) {
  const id = Number(f?.cardmarket_id)
  return Number.isInteger(id) && id > 0 ? `https://www.cardmarket.com/es/Pokemon/Products?idProduct=${id}` : null
}
export function enlaceTcgplayerDeProducto(f) {
  const id = Number(f?.tcgplayer_id)
  return Number.isInteger(id) && id > 0 ? `https://www.tcgplayer.com/product/${id}` : null
}

export const mercadoDeProducto = (f, setMarket = null) => (setMarket || (String(f?.lang || '').toLowerCase() === 'ja' ? 'JP' : 'WEST'))

const EN_INGLES = {
  lata: ['tin'], latas: ['tin'],
  sobre: ['booster', 'pack'], sobres: ['booster', 'pack'],
  caja: ['box'], cajas: ['box'],
  mazo: ['deck'], mazos: ['deck'],
  coleccion: ['collection'], colecciones: ['collection'],
  entrenador: ['trainer'], elite: ['elite'],
  pokemon: ['pokémon'],
}
export function terminosDeProducto(crudo) {
  const palabras = String(crudo || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().split(' ').filter(Boolean)
  return [...new Set(palabras)].slice(0, 6).map((p) => [p, ...(EN_INGLES[p] || []).filter((x) => x !== p)])
}
export const filtroDeTermino = (alternativas) => alternativas.map((a) => `name.ilike.*${a}*`).join(',')
export const rutaDeProducto = (f) => `/cartas?ver=productos&producto=${encodeURIComponent(f?.id ?? '')}`
