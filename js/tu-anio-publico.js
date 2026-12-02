// «TU 2026» — EL ENLACE PÚBLICO (tanda 1518, PINGU: «solo si lo activas al
// compartir»). Encenderlo en la hoja de compartir guarda una FOTO de tu
// resumen en `tu_anio_publico` (resumenPublico: sin euros salvo que los
// enseñes); apagarlo la borra. Quien abre /tu-2026/<usuario> lee esa foto y
// nada más. Pequeño a propósito: la página de un amigo que entra sin cuenta
// no baja nada de Mi colección.
import { supabase } from './supabase.js'
import { sinMigracion } from './sin-migracion.js'
import { resumenPublico, ANIO } from './tu-anio-puro.js'

// Devuelve true si ha quedado guardado.
export async function publicarTuAnio(r, { euros = false, uid } = {}) {
  if (!uid || !r) return false
  const { error } = await supabase.from('tu_anio_publico').upsert({ user_id: uid, anio: r.anio || ANIO, resumen: resumenPublico(r, { euros }), actualizado: new Date().toISOString() }, { onConflict: 'user_id,anio' })
  if (error && !sinMigracion(error)) throw error
  return !error
}

export async function retirarTuAnio({ uid, anio = ANIO } = {}) {
  if (!uid) return false
  const { error } = await supabase.from('tu_anio_publico').delete().eq('user_id', uid).eq('anio', anio)
  if (error && !sinMigracion(error)) throw error
  return !error
}

// ¿Lo tengo ya público? Para que el botón salga encendido si ya lo estaba.
export async function tengoPublico({ uid, anio = ANIO } = {}) {
  if (!uid) return false
  const { data, error } = await supabase.from('tu_anio_publico').select('user_id').eq('user_id', uid).eq('anio', anio).limit(1)
  return !error && Boolean(data?.length)
}

// El año de alguien por su usuario: { perfil, r } o null si no lo ha hecho
// público (o no existe, o la tabla aún no está).
export async function leerTuAnioPublico(usuario, anio = ANIO) {
  if (!usuario) return null
  const { data: perfiles } = await supabase.from('user_profiles').select('id, username, display_name, avatar_url').eq('username', usuario).limit(1)
  const perfil = perfiles?.[0]
  if (!perfil) return null
  const { data, error } = await supabase.from('tu_anio_publico').select('resumen, actualizado').eq('user_id', perfil.id).eq('anio', anio).limit(1)
  if (error || !data?.length) return null
  return { perfil, r: { ...data[0].resumen, anio, ajeno: true, usuario: perfil.username, nombre: perfil.display_name || perfil.username } }
}

// Las cifras de toda la comunidad (1519): las calcula la base cada noche en
// `tu_anio_comunidad` y las lee todo el mundo. Sin la migración, null y la
// página no enseña esa parte.
export async function comunidadDe(anio = ANIO) {
  const { data, error } = await supabase.from('tu_anio_comunidad').select('datos').eq('anio', anio).limit(1)
  if (error || !data?.length) return null
  return data[0].datos || null
}
