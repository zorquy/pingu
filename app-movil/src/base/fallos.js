// Un fallo se apunta donde los de la web (Admin → Errores) y no cierra la app.
import { Platform } from 'react-native'
import { supabase } from './supabase'
import { avisar } from './avisar'
import { PAQUETE } from './version'
import { modelo } from '../../modules/casa'

// «motorola moto g22 android 12»: para arreglar un fallo hay que saber en qué móvil pasa.
export const movil = () => { const c = Platform.constants || {}; return [...(modelo() ? [modelo()] : [c.Brand || c.Manufacturer, c.Model || c.interfaceIdiom]), `${Platform.OS} ${c.Release || Platform.Version}`].filter(Boolean).join(' ') }
const vistos = new Set()
// La pantalla en la que se está y la de antes: la pone App.js al moverse.
export const donde = { pantalla: 'Inicio', antes: '' }
export const estoyEn = (n) => { if (n && n !== donde.pantalla) { donde.antes = donde.pantalla; donde.pantalla = n } }
export async function apuntarFallo(e, donde = '') {
  const m = String(e?.message || e || '').slice(0, 480)
  if (!m || vistos.has(m) || vistos.size > 8 || /Network request failed|Aborted/i.test(m)) return
  vistos.add(m)
  try {
    const { data } = await supabase.auth.getSession()
    await supabase.from('client_errors').insert({ user_id: data?.session?.user?.id || null, message: m, stack: String(e?.stack || '').slice(0, 2000), page_url: `/app/${donde}`, user_agent: `PokeDoc app ${PAQUETE} · ${movil()}` })
  } catch {}
}
// Lo que falla al tocar algo (no al pintar) cerraba la app entera: se apunta y se sigue.
export function vigilarFallos() {
  const U = globalThis.ErrorUtils
  if (!U || __DEV__) return
  U.setGlobalHandler((e) => { apuntarFallo(e, donde.pantalla); avisar('Algo ha fallado. Prueba otra vez.', 'error') })
}
