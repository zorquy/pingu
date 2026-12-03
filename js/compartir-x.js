export const LARGO_X = 280
export const LARGO_ENLACE = 23

export function recortarPalabras(texto, maximo) {
  const limpio = String(texto ?? '').replace(/\s+/g, ' ').trim()
  if (limpio.length <= maximo) return limpio
  if (maximo <= 1) return '…'
  const trozo = limpio.slice(0, maximo - 1)
  const espacio = trozo.lastIndexOf(' ')
  return `${(espacio > maximo * 0.5 ? trozo.slice(0, espacio) : trozo).replace(/[\s,;:.]+$/, '')}…`
}

export function textoParaX({ titulo, descripcion = '' }) {
  const t = String(titulo ?? '').replace(/\s+/g, ' ').trim()
  const sitio = LARGO_X - LARGO_ENLACE - 1 // el espacio o salto antes del enlace
  if (t.length >= sitio - 12) return recortarPalabras(t, sitio)
  const d = String(descripcion ?? '').replace(/\s+/g, ' ').trim()
  if (!d) return t
  const queda = sitio - t.length - 2
  return queda < 24 ? t : `${t}\n\n${recortarPalabras(d, queda)}`
}

export function direccionDeX({ texto, url }) {
  return `https://x.com/intent/post?text=${encodeURIComponent(texto)}${url ? `&url=${encodeURIComponent(url)}` : ''}`
}

export function textoConEnlace({ titulo, descripcion, url }) {
  return `${textoParaX({ titulo, descripcion })}\n\n${url}`
}
