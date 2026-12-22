
import { claveDeLinea } from './cardmarket.js'

export const LLAVE = 'pd-coleccion-local'
export const SIN_CUENTA = '00000000-0000-0000-0000-000000000000'
// A partir de cuántas la franja deja de ser un detalle y pide la cuenta.
export const AVISO_DESDE = 5
const TOPE = 999

const almacenWeb = () => (typeof localStorage !== 'undefined' ? localStorage : null)

export function leer(almacen = almacenWeb()) {
  try {
    const v = JSON.parse(almacen?.getItem(LLAVE) || '[]')
    return Array.isArray(v) ? v.filter((l) => l && l.id && l.card_id) : []
  } catch { return [] }
}

function escribir(lineas, almacen = almacenWeb()) {
  try {
    if (lineas.length) almacen?.setItem(LLAVE, JSON.stringify(lineas))
    else almacen?.removeItem(LLAVE)
    return true
  } catch { return false }
}

export const hayLocales = (almacen = almacenWeb()) => leer(almacen).length > 0

const clave = (l) => `${l.market || 'WEST'}|${claveDeLinea(l)}`

export function lineasDe(mercado = null, almacen = almacenWeb()) {
  const todas = leer(almacen)
  return (mercado ? todas.filter((l) => (l.market || 'WEST') === mercado) : todas).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
}

export const lineasDeCarta = (cardId, almacen = almacenWeb()) => leer(almacen).filter((l) => l.card_id === cardId)

let contador = 0
const idNueva = () => `local-${Date.now().toString(36)}-${(contador++).toString(36)}`

export function anadir(linea, mercado = 'WEST', { almacen = almacenWeb(), ahora = new Date() } = {}) {
  const todas = leer(almacen)
  const nueva = { cantidad: 1, ...linea, market: linea.market || mercado }
  const igual = todas.find((l) => clave(l) === clave(nueva))
  let puesta
  if (igual) {
    igual.cantidad = Math.min(TOPE, (Number(igual.cantidad) || 0) + (Number(nueva.cantidad) || 1))
    igual.updated_at = ahora.toISOString()
    puesta = igual
  } else {
    puesta = { ...nueva, id: idNueva(), user_id: SIN_CUENTA, cambio: 0, created_at: ahora.toISOString(), updated_at: ahora.toISOString() }
    todas.push(puesta)
  }
  if (!escribir(todas, almacen)) throw new Error('Este navegador no deja guardar nada. Crea tu cuenta para apuntar tus cartas.')
  return { ...puesta }
}

// Sacar UNA copia de una línea a la suya (1599, «una en raw y otra en PSA»): sin
// juntarla con la igual, que es lo que haría `anadir`.
export function separar(id, { almacen = almacenWeb(), ahora = new Date() } = {}) {
  const todas = leer(almacen)
  const l = todas.find((x) => x.id === id)
  if (!l || (Number(l.cantidad) || 0) < 2) return null
  l.cantidad = Number(l.cantidad) - 1
  l.cambio = Math.min(Number(l.cambio) || 0, l.cantidad)
  l.updated_at = ahora.toISOString()
  const nueva = { ...l, id: idNueva(), cantidad: 1, cambio: 0, created_at: ahora.toISOString(), updated_at: ahora.toISOString() }
  todas.push(nueva)
  if (!escribir(todas, almacen)) throw new Error('Este navegador no deja guardar nada. Crea tu cuenta para apuntar tus cartas.')
  return { queda: { ...l }, nueva: { ...nueva } }
}

export function actualizar(id, cambios, { almacen = almacenWeb(), ahora = new Date() } = {}) {
  const todas = leer(almacen)
  const l = todas.find((x) => x.id === id)
  if (!l) throw new Error('Esa carta ya no está en este navegador.')
  for (const [k, v] of Object.entries(cambios || {})) if (v !== undefined && k !== 'id' && k !== 'user_id') l[k] = v
  l.updated_at = ahora.toISOString()
  escribir(todas, almacen)
  return { ...l }
}

export function borrar(id, almacen = almacenWeb()) {
  const todas = leer(almacen)
  const quedan = todas.filter((l) => l.id !== id)
  if (quedan.length === todas.length) throw new Error('Esa carta ya no está en este navegador.')
  escribir(quedan, almacen)
}

export const vaciar = (almacen = almacenWeb()) => escribir([], almacen)

export const copiasDe = (lineas) => (lineas || []).reduce((n, l) => n + (Number(l.cantidad) || 0), 0)

export function paraSubir(lineas) {
  const porMercado = new Map()
  for (const l of lineas || []) {
    const { id, user_id: _u, created_at: _c, updated_at: _a, cambio: _x, ...resto } = l
    const m = resto.market || 'WEST'
    if (!porMercado.has(m)) porMercado.set(m, [])
    porMercado.get(m).push(resto)
  }
  return porMercado
}

export function franjaDe(lineas, valor = null) {
  const n = copiasDe(lineas)
  if (!n) return null
  const euros = Number.isFinite(valor) && valor > 0 ? `${valor.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €` : null
  const cuenta = `${n} ${n === 1 ? 'carta' : 'cartas'}`
  // En la app no hay navegador que valga (1627).
  const donde = globalThis.Capacitor?.isNativePlatform?.() ? 'móvil' : 'navegador'
  return {
    fuerte: n >= AVISO_DESDE,
    titulo: `Llevas ${cuenta}${euros ? ` · ${euros}` : ''}`,
    texto: n >= AVISO_DESDE ? `Están en este ${donde}. Con cuenta, en todos tus dispositivos y no se pierden.` : `Guardadas en este ${donde}.`,
    boton: n >= AVISO_DESDE ? 'Crear cuenta para no perderlas' : 'Crear cuenta',
  }
}
