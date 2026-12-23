// Avisos y mensajes sin leer, para los puntos rojos.
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../base/supabase'
import { usarYo } from '../base/sesion'

export function usarNoLeidos() {
  const yo = usarYo()
  const { data } = useQuery({ queryKey: ['no-leidos', yo], enabled: Boolean(yo), refetchInterval: 60_000, meta: { guardar: false }, queryFn: async () => {
    const [a, c, m] = await Promise.all([
      supabase.from('user_notifications').select('id', { count: 'exact', head: true }).eq('recipient_id', yo).is('read_at', null),
      supabase.from('conversation_participants').select('conversation_id, last_read_at').eq('user_id', yo),
      supabase.from('private_messages').select('conversation_id, sender_id, created_at').neq('sender_id', yo).order('created_at', { ascending: false }).limit(200),
    ])
    const leido = new Map((c.data || []).map((x) => [x.conversation_id, x.last_read_at]))
    return { avisos: a.count || 0, mensajes: new Set((m.data || []).filter((x) => leido.has(x.conversation_id) && (!leido.get(x.conversation_id) || x.created_at > leido.get(x.conversation_id))).map((x) => x.conversation_id)).size }
  } })
  return data || { avisos: 0, mensajes: 0 }
}
