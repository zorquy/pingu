import { eraDeSet } from '../catalogo-series.js'
const ES_PROMO = /\bpromos?\b/i

export function esPromoDeEra(set) {
  return ES_PROMO.test(`${set?.name || ''} ${set?.name_en || ''}`)
}

function cuando(set) {
  const d = Date.parse(set?.release_date || '')
  return Number.isNaN(d) ? -Infinity : d
}

const porFecha = (a, b) => cuando(b) - cuando(a)

export function erasDeEstanteria(sets, eras = null, { vacias = false } = {}) {
  const porEra = new Map()
  const nueva = (clave, s) => {
    const aMano = eras?.get?.(clave) || null
    return {
      id: clave,
      titulo: aMano?.nombre || (s && eraDeSet(s)) || clave || 'Sin serie',
      suya: !!aMano,
      orden: Number.isFinite(Number(aMano?.orden)) ? Number(aMano.orden) : null,
      grupo: aMano?.grupo || null,
      sets: [],
    }
  }
  for (const s of sets) {
    const clave = s.serie_id || ''
    if (!porEra.has(clave)) porEra.set(clave, nueva(clave, s))
    porEra.get(clave).sets.push(s)
  }
  if (vacias && eras?.forEach) eras.forEach((_, clave) => { if (!porEra.has(clave)) porEra.set(clave, nueva(clave, null)) })
  const listaDeEras = [...porEra.values()]
  for (const e of listaDeEras) {
    const conLogo = e.sets.filter((s) => typeof s.logo_serie_tcggo === 'string' && /^https:\/\//.test(s.logo_serie_tcggo))
    e.logo = conLogo.length ? conLogo.reduce((a, b) => (cuando(b) > cuando(a) ? b : a)).logo_serie_tcggo : null
  }
  for (const e of listaDeEras) {
    e.sets.sort((a, b) => {
      const oa = Number.isFinite(Number(a.orden)) ? Number(a.orden) : null
      const ob = Number.isFinite(Number(b.orden)) ? Number(b.orden) : null
      if (oa !== null && ob !== null && oa !== ob) return oa - ob
      if (oa !== null && ob === null) return -1
      if (oa === null && ob !== null) return 1
      return (esPromoDeEra(a) ? 1 : 0) - (esPromoDeEra(b) ? 1 : 0) || porFecha(a, b)
    })
  }
  const masNuevo = (sets) => (sets.length ? Math.max(...sets.map(cuando)) : -Infinity)
  listaDeEras.sort((a, b) => {
    // Las que tenían grupo (904) siguen al fondo hasta que se coloquen.
    if (!!a.grupo !== !!b.grupo) return a.grupo ? 1 : -1
    if (a.orden !== null && b.orden !== null && a.orden !== b.orden) return a.orden - b.orden
    if (a.orden !== null && b.orden === null) return -1
    if (a.orden === null && b.orden !== null) return 1
    const na = masNuevo(a.sets)
    const nb = masNuevo(b.sets)
    if (Number.isFinite(na) && Number.isFinite(nb)) return nb - na
    if (Number.isFinite(na)) return -1
    if (Number.isFinite(nb)) return 1
    return String(a.id).localeCompare(String(b.id))
  })
  return listaDeEras
}

export function gruposDeEstanteria(sets, favoritos = new Set(), eras = null) {
  const grupos = []
  const favs = sets.filter((s) => favoritos.has(s.id)).sort(porFecha)
  if (favs.length) grupos.push({ id: 'favoritos', titulo: 'Tus favoritas', sets: favs })
  grupos.push(...erasDeEstanteria(sets.filter((s) => !favoritos.has(s.id)), eras))
  return grupos
}
