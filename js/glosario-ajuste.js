export const LLAVE_SIN_GLOSARIO = 'pd-sin-glosario'
export function glosarioApagado(almacen = globalThis.localStorage) {
  try { return almacen?.getItem(LLAVE_SIN_GLOSARIO) === '1' } catch { return false }
}
