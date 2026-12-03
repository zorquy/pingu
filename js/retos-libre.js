export const LIBRES = 1000
const DIA_CERO = Date.UTC(1900, 0, 1)

export function numeroLibre(v) {
  const n = Number(v)
  return Number.isInteger(n) && n >= 1 && n <= LIBRES ? n : null
}

export const diaLibre = (n) => new Date(DIA_CERO + n * 86400000).toISOString().slice(0, 10)

export const libreDeDireccion = (search = '') => numeroLibre(new URLSearchParams(search).get('libre'))

// Otra al azar, distinta de la que se acaba de jugar.
export function otraLibre(actual = null, azar = Math.random) {
  let n = 1 + Math.floor(azar() * LIBRES)
  if (n === actual) n = (n % LIBRES) + 1
  return n
}

export const rutaLibre = (ruta, n) => `${ruta}?libre=${n}`
export const claveLibre = (clave, libre) => (libre ? `${clave}-libre` : clave)
