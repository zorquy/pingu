// BLOQUEAR Y REPORTAR (1674), lo que comparten la web y la app: quién tienes bloqueado, ponerlo y
// quitarlo, y mandar un reporte al equipo. Sin tocar la página: lo importa también app-movil.
import { supabase } from './supabase.js'

export const MOTIVOS = [
  ['acoso', 'Me acosa o me insulta'],
  ['estafa', 'Estafa o no ha cumplido un trato'],
  ['contenido', 'Contenido sexual o violento'],
  ['suplanta', 'Se hace pasar por otra persona'],
  ['spam', 'Publicidad o spam'],
  ['otro', 'Otra cosa'],
]
// Hasta que se ejecute la migración, la tabla no existe: se dice con `null` y nadie enseña el botón.
const sinTabla = (e) => /42P01|PGRST205|user_blocks/.test(`${e?.code} ${e?.message}`)

export async function misBloqueados(yo) {
  if (!yo) return new Set()
  const { data, error } = await supabase.from('user_blocks').select('bloqueado').eq('user_id', yo)
  if (error) return sinTabla(error) ? null : new Set()
  return new Set((data || []).map((x) => x.bloqueado))
}
export async function genteBloqueada(yo) {
  const B = await misBloqueados(yo)
  if (!B?.size) return []
  const { data } = await supabase.from('user_profiles').select('id, username, display_name, avatar_url').in('id', [...B])
  return data || []
}
export async function ponerBloqueo(yo, otro, si) {
  const { error } = si
    ? await supabase.from('user_blocks').insert({ user_id: yo, bloqueado: otro })
    : await supabase.from('user_blocks').delete().eq('user_id', yo).eq('bloqueado', otro)
  // Ya estaba bloqueada (otra pestaña, la app): es lo que se pedía.
  if (error && error.code !== '23505') throw error
}
export async function reportar(yo, tipo, id, motivo, detalle = '') {
  const texto = [MOTIVOS.find(([k]) => k === motivo)?.[1], detalle.trim()].filter(Boolean).join(': ').slice(0, 1000)
  const { error } = await supabase.from('content_reports').insert({ reporter_id: yo, content_type: tipo, content_id: id, reason: texto || null })
  if (error) throw error
}
