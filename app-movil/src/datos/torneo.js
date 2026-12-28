// Un torneo al momento: se trae entero de una vez, escucha su canal y cada botón es una función de
// la base. Lo del organizador son las mismas escrituras que hace la web (js/torneos/ronda.js).
import { ofrecerAvisos } from '../base/ofrecer'
import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { cliente, lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { usarSesion, usarYo } from '../base/sesion'
import { TERMINALES, emparejar, foto, mesaDe, movimientos, podioDe, rondaViva, siembra, siguienteDelCuadro, tablaDe } from './torneo-reglas'
import { puedeLlevar } from '../../../js/torneos/comun.js'

const clave = (slug, yo) => ['torneo', slug, yo]
async function traer(slug, yo) {
  const T = lanzar(await supabase.from('tournaments').select('*').eq('slug', slug).maybeSingle())
  if (!T) return { T: null }
  const [i, c, j, l] = await Promise.all([
    supabase.from('tournament_registrations').select('*').eq('tournament_id', T.id).order('registered_at'),
    supabase.rpc('torneo_ciclo', { p_torneo: T.id }),
    yo ? supabase.from('judge_applications').select('id, user_id, status').eq('tournament_id', T.id) : { data: [] },
    yo || T.status === 'finished' ? supabase.from('tournament_decklists').select('user_id, parsed_cards, raw_text, locked_at').eq('tournament_id', T.id) : { data: [] },
  ])
  let I = i.data || []
  if (i.error) I = lanzar(await supabase.from('tournament_registrations').select('id, tournament_id, user_id, status, registered_at, dropped_at, dropped_after_round_id').eq('tournament_id', T.id).order('registered_at'))
  const x = lanzar(c) || {}, bajas = new Map((x.bajas || []).map((b) => [b.id, b])); I = I.map((y) => ({ ...y, ...(bajas.get(y.id) || {}) }))
  const P = x.mesas || [], ids = [...new Set([...I.map((y) => y.user_id), ...P.flatMap((y) => [y.player_a_id, y.player_b_id]), T.admin_id].filter(Boolean))], G = []
  for (let k = 0; k < ids.length; k += 150) G.push(...((await supabase.from('user_profiles').select('id, username, display_name, avatar_url').in('id', ids.slice(k, k + 150))).data || []))
  const soyJuez = (j.data || []).some((y) => y.user_id === yo && y.status === 'approved')
  const C = yo ? (await supabase.from('judge_calls').select('*').eq('tournament_id', T.id).neq('status', 'resolved').order('created_at')).data || [] : []
  return { T, I, R: (x.rondas || []).sort((a, b) => a.round_number - b.round_number), P, S: x.resultados || [], Rep: x.reportes || [], G, J: j.data || [], L: l.data || [], C, soyJuez }
}
export function usarTorneo(slug) {
  const yo = usarYo(); const { perfil } = usarSesion(); const k = clave(slug, yo)
  const q = useQuery({ queryKey: k, refetchInterval: (x) => (x.state.data?.T?.status === 'in_progress' ? 20_000 : false), queryFn: () => traer(slug, yo) })
  const id = q.data?.T?.id, vivo = q.data?.T && !['finished', 'cancelled'].includes(q.data.T.status)
  useEffect(() => {
    if (!id || !vivo) return
    let va = null; const pronto = () => { clearTimeout(va); va = setTimeout(() => { cliente.invalidateQueries({ queryKey: k }); cliente.invalidateQueries({ queryKey: ['chat-mesa'] }) }, 250) }
    // Los dos caminos de la web: el canal del torneo y, por si acaso, sus tablas.
    const c = supabase.channel(`torneo:${id}`, { config: { private: true } }).on('broadcast', { event: 'cambio' }, pronto).subscribe()
    const f = `tournament_id=eq.${id}`; const t = supabase.channel(`torneo-app-${id}-${Math.round(performance.now())}`); for (const x of ['rounds', 'judge_calls', 'tournament_registrations']) t.on('postgres_changes', { event: '*', schema: 'public', table: x, filter: f }, pronto); t.subscribe()
    return () => { clearTimeout(va); supabase.removeChannel(c); supabase.removeChannel(t) }
  }, [id, vivo])
  const d = q.data?.T ? q.data : null
  const x = useMemo(() => {
    if (!d) return null
    const de = new Map(d.G.map((p) => [p.id, p])), tabla = tablaDe(d), ronda = rondaViva(d), ultima = d.R.at(-1) || null
    return { de, tabla, puesto: new Map(tabla.map((e, i) => [e.playerId, { ...e, i }])), mov: movimientos(d), ronda, ultima, mesa: mesaDe(d, ronda || ultima, yo), mia: d.I.find((i) => i.user_id === yo && i.status !== 'dropped') || null, activos: d.I.filter((i) => i.status === 'active'), lleva: puedeLlevar(perfil, d.T, yo), arbitra: puedeLlevar(perfil, d.T, yo, d.soyJuez) }
  }, [d, yo, perfil])
  return { ...q, d, ...x, nohay: q.data && !q.data.T, releer: () => cliente.invalidateQueries({ queryKey: k }) }
}
const rpc = async (f, a) => { const { data, error } = await supabase.rpc(f, a); if (error) throw new Error(String(error.message || '').length < 140 ? error.message : 'No se ha podido hacer'); return data }
const releer = (slug) => cliente.invalidateQueries({ queryKey: ['torneo', slug] })
export const accion = async (slug, f) => { try { return await f() } finally { await releer(slug) } }
// ── De quien juega ──
export const inscribirse = (T, tcg, cola, codigo) => accion(T.slug, () => rpc('torneos_inscribirse', { p_torneo: T.id, p_tcg_live: tcg, p_cola: cola, p_codigo: codigo || null }).then((r) => { ofrecerAvisos('torneo'); return r }))
// El rival no ha dicho que está y se acabó el tiempo: la base cierra la mesa (lo haría sola en menos de un minuto).
export const reclamarAusencia = (T, m) => accion(T.slug, () => rpc('torneos_reclamar_ausencia', { p_partida: m.id }))
export const darmeDeBaja = (T, i, ronda) => accion(T.slug, () => rpc('torneos_dar_de_baja', { p_inscripcion: i.id }))
export const estoy = (T, m) => accion(T.slug, () => rpc('torneos_checkin', { p_partida: m.id }))
export const reportar = (T, m, r, juego) => accion(T.slug, () => rpc('torneos_reportar', { p_partida: m.id, p_resultado: r, p_juego: juego }))
export const quitarReporte = (T, m, juego) => accion(T.slug, () => rpc('torneos_desreportar', { p_partida: m.id, p_juego: juego }))
export const confirmarPlaza = (T, i) => accion(T.slug, async () => lanzar(await supabase.from('tournament_registrations').update({ participation_confirmed_at: new Date().toISOString() }).eq('id', i.id).select('id')))
export const llamarJuez = (T, m, yo, motivo, detalle) => accion(T.slug, async () => lanzar(await supabase.from('judge_calls').insert({ tournament_id: T.id, match_id: m.id, created_by: yo, motivo, detalle: detalle?.trim() || null }).select('id')))
export const entregarLista = (T, yo, texto, cartas, antes) => accion(T.slug, async () => lanzar(await supabase.from('tournament_decklists').upsert({ tournament_id: T.id, user_id: yo, raw_text: texto, parsed_cards: cartas, submitted_at: new Date().toISOString(), locked_at: antes?.locked_at ?? (T.status === 'in_progress' ? new Date().toISOString() : null) }, { onConflict: 'tournament_id,user_id' }).select('id')))
// ── De quien lo lleva ──
const ahora = () => new Date().toISOString()
const alTablon = (T, texto) => supabase.rpc('torneos_tablon_escribir', { p_torneo: T.id, p_texto: texto, p_avisar: false, p_auto: true }).then(() => {}, () => {})
async function sentar(T, ronda, mesas, libre, cuadro) {
  if (mesas.length) lanzar(await supabase.from('tournament_matches').insert(mesas.map((p) => ({ round_id: ronda, table_number: p.tableNumber ?? p.bracketPosition, player_a_id: p.playerAId, player_b_id: p.playerBId, status: 'pending', is_bye: false, bracket_position: cuadro ? p.bracketPosition : null }))).select('id'))
  if (libre.length) { const F = lanzar(await supabase.from('tournament_matches').insert(libre.map((p) => ({ round_id: ronda, table_number: p.tableNumber ?? p.bracketPosition, player_a_id: p.playerAId, player_b_id: null, status: 'bye', is_bye: true, finished_at: ahora(), bracket_position: cuadro ? p.bracketPosition : null }))).select('id, player_a_id')); lanzar(await supabase.from('match_results').insert(F.map((m) => ({ match_id: m.id, result: 'bye', winner_id: m.player_a_id, resolved_by: null }))).select('id')) }
  if (!cuadro && mesas.length) await supabase.from('pairing_history').upsert(mesas.map((p) => { const [a, b] = [p.playerAId, p.playerBId].sort(); return { tournament_id: T.id, player_low_id: a, player_high_id: b, round_id: ronda } }), { onConflict: 'tournament_id,player_low_id,player_high_id', ignoreDuplicates: true })
}
const nuevaRonda = async (T, n, phase) => lanzar(await supabase.from('rounds').insert({ tournament_id: T.id, round_number: n, phase, status: 'pending' }).select('id').single()).id
export const conPuerta = (T) => T.modalidad === 'presencial' && (T.inscripcion || 'pedir') !== 'libre'
// Quién se quedaría fuera al emparejar la primera: en persona, quien no ha entrado; online, quien no
// ha mandado su lista o no ha dicho que viene.
export const seQuedanFuera = (d) => (d.R.length ? [] : conPuerta(d.T) ? d.I.filter((i) => ['active', 'waitlisted'].includes(i.status) && !i.entrada_at) : d.I.some((i) => 'participation_confirmed_at' in i) ? d.I.filter((i) => i.status === 'active' && (!i.participation_confirmed_at || !d.L.some((l) => l.user_id === i.user_id))) : [])
export const emparejarRonda = (d0) => accion(d0.T.slug, async () => {
  const T = d0.T
  if (!d0.R.length) {
    const fuera = seQuedanFuera(d0)
    if (conPuerta(T)) await rpc('torneos_cerrar_puerta', { p_torneo: T.id })
    else for (const i of fuera) await supabase.from('tournament_registrations').update({ status: 'dropped', dropped_at: ahora(), dropped_after_round_id: null }).eq('id', i.id).select('id')
  }
  // Quién sigue dentro se lee AHORA: alguien puede haberse retirado hace un segundo.
  const [I, R, H] = await Promise.all([supabase.from('tournament_registrations').select('id, user_id, status, dropped_at, dropped_after_round_id').eq('tournament_id', T.id), supabase.from('rounds').select('*').eq('tournament_id', T.id).order('round_number'), supabase.from('pairing_history').select('player_low_id, player_high_id').eq('tournament_id', T.id)])
  const d = { ...d0, I: lanzar(I), R: lanzar(R) }; if (d.R.some((r) => r.status !== 'finished')) throw new Error('Ya hay una ronda en marcha')
  if (d.I.filter((i) => i.status === 'active').length < 2) throw new Error('No quedan bastantes jugadores')
  const n = d.R.length + 1, p = emparejar(d, n, lanzar(H)), id = await nuevaRonda(T, n, 'swiss')
  await sentar(T, id, p.mesas, p.libre ? [{ tableNumber: p.mesas.length + 1, playerAId: p.libre }] : [])
  return p
})
export const sentarAMano = (d, r, a, b) => accion(d.T.slug, () => { const n = Math.max(0, ...d.P.filter((m) => m.round_id === r.id).map((m) => m.table_number)) + 1; return sentar(d.T, r.id, b ? [{ tableNumber: n, playerAId: a, playerBId: b }] : [], b ? [] : [{ tableNumber: n, playerAId: a }]) })
export const empezarRonda = (d, r) => accion(d.T.slug, async () => {
  const T = d.T, ya = ahora()
  lanzar(await supabase.from('rounds').update({ status: 'active', started_at: ya, ends_at: r.phase === 'swiss' ? new Date(Date.now() + T.round_time_minutes * 60000).toISOString() : null }).eq('id', r.id).select('id'))
  lanzar(await supabase.from('tournament_matches').update({ status: 'active' }).eq('round_id', r.id).eq('status', 'pending').select('id'))
  lanzar(await supabase.from('tournaments').update({ status: 'in_progress', current_round_id: r.id }).eq('id', T.id).select('id'))
  if (r.round_number === 1) await supabase.from('tournament_decklists').update({ locked_at: ya }).eq('tournament_id', T.id).is('locked_at', null)
  await alTablon(T, `${r.phase === 'swiss' ? `Ronda ${r.round_number}` : `Top cut, ronda ${r.round_number}`} en marcha · pareos publicados`)
})
async function terminar(d) {
  lanzar(await supabase.from('tournaments').update({ status: 'finished' }).eq('id', d.T.id).select('id'))
  const p = podioDe(d); if (p.length) await supabase.from('tournaments').update({ champion_id: p[0], podium: p }).eq('id', d.T.id)
  await alTablon(d.T, p.length ? `Torneo terminado · campeón: ${d.G.find((x) => x.id === p[0])?.username || ''}` : 'Torneo terminado'); return 'fin'
}
async function sembrar(d) {
  const I = lanzar(await supabase.from('tournament_registrations').select('id, user_id, status, dropped_at, dropped_after_round_id').eq('tournament_id', d.T.id)), S = d.T.top_cut_size ? siembra({ ...d, I }) : null
  if (!S) return terminar(d)
  await sentar(d.T, await nuevaRonda(d.T, d.R.length + 1, 'top_cut'), S, [], true); await alTablon(d.T, `Suizas completas · top ${S.length * 2} sembrado`); return 'top'
}
async function avanzar(d, r) {
  const x = siguienteDelCuadro(d, r); if (x.finished) return terminar(d)
  await sentar(d.T, await nuevaRonda(d.T, d.R.length + 1, 'top_cut'), x.pairings.filter((p) => !p.isBye), x.pairings.filter((p) => p.isBye), true); return 'top'
}
export const cerrarRonda = (d, r) => accion(d.T.slug, async () => {
  const M = d.P.filter((m) => m.round_id === r.id); if (M.some((m) => !TERMINALES.has(m.status))) throw new Error('Quedan mesas sin resultado')
  if (r.phase === 'top_cut' && M.some((m) => m.status === 'finished' && d.S.find((s) => s.match_id === m.id)?.result === 'draw')) throw new Error('En la final no puede haber empates')
  lanzar(await supabase.from('rounds').update({ status: 'finished', closed_at: ahora() }).eq('id', r.id).select('id')); await alTablon(d.T, `${r.phase === 'swiss' ? `Ronda ${r.round_number}` : `Top cut, ronda ${r.round_number}`} cerrada`)
  if (r.phase === 'top_cut') return avanzar(d, r)
  return r.round_number >= d.T.swiss_rounds ? sembrar(d) : 'ronda'
})
// Si se cortó la conexión justo al cerrar la última, la final se quedó sin crear: esto la crea.
export const seguirConLaFinal = (d) => accion(d.T.slug, () => (d.R.at(-1)?.phase === 'top_cut' ? avanzar(d, d.R.at(-1)) : sembrar(d)))
export const deshacerRonda = (d, r) => accion(d.T.slug, async () => {
  if (!lanzar(await supabase.from('rounds').delete().eq('id', r.id).select('id')).length) throw new Error('No se ha podido deshacer')
  if (d.R.length === 1) { if (r.started_at) await supabase.from('tournament_decklists').update({ locked_at: null }).eq('tournament_id', d.T.id); await supabase.from('tournaments').update({ status: 'registration_closed' }).eq('id', d.T.id) }
})
export const cambiarEstado = (T, status) => accion(T.slug, async () => lanzar(await supabase.from('tournaments').update({ status }).eq('id', T.id).select('id')))
export const resolverMesa = (d, m, resultado, lleva, yo) => accion(d.T.slug, async () => {
  if (!lleva && !TERMINALES.has(m.status)) return rpc('torneos_resolver_como_juez', { p_partida: m.id, p_resultado: resultado })
  const gana = ['a_wins', 'forfeit_b'].includes(resultado) ? m.player_a_id : ['b_wins', 'forfeit_a'].includes(resultado) ? m.player_b_id : null
  if (!lanzar(await supabase.from('tournament_matches').update({ status: resultado.startsWith('forfeit') ? resultado : 'finished', finished_at: ahora() }).eq('id', m.id).select('id')).length) throw new Error('Corregir una mesa cerrada es cosa de quien organiza')
  lanzar(await supabase.from('match_results').upsert({ match_id: m.id, result: resultado, winner_id: gana, resolved_by: yo }, { onConflict: 'match_id' }).select('id'))
  if (d.T.status === 'finished') await supabase.from('tournaments').update({ champion_id: null, podium: null }).eq('id', d.T.id)
})
export const atender = (T, c, yo) => accion(T.slug, async () => lanzar(await supabase.from('judge_calls').update({ status: 'in_progress', assigned_judge_id: yo }).eq('id', c.id).select('id')))
export const cerrarLlamada = (T, c, yo) => accion(T.slug, async () => lanzar(await supabase.from('judge_calls').update({ status: 'resolved', resolved_at: ahora(), assigned_judge_id: c.assigned_judge_id || yo }).eq('id', c.id).select('id')))
export const darEntrada = (T, usuario) => accion(T.slug, () => rpc('torneos_dar_entrada', { p_torneo: T.id, p_usuario: usuario }))
export const quitarEntrada = (T, usuario) => accion(T.slug, () => rpc('torneos_quitar_entrada', { p_torneo: T.id, p_usuario: usuario }))
export const avisarATodos = (T, texto) => accion(T.slug, () => rpc('torneos_tablon_escribir', { p_torneo: T.id, p_texto: texto, p_avisar: true, p_auto: false }))
export { foto }
