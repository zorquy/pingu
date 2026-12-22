// CÓMO SE MUEVE LA APP (tanda 1624): lo que hace que parezca una app y no una
// web, solo dentro de ella (lo monta js/app-nativa.js en cada pantalla). Los
// estilos, en css/app-nativa.css.
import { tocaVolver, BORDE } from './volver-con-dedo.js'
import { dentroDeFilaLateral } from './tirar-refrescar.js'

const plugin = (nombre, win) => win.Capacitor?.Plugins?.[nombre] || null
const guardar = (win, k, v) => { try { win.sessionStorage.setItem(k, v) } catch {} }
const EDITABLE = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=file]):not([type=color]), textarea, [contenteditable="true"]'

// CADA SECCIÓN SE ACUERDA DE DÓNDE ESTABAS. En una app, ir de Colección a
// Comunidad y volver te deja en la carta que mirabas, no en el principio. Al
// salir de una página se apunta su dirección en su sección (la posición ya la
// apunta barra-movil.js); al tocar esa sección, se abre ahí. Tocarla otra vez
// lleva a su lista, como siempre. Pasada media hora, a la lista directamente.
const CLAVE_SECCION = 'pd-app-seccion:'
export const MEMORIA = 30 * 60 * 1000
export function dondeEstabas(dato, { ahoraMs = Date.now() } = {}) {
  let d = null
  try { d = JSON.parse(dato || 'null') } catch {}
  return d?.url?.startsWith('/') && ahoraMs - d.t < MEMORIA ? d.url : null
}
export function montarSecciones(win = window) {
  const doc = win.document
  const barra = doc.querySelector('.bm')
  if (!barra) return
  const nombre = (a) => (a?.querySelector('span')?.textContent || a?.textContent || '').trim()
  const mia = nombre(barra.querySelector('a[aria-current="page"]'))
  win.addEventListener('pagehide', () => {
    if (mia) guardar(win, CLAVE_SECCION + mia, JSON.stringify({ url: `${win.location.pathname}${win.location.search}${win.location.hash}`, t: Date.now() }))
  })
  barra.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]')
    if (!a || a.dataset.ver || !nombre(a) || nombre(a) === mia) return
    let guardado = null
    try { guardado = win.sessionStorage.getItem(CLAVE_SECCION + nombre(a)) } catch {}
    const url = dondeEstabas(guardado)
    if (url) a.setAttribute('href', url)
    guardar(win, 'pd-app-paso', 'pestania')
  }, true)
}

// CON EL TECLADO FUERA, la barra de pestañas y la burbuja se apartan (en Android
// se subían encima del teclado y tapaban lo que se escribe), y tocar fuera del
// campo lo cierra: en la app no está la fila de «Hecho» que pone Safari.
export function montarTeclado(win = window) {
  const doc = win.document
  const raiz = doc.documentElement
  const visor = win.visualViewport
  let alto = 0
  const mirar = () => {
    const ahora = visor?.height || win.innerHeight
    const escribiendo = Boolean(doc.activeElement?.matches?.(EDITABLE))
    if (!escribiendo || ahora > alto) alto = ahora
    raiz.classList.toggle('app-teclado', escribiendo && alto - ahora > 150)
  }
  visor?.addEventListener('resize', mirar)
  win.addEventListener('resize', mirar)
  doc.addEventListener('focusout', () => win.setTimeout(mirar, 60))
  mirar()
  doc.addEventListener('click', (e) => {
    if (!raiz.classList.contains('app-teclado')) return
    if (!e.target.closest?.(`${EDITABLE}, a, button, label, select, input, [role="button"], [role="option"]`)) doc.activeElement?.blur?.()
  })
}

// VOLVER DESLIZANDO CON ALGO ABIERTO (iPhone). El gesto del sistema vuelve de
// PÁGINA: con la ficha de una carta delante, se llevaba la lista de debajo. Con
// algo abierto se apaga (el plugin PokeDoc, PokeDocPlugin.swift) y, si lo abierto
// ocupa la pantalla, el gesto lo aparta a él siguiendo el dedo.
export function ocupaLaPantalla(caja, ancho, alto) {
  return Boolean(caja) && caja.top <= 2 && caja.left <= 2 && caja.width >= ancho - 4 && caja.height >= alto - 4
}
export function montarGestoDeVolver(win = window) {
  const doc = win.document
  // En el marco (1628) no hay gesto del sistema que apagar: la tarjeta la lleva el dedo.
  const marco = (() => { try { return win.frameElement?.__tj?.marco || null } catch { return null } })()
  const nativo = marco ? null : plugin('PokeDoc', win)
  let activo = true
  const poner = () => {
    const toca = !doc.querySelector('dialog[open]')
    if (toca === activo) return
    activo = toca
    nativo?.gestoDeVolver?.({ activo }).catch?.(() => {})
  }
  new win.MutationObserver(poner).observe(doc.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'], childList: true })
  // Cada página empieza con el gesto puesto, por si la de antes se fue con algo abierto.
  nativo?.gestoDeVolver?.({ activo: true }).catch?.(() => {})
  poner()

  let g = null
  doc.addEventListener('touchstart', (e) => {
    const t = e.touches[0]
    g = null
    if (e.touches.length !== 1 || t.clientX > BORDE) return
    const d = e.target.closest?.('dialog[open]')
    if (!d && marco) {
      if (doc.querySelector('dialog[open]') || dentroDeFilaLateral(e.target, win)) return
      g = { marco: true, x: t.clientX, y: t.clientY, t: e.timeStamp, tira: false }
      return
    }
    // Sin nada abierto, el gesto es del sistema, que ya lo anima: la página que
    // vuelve no lo repite (CLASE_MOVIL).
    if (!d) { guardar(win, 'pd-app-paso', 'borde'); win.setTimeout(() => { try { if (win.sessionStorage.getItem('pd-app-paso') === 'borde') win.sessionStorage.removeItem('pd-app-paso') } catch {} }, 2500); return }
    if (!ocupaLaPantalla(d.getBoundingClientRect(), win.innerWidth, win.innerHeight) || dentroDeFilaLateral(e.target, win)) return
    e.stopPropagation()
    g = { d, x: t.clientX, y: t.clientY, t: e.timeStamp, tira: false }
  }, { capture: true, passive: true })
  doc.addEventListener('touchmove', (e) => {
    if (!g) return
    e.stopPropagation()
    const dx = e.touches[0].clientX - g.x
    const dy = e.touches[0].clientY - g.y
    if (!g.tira) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= dx) { g = null; return }
      if (dx < 8) return
      g.tira = true
      if (g.d) { g.d.style.animation = 'none'; g.d.style.transition = 'none' }
      // Con algo que deshacer dentro (una expansión abierta), se deshace al soltar.
      else g.lleva = !win.frameElement.__tj.historial.length && marco.arrastrar(dx)
    }
    if (g.marco) { if (g.lleva) marco.arrastrar(dx); return }
    g.d.style.transform = `translateX(${Math.max(0, Math.round(dx))}px)`
  }, { capture: true, passive: true })
  const soltar = (e) => {
    const x = g
    g = null
    if (!x?.tira) return
    e.stopPropagation()
    const t = e.changedTouches?.[0]
    const si = e.type === 'touchend' && t && tocaVolver({ dx: t.clientX - x.x, dy: t.clientY - x.y, ancho: win.innerWidth, ms: e.timeStamp - x.t })
    if (x.marco) {
      if (x.lleva) void marco.soltarArrastre(t ? t.clientX - x.x : 0, Boolean(si))
      else if (si) marco.volver()
      return
    }
    x.d.style.transition = 'transform 0.26s cubic-bezier(0.32, 0.72, 0, 1)'
    x.d.style.transform = si ? 'translateX(100%)' : 'translateX(0)'
    win.setTimeout(() => {
      if (si) x.d.close()
      for (const p of ['transform', 'transition']) x.d.style.removeProperty(p)
      // La animación de entrar no puede volver a arrancar al soltarla a medias.
      if (si) x.d.style.removeProperty('animation')
      else x.d.addEventListener('close', () => x.d.style.removeProperty('animation'), { once: true })
    }, 270)
  }
  doc.addEventListener('touchend', soltar, { capture: true })
  doc.addEventListener('touchcancel', soltar, { capture: true })
}

// VOLVER A LA APP al cabo de un rato: lo que hay en pantalla es de hace horas.
// Se recarga sola, salvo que haya algo abierto o a medio escribir.
const RATO = 20 * 60 * 1000
export function montarVuelta(win = window) {
  const doc = win.document
  let fuera = 0
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) { fuera = Date.now(); return }
    const mucho = fuera && Date.now() - fuera > RATO
    fuera = 0
    if (!mucho || win.navigator.onLine === false || doc.querySelector('dialog[open], video')) return
    if ([...doc.querySelectorAll('textarea, [contenteditable="true"], input[type="text"]')].some((c) => (c.value ?? c.textContent ?? '').trim())) return
    win.location.reload()
  })
}

// UNA SOLA FLECHA DE VOLVER. Dentro de una expansión había dos, una encima de
// otra: la de la barra de arriba y la de la página. En la app se ve la de arriba
// y hace lo de la otra, que sube a Expansiones aunque se viniera de un enlace.
function montarFlecha(win) {
  win.document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.bm-cab-volver')) return
    const suya = win.document.getElementById('mcAlbumVolver')
    if (!suya?.getClientRects().length) return
    e.preventDefault()
    e.stopPropagation()
    suya.click()
  }, true)
}

// SALIR DE «ENTRAR»: esa pantalla no lleva barras, y sin el navegador alrededor
// no había forma de volver a lo que estabas mirando.
function montarSalirDeEntrar(win) {
  const doc = win.document
  const caja = doc.querySelector('.auth-page')
  if (!caja) return
  const b = doc.createElement('button')
  b.type = 'button'
  b.className = 'app-salir'
  b.setAttribute('aria-label', 'Cerrar y volver')
  b.addEventListener('click', () => {
    let deCasa = false
    try { deCasa = Boolean(doc.referrer) && new URL(doc.referrer).origin === win.location.origin && !/\/auth/.test(doc.referrer) } catch {}
    // Si la de antes pedía cuenta, volver ahí traería otra vez aquí: al inicio.
    const pedia = new URLSearchParams(win.location.search).get('volver')
    const antes = deCasa ? new URL(doc.referrer) : null
    if (antes && antes.pathname + antes.search !== pedia && win.history.length > 1) win.history.back()
    else win.location.href = '/index.html'
  })
  doc.body.append(b)
}

export function montarMovimiento(win = window) {
  let enMarco = false
  try { enMarco = Boolean(win.frameElement?.__tj) } catch {}
  montarTeclado(win)
  if (!enMarco) {
    montarSecciones(win)
    montarVuelta(win)
  }
  montarFlecha(win)
  montarSalirDeEntrar(win)
  if (win.Capacitor?.getPlatform?.() === 'ios') montarGestoDeVolver(win)
}
