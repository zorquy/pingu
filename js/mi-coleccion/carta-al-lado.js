// LA CARTA, AL LADO (tanda 1687). En una pantalla grande sobra sitio: la ficha se abre a la derecha y sigues viendo las
// demás. Tocar otra la cambia; las flechas pasan de una a otra y Escape la cierra. Con menos ancho, o con otra ventana
// abierta, el pop-up de siempre.
import { hojaInyectada } from '../hoja.js'

const ANCHA = '(min-width: 1360px) and (min-height: 620px) and (pointer: fine)'
export const cabeAlLado = (win = window) => Boolean(win.matchMedia?.(ANCHA).matches) && !win.document.querySelector('dialog:modal')

// Se pide al cargar la página, no al tocar la carta: así la ficha se abre ya en su sitio.
export const preparar = () => hojaInyectada('css/carta-al-lado.css')

let puesta = null
const marcar = (id, version = null) => {
  for (const x of document.querySelectorAll('.mc-elegida')) x.classList.remove('mc-elegida')
  const linea = document.getElementById('mcEditor')?.dataset.linea
  if (!id) return
  const L = [...document.querySelectorAll(`[data-carta="${CSS.escape(id)}"]${linea ? `, [data-linea="${CSS.escape(linea)}"]` : ''}`)].filter((x) => !x.closest('dialog'))
  // Con las versiones separadas hay una casilla por versión: se marca la abierta, no las cinco (1728).
  const suya = version ? L.filter((x) => x.dataset.variante === version) : []
  for (const x of suya.length ? suya : L) (x.closest('.mc-carta, .mc-bolsillo') || x).classList.add('mc-elegida')
}

// `pasar(±1)`: la carta de al lado en la lista. `cual()`: la que está puesta.
export function abrirAlLado(d, { pasar, cual, version }) {
  d.classList.add('mc-al-lado')
  document.documentElement.classList.add('con-carta-al-lado')
  // `show()` lleva el foco dentro y la página saltaba: se deja donde estaba.
  const antes = document.activeElement; d.show(); if (antes && antes !== document.body) antes.focus({ preventScroll: true }); else document.activeElement?.blur()
  marcar(cual(), version)
  if (puesta) return
  // En captura: el Escape de la página saca de la expansión, y aquí solo cierra la carta.
  const tecla = (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, select, textarea, [contenteditable]') || document.querySelector('dialog:modal')) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); d.close() } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !d.contains(e.target)) { e.preventDefault(); pasar(e.key === 'ArrowRight' ? 1 : -1) }
  }
  // Si la ventana se estrecha con la ficha abierta, pasa a ser el pop-up.
  const mq = window.matchMedia(ANCHA), cambia = () => { if (!mq.matches && d.open) { quitar(); d.close(); d.showModal() } }
  // Al bajar por los datos, las flechas se quedaban encima de los precios.
  const rueda = d.querySelector('#mcEditorForm'), baja = () => d.classList.toggle('mc-bajada', rueda.scrollTop > 60)
  rueda.addEventListener('scroll', baja, { passive: true })
  const quitar = () => { rueda.removeEventListener('scroll', baja); d.classList.remove('mc-al-lado', 'mc-bajada'); document.documentElement.classList.remove('con-carta-al-lado'); marcar(null); document.removeEventListener('keydown', tecla, true); mq.removeEventListener('change', cambia); d.removeEventListener('close', quitar); puesta = null }
  puesta = { quitar }
  document.addEventListener('keydown', tecla, true); mq.addEventListener('change', cambia); d.addEventListener('close', quitar)
}
export const alPasar = (id, version) => { if (!puesta) return; marcar(id, version); const f = document.querySelector('.mc-al-lado #mcEditorForm'); if (f) f.scrollTop = 0 }
