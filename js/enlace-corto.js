import { supabase } from './supabase.js'

export const FICHERO_ENLACES = 'supabase-migration-enlaces-cortos.sql'

export const esIdCorto = (id) => /^[a-z2-9]{8}$/.test(String(id || ''))

export const enlaceCorto = (tipo, id, origen = location.origin) => `${origen}/${tipo === 'posicion' ? 'lab' : 'rep'}/${encodeURIComponent(id)}`

const faltaLaMigracion = (error) =>
  ['PGRST202', 'PGRST205', '42P01', '42883'].includes(error?.code) || /could not find the function|does not exist|schema cache/i.test(error?.message || '')

// `tipo`: 'repeticion' | 'posicion'; `carga`: lo de detrás del `#`.
export async function acortar(tipo, carga) {
  const { data, error } = await supabase.rpc('enlace_corto_crear', { p_tipo: tipo, p_carga: String(carga || '').replace(/^#/, '') })
  if (error) throw Object.assign(new Error(faltaLaMigracion(error) ? `Los enlaces cortos aún no están: falta poner ${FICHERO_ENLACES} en la base.` : error.message || 'No se ha podido acortar.'), { falta: faltaLaMigracion(error) })
  if (!esIdCorto(data)) throw new Error('La base no ha devuelto un enlace.')
  return data
}

export async function leerCorto(id) {
  if (!esIdCorto(id)) return null
  const { data, error } = await supabase.rpc('enlace_corto_leer', { p_id: id })
  if (error) throw Object.assign(new Error(faltaLaMigracion(error) ? `Los enlaces cortos aún no están: falta poner ${FICHERO_ENLACES} en la base.` : 'No se ha podido abrir el enlace: prueba otra vez en un momento.'), { falta: faltaLaMigracion(error) })
  const fila = Array.isArray(data) ? data[0] : data
  return fila?.tipo && fila?.carga ? { tipo: fila.tipo, carga: fila.carga } : null
}
