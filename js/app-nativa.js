// LA APP DE ANDROID E IPHONE (tanda 1616). La app (app-nativa/, Capacitor)
// abre pokedoc.es dentro de su vista web y le pone `window.Capacitor`: esto es
// lo que la web hace distinto SOLO ahí. Lo baja app.js únicamente cuando hay
// Capacitor, así que en el navegador no pesa nada.
//
// Los plugins se llaman por `window.Capacitor.Plugins`, sin importar nada:
// la web sigue sin paso de compilación (CLAUDE.md) y la app no trae código
// de la web dentro, solo el envoltorio.

// La vuelta de «Entrar con Google»: Google no deja entrar dentro de la vista
// web de una app («disallowed_useragent»), así que se entra en el navegador
// del sistema y este devuelve la sesión a esta dirección, que abre la app
// (el intent-filter de AndroidManifest.xml y CFBundleURLTypes en iOS). Tiene
// que estar en Supabase › Auth › URL Configuration › Redirect URLs.
export const VUELTA_DE_ENTRAR = 'es.pokedoc.app://auth'
const VOLVER_TRAS_ENTRAR = 'pd-app-volver'

export function enLaApp(win = window) {
  return Boolean(win.Capacitor?.isNativePlatform?.())
}

export function plataforma(win = window) {
  return win.Capacitor?.getPlatform?.() || 'web'
}

function plugin(nombre, win = window) {
  return win.Capacitor?.Plugins?.[nombre] || null
}

// La sesión que trae la vuelta: con el flujo implícito llega en el hash
// (#access_token=…&refresh_token=…); con PKCE, un ?code=… que se canjea.
// Pura, para probarla sin app.
export function sesionDeLaVuelta(url) {
  if (typeof url !== 'string' || !url.startsWith(VUELTA_DE_ENTRAR)) return null
  const resto = url.slice(VUELTA_DE_ENTRAR.length)
  const hash = new URLSearchParams(resto.includes('#') ? resto.slice(resto.indexOf('#') + 1) : '')
  const query = new URLSearchParams(resto.includes('?') ? resto.slice(resto.indexOf('?') + 1).split('#')[0] : '')
  const error = hash.get('error_description') || query.get('error_description') || hash.get('error') || query.get('error')
  if (error) return { error }
  if (hash.get('access_token') && hash.get('refresh_token')) return { access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token') }
  if (query.get('code')) return { code: query.get('code') }
  return { error: 'No ha llegado la sesión' }
}

// Entrar con Google desde la app: pide la dirección a Supabase sin saltar a
// ella y la abre en el navegador del sistema (pestaña de Chrome o Safari por
// encima de la app). `volver` es a dónde ir cuando vuelva con la sesión.
export async function entrarConGoogleEnLaApp(supabase, { volver = '/index.html', win = window } = {}) {
  try { win.localStorage.setItem(VOLVER_TRAS_ENTRAR, volver) } catch {}
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: VUELTA_DE_ENTRAR, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  })
  if (error || !data?.url) return { error: error || new Error('Sin dirección de Google') }
  const navegador = plugin('Browser', win)
  if (navegador) await navegador.open({ url: data.url })
  else win.location.href = data.url
  return { error: null }
}

async function recibirVuelta(url, win) {
  const sesion = sesionDeLaVuelta(url)
  if (!sesion) return false
  plugin('Browser', win)?.close?.().catch?.(() => {})
  const { supabase } = await import('./supabase.js')
  let error = sesion.error || null
  if (!error && sesion.code) error = (await supabase.auth.exchangeCodeForSession(sesion.code)).error
  else if (!error) error = (await supabase.auth.setSession(sesion)).error
  let volver = '/index.html'
  try { volver = win.localStorage.getItem(VOLVER_TRAS_ENTRAR) || volver; win.localStorage.removeItem(VOLVER_TRAS_ENTRAR) } catch {}
  if (error) {
    const { showToast } = await import('./toast.js')
    showToast('No se ha podido entrar con Google. Prueba otra vez.', 'error')
    return true
  }
  win.location.href = volver
  return true
}

// Un enlace a pokedoc.es que abre la app (App Links) o la vuelta de Google.
function alAbrirDireccion(url, win) {
  if (url.startsWith(VUELTA_DE_ENTRAR)) return void recibirVuelta(url, win)
  try {
    const u = new URL(url)
    if (u.hostname === win.location.hostname && u.href !== win.location.href) win.location.href = u.href
  } catch {}
}

// LO QUE HAY ABIERTO ENCIMA: hojas, pop-ups, la ficha de una carta. Casi
// todas se cierran con Escape (es lo que ya hacía el PC); si una no hace
// caso, su botón de cerrar.
const ABIERTOS = 'dialog[open], [aria-modal="true"]'
function visible(el) {
  return Boolean(el.offsetParent || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden'
}
export function cerrarLoAbierto(doc = document) {
  const abiertos = [...doc.querySelectorAll(ABIERTOS)].filter(visible)
  if (!abiertos.length) return false
  const arriba = abiertos[abiertos.length - 1]
  // Un <dialog> no hace caso a un Escape de mentira: requestClose es lo que
  // hace la tecla de verdad (avisa con «cancel» y luego cierra).
  if (arriba.tagName === 'DIALOG') {
    if (arriba.requestClose) arriba.requestClose()
    else arriba.close()
    return true
  }
  const esc = () => new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true })
  arriba.dispatchEvent(esc())
  if (arriba.isConnected && visible(arriba)) doc.dispatchEvent(esc())
  if (arriba.isConnected && visible(arriba)) arriba.querySelector('[data-cerrar], [aria-label^="Cerrar"], .cerrar, [data-instalar="no"]')?.click()
  return true
}

// El botón «atrás» de Android: primero lo que está abierto, luego la página
// de antes; en la primera página, la app se va al fondo (como Instagram),
// en vez de cerrarse.
function montarAtras(win) {
  const app = plugin('App', win)
  if (!app) return
  app.addListener('backButton', ({ canGoBack }) => {
    if (cerrarLoAbierto(win.document)) return
    if (canGoBack || win.history.length > 1) win.history.back()
    else (app.minimizeApp ? app.minimizeApp() : app.exitApp())
  })
}

// Los enlaces a otras webs (Cardmarket, Instagram, YouTube) se abren en la
// pestaña del navegador por encima de la app, con su «Hecho» para volver; si
// no, la vista web los mandaría fuera y PokeDoc se quedaría atrás.
function montarEnlacesDeFuera(win) {
  const navegador = plugin('Browser', win)
  if (!navegador) return
  win.document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0) return
    const a = e.target.closest?.('a[href]')
    if (!a) return
    let u
    try { u = new URL(a.href, win.location.href) } catch { return }
    if (!/^https?:$/.test(u.protocol) || u.hostname === win.location.hostname) return
    e.preventDefault()
    navegador.open({ url: u.href })
  })
}

// La barra de arriba del sistema (hora, batería): letra clara sobre el tema
// oscuro y oscura sobre el claro, y cambia si cambias el tema en Ajustes.
function montarBarraDeArriba(win) {
  const barras = plugin('SystemBars', win)
  if (!barras?.setStyle) return
  const raiz = win.document.documentElement
  const poner = () => {
    const tema = raiz.dataset.theme || (win.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    barras.setStyle({ style: tema === 'dark' ? 'DARK' : 'LIGHT' }).catch?.(() => {})
  }
  poner()
  new win.MutationObserver(poner).observe(raiz, { attributes: true, attributeFilter: ['data-theme'] })
  win.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', poner)
}

export function montarApp({ win = window } = {}) {
  if (!enLaApp(win)) return false
  const raiz = win.document.documentElement
  raiz.classList.add('en-app')
  raiz.dataset.app = plataforma(win)
  montarAtras(win)
  montarEnlacesDeFuera(win)
  montarBarraDeArriba(win)
  const app = plugin('App', win)
  app?.addListener?.('appUrlOpen', ({ url }) => alAbrirDireccion(url, win))
  // Si la app se abrió en frío desde un enlace o desde la vuelta de Google.
  app?.getLaunchUrl?.().then((r) => { if (r?.url) alAbrirDireccion(r.url, win) }).catch?.(() => {})
  // En el iPhone no hay gesto de volver en la vista web ni nada que impida
  // pellizcar: lo mismo que la web instalada desde Safari (1530, 1545).
  if (plataforma(win) === 'ios') {
    import('./volver-con-dedo.js').then((v) => v.montarVolverConDedo({ win })).catch(() => {})
    import('./sin-zoom.js').then((z) => z.montarSinZoom()).catch(() => {})
  }
  return true
}
