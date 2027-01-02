import { tieneCJK, corregirNombreEs } from './texto.js'

export const SERIES_FUERA = ['tcgp']

// A1, A1a, A2b, B1, B2a… Una letra, dígitos, y como mucho otra letra.
export const ID_DE_POCKET = /^[AB]\d+[a-z]?$/i

export function esDelTCG(set) {
  const serie = set?.serie_id
  if (serie && SERIES_FUERA.includes(String(serie))) return false
  if (ID_DE_POCKET.test(String(set?.id ?? ''))) return false
  return true
}

export const COLECCIONES_JUNTAS = [
  { padre: '30th', prefijo: '30th' },
  { padre: 'basep', hijos: ['wp', 'miscp'] },
  // La colección de Unown va DENTRO de Unseen Forces.
  { padre: 'ex10', hijos: ['exu'] },
  // La Radiant Collection son las 25 secretas de Legendary Treasures.
  { padre: 'bw11', hijos: ['rc'] },
  // Y las «Yellow A Alternate» son promos de XY.
  { padre: 'xyp', hijos: ['xya'] },
  { padre: 'sm115', hijos: ['sma'] },

  { padre: 'swsh9tg', hijos: ['swsh9.5tg'] },
  { padre: 'swsh10tg', hijos: ['swsh10.5tg'] },
  { padre: 'swsh11tg', hijos: ['swsh11.5tg'] },
  { padre: 'swsh12tg', hijos: ['swsh12.5tg'] },
]

let padresRegistrados = new Map()

export function padresPorEpisodio(sets) {
  const porEpisodio = new Map()
  for (const s of sets || []) {
    const id = Number(s?.tcggo_id)
    if (!Number.isInteger(id) || id <= 0 || !s?.id) continue
    if (!porEpisodio.has(id)) porEpisodio.set(id, [])
    porEpisodio.get(id).push(s)
  }
  const padres = new Map()
  const tam = (s) => s.card_count_official || s.card_count_total || 0
  for (const grupo of porEpisodio.values()) {
    if (grupo.length < 2) continue
    const galeria = (s) => (esGaleria(s, grupo) ? 1 : 0)
    const [padre] = [...grupo].sort((a, b) => galeria(a) - galeria(b) || tam(b) - tam(a) || String(a.id).length - String(b.id).length || String(a.id).localeCompare(String(b.id)))
    for (const s of grupo) if (s !== padre) padres.set(String(s.id).toLowerCase(), String(padre.id).toLowerCase())
  }
  return padres
}

function esGaleria(s, grupo) {
  const id = String(s?.id || '').toLowerCase()
  if (COLECCIONES_JUNTAS.some((c) => c.hijos?.some((h) => h.toLowerCase() === id))) return true
  if (grupo.some((o) => o !== s && setsHermanos(String(o.id).toLowerCase(), [id]).length)) return true
  return /shiny vault|trainer gallery|galarian gallery|radiant collection/i.test(`${s?.name_en || ''} ${s?.name || ''}`)
}

export function setsHermanos(padre, ids) {
  const x = String(padre || '')
  if (!x) return []
  const lista = [...(ids || [])].map(String)
  const aMano = COLECCIONES_JUNTAS.find((c) => c.padre === x)?.hijos || []
  const patron = new RegExp(`^${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.5)?(tg|gg|sv)$`, 'i')
  return lista.filter((id) => id !== x && (aMano.includes(id) || patron.test(id)))
}

export function registrarEpisodios(sets) {
  padresRegistrados = padresPorEpisodio(sets)
  return padresRegistrados
}

export function padreDeColeccion(id) {
  const origen = String(id ?? '').toLowerCase()
  let x = origen
  let padre = null
  for (let vueltas = 0; vueltas < 4; vueltas++) {
    const siguiente = padreDirecto(x)
    if (!siguiente || siguiente === x) break
    if (siguiente === origen) return null
    padre = siguiente
    x = siguiente
  }
  return padre
}

function padreDirecto(x) {
  if (padresRegistrados.has(x)) return padresRegistrados.get(x)
  for (const padre of padresRegistrados.values()) if (padre === x) return null
  for (const { padre, prefijo, hijos } of COLECCIONES_JUNTAS) {
    if (x === padre) continue
    if (prefijo && x.startsWith(prefijo)) return padre
    if (hijos?.some((h) => h.toLowerCase() === x)) return padre
  }
  return null
}

// Y al revés: este set, ¿se lleva las cartas de otros?
export function prefijoDeColeccion(id) {
  const x = String(id ?? '').toLowerCase()
  return COLECCIONES_JUNTAS.find((c) => c.padre === x)?.prefijo || null
}

export function idsDeColeccion(id) {
  const x = String(id ?? '').toLowerCase()
  const suya = COLECCIONES_JUNTAS.find((c) => c.padre === x && c.hijos?.length)
  const hijos = new Set(suya ? suya.hijos.map((h) => h.toLowerCase()) : [])
  for (const [hijo] of padresRegistrados) if (padreDeColeccion(hijo) === x) hijos.add(hijo)
  for (const { padre, hijos: h } of COLECCIONES_JUNTAS) if (padre !== x && padreDeColeccion(padre) === x) for (const y of h || []) hijos.add(y.toLowerCase())
  return hijos.size ? [x, ...hijos] : []
}

export function variacionSemanal(filas) {
  const porSet = new Map()
  for (const f of filas || []) {
    if (!f?.set_id || !/^\d{4}-\d{2}-\d{2}/.test(String(f.dia))) continue
    if (!porSet.has(f.set_id)) porSet.set(f.set_id, [])
    porSet.get(f.set_id).push(f)
  }
  const fuera = new Map()
  for (const [setId, lista] of porSet) {
    lista.sort((a, b) => String(a.dia).localeCompare(String(b.dia)))
    const conValor = lista.filter((f) => typeof f.valor_cm === 'number' && f.valor_cm > 0)
    if (!conValor.length) continue
    const ahora = conValor[conValor.length - 1]
    const antes = conValor[0]
    const pct = antes !== ahora && antes.valor_cm ? Math.round(((ahora.valor_cm - antes.valor_cm) / antes.valor_cm) * 100) : null
    fuera.set(setId, { ahora: ahora.valor_cm, antes: antes !== ahora ? antes.valor_cm : null, pct, dia: String(ahora.dia).slice(0, 10) })
  }
  return fuera
}

export function reglasQueNoCasan(sets) {
  const hay = new Set((sets || []).map((s) => String(s?.id ?? '').toLowerCase()))
  if (!hay.size) return []
  const sueltas = []
  for (const serie of SERIES_QUE_SON_ERA) {
    if (!(sets || []).some((s) => esEraDeclarada(s) && esDeLaSerie(s, serie))) {
      sueltas.push(`la serie «${serie}» no tiene ningún set`)
    }
  }
  for (const { padre, hijos } of COLECCIONES_JUNTAS) {
    if (!hay.has(padre)) sueltas.push(`el padre «${padre}» no existe`)
    for (const h of hijos || []) {
      if (!hay.has(String(h).toLowerCase())) sueltas.push(`el hijo «${h}» (de «${padre}») no existe`)
    }
  }
  return sueltas
}

export function nombreDeSet(set) {
  const propio = String(set?.name || '')
  if (set?.name_en && tieneCJK(propio)) return set.name_en
  return propio || set?.name_en || ''
}

// El nombre donde no cabe entero (tanda 1765). Las nueve «Play! Pokémon Prize
// Pack Series …» empiezan igual y llevan el mismo logo: cortado por el final,
// lo único que las distingue es justo lo que no se lee.
export const nombreCortoDeSet = (set) => nombreDeSet(set).replace(/^Play! Pok[eé]mon (?=Prize Pack)/i, '')

export function nombreDeCarta(carta, { enEspanol = true } = {}) {
  const es = typeof carta?.name_es === 'string' ? corregirNombreEs(carta.name_es.trim()) : ''
  if (es && enEspanol) return es
  const propio = typeof carta?.name === 'string' ? carta.name : ''
  const en = typeof carta?.name_en === 'string' ? carta.name_en.trim() : ''
  if (en && tieneCJK(propio)) return en
  return corregirNombreEs(propio) || en || es || ''
}

export function nombresDeCartaParaBuscar(carta) {
  return [carta?.name, carta?.name_es, carta?.name_en].filter(Boolean).join(' ')
}

export const deSetVisible = (c) => !c?.tcg_sets?.oculto

export function logosDePago(set) {
  const japones = Boolean(set?.market) && set.market !== 'WEST'
  return (japones ? [set?.logo_tcggo, set?.logo_scrydex] : [set?.logo_scrydex, set?.logo_tcggo]).filter(Boolean)
}

export function eraDeSet(set) {
  const propia = String(set?.serie_name || '')
  if (set?.serie_name_en && (tieneCJK(propia) || !propia)) return set.serie_name_en
  return propia || ''
}

export function plegarHermanos(sets) {
  registrarEpisodios(sets)
  const porId = new Map(sets.map((s) => [String(s.id).toLowerCase(), s]))
  const fuera = []
  for (const s of sets) {
    const padre = padreDeColeccion(s.id)
    const suyo = padre ? porId.get(padre) : null
    if (!suyo) {
      fuera.push(s)
      continue
    }
    suyo.card_count_official = (suyo.card_count_official || 0) + (s.card_count_official || 0)
    suyo.card_count_total = (suyo.card_count_total || 0) + (s.card_count_total || 0)
  }
  return fuera
}

export const SERIES_QUE_SON_ERA = ['pop']

function esDeLaSerie(set, serie) {
  return String(set?.serie_id || '').toLowerCase() === serie
    || String(set?.serie_name || '').toLowerCase() === serie
}

export function esEraDeclarada(set) {
  const id = String(set?.serie_id || '').toLowerCase()
  const nombre = String(set?.serie_name || '').toLowerCase()
  return SERIES_QUE_SON_ERA.some((x) => x === id || x === nombre)
}

export const CARTAS_DE_UNA_EXPANSION = 100

export function esUnaEra(sets) {
  if (sets.some(esEraDeclarada)) return true
  return sets.some((s) => (s.card_count_official || s.card_count_total || 0) >= CARTAS_DE_UNA_EXPANSION)
}
