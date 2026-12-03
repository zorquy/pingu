// VOLVER CON EL DEDO (tanda 1530, C de la propuesta «PokeDoc como una app»).
// En el iPhone, con PokeDoc instalada, Safari quita su gesto de volver (la web
// va a pantalla completa) y solo quedaba el botón de arriba: es lo que más
// delata que no es una app. Aquí, arrastrar desde el borde izquierdo lleva la
// página con el dedo y, pasado un tercio de la pantalla (o con un tirón), se
// vuelve a la de antes. En Android no hace falta (el sistema tiene su gesto) y
// en Safari normal tampoco: lo monta `barra-movil.js` solo en el iPhone
// instalado, como tirar para recargar (732).
//
// No arranca dentro de una hoja ni de algo que se desliza de lado (una fila de
// chips, el carrusel de la ficha): ahí el gesto es suyo. Con «menos movimiento»,
// la página no se mueve: solo la flecha.
import { dentroDeFilaLateral } from './tirar-refrescar.js'

export const BORDE = 24
export const PARTE = 0.33

// ¿Se vuelve al soltar? Lejos (un tercio del ancho) o rápido y decidido, y
// siempre más de lado que hacia abajo.
export function tocaVolver({ dx, dy, ancho, ms }) {
  if (dx <= 0 || Math.abs(dy) > dx) return false
  if (dx >= ancho * PARTE) return true
  return dx >= 60 && ms > 0 && dx / ms >= 0.5
}

export function esIphoneInstalado(win = window) {
  return win.navigator?.standalone === true
}

export function montarVolverConDedo({ doc = document, win = window, volver = () => win.history.back() } = {}) {
  const raiz = doc.documentElement
  const flecha = doc.createElement('div')
  flecha.className = 'bm-volver'
  flecha.setAttribute('aria-hidden', 'true')
  flecha.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>'
  doc.body.appendChild(flecha)
  const quieto = () => win.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let inicio = null
  let tirando = false
  const soltar = () => {
    raiz.classList.remove('volviendo')
    raiz.style.removeProperty('--volver')
    flecha.style.removeProperty('--parte')
    flecha.classList.remove('lista')
  }
  doc.addEventListener('touchstart', (e) => {
    const t = e.touches[0]
    const dentro = e.target.closest?.('dialog[open], [data-sin-volver], .bm-burbuja, .nav-user-dropdown')
    // Sin página de antes no hay a dónde volver.
    inicio = e.touches.length === 1 && t.clientX <= BORDE && win.history.length > 1 && !dentro && !doc.querySelector('dialog[open]') && !dentroDeFilaLateral(e.target, win)
      ? { x: t.clientX, y: t.clientY, t: e.timeStamp || Date.now(), ancho: doc.documentElement.clientWidth || win.innerWidth }
      : null
    tirando = false
  }, { passive: true })
  doc.addEventListener('touchmove', (e) => {
    if (!inicio) return
    const dx = e.touches[0].clientX - inicio.x
    const dy = e.touches[0].clientY - inicio.y
    if (!tirando) {
      // Hasta que se ve hacia dónde va, nada: un gesto que baja es desplazar.
      if (Math.abs(dy) > 10 && Math.abs(dy) >= dx) { inicio = null; return }
      if (dx < 10) return
      tirando = true
      raiz.classList.add('volviendo')
    }
    const x = Math.max(0, dx)
    if (!quieto()) raiz.style.setProperty('--volver', `${Math.round(x)}px`)
    // El ancho de cuando empezó: con la página movida, el del navegador crece
    // (lo desplazado ensancha la vista) y el tercio no llegaba nunca.
    const parte = Math.min(1, x / (inicio.ancho * PARTE))
    flecha.style.setProperty('--parte', String(parte))
    flecha.classList.toggle('lista', parte >= 1)
  }, { passive: true })
  const acabar = (e) => {
    if (!inicio) return
    const t = e.changedTouches?.[0]
    const ok = tirando && t && tocaVolver({ dx: t.clientX - inicio.x, dy: t.clientY - inicio.y, ancho: inicio.ancho, ms: (e.timeStamp || Date.now()) - inicio.t })
    inicio = null
    tirando = false
    if (!ok) { soltar(); return }
    if (quieto()) { soltar(); volver(); return }
    // La página sale por la derecha y entonces se vuelve.
    raiz.classList.add('volviendo-sale')
    win.setTimeout(() => { volver(); win.setTimeout(() => { raiz.classList.remove('volviendo-sale'); soltar() }, 600) }, 160)
  }
  doc.addEventListener('touchend', acabar)
  doc.addEventListener('touchcancel', () => { inicio = null; tirando = false; soltar() })
  // La salida ya la anima el gesto: la transición entre páginas del navegador
  // (la de movil.css) se salta, o se aborta a medias por el cambio de vista.
  win.addEventListener('pageswap', (e) => { if (raiz.classList.contains('volviendo-sale')) e.viewTransition?.skipTransition() })
  // Al volver a esta página desde la caché del navegador (bfcache), quieta.
  win.addEventListener('pageshow', () => { raiz.classList.remove('volviendo-sale'); soltar() })
  return flecha
}
