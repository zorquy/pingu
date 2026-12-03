import { createClient } from './vendor/supabase-js.js'
import { fetchQueEspera } from './espera-prerender.js'

export const comoDesconocido = typeof location !== 'undefined' && new URLSearchParams(location.search).get('como') === 'desconocido'

export const vueltaConError = typeof location !== 'undefined' && /error_description=|error_code=|[#&?]error=/.test(location.hash + location.search) ? location.hash + location.search : ''

export const supabase = createClient(
  'https://zqamujmfavwrsqlgbead.supabase.co',
  'sb_publishable_ohfCPNNVCoqcVBainTbDlg_04mJliQZ',
  // Lo que escribe espera a que la página se abra de verdad (985).
  { global: { fetch: fetchQueEspera() }, ...(comoDesconocido ? { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } } : {}) }
)
if (comoDesconocido) import('./como-desconocido.js').catch(() => {})
