import { getSession } from './app.js'

const SECCIONES = ['pokemon', 'trainer', 'energy']

export function lineasDeLista(lista) {
  return SECCIONES.flatMap((s) =>
    (lista?.[s] || [])
      .map((l) => {
        const n = Number(l.quantity ?? l.count) || 0
        return { n, nombre: String(l.name || ''), set: String(l.set || '').toUpperCase() || null, numero: l.number != null ? String(l.number) : null, original: `${n} ${l.name || ''} ${l.set || ''} ${l.number || ''}`.trim() }
      })
      .filter((l) => l.n > 0 && (l.nombre || (l.set && l.numero)))
  )
}

// La portada: el Pokémon del que más copias hay, como hace el constructor.
function portadaDe(cartas) {
  const pokemon = cartas.filter((c) => /^pok/i.test(String(c.carta.category || '')))
  const mejor = [...(pokemon.length ? pokemon : cartas)].sort((a, b) => b.n - a.n)[0]
  return mejor?.carta.id || null
}

export async function guardarListaEnMisMazos({ lista, nombre }) {
  const sesion = await getSession()
  if (!sesion) return { entrar: true }
  const { resolverLineas, guardarMazo } = await import('./constructor/datos.js')
  const lineas = lineasDeLista(lista)
  if (!lineas.length) throw new Error('Esta lista no tiene cartas que guardar.')
  const { resueltas, sinResolver } = await resolverLineas(lineas)
  if (!resueltas.length) throw new Error('No he encontrado ninguna carta de esta lista en el catálogo.')
  const cartas = resueltas.map((r) => ({ carta: r.carta, n: r.linea.n }))
  const mazo = await guardarMazo({
    name: String(nombre || 'Mazo guardado').slice(0, 80),
    format: 'standard',
    cards: cartas.map((c) => ({ id: c.carta.id, n: c.n })),
    cover_card: portadaDe(cartas),
    is_public: false,
  })
  return { mazo, faltan: sinResolver.reduce((s, l) => s + l.n, 0) }
}

// El enlace para entrar y volver aquí mismo.
export function enlaceParaEntrar() {
  return `/auth.html?volver=${encodeURIComponent(location.pathname + location.search)}`
}
