export const COLUMNAS_RANGO = 'is_admin, is_moderator, tipo'

const ESCALA = [
  { id: 'admin', campo: 'is_admin', nombre: 'Administrador' },
  { id: 'moderador', campo: 'is_moderator', nombre: 'Moderador' },
  { id: 'tienda', campo: 'tipo', valor: 'tienda', nombre: 'Tienda' },
]
const esDe = (perfil, r) => perfil[r.campo] === (r.valor ?? true)

export function rangoDe(perfil) {
  return perfil ? ESCALA.find((r) => esDe(perfil, r))?.id || null : null
}

export function nombreDeRango(perfil) {
  const r = rangoDe(perfil)
  return ESCALA.find((x) => x.id === r)?.nombre || null
}

export function claseDeRango(perfil) {
  const r = rangoDe(perfil)
  return r ? ` rango-${r}` : ''
}

export const esTienda = (perfil) => perfil?.tipo === 'tienda'
export const ATRIBUTOS_DE_TIENDA = ' data-nombre-tienda title="Tienda" style="color: var(--rango-tienda); font-weight: 700"'

export function estiloDeRango(perfil) {
  const r = rangoDe(perfil)
  return r ? `color: var(--rango-${r}); font-weight: 700` : ''
}

export function atributosDeRango(perfil, estiloBase = '') {
  const r = rangoDe(perfil)
  if (!r) return estiloBase ? ` style="${estiloBase}"` : ''
  const estilo = [estiloBase, estiloDeRango(perfil)].filter(Boolean).join('; ')
  return ` class="rango-${r}" style="${estilo}" title="${nombreDeRango(perfil)}"${esTienda(perfil) ? ' data-nombre-tienda' : ''}`
}
