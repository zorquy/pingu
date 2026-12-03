export const DIA_UNO = '2026-08-01'

export const ENLACE = 'pokedoc.es/reto'

const MEDALLA = { oro: '🥇', plata: '🥈', bronce: '🥉' }

export const NOMBRE_CORTO = { reto: 'El reto', carta: '¿Qué carta es?', caro: 'Más caro o barato', silueta: '¿Quién es?', ordena: 'Ordena por precio', expansion: '¿Qué expansión?', parejas: 'Parejas' }

export function cabeceraDeReto({ dia, nombre, cuenta, extra = '' }) {
  return `PokeDoc #${numeroDelDia(dia)} · ${nombre} · ${cuenta}${extra ? ` ${extra}` : ''}`
}

function diasDesde(desde, hasta) {
  const a = Date.UTC(...desde.split('-').map(Number).map((n, i) => (i === 1 ? n - 1 : n)))
  const b = Date.UTC(...hasta.split('-').map(Number).map((n, i) => (i === 1 ? n - 1 : n)))
  return Math.round((b - a) / 86400000)
}

// El número del reto de un día (ISO, UTC: el mismo que guarda la base).
export function numeroDelDia(dia) {
  return diasDesde(DIA_UNO, dia) + 1
}

export function tiraEmoji(tira) {
  return (tira || []).map((ok) => (ok ? '🟩' : '🟥')).join('')
}

export function rachaDeDias(diasJugados, hoy) {
  const hay = new Set(diasJugados || [])
  let n = 0
  let d = hoy
  while (hay.has(d)) {
    n++
    const [y, m, dd] = d.split('-').map(Number)
    d = new Date(Date.UTC(y, m - 1, dd - 1)).toISOString().slice(0, 10)
  }
  return n
}

export function textoParaCompartir({ dia, tira, correct, total, medal, rachaDias = 0 }) {
  const lineas = [
    cabeceraDeReto({ dia, nombre: NOMBRE_CORTO.reto, cuenta: `${correct}/${total}`, extra: MEDALLA[medal] || '🎯' }),
    tiraEmoji(tira),
  ]
  if (rachaDias >= 2) lineas.push(`🔥 ${rachaDias} días seguidos`)
  lineas.push(ENLACE)
  return lineas.join('\n')
}
