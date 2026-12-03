import { nombreDeCarta } from '../catalogo-series.js'

export function textoDeLoQueFalta(faltan, { nombreDelSet, codigo, total, filtrando } = {}) {
  if (!faltan?.length) return ''
  const donde = `${nombreDelSet || 'esta colección'}${codigo ? ` (${codigo})` : ''}`
  const cuantas = faltan.length
  const cabecera = filtrando
    ? `Me faltan ${cuantas} de las que estoy mirando de ${donde} — tengo filtros puestos, así que no es la lista entera:`
    : total
      ? `Me faltan ${cuantas} de las ${total} de ${donde}:`
      : `Me faltan ${cuantas} de ${donde}:`
  return `${cabecera}\n${faltan.map(lineaDeCarta).join('\n')}`
}

function lineaDeCarta(c) {
  const numero = c.local_id ? String(c.local_id) : '—'
  const nombre = nombreDeCarta(c) || 'Carta'
  const version = c.__variante?.nombre ? ` (${c.__variante.nombre})` : ''
  return `${numero} · ${nombre}${version}`
}
