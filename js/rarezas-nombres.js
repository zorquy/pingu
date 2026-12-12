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

// Las rarezas del catálogo JAPONÉS (tanda 1564). No son las occidentales:
// allí hay AR, SAR, SR, RRR, CHR, CSR, SSR… y el filtro enseñaba las de
// aquí. La clave es como la escribe Scrydex (de donde viene el japonés) y
// el rótulo lleva las letras con las que se conocen, salvo si ya las pinta
// su sello (AR, SAR, SR, RRR, CHR, CSR, SSR: `MARCAS` de rarezas.js). FORMAS_JP dice con qué
// otras grafías puede estar guardada cada una: lo que TCGdex rellena llama
// «Illustration rare» a la AR y «Special illustration rare» a la SAR, y una
// carta no puede quedarse fuera del filtro por cómo se escribió.
export const RAREZAS_JP = {
  Common: 'Común (C)',
  Uncommon: 'Infrecuente (U)',
  Rare: 'Rara (R)',
  'Double rare': 'Rara Doble (RR)',
  'Triple Rare': 'Triple Rare',
  'Art Rare': 'Art Rare',
  'Super Rare': 'Super Rare',
  'Special Art Rare': 'Special Art Rare',
  'Ultra Rare': 'Ultra Rare (UR)',
  'Character Rare': 'Character Rare',
  'Character Super Rare': 'Character Super Rare',
  'Shiny rare': 'Shiny Rare (S)',
  'Shiny Super Rare': 'Shiny Super Rare',
  'ACE SPEC Rare': 'ACE SPEC (ACE)',
  'Mega hyper rare': 'Mega Ultra Rare (MUR)',
  Promo: 'Promo',
}

const FORMAS_JP = {
  Rare: ['Rare Holo', 'Holo Rare'],
  'Double rare': ['Double Rare'],
  'Art Rare': ['Illustration rare', 'Illustration Rare'],
  'Special Art Rare': ['Special illustration rare', 'Special Illustration Rare'],
  'Shiny rare': ['Shiny Rare', 'Rare Shiny'],
  'Shiny Super Rare': ['Shiny Ultra Rare'],
  'ACE SPEC Rare': ['Rare ACE'],
  'Mega hyper rare': ['Mega Hyper Rare', 'Mega Ultra Rare'],
}

// Todas las grafías con las que una rareza japonesa puede estar guardada,
// también en minúsculas tras la primera palabra (TCGGO escribe «rare»).
export function formasDeRarezaJp(clave) {
  return conSusMayusculas([clave, ...(FORMAS_JP[clave] || [])])
}

function conSusMayusculas(base) {
  const todas = new Set()
  for (const f of base) {
    todas.add(f)
    todas.add(f[0].toUpperCase() + f.slice(1).toLowerCase())
    todas.add(f.replace(/(^|\s)(\p{L})/gu, (_, e, l) => e + l.toUpperCase()))
  }
  return [...todas]
}

// «Pikachu SAR», «rara ilustración especial», «art rare» en la lupa o en
// Buscar (tanda 1564): la rareza no está en el nombre de la carta, así que
// se buscaba como nombre y no salía nada. Se reconoce AL FINAL de lo escrito
// (o como todo lo escrito) y se devuelve lo que queda y las grafías con las
// que buscarla en `rarity`. Cada catálogo, las suyas. Las letras sueltas
// (C, U, R, S) no cuentan: «Mew S» o «Pikachu C» no son una rareza.
const SIGLAS_WEST = { RR: 'Double rare', UR: 'Ultra Rare', IR: 'Illustration rare', SIR: 'Special illustration rare', HR: 'Hyper rare', SR: 'Ultra Rare', ACE: 'ACE SPEC Rare', MUR: 'Mega hyper rare' }
const SIGLAS_JP = { RR: 'Double rare', RRR: 'Triple Rare', AR: 'Art Rare', SR: 'Super Rare', SAR: 'Special Art Rare', UR: 'Ultra Rare', CHR: 'Character Rare', CSR: 'Character Super Rare', SSR: 'Shiny Super Rare', ACE: 'ACE SPEC Rare', MUR: 'Mega hyper rare' }
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()

let frasesCache = null
function frasesDeRareza(market) {
  frasesCache ||= {}
  if (frasesCache[market]) return frasesCache[market]
  const lista = []
  const meter = (frase, clave) => {
    const f = plano(frase)
    if (f && f.length > 1) lista.push([f, clave])
  }
  if (market === 'JP') {
    for (const [clave, rotulo] of Object.entries(RAREZAS_JP)) {
      meter(clave, clave)
      meter(rotulo.replace(/\s*\([^)]*\)\s*$/, ''), clave)
      meter(rarezaEs(clave), clave)
      for (const f of FORMAS_JP[clave] || []) meter(f, clave)
    }
    for (const [sigla, clave] of Object.entries(SIGLAS_JP)) meter(sigla, clave)
  } else {
    for (const [clave, es] of Object.entries(RAREZAS_ES)) {
      if (clave === 'None') continue
      meter(clave, clave)
      meter(es, clave)
      for (const f of OTRAS_FORMAS[es] || []) meter(f, clave)
    }
    for (const [sigla, clave] of Object.entries(SIGLAS_WEST)) meter(sigla, clave)
  }
  // La más larga primero: «rara ilustración especial» antes que «rara».
  lista.sort((a, b) => b[0].length - a[0].length)
  return (frasesCache[market] = lista)
}

export function rarezaEnBusqueda(texto, market = 'WEST') {
  const t = plano(texto)
  if (!t) return null
  for (const [frase, clave] of frasesDeRareza(market)) {
    if (t === frase || t.endsWith(` ${frase}`)) {
      const formas = market === 'JP'
        ? formasDeRarezaJp(clave)
        : conSusMayusculas([clave, RAREZAS_ES[clave], ...formasDeRareza(clave)].filter(Boolean))
      return { clave, resto: t.slice(0, t.length - frase.length).trim(), formas }
    }
  }
  return null
}

// Para pruebas y para quien quiera recorrerlas.
export { OTRAS_FORMAS, RAREZAS_SCRYDEX }
