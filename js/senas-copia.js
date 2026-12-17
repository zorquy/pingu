// Las señas de una copia con ICONOS (tanda 1599, PINGU: «pone la bandera y luego
// español: es redundante. Mint debería poner el icono que usamos para los estados, y
// holo su icono: que sea todo iconos») — en el Mercado, la ficha de una carta, Cruces
// y al proponer. La bandera sola (el idioma va en su título), la chapa del estado (o,
// si está gradeada, la de su casa: PSA roja…), el icono de la versión si no es la
// normal y cuántas. Lo que lee un lector de pantalla y lo que se copia en un mensaje
// sigue siendo `senasDe` (borrador-cruce.js), en texto.
import { escapeHtml } from './html.js'
import { banderaHtml } from './precio-vista.js'
import { chapaDeEstadoHtml } from './estado-chapa.js'
import { chapaDeGradeoHtml } from './gradeo-elegir.js'
import { chapaDeVersionHtml } from './mi-coleccion/iconos-version.js'
import { senasDe } from './mi-coleccion/borrador-cruce.js'

export function senasHtml(f, { cuantas = 0, idioma = true } = {}) {
  if (!f) return ''
  const partes = []
  if (idioma && f.idioma) partes.push(banderaHtml(f.idioma))
  partes.push(f.gradeo ? chapaDeGradeoHtml(f.gradeo) : chapaDeEstadoHtml(f.estado || 'NM'))
  if (f.variante && f.variante !== 'normal') partes.push(chapaDeVersionHtml(f.variante, { nombre: false, enLinea: true }))
  if (cuantas > 1) partes.push(`<span class="senas-n">×${cuantas}</span>`)
  // Los iconos, escondidos al lector de pantalla: lee las señas en palabras, una vez.
  return `<span class="senas" title="${escapeHtml(senasDe(f))}"><span class="senas-iconos" aria-hidden="true">${partes.join('')}</span><span class="sr-only">${escapeHtml(senasDe(f))}</span></span>`
}
