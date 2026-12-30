// EN QUÉ MÓVIL SE USA LA APP (tanda 1754). Al abrirla con tu cuenta dice el modelo, su sistema y la versión, para saber en
// /admin en qué móviles falla y quién sigue con una vieja. Nada que identifique al móvil. Si la base no lo admite, no pasa nada.
import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import { supabase } from '../base/supabase'
import { usarYo } from '../base/sesion'
import { NUMERO } from '../base/version'
import { modelo } from '../../modules/casa'

const CADA = 15 * 60e3 // entrar y salir diez veces en un rato es una vez
let dicho = { yo: null, en: 0 }
async function decirlo(yo) {
  if (Platform.OS === 'web' || (dicho.yo === yo && Date.now() - dicho.en < CADA)) return
  dicho = { yo, en: Date.now() }
  const c = Platform.constants || {}
  const { error } = await supabase.rpc('app_movil_apuntar', { p_sistema: Platform.OS === 'ios' ? 'iphone' : 'android', p_modelo: modelo() || [c.Brand, c.Model].filter(Boolean).join(' '), p_so: String(c.Release || Platform.Version || ''), p_numero: NUMERO })
  // Sin red se vuelve a intentar la próxima vez que se abra.
  if (error) dicho = { yo: null, en: 0 }
}
export function EnQueMovil() {
  const yo = usarYo()
  useEffect(() => {
    if (!yo) return
    const ya = () => decirlo(yo).catch(() => { dicho = { yo: null, en: 0 } })
    const k = setTimeout(ya, 3000), s = AppState.addEventListener('change', (e) => e === 'active' && ya())
    return () => { clearTimeout(k); s.remove() }
  }, [yo])
  return null
}
