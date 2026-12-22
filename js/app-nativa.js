// LA APP DE ANDROID E IPHONE (tanda 1616). La app (app-nativa/, Capacitor)
// abre pokedoc.es dentro de su vista web y le pone `window.Capacitor`: esto es
// lo que la web hace distinto SOLO ahí. Lo baja app.js únicamente cuando hay
// Capacitor, así que en el navegador no pesa nada.
//
// Los plugins se llaman por `window.Capacitor.Plugins`, sin importar nada:
// la web sigue sin paso de compilación (CLAUDE.md) y la app no trae código
// de la web distinto, solo el envoltorio.
//
// OJO: cada pantalla es una PÁGINA, así que todo esto se monta en CADA cambio
// de pantalla, no una vez por arranque. Lo que sea «al abrir la app» necesita
// acordarse en sessionStorage (que dura lo que la app abierta): la 1623 salió de
// no haberlo tenido en cuenta.

import { WEB, montarActualizaciones } from './app-actualizar.js'
import { montarMovimiento } from './app-movimiento.js'
export { WEB, planDeActualizacion, buscarActualizacion } from './app-actualizar.js'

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

// LO QUE PokeDoc TIENE PERO LA APP NO LLEVA DENTRO: el panel de /admin, los
// PDF, los .zip del kit, los RSS. Se abre en el navegador, de pokedoc.es.
export function vaEnElNavegador(ruta) {
  return /^\/admin(\/|$)/.test(ruta) || /\.(pdf|zip|xml|csv|txt|apk)$/i.test(ruta)
}
const esDePokeDoc = (u, win) => u.hostname === RutasHost || u.hostname === win.location.hostname
// Ir a una dirección, esté donde esté: dentro de la app si es una pantalla de
// PokeDoc; por encima, en el navegador del sistema, si no.
export function irA(direccion, win = window) {
  let u
  try { u = new URL(direccion, win.location.href) } catch { return false }
  if (/^(blob|data):$/.test(u.protocol)) return false
  const nuestra = esDePokeDoc(u, win)
  if (nuestra && !vaEnElNavegador(u.pathname)) {
    win.location.href = `${u.pathname}${u.search}${u.hash}`
    return true
  }
  const navegador = plugin('Browser', win)
  if (!navegador || !/^(https?|capacitor):$/.test(u.protocol)) return false
  navegador.open({ url: nuestra ? `${WEB}${u.pathname}${u.search}${u.hash}` : u.href }).catch?.(() => {})
  return true
}

// Un enlace a pokedoc.es que abre la app (App Links, un atajo del icono) o la
// vuelta de Google. La dirección con la que se abrió la app se puede preguntar
// SIEMPRE (`getLaunchUrl` no se gasta) y esto corre en cada pantalla: sin
// apuntar que ya se atendió, cada toque devolvía a la página del enlace. Y al
// abrir en frío llega por los dos lados (el aviso y la pregunta): una vez.
const ATENDIDA = 'pd-app-atendida'
export function hayQueAtender(url, { porAviso, win = window, ahoraMs = Date.now() }) {
  let antes = null
  try { antes = JSON.parse(win.sessionStorage.getItem(ATENDIDA) || 'null') } catch {}
  const repetida = antes?.url === url && (!porAviso || ahoraMs - antes.t < 4000)
  if (repetida) return false
  try { win.sessionStorage.setItem(ATENDIDA, JSON.stringify({ url, t: ahoraMs })) } catch {}
  return true
}
function alAbrirDireccion(url, win, porAviso) {
  if (!url || !hayQueAtender(url, { porAviso, win })) return
  if (url.startsWith(VUELTA_DE_ENTRAR)) return void recibirVuelta(url, win)
  try {
    const u = new URL(url)
    if (!esDePokeDoc(u, win)) return
    if (`${u.pathname}${u.search}${u.hash}` !== `${win.location.pathname}${win.location.search}${win.location.hash}`) irA(url, win)
  } catch {}
}

// LO QUE HAY ABIERTO ENCIMA: hojas, pop-ups, la ficha de una carta. Casi
// todas se cierran con Escape (es lo que ya hacía el PC); si una no hace
// caso, su botón de cerrar.
const ABIERTOS = 'dialog[open], [aria-modal="true"]'
function visible(el) {
  return Boolean(el.offsetParent || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden'
}
// Con dos abiertas (la ficha y, encima, «¿Cuáles das?»), la de encima no es
// siempre la última en el HTML: se pregunta a la pantalla quién tapa a quién.
function elDeEncima(abiertos, doc) {
  const win = doc.defaultView
  if (abiertos.length > 1 && doc.elementFromPoint && win) {
    for (const parte of [0.5, 0.9, 0.25]) {
      const el = doc.elementFromPoint(win.innerWidth / 2, win.innerHeight * parte)
      const caja = abiertos.filter((a) => a.contains(el)).pop()
      if (caja) return caja
    }
  }
  return abiertos[abiertos.length - 1]
}
export function cerrarLoAbierto(doc = document) {
  const abiertos = [...doc.querySelectorAll(ABIERTOS)].filter(visible)
  if (!abiertos.length) return false
  const arriba = elDeEncima(abiertos, doc)
  // La ficha de una carta, con su «×»: es quien devuelve la carta a su hueco (796).
  const suya = arriba.querySelector('#mcEdCerrar')
  if (suya) { suya.click(); return true }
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
    // `canGoBack` y no `history.length`: al volver, el historial no se acorta
    // (sigue contando lo de delante) y la app no se iba nunca al fondo.
    if (canGoBack) win.history.back()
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
    if (!/^(https?|capacitor):$/.test(u.protocol)) return
    // Una pantalla de PokeDoc va sola, salvo que pida otra pestaña (aquí no hay
    // pestañas) o venga escrita entera (en el iPhone la página es capacitor://).
    if (u.origin === win.location.origin && !vaEnElNavegador(u.pathname) && a.target !== '_blank' && !a.hasAttribute('download')) return
    if (irA(u.href, win)) e.preventDefault()
  })
  // Y lo que la web abre por código en otra pestaña (WhatsApp, X, «ver como
  // repetición»). Sin dirección, null: quien abre una en blanco para meterle un
  // PDF ya sabe descargarlo (y aquí eso es la hoja de compartir).
  win.open = (direccion) => {
    if (direccion) irA(String(direccion), win)
    return null
  }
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
    // A la altura de lo que lleva debajo: cada página tiene su margen.
    const alinear = () => {
      // Se baja por lo que solo agrupa hasta lo primero que se ve: un texto o
      // algo con fondo o borde propio.
      const seVe = (x) => x !== grande && x.offsetHeight > 0 && x.offsetWidth > 0
      const conCaja = (x) => { const c = win.getComputedStyle(x); return c.backgroundImage !== 'none' || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(c.backgroundColor) || parseFloat(c.borderLeftWidth) > 0 }
      let el = [...main.children].find(seVe)
      for (let n = 0; el && n < 8 && !conCaja(el); n++) {
        const dentro = [...el.children].find(seVe)
        if (!dentro) break
        el = dentro
      }
      const x = el ? Math.round(el.getBoundingClientRect().left - grande.getBoundingClientRect().left) : -1
      if (x >= 0 && x <= 40) grande.style.paddingLeft = `${x}px`
    }
    win.requestAnimationFrame(alinear)
    win.setTimeout(alinear, 900)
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
  // La cabecera de detalle la pone barra-movil.js cuando le toca (puede ser
  // después): si llega, el título grande sobra (Cartas lleva «‹ Colección»).
  if (grande && 'MutationObserver' in win) {
    const quitar = () => {
      if (!raiz.classList.contains('con-cabecera-detalle')) return false
      grande?.remove()
      doc.querySelector('.app-titulo-mini')?.remove()
      grande = null
      return true
    }
    if (!quitar()) {
      const ob = new win.MutationObserver(() => { if (quitar()) ob.disconnect() })
      ob.observe(raiz, { attributes: true, attributeFilter: ['class'] })
      win.setTimeout(() => ob.disconnect(), 10000)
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
  // Un interruptor o una casilla también se notan al cambiar.
  win.document.addEventListener('change', (e) => { if (e.target.matches?.('input[type="checkbox"], input[type="radio"]')) h.impact?.({ style: 'LIGHT' }).catch?.(() => {}) })
  win.addEventListener('pd-exito', () => h.notification?.({ type: 'SUCCESS' }).catch?.(() => {}))
  // La web ya vibra con navigator.vibrate en muchos sitios (mantener pulsada
  // una carta, acertar o fallar un reto, los efectos), pero el iPhone no lo
  // hace nunca y Android lo hace a lo bruto: en la app, cada vibración pasa a
  // la del sistema. Un toque corto es ligero; uno más largo, medio; un patrón
  // (varios golpes, como el de fallar), el de error.
  try {
    Object.defineProperty(win.navigator, 'vibrate', { configurable: true, value: (patron) => { vibrarComo(h, patron); return true } })
  } catch {}
}

export function estiloDeVibracion(patron) {
  if (Array.isArray(patron)) return patron.length > 1 ? { notification: 'ERROR' } : estiloDeVibracion(patron[0])
  const ms = Number(patron) || 0
  if (ms <= 0) return null
  return { impact: ms <= 15 ? 'LIGHT' : ms <= 30 ? 'MEDIUM' : 'HEAVY' }
}
function vibrarComo(h, patron) {
  const e = estiloDeVibracion(patron)
  if (!e) return
  const p = e.notification ? h.notification?.({ type: e.notification }) : h.impact?.({ style: e.impact })
  p?.catch?.(() => {})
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
  // En su carpeta, que se vacía cada vez: si no, cada imagen compartida se
  // quedaba en el móvil para siempre.
  await fs.rmdir?.({ path: 'compartir', directory: 'CACHE', recursive: true }).catch(() => {})
  const { uri } = await fs.writeFile({ path: `compartir/${nombreSeguro(nombre)}`, data: await aBase64(blob, win), directory: 'CACHE', recursive: true })
  await share.share({ ...extra, files: [uri], dialogTitle: extra.dialogTitle || 'Guardar o compartir' })
  return true
}
function montarCompartir(win) {
  const share = plugin('Share', win)
  if (!share) return
  const nav = win.navigator
  // Cerrar la hoja sin elegir nada no es un fallo: la web espera un AbortError
  // (y si no lo es, prueba otro camino: abría WhatsApp a quien había cancelado).
  const compartir = (datos) => mandar(datos).catch((e) => {
    if (/cancel/i.test(e?.message || '')) throw new win.DOMException('Cancelado', 'AbortError')
    throw e
  })
  const mandar = async (datos = {}) => {
    const { title, files } = datos
    const text = aDireccionPublica(datos.text)
    const url = aDireccionPublica(datos.url)
    if (files?.length) {
      const f = files[0]
      if (await guardarYCompartir(win, f, f.name || 'pokedoc.png', { title, text })) return
    }
    await share.share({ title, text, url })
  }
  // Y lo que se copia al portapapeles, con la dirección de la web.
  const escribir = nav.clipboard?.writeText?.bind(nav.clipboard)
  if (escribir) try { nav.clipboard.writeText = (t) => escribir(aDireccionPublica(t)) } catch {}
  try {
    Object.defineProperty(nav, 'share', { value: compartir, configurable: true })
    Object.defineProperty(nav, 'canShare', { value: () => true, configurable: true })
  } catch {}
  // Las descargas: se crean con un <a download> que a veces ni se mete en la
  // página (a.click() sin más), así que se mira en el propio click().
  const original = win.HTMLAnchorElement.prototype.click
  const descargar = (a) => {
    if (!a.hasAttribute('download')) return false
    if (!/^(blob:|data:)/.test(a.href)) {
      // Un fichero de la web: si va dentro de la app, se comparte; si no (un
      // .zip, un PDF), lo baja el navegador.
      const u = new URL(a.href, win.location.href)
      if (!esDePokeDoc(u, win) || vaEnElNavegador(u.pathname)) return irA(a.href, win)
    }
    win.fetch(a.href).then((r) => r.blob()).then((b) => guardarYCompartir(win, b, a.getAttribute('download') || 'pokedoc')).catch(() => {})
    return true
  }
  win.HTMLAnchorElement.prototype.click = function () { if (!descargar(this)) original.call(this) }
  win.document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[download]')
    if (a && descargar(a)) e.preventDefault()
  }, true)
}

// EN EL IPHONE, la página es capacitor://pokedoc.es: lo que en Android va a la
// red solo (las funciones de Netlify, /sprite/…), aquí hay que mandarlo a mano
// a https://pokedoc.es. Las peticiones, por CapacitorHttp (sin CORS); las
// imágenes, cambiándoles la dirección.
let tablaDeRutas = null
async function rutasDeRed(win) {
  if (!tablaDeRutas) tablaDeRutas = win.fetch('/rutas.json').then((r) => r.json()).then((t) => t.filter((x) => x.red).map((x) => x.de)).catch(() => [])
  return tablaDeRutas
}
export function esDeRed(ruta, red = []) {
  if (ruta.startsWith('/.netlify/')) return true
  const b = ruta.split('/').filter(Boolean)
  return red.some((patron) => {
    const a = patron.split('/').filter(Boolean)
    for (let i = 0; i < a.length; i++) {
      if (a[i] === '*') return true
      if (i >= b.length || (!a[i].startsWith(':') && a[i] !== b[i])) return false
    }
    return a.length === b.length
  })
}
function montarRedEnIOS(win) {
  const http = plugin('CapacitorHttp', win)
  if (!http) return
  const original = win.fetch.bind(win)
  win.fetch = async (entrada, opciones = {}) => {
    let url
    try { url = new URL(typeof entrada === 'string' ? entrada : entrada.url, win.location.href) } catch { return original(entrada, opciones) }
    if (url.hostname !== RutasHost || !esDeRed(url.pathname, await rutasDeRed(win))) return original(entrada, opciones)
    const metodo = String(opciones.method || entrada.method || 'GET').toUpperCase()
    const cabeceras = {}
    new win.Headers(opciones.headers || entrada.headers || {}).forEach((v, k) => { cabeceras[k] = v })
    const cuerpoDe = opciones.body ?? (entrada instanceof win.Request && !/^(GET|HEAD)$/.test(metodo) ? entrada : null)
    const datos = cuerpoDe == null ? undefined : typeof cuerpoDe === 'string' ? cuerpoDe : await new win.Response(cuerpoDe.body ?? cuerpoDe).text()
    const r = await http.request({ url: `${WEB}${url.pathname}${url.search}`, method: metodo, headers: cabeceras, data: datos, responseType: 'text' })
    const cuerpo = typeof r.data === 'string' ? r.data : JSON.stringify(r.data)
    return new win.Response(cuerpo, { status: r.status, headers: r.headers })
  }
  const arreglar = (img) => {
    const src = img.getAttribute('src') || ''
    if (/^\/(sprite|escaneo|yt-portada|tarjeta|insignia|\.netlify)\b/.test(src)) img.setAttribute('src', WEB + src)
  }
  const doc = win.document
  doc.querySelectorAll('img[src^="/"]').forEach(arreglar)
  new win.MutationObserver((cambios) => {
    for (const c of cambios) {
      if (c.type === 'attributes' && c.target.tagName === 'IMG') arreglar(c.target)
      for (const n of c.addedNodes || []) {
        if (n.nodeType !== 1) continue
        if (n.tagName === 'IMG') arreglar(n)
        else n.querySelectorAll?.('img[src^="/"]').forEach(arreglar)
      }
    }
  }).observe(doc.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] })
  // Las que se cargan sin entrar en la página (`new Image()`, para pintar una
  // imagen de compartir): el mismo arreglo al ponerles la dirección.
  const src = Object.getOwnPropertyDescriptor(win.HTMLImageElement.prototype, 'src')
  if (src?.set) Object.defineProperty(win.HTMLImageElement.prototype, 'src', { ...src, set(v) { src.set.call(this, /^\/\.netlify\//.test(v) ? WEB + v : v) } })
}
const RutasHost = 'pokedoc.es'

// Lo que se comparte o se copia siempre con la dirección de la web: en el
// iPhone, la de la página empieza por capacitor://, que fuera de la app no abre.
export function aDireccionPublica(texto) {
  return typeof texto === 'string' ? texto.replace(/capacitor:\/\/pokedoc\.es/g, WEB).replace(/https?:\/\/localhost(?::\d+)?/g, WEB) : texto
}

// SIN CONEXIÓN (1622): la app abre sin internet (la web va dentro), pero lo que
// pide datos no llega. Una franja arriba lo dice mientras dure, y se va sola.
function montarSinConexion(win) {
  const doc = win.document
  let franja = null
  const poner = () => {
    if (win.navigator.onLine !== false) { franja?.remove(); franja = null; return }
    if (franja) return
    franja = doc.createElement('div')
    franja.className = 'app-sin-conexion'
    franja.setAttribute('role', 'status')
    franja.textContent = 'Sin conexión: lo que necesita internet no cargará hasta que vuelva.'
    doc.body.append(franja)
  }
  win.addEventListener('offline', poner)
  win.addEventListener('online', poner)
  poner()
}

// LA PANTALLA DE ARRANQUE se quita cuando la primera página está pintada, no a
// un tiempo fijo: con un móvil lento se veía un fogonazo en negro, y con uno
// rápido se esperaba de más. Si esto no llegara a correr, se va sola a los
// cinco segundos (capacitor.config.json).
function quitarArranque(win) {
  const splash = plugin('SplashScreen', win)
  if (!splash?.hide) return
  try { if (win.sessionStorage.getItem('pd-app-arrancada')) return; win.sessionStorage.setItem('pd-app-arrancada', '1') } catch {}
  let hecho = false
  const quitar = () => { if (!hecho) { hecho = true; splash.hide({ fadeOutDuration: 220 }).catch?.(() => {}) } }
  win.requestAnimationFrame(() => win.requestAnimationFrame(quitar))
  win.setTimeout(quitar, 600)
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
  montarActualizaciones(win)
  montarSinConexion(win)
  montarMovimiento(win)
  quitarArranque(win)
  if (plataforma(win) === 'ios') montarRedEnIOS(win)
  // El worker de la web no pinta nada dentro de la app (y uno viejo, de cuando
  // la app abría pokedoc.es por internet, serviría páginas viejas): fuera.
  win.navigator.serviceWorker?.getRegistrations?.().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {})
  // Por si la cabecera no la pidió (una página vieja en caché): la hoja del modo app.
  if (!win.document.querySelector('link[href="/css/app-nativa.css"]')) {
    const l = win.document.createElement('link')
    l.rel = 'stylesheet'
    l.href = '/css/app-nativa.css'
    win.document.head.append(l)
  }
  const app = plugin('App', win)
  app?.addListener?.('appUrlOpen', ({ url }) => alAbrirDireccion(url, win, true))
  // Si la app se abrió en frío desde un enlace o desde la vuelta de Google.
  app?.getLaunchUrl?.().then((r) => { alAbrirDireccion(r?.url, win, false) }).catch?.(() => {})
  // En el iPhone, volver deslizando lo hace el propio sistema (1617:
  // allowsBackForwardNavigationGestures en MainViewController.swift, con la
  // página de antes debajo); aquí solo que no se pueda pellizcar (1545).
  if (plataforma(win) === 'ios') import('./sin-zoom.js').then((z) => z.montarSinZoom()).catch(() => {})
  return true
}
