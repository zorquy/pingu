// La misma base que la web. La sesión vive en el almacén cifrado del móvil (Keychain en el
// iPhone, Keystore en Android), no en un fichero suelto.
import { AppState, Platform } from 'react-native'
import { createClient } from '@supabase/supabase-js'
import * as SecureStore from 'expo-secure-store'
import { vigilado } from './red'

// SecureStore guarda hasta 2 KB por clave y una sesión pasa de ahí: a trozos.
const TROZO = 1800
export const seguro = {
  async getItem(k) {
    const n = Number(await SecureStore.getItemAsync(`${k}.n`)) || 0
    if (!n) return null
    const L = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(`${k}.${i}`)))
    return L.some((x) => x == null) ? null : L.join('')
  },
  async setItem(k, v) {
    const L = v.match(new RegExp(`[\\s\\S]{1,${TROZO}}`, 'g')) || []
    await Promise.all(L.map((x, i) => SecureStore.setItemAsync(`${k}.${i}`, x)))
    await SecureStore.setItemAsync(`${k}.n`, String(L.length))
  },
  async removeItem(k) { await SecureStore.deleteItemAsync(`${k}.n`) },
}
export const BASE = 'https://zqamujmfavwrsqlgbead.supabase.co', CLAVE = 'sb_publishable_ohfCPNNVCoqcVBainTbDlg_04mJliQZ'
export const supabase = createClient(BASE, CLAVE, {
  // Sin esto, con el servidor caído cada consulta se repetía sola tres veces y otras tres: medio minuto de siluetas.
  // Una se corta a los 15 s; repetirla es cosa de react-query (base/datos.js).
  db: { retry: false, timeout: 15_000 },
  global: { fetch: vigilado },
  auth: { storage: Platform.OS === 'web' ? globalThis.localStorage : seguro, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' },
})
AppState.addEventListener('change', (e) => { if (e === 'active') supabase.auth.startAutoRefresh(); else supabase.auth.stopAutoRefresh() })
