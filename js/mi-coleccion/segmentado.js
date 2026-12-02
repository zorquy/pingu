// UN DESPLEGABLE HECHO BOTONES (712, C5). PINGU eligió la hoja de añadir
// corta: el estado y la versión se eligen de un toque, a la vista, en vez
// de abrir un desplegable que en el iPhone tapa media pantalla.
//
// El `<select>` NO desaparece: sigue siendo la fuente del valor —lo lee
// quien guarda, lo rellena quien prepara el formulario, y las pruebas
// viejas eligen con él—, pero pasa a medir un píxel, sin foco y fuera de
// la lectura de pantalla. Lo que se toca y lo que se lee es el grupo de
// botones, con `role="radiogroup"`. Y los dos no se pueden separar: un
// observador repinta los botones cada vez que cambian las opciones del
// select, y cualquier cambio de valor —venga de un botón o de código— pasa
// por el `change` del select.
import { escapeHtml } from '../html.js'

// `dibujo` (748): HTML que va delante del rótulo —el símbolo de una
// energía—, y con `soloDibujo` el botón es SOLO el dibujo y su nombre va en
// `aria-label`, que es lo que lee quien no lo ve.
//
// Desde la 1512 («como Dex»):
//   · un `<select multiple>` se marca de VARIOS: cada botón es una casilla
//     (`role="checkbox"`) y la opción vacía («Todas») quita las demás;
//   · `lista`: una fila por opción con su dibujo, su nombre, su cuenta y su
//     casilla, como la hoja de Rareza de Dex (sin la opción vacía: lo que no
//     se marca es «todas»);
//   · `cuenta(o)`: cuántas cartas hay de esa opción (sin número, no se pinta).
export const elegidosDe = (select) => (select ? [...select.selectedOptions].map((o) => o.value).filter(Boolean) : [])

export function segmentar(select, { etiqueta = '', corto = (o) => o.textContent, conNombre = false, chips = false, dibujo = null, soloDibujo = false, lista = false, cuenta = null } = {}) {
  if (!select || select.dataset.segmentado) return null
  select.dataset.segmentado = '1'
  select.classList.add('mc-seg-select')
  select.tabIndex = -1
  select.setAttribute('aria-hidden', 'true')
  const caja = document.createElement('div')
  // `chips`: cada botón mide lo que su palabra (rarezas largas), no un
  // reparto a partes iguales que las recortaría.
  const varios = Boolean(select.multiple)
  caja.className = lista ? 'mc-seg-lista' : `${chips ? 'mc-seg mc-seg-chips' : 'mc-seg'}${soloDibujo ? ' mc-seg-energias' : ''}`
  caja.setAttribute('role', varios ? 'group' : 'radiogroup')
  if (etiqueta) caja.setAttribute('aria-label', etiqueta)
  select.insertAdjacentElement('afterend', caja)
  const nombre = conNombre ? document.createElement('small') : null
  if (nombre) {
    nombre.className = 'mc-seg-nombre'
    caja.insertAdjacentElement('afterend', nombre)
  }

  const pintar = () => {
    // La opción vacía («Todas») sobra cuando se marcan varias: no marcar nada
    // ya es «todas» (1512).
    const ops = [...select.options].filter((o) => !(lista || varios) || o.value)
    caja.innerHTML = ops
      .map((o) => {
        const si = varios ? o.selected : o.value === select.value
        const d = dibujo ? dibujo(o) : ''
        const solo = soloDibujo && d
        const n = cuenta && o.value ? cuenta(o) : null
        const num = n != null ? `<em class="mc-seg-cuenta">${n}</em>` : ''
        const papel = varios ? 'checkbox' : 'radio'
        if (lista) {
          return `<button type="button" role="${papel}" aria-checked="${si}" tabindex="${varios || si ? 0 : -1}" data-valor="${escapeHtml(o.value)}"><span class="mc-seg-ico" aria-hidden="true">${d}</span><span class="mc-seg-txt">${escapeHtml(corto(o))}</span>${num}<span class="mc-seg-casilla" aria-hidden="true"></span></button>`
        }
        return `<button type="button" role="${papel}" aria-checked="${si}" tabindex="${varios ? 0 : si ? 0 : -1}" data-valor="${escapeHtml(o.value)}" title="${escapeHtml(o.textContent)}"${solo ? ` aria-label="${escapeHtml(o.textContent)}" class="mc-seg-dibujo"` : ''}>${d}${solo ? '' : escapeHtml(corto(o))}${solo ? '' : num}</button>`
      })
      .join('')
    if (nombre) nombre.textContent = select.selectedOptions[0]?.textContent || ''
  }
  const elegir = (valor, foco = false) => {
    if (varios) {
      // La opción vacía («Todas») quita las demás; una marcada se desmarca; y
      // sin ninguna marcada vuelve a ser «todas».
      const vacia = [...select.options].find((o) => !o.value)
      if (!valor) for (const o of select.options) o.selected = !o.value
      else {
        const o = [...select.options].find((x) => x.value === valor)
        if (o) o.selected = !o.selected
        if (vacia) vacia.selected = !elegidosDe(select).length
      }
      select.dispatchEvent(new Event('change', { bubbles: true }))
    } else if (select.value !== valor) {
      select.value = valor
      select.dispatchEvent(new Event('change', { bubbles: true }))
    }
    pintar()
    if (foco) caja.querySelector(`[data-valor="${CSS.escape(valor)}"]`)?.focus()
  }
  caja.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-valor]')
    if (b) elegir(b.dataset.valor)
  })
  // Las flechas mueven la elección, como en cualquier grupo de radios.
  caja.addEventListener('keydown', (e) => {
    const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    // En un grupo de casillas cada una es su propio Tab, como siempre.
    if (!paso || varios) return
    e.preventDefault()
    const ops = [...select.options]
    const i = ops.findIndex((o) => o.value === select.value)
    const j = (i + paso + ops.length) % ops.length
    elegir(ops[j].value, true)
  })
  select.addEventListener('change', pintar)
  // Un valor puesto por código (`.value = ''` al limpiar) no dispara nada: quien
  // lo cambia avisa con `pd-repintar` (1512) para que los botones lo digan.
  select.addEventListener('pd-repintar', pintar)
  new MutationObserver(pintar).observe(select, { childList: true, subtree: true, attributes: true })
  pintar()
  return { pintar }
}
