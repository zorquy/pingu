export const HITOS = [
  { id: 'torneo_jugado', familia: 'jugados', pide: 1 },
  { id: 'torneo_veterano', familia: 'jugados', pide: 5 },
  { id: 'torneo_habitual', familia: 'jugados', pide: 10 },
  { id: 'torneo_podio', familia: 'podios', pide: 1 },
  { id: 'torneo_top_cut', familia: 'topCut', pide: 1 },
  { id: 'torneo_campeon', familia: 'campeonatos', pide: 1 },
  { id: 'torneo_tricampeon', familia: 'campeonatos', pide: 3 },
]

export function contarPalmares(torneos, userId) {
  let jugados = 0
  let podios = 0
  let campeonatos = 0
  for (const t of torneos || []) {
    jugados++
    const podio = Array.isArray(t?.podium) ? t.podium : []
    const puesto = podio.indexOf(userId)
    if (puesto === 0) campeonatos++
    else if (puesto > 0) podios++
  }
  return { jugados, podios, campeonatos }
}

export function hitosMerecidos({ jugados = 0, podios = 0, campeonatos = 0, topCut = false } = {}) {
  const cuentas = { jugados, podios, campeonatos, topCut: topCut ? 1 : 0 }
  return HITOS.filter((h) => cuentas[h.familia] >= h.pide).map((h) => h.id)
}

export function esLogroDeTorneo(id) {
  return String(id ?? '').startsWith('torneo_')
}

export function siguienteHito({ jugados = 0 } = {}) {
  const pendiente = HITOS.filter((h) => h.familia === 'jugados').find((h) => jugados < h.pide)
  return pendiente ? { ...pendiente, faltan: pendiente.pide - jugados } : null
}
