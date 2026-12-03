
const esEnergia = (n) => /^energ[ií]a\b|\benergy$/i.test(String(n || ''))

function tipoDe(nombre, enJuego, carta) {
  if (enJuego.has(nombre)) return 'pokemon'
  const cat = String(carta?.category || '').toLowerCase()
  if (/pok[eé]mon/.test(cat)) return 'pokemon'
  if (/energ/.test(cat) || esEnergia(nombre)) return 'energia'
  return 'entrenador'
}

export function cartasVistas(fotos, cartaDe = () => null) {
  const orden = fotos?.[0]?.orden || []
  const max = Object.fromEntries(orden.map((n) => [n, new Map()]))
  const pokemon = Object.fromEntries(orden.map((n) => [n, new Set()]))
  for (const s of fotos || []) {
    for (const n of orden) {
      const p = s.jugadores[n]
      if (!p) continue
      const ahora = new Map()
      const suma = (c) => c && c !== '?' && ahora.set(c, (ahora.get(c) || 0) + 1)
      for (const slot of [p.activo, ...p.banca].filter(Boolean)) {
        for (const c of slot.cartas) {
          suma(c)
          pokemon[n].add(c)
        }
        slot.energias.forEach(suma)
        suma(slot.herramienta)
      }
      p.descarte.forEach(suma)
      p.manoConocida.slice(0, p.mano).forEach(suma)
      if (s.foco?.tipo === 'mostrar' && s.foco.jugador === n) (s.foco.cartas || []).forEach(suma)
      if (s.estadio?.dueno === n) suma(s.estadio.carta)
      for (const [c, k] of ahora) if (k > (max[n].get(c) || 0)) max[n].set(c, k)
    }
  }
  const PESO = { pokemon: 0, entrenador: 1, energia: 2 }
  const fuera = {}
  for (const n of orden) {
    fuera[n] = [...max[n].entries()]
      .map(([nombre, copias]) => ({ nombre, copias: Math.min(copias, esEnergia(nombre) ? 60 : 4), tipo: tipoDe(nombre, pokemon[n], cartaDe(nombre)) }))
      .sort((a, b) => PESO[a.tipo] - PESO[b.tipo] || b.copias - a.copias || a.nombre.localeCompare(b.nombre, 'es'))
  }
  return fuera
}

export function listaParaArquetipo(vistas, cartaDe = () => null, codigoDeSet = () => null) {
  const seccion = { pokemon: [], trainer: [], energy: [] }
  const DONDE = { pokemon: 'pokemon', entrenador: 'trainer', energia: 'energy' }
  for (const v of vistas || []) {
    const c = cartaDe(v.nombre)
    seccion[DONDE[v.tipo]].push({
      quantity: v.copias,
      name: c?.name || v.nombre,
      set: c ? codigoDeSet(c.set_id) || undefined : undefined,
      number: c?.local_id ? String(c.local_id).replace(/^0+(?=\d)/, '') : undefined,
    })
  }
  return seccion
}

export function entradasDelConstructor(vistas, cartaDe = () => null) {
  const porId = new Map()
  for (const v of vistas || []) {
    const c = cartaDe(v.nombre)
    if (!c?.id) continue
    const ya = porId.get(c.id)
    porId.set(c.id, { carta: c, n: Math.min(60, (ya?.n || 0) + v.copias) })
  }
  return [...porId.values()]
}

// Cuántas cartas se han visto de un mazo (de 60).
export const totalVisto = (vistas) => (vistas || []).reduce((n, v) => n + v.copias, 0)
