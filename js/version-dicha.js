// LA VERSIÓN, ESCRITA AL BUSCAR (1730): «charizard metal», «pikachu master ball», «charizard 1.ª edición».
// Solo cuenta si lo escrito tal cual no encuentra nada: «energía metal» y «poké ball» son cartas.
// `como` son las palabras; `es`, los `variante` del catálogo (varianteDeEtiqueta) que valen.
const VERSIONES = [
  { id: 'metal', como: /\bmetal(ic[ao])?\b/, es: /^metal$/ },
  { id: 'primera', como: /\b(1(\.?\s?[aªº]|st)?|primera|first)\.?\s?ed(ition|icion)?\b\.?/, es: /^(primera|1st-edition)/ },
  { id: 'shadowless', como: /\bshadowless\b|\bsin sombra\b/, es: /^shadowless/ },
  { id: 'unlimited', como: /\bunlimited\b|\bilimitada\b/, es: /^unlimited/ },
  { id: 'master-ball', como: /\bmaster ?ball\b/, es: /^master-ball/ },
  { id: 'poke-ball', como: /\bpoke ?ball\b/, es: /^poke-ball/ },
  { id: 'dusk-ball', como: /\bdusk ?ball\b/, es: /^dusk-ball/ },
  { id: 'love-ball', como: /\blove ?ball\b/, es: /^love-ball/ },
  { id: 'friend-ball', como: /\bfriend ?ball\b/, es: /^friend-ball/ },
  { id: 'quick-ball', como: /\bquick ?ball\b/, es: /^quick-ball/ },
  { id: 'reverse', como: /\breverse( holo)?\b/, es: /reverse/ },
  { id: 'cosmos-holo', como: /\bcosmos( holo)?\b/, es: /cosmos/ },
  { id: 'jumbo', como: /\bjumbo\b/, es: /^jumbo/ },
  { id: 'staff', como: /\bstaff\b/, es: /^staff/ },
  { id: 'pokemon-center', como: /\bpokemon center\b/, es: /^pokemon-center/ },
  { id: 'prerelease', como: /\bprerelease\b|\bpresentacion\b/, es: /^prerelease/ },
]

// `texto` ya pasado por `normalizeSearch`. Sin nada más que la versión no hay carta que buscar.
export function versionEnBusqueda(texto) {
  for (const { id, como } of VERSIONES) {
    if (!como.test(texto)) continue
    const resto = texto.replace(como, ' ').replace(/\s+/g, ' ').trim()
    return resto.length > 1 ? { id, resto } : null
  }
  return null
}
export const esDeVersion = (id, variante) => Boolean(VERSIONES.find((v) => v.id === id)?.es.test(variante || ''))

// Las que tienen esa versión, con sus versiones pegadas. Lo que pesa entra solo cuando se usa.
export async function cartasConVersion(cartas, id, market = 'WEST') {
  const [{ versionesDeCartas, cartasPorIds }, { pegarVersiones, variantesDeCarta }] = await Promise.all([import('./mi-coleccion/datos.js'), import('./mi-coleccion/variantes.js')])
  const sin = cartas.filter((c) => c.variants === undefined || c.rarity === undefined).map((c) => c.id)
  const [filas, llenas] = await Promise.all([versionesDeCartas(cartas.map((c) => c.id)), sin.length ? cartasPorIds(sin, market) : new Map()])
  const copias = cartas.map((c) => ({ ...c, ...(llenas.get(c.id) || {}) }))
  pegarVersiones(copias, filas)
  const si = new Set(copias.filter((c) => variantesDeCarta(c).some((v) => esDeVersion(id, v.nuestro))).map((c) => c.id))
  return cartas.filter((c) => si.has(c.id))
}
