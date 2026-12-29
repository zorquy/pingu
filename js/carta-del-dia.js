import { numeroDelDia, cabeceraDeReto, NOMBRE_CORTO } from './reto-compartir.js'

export { numeroDelDia }

export const INTENTOS = 6
export const ENLACE = 'pokedoc.es/carta-del-dia'

function utc(dia) {
  const [y, m, d] = String(dia).split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export function azarDelDia(dia, sal = 0) {
  let a = (utc(dia) / 86400000 + sal * 7919) >>> 0
  a = (a + 0x6d2b79f5) >>> 0
  let t = a
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function indiceDelDia(dia, total) {
  if (!total || total < 1) return 0
  return Math.floor(azarDelDia(dia) * total) % total
}

export const DESENFOQUES = [28, 20, 14, 10, 7, 5]

export function claveDeNombre(nombre) {
  return String(nombre || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

// La misma cuenta que retos_tipo_clave y retos_rareza_clave (1743): hay cartas con el tipo y la rareza en español.
const TIPO_CLAVE = {
  planta: 'grass', fuego: 'fire', agua: 'water', rayo: 'lightning', eléctrico: 'lightning', psíquico: 'psychic', psíquica: 'psychic',
  lucha: 'fighting', oscura: 'darkness', oscuro: 'darkness', oscuridad: 'darkness', metálica: 'metal', metálico: 'metal', acero: 'metal',
  hada: 'fairy', dragón: 'dragon', incolora: 'colorless', incoloro: 'colorless',
}
const RAREZA_CLAVE = { none: '', ninguno: '', común: 'common', 'poco común': 'uncommon', infrecuente: 'uncommon', rara: 'rare' }
const clave = (tabla, v) => { const t = String(v || '').toLowerCase(); return tabla[t] ?? t }
const palabras = (t) => t.split(' ').sort().join(' ')

const rarezaDe = (c) => clave(RAREZA_CLAVE, c?.rarity_en || c?.rarity)
const tipoDe = (c) => clave(TIPO_CLAVE, Array.isArray(c?.types) ? c.types[0] : c?.types)
const eraDe = (c) => String(c?.tcg_sets?.serie_id || c?.serie_id || '').toLowerCase()

export function compararIntento(intento, respuesta) {
  return {
    nombre: claveDeNombre(intento?.name) === claveDeNombre(respuesta?.name),
    era: Boolean(eraDe(intento)) && eraDe(intento) === eraDe(respuesta),
    tipo: Boolean(tipoDe(intento)) && tipoDe(intento) === tipoDe(respuesta),
    rareza: Boolean(rarezaDe(intento)) && palabras(rarezaDe(intento)) === palabras(rarezaDe(respuesta)),
  }
}

export const ORDEN_CASILLAS = ['nombre', 'era', 'tipo', 'rareza']

export function filaEmoji(comparacion) {
  const estado = (v) => (v === true || v === 'si' || v?.estado === 'si' ? 'si' : v === 'casi' || v?.estado === 'casi' ? 'casi' : 'no')
  if (estado(comparacion?.nombre) === 'si') return '🟩🟩🟩🟩'
  return ORDEN_CASILLAS.map((k) => ({ si: '🟩', casi: '🟨', no: '🟥' })[estado(comparacion?.[k])]).join('')
}

export function rangoDeRareza(texto) {
  const r = String(texto || '').toLowerCase()
  if (!r) return null
  if (/mega hyper/.test(r)) return 8
  if (/special illustration|hyper|rainbow|secret|shining|star|legend|gold/.test(r)) return 7
  if (/ultra|illustration|shiny|radiant|amazing|full art|character|trainer gallery/.test(r)) return 6
  if (/double|\bex\b|\bgx\b|\bv\b|vmax|vstar|prime|lv\.?x|break|ace/.test(r)) return 5
  if (/holo/.test(r)) return 4
  if (/uncommon/.test(r)) return 2
  if (/common/.test(r)) return 1
  if (/rare|promo/.test(r)) return 3
  return null
}

const fechaDe = (c) => String(c?.tcg_sets?.release_date || c?.release_date || '').slice(0, 10)
const diasEntre = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 86400000)

const numeroLimpio = (n) => String(n ?? '').trim().toLowerCase().replace(/^0+(?=\d)/, '')
export function esLaMismaCarta(a, b) {
  if (!a || !b) return false
  if (a.id && a.id === b.id) return true
  return Boolean(a.set_id) && a.set_id === b.set_id && numeroLimpio(a.local_id) === numeroLimpio(b.local_id) && claveDeNombre(a.name) === claveDeNombre(b.name)
}

export function compararDetallado(intento, respuesta, { familia = () => false } = {}) {
  const mismoNombre = claveDeNombre(intento?.name) === claveDeNombre(respuesta?.name)
  const nombre = esLaMismaCarta(intento, respuesta)
    ? 'si'
    : mismoNombre || familia(intento?.dex_ids, respuesta?.dex_ids) ? 'casi' : 'no'
  const fi = fechaDe(intento)
  const fr = fechaDe(respuesta)
  const mismaEra = Boolean(eraDe(intento)) && eraDe(intento) === eraDe(respuesta)
  const era = {
    estado: mismaEra ? 'si' : fi && fr && diasEntre(fi, fr) <= 365 ? 'casi' : 'no',
    flecha: !mismaEra && fi && fr && fi !== fr ? (fr > fi ? 'nueva' : 'antigua') : null,
  }
  const tipo = { estado: Boolean(tipoDe(intento)) && tipoDe(intento) === tipoDe(respuesta) ? 'si' : 'no', flecha: null }
  const ri = rangoDeRareza(rarezaDe(intento))
  const rr = rangoDeRareza(rarezaDe(respuesta))
  const mismaRareza = Boolean(rarezaDe(intento)) && palabras(rarezaDe(intento)) === palabras(rarezaDe(respuesta))
  const rareza = {
    estado: mismaRareza ? 'si' : ri != null && rr != null && Math.abs(ri - rr) === 1 ? 'casi' : 'no',
    flecha: !mismaRareza && ri != null && rr != null && ri !== rr ? (rr > ri ? 'rara' : 'comun') : null,
  }
  return { nombre: { estado: nombre, flecha: null, ...(nombre === 'casi' && mismoNombre ? { motivo: 'impresion' } : {}) }, era, tipo, rareza }
}

// De las casillas detalladas a las de antes (para lo que aún las espera).
export const comoBooleanas = (d) => Object.fromEntries(ORDEN_CASILLAS.map((k) => [k, d?.[k]?.estado === 'si']))

// Las pistas, en el orden en que se abren: una por fallo, y nunca de algo que ya has acertado (1743; la
// misma cuenta que retos_vista). Las que se abren tras esos intentos, en su orden.
export const PISTAS = ['era', 'tipo', 'rareza', 'ilustrador', 'inicial']
export function pistasAbiertas(intentos = []) {
  const sabe = new Set()
  const abiertas = []
  for (const it of intentos) {
    for (const k of ['era', 'tipo', 'rareza']) if (it?.det?.[k]?.estado === 'si') sabe.add(k)
    const k = PISTAS.find((x) => !sabe.has(x) && !abiertas.includes(x))
    if (k) abiertas.push(k)
  }
  return abiertas
}

export function textoParaCompartir({ dia, comparaciones, acertada, rachaDias = 0 }) {
  const n = comparaciones.length
  const lineas = [
    cabeceraDeReto({ dia, nombre: NOMBRE_CORTO.carta, cuenta: acertada ? `${n}/${INTENTOS}` : `X/${INTENTOS}` }),
    ...comparaciones.map(filaEmoji),
  ]
  if (rachaDias >= 2) lineas.push(`🔥 ${rachaDias} días seguidos`)
  lineas.push(ENLACE)
  return lineas.join('\n')
}

export function rachaDeDias(diasAcertados, hoy) {
  const hay = new Set(diasAcertados || [])
  let n = 0
  let d = hoy
  while (hay.has(d)) {
    n++
    d = new Date(utc(d) - 86400000).toISOString().slice(0, 10)
  }
  return n
}
