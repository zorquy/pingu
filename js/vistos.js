const CLAVE = 'pd-vistos'
export const TOPE = 16

// Lo nuevo arriba, sin repetir (tipo + id) y como mucho TOPE. Pura.
export function conVisto(lista, item, ahora = Date.now()) {
  if (!item?.tipo || !item?.id) return lista || []
  const clave = `${item.tipo}:${item.id}`
  const resto = (lista || []).filter((x) => `${x.tipo}:${x.id}` !== clave)
  return [{ ...item, id: String(item.id), en: ahora }, ...resto].slice(0, TOPE)
}

export function leerVistos(almacen = globalThis.localStorage) {
  try {
    const l = JSON.parse(almacen?.getItem(CLAVE) || '[]')
    return Array.isArray(l) ? l.filter((x) => x && x.tipo && x.id) : []
  } catch { return [] }
}

// `{ tipo: 'carta'|'hilo'|'torneo'|'guia', id, titulo?, href? }`
export function apuntarVisto(item, almacen = globalThis.localStorage) {
  try { almacen?.setItem(CLAVE, JSON.stringify(conVisto(leerVistos(almacen), item))) } catch {}
}

export function olvidarVistos(almacen = globalThis.localStorage) {
  try { almacen?.removeItem(CLAVE) } catch {}
}
