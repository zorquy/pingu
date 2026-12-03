
import { normalizeSearch } from './texto.js'

// Los seis de la propuesta, con su porqué (se pinta debajo en el PC).
export const POKEMON_CON_SENTIDO = {
  172: { nombre: 'Pichu', porque: 'el primero de su línea' },
  52: { nombre: 'Meowth', porque: 'Día de Pago' },
  132: { nombre: 'Ditto', porque: 'se hace pasar por otro' },
  201: { nombre: 'Unown', porque: 'leer lo que pone' },
  142: { nombre: 'Aerodactyl', porque: 'un fósil' },
  65: { nombre: 'Alakazam', porque: 'CI de 5.000' },
}

// Por palabras del nombre, en este orden (la primera que case gana).
const POR_PALABRAS = [
  [/\b(primeros?|empezar|principiante)/, 172],
  [/\b(comprar|vender|venta|cambiar|precio)/, 52],
  [/\b(real|falsa|falso|falsific)/, 132],
  [/\bidentific/, 201],
  [/\b(historia|curiosidad)/, 142],
  [/\b(mazo|estrategia|competitivo)/, 65],
]

export function pokemonDelTema(c) {
  const propio = Number(c?.pokemon)
  if (Number.isInteger(propio) && propio > 0) return propio
  const nombre = normalizeSearch(`${c?.name || ''} ${c?.slug || ''}`)
  for (const [re, dex] of POR_PALABRAS) if (re.test(nombre)) return dex
  return null
}

export const porqueDelPokemon = (dex) => POKEMON_CON_SENTIDO[dex] || null
