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

// EL TÍTULO GRANDE (1617): en una página de lista, el nombre de la sección
// (la pestaña marcada de la barra de abajo) en grande arriba del contenido,
// y su versión pequeña en medio de la barra, que aparece cuando el grande
// sale por arriba. En una de detalle ya está la cabecera de la 1019; ahí
// solo se emborrona la barra al bajar.
export function tituloDeSeccion(doc = document) {
  const marcada = doc.querySelector('.bm > a[aria-current="page"]')
  return (marcada?.querySelector('.bm-texto, span')?.textContent || marcada?.textContent || '').replace(/\s+/g, ' ').trim()
}
function montarTituloGrande(win) {
  const doc = win.document
  const raiz = doc.documentElement
  const detalle = raiz.hasAttribute('data-detalle') || raiz.classList.contains('con-cabecera-detalle')
  let grande = null
  const nombre = detalle ? '' : tituloDeSeccion(doc)
  const main = doc.getElementById('contenido') || doc.querySelector('main')
  if (nombre && main && !doc.querySelector('.app-titulo')) {
    grande = doc.createElement('h2')
    grande.className = 'app-titulo'
    grande.setAttribute('aria-hidden', 'true')
    grande.textContent = nombre
    main.prepend(grande)
    const inner = doc.querySelector('.nav-inner')
    if (inner) {
      const mini = doc.createElement('span')
      mini.className = 'app-titulo-mini'
      mini.setAttribute('aria-hidden', 'true')
      mini.textContent = nombre
      inner.style.position = 'relative'
      inner.append(mini)
    }
  }
  const umbral = () => (grande ? grande.offsetTop + grande.offsetHeight - 70 : 4)
  const poner = () => raiz.classList.toggle('app-barra-llena', win.scrollY > umbral())
  win.addEventListener('scroll', poner, { passive: true })
  poner()
}

// VIBRAR (1617): un toque ligero al cambiar de pestaña o de parte, y el de
// «hecho» cuando algo sale bien (el mismo aviso `pd-exito` que ya da la web
// al añadir tu carta 10, acabar un reto o apuntarte a un torneo).
function montarVibracion(win) {
  const h = plugin('Haptics', win)
  if (!h) return
  win.document.addEventListener('click', (e) => {
    if (e.target.closest?.('.bm > a, .bm-burbuja-item, .mc-pestania, [role="tab"]')) h.impact?.({ style: 'LIGHT' }).catch?.(() => {})
  }, true)
  win.addEventListener('pd-exito', () => h.notification?.({ type: 'SUCCESS' }).catch?.(() => {}))
}

// COMPARTIR Y GUARDAR (1617): dentro de una app, ni `navigator.share` ni
// las descargas (<a download>, blob:) hacen nada solos. Aquí van por la hoja
// de compartir del sistema, que también ofrece «Guardar en Archivos» o en la
// galería: la imagen de tu 2026, la etiqueta en PDF, el CSV, la copia de
// tus datos.
function aBase64(blob, win) {
  return new Promise((ok, mal) => {
    const r = new win.FileReader()
    r.onload = () => ok(String(r.result).split(',')[1] || '')
    r.onerror = () => mal(r.error)
    r.readAsDataURL(blob)
  })
}
export function nombreSeguro(nombre, porDefecto = 'pokedoc') {
  const limpio = String(nombre || '').replace(/[^\w.\-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
  return limpio || porDefecto
}
async function guardarYCompartir(win, blob, nombre, extra = {}) {
  const fs = plugin('Filesystem', win)
  const share = plugin('Share', win)
  if (!fs || !share) return false
  const { uri } = await fs.writeFile({ path: nombreSeguro(nombre), data: await aBase64(blob, win), directory: 'CACHE' })
  await share.share({ ...extra, files: [uri], dialogTitle: extra.dialogTitle || 'Guardar o compartir' })
  return true
}
function montarCompartir(win) {
  const share = plugin('Share', win)
  if (!share) return
  const nav = win.navigator
  const compartir = async (datos = {}) => {
    const { title, text, url, files } = datos
    if (files?.length) {
      const f = files[0]
      if (await guardarYCompartir(win, f, f.name || 'pokedoc.png', { title, text })) return
    }
    await share.share({ title, text, url })
  }
  try {
    Object.defineProperty(nav, 'share', { value: compartir, configurable: true })
    Object.defineProperty(nav, 'canShare', { value: () => true, configurable: true })
  } catch {}
  // Las descargas: se crean con un <a download> que a veces ni se mete en la
  // página (a.click() sin más), así que se mira en el propio click().
  const original = win.HTMLAnchorElement.prototype.click
  const descargar = (a) => {
    if (!a.hasAttribute('download') || !/^(blob:|data:)/.test(a.href)) return false
    win.fetch(a.href).then((r) => r.blob()).then((b) => guardarYCompartir(win, b, a.getAttribute('download') || 'pokedoc')).catch(() => {})
    return true
  }
  win.HTMLAnchorElement.prototype.click = function () { if (!descargar(this)) original.call(this) }
  win.document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[download]')
    if (a && descargar(a)) e.preventDefault()
  }, true)
}

export function montarApp({ win = window } = {}) {
  if (!enLaApp(win)) return false
  const raiz = win.document.documentElement
  raiz.classList.add('en-app')
  raiz.dataset.app = plataforma(win)
  montarAtras(win)
  montarEnlacesDeFuera(win)
  montarBarraDeArriba(win)
  montarTituloGrande(win)
  montarVibracion(win)
  montarCompartir(win)
  // Por si la cabecera no la pidió (una página vieja en caché): la hoja del modo app.
  if (!win.document.querySelector('link[href="/css/app-nativa.css"]')) {
    const l = win.document.createElement('link')
    l.rel = 'stylesheet'
    l.href = '/css/app-nativa.css'
    win.document.head.append(l)
  }
  const app = plugin('App', win)
  app?.addListener?.('appUrlOpen', ({ url }) => alAbrirDireccion(url, win))
  // Si la app se abrió en frío desde un enlace o desde la vuelta de Google.
  app?.getLaunchUrl?.().then((r) => { if (r?.url) alAbrirDireccion(r.url, win) }).catch?.(() => {})
  // En el iPhone, volver deslizando lo hace el propio sistema (1617:
  // allowsBackForwardNavigationGestures en MainViewController.swift, con la
  // página de antes debajo); aquí solo que no se pueda pellizcar (1545).
  if (plataforma(win) === 'ios') import('./sin-zoom.js').then((z) => z.montarSinZoom()).catch(() => {})
  return true
}
