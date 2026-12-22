// LA FOTO DE CADA PANTALLA (tanda 1657, solo en la app; PINGU: «que todo sea instantáneo»).
// Una pantalla es una página entera: arrancarla cuesta de medio segundo a dos en un móvil
// modesto. Así que al verla se guarda cómo queda —su HTML ya pintado, sin código, y solo lo que
// cabe en la pantalla— y la próxima vez sale ESO en el mismo toque, mientras la de verdad
// arranca debajo. Cuando está llena, la foto se va. Es lo que hacen el iPhone y Android al
// volver a una app.
//
// Vive en el marco (js/app-marco.js). Las fotos son de una cuenta y de una versión de la app: al
// cambiar cualquiera de las dos, se tiran.
const BASE = 'pd-app-fotos'
const TOPE = 60 // pantallas guardadas
const NODOS = 2600
const DIAS = 10
// Lo que no se guarda: lo privado de otros, lo que se está escribiendo o jugando, y entrar.
const SIN_FOTO = /^\/(mensajes|auth|onboarding|curso|laboratorio|constructor|repeticiones|editor-guia|carta-del-dia|mas-caro|quien-es|ordena-precio|que-expansion|parejas|nueve|evento|torneo|tienda|tu-2026|tu-anio|reset-password|compartir)(\.html|\/|$)/
export const admiteFoto = (ruta) => !SIN_FOTO.test(ruta)
// La misma pantalla, se llegue como se llegue.
export function claveDeFoto(url, origen = 'https://pokedoc.es') {
  const u = new URL(url, origen)
  for (const k of ['nuevo', 'escanear', 'utm_source', 'utm_medium', 'utm_campaign']) u.searchParams.delete(k)
  const ruta = u.pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/'
  return (ruta === '/index' ? '/' : ruta) + u.search
}
export const caducada = (f, ahora = Date.now()) => !f || ahora - f.en > DIAS * 864e5

const MUDOS = new Set(['SCRIPT', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'VIDEO', 'AUDIO', 'DIALOG', 'OBJECT'])
// El HTML de lo que se ve. Lo escondido y lo que queda por debajo se copia VACÍO: la hoja de
// estilos cuenta hijos (:nth-child, :has) y quitarlo movería lo demás.
export function retratar(doc) {
  const win = doc.defaultView
  const alto = win.innerHeight * 1.1
  let n = 0
  const copiar = (e) => {
    if (e.nodeType === 3) return doc.createTextNode(e.data)
    if (e.nodeType !== 1 || MUDOS.has(e.tagName)) return null
    if (++n > NODOS) throw new Error('muy grande')
    if (e.tagName === 'CANVAS') {
      const i = doc.createElement('img')
      i.className = e.className
      i.style.cssText = `${e.style.cssText};width:${e.clientWidth}px;height:${e.clientHeight}px`
      try { i.src = e.toDataURL() } catch { return null }
      return i
    }
    if (e.namespaceURI !== 'http://www.w3.org/1999/xhtml') return e.cloneNode(true)
    const c = e.cloneNode(false)
    if (c.id) c.removeAttribute('autofocus')
    if (e.tagName === 'IMG') {
      if (e.currentSrc) { c.src = e.currentSrc; for (const a of ['srcset', 'sizes', 'loading', 'onerror', 'onload', 'data-respaldos']) c.removeAttribute(a) }
      return c
    }
    if (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA') { c.removeAttribute('value'); return c }
    const r = e.getBoundingClientRect()
    if (r.top > alto || (r.width === 0 && r.height === 0 && win.getComputedStyle(e).display === 'none')) return c
    for (const h of e.childNodes) { const x = copiar(h); if (x) c.append(x) }
    return c
  }
  const cuerpo = copiar(doc.body)
  const estilos = [...doc.querySelectorAll('link[rel="stylesheet"], style')].map((x) => (x.tagName === 'LINK' ? `<link rel="stylesheet" href="${x.href.replace(/"/g, '&quot;')}">` : `<style>${x.textContent.replace(/<\//g, '<\\/')}</style>`)).join('')
  const atributos = [...doc.documentElement.attributes].map((a) => ` ${a.name}="${a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('')
  return `<!doctype html><html${atributos}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">${estilos}<style>*,*::before,*::after{animation:none!important;transition:none!important}html{scroll-behavior:auto!important}</style></head>${cuerpo.outerHTML}</html>`
}

// ── Guardarlas ── En memoria, para que salgan en el mismo toque; y en el móvil, para mañana.
export class Fotos {
  constructor(win, { quien = () => '', version = '' } = {}) {
    this.win = win
    this.quien = quien
    this.version = version
    this.vivas = new Map()
    this.bd = null
  }
  get sello() { return `${this.quien()}|${this.version}` }
  async abrir() {
    try {
      this.bd = await new Promise((ok, mal) => {
        const p = this.win.indexedDB.open(BASE, 1)
        p.onupgradeneeded = () => p.result.createObjectStore('fotos')
        p.onsuccess = () => ok(p.result)
        p.onerror = () => mal(p.error)
      })
      const s = this.bd.transaction('fotos', 'readwrite').objectStore('fotos')
      const [claves, todas] = await Promise.all([s.getAllKeys(), s.getAll()].map((p) => new Promise((ok, mal) => { p.onsuccess = () => ok(p.result); p.onerror = () => mal(p.error) })))
      claves.forEach((k, i) => { const f = todas[i]; if (f.sello !== this.sello || caducada(f)) this.borrar(k); else if (!this.vivas.has(k)) this.vivas.set(k, f) })
    } catch { /* sin sitio donde guardar: solo las de hoy */ }
  }
  almacen() { return this.bd?.transaction('fotos', 'readwrite').objectStore('fotos') }
  borrar(k) { this.vivas.delete(k); try { this.almacen()?.delete(k) } catch { /* igual */ } }
  de(url) { return this.vivas.get(claveDeFoto(url, this.win.location.origin)) || null }
  poner(url, html) {
    const k = claveDeFoto(url, this.win.location.origin)
    const f = { html, en: Date.now(), sello: this.sello }
    this.vivas.delete(k)
    this.vivas.set(k, f)
    try { this.almacen()?.put(f, k) } catch { /* igual */ }
    if (this.vivas.size > TOPE) this.borrar(this.vivas.keys().next().value)
  }
  olvidar() { this.vivas.clear(); try { this.almacen()?.clear() } catch { /* igual */ } }
}

// Enseñar una: un documento sin código encima de la tarjeta. Sus enlaces funcionan: los abre el marco.
export function ponerFoto(marco, t, foto) {
  const doc = marco.doc
  const f = doc.createElement('iframe')
  f.className = 'tj-foto'
  f.setAttribute('sandbox', 'allow-same-origin')
  f.setAttribute('aria-hidden', 'true')
  f.tabIndex = -1
  f.srcdoc = foto.html
  f.addEventListener('load', () => {
    const d = f.contentDocument
    if (!d) return
    if (marco.doc.documentElement.dataset.theme) d.documentElement.dataset.theme = marco.doc.documentElement.dataset.theme
    t.el.classList.add('foto-lista')
    t.fotoLista = true
    t.alFoto?.()
    d.addEventListener('click', (e) => {
      const a = e.target.closest?.('a[href]')
      if (!a) return
      e.preventDefault()
      const enBarra = a.closest('.bm')
      if (enBarra) return void marco.irA((a.querySelector('span')?.textContent || a.textContent).replace(/\d+\+?$/, '').trim())
      if (a.origin === marco.win.location.origin) marco.abrir(a.href, t)
    })
  }, { once: true })
  t.el.append(f)
  t.el.classList.add('con-foto')
  t.foto = f
}
export function quitarFoto(t) {
  const f = t.foto
  if (!f) return
  t.foto = null
  // Por donde fuera el dedo sigue ella.
  try { const y = f.contentWindow.scrollY; if (y > 4) t.f.contentWindow.scrollTo({ top: y, behavior: 'instant' }) } catch { /* arriba */ }
  t.el.classList.remove('con-foto')
  f.style.opacity = '0'
  setTimeout(() => f.remove(), 170)
}
