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
    // Un enlace de pokedoc.es (o el aviso que lo abre): la misma página, pero
    // la de dentro de la app.
    if (u.hostname === RutasHost || u.hostname === win.location.hostname) {
      const aqui = `${u.pathname}${u.search}${u.hash}`
      if (aqui !== `${win.location.pathname}${win.location.search}${win.location.hash}`) win.location.href = aqui
    }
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
    if (u.origin === win.location.origin || !/^https?:$/.test(u.protocol)) return
    // https://pokedoc.es/… escrito entero (en un mensaje, en una guía): dentro
    // de la app (en el iPhone la página es capacitor://pokedoc.es).
    if (u.hostname === RutasHost || u.hostname === win.location.hostname) {
      e.preventDefault()
      win.location.href = `${u.pathname}${u.search}${u.hash}`
      return
    }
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
  const { uri } = await fs.writeFile({ path: nombreSeguro(nombre), data: await aBase64(blob, win), directory: 'CACHE' })
  await share.share({ ...extra, files: [uri], dialogTitle: extra.dialogTitle || 'Guardar o compartir' })
  return true
}
function montarCompartir(win) {
  const share = plugin('Share', win)
  if (!share) return
  const nav = win.navigator
  const compartir = async (datos = {}) => {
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

// LA WEB VA DENTRO DE LA APP (1618). La app la sirve desde el propio móvil
// como pokedoc.es (RutasWebViewClient.java / RutasRouter.swift). Lo que sigue
// es lo que hace falta para que eso funcione como la web y se ponga al día solo.
export const WEB = 'https://pokedoc.es'
// Lo que no va dentro (app-nativa/empaquetar.mjs, FUERA): ni se baja.
const NO_VA_DENTRO = ['/assets/arranque/', '/assets/social/', '/assets/redes/', '/assets/correo/']

// Qué ficheros hay que bajar para pasar de lo que hay a `nueva`: los que no
// son iguales a los de dentro de la app (`base`). De los que ya estaban en la
// versión bajada anterior (`ahora`, en `capaActual`) se copia el fichero en vez
// de bajarlo otra vez. Pura, para probarla sin app.
export function planDeActualizacion({ base, ahora, nueva, capaActual = null }) {
  const todo = (h) => ({ ...(h?.f || {}), ...(h?.p || {}) })
  const B = todo(base)
  const A = todo(ahora)
  const N = todo(nueva)
  const bajar = []
  const copiar = []
  for (const [ruta, huella] of Object.entries(N)) {
    if (B[ruta] === huella || NO_VA_DENTRO.some((d) => ruta.startsWith(d))) continue
    if (capaActual && A[ruta] === huella && B[ruta] !== huella) copiar.push(ruta)
    else bajar.push(ruta)
  }
  return { bajar, copiar }
}

// Mirar si hay versión nueva en pokedoc.es y bajarla. Se pregunta por
// huellas-app.txt (doce cifras); si cambió, se baja huellas.json y solo los
// ficheros distintos, a Documents|files/pd-web/<versión>/. Cuando está todo,
// pd-web/actual.txt pasa a esa versión: la app la usa al abrirse la próxima vez
// (no a mitad de lo que estás haciendo). Por la red de verdad: CapacitorHttp y
// Filesystem.downloadFile no pasan por la vista web, que serviría lo de dentro.
let actualizando = false
export async function buscarActualizacion({ win = window, ahoraMs = Date.now() } = {}) {
  const http = plugin('CapacitorHttp', win)
  const fs = plugin('Filesystem', win)
  if (actualizando || !http || !fs?.downloadFile) return { hecho: false, motivo: 'sin plugins' }
  actualizando = true
  try {
    const remota = String((await http.get({ url: `${WEB}/huellas-app.txt?t=${ahoraMs}`, responseType: 'text' })).data || '').trim()
    if (!/^[0-9a-f]{12}$/.test(remota)) return { hecho: false, motivo: 'sin versión' }
    const ahora = await (await win.fetch('/huellas.json', { cache: 'no-store' })).json()
    if (ahora.va === remota) return { hecho: false, motivo: 'al día' }
    let pendiente = null
    try { pendiente = String((await fs.readFile({ path: 'pd-web/actual.txt', directory: 'DATA', encoding: 'utf8' })).data).trim() } catch {}
    if (pendiente === remota) return { hecho: false, motivo: 'ya bajada' }
    const crudo = (await http.get({ url: `${WEB}/huellas.json?t=${ahoraMs}`, responseType: 'text' })).data
    const nueva = typeof crudo === 'string' ? JSON.parse(crudo) : crudo
    if (nueva?.va !== remota) return { hecho: false, motivo: 'a medias' }
    const base = await (await win.fetch('/huellas-base.json')).json()
    const capaActual = pendiente && pendiente === ahora.va ? pendiente : null
    const { bajar, copiar } = planDeActualizacion({ base, ahora, nueva, capaActual })
    const dir = `pd-web/${remota}`
    for (const ruta of copiar) {
      try { await fs.copy({ from: `pd-web/${capaActual}${ruta}`, to: `${dir}${ruta}`, directory: 'DATA', toDirectory: 'DATA' }) } catch { bajar.push(ruta) }
    }
    for (const ruta of bajar) {
      await fs.downloadFile({ url: `${WEB}${ruta}`, path: `${dir}${ruta}`, directory: 'DATA', recursive: true })
    }
    await fs.writeFile({ path: `${dir}/huellas.json`, data: JSON.stringify(nueva), directory: 'DATA', encoding: 'utf8', recursive: true })
    await fs.writeFile({ path: 'pd-web/actual.txt', data: remota, directory: 'DATA', encoding: 'utf8', recursive: true })
    return { hecho: true, version: remota, bajados: bajar.length, copiados: copiar.length }
  } catch (e) {
    return { hecho: false, motivo: String(e?.message || e) }
  } finally {
    actualizando = false
  }
}

// Las versiones bajadas que ya no se usan, fuera (al abrir: la de ahora es la de actual.txt).
async function limpiarVersiones(win) {
  const fs = plugin('Filesystem', win)
  if (!fs?.readdir) return
  try {
    const actual = String((await fs.readFile({ path: 'pd-web/actual.txt', directory: 'DATA', encoding: 'utf8' })).data).trim()
    const { files } = await fs.readdir({ path: 'pd-web', directory: 'DATA' })
    for (const f of files || []) {
      const n = typeof f === 'string' ? f : f.name
      if (n && n !== 'actual.txt' && n !== actual) await fs.rmdir({ path: `pd-web/${n}`, directory: 'DATA', recursive: true }).catch(() => {})
    }
  } catch {}
}

function montarActualizaciones(win) {
  const mirar = () => {
    try {
      const ultima = Number(win.localStorage.getItem('pd-app-mirada') || 0)
      if (Date.now() - ultima < 30 * 60 * 1000) return
      win.localStorage.setItem('pd-app-mirada', String(Date.now()))
    } catch {}
    buscarActualizacion({ win }).catch(() => {})
  }
  win.setTimeout(() => { limpiarVersiones(win); mirar() }, 4000)
  plugin('App', win)?.addListener?.('resume', mirar)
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
    const datos = typeof opciones.body === 'string' ? opciones.body : undefined
    const r = await http.request({ url: `${WEB}${url.pathname}${url.search}`, method: metodo, headers: cabeceras, data: datos, responseType: 'text' })
    const cuerpo = typeof r.data === 'string' ? r.data : JSON.stringify(r.data)
    return new win.Response(cuerpo, { status: r.status, headers: r.headers })
  }
  const arreglar = (img) => {
    const src = img.getAttribute('src') || ''
    if (/^\/(sprite|escaneo|yt-portada|tarjeta|insignia)\b/.test(src)) img.setAttribute('src', WEB + src)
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
  app?.addListener?.('appUrlOpen', ({ url }) => alAbrirDireccion(url, win))
  // Si la app se abrió en frío desde un enlace o desde la vuelta de Google.
  app?.getLaunchUrl?.().then((r) => { if (r?.url) alAbrirDireccion(r.url, win) }).catch?.(() => {})
  // En el iPhone, volver deslizando lo hace el propio sistema (1617:
  // allowsBackForwardNavigationGestures en MainViewController.swift, con la
  // página de antes debajo); aquí solo que no se pueda pellizcar (1545).
  if (plataforma(win) === 'ios') import('./sin-zoom.js').then((z) => z.montarSinZoom()).catch(() => {})
  return true
}
