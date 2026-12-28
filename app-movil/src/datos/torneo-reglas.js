// Lo que se deduce de un torneo: quién va primero, qué toca hacer y quién juega contra quién. Sin
// pantalla ni red, para probarlo. Los emparejamientos y la clasificación son el motor de la web.
import { ManualPairingRequired, activePlayersForRound, advanceTopCut, computeStandings, pairRound1, pairSwissRound, reconcileReports, seedTopCut, serieBo3 } from '../../../js/torneos/motor.js'
import { TERMINALES, cierreDeCheckin, progresoDeMesas } from '../../../js/torneos/mesas.js'

export { TERMINALES }
// d: { T, I (inscripciones), R (rondas), P (mesas), S (resultados), Rep (reportes) }
export const resultadoDe = (d, id) => d.S.find((r) => r.match_id === id) || null
export const outcomeDe = (d, m) => (m.status === 'finished' ? resultadoDe(d, m.id)?.result || 'draw' : m.status)
export const numeroDe = (d, id) => d.R.find((r) => r.id === id)?.round_number ?? null
export const ganaDe = (d, m) => { const o = outcomeDe(d, m); return !TERMINALES.has(m.status) ? null : o === 'a_wins' || o === 'forfeit_b' || o === 'bye' ? 'a' : o === 'b_wins' || o === 'forfeit_a' ? 'b' : null }
export const foto = (d, n) => ({
  pairingSeed: d.T.pairing_seed, currentRoundNumber: n,
  players: d.I.filter((i) => i.status !== 'waitlisted').map((i) => ({ id: i.user_id, dropped: i.status === 'dropped', droppedAfterRoundNumber: i.dropped_after_round_id ? numeroDe(d, i.dropped_after_round_id) : null })),
  matches: d.P.filter((m) => TERMINALES.has(m.status)).map((m) => ({ roundNumber: numeroDe(d, m.round_id), tableNumber: m.table_number, playerAId: m.player_a_id, playerBId: m.player_b_id, outcome: outcomeDe(d, m), finishedAt: m.finished_at })),
})
const suizas = (d) => ({ ...d, P: d.P.filter((m) => d.R.find((r) => r.id === m.round_id)?.phase !== 'top_cut') })
export const tablaDe = (d) => (d.P.length ? computeStandings(foto(suizas(d), d.R.length)) : [])
// La tabla de antes de la última ronda suiza cerrada, para decir quién sube y quién baja.
export function movimientos(d) {
  const S = d.R.filter((r) => r.phase === 'swiss' && r.status !== 'pending'), u = S.at(-1); if (!u || S.length < 2) return new Map()
  const antes = tablaDe({ ...d, P: d.P.filter((m) => m.round_id !== u.id) }), ahora = tablaDe(d), de = new Map(antes.map((e, i) => [e.playerId, i]))
  return new Map(ahora.map((e, i) => [e.playerId, (de.get(e.playerId) ?? i) - i]))
}
export const recordDe = (e) => (e ? `${e.wins}-${e.losses}-${e.draws}` : '0-0-0')
export const rondaViva = (d) => d.R.find((r) => r.status !== 'finished') || null
export const nombreDeRonda = (d, r) => { if (!r) return ''; if (r.phase !== 'top_cut') return `Ronda ${r.round_number}`; const n = d.P.filter((m) => m.round_id === r.id).length; return n <= 1 ? 'La final' : n === 2 ? 'Semifinales' : n <= 4 ? 'Cuartos' : `Top ${n * 2}` }
export const mesaDe = (d, r, u) => (r ? d.P.find((m) => m.round_id === r.id && (m.player_a_id === u || m.player_b_id === u)) || null : null)
export const alMejorDe = (d, r) => Number(r?.phase === 'top_cut' ? d.T.top_cut_bo : d.T.swiss_bo) || 1
export const conCheckin = (d) => (Number(d.T.checkin_minutes) || 0) > 0
// En qué está tu mesa: lo que has dicho, lo que ya está confirmado y lo que toca marcar ahora.
export function tuMesa(d, r, m, yo) {
  if (!m) return null
  const soyA = m.player_a_id === yo, bo = alMejorDe(d, r), rep = d.Rep.filter((x) => x.match_id === m.id), n0 = (x) => x.game_number ?? 0
  const mio = (n) => rep.find((x) => n0(x) === n && x.reporter_id === yo)?.result || null, suyo = (n) => rep.find((x) => n0(x) === n && x.reporter_id !== yo)?.result || null
  const listo = soyA ? m.check_in_a_at : m.check_in_b_at, listoEl = soyA ? m.check_in_b_at : m.check_in_a_at
  const base = { soyA, bo, listo, listoEl, rival: soyA ? m.player_b_id : m.player_a_id }
  if (m.status === 'bye') return { ...base, fase: 'libre' }
  if (TERMINALES.has(m.status)) { const g = ganaDe(d, m); return { ...base, fase: 'fin', como: g == null ? (m.status === 'forfeit_both' ? 'pierde' : 'empate') : (g === 'a') === soyA ? 'gana' : 'pierde' } }
  if (r.status !== 'active') return { ...base, fase: 'pronto' }
  if (m.status === 'disputed') return { ...base, fase: 'disputa' }
  if (conCheckin(d) && !listo && Date.now() < cierreDeCheckin(r, d.T.checkin_minutes)) return { ...base, fase: 'estoy', hasta: cierreDeCheckin(r, d.T.checkin_minutes) }
  // Tú estás y tu rival no (1720): hasta cuándo se le espera. Sin check-in no se espera a nadie.
  if (conCheckin(d) && listo && !listoEl) Object.assign(base, { falta: cierreDeCheckin(r, d.T.checkin_minutes) })
  if (bo !== 3) return { ...base, fase: mio(0) ? 'espera' : 'juega', juego: 0, dicho: mio(0), rivalDice: suyo(0), marcador: null }
  const conf = {}; for (const n of [1, 2, 3]) { const a = rep.find((x) => n0(x) === n && x.reporter_id === m.player_a_id), b = rep.find((x) => n0(x) === n && x.reporter_id === m.player_b_id); const c = a && b && reconcileReports(a.result, b.result); if (c) conf[n] = c.result }
  const s = serieBo3(conf), juego = s.siguiente || 3
  return { ...base, fase: mio(juego) ? 'espera' : 'juega', juego, dicho: mio(juego), rivalDice: suyo(juego), marcador: soyA ? [s.ganadasA, s.ganadasB] : [s.ganadasB, s.ganadasA], confirmados: Object.fromEntries(Object.entries(conf).map(([k, v]) => [k, v === 'draw' ? 'empate' : (v === 'a_wins') === soyA ? 'gana' : 'pierde'])) }
}
export const ESTADO_MESA = { fin: ['#22a06b', 'Terminada'], va: ['#9d7bf5', 'Jugando'], raro: ['#e5484d', 'No coinciden'], falta: ['#f0a940', 'Falta gente'], confirma: ['#7cbae4', 'Por confirmar'], pronto: ['#8394a0', 'Sin empezar'] }
export function estadoDeMesa(d, r, m) {
  if (TERMINALES.has(m.status)) return 'fin'
  if (m.status === 'disputed') return 'raro'
  if (m.status === 'awaiting_confirmation') return 'confirma'
  if (m.status === 'pending' || r.status === 'pending') return 'pronto'
  if (conCheckin(d) && !(m.check_in_a_at && m.check_in_b_at)) return 'falta'
  return 'va'
}
// El siguiente paso de quien lo lleva: un solo botón, siempre el que toca.
export function pasoDeQuienLleva(d) {
  const { T } = d, r = rondaViva(d), activos = d.I.filter((i) => i.status === 'active').length
  if (T.format === 'league') return { que: null, texto: 'Las ligas se emparejan en la web' }
  if (['finished', 'cancelled'].includes(T.status)) return { que: null }
  if (T.status === 'draft') return { que: 'abrir', texto: 'Abrir inscripciones' }
  if (r) {
    const M = d.P.filter((m) => m.round_id === r.id)
    if (r.status === 'pending') { const s = sinMesa(d, r); return s.length ? { que: 'aMano', texto: `Sentar a ${s.length}`, sueltos: s } : { que: 'empezar', texto: `Empezar ${nombreDeRonda(d, r).toLowerCase()}`, ronda: r } }
    const faltan = M.filter((m) => !TERMINALES.has(m.status)), p = progresoDeMesas(M)
    const ultima = r.phase === 'swiss' ? r.round_number >= T.swiss_rounds && !T.top_cut_size : p.total <= 1
    return { que: 'cerrar', texto: ultima ? 'Terminar el torneo' : 'Cerrar la ronda', ronda: r, falta: faltan.length ? `Se enciende cuando ${faltan.length === 1 ? `acabe la mesa ${faltan[0].table_number}` : `acaben ${faltan.length} mesas`}` : null }
  }
  const hechas = d.R.filter((x) => x.phase === 'swiss').length
  if (d.R.at(-1)?.phase === 'top_cut' || (hechas >= T.swiss_rounds && hechas)) return { que: 'seguir', texto: 'Seguir con la final' }
  return { que: 'emparejar', n: hechas + 1, texto: `Emparejar la ronda ${hechas + 1}`, falta: activos < 2 ? 'Hacen falta al menos dos jugadores' : null }
}
export function sinMesa(d, r) {
  if (r.phase === 'top_cut') return []
  const M = new Set(d.P.filter((m) => m.round_id === r.id).flatMap((m) => [m.player_a_id, m.player_b_id]).filter(Boolean))
  return activePlayersForRound(foto(d, r.round_number).players, r.round_number).map((p) => p.id).filter((x) => !M.has(x))
}
export function emparejar(d, n, historial = []) {
  const s = foto(d, n)
  try { const p = n === 1 ? pairRound1(s) : pairSwissRound({ snapshot: s, roundNumber: n, history: new Set(historial.map((h) => `${h.player_low_id}:${h.player_high_id}`)) }); return { mesas: p.pairings, libre: p.byePlayerId || null, sueltos: [], repetidos: p.repetidos || [] } } catch (e) {
    if (!(e instanceof ManualPairingRequired)) throw e
    return { mesas: e.partialPairings, libre: e.byePlayerId || null, sueltos: e.unpairedPlayerIds, repetidos: [] }
  }
}
export const siembra = (d) => seedTopCut(tablaDe(d).filter((e) => d.I.find((i) => i.user_id === e.playerId)?.status === 'active').map((e) => e.playerId), d.T.top_cut_size)
export const siguienteDelCuadro = (d, r) => advanceTopCut(d.P.filter((m) => m.round_id === r.id).map((m) => ({ bracketPosition: m.bracket_position, playerAId: m.player_a_id, playerBId: m.player_b_id, outcome: outcomeDe(d, m) })))
export function podioDe(d) {
  const C = d.R.filter((r) => r.phase === 'top_cut').sort((a, b) => a.round_number - b.round_number)
  if (!C.length) return tablaDe(d).slice(0, 4).map((e) => e.playerId)
  const f = d.P.find((m) => m.round_id === C.at(-1).id); if (!f) return []
  const c = f.status === 'bye' ? f.player_a_id : resultadoDe(d, f.id)?.winner_id ?? (ganaDe(d, f) === 'a' ? f.player_a_id : ganaDe(d, f) === 'b' ? f.player_b_id : null); if (!c) return []
  const otro = [f.player_a_id, f.player_b_id].find((x) => x && x !== c) ?? null
  const semis = C.length > 1 ? d.P.filter((m) => m.round_id === C.at(-2).id).flatMap((m) => [m.player_a_id, m.player_b_id]).filter((x) => x && x !== c && x !== otro) : []
  return [c, otro, ...semis].filter(Boolean).slice(0, 4)
}
// Tu camino: cada ronda, con lo que sumaste.
export const caminoDe = (d, yo) => Array.from({ length: Math.max(Number(d.T.swiss_rounds) || 0, d.R.filter((r) => r.phase === 'swiss').length) }, (_, i) => { const r = d.R.find((x) => x.phase === 'swiss' && x.round_number === i + 1), m = mesaDe(d, r, yo); if (!r) return { n: i + 1, e: 'nada' }; if (!m) return { n: i + 1, e: 'fuera' }; if (!TERMINALES.has(m.status)) return { n: i + 1, e: 'ahora' }; const g = ganaDe(d, m); return { n: i + 1, e: g == null ? (m.status === 'forfeit_both' ? 'pierde' : 'empate') : (g === 'a') === (m.player_a_id === yo) ? 'gana' : 'pierde' } })
