// EL DOBLE TOQUE (tanda 1506, PINGU: «todas menos la 1» de «Más app, tercera
// tanda»). Dos toques sobre la carta grande de una ficha la meten en «La
// quiero»; dos toques sobre un mensaje del foro le dan tu ❤. Lo de siempre (el
// corazón, el botón de reacción) sigue: esto es el atajo, y hace EXACTAMENTE
// lo que hace ese botón (se pulsa él), con su pregunta y su aviso.
//
// Se escucha el `click` (un toque también lo da): dos en menos de 300 ms y a
// menos de 30 px sobre lo mismo. `soloDedo` deja el ratón fuera (en el PC, dos
// clics sobre un texto es seleccionar una palabra). El segundo toque se apunta
// en `window.__pdDobleToqueEn`: la foto en grande (lightbox.js) espera un
// instante antes de abrirse y no se abre si llega.
const ENTRE_MS = 300
const LEJOS_PX = 30
const NO_ES_SUYO = 'a, button, input, textarea, select, label, [contenteditable="true"], .foro-reacciones'

export function esDobleToque(antes, ahora) {
  return Boolean(antes) && ahora.t - antes.t <= ENTRE_MS && Math.hypot(ahora.x - antes.x, ahora.y - antes.y) <= LEJOS_PX && antes.el === ahora.el
}

export function dobleToque(raiz, selector, alHacer, { soloDedo = false, tambienFotos = false } = {}) {
  let tipo = 'mouse'
  let antes = null
  raiz.addEventListener('pointerdown', (e) => { tipo = e.pointerType || 'mouse' }, { capture: true, passive: true })
  raiz.addEventListener('click', (e) => {
    if (soloDedo && tipo === 'mouse') return
    const el = e.target.closest?.(selector)
    if (!el || e.target.closest(NO_ES_SUYO) || (!tambienFotos && e.target.closest('img'))) { antes = null; return }
    const ahora = { t: e.timeStamp || Date.now(), x: e.clientX, y: e.clientY, el }
    if (!esDobleToque(antes, ahora)) { antes = ahora; return }
    antes = null
    window.__pdDobleToqueEn = Date.now()
    e.preventDefault()
    alHacer(el, e.clientX, e.clientY)
  }, true)
}

// El corazón que sale donde tocaste y se va. Con «menos movimiento», se ve un
// momento quieto; el temporizador lo quita igual (la lección de la 313).
export function corazonEn(x, y) {
  const c = document.createElement('span')
  c.setAttribute('aria-hidden', 'true')
  c.style.cssText = `position:fixed;left:${x - 48}px;top:${y - 48}px;width:96px;height:96px;z-index:700;pointer-events:none;filter:drop-shadow(0 8px 20px rgb(0 0 0 / 35%))`
  c.innerHTML = '<svg width="96" height="96" viewBox="0 0 24 24" fill="#f0609e" stroke="#ffffff" stroke-width="1"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>'
  document.body.append(c)
  const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (!quieto && c.animate) c.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.35 }, { transform: 'scale(1)', opacity: 1, offset: 0.7 }, { transform: 'scale(1.2) translateY(-24px)', opacity: 0 }], { duration: 800, easing: 'ease-out' })
  setTimeout(() => c.remove(), quieto ? 500 : 820)
}
