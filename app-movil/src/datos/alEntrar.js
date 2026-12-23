// Lo que la web hace al abrir una página y aquí se hace al abrir la app (o al volver a ella):
// contar el día para la racha, decir que estás por aquí y mirar si toca algún logro.
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { supabase } from '../base/supabase'
import { usarSesion } from '../base/sesion'
import { mirarLogros } from '../base/logros'
import { checkDailyStreak } from '../../../js/gamification.js'

const token = globalThis.crypto?.randomUUID?.() || null // uno por cada vez que se abre: no sirve para seguir a nadie
const latir = () => { if (token) supabase.rpc('latido_en_linea', { p_token: token, p_thread: null }).then(() => {}, () => {}) }
export function AlEntrar() {
  const { sesion, perfil, releer } = usarSesion()
  const yo = sesion?.user?.id, persona = Boolean(perfil) && perfil.tipo !== 'tienda'
  useEffect(() => {
    let dia = null, reloj = null
    const entra = async () => {
      latir(); clearInterval(reloj); reloj = setInterval(latir, 5 * 60_000)
      const hoy = new Date().toISOString().slice(0, 10)
      if (!yo || !persona || dia === hoy) return
      dia = hoy
      try { await checkDailyStreak(yo); await releer() } catch { dia = null }
      mirarLogros(yo, null, releer)
    }
    const r = setTimeout(entra, 2500)
    const s = AppState.addEventListener('change', (e) => { if (e === 'active') entra(); else clearInterval(reloj) })
    return () => { clearTimeout(r); clearInterval(reloj); s.remove() }
  }, [yo, persona])
  return null
}
