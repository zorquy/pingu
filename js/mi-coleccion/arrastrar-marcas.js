// Marcar varias ARRASTRANDO (1723), en cualquier rejilla que ya se marque tocando. Con el dedo, de una carta a otra como
// en Fotos; con el ratón, un rectángulo; y Mayúsculas + clic coge el tramo entero. No sabe qué hay en cada rejilla: pulsa
// las cartas que cambian, así que lo que hace un toque lo hace también el arrastre.
const REJILLAS = [
  ['.mc-album-marcando', '.mc-bolsillo-enlace[data-marca], .mc-bolsillo[data-indice]:not(.mc-bolsillo-vacio, .mc-bolsillo-hueco)'],
  ['.mc-cartas-marcando', '.mc-carta[data-linea]'],
  ['.mc-cat-marcando', 'a[data-carta]'],
  ['.mc-quiero-marcando', '.mc-deseo-baldosa'],
  ['.mc-doy-marcando', '.mc-doy-baldosa'],
  ['.mc-merc-marcando', '.mc-merc[data-merc]'],
]
const DONDE = REJILLAS.map((r) => r[0]).join(',')
const puesta = (el) => el.classList.contains('marcada') || Boolean(el.closest('.mc-bolsillo')?.classList.contains('marcada'))
function rejillaDe(t) {
  const zona = t?.closest?.(DONDE)
  if (!zona) return null
  const casilla = REJILLAS.find(([z]) => zona.matches(z))[1]
  return { zona, casilla, todas: () => [...zona.querySelectorAll(casilla)].filter((el) => el.offsetParent) }
}
// De la primera a la última, en el orden en que se ven. `antes` son las que ya estaban: al volver atrás, se queda como estaba.
export function tramo(todas, desde, hasta, antes, quita = false) {
  const i = todas.indexOf(desde), j = todas.indexOf(hasta)
  if (i < 0 || j < 0) return null
  const s = new Set(antes)
  for (const el of todas.slice(Math.min(i, j), Math.max(i, j) + 1)) quita ? s.delete(el) : s.add(el)
  return s
}
function dejar(todas, quiero) {
  let n = 0
  for (const el of todas) if (puesta(el) !== quiero.has(el)) { el.click(); n++ }
  return n
}

let d = null, ultima = null, comerClic = false, enganchado = false
const marcadasDe = (R) => new Set(R.todas().filter(puesta))
const bajoElDedo = (x, y) => { const el = document.elementFromPoint(x, y)?.closest?.(d.R.casilla); return el && d.R.zona.contains(el) ? el : null }

function empezar(el, quita) {
  d.modo = 'dedo'; d.desde = el; d.quita = quita
  document.addEventListener('touchmove', quieta, { passive: false })
  seguir()
}
const quieta = (e) => { if (e.cancelable) e.preventDefault() }
function pintar() {
  if (d.modo === 'dedo') {
    const el = bajoElDedo(d.x, d.y)
    if (!el || el === d.en) return
    d.en = el
    const s = tramo(d.R.todas(), d.desde, el, d.antes, d.quita)
    if (s && dejar(d.R.todas(), s)) navigator.vibrate?.(8)
    return
  }
  const x = d.x + scrollX, y = d.y + scrollY, r = { izq: Math.min(x, d.x0), der: Math.max(x, d.x0), arr: Math.min(y, d.y0), aba: Math.max(y, d.y0) }
  Object.assign(d.caja.style, { left: `${r.izq}px`, top: `${r.arr}px`, width: `${r.der - r.izq}px`, height: `${r.aba - r.arr}px` })
  const s = new Set(d.antes), todas = d.R.todas()
  for (const el of todas) { const c = el.getBoundingClientRect(); if (c.left + scrollX < r.der && c.right + scrollX > r.izq && c.top + scrollY < r.aba && c.bottom + scrollY > r.arr) s.add(el) }
  dejar(todas, s)
}
// Cerca del borde la página sigue sola; abajo empieza antes, que está la barra de lo marcado.
function seguir() {
  if (!d?.modo) return
  const arriba = 90 - d.y, abajo = d.y - (innerHeight - 150), v = arriba > 0 ? -Math.min(16, 3 + arriba / 6) : abajo > 0 ? Math.min(16, 3 + abajo / 6) : 0
  if (v && d.movido) { const antes = scrollY; scrollBy({ top: v, behavior: 'instant' }); if (scrollY !== antes) pintar() }
  d.reloj = requestAnimationFrame(seguir)
}
function acabar() {
  if (!d) return
  cancelAnimationFrame(d.reloj)
  document.removeEventListener('touchmove', quieta)
  d.caja?.remove()
  document.documentElement.classList.remove('mc-con-rectangulo')
  // Soltar el botón después de arrastrar no es pulsar la carta de debajo.
  if (d.modo && d.movido) { comerClic = true; setTimeout(() => { comerClic = false }, 60) }
  if (d.modo === 'dedo') ultima = d.en || d.desde
  d = null
}
// La carta que se ha mantenido pulsada ya está marcada: desde ella, sin soltar, se sigue.
export function seguirDesde(el, x, y) {
  const R = rejillaDe(el)
  if (!R) return
  acabar()
  d = { R, x, y, antes: marcadasDe(R), en: el, id: null }
  empezar(el, false)
}

export function engancharArrastreDeMarcas() {
  if (enganchado) return
  enganchado = true
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary || e.shiftKey) return
    const R = rejillaDe(e.target)
    if (!R || e.target.closest('input, select, textarea, dialog')) return
    d = { R, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX + scrollX, y0: e.clientY + scrollY, raton: e.pointerType === 'mouse', el: e.target.closest(R.casilla) }
  })
  document.addEventListener('pointermove', (e) => {
    if (!d || (d.id != null && e.pointerId !== d.id)) return
    d.x = e.clientX; d.y = e.clientY
    if (!d.modo) {
      const dx = Math.abs(d.x + scrollX - d.x0), dy = Math.abs(d.y + scrollY - d.y0)
      if (d.raton) {
        if (Math.hypot(dx, dy) < 6) return
        d.modo = 'raton'; d.antes = marcadasDe(d.R)
        d.caja = document.createElement('div'); d.caja.className = 'mc-rectangulo'; document.body.append(d.caja)
        document.documentElement.classList.add('mc-con-rectangulo')
        getSelection()?.removeAllRanges()
        seguir()
      } else {
        // De lado se marca; hacia arriba o abajo la página se desliza como siempre.
        if (!d.el || dx < 12 || dx < dy) return
        d.antes = marcadasDe(d.R)
        empezar(d.el, puesta(d.el))
      }
    }
    d.movido = true
    pintar()
  })
  for (const q of ['pointerup', 'pointercancel']) document.addEventListener(q, acabar)
  // Una carta se puede arrastrar a un álbum de la lateral; marcando, no.
  window.addEventListener('dragstart', (e) => { if (rejillaDe(e.target)) e.preventDefault() }, true)
  window.addEventListener('click', (e) => {
    if (!e.isTrusted) return
    if (comerClic) { comerClic = false; e.preventDefault(); e.stopImmediatePropagation(); return }
    const R = rejillaDe(e.target), el = R && e.target.closest(R.casilla)
    if (!el) return
    if (e.shiftKey && ultima && R.zona.contains(ultima) && puesta(ultima)) {
      e.preventDefault(); e.stopImmediatePropagation()
      const todas = R.todas(), s = tramo(todas, ultima, el, marcadasDe(R))
      if (s) dejar(todas, s)
    }
    ultima = el
  }, true)
}
