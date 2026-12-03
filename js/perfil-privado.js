
export async function leerPrivado(supabase, userId) {
  if (!userId) return { saved_guides: [], referred_by: null, privado: false }
  const r = await supabase.from('user_privado').select('saved_guides, referred_by').eq('user_id', userId).maybeSingle()
  if (!r.error && r.data) return { saved_guides: r.data.saved_guides || [], referred_by: r.data.referred_by || null, privado: true }
  const p = await supabase.from('user_profiles').select('saved_guides, referred_by').eq('id', userId).maybeSingle()
  const error = p.error && p.error.code !== '42703' ? p.error : null
  return { saved_guides: (!p.error && p.data?.saved_guides) || [], referred_by: (!p.error && p.data?.referred_by) || null, privado: false, error }
}

export async function guardarGuias(supabase, userId, guias, privado) {
  const { error } = privado
    ? await supabase.from('user_privado').update({ saved_guides: guias, updated_at: new Date().toISOString() }).eq('user_id', userId)
    : await supabase.from('user_profiles').update({ saved_guides: guias }).eq('id', userId)
  return error || null
}

// Guardar o quitar una guía: lee, cambia y escribe por el mismo camino.
export async function cambiarGuardada(supabase, userId, guideId, guardar) {
  const p = await leerPrivado(supabase, userId)
  const antes = p.saved_guides || []
  const guias = guardar ? [...new Set([...antes, guideId])] : antes.filter((id) => id !== guideId)
  const error = await guardarGuias(supabase, userId, guias, p.privado)
  return { error, guias }
}

// «Una función que no existe» (sin la migración): PGRST202 o 42883.
const faltaFuncion = (e) => !!e && (e.code === 'PGRST202' || e.code === '42883' || /could not find the function|does not exist/i.test(e.message || ''))

// Quién te invitó, una sola vez. Sin la migración, como antes.
export async function ponerPadrino(supabase, userId, padrinoId) {
  const r = await supabase.rpc('poner_padrino', { p_padrino: padrinoId })
  if (!r.error) return !!r.data
  if (!faltaFuncion(r.error)) return false
  const { error } = await supabase.from('user_profiles').update({ referred_by: padrinoId }).eq('id', userId).is('referred_by', null)
  return !error
}

// A quién has invitado tú: { lista, error }. Lo público de cada uno.
export async function misInvitados(supabase, userId, { limite = null } = {}) {
  const r = await supabase.rpc('mis_invitados')
  if (!r.error) {
    const lista = Array.isArray(r.data) ? r.data : []
    return { lista: limite ? lista.slice(0, limite) : lista, total: lista.length, error: null }
  }
  if (!faltaFuncion(r.error)) return { lista: [], total: null, error: r.error }
  let q = supabase.from('user_profiles').select('id, username, display_name, avatar_url, created_at', { count: 'exact' }).eq('referred_by', userId).order('created_at', { ascending: false })
  if (limite) q = q.limit(limite)
  const { data, count, error } = await q
  return { lista: data || [], total: error ? null : count ?? (data || []).length, error: error || null }
}
