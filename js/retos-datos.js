import { supabase } from './supabase.js'
import { getSession } from './app.js'
import { showToast } from './toast.js'
import { checkAchievements, celebrarSiSubeDeNivel } from './gamification.js'
import { RETOS } from './retos-xp.js'

const noHayFuncion = (e) => /PGRST202|42883|does not exist|Could not find the function/i.test(`${e?.code || ''} ${e?.message || ''}`)

export async function guardarResultado(juego, dia, r = {}) {
  const session = await getSession().catch(() => null)
  if (!session) return { sinCuenta: true }
  const args = {
    p_juego: juego,
    p_dia: dia,
    p_aciertos: Number(r.aciertos) || 0,
    p_total: Number(r.total) || 0,
    p_intentos: r.intentos == null ? null : Number(r.intentos),
    p_acertada: Boolean(r.acertada),
    p_tira: Array.isArray(r.tira) ? r.tira.map(Boolean) : null,
  }
  const partida = partidaLocal(juego, dia)
  const antes = await puestoEnLiga()
  let { data, error } = await supabase.rpc('retos_guardar', partida ? { ...args, p_estado: partida } : args)
  if (error && partida && noHayFuncion(error)) ({ data, error } = await supabase.rpc('retos_guardar', args))
  if (error) return noHayFuncion(error) ? { faltaMigracion: true } : { error: error.message }
  return celebrarGuardado(data, { antes, session })
}

export async function celebrarGuardado(data, { antes = null, session = null } = {}) {
  if (data?.nuevo && antes !== null) {
    const despues = await puestoEnLiga()
    if (despues) data = { ...data, liga: { antes, despues } }
  }
  if (data?.nuevo) {
    const ganado = (data.xp || 0) + (data.xpPerfecto || 0) + (data.xpRacha || 0)
    try {
      if (Number.isFinite(data.totalXp)) celebrarSiSubeDeNivel(data.totalXp - ganado, data.totalXp)
      if (data.perfecto) showToast(`¡Día perfecto! Los seis retos de hoy: +${data.xpPerfecto} XP`, 'success')
      if (data.bonoRacha) showToast(`${data.racha} días seguidos jugando retos: +${data.xpRacha} XP`, 'success')
      const s = session || (await getSession().catch(() => null))
      if (s) await checkAchievements(s.user.id)
    } catch {
      // Una celebración no tumba el guardado.
    }
  }
  return data || {}
}

// Tu puesto en la liga de la semana: 0 si no estás, null si no se sabe.
export async function puestoEnLiga() {
  try {
    const { data, error } = await supabase.rpc('portada_clasificacion', { p_periodo: 'semana' })
    if (error || !data) return null
    return Number(data.tu?.puesto) || 0
  } catch {
    return null
  }
}

// La partida de hoy de un juego, como la guarda su página en el navegador.
function partidaLocal(juego, dia) {
  const clave = RETOS.find((x) => x.juego === juego)?.local
  if (!clave) return null
  try {
    const g = JSON.parse(localStorage.getItem(clave) || 'null')
    return g && g.dia === dia ? g : null
  } catch {
    return null
  }
}

export async function traerPartidaDeHoy(juego, dia) {
  const clave = RETOS.find((x) => x.juego === juego)?.local
  if (!clave || partidaLocal(juego, dia)) return false
  const n = await misNumeros(1).catch(() => null)
  const g = n?.hoy?.[juego]?.estado
  if (!g || g.dia !== dia) return false
  try {
    localStorage.setItem(clave, JSON.stringify(g))
    return true
  } catch {
    return false
  }
}

// Tus días, tu racha y lo de hoy. null sin cuenta o sin migración.
export async function misNumeros(dias = 60) {
  const session = await getSession().catch(() => null)
  if (!session) return null
  const { data, error } = await supabase.rpc('retos_mis_numeros', { p_dias: dias })
  return error ? null : data || null
}

// Lo de todos de un juego y día. null si no se puede saber.
export async function estadisticas(juego, dia) {
  const { data, error } = await supabase.rpc('retos_estadisticas', { p_juego: juego, p_dia: dia })
  return error ? null : data || null
}
