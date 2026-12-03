export const TERMINALES = new Set(['finished', 'bye', 'forfeit_a', 'forfeit_b', 'forfeit_both'])

const esMesaDeVerdad = (m) => Boolean(m?.player_a_id && m?.player_b_id) && m.status !== 'bye'

// «4 de 7 mesas han terminado».
export function progresoDeMesas(mesas) {
  const jugadas = (mesas || []).filter(esMesaDeVerdad)
  const terminadas = jugadas.filter((m) => TERMINALES.has(m.status)).length
  return {
    terminadas,
    total: jugadas.length,
    todas: jugadas.length > 0 && terminadas === jugadas.length,
  }
}

export function mesasQueFaltan(mesas) {
  const vivas = (mesas || []).filter((m) => esMesaDeVerdad(m) && !TERMINALES.has(m.status))
  const numeros = (xs) => xs.map((m) => Number(m.table_number)).filter((n) => Number.isFinite(n)).sort((a, b) => a - b)
  return {
    pendientes: numeros(vivas.filter((m) => m.status !== 'disputed')),
    disputas: numeros(vivas.filter((m) => m.status === 'disputed')),
  }
}

export function fraseDeMesas(numeros, tope = 4) {
  const ns = (numeros || []).map(String)
  if (!ns.length) return ''
  if (ns.length === 1) return `mesa ${ns[0]}`
  if (ns.length <= tope) return `mesas ${ns.slice(0, -1).join(', ')} y ${ns[ns.length - 1]}`
  return `mesas ${ns.slice(0, tope - 1).join(', ')} y ${ns.length - (tope - 1)} más`
}

export function cierreDeCheckin(ronda, checkinMinutes) {
  if (!ronda?.started_at) return null
  return new Date(ronda.started_at).getTime() + (Number(checkinMinutes) || 0) * 60000
}

export function sinCheckin({ ronda, mesas, reportes = [], inscripciones = [] }) {
  if (!ronda || ronda.status !== 'active' || !ronda.started_at) return []
  const reporto = new Set((reportes || []).map((r) => `${r.match_id}:${r.reporter_id}`))
  const inscripcionDe = new Map((inscripciones || []).map((i) => [i.user_id, i]))
  const faltan = []
  for (const m of mesas || []) {
    if (m.round_id !== ronda.id || !esMesaDeVerdad(m) || m.status === 'finished') continue
    const lados = [
      { id: m.player_a_id, listo: m.check_in_a_at, rival: m.player_b_id, cae: 'forfeit_a' },
      { id: m.player_b_id, listo: m.check_in_b_at, rival: m.player_a_id, cae: 'forfeit_b' },
    ]
    for (const l of lados) {
      if (l.listo || reporto.has(`${m.id}:${l.id}`)) continue
      const insc = inscripcionDe.get(l.id)
      if (!insc || insc.status !== 'active') continue
      faltan.push({
        userId: l.id,
        inscripcionId: insc.id,
        mesa: m.table_number,
        partidaId: m.id,
        rivalId: l.rival,
        // Su mesa ya ha caído por no presentarse (él solo, o los dos).
        noSePresento: m.status === l.cae || m.status === 'forfeit_both',
      })
    }
  }
  return faltan.sort((a, b) => (a.mesa ?? 0) - (b.mesa ?? 0))
}
