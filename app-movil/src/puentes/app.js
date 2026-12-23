// En lugar de js/app.js de la web (la cabecera, la sesión y los nombres): lo que de ahí
// piden los módulos compartidos, sin página.
import { supabase } from '../base/supabase'
export { avatarStyle, getInitial } from '../../../js/avatar.js'
export { escapeHtml } from '../../../js/html.js'
export const getSession = async () => (await supabase.auth.getSession()).data.session
export async function getProfile(id) {
  const { data } = await supabase.from('user_profiles').select('*').eq('id', id).maybeSingle()
  return data
}
export const profileUrl = (p) => (p?.username ? `/usuario/${encodeURIComponent(p.username)}` : `/usuario.html?id=${p?.id || ''}`)
export const burstConfetti = () => {}
export const achievementIconHtml = () => ''
