import { dexesDeNombre } from './torneos/arquetipos.js'
import { dexExacto, BASE_DE_FORMA, POKEMON_POR_DEX } from './torneos/sprites-pokemon.js'

export function limpiarNombreDeCarta(nombre) {
  return String(nombre ?? '')
    .replace(/&/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((palabra) => {
      if (!palabra.includes('-')) return palabra
      // La entera manda: si ES una especie, no se toca.
      if (dexExacto(palabra)) return palabra
      const antes = palabra.slice(0, palabra.lastIndexOf('-'))
      return antes && dexExacto(antes) ? antes : palabra
    })
    .join(' ')
}

export function especiesDeCarta(nombre) {
  const dexes = dexesDeNombre(limpiarNombreDeCarta(nombre))
  const bases = dexes.map((d) => BASE_DE_FORMA.get(d) ?? d).filter((d) => d >= 1 && d <= 1025)
  return [...new Set(bases)].sort((a, b) => a - b)
}

export function especiesPorNombres(...nombres) {
  for (const n of nombres) {
    if (!n) continue
    const dexes = especiesDeCarta(n)
    if (dexes.length) return dexes
  }
  return []
}

// El nombre de una especie por su número, para pintarla.
export function especiePorDex(dex) {
  const n = Number(dex)
  return n >= 1 && n <= POKEMON_POR_DEX.length ? POKEMON_POR_DEX[n - 1] : null
}

export { POKEMON_POR_DEX }
