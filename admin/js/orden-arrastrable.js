export const numeros = (lista) => lista.map((_, i) => (i + 1) * 10)

export function moverEnLista(lista, id, paso) {
  const i = lista.indexOf(id)
  if (i < 0) return lista
  const j = Math.max(0, Math.min(lista.length - 1, i + paso))
  if (i === j) return lista
  const copia = lista.slice()
  copia.splice(j, 0, copia.splice(i, 1)[0])
  return copia
}

export function loQueCambia(antes, despues) {
  const nuevos = numeros(despues)
  const cambios = []
  for (let i = 0; i < despues.length; i++) {
    const id = despues[i]
    if (antes.get(id) !== nuevos[i]) cambios.push({ id, orden: nuevos[i] })
  }
  return cambios
}

export function dondeCae(cajas, y) {
  for (const c of cajas) {
    if (y < c.top + c.alto / 2) return c.id
  }
  return null
}

export function idDeEraNueva(nombre, existentes = []) {
  const base = String(nombre || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'era'
  const usados = new Set(existentes.map((x) => String(x).toLowerCase()))
  if (!usados.has(base)) return base
  let n = 2
  while (usados.has(`${base}-${n}`)) n++
  return `${base}-${n}`
}

export function conEraEn(ids, nueva, donde) {
  const sin = ids.filter((x) => x !== nueva)
  if (donde === '__arriba') return [nueva, ...sin]
  const i = sin.indexOf(donde)
  if (donde === '__abajo' || i < 0) return [...sin, nueva]
  return [...sin.slice(0, i + 1), nueva, ...sin.slice(i + 1)]
}
