export const EXITO_PENDIENTE = 'pd-exito-pendiente'

export function avisarExito(motivo, win = globalThis.window) {
  if (!win) return
  try { win.sessionStorage.setItem(EXITO_PENDIENTE, motivo) } catch {}
  try { win.dispatchEvent(new win.CustomEvent('pd-exito', { detail: { motivo } })) } catch {}
}

const DIEZ = 'pd-exito-10-cartas'
export async function exitoDeColeccion(supabase, userId, win = globalThis.window) {
  try {
    if (!win || !userId || win.localStorage.getItem(DIEZ)) return
    const { count, error } = await supabase.from('user_collection').select('id', { count: 'exact', head: true }).eq('user_id', userId)
    if (error || (count || 0) < 10) return
    win.localStorage.setItem(DIEZ, '1')
    avisarExito('cartas', win)
  } catch {}
}
