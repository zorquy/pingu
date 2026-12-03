export const rondasPorJornada = (t) => Math.max(1, Math.floor(Number(t?.rounds_per_matchday) || 1))
export const numJornadas = (t) => Math.ceil((Number(t?.swiss_rounds) || 0) / rondasPorJornada(t))
export const jornadaDeRonda = (t, ronda) => Math.ceil(Number(ronda) / rondasPorJornada(t))
export const rondaEnJornada = (t, ronda) => ((Number(ronda) - 1) % rondasPorJornada(t)) + 1
export const primeraRondaDe = (t, jornada) => (Number(jornada) - 1) * rondasPorJornada(t) + 1

export function nombreDeRondaDeLiga(t, ronda, { corto = false } = {}) {
  const j = jornadaDeRonda(t, ronda)
  if (rondasPorJornada(t) === 1) return corto ? `J${j}` : `jornada ${j}`
  const k = rondaEnJornada(t, ronda)
  return corto ? `J${j}·R${k}` : `ronda ${k} de la jornada ${j}`
}

const ultimaSuiza = (rondas) => Math.max(0, ...rondas.filter((r) => r.phase !== 'top_cut').map((r) => Number(r.round_number) || 0))

export function entreJornadas(t, rondas) {
  if (t?.format !== 'league' || t.status !== 'in_progress' || !Array.isArray(rondas)) return false
  if (rondas.some((r) => r.status !== 'finished' || r.phase === 'top_cut')) return false
  const hechas = ultimaSuiza(rondas)
  return hechas % rondasPorJornada(t) === 0 && hechas < (Number(t.swiss_rounds) || 0)
}

// La jornada que toca después de las rondas hechas, con su fecha si la tiene.
export function proximaJornada(t, rondas) {
  const n = jornadaDeRonda(t, ultimaSuiza(rondas || []) + 1)
  const fechas = Array.isArray(t?.matchday_dates) ? t.matchday_dates : []
  return { n, fecha: fechas[n - 1] || null }
}

export function hastaDondeSeJugo(t, rondas) {
  if (!Array.isArray(rondas)) return null
  const liga = t?.format === 'league'
  const hechas = rondas.filter((r) => r.status === 'finished')
  if (!hechas.length) return { jugada: false, liga }
  const ultima = ultimaSuiza(hechas)
  const cierre = Math.max(...hechas.map((r) => Date.parse(r.closed_at || r.started_at || '') || 0))
  return {
    jugada: true,
    liga,
    corte: hechas.some((r) => r.phase === 'top_cut'),
    n: liga ? jornadaDeRonda(t, ultima) : ultima,
    total: liga ? numJornadas(t) : Number(t?.swiss_rounds) || 0,
    cuando: cierre ? new Date(cierre).toISOString() : null,
  }
}

export function textoDeCancelado(c, { corto = true, top = 0 } = {}) {
  const palabra = c?.liga ? 'Cancelada' : 'Cancelado'
  if (!c) return corto ? palabra : ''
  if (!c.jugada) return corto ? `${palabra} · no empezó` : 'no llegó a empezar'
  const donde = c.corte
    ? `el top ${top || ''}`.trim()
    : c.liga
      ? corto ? `la J${c.n} de ${c.total}` : `la jornada ${c.n} de ${c.total}`
      : corto ? `la R${c.n} de ${c.total}` : `la ronda ${c.n} de ${c.total}`
  return corto ? `${palabra} en ${donde}` : `en ${donde}`
}

export function proximaCita(t, ahora = Date.now(), margenMs = 6 * 3600e3) {
  if (!t || t.status === 'finished' || t.status === 'cancelled') return null
  const desde = ahora - margenMs
  const vale = (f) => f && Number.isFinite(Date.parse(f)) && Date.parse(f) >= desde
  if (t.format === 'league' && Array.isArray(t.matchday_dates) && t.matchday_dates.length) {
    const i = t.matchday_dates.findIndex(vale)
    if (i >= 0) return { fecha: t.matchday_dates[i], jornada: i + 1 }
    return null
  }
  return vale(t.start_at) ? { fecha: t.start_at, jornada: null } : null
}

export function cuandoLaCita(fecha, ahora = Date.now()) {
  const t = Date.parse(fecha)
  if (!Number.isFinite(t)) return ''
  const d = new Date(t)
  const hora = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  const diaDe = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const dias = Math.round((diaDe(d) - diaDe(new Date(ahora))) / 86400e3)
  if (t < ahora) {
    const min = Math.round((ahora - t) / 60000)
    return min < 60 ? `hace ${min} min` : dias === 0 ? `hoy a las ${hora}` : `el ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`
  }
  if (dias === 0) return `hoy a las ${hora}`
  if (dias === 1) return `mañana a las ${hora}`
  return `el ${d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })} a las ${hora}`
}

export function snapshotDeJornada(torneo, snapshot, n) {
  const primera = primeraRondaDe(torneo, jornadaDeRonda(torneo, n))
  const relativa = (r) => Number(r) - primera + 1
  const matches = (snapshot.matches || [])
    .filter((m) => m.roundNumber >= primera && m.roundNumber < n)
    .map((m) => ({ ...m, roundNumber: relativa(m.roundNumber) }))
  const players = (snapshot.players || []).map((p) => ({
    ...p,
    // Retirado antes de esta jornada: 0, o sea, no juega ninguna ronda suya.
    droppedAfterRoundNumber: p.droppedAfterRoundNumber == null ? p.droppedAfterRoundNumber : Math.max(0, relativa(p.droppedAfterRoundNumber)),
  }))
  const historial = new Set()
  for (const m of matches) {
    if (m.playerAId && m.playerBId) historial.add(m.playerAId < m.playerBId ? `${m.playerAId}:${m.playerBId}` : `${m.playerBId}:${m.playerAId}`)
  }
  return {
    snapshot: { ...snapshot, pairingSeed: `${snapshot.pairingSeed}:jornada:${jornadaDeRonda(torneo, n)}`, currentRoundNumber: relativa(n), players, matches },
    ronda: relativa(n),
    historial,
  }
}
