import { supabase } from './supabase.js'
import { esPractica, claveDePregunta } from './curso-juego.js'
import { pendientesDeRepaso } from './curso-datos.js'

export const PREGUNTAS_POR_RETO = 5

export const XP_RETO_DIARIO = 15

export const XP_POR_RECUPERADA = 3

export function hoyISO() {
  return new Date().toISOString().slice(0, 10)
}

export function generadorConSemilla(semilla) {
  let a = semilla >>> 0
  return function siguiente() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), 1 | t)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function semillaDeFecha(dia) {
  let h = 0
  const texto = String(dia)
  for (let i = 0; i < texto.length; i++) h = (Math.imul(31, h) + texto.charCodeAt(i)) | 0
  return h >>> 0
}

// Baraja con semilla (Fisher-Yates). Mismo día → mismo orden.
export function barajarConSemilla(lista, semilla) {
  const a = [...lista]
  const azar = generadorConSemilla(semilla)
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export async function todasLasPreguntas() {
  const { data, error } = await supabase
    .from('guides')
    .select('id, slug, title, blocks')
    .not('published_at', 'is', null)
  if (error || !data) return []

  const preguntas = []
  data.forEach((g) => {
    if (!Array.isArray(g.blocks)) return
    g.blocks.filter(esPractica).forEach((b) => {
      preguntas.push({ ...b, __guideId: g.id, __guideSlug: g.slug, __guideTitle: g.title })
    })
  })
  return preguntas
}

// Las cinco del día. Deterministas: la fecha manda.
export async function preguntasDelDia(dia = hoyISO()) {
  const todas = await todasLasPreguntas()
  if (!todas.length) return []
  const estables = [...todas].sort((a, b) => String(claveDePregunta(a)).localeCompare(String(claveDePregunta(b))))
  return barajarConSemilla(estables, semillaDeFecha(dia)).slice(0, PREGUNTAS_POR_RETO)
}

export async function yaJugadoHoy(userId, dia = hoyISO()) {
  if (!userId) return false
  try {
    const { data, error } = await supabase
      .from('daily_challenge_results')
      .select('correct, total, score')
      .eq('user_id', userId)
      .eq('day', dia)
      .maybeSingle()
    if (error) return false
    return data || false
  } catch {
    return false
  }
}

export async function diasJugados(userId, dia = hoyISO()) {
  if (!userId) return []
  try {
    const [y, m, d] = dia.split('-').map(Number)
    const desde = new Date(Date.UTC(y, m - 1, d - 60)).toISOString().slice(0, 10)
    const { data, error } = await supabase
      .from('daily_challenge_results')
      .select('day')
      .eq('user_id', userId)
      .gte('day', desde)
      .limit(100)
    if (error) return []
    return (data || []).map((f) => f.day)
  } catch {
    return []
  }
}

export async function guardarReto(userId, resumen, dia = hoyISO()) {
  if (!userId) return false
  try {
    const { error } = await supabase.from('daily_challenge_results').insert({
      user_id: userId,
      day: dia,
      correct: resumen.correct,
      total: resumen.total,
      score: resumen.score,
    })
    return !error
  } catch {
    return false
  }
}

export async function preguntasDeRepaso(userId, limite = PREGUNTAS_POR_RETO) {
  const filas = await pendientesDeRepaso(userId, limite)
  return filas
    .filter((f) => f.block && esPractica(f.block))
    .map((f) => ({ ...f.block, __guideId: f.guide_id, __repaso: true }))
}
