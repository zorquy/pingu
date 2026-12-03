import { supabase } from './supabase.js'

export function lunesDeEstaSemana() {
  const hoy = new Date()
  const retrocede = (hoy.getUTCDay() + 6) % 7
  const lunes = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate() - retrocede))
  return lunes.toISOString().slice(0, 10)
}

export async function clasificacionSemanal() {
  try {
    const { data, error } = await supabase
      .from('daily_challenge_results')
      .select('user_id, day, score')
      .gte('day', lunesDeEstaSemana())
      .limit(2000)
    if (error || !data) return []
    const por = {}
    for (const f of data) {
      const fila = (por[f.user_id] = por[f.user_id] || { user_id: f.user_id, puntos: 0, dias: 0 })
      fila.puntos += f.score || 0
      fila.dias++
    }
    return Object.values(por).sort((a, b) => b.puntos - a.puntos || b.dias - a.dias)
  } catch {
    return []
  }
}
