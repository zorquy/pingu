export const TIPOS_ES = {
  Grass: 'Planta', Fire: 'Fuego', Water: 'Agua', Lightning: 'Rayo',
  Psychic: 'Psíquico', Fighting: 'Lucha', Darkness: 'Oscuro',
  Metal: 'Metal', Fairy: 'Hada', Dragon: 'Dragón', Colorless: 'Incolora',
}

export const FASES_ES = {
  Basic: 'Básico', Stage1: 'Fase 1', Stage2: 'Fase 2',
  MEGA: 'MEGA', VMAX: 'VMAX', VSTAR: 'VSTAR', 'V-UNION': 'V-UNION',
  BREAK: 'BREAK', Baby: 'Bebé', RESTORED: 'Restaurado',
  'LEVEL-UP': 'Nivel superior',
}

export const ENTRENADORES_ES = {
  Supporter: 'Partidario', Item: 'Objeto', Stadium: 'Estadio',
  Tool: 'Herramienta', 'Ace Spec': 'ACE SPEC',
  'Technical Machine': 'Máquina técnica',
  "Rocket's Secret Machine": 'Máquina secreta de Rocket',
  'Goldenrod Game Corner': 'Casino de Ciudad Trigal',
}

export const CATEGORIAS_ES = { Pokemon: 'Pokémon', Trainer: 'Entrenador', Energy: 'Energía' }

export { RAREZAS_ES, RAREZAS_JP, formasDeRarezaJp, rarezaEs, rarezaDeCarta, rarezaCrudaDeCarta, formasDeRareza, marcaDeRarezaHtml, marcaDeCartaHtml } from './rarezas.js'
import { rarezaEs as rarezaEsImpl } from './rarezas.js'

const traducir = (tabla, valor) => {
  if (!valor) return null
  return tabla[valor] || String(valor)
}

// Hay cartas con el tipo ya en español y en otro género: salían «Metal» y «Metálica» como dos filtros (1688).
const TIPO_IGUAL = { Metálica: 'Metal', Metálico: 'Metal', Acero: 'Metal', Oscura: 'Oscuro', Oscuridad: 'Oscuro', Incoloro: 'Incolora', Psíquica: 'Psíquico', Eléctrico: 'Rayo' }
export const tipoEs = (v) => traducir(TIPOS_ES, TIPO_IGUAL[v] || v)
export const faseEs = (v) => traducir(FASES_ES, v)
export const categoriaEs = (v) => traducir(CATEGORIAS_ES, v)
export const entrenadorEs = (v) => traducir(ENTRENADORES_ES, v)

const BRILLO_POR_RAREZA = {
  Común: null,
  Infrecuente: null,
  Rara: null,
  Promo: null,
  'Sin rareza': null,
  'Rara Holo': 'holo',
  'Rara Doble': 'holo',
  'Rara ACE SPEC': 'acespec',
  'Rara Ultra': 'cosmos',
  'Rara Ilustración': 'cosmos',
  'Rara Radiante': 'radiante',
  'Rara Asombrosa': 'radiante',
  'Rara Brillante': 'radiante',
  'Rara Brillante Ultra': 'arcoiris',
  'Rara Ilustración Especial': 'arcoiris',
  'Rara Arcoíris': 'arcoiris',
  'Rara Secreta': 'dorada',
  'Rara Híper': 'dorada',
  'Rara Híper Mega': 'dorada',
  'Rara Ataque Mega': 'arcoiris',
}

export function familiaDeBrillo(rareza) {
  if (!rareza) return null
  const canonica = rarezaEsImpl(rareza)
  if (canonica in BRILLO_POR_RAREZA) return BRILLO_POR_RAREZA[canonica]
  const clave = Object.keys(BRILLO_POR_RAREZA).find((k) => k.toLowerCase() === String(canonica).toLowerCase())
  if (clave) return BRILLO_POR_RAREZA[clave]
  const r = String(rareza).toLowerCase()
  if (/hyper|hiperrara/.test(r)) return 'dorada'
  if (/special illustration|ilustraci[oó]n especial/.test(r)) return 'arcoiris'
  if (/radiant|radiante|shiny|variocolor|amazing|asombrosa/.test(r)) return 'radiante'
  if (/ultra|illustration|ilustraci[oó]n/.test(r)) return 'cosmos'
  if (/holo|double rare|doble rara|rara doble/.test(r)) return 'holo'
  return null
}
