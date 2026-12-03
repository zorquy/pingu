import { banderaHtml } from '../precio-vista.js'

export function porCatalogo(items, mercadoDe) {
  const jp = items.filter((x) => mercadoDe(x) === 'JP')
  const occ = items.filter((x) => mercadoDe(x) !== 'JP')
  return [['WEST', occ], ['JP', jp]].filter(([, l]) => l.length)
}

export function rotuloDeCatalogo(m, n) {
  return `<h3 class="mc-catalogo-rotulo">${banderaHtml(m === 'JP' ? 'ja' : 'occ')}<span>${m === 'JP' ? 'Japonés' : 'Occidental'}</span>${n == null ? '' : `<small>${n}</small>`}</h3>`
}

export function conRotulos(items, mercadoDe, pintar) {
  const tramos = porCatalogo(items, mercadoDe)
  if (tramos.length < 2) return items.map(pintar).join('')
  return tramos.map(([m, l]) => `${rotuloDeCatalogo(m, l.length)}${l.map(pintar).join('')}`).join('')
}
