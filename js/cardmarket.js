
import { enMoneda } from './moneda.js'

const API = 'https://api.tcgdex.net/v2'
const CM = 'https://www.cardmarket.com/es/Pokemon'

export const IDIOMAS = [
  { id: 'es', cm: 4, nombre: 'Español' },
  { id: 'en', cm: 1, nombre: 'Inglés' },
  { id: 'fr', cm: 2, nombre: 'Francés' },
  { id: 'de', cm: 3, nombre: 'Alemán' },
  { id: 'it', cm: 5, nombre: 'Italiano' },
  { id: 'pt', cm: 8, nombre: 'Portugués' },
  { id: 'nl', cm: null, nombre: 'Neerlandés' },
  { id: 'ja', cm: 7, nombre: 'Japonés' },
  // El coreano (671): una impresión que TCGGO cotiza al lado de la japonesa.
  { id: 'ko', cm: 10, nombre: 'Coreano' },
  { id: 'zh', cm: 11, nombre: 'Chino' },
]
export const IDIOMA_POR_DEFECTO = 'es'

export const IDIOMAS_CON_PRECIO = ['es', 'en', 'de', 'fr', 'it', 'ja', 'ko', 'zh']
export const columnaDeIdioma = (id) => (IDIOMAS_CON_PRECIO.includes(id) ? `cm_low_${id}` : null)

export function acotarIdiomas(lista, delSet, { siempre = [] } = {}) {
  if (!Array.isArray(delSet) || !delSet.length) return lista
  const vale = new Set([...delSet, ...siempre])
  const quedan = lista.filter((i) => !i.id || vale.has(i.id))
  return quedan.some((i) => i.id) ? quedan : lista
}

export const SOLO_SI_EL_SET_LO_DICE = ['nl']
export const sinLosDeSet = (lista) => lista.filter((i) => !SOLO_SI_EL_SET_LO_DICE.includes(i.id))
export function idiomasParaAnadirEn(market, base, delSet) {
  if (market !== 'JP') {
    const conSet = Array.isArray(delSet) ? IDIOMAS.filter((i) => SOLO_SI_EL_SET_LO_DICE.includes(i.id) && delSet.includes(i.id) && !base.some((b) => b.id === i.id)) : []
    return acotarIdiomas(sinLosDeSet(base).concat(conSet), delSet)
  }
  const asia = IDIOMAS.filter((i) => ['ja', 'ko', 'zh'].includes(i.id))
  return Array.isArray(delSet) && delSet.length ? acotarIdiomas(asia, delSet, { siempre: ['ja'] }) : asia.filter((i) => i.id === 'ja')
}

export function versionesDelIdioma(versiones, reglas, idioma, cardId = null) {
  const delSet = reglas instanceof Map ? reglas : reglas?.set
  const fuera = new Set(delSet?.get?.(idioma) || [])
  const deCarta = (cardId && reglas?.cartas?.get?.(cardId)?.get?.(idioma)) || new Map()
  for (const [v, hay] of deCarta) { if (hay) fuera.delete(v); else fuera.add(v) }
  const puestas = [...deCarta].filter(([v, hay]) => hay && !versiones.some((x) => x.id === v))
    .map(([v]) => VARIANTES.find((x) => x.id === v) || { id: v, nombre: v })
  const quedan = [...versiones.filter((v) => !fuera.has(v.id)), ...puestas]
  if (!quedan.length) return { versiones, quitadas: [], puestas: [] }
  return { versiones: quedan, quitadas: versiones.filter((v) => fuera.has(v.id)), puestas }
}
export function idiomaDePrecioDelSet(idioma, idiomasDelSet) {
  if (!Array.isArray(idiomasDelSet) || !idiomasDelSet.length) return idioma
  const conPrecio = IDIOMAS_CON_PRECIO.filter((id) => idiomasDelSet.includes(id))
  return !conPrecio.length || conPrecio.includes(idioma) ? idioma : conPrecio[0]
}

// Las filas de `tcg_version_idioma`, en la forma que lee lo de arriba (958).
export const sinReglas = () => ({ set: new Map(), cartas: new Map() })
export function reglasDeFilas(filas) {
  const r = sinReglas()
  for (const f of filas || []) {
    if (f.card_id) {
      if (!r.cartas.has(f.card_id)) r.cartas.set(f.card_id, new Map())
      const porIdioma = r.cartas.get(f.card_id)
      if (!porIdioma.has(f.idioma)) porIdioma.set(f.idioma, new Map())
      porIdioma.get(f.idioma).set(f.variante, f.hay === true)
    } else if (f.hay === false) {
      if (!r.set.has(f.idioma)) r.set.set(f.idioma, new Set())
      r.set.get(f.idioma).add(f.variante)
    }
  }
  return r
}
export function versionesDeLosIdiomas(versiones, reglas, idiomas, cardId = null) {
  const lenguas = (idiomas || []).filter(Boolean)
  if (!lenguas.length) return versiones
  const hay = new Map()
  for (const l of lenguas) for (const v of versionesDelIdioma(versiones, reglas, l, cardId).versiones) if (!hay.has(v.id)) hay.set(v.id, v)
  // En el orden de la carta; detrás, las que solo pone alguna carta (958).
  const enOrden = versiones.filter((v) => hay.has(v.id))
  return [...enOrden, ...[...hay.values()].filter((v) => !enOrden.includes(v))]
}
export function idiomasDeLaVersion(idiomas, versiones, reglas, variante, cardId = null) {
  const ids = (idiomas || []).map((i) => (typeof i === 'string' ? i : i.id))
  if (!variante) return ids
  const valen = ids.filter((l) => !l || versionesDelIdioma(versiones, reglas, l, cardId).versiones.some((v) => v.id === variante))
  return valen.some(Boolean) ? valen : ids
}

export const ESTADOS = [
  { id: 'MT', cm: 1, nombre: 'Mint', que: 'Perfecta' },
  { id: 'NM', cm: 2, nombre: 'Near Mint', que: 'Recién sacada del sobre' },
  { id: 'EX', cm: 3, nombre: 'Excellent', que: 'Desgaste menor' },
  { id: 'GD', cm: 4, nombre: 'Good', que: 'Desgaste visible' },
  { id: 'LP', cm: 5, nombre: 'Light Played', que: 'Desgaste severo' },
  { id: 'PL', cm: 6, nombre: 'Played', que: 'Dañada' },
  { id: 'PO', cm: 7, nombre: 'Poor', que: 'Destruida' },
]
export const ESTADO_POR_DEFECTO = 'NM'

export const VARIANTES = [
  { id: 'normal', nombre: 'Normal' },
  { id: 'reverse', nombre: 'Reverse holo' },
  { id: 'holo', nombre: 'Holo' },
  { id: 'primera', nombre: '1.ª edición' },
]

export const idiomaDe = (id) => IDIOMAS.find((i) => i.id === id) || IDIOMAS[0]
export const estadoDe = (id) => ESTADOS.find((e) => e.id === id) || ESTADOS.find((e) => e.id === ESTADO_POR_DEFECTO)
export const varianteDe = (id) => VARIANTES.find((v) => v.id === id) || (id ? { id, nombre: String(id).split('-').map((p) => (p ? p[0].toUpperCase() + p.slice(1) : p)).join(' ') } : VARIANTES[0])

// ── El precio ──

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)

const LLAVES_TCGPLAYER = {
  normal: ['normal', 'unlimited', 'holofoil', 'unlimited-holofoil'],
  reverse: ['reverse-holofoil', 'reverse', 'holofoil', 'normal'],
  holo: ['holofoil', 'unlimited-holofoil', 'normal', 'unlimited'],
  primera: ['1st-edition-holofoil', '1st-edition', 'holofoil', 'normal'],
}

export const EUR_POR_USD = 0.86
export const usdAEuros = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * EUR_POR_USD * 100) / 100 : null)

export function tcgplayerDe(tp, variante = 'normal') {
  if (!tp || typeof tp !== 'object') return null
  for (const llave of LLAVES_TCGPLAYER[variante] || LLAVES_TCGPLAYER.normal) {
    const v = tp[llave]
    if (!v || typeof v !== 'object') continue
    const mercado = num(v.marketPrice)
    const desde = num(v.lowPrice)
    if (mercado || desde) return { mercado, desde, version: llave, prestado: llave !== (LLAVES_TCGPLAYER[variante] || [])[0] }
  }
  return null
}

export const VECES_PARA_DUDAR = 10
export function emparejamientoDudoso(eur, usd) {
  const e = num(eur)
  const d = num(usd)
  if (!e || !d) return false
  const dEnEuros = d * EUR_POR_USD
  return e / dEnEuros > VECES_PARA_DUDAR || dEnEuros / e > VECES_PARA_DUDAR
}

export function precioDe(pricing, { reverse = false, variante = null } = {}) {
  const version = variante || (reverse ? 'reverse' : 'normal')
  const usd = tcgplayerDe(pricing?.tcgplayer, version)
  const cm = pricing?.cardmarket
  if (!cm) return usd ? { idProduct: null, desde: null, tendencia: null, media30: null, media7: null, actualizado: null, reverse, prestado: false, usd, dudoso: false } : null
  const cifrasDe = (s) => ({
    desde: num(cm[`low${s}`]),
    tendencia: num(cm[`trend${s}`]),
    media30: num(cm[`avg30${s}`]),
    media7: num(cm[`avg7${s}`]),
  })
  const hay = (c) => Boolean(c.desde || c.tendencia || c.media30)
  const propias = cifrasDe(reverse ? '-holo' : '')
  const prestado = reverse && !hay(propias) && hay(cifrasDe(''))
  const fuera = {
    idProduct: Number.isInteger(cm.idProduct) ? cm.idProduct : null,
    ...(prestado ? cifrasDe('') : propias),
    actualizado: cm.updated || null,
    reverse,
    // De la versión normal, porque la del reverso no la da nadie.
    prestado,
    usd,
    dudoso: false,
  }
  fuera.dudoso = emparejamientoDudoso(fuera.tendencia || fuera.media30 || fuera.desde, usd?.mercado || usd?.desde)
  return fuera.desde || fuera.tendencia || fuera.media30 || fuera.idProduct || usd ? fuera : null
}

export function origenDelValor(precio) {
  if (!precio) return null
  const eur = precio.tendencia || precio.media30 || precio.desde
  if (eur && !precio.dudoso) return 'cardmarket'
  if (precio.usd?.mercado || precio.usd?.desde) return 'tcgplayer'
  return eur ? 'cardmarket' : null
}

const fmtUsd = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' })
export function dolares(v) {
  return typeof v === 'number' && Number.isFinite(v) ? fmtUsd.format(v) : '—'
}

export function resumenDePrecio(precio, idioma = IDIOMA_POR_DEFECTO) {
  const p = precioParaIdioma(precio, idioma)
  if (!p) return 'Sin precio.'
  if (p.origen === 'cardmarket-idioma') return `Desde ${euros(p.valor)} en ${idiomaDe(idioma).nombre.toLowerCase()}`
  if (p.origen === 'cardmarket') return `Desde ${euros(p.valor)} en Cardmarket`
  return `TCGplayer: ${p.dolares ? `${dolares(p.dolares)} (≈ ${euros(p.valor)})` : euros(p.valor)}`
}

export function valorDe(precio, idioma = null) {
  return precioParaIdioma(precio, idioma || IDIOMA_POR_DEFECTO)?.valor ?? null
}

export function precioDeFila(fila, { reverse = false, variante = null } = {}) {
  if (!fila) return null
  const tp = {}
  for (const [nuestra, suya] of [['normal', 'normal'], ['holo', 'holofoil'], ['reverse', 'reverse-holofoil'], ['primera', '1st-edition-holofoil']]) {
    const mercado = num(fila[`tp_${nuestra}_market`])
    const desde = num(fila[`tp_${nuestra}_low`])
    if (mercado || desde) tp[suya] = { marketPrice: mercado, lowPrice: desde }
  }
  const hayCm = fila.cm_id_product || fila.cm_low || fila.cm_trend || fila.cm_avg30 || fila.cm_low_holo || fila.cm_trend_holo || fila.cm_avg30_holo
  const precio = precioDe(
    {
      ...(hayCm
        ? {
            cardmarket: {
              idProduct: fila.cm_id_product,
              low: fila.cm_low,
              trend: fila.cm_trend,
              avg30: fila.cm_avg30,
              avg7: fila.cm_avg7,
              'low-holo': fila.cm_low_holo,
              'trend-holo': fila.cm_trend_holo,
              'avg30-holo': fila.cm_avg30_holo,
              updated: fila.cm_updated,
            },
          }
        : {}),
      ...(Object.keys(tp).length ? { tcgplayer: tp } : {}),
    },
    { reverse, variante }
  )
  const url = typeof fila.cm_url === 'string' && /^https?:\/\//.test(fila.cm_url) ? fila.cm_url : null
  const porIdioma = {}
  for (const id of IDIOMAS_CON_PRECIO) {
    const v = num(fila[`cm_low_${id}`])
    if (v) porIdioma[id] = v
  }
  const extra = {
    porIdioma: Object.keys(porIdioma).length ? porIdioma : null,
    tpEur: num(fila.tp_market_eur),
    tpMidEur: num(fila.tp_mid_eur),
    disponibles: Number.isInteger(fila.cm_disponibles) ? fila.cm_disponibles : null,
    gradeadas: fila.cm_gradeadas || fila.ebay_gradeadas ? { cardmarket: fila.cm_gradeadas || null, ebay: fila.ebay_gradeadas || null } : null,
    actualizadoTcggo: fila.tcggo_updated || null,
  }
  const hayExtra = extra.porIdioma || extra.tpEur || extra.gradeadas
  if (!precio) {
    if (!url && !hayExtra) return null
    return { idProduct: fila.cm_id_product || null, desde: null, tendencia: null, media30: null, media7: null, actualizado: fila.cm_updated || null, reverse, prestado: false, usd: null, dudoso: false, url, ...extra }
  }
  return { ...precio, url, ...extra }
}

export function precioParaIdioma(precio, idioma = IDIOMA_POR_DEFECTO) {
  if (!precio) return null
  const propio = precio.porIdioma?.[idioma] || null
  if (propio) return { valor: propio, origen: 'cardmarket-idioma', idioma }
  // Sin precio en tu idioma (1605, el Rayquaza-EX de PINGU a «35 €»): primero lo que
  // se VENDE (media de 30 días, luego la tendencia), y solo al final el mínimo de la
  // guía, que es la copia más barata de cualquier idioma y estado (una PO).
  const general = precio.media30 || precio.tendencia || precio.desde || null
  const fuente = general === precio.media30 ? 'media30' : general === precio.tendencia ? 'tendencia' : 'desde'
  if (general && !precio.dudoso) return { valor: general, origen: 'cardmarket', idioma: null, fuente }
  if (precio.tpEur) return { valor: precio.tpEur, origen: 'tcgplayer', idioma: null }
  const usd = precio.usd?.mercado || precio.usd?.desde || null
  if (usd) return { valor: usdAEuros(usd), origen: 'tcgplayer', idioma: null, dolares: usd }
  if (general) return { valor: general, origen: 'cardmarket', idioma: null, fuente }
  return null
}

// TCGplayer, directo al producto.
const TP = 'https://www.tcgplayer.com/product'
export function enlaceTcgplayer(idProduct) {
  const id = Number(idProduct)
  return Number.isInteger(id) && id > 0 ? `${TP}/${id}` : null
}

// Y al revés: de la respuesta de TCGdex a la fila de la tabla.
export function filaDePrecio(cardId, pricing, ahora = new Date()) {
  const cm = pricing?.cardmarket || {}
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  return {
    card_id: cardId,
    cm_id_product: Number.isInteger(cm.idProduct) ? cm.idProduct : null,
    cm_low: n(cm.low),
    cm_trend: n(cm.trend),
    cm_avg30: n(cm.avg30),
    cm_avg7: n(cm.avg7),
    cm_low_holo: n(cm['low-holo']),
    cm_trend_holo: n(cm['trend-holo']),
    cm_avg30_holo: n(cm['avg30-holo']),
    cm_updated: cm.updated || null,
    ...filaDeTcgplayer(pricing?.tcgplayer),
    checked_at: ahora.toISOString(),
  }
}

export const COLUMNAS_TCGPLAYER = ['tp_normal_market', 'tp_normal_low', 'tp_holo_market', 'tp_holo_low', 'tp_reverse_market', 'tp_reverse_low', 'tp_primera_market', 'tp_primera_low', 'tp_updated']

function filaDeTcgplayer(tp) {
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const de = (llaves) => {
    for (const k of llaves) if (tp?.[k] && typeof tp[k] === 'object') return tp[k]
    return null
  }
  const normal = de(['normal', 'unlimited'])
  const holo = de(['holofoil', 'unlimited-holofoil'])
  const reverse = de(['reverse-holofoil', 'reverse'])
  const primera = de(['1st-edition-holofoil', '1st-edition'])
  return {
    tp_normal_market: n(normal?.marketPrice),
    tp_normal_low: n(normal?.lowPrice),
    tp_holo_market: n(holo?.marketPrice),
    tp_holo_low: n(holo?.lowPrice),
    tp_reverse_market: n(reverse?.marketPrice),
    tp_reverse_low: n(reverse?.lowPrice),
    tp_primera_market: n(primera?.marketPrice),
    tp_primera_low: n(primera?.lowPrice),
    tp_updated: tp?.updated ? new Date(tp.updated).toISOString() : null,
  }
}

export function urlDePrecio(cardId) {
  return `${API}/en/cards/${encodeURIComponent(cardId)}`
}

const fmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' })
export function euros(v) {
  return typeof v === 'number' && Number.isFinite(v) ? enMoneda(v) ?? fmt.format(v) : '—'
}

export function enlaceCardmarket({ idProduct = null, url = null, dudoso = false, idioma = IDIOMA_POR_DEFECTO, estado = ESTADO_POR_DEFECTO, variante = 'normal', nombre = '' } = {}) {
  if (!idProduct && url) return url
  const i = idiomaDe(idioma)
  const e = estadoDe(estado)
  const p = new URLSearchParams()
  if (idProduct && !dudoso) {
    p.set('idProduct', String(idProduct))
    if (i.cm) p.set('language', String(i.cm))
    p.set('minCondition', String(e.cm))
    if (variante === 'reverse') p.set('isReverseHolo', 'Y')
    return `${CM}/Products?${p.toString()}`
  }
  p.set('searchString', String(nombre || '').trim())
  if (i.cm) p.set('language', String(i.cm))
  return `${CM}/Products/Search?${p.toString()}`
}

export function textoDelEnlace({ idProduct = null, url = null, dudoso = false, idioma = IDIOMA_POR_DEFECTO, estado = ESTADO_POR_DEFECTO } = {}) {
  const i = idiomaDe(idioma)
  if (!idProduct && url) return 'Ver en Cardmarket'
  if (!idProduct || dudoso) return 'Buscar en Cardmarket'
  const e = estadoDe(estado)
  return `Cardmarket · ${i.nombre.toLowerCase()} · ${e.id}`
}

export function valorDeLinea(linea, precio) {
  const manual = typeof linea?.valor_manual === 'number' ? linea.valor_manual : Number(linea?.valor_manual)
  const unidad = Number.isFinite(manual) && manual > 0 ? manual : (valorGradeado(precio, linea?.gradeo)?.valor || valorDe(precio, linea?.idioma || null))
  return unidad ? unidad * (Number(linea?.cantidad) || 1) : null
}

export function valorGradeado(precio, gradeo) {
  const g = precio?.gradeadas
  const t = String(gradeo || '').trim()
  const sep = t.indexOf(' ')
  if (!g || sep <= 0) return null
  const casa = t.slice(0, sep).toLowerCase()
  const nota = t.slice(sep + 1).trim()
  if (!/^\d+(\.\d+)?$/.test(nota)) return null
  const n = parseFloat(nota)
  const misma = (clave) => {
    const k = String(clave).toLowerCase().replace(new RegExp(`^${casa}`), '').trim()
    return k === nota || (/^\d+(\.\d+)?$/.test(k) && parseFloat(k) === n)
  }
  const entradas = (obj) => Object.entries(obj?.[casa] && typeof obj[casa] === 'object' ? obj[casa] : {})
  for (const [k, v] of entradas(g.cardmarket)) {
    const x = Number(v)
    if (misma(k) && Number.isFinite(x) && x > 0) return { valor: x, casa: casa.toUpperCase(), nota, origen: 'cardmarket', ventas: null }
  }
  for (const [k, v] of entradas(g.ebay)) {
    const x = Number(v?.median_price)
    if (misma(k) && Number.isFinite(x) && x > 0) return { valor: usdAEuros(x), casa: casa.toUpperCase(), nota, origen: 'ebay', ventas: Number.isFinite(Number(v?.sample_size)) ? Number(v.sample_size) : null }
  }
  return null
}

export function deDondeSaleElValor(linea, precio) {
  const manual = typeof linea?.valor_manual === 'number' ? linea.valor_manual : Number(linea?.valor_manual)
  if (Number.isFinite(manual) && manual > 0) return { origen: 'manual' }
  const gradeada = valorGradeado(precio, linea?.gradeo)
  if (gradeada) return { origen: 'gradeada', gradeada }
  if (String(linea?.gradeo || '').trim()) return { origen: 'sin-gradear' }
  return { origen: 'carta' }
}

export function claveDeLinea(l) {
  return [l.card_id, l.idioma || '', l.estado || '', l.variante || 'normal', l.gradeo || ''].join('|')
}
