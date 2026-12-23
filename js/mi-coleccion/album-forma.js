export const REJILLAS = [
  { id: '2x2', columnas: 2, filas: 2 },
  { id: '3x3', columnas: 3, filas: 3 },
  // 1671: las hojas de doce son de cuatro a lo ancho y tres a lo alto; el id se queda
  // como estaba porque es el que hay guardado en los álbumes (y en el CHECK de la base).
  { id: '3x4', columnas: 4, filas: 3 },
  { id: '4x4', columnas: 4, filas: 4 },
]
export function rejillaDe(id) {
  const r = REJILLAS.find((x) => x.id === id) || REJILLAS[1]
  return { ...r, porPagina: r.columnas * r.filas }
}

export const TAPAS = [
  { id: 'azul', nombre: 'Azul' },
  { id: 'rojo', nombre: 'Rojo' },
  { id: 'verde', nombre: 'Verde' },
  { id: 'amarillo', nombre: 'Amarillo' },
  { id: 'morado', nombre: 'Morado' },
  { id: 'rosa', nombre: 'Rosa' },
  { id: 'negro', nombre: 'Negro' },
  { id: 'crema', nombre: 'Crema' },
]

export const TAPA_POR_DEFECTO = 'azul'

const CLAVE_TAPA = 'pokedoc-tapa-album'

export function tapaGuardada() {
  try {
    const v = localStorage.getItem(CLAVE_TAPA)
    return TAPAS.some((t) => t.id === v) ? v : TAPA_POR_DEFECTO
  } catch {
    return TAPA_POR_DEFECTO
  }
}

export function guardarTapa(id) {
  if (!TAPAS.some((t) => t.id === id)) return
  try {
    localStorage.setItem(CLAVE_TAPA, id)
  } catch {
    // Igual: se usa en esta visita y ya está.
  }
}
