// A quién tienes bloqueado (1674). `null` mientras no exista la tabla: entonces no se ofrece.
import { useQuery } from '@tanstack/react-query'
import { usarYo } from '../base/sesion'
import { cliente } from '../base/datos'
import { misBloqueados, ponerBloqueo } from '../../../js/bloqueos.js'

const clave = (yo) => ['bloqueados', yo]
// Lo guardado en el móvil es una lista: un Set no se puede guardar.
export function usarBloqueados() {
  const yo = usarYo()
  return useQuery({ queryKey: clave(yo), enabled: Boolean(yo), queryFn: async () => { const B = await misBloqueados(yo); return B ? [...B] : null } }).data ?? null
}
export async function bloquear(yo, otro, si) {
  const antes = cliente.getQueryData(clave(yo))
  cliente.setQueryData(clave(yo), (L) => (si ? [...(L || []), otro] : (L || []).filter((x) => x !== otro)))
  try { await ponerBloqueo(yo, otro, si) } catch (e) { cliente.setQueryData(clave(yo), antes); throw e }
  for (const k of ['conversaciones', 'sigo-a', 'persona']) cliente.invalidateQueries({ queryKey: [k] })
}
