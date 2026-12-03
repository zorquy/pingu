import { supabase } from './supabase.js'

export async function marcasDeLectura(userId) {
  const vacio = { porTema: {}, todoHasta: null, hayDatos: false, mio: userId || null }
  if (!userId) return vacio
  try {
    const [lecturas, perfil] = await Promise.all([
      supabase.from('forum_thread_reads').select('thread_id, last_read_at').eq('user_id', userId),
      supabase.from('user_profiles').select('forum_read_all_at').eq('id', userId).maybeSingle(),
    ])
    if (lecturas.error) return vacio
    const porTema = {}
    ;(lecturas.data || []).forEach((f) => {
      porTema[f.thread_id] = f.last_read_at
    })
    return { porTema, todoHasta: perfil.data?.forum_read_all_at || null, hayDatos: true, mio: userId }
  } catch {
    return vacio
  }
}

export function estaSinLeer(tema, marcas) {
  if (!marcas?.hayDatos || !tema?.last_post_at) return false
  if (tema.last_post_author_id && marcas.mio && tema.last_post_author_id === marcas.mio) return false
  const propia = marcas.porTema[tema.id]
  const referencia = [propia, marcas.todoHasta].filter(Boolean).sort().pop()
  if (!referencia) return true
  return new Date(tema.last_post_at) > new Date(referencia)
}

export async function sinLeerPorForo(marcas, { tope = 1000 } = {}) {
  if (!marcas?.hayDatos) return {}
  try {
    let q = supabase
      .from('forum_threads')
      .select('id, board_id, last_post_at, last_post_author_id')
      .not('last_post_at', 'is', null)
      .order('last_post_at', { ascending: false })
      .limit(tope)
    if (marcas.todoHasta) q = q.gt('last_post_at', marcas.todoHasta)
    const { data, error } = await q
    if (error) return {}
    const cuenta = {}
    ;(data || []).forEach((t) => {
      if (!estaSinLeer(t, marcas)) return
      cuenta[t.board_id] = (cuenta[t.board_id] || 0) + 1
    })
    return cuenta
  } catch {
    return {}
  }
}

export async function marcarLeido(userId, threadId) {
  if (!userId || !threadId) return
  try {
    await supabase
      .from('forum_thread_reads')
      .upsert({ user_id: userId, thread_id: threadId, last_read_at: new Date().toISOString() }, { onConflict: 'user_id,thread_id' })
  } catch {
    // Sin migración todavía.
  }
}

export async function marcarTodoLeido(userId) {
  if (!userId) return false
  try {
    const { error } = await supabase
      .from('user_profiles')
      .update({ forum_read_all_at: new Date().toISOString() })
      .eq('id', userId)
    return !error
  } catch {
    return false
  }
}

// ── Suscripciones ──

export async function estaSuscrito(userId, threadId) {
  if (!userId || !threadId) return false
  try {
    const { data, error } = await supabase
      .from('forum_subscriptions')
      .select('thread_id')
      .eq('user_id', userId)
      .eq('thread_id', threadId)
      .maybeSingle()
    return !error && !!data
  } catch {
    return false
  }
}

export async function suscribir(userId, threadId) {
  if (!userId || !threadId) return false
  try {
    const { error } = await supabase
      .from('forum_subscriptions')
      .upsert({ user_id: userId, thread_id: threadId }, { onConflict: 'user_id,thread_id' })
    return !error
  } catch {
    return false
  }
}

export async function desuscribir(userId, threadId) {
  if (!userId || !threadId) return false
  try {
    const { error } = await supabase
      .from('forum_subscriptions')
      .delete()
      .eq('user_id', userId)
      .eq('thread_id', threadId)
    return !error
  } catch {
    return false
  }
}

export async function avisarSuscritos(threadId, postId, titulo, yaAvisados = []) {
  if (!threadId || !postId) return 0
  const base = { p_thread: threadId, p_post: postId, p_titulo: titulo || '' }
  try {
    let { data, error } = await supabase.rpc('forum_avisar_suscritos', { ...base, p_ya_avisados: [...yaAvisados] })
    if (error && /PGRST202|p_ya_avisados|Could not find the function/i.test(`${error.code} ${error.message}`)) ({ data, error } = await supabase.rpc('forum_avisar_suscritos', base))
    return error ? 0 : data || 0
  } catch {
    return 0
  }
}
