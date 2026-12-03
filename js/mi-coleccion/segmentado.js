import { escapeHtml } from '../html.js'

export const elegidosDe = (select) => (select ? [...select.selectedOptions].map((o) => o.value).filter(Boolean) : [])

export function segmentar(select, { etiqueta = '', corto = (o) => o.textContent, conNombre = false, chips = false, dibujo = null, soloDibujo = false, lista = false, cuenta = null } = {}) {
  if (!select || select.dataset.segmentado) return null
  select.dataset.segmentado = '1'
  select.classList.add('mc-seg-select')
  select.tabIndex = -1
  select.setAttribute('aria-hidden', 'true')
  const caja = document.createElement('div')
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
  select.addEventListener('pd-repintar', pintar)
  new MutationObserver(pintar).observe(select, { childList: true, subtree: true, attributes: true })
  pintar()
  return { pintar }
}
