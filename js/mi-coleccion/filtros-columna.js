export const CLAVE = 'mc-filtros-columna'
export const CONSULTA = '(min-width: 1100px) and (pointer: fine)'

export function vaEnColumna({ ancha, guardado }) {
  return Boolean(ancha) && guardado !== 'no'
}

const leer = (almacen) => { try { return almacen?.getItem(CLAVE) ?? null } catch { return null } }
const guardar = (almacen, v) => { try { almacen?.setItem(CLAVE, v) } catch {} }

export function montarColumnaFiltros({ seccion, panel, boton, cerrar, alAbrir = () => {}, win = window, almacen = globalThis.localStorage }) {
  if (!seccion || !panel) return null
  const mq = win.matchMedia?.(CONSULTA)
  const ancha = () => Boolean(mq?.matches)
  const enColumna = () => seccion.classList.contains('mc-con-columna')

  const poner = () => {
    const toca = vaEnColumna({ ancha: ancha(), guardado: leer(almacen) })
    if (toca && !enColumna()) {
      if (panel.open) panel.close()
      seccion.classList.add('mc-con-columna')
      alAbrir()
      const antes = panel.ownerDocument?.activeElement
      const x = win.scrollX
      const y = win.scrollY
      panel.show()
      if (antes && antes !== panel.ownerDocument.body && antes.focus) antes.focus({ preventScroll: true })
      else panel.ownerDocument?.activeElement?.blur?.()
      win.scrollTo?.({ left: x, top: y, behavior: 'instant' })
    } else if (!toca && enColumna()) {
      seccion.classList.remove('mc-con-columna')
      if (panel.open) panel.close()
    }
    boton?.setAttribute('aria-expanded', enColumna() ? 'true' : 'false')
  }

  boton?.addEventListener('click', (e) => {
    if (!ancha()) return
    e.stopImmediatePropagation()
    guardar(almacen, enColumna() ? 'no' : 'si')
    poner()
  }, true)
  cerrar?.addEventListener('click', (e) => {
    if (!enColumna()) return
    e.stopImmediatePropagation()
    guardar(almacen, 'no')
    poner()
  }, true)
  panel.addEventListener('cancel', (e) => { if (enColumna()) e.preventDefault() })
  mq?.addEventListener?.('change', poner)
  poner()
  return { poner, enColumna }
}
