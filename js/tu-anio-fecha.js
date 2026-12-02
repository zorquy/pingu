// CUÁNDO SE VE «TU 2026» (tanda 1517). Aparte y sin dependencias porque lo
// pregunta la portada en cada visita: el resto (js/tu-anio-puro.js) solo baja
// quien abre sus historias. PINGU, «¿lo sacamos ahora o el 31?»: el 15 de
// diciembre sale, el 31 «ya está completo» (la segunda ola, con la tarjeta de
// Nochevieja) y el 15 de enero se recoge. Fechas de ESPAÑA. La cabecera de las
// páginas pone `data-tu-anio` con las mismas fechas (generar-temporada.mjs),
// para reservar el sitio de la tarjeta de Inicio antes del primer pintado.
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
