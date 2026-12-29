// Lo buscado, en el otro catálogo (1740): detrás de los resultados, su bandera, cuántas hay y las primeras con su foto.
// Tocar una carta cambia ANTES de catálogo: la ficha añade a la colección con el que está puesto, y una japonesa abierta
// desde el occidental se guardaba como occidental.
import { icons } from '../icons.js'

// Mil caben en una petición; con 400 se quedaba corto, que las de TCG Pocket se quitan después.
const TOPE = 1000
const VEMOS = 12
const NOMBRE = { JP: 'japonés', WEST: 'occidental' }
const cuantasHay = (n, tope = TOPE) => (n >= tope ? `${tope}+` : String(n))

export function tambienEnHtml(lista, market, cartaHtml) {
  if (!lista.length) return ''
  const en = NOMBRE[market] || NOMBRE.JP
  return `<section class="mc-tambien" aria-label="También en ${en}">
    <button type="button" class="mc-tambien-cabeza" data-tambien><i class="pv-bandera" data-idioma="${market === 'JP' ? 'ja' : 'occ'}" aria-hidden="true"></i><b>También en ${en}</b><span>${cuantasHay(lista.length)}</span>${icons.chevronRight(16)}</button>
    <div class="mc-resultados mc-tambien-tira">${lista.slice(0, VEMOS).map(cartaHtml).join('')}</div>
  </section>`
}

// `buscar(tope)` pregunta en el otro catálogo; `sigue()` dice si aún es lo que se está buscando.
export async function pintarTambienEn(caja, { market, buscar, preparar, sigue, cartaHtml, ir }) {
  const r = await buscar(TOPE).catch(() => null)
  // Lo parecido y las versiones no: diría que hay algo que no es lo que se ha escrito.
  if (!r?.lista?.length || r.parecidas || r.version || !sigue()) return
  const lista = await preparar(r.lista)
  if (!sigue()) return
  caja.innerHTML = tambienEnHtml(lista, market, cartaHtml)
  caja.onclick = (e) => {
    if (e.target.closest('[data-tambien]')) return void ir(null)
    const a = e.target.closest('.mc-resultado[data-carta]')
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    void ir(lista.find((c) => c.id === a.dataset.carta) || null)
  }
}
