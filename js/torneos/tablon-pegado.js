export const PEGADO_MS = 3 * 3600e3

export function avisoPegado(lista, ahora = Date.now()) {
  const a = (lista || []).find((x) => x.kind === 'aviso')
  if (!a) return null
  return ahora - new Date(a.created_at).getTime() <= PEGADO_MS ? a : null
}
