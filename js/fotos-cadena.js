export function fotosDe(origen, maximo = 8) {
  return [...(origen?.querySelectorAll('img') || [])]
    .filter((i) => i.style.visibility !== 'hidden' && (i.currentSrc || i.getAttribute('src')))
    .slice(0, maximo)
    .map((i) => {
      let cadena = []
      try { cadena = JSON.parse(i.dataset.cadena || '[]') } catch {}
      return { src: i.currentSrc || i.getAttribute('src'), cadena: Array.isArray(cadena) ? cadena : [], alt: i.alt || '' }
    })
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// El <img> de una copia, con su cadena para el salto.
export const imgDeFoto = (f, ancho, alto) => `<img src="${esc(f.src)}" data-cadena="${esc(JSON.stringify(f.cadena || []))}" alt="${esc(f.alt)}" width="${ancho}" height="${alto}" loading="lazy" decoding="async">`

export function engancharCadena(caja) {
  if (!caja || caja.dataset.cadenaLista) return
  caja.dataset.cadenaLista = '1'
  caja.addEventListener('error', (e) => {
    const img = e.target
    if (!(img instanceof HTMLImageElement)) return
    let resto = []
    try { resto = JSON.parse(img.dataset.cadena || '[]') } catch {}
    if (resto.length) {
      img.dataset.cadena = JSON.stringify(resto.slice(1))
      img.src = resto[0]
    } else img.style.visibility = 'hidden'
  }, true)
}
