import { numeroDelDia, cabeceraDeReto, NOMBRE_CORTO, tiraEmoji } from './reto-compartir.js'
import { azarDelDia } from './carta-del-dia.js'
import { PAREJAS, xpDeMovimientos } from './retos-xp.js'

export { numeroDelDia, PAREJAS, xpDeMovimientos }

export const ENLACE = 'pokedoc.es/parejas'
const SAL = 15000

export const xpQueQueda = (movimientos, hechas) => xpDeMovimientos((Number(movimientos) || 0) + (PAREJAS - (Number(hechas) || 0)))

export function mesaDelDia(dia, n = PAREJAS) {
  const mesa = Array.from({ length: n * 2 }, (_, i) => i % n)
  for (let i = mesa.length - 1; i > 0; i--) {
    const j = Math.floor(azarDelDia(dia, SAL + i) * (i + 1)) % (i + 1)
    ;[mesa[i], mesa[j]] = [mesa[j], mesa[i]]
  }
  return mesa
}

export function mover(estado, a, b, mesa) {
  const pareja = a !== b && mesa[a] === mesa[b]
  const hechas = pareja && !estado.hechas.includes(mesa[a]) ? [...estado.hechas, mesa[a]] : estado.hechas
  return { estado: { ...estado, movimientos: estado.movimientos + 1, hechas, tira: [...(estado.tira || []), pareja] }, pareja }
}

export const acabada = (estado, n = PAREJAS) => (estado?.hechas?.length || 0) >= n

export function textoParaCompartir({ dia, movimientos, tira = [] }) {
  return [cabeceraDeReto({ dia, nombre: NOMBRE_CORTO.parejas, cuenta: `${movimientos} movimientos` }), tiraEmoji(tira), ENLACE].join('\n')
}
