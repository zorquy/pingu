import { supabase } from './supabase.js'
import { COLUMNAS_RANGO } from './rangos.js'
import { misBloqueados } from './bloqueos.js'
import { cuentaNoLeidos, ordenarConversaciones, propuestaDe } from './mensajes-puro.js'

export async function findOrCreateConversation(myId, otherId) {
  if (myId === otherId) throw new Error('No puedes escribirte mensajes a ti mismo.')

  const { data: mine } = await supabase.from('conversation_participants').select('conversation_id').eq('user_id', myId)
  const myConvIds = (mine || []).map((r) => r.conversation_id)
  if (myConvIds.length > 0) {
    const { data: shared } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', otherId)
      .in('conversation_id', myConvIds)
    if (shared && shared.length > 0) return shared[0].conversation_id
  }

  const conversationId = crypto.randomUUID()
  await supabase.from('conversations').insert({ id: conversationId })
  await supabase.from('conversation_participants').insert({ conversation_id: conversationId, user_id: myId })
  await supabase.from('conversation_participants').insert({ conversation_id: conversationId, user_id: otherId })
  return conversationId
}

export async function listConversations(myId) {
  const { data: myRows } = await supabase.from('conversation_participants').select('*').eq('user_id', myId)
  const rows = myRows || []
  if (rows.length === 0) return []
  const convIds = rows.map((r) => r.conversation_id)
  const lastReadByConv = Object.fromEntries(rows.map((r) => [r.conversation_id, r.last_read_at]))
  const filaPorConv = Object.fromEntries(rows.map((r) => [r.conversation_id, r]))

  const [{ data: otherParticipants }, { data: messages }, bloqueados] = await Promise.all([
    supabase.from('conversation_participants').select('conversation_id, user_id').in('conversation_id', convIds).neq('user_id', myId),
    supabase.from('private_messages').select('*').in('conversation_id', convIds).order('created_at', { ascending: false }),
    misBloqueados(myId).catch(() => null),
  ])

  const otherIdByConv = Object.fromEntries((otherParticipants || []).map((p) => [p.conversation_id, p.user_id]))
  const otherIds = [...new Set(Object.values(otherIdByConv))]
  const { data: profiles } =
    otherIds.length > 0
      ? await supabase.from('user_profiles').select('id, username, display_name, avatar_url, tipo').in('id', otherIds)
      : { data: [] }
  const profileById = Object.fromEntries((profiles || []).map((p) => [p.id, p]))

  const lastMessageByConv = {}
  for (const m of messages || []) {
    if (!lastMessageByConv[m.conversation_id]) lastMessageByConv[m.conversation_id] = m
  }

  const porConv = {}
  for (const m of messages || []) (porConv[m.conversation_id] ||= []).push(m)

  // Con quien has bloqueado (1674) no sale en la lista; al desbloquear, vuelve con todo.
  return ordenarConversaciones(
    convIds.filter((id) => !bloqueados?.has(otherIdByConv[id])).map((id) => {
      const lastMessage = lastMessageByConv[id] || null
      const lastReadAt = lastReadByConv[id]
      const noLeidos = cuentaNoLeidos(porConv[id], myId, lastReadAt)
      const unread = noLeidos > 0
      const fila = filaPorConv[id] || {}
      // «Tratos» (1221): una conversación por la que ha pasado una propuesta.
      const conTrato = (porConv[id] || []).some((m) => propuestaDe(m))
      return { conversationId: id, otherProfile: profileById[otherIdByConv[id]] || null, lastMessage, unread, noLeidos, conTrato, fijadaAt: fila.fijada_at || null, archivadaAt: fila.archivada_at || null, conFijar: 'fijada_at' in fila }
    })
  )
}

export async function loadThreadMessages(conversationId) {
  const { data } = await supabase.from('private_messages').select('*').eq('conversation_id', conversationId).order('created_at', { ascending: true })
  return data || []
}

export async function isParticipant(conversationId, myId) {
  const { data } = await supabase
    .from('conversation_participants')
    .select('user_id')
    .eq('conversation_id', conversationId)
    .eq('user_id', myId)
    .maybeSingle()
  return !!data
}

export async function markConversationRead(conversationId, myId) {
  await supabase.from('conversation_participants').update({ last_read_at: new Date().toISOString() }).eq('conversation_id', conversationId).eq('user_id', myId)
}

export async function sendMessage(conversationId, senderId, body, adjuntos = [], replyTo = null) {
  const fila = { conversation_id: conversationId, sender_id: senderId, body: body || '' }
  if (adjuntos?.length) fila.adjuntos = adjuntos
  if (replyTo) fila.reply_to_id = replyTo
  const { error } = await supabase.from('private_messages').insert(fila)
  if (error) throw error
}

export async function deleteMessage(messageId) {
  const { error } = await supabase
    .from('private_messages')
    .update({ deleted_at: new Date().toISOString(), body: '', adjuntos: [] })
    .eq('id', messageId)
  if (!error) return
  const { error: e2 } = await supabase.from('private_messages').delete().eq('id', messageId)
  if (e2) throw e2
}

export async function otherLastReadAt(conversationId, myId) {
  const { data } = await supabase
    .from('conversation_participants')
    .select('last_read_at')
    .eq('conversation_id', conversationId)
    .neq('user_id', myId)
    .maybeSingle()
  return data?.last_read_at || null
}

export async function getOtherParticipant(conversationId, myId) {
  const { data } = await supabase.from('conversation_participants').select('user_id').eq('conversation_id', conversationId).neq('user_id', myId).maybeSingle()
  if (!data) return null
  const { data: profile } = await supabase
    .from('user_profiles')
    .select(`id, username, display_name, avatar_url, ${COLUMNAS_RANGO}`)
    .eq('id', data.user_id)
    .single()
  return profile
}

export async function miFilaDeConversacion(conversationId, myId) {
  const { data } = await supabase.from('conversation_participants').select('*').eq('conversation_id', conversationId).eq('user_id', myId).maybeSingle()
  return data || null
}

export async function ponerEnConversacion(conversationId, myId, que, si) {
  const ahora = si ? new Date().toISOString() : null
  const cambios = que === 'fijar' ? { fijada_at: ahora, ...(si ? { archivada_at: null } : {}) } : { archivada_at: ahora, ...(si ? { fijada_at: null } : {}) }
  const { error } = await supabase.from('conversation_participants').update(cambios).eq('conversation_id', conversationId).eq('user_id', myId)
  if (error) throw error
  return cambios
}

export async function reaccionesDe(conversationId) {
  const { data, error } = await supabase.from('private_message_reactions').select('message_id, user_id, kind').eq('conversation_id', conversationId)
  return error ? null : data || []
}

// Poner, cambiar o quitar la tuya (una por mensaje): `kind` null la quita.
export async function reaccionar({ messageId, conversationId, myId, kind, actual }) {
  if (!kind) {
    const { error } = await supabase.from('private_message_reactions').delete().eq('message_id', messageId).eq('user_id', myId)
    if (error) throw error
    return
  }
  const q = actual
    ? supabase.from('private_message_reactions').update({ kind }).eq('message_id', messageId).eq('user_id', myId)
    : supabase.from('private_message_reactions').insert({ message_id: messageId, conversation_id: conversationId, user_id: myId, kind })
  const { error } = await q
  if (error) throw error
}
