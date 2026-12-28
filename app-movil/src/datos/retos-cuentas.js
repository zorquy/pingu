// Las cuentas de los retos que se enseñan debajo de los seis (tanda 1718), sin pantalla: así se prueban solas.
import { RETOS } from '../../../js/retos-xp.js'

// Cuánta gente acierta: en unos es sí o no; en otros, cuántas de cinco. Parejas siempre se acaba, así que no tiene.
const SI_O_NO = new Set(['carta', 'silueta', 'ordena'])
export function aciertoDe(juego, x) {
  if (!x?.jugadores || juego === 'parejas') return null
  const [a, b] = SI_O_NO.has(juego) ? [x.acertaron, x.jugadores] : [x.aciertos, x.total]
  return b ? Math.round((a / b) * 100) : null
}
export const aciertosDeHoy = (porJuego) => RETOS.map((r) => ({ ...r, por: aciertoDe(r.juego, porJuego?.[r.juego]) })).filter((r) => r.por !== null)

// Lo que se dice al acabar uno. Con dos o tres jugadores un tanto por ciento no dice nada: se calla.
export const GENTE_MINIMA = 5
export function hoyDeEseReto(juego, s) {
  const n = Number(s?.jugadores) || 0
  if (n < GENTE_MINIMA || juego === 'parejas') return null
  const clavado = SI_O_NO.has(juego) ? s.porIntentos?.[1] : s.porAciertos?.[5]
  return { texto: SI_O_NO.has(juego) ? 'Hoy, a la primera' : 'Hoy, los cinco', por: Math.round(((Number(clavado) || 0) / n) * 100) }
}

// Los últimos 28 días, de más viejo a hoy, con cuántos retos hiciste cada uno (como mucho, los seis).
export function cuatroSemanas(dias, hoy) {
  const fin = Date.parse(`${hoy}T12:00:00Z`)
  return Array.from({ length: 28 }, (_, i) => { const dia = new Date(fin - (27 - i) * 864e5).toISOString().slice(0, 10); return { dia, n: Math.min(RETOS.length, Number(dias?.[dia]) || 0) } })
}

// «A 15 XP de Marta»: lo que te separa de quien va delante. La base cuenta uno de más, que es lo que hace falta para pasarle.
export function aCuanto(tu) {
  if (!tu) return ''
  if (tu.puesto === 1 || !tu.faltan) return 'Vas en cabeza'
  const n = Math.max(0, tu.faltan - 1), quien = tu.pasarA ? tu.pasarA : 'quien va delante'
  return n ? `A ${n} XP de ${quien}` : `Empatas con ${quien}`
}

// Hoy contra ayer. Son las mismas palabras que en /retos.
export function comparadoConAyer(hoy, ayer) {
  const d = (hoy || 0) - (ayer || 0)
  if (!hoy && !ayer) return ''
  return d > 0 ? `${d} más que ayer` : d < 0 ? `${-d} menos que ayer` : 'Los mismos que ayer'
}
