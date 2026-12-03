export const MERCADOS = {
  WEST: 'en',
  JP: 'ja',
  CN: 'zh-cn',   // chino simplificado (56 sets)
  TW: 'zh-tw',   // chino tradicional (98 sets) — catálogo aparte, no una traducción
  KO: 'ko',      // 95 sets
  ID: 'id',      // 70 sets
  TH: 'th',      // 72 sets
}

export const MERCADOS_A_IMPORTAR = ['WEST', 'JP', 'CN', 'TW']

export const MERCADOS_VISIBLES = ['WEST', 'JP']

export const MERCADOS_DE_TCGGO = ['JP']

export function esDeTcggo(market) {
  return MERCADOS_DE_TCGGO.includes(String(market || '').toUpperCase())
}

export const MERCADO_POR_DEFECTO = 'WEST'

export const NOMBRE_MERCADO = {
  WEST: 'Occidental (inglés)',
  JP: 'Japonés',
  CN: 'Chino simplificado',
  TW: 'Chino tradicional',
  KO: 'Coreano',
  ID: 'Indonesio',
  TH: 'Tailandés',
}

export const idiomaDeMercado = (market) => MERCADOS[market] || MERCADOS[MERCADO_POR_DEFECTO]

// El idioma que se usa cuando no se dice otra cosa.
export const IDIOMA = MERCADOS[MERCADO_POR_DEFECTO]
