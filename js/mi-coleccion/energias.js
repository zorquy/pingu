export const LETRA_DE_TIPO = {
  Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P', Fighting: 'F', Darkness: 'D', Metal: 'M',
  Dragon: 'N', Colorless: 'C', Fairy: 'Y',
  Planta: 'G', Fuego: 'R', Agua: 'W', Rayo: 'L', 'Psíquico': 'P', Lucha: 'F', Oscuro: 'D',
  'Dragón': 'N', Incolora: 'C', Incoloro: 'C', Hada: 'Y',
}
export const NOMBRE_DE_LETRA = { G: 'Planta', R: 'Fuego', W: 'Agua', L: 'Rayo', P: 'Psíquico', F: 'Lucha', D: 'Oscuro', M: 'Metal', N: 'Dragón', C: 'Incolora', Y: 'Hada' }

export function simboloDeTipoHtml(tipo, { tam = 16, solo = false } = {}) {
  const letra = LETRA_DE_TIPO[tipo] || (NOMBRE_DE_LETRA[tipo] ? tipo : null)
  if (!letra) return ''
  return `<img class="mc-energia" src="/assets/energias-redondas/${letra}.svg" alt="${solo ? NOMBRE_DE_LETRA[letra] : ''}" width="${tam}" height="${tam}" />`
}

