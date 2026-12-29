// La cara de cada aviso (1738): la foto de la carta, quien te escribe o el logro. Sale del enlace del aviso,
// que ya dice de qué va; si no se sabe con seguridad quién ha sido, se queda su icono.
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../base/supabase'
import { usarYo } from '../base/sesion'
import { pantallaDe } from '../enlaces'
import { getAllAchievements } from '../../../js/gamification.js'
const GENTE = 'id, username, display_name, avatar_url'
const unos = (L) => [...new Set(L.filter(Boolean))].slice(0, 80)
const pedir = async (hay, f) => { if (!hay.length) return []; try { return (await f(hay)).data || [] } catch { return [] } }
export async function carasDeAvisos(avisos, yo) {
  const D = avisos.map((x) => { const p = x.link ? pantallaDe(x.link) : null; return { x, n: p?.[0], d: p?.[1] || {} } }), de = (n, f) => unos(D.filter((y) => y.n === n).map(f))
  const [cartas, tratos, mensajes, temas, salas, sets, logros] = await Promise.all([
    pedir(unos([...de('Carta', (y) => y.d.id), ...de('Tienda', (y) => y.d.carta)]), (L) => supabase.from('tcg_cards').select('*, tcg_sets(*)').in('id', L)),
    pedir(de('Trato', (y) => y.d.id), (L) => supabase.from('trade_offers').select('id, de, para').in('id', L)),
    pedir(de('Tema', (y) => (y.d.mensaje !== 'ultimo' ? y.d.mensaje : null)), (L) => supabase.from('forum_posts').select('id, author_id').in('id', L)),
    pedir(de('Tema', (y) => y.d.id), (L) => supabase.from('forum_threads').select('id, last_post_author_id, last_post_at').in('id', L)),
    pedir(de('Conversacion', (y) => y.d.id), (L) => supabase.from('conversation_participants').select('conversation_id, user_id').in('conversation_id', L).neq('user_id', yo)),
    pedir(de('Expansion', (y) => y.d.id), (L) => supabase.from('tcg_sets').select('id, logo_scrydex, logo_tcggo').in('id', L)),
    D.some((y) => y.x.type === 'logro') ? getAllAchievements().catch(() => []) : [],
  ])
  // De un tema sin decir qué mensaje, solo si el último es el de ese aviso: si no, saldría la cara de otro.
  const delTema = (y) => { const m = mensajes.find((p) => p.id === y.d.mensaje); if (m) return m.author_id; const h = temas.find((p) => p.id === y.d.id); return h && Math.abs(new Date(h.last_post_at) - new Date(y.x.created_at)) < 60_000 ? h.last_post_author_id : null }
  const quien = (y) => { if (y.n === 'Trato') { const o = tratos.find((z) => z.id === y.d.id); return o && (o.de === yo ? o.para : o.de) } if (y.n === 'Conversacion') return salas.find((z) => z.conversation_id === y.d.id)?.user_id; if (y.n === 'Tema' && /^forum_(?!reaction)/.test(y.x.type)) return delTema(y); return null }
  const ids = new Map(D.map((y) => [y.x.id, quien(y)])), nombres = de('Persona', (y) => y.d.username)
  const [G, U] = await Promise.all([pedir(unos([...ids.values()]).filter((z) => z !== yo), (L) => supabase.from('user_profiles').select(GENTE).in('id', L)), pedir(nombres, (L) => supabase.from('user_profiles').select(GENTE).in('username', L))])
  const caras = {}
  for (const y of D) {
    const c = cartas.find((z) => z.id === (y.n === 'Tienda' ? y.d.carta : y.n === 'Carta' ? y.d.id : null)), s = y.n === 'Expansion' && sets.find((z) => z.id === y.d.id)
    const g = G.find((z) => z.id === ids.get(y.x.id)) || (y.n === 'Persona' && U.find((z) => z.username === y.d.username && z.id !== yo))
    const l = y.x.type === 'logro' && logros.find((z) => String(y.x.title).endsWith(`: ${z.title}`))
    if (l) caras[y.x.id] = { logro: { id: l.id, rarity: l.rarity, emoji: l.emoji } }
    else if (c) caras[y.x.id] = { carta: c }
    else if (g) caras[y.x.id] = { gente: g }
    else if (s?.logo_scrydex || s?.logo_tcggo) caras[y.x.id] = { logo: s.logo_scrydex || s.logo_tcggo }
  }
  return caras
}
export function usarCarasDeAvisos(avisos) {
  const yo = usarYo(), L = avisos || []
  return useQuery({ queryKey: ['caras-de-avisos', yo, L[0]?.id, L.length], enabled: Boolean(yo && L.length), staleTime: 10 * 60_000, placeholderData: (x) => x, queryFn: () => carasDeAvisos(L, yo) }).data || {}
}
