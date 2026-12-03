import { computeStandings } from './motor.js'
import { TERMINALES } from './mesas.js'
import { rondasPorJornada, numJornadas, jornadaDeRonda } from './rondas-jornada.js'

// La víspera es el día antes: se avisa cuando faltan 24 horas o menos.
export const VISPERA_MS = 24 * 3600e3
export const RESULTADOS_MS = 24 * 3600e3

const suizas = (rondas) => (rondas || []).filter((r) => r.phase !== 'top_cut')
const fechasDe = (t) => (Array.isArray(t?.matchday_dates) ? t.matchday_dates : [])

export function jornadasDeLiga(t, rondas) {
  const rpj = rondasPorJornada(t)
  const fechas = fechasDe(t)
  const total = numJornadas(t) || fechas.length
  const porJornada = new Map()
  for (const r of suizas(rondas)) {
    const n = jornadaDeRonda(t, r.round_number)
    if (!porJornada.has(n)) porJornada.set(n, [])
    porJornada.get(n).push(r)
  }
  const lista = Array.from({ length: total }, (_, i) => {
    const n = i + 1
    const suyas = porJornada.get(n) || []
    const cerradas = suyas.length >= rpj && suyas.every((r) => r.status === 'finished')
    const saltada = cerradas && suyas.every((r) => !r.started_at)
    const cierre = cerradas ? Math.max(...suyas.map((r) => Date.parse(r.closed_at || '') || 0)) || null : null
    const estado = saltada ? 'saltada' : cerradas ? 'hecha' : suyas.length ? 'en_juego' : 'pendiente'
    return { n, fecha: fechas[i] || null, estado, cierre }
  })
  const siguiente = lista.find((j) => j.estado === 'en_juego' || j.estado === 'pendiente') || null
  return { lista, total, siguiente, hechas: lista.filter((j) => j.estado === 'hecha' || j.estado === 'saltada').length }
}

export function jornadaDeVispera(t, rondas, ahora = Date.now()) {
  return (
    jornadasDeLiga(t, rondas).lista.find((j) => {
      const f = Date.parse(j.fecha || '')
      return j.estado === 'pendiente' && Number.isFinite(f) && f > ahora && f - ahora <= VISPERA_MS
    }) || null
  )
}

export function jornadaRecienTerminada(t, rondas, ahora = Date.now()) {
  const hechas = jornadasDeLiga(t, rondas).lista.filter((j) => j.estado === 'hecha' || j.estado === 'saltada')
  const ultima = hechas[hechas.length - 1]
  if (!ultima || ultima.estado !== 'hecha' || !ultima.cierre) return null
  return ahora - ultima.cierre <= RESULTADOS_MS ? ultima : null
}

export function clasificacionDeLiga(t, { inscripciones = [], rondas = [], partidas = [], resultados = [] } = {}) {
  const numeroDe = new Map(rondas.map((r) => [r.id, Number(r.round_number)]))
  const resultadoDe = new Map(resultados.map((r) => [r.match_id, r]))
  const desenlace = (m) => (m.status === 'finished' ? resultadoDe.get(m.id)?.result || 'draw' : m.status === 'bye' ? 'bye' : m.status)
  const jugadores = inscripciones.filter((i) => i.status === 'active' || i.status === 'dropped')
  const snapshot = {
    pairingSeed: t?.pairing_seed || '',
    currentRoundNumber: Math.max(0, ...numeroDe.values()),
    players: jugadores.map((i) => ({ id: i.user_id, dropped: i.status === 'dropped', droppedAfterRoundNumber: null })),
    matches: partidas
      .filter((m) => TERMINALES.has(m.status) && numeroDe.has(m.round_id))
      .map((m) => ({
        roundNumber: numeroDe.get(m.round_id),
        tableNumber: m.table_number,
        playerAId: m.player_a_id,
        playerBId: m.player_b_id,
        outcome: desenlace(m),
        finishedAt: m.finished_at,
      })),
  }
  const fuera = new Set(jugadores.filter((i) => i.status === 'dropped').map((i) => i.user_id))
  return computeStandings(snapshot).filter((e) => !fuera.has(e.playerId))
}

export const nombreCorto = (nombre) => String(nombre || '').replace(/\s*\[[^\]]*\]\s*/g, ' ').trim()

export function campanitaDeVispera(t, j, { conLista = false, hora = '', dia = 'Mañana' } = {}) {
  const liga = nombreCorto(t.name)
  return {
    title: `${dia}, jornada ${j.n} de la ${liga}`,
    body: conLista
      ? `Ya tienes tu lista.${hora ? ` Se juega a las ${hora}.` : ''}`
      : `${hora ? `A las ${hora}. ` : ''}Manda tu lista para jugarla: sin lista no juegas esta jornada.`,
  }
}
