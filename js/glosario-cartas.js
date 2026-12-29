// Los términos del Glosario que se entienden viendo una carta (1738). Es la ruta de la foto en
// TCGdex, con su idioma; el que no está aquí, lleva el icono de su tema. Todas existen: se miraron una a una.
const CARTAS = {
  activo: 'es/sv/sv06/130', banca: 'es/sv/sv01/181', retirar: 'es/sv/sv01/194', basico: 'es/sv/sv03.5/004', evolucion: 'es/sv/sv01/191', gust: 'es/me/me01/114', setup: 'es/sv/sv05/144',
  entrenador: 'es/sv/sv01/166', partidario: 'es/sv/sv02/185', objeto: 'es/sv/sv01/196', estadio: 'es/sv/sv02/171', herramienta: 'es/sv/sv01/169', ex: 'es/sv/sv03/125', motor: 'es/sv/sv03/164',
  sir: 'es/sv/sv08/238', ir: 'es/sv/sv03.5/168', fullart: 'es/sv/sv08/219', holo: 'en/base/base1/4', secreta: 'es/sv/sv03.5/199', chase: 'es/sv/sv08.5/161',
}
export const cartaDeTermino = (id, calidad = 'low') => (CARTAS[id] ? `https://assets.tcgdex.net/${CARTAS[id]}/${calidad}.webp` : null)
// Las que se distinguen por el dibujo: juntas y en grande.
export const DE_UN_VISTAZO = ['sir', 'ir', 'fullart', 'holo', 'secreta', 'ex']
