// DESLIZAR ENTRE LAS PARTES DE UNA SECCIÓN (tanda 1638, solo en la app): de Guías a Cursos,
// de Panel a Cartas, con el dedo y no apuntando a la burbuja. Cada parte es su página, viva
// en su tarjeta (js/app-marco.js): mientras se arrastra se destapa la de al lado justo encima,
// recortada, y dentro de cada una se mueve solo el contenido. Las barras están en el mismo
// sitio en las dos, así que parece que no se mueven.
//
// Las de Mi colección (Panel, Cartas, Cambios) son una sola página: ahí el contenido se va con
// el dedo y al soltar se pulsa su pestaña.
import { dentroDeFilaLateral } from './tirar-refrescar.js'

const BORDE = 26
const CURVA = { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }

// Lo que se mueve de una página: el contenido, sin lo que va fijo encima (la burbuja de Mi
// colección vive dentro de <main>, y un `transform` en un padre la descolocaría).
export function loQueSeMueve(doc) {
  const main = doc?.getElementById('contenido') || doc?.querySelector('main')
  if (!main) return []
  const fija = main.querySelector('.mc-pestanias')
  if (!fija) return [main]
  const out = []
  for (let n = main; n && n !== fija; ) {
    let sigue = null
    for (const h of n.children) { if (h === fija || h.contains(fija)) sigue = h; else out.push(h) }
    n = sigue
  }
  return out
}
export const mover = (doc, dx) => { for (const e of loQueSeMueve(doc)) e.style.transform = dx ? `translateX(${dx}px)` : '' }
export const llevar = (doc, de, a) => Promise.all(loQueSeMueve(doc).map((e) => e.animate([{ transform: `translateX(${de}px)` }, { transform: `translateX(${a}px)` }], CURVA).finished.catch(() => {})))

// Si vale el gesto: un tercio de la pantalla, o un golpe rápido.
export const cambiaDeParte = ({ dx, ms, ancho }) => Math.abs(dx) > ancho * 0.33 || (Math.abs(dx) > 40 && Math.abs(dx) / Math.max(1, ms) > 0.45)

export function montarDeslizar(win = window) {
  const doc = win.document
  const marco = (() => { try { return win.frameElement?.__tj?.marco || null } catch { return null } })()
  if (!marco) return
  const partes = () => [...doc.querySelectorAll('.bm-burbuja > a, .mc-pestanias > :is(a, button)')].filter((x) => x.offsetWidth)
  const enCual = (L) => L.findIndex((x) => x.matches('[aria-current="page"], .activa'))
  let g = null
  doc.addEventListener('touchstart', (e) => {
    g = null
    const t = e.touches[0]
    if (e.touches.length !== 1 || t.clientX < BORDE || t.clientX > win.innerWidth - BORDE) return
    if (doc.querySelector('dialog[open], .nav-user-dropdown:not(.hidden)') || doc.documentElement.classList.contains('mc-set-abierta')) return
    if (e.target.closest?.('input, textarea, select, [contenteditable], .bm, .bm-burbuja, .mc-pestanias, .mc-valor-lienzo, [data-sin-deslizar], [draggable="true"]') || !e.target.closest?.('main') || dentroDeFilaLateral(e.target, win)) return
    const L = partes()
    const i = enCual(L)
    if (L.length > 1 && i >= 0) g = { L, i, x: t.clientX, y: t.clientY, t: e.timeStamp, tira: false }
  }, { passive: true })
  doc.addEventListener('touchmove', (e) => {
    if (!g) return
    const dx = e.touches[0].clientX - g.x
    const dy = e.touches[0].clientY - g.y
    if (!g.tira) {
      if (Math.abs(dy) > 10 && Math.abs(dy) * 1.3 > Math.abs(dx)) { g = null; return }
      if (Math.abs(dx) < 12) return
      g.tira = true
      g.lado = dx < 0 ? 1 : -1
      g.a = g.L[g.i + g.lado] || null
      g.url = g.a?.tagName === 'A' ? g.a.getAttribute('href') : null
    }
    // Solo hacia el lado por el que se empezó; al final de la lista, cede un poco y vuelve.
    g.dx = g.lado > 0 ? Math.min(0, dx) : Math.max(0, dx)
    if (!g.a) g.dx *= 0.18
    if (g.url) marco.arrastrarParte(g.url, g.dx)
    else mover(doc, Math.round(g.dx))
  }, { passive: true })
  const soltar = async (e) => {
    const x = g
    g = null
    if (!x?.tira) return
    const vale = Boolean(x.a) && e.type === 'touchend' && cambiaDeParte({ dx: x.dx, ms: e.timeStamp - x.t, ancho: win.innerWidth })
    if (vale) win.navigator.vibrate?.(8)
    if (x.url) return void marco.soltarParte(x.url, x.dx, vale)
    const fuera = -x.lado * win.innerWidth
    if (!vale) { mover(doc, 0); return void llevar(doc, x.dx, 0) }
    await llevar(doc, x.dx, fuera)
    mover(doc, 0)
    x.a.click()
    win.scrollTo({ top: 0, behavior: 'instant' })
    void llevar(doc, -fuera * 0.5, 0)
  }
  doc.addEventListener('touchend', soltar, { passive: true })
  doc.addEventListener('touchcancel', soltar, { passive: true })
  // Las de al lado, listas antes de que haga falta, con el móvil quieto.
  win.setTimeout(() => {
    if (doc.hidden) return
    const L = partes()
    const i = enCual(L)
    marco.prepararVecinas([L[i + 1], L[i - 1]].filter((a) => a?.tagName === 'A').map((a) => a.getAttribute('href')))
  }, 2600)
}
