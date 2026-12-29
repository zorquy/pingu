// La hoja de un álbum de tienda (1745): la misma para quien lo monta (js/tienda-albumes.js) y para quien lo hojea
// (js/tienda-album-publico.js). Aquí, traer las cartas, pintar la página con sus huecos y la tapa.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { hojaInyectada } from './hoja.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { euros } from './cardmarket.js'
import { nombreDeCarta } from './catalogo-series.js'
import { COLUMNAS_CARTA_DE_SET } from './mi-coleccion/columnas-set.js'
import { rejillaDe } from './mi-coleccion/album-forma.js'

const COLUMNAS = COLUMNAS_CARTA_DE_SET.replace('tcg_sets(tcg_online_code,serie_id,release_date)', 'tcg_sets(name,name_en,tcg_online_code,serie_id,release_date,oculto)')

export const estilos = () => Promise.all([hojaInyectada('css/tienda-albumes.css'), hojaInyectada('css/cardmarket.css')])

export async function traerCartas(filas, cartas) {
  for (const market of ['WEST', 'JP']) {
    const ids = [...new Set(filas.filter((f) => f?.card_id && (f.market || 'WEST') === market && !cartas.has(f.card_id)).map((f) => f.card_id))]
    for (let i = 0; i < ids.length; i += 150) {
      const { data } = await supabase.from('tcg_cards').select(COLUMNAS).eq('market', market).in('id', ids.slice(i, i + 150))
      for (const c of data || []) cartas.set(c.id, c)
    }
  }
}

export const nombreDe = (f, cartas) => { const c = cartas.get(f.card_id); return (c && nombreDeCarta(c)) || f.nombre || 'Carta' }
export function fotoHtml(f, cartas) {
  const c = cartas.get(f?.card_id)
  const a = c ? atributosDeEscaneo(cadenaDeEscaneo(c)) : null
  return a ? `<img ${a} alt="" width="245" height="342" loading="lazy" draggable="false" />` : ''
}

// En un hueco, los céntimos solo si los hay: «69 €», «4,50 €».
export const precioCorto = (n) => (n == null ? 'Sin precio' : Number.isInteger(Number(n)) ? `${Number(n).toLocaleString('es-ES')} €` : euros(Number(n)))

// Una página. `celda(posicion, hueco)` da { etiqueta, clase, dentro, atributos } de cada hueco.
export function hojaHtml({ album, porPosicion, pagina, celda }) {
  const r = rejillaDe(album.rejilla)
  const huecos = Array.from({ length: r.porPagina }, (_, i) => {
    const pos = pagina * r.porPagina + i
    const c = celda(pos, porPosicion.get(pos) || null, i)
    return `<${c.etiqueta || 'button type="button"'} class="tal-hueco ${c.clase || ''}" data-hueco="${pos}" ${c.atributos || ''}>${c.dentro || ''}</${(c.etiqueta || 'button').split(' ')[0]}>`
  }).join('')
  return `<div class="tal-hoja" data-pagina="${pagina}" style="--columnas:${r.columnas}" role="group" aria-label="Página ${pagina + 1}">${huecos}</div>`
}

export function tapaHtml({ tapa, muestra = [], nombre }, cartas) {
  const una = muestra?.[0]
  return `<span class="tal-tapa" data-tapa="${escapeHtml(tapa || 'azul')}" aria-hidden="true">${una ? `<span class="tal-tapa-carta">${fotoHtml(una, cartas)}</span>` : `<span class="tal-tapa-nombre">${escapeHtml(nombre || '')}</span>`}</span>`
}

// Cuántas páginas caben a la vez: dos en el PC, una en el móvil.
export const dosPaginas = () => matchMedia('(min-width: 1000px)').matches

// Pasar con el dedo. Solo si el gesto va claramente de lado: hacia abajo es la página de la web.
export function pasarConElDedo(el, pasar) {
  let x0 = 0
  let y0 = 0
  el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY }, { passive: true })
  el.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - x0
    const dy = e.changedTouches[0].clientY - y0
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) pasar(dx < 0 ? 1 : -1)
  }, { passive: true })
}
