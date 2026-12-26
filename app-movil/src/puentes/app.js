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
// Los mismos que en js/app.js: el nombre de usuario de una cuenta nueva (1699).
export const slugify = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 80)
export async function uniqueUsername(base, menos) {
  const limpio = slugify(base) || 'user'
  let c = supabase.from('user_profiles').select('username').ilike('username', `${limpio}%`)
  if (menos) c = c.neq('id', menos)
  const { data, error } = await c
  if (error) throw error
  const cogidos = new Set((data || []).map((r) => (r.username || '').toLowerCase()))
  if (!cogidos.has(limpio)) return limpio
  let i = 2
  while (cogidos.has(`${limpio}-${i}`)) i++
  return `${limpio}-${i}`
}
