
export const ORDENES = [
  { id: 'numero', nombre: 'Por número' },
  { id: 'nombre', nombre: 'Por nombre' },
  { id: 'rareza', nombre: 'Las más raras primero' },
  { id: 'falta', nombre: 'Lo que te falta primero' },
]

export const ORDENES_DEX = [
  { id: 'numero', nombre: 'Número', natural: 'asc', frases: { asc: 'Del 1 al último', desc: 'Del último al 1' }, corto: { asc: 'Número', desc: 'Número' } },
  { id: 'precio', nombre: 'Precio', natural: 'desc', frases: { desc: 'Más caras primero', asc: 'Más baratas primero' }, corto: { desc: 'Más caras', asc: 'Más baratas' } },
  { id: 'rareza', nombre: 'Rareza', natural: 'desc', frases: { desc: 'Las más raras primero', asc: 'Las más comunes primero' }, corto: { desc: 'Más raras', asc: 'Más comunes' } },
  { id: 'nombre', nombre: 'Nombre', natural: 'asc', frases: { asc: 'De la A a la Z', desc: 'De la Z a la A' }, corto: { asc: 'Nombre', desc: 'Nombre' } },
  { id: 'copias', nombre: 'Copias que tengo', natural: 'desc', frases: { desc: 'Las que más tienes', asc: 'Las que menos tienes' }, corto: { desc: 'Más copias', asc: 'Menos copias' } },
  { id: 'falta', nombre: 'Lo que te falta', natural: 'asc', frases: { asc: 'Lo que te falta primero', desc: 'Lo que tienes primero' }, corto: { asc: 'Faltan primero', desc: 'Tengo primero' } },
  { id: 'tipo', nombre: 'Tipo de energía', natural: 'asc', frases: { asc: 'Planta, Fuego, Agua…', desc: 'Al revés' }, corto: { asc: 'Tipo', desc: 'Tipo' } },
  { id: 'dex', nombre: 'Nº de Pokédex', natural: 'asc', frases: { asc: 'Del 1 en adelante', desc: 'Del último al 1' }, corto: { asc: 'Pokédex', desc: 'Pokédex' } },
  { id: 'ilustrador', nombre: 'Ilustrador', natural: 'asc', frases: { asc: 'De la A a la Z', desc: 'De la Z a la A' }, corto: { asc: 'Ilustrador', desc: 'Ilustrador' } },
]
export const ordenDex = (id) => ORDENES_DEX.find((o) => o.id === id) || ORDENES_DEX[0]
export const sentidoDe = (id, sentido) => (sentido === 'asc' || sentido === 'desc' ? sentido : ordenDex(id).natural)

// El orden de las energías, el de la Pokédex y el de los juegos.
const ORDEN_DE_TIPOS = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Dragon', 'Colorless']

function tramoDeNumero(id) {
  const s = String(id ?? '')
  if (/^\d+$/.test(s)) return 0
  if (s.includes('/')) return 2
  return 1
}
export function porNumero(a, b) {
  const na = parseInt(a.local_id, 10)
  const nb = parseInt(b.local_id, 10)
  const ea = tramoDeNumero(a.local_id)
  const eb = tramoDeNumero(b.local_id)
  return ea - eb || (ea === 0 && Number.isFinite(na) && Number.isFinite(nb) ? na - nb : 0) || String(a.local_id).localeCompare(String(b.local_id), 'es', { numeric: true })
}

import { rangoDeRareza, rangoDeCarta } from '../rareza-escala.js'
export { rangoDeRareza }

export function ordenar(cartas, orden, { tengo, nombre, precio, sentido = null } = {}) {
  const lista = [...cartas]
  const cuantas = (c) => (tengo ? Number(tengo(c.id)) || 0 : 0)
  const comoSeLlama = (c) => (nombre ? nombre(c) : c?.name || '')
  const dir = sentidoDe(orden, sentido)
  const signo = dir === ordenDex(orden).natural ? 1 : -1
  const porClave = (clave, compara) => lista.sort((a, b) => {
    const ka = clave(a)
    const kb = clave(b)
    if (ka == null && kb == null) return porNumero(a, b)
    if (ka == null) return 1
    if (kb == null) return -1
    return signo * compara(ka, kb) || porNumero(a, b)
  })
  const numeros = (x, y) => x - y
  const textos = (x, y) => String(x).localeCompare(String(y), 'es')
  if (orden === 'nombre') return porClave(comoSeLlama, textos)
  if (orden === 'rareza') return porClave(rangoDeCarta, (x, y) => y - x)
  if (orden === 'precio') return porClave((c) => (precio ? precio(c) : null), (x, y) => y - x)
  if (orden === 'copias') return porClave(cuantas, (x, y) => y - x)
  if (orden === 'falta') return porClave((c) => (cuantas(c) ? 1 : 0), numeros)
  if (orden === 'tipo') return porClave((c) => { const i = ORDEN_DE_TIPOS.indexOf(Array.isArray(c.types) ? c.types[0] : ''); return i < 0 ? null : i }, numeros)
  if (orden === 'dex') return porClave((c) => (Array.isArray(c.dex_ids) && c.dex_ids.length ? Number(c.dex_ids[0]) : null), numeros)
  if (orden === 'ilustrador') return porClave((c) => c.illustrator || null, textos)
  return signo === 1 ? lista.sort(porNumero) : lista.sort((a, b) => porNumero(b, a))
}
