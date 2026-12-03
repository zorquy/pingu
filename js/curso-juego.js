import { PRACTICE_TYPES, esPractica } from './guia-contenido.js'
export { PRACTICE_TYPES, esPractica }

export const PUNTOS_BASE = 10

export const PUNTOS_REPESCA = 3

// Terminar sin fallar ni una.
export const BONUS_PERFECTO = 100

export function multiplicadorDe(racha) {
  if (racha >= 5) return 3
  if (racha >= 3) return 2
  return 1
}

// `racha` es la racha ANTES de contar este acierto.
export function puntosPor(racha) {
  return PUNTOS_BASE * multiplicadorDe(racha)
}

export const MEDALLAS = {
  oro: { nombre: 'Oro', minimo: 1 },
  plata: { nombre: 'Plata', minimo: 0.8 },
  bronce: { nombre: 'Bronce', minimo: 0.5 },
}

export function medallaDe(aciertos, total) {
  if (!total || total <= 0) return null
  const ratio = aciertos / total
  if (ratio >= MEDALLAS.oro.minimo) return 'oro'
  if (ratio >= MEDALLAS.plata.minimo) return 'plata'
  if (ratio >= MEDALLAS.bronce.minimo) return 'bronce'
  return null
}

export const XP_POR_MEDALLA = { bronce: 0, plata: 10, oro: 25 }

export function xpPorMejoraDeMedalla(anterior, nueva) {
  const antes = XP_POR_MEDALLA[anterior] || 0
  const ahora = XP_POR_MEDALLA[nueva] || 0
  return Math.max(0, ahora - antes)
}

const PREFIJO = {
  quiz: 'q',
  truefalse: 'v',
  fillblank: 'h',
  match: 'p',
  order: 'o',
  cartaquiz: 'c',
  zonas: 'z',
  ordenprecio: 'e',
  clasifica: 'k',
  intruso: 'n',
  desliza: 'd',
  memoria: 'y',
  escribe: 'w',
  diferencias: 'g',
}

export function normaliza(texto) {
  return String(texto || '').replace(/\s+/g, ' ').trim().toLowerCase()
}

function hash32(texto) {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

function enunciadoDe(block) {
  switch (block.type) {
    case 'quiz':
      return block.question
    case 'truefalse':
      return block.statement
    case 'fillblank':
      return `${block.before || ''}|${block.after || ''}`
    case 'match':
      return `${block.title || ''}|${(block.pairs || []).map((p) => p.left).join(',')}`
    case 'order':
      return `${block.title || ''}|${(block.items || []).join(',')}`
    case 'cartaquiz':
      return `${block.question || ''}|${(block.cards || []).map((c) => c.id).join(',')}`
    case 'zonas':
      return `${block.question || ''}|${block.image_url || ''}`
    case 'ordenprecio':
      return (block.cards || []).map((c) => c.id).join(',')
    case 'clasifica':
      return `${block.title || ''}|${(block.buckets || []).join(',')}`
    case 'intruso':
      return `${block.question || ''}|${(block.card_ids || []).join(',')}`
    case 'desliza':
      return `${block.title || ''}|${(block.afirmaciones || []).map((a) => a.text).join(',')}`
    case 'memoria':
      return `${block.title || ''}|${(block.card_ids || []).join(',')}`
    case 'escribe':
      return block.question
    case 'diferencias':
      return `${block.question || ''}|${block.image_url || ''}`
    default:
      return JSON.stringify(block)
  }
}

export function claveDePregunta(block) {
  if (!block || !block.type) return null
  const prefijo = PREFIJO[block.type] || 'x'
  return prefijo + hash32(normaliza(enunciadoDe(block))).toString(36)
}

export function nuevaPartida(totalPreguntas) {
  return {
    puntos: 0,
    racha: 0,
    mejorRacha: 0,
    aciertos: 0,
    total: totalPreguntas,
    respondidas: new Set(),
    tira: [],
  }
}

export function anotarRespuesta(partida, { clave, acierto, esRepesca = false }) {
  if (esRepesca) {
    const ganados = acierto ? PUNTOS_REPESCA : 0
    partida.puntos += ganados
    return ganados
  }

  if (clave && partida.respondidas.has(clave)) return 0
  if (clave) partida.respondidas.add(clave)
  partida.tira.push(Boolean(acierto))

  if (!acierto) {
    partida.racha = 0
    return 0
  }

  const ganados = puntosPor(partida.racha)
  partida.puntos += ganados
  partida.racha += 1
  partida.aciertos += 1
  if (partida.racha > partida.mejorRacha) partida.mejorRacha = partida.racha
  return ganados
}

export function cerrarPartida(partida) {
  const perfecto = partida.total > 0 && partida.aciertos === partida.total
  if (perfecto) partida.puntos += BONUS_PERFECTO
  return {
    score: partida.puntos,
    correct: partida.aciertos,
    total: partida.total,
    medal: medallaDe(partida.aciertos, partida.total),
    perfecto,
    mejorRacha: partida.mejorRacha,
    tira: partida.tira.slice(),
  }
}
