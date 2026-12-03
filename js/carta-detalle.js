
const API = 'https://api.tcgdex.net/v2'

function entero(valor) {
  if (valor === null || valor === undefined || valor === '') return null
  const n = Number(valor)
  return Number.isInteger(n) ? n : null
}

function lista(valor) {
  return Array.isArray(valor) ? valor : null
}

export function imagePathFromUrl(url) {
  if (!url) return null
  const m = String(url).match(/^https?:\/\/[^/]+\/[a-z-]{2,5}\/(.+)$/i)
  return m ? m[1] : null
}

export function detalleDeCarta(card) {
  if (!card || typeof card !== 'object') return null
  const fila = {
    category: card.category || null,
    hp: entero(card.hp),
    types: Array.isArray(card.types) && card.types.length ? card.types : null,
    stage: card.stage || null,
    evolve_from: card.evolveFrom || null,
    retreat: entero(card.retreat),
    attacks: lista(card.attacks),
    abilities: lista(card.abilities),
    weaknesses: lista(card.weaknesses),
    resistances: lista(card.resistances),
    trainer_type: card.trainerType || null,
    energy_type: card.energyType || null,
    suffix: card.suffix || null,
    rarity: card.rarity || null,
    illustrator: card.illustrator || null,
    description: card.description || null,
    variants: card.variants && typeof card.variants === 'object' ? card.variants : null,
  }
  const dex = (Array.isArray(card.dexId) ? card.dexId : [])
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n > 0)
  if (dex.length) fila.dex_ids = dex
  if (card.regulationMark) fila.regulation_mark = card.regulationMark
  const imagen = imagePathFromUrl(card.image)
  if (imagen) fila.image_path = imagen
  const canonica = canonizarCarta(fila)
  if (canonica.category === 'Energy' && canonica.energy_type === 'Normal' && !esNombreDeEnergiaBasica(card.name)) {
    canonica.energy_type = 'Special'
  }
  return canonica
}

export const IDIOMAS_DE_FICHA = ['es', 'en']

export function urlDeCartaEnIdioma(cardId, idioma) {
  return `${API}/${idioma}/cards/${encodeURIComponent(cardId)}`
}

export async function detalleEnEspanol(cardId, pedir, idiomas = IDIOMAS_DE_FICHA) {
  for (const idioma of idiomas) {
    const carta = await pedir(urlDeCartaEnIdioma(cardId, idioma))
    if (!carta) continue
    const fila = detalleDeCarta(carta)
    if (!fila) continue
    const nombre = typeof carta.name === 'string' && carta.name.trim() ? carta.name.trim() : null
    return { fila, idioma, nombre }
  }
  return null
}

const sinTildes = (v) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

function inverso(tabla, extras = {}) {
  const mapa = new Map()
  for (const [ingles, español] of Object.entries(tabla)) {
    mapa.set(sinTildes(español), ingles)
    mapa.set(sinTildes(ingles), ingles)
  }
  for (const [alias, ingles] of Object.entries(extras)) mapa.set(sinTildes(alias), ingles)
  return mapa
}

const TIPOS = { Grass: 'Planta', Fire: 'Fuego', Water: 'Agua', Lightning: 'Rayo',
  Psychic: 'Psíquico', Fighting: 'Lucha', Darkness: 'Oscuro', Metal: 'Metal',
  Fairy: 'Hada', Dragon: 'Dragón', Colorless: 'Incolora' }
const FASES = { Basic: 'Básico', Stage1: 'Fase 1', Stage2: 'Fase 2', MEGA: 'MEGA',
  VMAX: 'VMAX', VSTAR: 'VSTAR', Restored: 'Restaurado', 'LEVEL-UP': 'Nivel superior' }
const CATEGORIAS = { Pokemon: 'Pokémon', Trainer: 'Entrenador', Energy: 'Energía' }
const ENTRENADORES = { Supporter: 'Partidario', Item: 'Objeto', Stadium: 'Estadio', Tool: 'Herramienta' }

const A_TIPO = inverso(TIPOS, { Relampago: 'Lightning', Electrico: 'Lightning',
  Electrica: 'Lightning', Oscuridad: 'Darkness', Siniestro: 'Darkness',
  Siniestra: 'Darkness', Oscura: 'Darkness', Acero: 'Metal', Metalica: 'Metal',
  Metalico: 'Metal', Normal: 'Colorless', Incoloro: 'Colorless',
  Psiquica: 'Psychic', Planta2: 'Grass', Combate: 'Fighting' })
const A_FASE = inverso(FASES, { Basica: 'Basic', 'Nivel 1': 'Stage1', 'Nivel 2': 'Stage2',
  'Fase1': 'Stage1', 'Fase2': 'Stage2' })
const A_CATEGORIA = inverso(CATEGORIAS, { Pokemon: 'Pokemon', Entrenadora: 'Trainer',
  Energias: 'Energy' })
const A_ENTRENADOR = inverso(ENTRENADORES, { Apoyo: 'Supporter', Articulo: 'Item',
  Herramienta: 'Tool', 'Ace Spec': 'Item' })
const A_ENERGIA = inverso({ Normal: 'Normal', Special: 'Especial' }, { Basica: 'Normal', Basico: 'Normal' })

const NOMBRES_DE_BASICA = [
  /^energia( basica)? (planta|fuego|agua|rayo|psiquica|lucha|oscura|metalica|hada)( basica)?$/,
  /^(basic )?(\{[grwlpfdmy]\}|grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy) energy$/,
]
export function esNombreDeEnergiaBasica(nombre) {
  if (!nombre) return false
  const n = sinTildes(nombre)
  return NOMBRES_DE_BASICA.some((r) => r.test(n))
}

const canonico = (mapa, valor) => (valor == null ? valor : mapa.get(sinTildes(valor)) || valor)

export function canonizarCarta(fila) {
  if (!fila || typeof fila !== 'object') return fila
  const tipo = (t) => canonico(A_TIPO, t)
  const conTipo = (lista) =>
    Array.isArray(lista) ? lista.map((f) => (f && typeof f === 'object' ? { ...f, type: tipo(f.type) } : f)) : lista
  let energia = canonico(A_ENERGIA, fila.energy_type)
  if (energia === 'Normal' && (fila.name || fila.name_es) && !esNombreDeEnergiaBasica(fila.name) && !esNombreDeEnergiaBasica(fila.name_es)) {
    energia = 'Special'
  }
  return {
    ...fila,
    category: canonico(A_CATEGORIA, fila.category),
    stage: canonico(A_FASE, fila.stage),
    trainer_type: canonico(A_ENTRENADOR, fila.trainer_type),
    energy_type: energia,
    types: Array.isArray(fila.types) ? fila.types.map(tipo) : fila.types,
    weaknesses: conTipo(fila.weaknesses),
    resistances: conTipo(fila.resistances),
    attacks: Array.isArray(fila.attacks)
      ? fila.attacks.map((a) =>
          a && typeof a === 'object' && Array.isArray(a.cost) ? { ...a, cost: a.cost.map(tipo) } : a
        )
      : fila.attacks,
  }
}

export function esPokemon(carta) {
  const cat = canonico(A_CATEGORIA, carta?.category)
  if (cat === 'Pokemon') return true
  if (cat === 'Trainer' || cat === 'Energy') return false
  return Number.isInteger(carta?.hp)
}

export function esEnergiaBasica(carta) {
  const cat = canonico(A_CATEGORIA, carta?.category)
  if (cat && cat !== 'Energy') return false
  if (canonico(A_ENERGIA, carta?.energy_type) === 'Special') return false
  if (['sve', 'mee'].includes(String(carta?.set_id || '').toLowerCase())) return true
  return (
    esNombreDeEnergiaBasica(carta?.name) ||
    esNombreDeEnergiaBasica(carta?.name_es) ||
    /^basic\b|energ[íi]a b[áa]sica/i.test(String(carta?.name ?? ''))
  )
}
