export const POR_PAGINA = 20
export const TOP = 8
export const MIN_PARA_RENDIMIENTO = 32

const DIA = 86_400_000

export function desdeDePeriodo(dias, ahora = new Date()) {
  const hoy = Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate())
  const n = Math.max(1, Math.min(Number(dias) || 14, 365))
  return new Date(hoy - (n - 1) * DIA).toISOString()
}

export function rutaDeTorneo(id) {
  return `/meta/torneo/${encodeURIComponent(String(id || ''))}`
}

export function idDeTorneoEnRuta(pathname, search = '') {
  const m = String(pathname || '').match(/^\/meta\/torneo\/([^/?#]+)/)
  if (m) {
    try { return decodeURIComponent(m[1]) } catch { return m[1] }
  }
  return new URLSearchParams(search).get('t') || ''
}

export function topPorTorneo(filas, top = TOP) {
  const fuera = new Map()
  for (const f of filas || []) {
    const p = Number(f.puesto)
    if (!(p >= 1 && p <= top)) continue
    if (!fuera.has(f.torneo_id)) fuera.set(f.torneo_id, [])
    fuera.get(f.torneo_id).push(f)
  }
  for (const lista of fuera.values()) lista.sort((a, b) => Number(a.puesto) - Number(b.puesto))
  return fuera
}

export function repartoDe(filas, top = TOP) {
  const cuenta = new Map()
  let total = 0
  for (const f of filas || []) {
    if (!f.arquetipo) continue
    total++
    const c = cuenta.get(f.arquetipo) || { arquetipo: f.arquetipo, n: 0, top: 0 }
    c.n++
    const p = Number(f.puesto)
    if (p >= 1 && p <= top) c.top++
    cuenta.set(f.arquetipo, c)
  }
  return [...cuenta.values()]
    .map((c) => ({ ...c, cuota: total ? (c.n / total) * 100 : 0 }))
    .sort((a, b) => b.n - a.n || b.top - a.top || String(a.arquetipo).localeCompare(String(b.arquetipo)))
}

export function elQueMasRindio(reparto, { top = TOP, minimo = MIN_PARA_RENDIMIENTO } = {}) {
  const total = (reparto || []).reduce((s, r) => s + r.n, 0)
  const enTop = (reparto || []).reduce((s, r) => s + r.top, 0)
  if (total < minimo || !enTop) return null
  let mejor = null
  for (const r of reparto) {
    if (!r.top) continue
    const rinde = (r.top / enTop) / (r.n / total)
    if (rinde < 2) continue
    if (!mejor || rinde > mejor.rinde || (rinde === mejor.rinde && r.top > mejor.top)) mejor = { ...r, rinde, enTop: Math.min(enTop, top) }
  }
  return mejor
}

export function resultadoDe(f) {
  const v = Number(f?.victorias) || 0
  const d = Number(f?.derrotas) || 0
  const e = Number(f?.empates) || 0
  return v + d + e > 0 ? `${v}-${d}-${e}` : ''
}

export function chapaDeTorneo(t) {
  if (t?.fuente === 'oficial') return { texto: t.tipo || 'Oficial', clase: 'oficial' }
  if (t?.fuente === 'pokedoc') return { texto: 'PokeDoc', clase: 'pokedoc' }
  return { texto: 'Online', clase: 'online' }
}

export function cejaDeTorneo(t) {
  if (t?.fuente === 'oficial') return 'Torneo oficial'
  if (t?.fuente === 'pokedoc') return 'Torneo de PokeDoc'
  return 'Torneo online'
}

export function enlaceDelTorneo(t) {
  if (!t) return null
  if (t.enlace) {
    const fuera = /^https?:/.test(t.enlace)
    return { url: t.enlace, texto: t.fuente === 'pokedoc' ? 'Ver en La arena' : 'Ver en Limitless', fuera }
  }
  if (t.fuente === 'online' && t.id) return { url: `https://play.limitlesstcg.com/tournament/${encodeURIComponent(t.id)}/standings`, texto: 'Ver en Limitless', fuera: true }
  return null
}

export function nombreDeJugador(f) {
  return f?.nombre_jugador ? String(f.nombre_jugador) : ''
}
