// Las mecánicas de las cartas (ex, VMAX, GX…), de la más nueva a la más antigua (1759).
// Salen del NOMBRE inglés de la carta, así que un set nuevo entra solo. La base cuenta las del
// catálogo con las mismas reglas (`tcg_mecanicas_de`, en la migración 1759): si cambia una,
// cambia la otra. Lo comprueba test-tanda-1759.mjs con las cartas de verdad.
// Sin dependencias: lo usan la web y las apps.

export const MECANICAS = [
  { id: 'mega-ex', nombre: 'Mega ex', era: 'Escarlata y Púrpura', color: '#e4572e', foto: 'https://assets.tcgdex.net/en/me/me02/125' },
  { id: 'ex', nombre: 'ex', era: 'Escarlata y Púrpura', color: '#7c5cff', foto: 'https://assets.tcgdex.net/en/sv/sv08.5/161' },
  { id: 'v', nombre: 'V', era: 'Espada y Escudo', color: '#d9364f', foto: 'https://assets.tcgdex.net/en/swsh/swsh9/154' },
  { id: 'vmax', nombre: 'VMAX', era: 'Espada y Escudo', color: '#b6308f', foto: 'https://assets.tcgdex.net/en/swsh/swsh7/215' },
  { id: 'vstar', nombre: 'VSTAR', era: 'Espada y Escudo', color: '#d59a24', foto: 'https://assets.tcgdex.net/en/swsh/swsh9/174' },
  { id: 'radiante', nombre: 'Radiante', era: 'Espada y Escudo', color: '#2b9dbb', foto: 'https://assets.tcgdex.net/en/swsh/swsh10.5/011' },
  { id: 'v-union', nombre: 'V-UNIÓN', era: 'Espada y Escudo', color: '#4b7bec', foto: 'https://assets.tcgdex.net/en/swsh/swshp/SWSH155' },
  { id: 'gx', nombre: 'GX', era: 'Sol y Luna', color: '#2f74d0', foto: 'https://assets.tcgdex.net/en/sm/sm3/150' },
  { id: 'tag-team', nombre: 'TAG TEAM', era: 'Sol y Luna', color: '#e08a1e', foto: 'https://assets.tcgdex.net/en/sm/sm9/165' },
  { id: 'ex-xy', nombre: 'EX', era: 'XY y Blanco y Negro', color: '#3a7d57', foto: 'https://assets.tcgdex.net/en/xy/xy6/104' },
  { id: 'mega-ex-xy', nombre: 'Mega EX', era: 'XY y Blanco y Negro', color: '#8a3ffc', foto: 'https://assets.tcgdex.net/en/xy/xy6/105' },
  { id: 'turbo', nombre: 'TURBO', era: 'XY y Blanco y Negro', color: '#c79a16', foto: 'https://assets.tcgdex.net/en/xy/xy9/41' },
  { id: 'leyenda', nombre: 'LEYENDA', era: 'Las clásicas', color: '#b8860b', foto: 'https://assets.tcgdex.net/en/hgss/hgss1/113' },
  { id: 'nivel-x', nombre: 'Nivel X', era: 'Las clásicas', color: '#5a7184', foto: 'https://assets.tcgdex.net/en/pl/pl4/98' },
  { id: 'ex-2003', nombre: 'ex clásico', era: 'Las clásicas', color: '#4a69bd', foto: 'https://assets.tcgdex.net/en/ex/ex6/112' },
  { id: 'estrella', nombre: 'Estrella', era: 'Las clásicas', color: '#e1b12c', foto: 'https://assets.tcgdex.net/en/pop/pop5/17' },
  { id: 'delta', nombre: 'Delta', era: 'Las clásicas', color: '#1f8a8a', foto: 'https://assets.tcgdex.net/en/ex/ex14/4' },
  { id: 'shining', nombre: 'Shining', era: 'Las clásicas', color: '#d35400', foto: 'https://assets.tcgdex.net/en/neo/neo4/107' },
]

const POR_ID = new Map(MECANICAS.map((m) => [m.id, m]))
export const mecanicaPorId = (id) => POR_ID.get(id) || null

const NO_ES_POKEMON = /^(Trainer|Entrenador|Energy|Energía)$/

// Una carta puede ser de dos a la vez: «Charizard ★ δ» es Estrella y es Delta.
export function mecanicasDe(carta) {
  // Las metidas a mano llevan su tipo detrás: «Charizard ex — Fuego».
  const n = String(carta?.name_en || carta?.name || '').split(' — ')[0]
  if (!n || NO_ES_POKEMON.test(carta?.category || '')) return []
  const dia = String(carta?.tcg_sets?.release_date || '')
  const r = []
  if (/GX$/.test(n)) r.push(n.includes('&') || (carta.dex_ids || []).length > 1 ? 'tag-team' : 'gx')
  else if (/V-UNION/.test(n)) r.push('v-union')
  else if (/ VMAX$/.test(n)) r.push('vmax')
  else if (/ VSTAR$/.test(n)) r.push('vstar')
  else if (/ V$/.test(n) && !/^Unown/.test(n)) r.push('v')
  else if (/^Radiant /.test(n)) r.push('radiante')
  else if (/ BREAK$/.test(n)) r.push('turbo')
  else if (/LEGEND$/.test(n)) r.push('leyenda')
  else if (/LV\.? ?X$/i.test(n)) r.push('nivel-x')
  else if (/^Shining /.test(n)) r.push('shining')
  else if (/[- ]EX$/.test(n)) r.push(/^M ?[A-Z]/.test(n) ? 'mega-ex-xy' : 'ex-xy')
  // La «ex» minúscula es de dos épocas: la de 2003 y la de ahora. Las separa el día de su set
  // (o la δ, en las reimpresiones de hoy). Entre medias, la de XY mal escrita.
  else if (/ ex( δ| Delta Species)*$/.test(n)) {
    if (/δ|Delta/.test(n) || (dia && dia < '2009')) r.push('ex-2003')
    else if (dia && dia < '2019') r.push(/^(M ?[A-Z]|Mega )/.test(n) ? 'mega-ex-xy' : 'ex-xy')
    else r.push(/^Mega /.test(n) ? 'mega-ex' : 'ex')
  }
  if (/★|☆/.test(n) || (/ Star$/.test(n) && !/Prism Star$/.test(n))) r.push('estrella')
  if (/δ|Delta Species/.test(n)) r.push('delta')
  return r
}

// Cuántas hay de cada una en una lista, en el orden de siempre: para los filtros de un Pokémon.
export function cuentaDeMecanicas(cartas) {
  const m = new Map()
  for (const c of cartas || []) for (const id of mecanicasDe(c)) m.set(id, (m.get(id) || 0) + 1)
  return MECANICAS.filter((x) => m.has(x.id)).map((x) => ({ ...x, n: m.get(x.id) }))
}

export function mecanicasPorEra(lista = MECANICAS) {
  const eras = []
  for (const m of lista) (eras.at(-1)?.era === m.era ? eras.at(-1) : (eras.push({ era: m.era, mecanicas: [] }), eras.at(-1))).mecanicas.push(m)
  return eras
}
