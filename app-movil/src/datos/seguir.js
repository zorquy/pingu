// Seguir a alguien: se marca al tocar y se deshace si no llega.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { vibrar } from '../piezas/Toque'

export function usarSigo(id) {
  const yo = usarYo(); const qc = useQueryClient(); const k = ['sigo-a', id, yo]
  const si = useQuery({ queryKey: k, enabled: Boolean(yo && id && id !== yo), queryFn: async () => Boolean((await supabase.from('user_follows').select('following_id').eq('follower_id', yo).eq('following_id', id).maybeSingle()).data) }).data
  const cambiar = async () => { const ahora = !si; vibrar('golpe'); qc.setQueryData(k, ahora); const { error } = ahora ? await supabase.from('user_follows').insert({ follower_id: yo, following_id: id }) : await supabase.from('user_follows').delete().eq('follower_id', yo).eq('following_id', id); if (error) { qc.setQueryData(k, !ahora); avisar('No se ha podido guardar', 'error') } }
  return [Boolean(si), cambiar]
}
