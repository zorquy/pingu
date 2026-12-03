export const ANIO = 2026
export const VENTANA = { desde: [2026, 12, 15], completo: [2026, 12, 31], hasta: [2027, 1, 15] }

function hoyEnEspana(fecha) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(fecha).map((x) => [x.type, Number(x.value)]))
  return p.year * 10000 + p.month * 100 + p.day
}
const numero = ([a, m, d]) => a * 10000 + m * 100 + d

// 'antes' | 'abierto' | 'completo' | 'cerrado'
export function fase(fecha = new Date(), ventana = VENTANA) {
  const hoy = hoyEnEspana(fecha)
  if (hoy < numero(ventana.desde)) return 'antes'
  if (hoy > numero(ventana.hasta)) return 'cerrado'
  return hoy >= numero(ventana.completo) ? 'completo' : 'abierto'
}
export const seVe = (f) => f === 'abierto' || f === 'completo'
