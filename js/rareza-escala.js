const ESCALA = {
  Common: 1,
  Uncommon: 2,
  Rare: 3,
  'Rare Holo': 4,
  'Double rare': 5,
  'ACE SPEC Rare': 6,
  'Ultra Rare': 7,
  'Illustration rare': 8,
  'Amazing Rare': 8,
  'Radiant Rare': 8,
  'Shiny rare': 9,
  'Special illustration rare': 10,
  'Hyper rare': 11,
  Promo: 0,
  'Art Rare': 8,
  'Character Rare': 8,
  'Super Rare': 7,
  'Triple Rare': 7,
  'Shiny Super Rare': 9,
  'Special Art Rare': 10,
  'Character Super Rare': 10,
  'Rara Estrella Dorada': 9,
  'Rare Holo Star': 9,
}

const POR_PALABRAS = [
  [/\b(rainbow|arcoiris)\b/i, 11],
  [/\b(secret|secreta)\b/i, 11],
  [/\b(hyper|hiper)\b/i, 11],
  [/\b(black white|blanca y negra)\b/i, 11],
  [/\b(special illustration|ilustracion especial)\b/i, 10],
  [/\b(shiny|shining|variocolor|brillante)\b/i, 9],
  [/\b(radiant|radiante|amazing|asombrosa|increibles)\b/i, 8],
  [/\b(illustration|ilustracion|gallery|galeria)\b/i, 8],
  [/\b(ultra|full art|arte completo)\b/i, 7],
  [/\b(ace\s*spec|ace|as tactico)\b/i, 6],
  [/\b(double|doble)\b/i, 5],
  [/\bholo/i, 4],
  [/\bpromo\b/i, 0],
  [/\b(uncommon|infrecuente|poco comun)\b/i, 2],
  [/\b(common|comun)\b/i, 1],
  [/\b(rare|rara)\b/i, 3],
]

const sinTildes = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

export function rangoDeRareza(rareza) {
  if (!rareza) return null
  const clave = Object.keys(ESCALA).find((k) => k.toLowerCase() === String(rareza).toLowerCase())
  if (clave) return ESCALA[clave]
  const texto = sinTildes(rareza)
  const palabra = POR_PALABRAS.find(([re]) => re.test(texto))
  return palabra ? palabra[1] : null
}

export function rangoDeCarta(carta) {
  for (const r of [carta?.rarity_en, carta?.rarity]) {
    const rango = rangoDeRareza(r)
    if (rango != null) return rango
  }
  return null
}
