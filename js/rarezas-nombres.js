export const RAREZAS_ES = {
  Common: 'Común',
  Uncommon: 'Infrecuente',
  Rare: 'Rara',
  'Rare Holo': 'Rara Holo',
  'Double rare': 'Rara Doble',
  'Ultra Rare': 'Rara Ultra',
  'Illustration rare': 'Rara Ilustración',
  'Special illustration rare': 'Rara Ilustración Especial',
  'Hyper rare': 'Rara Híper',
  'Shiny rare': 'Rara Brillante',
  'Shiny Ultra Rare': 'Rara Brillante Ultra',
  'Amazing Rare': 'Rara Asombrosa',
  'Radiant Rare': 'Rara Radiante',
  'ACE SPEC Rare': 'Rara ACE SPEC',
  'Mega attack rare': 'Rara Ataque Mega',
  'Mega hyper rare': 'Rara Híper Mega',
  Promo: 'Promo',
  None: 'Sin rareza',
}

const OTRAS_FORMAS = {
  Común: ['Common'],
  Infrecuente: ['Uncommon', 'Poco común', 'Poco Común'],
  Rara: ['Rare'],
  'Rara Holo': ['Rare Holo', 'Rara holo'],
  'Rara Doble': ['Double rare', 'Doble rara'],
  'Rara Ultra': ['Ultra Rare', 'Ultra rara'],
  'Rara Ilustración': ['Illustration rare', 'Ilustración rara'],
  'Rara Ilustración Especial': ['Special illustration rare', 'Ilustración especial rara'],
  'Rara Híper': ['Hyper rare', 'Hiperrara', 'Rara Secreta'],
  'Rara Brillante': ['Shiny rare', 'Variocolor rara'],
  'Rara Asombrosa': ['Amazing Rare'],
  'Rara Radiante': ['Radiant Rare'],
  'Rara ACE SPEC': ['ACE SPEC Rare', 'ACE SPEC'],
  'Rara Brillante Ultra': ['Shiny Ultra Rare'],
  'Rara Ataque Mega': ['Mega attack rare'],
  'Rara Híper Mega': ['Mega hyper rare'],
  'Sin rareza': ['None', 'Ninguno'],
}

const RAREZAS_SCRYDEX = {
  'Rare Rainbow': 'Rara Arcoíris',
  'Rare Holo Star': 'Rara Estrella Dorada',
  'Rare Gold Star': 'Rara Estrella Dorada',
  'Gold Star': 'Rara Estrella Dorada',
  'Rare Secret': 'Rara Secreta',
  'Rare Shiny': 'Rara Brillante',
  'Shiny Rare': 'Rara Brillante',
  'Secret Rare': 'Rara Secreta',
  'Shiny Holo Rare': 'Rara Brillante',
  'Holo Rare': 'Rara Holo',
  'Rare Ultra': 'Rara Ultra',
  'Double Rare': 'Rara Doble',
  'Illustration Rare': 'Rara Ilustración',
  'Special Illustration Rare': 'Rara Ilustración Especial',
  'Hyper Rare': 'Rara Híper',
  'Amazing Rare': 'Rara Asombrosa',
  'Radiant Rare': 'Rara Radiante',
  'ACE SPEC Rare': 'Rara ACE SPEC',
  'Rare Holo EX': 'Rara Holo EX',
  'Rare Holo GX': 'Rara Holo GX',
  'Rare Holo V': 'Rara Holo V',
  'Rare Holo VMAX': 'Rara Holo VMAX',
  'Rare Holo VSTAR': 'Rara Holo VSTAR',
  'Rare Holo LV.X': 'Rara Holo LV.X',
  'Rare BREAK': 'Rara BREAK',
  'Rare Prime': 'Rara Prime',
  'Rare Prism Star': 'Rara Prisma Estelar',
  'Trainer Gallery Rare Holo': 'Rara Holo Galería de Entrenadores',
  'Rare ACE': 'Rara ACE SPEC',
}

// De cualquier forma escrita a la canónica, en un solo mapa.
const CANONICA = new Map()
for (const [es, otras] of Object.entries(OTRAS_FORMAS)) {
  CANONICA.set(es, es)
  for (const o of otras) CANONICA.set(o, es)
}
for (const [en, es] of Object.entries(RAREZAS_ES)) if (!CANONICA.has(en)) CANONICA.set(en, es)
for (const [en, es] of Object.entries(RAREZAS_SCRYDEX)) CANONICA.set(en, es)
const CANONICA_MINUSCULAS = new Map([...CANONICA].map(([k, v]) => [k.toLowerCase(), v]))
const INGLES_CANONICO = new Map()
for (const en of Object.keys(RAREZAS_ES)) INGLES_CANONICO.set(en.toLowerCase(), en)
for (const en of Object.keys(RAREZAS_SCRYDEX)) INGLES_CANONICO.set(en.toLowerCase(), en)

export function rarezaCanonica(valor) {
  const v = String(valor ?? '').trim()
  if (!v) return null
  const propia = INGLES_CANONICO.get(v.toLowerCase())
  if (propia) return propia
  return v.replace(/\p{L}+/gu, (w) => (w === w.toUpperCase() && w.length <= 4 ? w : w[0].toUpperCase() + w.slice(1).toLowerCase()))
}

export function rarezaConocida(valor) {
  return !!valor && (CANONICA.has(String(valor)) || CANONICA_MINUSCULAS.has(String(valor).toLowerCase()))
}

export function rarezaEs(valor) {
  if (!valor) return null
  return CANONICA.get(valor) || CANONICA_MINUSCULAS.get(String(valor).toLowerCase()) || String(valor)
}

export function rarezaCrudaDeCarta(carta) {
  return carta?.rarity_en || carta?.rarity || null
}

export function rarezaDeCarta(carta) {
  return rarezaEs(rarezaCrudaDeCarta(carta))
}

export function formasDeRareza(valor) {
  const es = rarezaEs(valor)
  if (!es) return []
  const todas = new Set([String(valor), es, ...(OTRAS_FORMAS[es] || [])])
  return [...todas]
}

// Para pruebas y para quien quiera recorrerlas.
export { OTRAS_FORMAS, RAREZAS_SCRYDEX }
