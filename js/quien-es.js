import { numeroDelDia, cabeceraDeReto, NOMBRE_CORTO } from './reto-compartir.js'
import { azarDelDia } from './carta-del-dia.js'
import { cadenaDe } from './familias-pokemon.js'

export { numeroDelDia }

export const INTENTOS = 3
export const OPCIONES = 4
export const TOTAL_POKEDEX = 1025
export const ENLACE = 'pokedoc.es/quien-es'
// Una sal propia para no sacar los mismos números que los otros retos.
const SAL = 7001

export function pokemonDelDia(dia, secreto = 0) {
  return 1 + (Math.floor(azarDelDia(dia, SAL + secreto) * TOTAL_POKEDEX) % TOTAL_POKEDEX)
}

export function opcionesDelDia(dia, secreto = 0) {
  const buena = pokemonDelDia(dia, secreto)
  const elegidas = [buena]
  const familias = new Set([cadenaDe(buena)])
  let sal = SAL + secreto + 1
  while (elegidas.length < OPCIONES && sal < SAL + secreto + 400) {
    const dex = 1 + (Math.floor(azarDelDia(dia, sal) * TOTAL_POKEDEX) % TOTAL_POKEDEX)
    sal++
    if (elegidas.includes(dex) || familias.has(cadenaDe(dex))) continue
    elegidas.push(dex)
    familias.add(cadenaDe(dex))
  }
  // El sitio de la buena entre las cuatro, también por la fecha.
  const sitio = Math.floor(azarDelDia(dia, SAL + secreto + 500) * elegidas.length) % elegidas.length
  const [b, ...resto] = elegidas
  resto.splice(sitio, 0, b)
  return resto
}

const ARTE = 'sprites/pokemon/other/official-artwork'
export function urlsDelDibujo(dex) {
  return [
    `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/${ARTE}/${dex}.png`,
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/${ARTE}/${dex}.png`,
  ]
}

export function textoParaCompartir({ dia, fallos = [], acertada }) {
  const filas = [...fallos.map(() => '🟥'), ...(acertada ? ['🟩'] : [])].join('')
  return [cabeceraDeReto({ dia, nombre: NOMBRE_CORTO.silueta, cuenta: acertada ? `${fallos.length + 1}/${INTENTOS}` : `X/${INTENTOS}` }), filas, ENLACE].join('\n')
}
