
let clavePedida = null
function claveDelSitio(supabase) {
  clavePedida ??= supabase
    .from('site_settings')
    .select('value')
    .eq('key', 'turnstile_site_key')
    .maybeSingle()
    .then(({ data }) => {
      const v = data?.value
      const clave = typeof v === 'string' ? v : v?.clave
      return typeof clave === 'string' && /^[0-9A-Za-z_-]{10,}$/.test(clave) ? clave : null
    })
    .catch(() => null)
  return clavePedida
}

let script = null
function cargarScript() {
  script ??= new Promise((ok, mal) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => ok(window.turnstile)
    s.onerror = mal
    document.head.append(s)
  })
  return script
}

const DORMIDO = { activo: false, token: async () => undefined, reiniciar() {} }

export async function prepararTurnstile(supabase, caja) {
  if (!caja) return DORMIDO
  const clave = await claveDelSitio(supabase)
  if (!clave) return DORMIDO
  let ts
  try {
    ts = await cargarScript()
  } catch {
    return DORMIDO
  }
  let actual = null
  let esperando = []
  caja.hidden = false
  const id = ts.render(caja, {
    sitekey: clave,
    language: 'es',
    theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'auto',
    appearance: 'interaction-only',
    callback: (t) => {
      actual = t
      esperando.forEach((f) => f(t))
      esperando = []
    },
    'expired-callback': () => { actual = null },
    'error-callback': () => { actual = null },
  })
  return {
    activo: true,
    token: () => (actual ? Promise.resolve(actual) : new Promise((ok) => {
      esperando.push(ok)
      setTimeout(() => ok(undefined), 10000)
    })),
    reiniciar() {
      actual = null
      try { ts.reset(id) } catch { /* una caja ya quitada */ }
    },
  }
}

// Las opciones de Supabase con el token, si lo hay.
export const conToken = (opciones, token) => (token ? { ...opciones, captchaToken: token } : opciones)
