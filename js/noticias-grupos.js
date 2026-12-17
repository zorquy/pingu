import { escapeHtml } from './html.js'
import { icons } from './icons.js'

const NOMBRE_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
function lunesDe(d) {
  const l = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  l.setDate(l.getDate() - ((l.getDay() + 6) % 7))
  return l.getTime()
}
export function grupoDeNoticia(iso, ahora = new Date()) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const semanas = Math.round((lunesDe(ahora) - lunesDe(d)) / (7 * 864e5))
  if (semanas <= 0) return { clave: 's0', rotulo: 'Esta semana' }
  if (semanas === 1) return { clave: 's1', rotulo: 'La semana pasada' }
  const mismoAno = d.getFullYear() === ahora.getFullYear()
  return { clave: `m${d.getFullYear()}-${d.getMonth()}`, rotulo: `${NOMBRE_MES[d.getMonth()]}${mismoAno ? '' : ` de ${d.getFullYear()}`}` }
}
export function tarjetasPorGrupo(noticias, anterior = null, pintar = () => '', ahora = new Date(), agrupar = grupoDeNoticia) {
  let ultimo = anterior
  let html = ''
  for (const n of noticias) {
    const g = agrupar(n.published_at, ahora)
    if (g && g.clave !== ultimo) {
      html += `<h2 class="noticias-grupo" data-grupo="${g.clave}"><span class="tramo-ico" aria-hidden="true">${icons.clock(16)}</span>${escapeHtml(g.rotulo)}</h2>`
      ultimo = g.clave
    }
    html += pintar(n, g)
  }
  return { html, ultimo }
}

export function cuentasDeNoticias(noticias, hayMas = false, ahora = new Date()) {
  let semana = 0
  let mes = 0
  for (const n of noticias) {
    const d = new Date(n.published_at)
    if (Number.isNaN(d.getTime())) continue
    if (grupoDeNoticia(n.published_at, ahora)?.clave === 's0') semana++
    if (d.getFullYear() === ahora.getFullYear() && d.getMonth() === ahora.getMonth()) mes++
  }
  const todas = noticias.length
  return { semana: hayMas && semana === todas ? `${semana}+` : String(semana), mes: hayMas && mes === todas ? `${mes}+` : String(mes) }
}

export function grupoSemanaOAntes(iso, ahora = new Date()) {
  const g = grupoDeNoticia(iso, ahora)
  if (!g) return null
  return g.clave === 's0' ? g : { clave: 'antes', rotulo: 'Antes' }
}

export const POR_PAGINA = 12
// La primera página lleva la última en grande Y doce debajo (1600, PINGU: «queda
// irregular: a la izquierda hay una noticia abajo del todo y a la derecha no»): con
// doce por página y la grande dentro, debajo quedaban once. Las demás, doce.
export const ANTES = { clave: 'antes', rotulo: 'Antes' }
export const PRIMERA = POR_PAGINA + 1
export function rangoDePagina(p) {
  const n = Math.max(1, Number(p) || 1)
  const cuantas = n === 1 ? PRIMERA : POR_PAGINA
  const desde = n === 1 ? 0 : PRIMERA + (n - 2) * POR_PAGINA
  return { desde, hasta: desde + cuantas - 1, cuantas }
}
export function paginaDeDireccion(busqueda = '', total = Infinity) {
  const p = Number.parseInt(new URLSearchParams(busqueda).get('p') || '1', 10)
  const n = Number.isFinite(p) && p >= 1 ? p : 1
  return Math.min(n, Math.max(1, total))
}
export const paginasDe = (total) => {
  const t = Number(total) || 0
  return t <= PRIMERA ? 1 : 1 + Math.ceil((t - PRIMERA) / POR_PAGINA)
}
