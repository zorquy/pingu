// Los logros de torneo los daba la página del torneo de la web, al abrirla con el torneo acabado:
// quien juega desde la app no los ganaba nunca (1737). Aquí se miran al entrar y al ver uno acabado,
// con la misma cuenta (js/torneos/palmares.js).
import { supabase } from '../base/supabase'
import { celebrarLogro } from '../puentes/celebrar'
import { addXP, getAllAchievements } from '../../../js/gamification.js'
import { HITOS, contarPalmares, hitosMerecidos } from '../../../js/torneos/palmares.js'

const lee = async (q) => { const { data, error } = await q; if (error) throw error; return data || [] }
let mirando = false
export async function mirarLogrosDeTorneo(yo, luego) {
  if (!yo || mirando) return
  mirando = true
  try {
    const [todos, L] = await Promise.all([getAllAchievements(), lee(supabase.from('user_profiles').select('achievements').eq('id', yo))])
    if (!L[0]) return
    const tengo = new Set(L[0].achievements || []), faltan = todos.filter((a) => HITOS.some((h) => h.id === a.id) && !tengo.has(a.id))
    if (!faltan.length) return
    // Quien se borró antes de la primera ronda no jugó.
    const mias = (await lee(supabase.from('tournament_registrations').select('tournament_id, status, dropped_after_round_id').eq('user_id', yo))).filter((r) => r.status !== 'dropped' || r.dropped_after_round_id)
    if (!mias.length) return
    const T = await lee(supabase.from('tournaments').select('id, podium').in('id', [...new Set(mias.map((r) => r.tournament_id))]).eq('status', 'finished'))
    if (!T.length) return
    const cortes = faltan.some((a) => a.id === 'torneo_top_cut') ? await lee(supabase.from('rounds').select('id').in('tournament_id', T.map((x) => x.id)).eq('phase', 'top_cut')) : []
    const topCut = cortes.length > 0 && (await lee(supabase.from('tournament_matches').select('id').in('round_id', cortes.map((r) => r.id)).or(`player_a_id.eq.${yo},player_b_id.eq.${yo}`).limit(1))).length > 0
    const merecidos = hitosMerecidos({ ...contarPalmares(T, yo), topCut }), nuevos = faltan.filter((a) => merecidos.includes(a.id))
    if (!nuevos.length) return
    const { error } = await supabase.from('user_profiles').update({ achievements: [...tengo, ...nuevos.map((a) => a.id)] }).eq('id', yo)
    if (error) return
    nuevos.forEach(celebrarLogro)
    const premio = nuevos.reduce((n, a) => n + (a.xp_reward || 0), 0)
    if (premio) await addXP(yo, premio)
    luego?.()
  } catch { /* se mira otra vez la próxima */ } finally { mirando = false }
}
