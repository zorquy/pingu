let container = null

// Con un pop-up modal abierto (el trato de «En curso», 1223), lo de fuera no
// se puede tocar: el aviso va DENTRO del pop-up (el de encima, el último), o
// su «Deshacer» no se pulsa. Y en la capa de encima de todo (`popover`,
// 1525b): dentro de la hoja de una carta, el iPhone lo recortaba por el borde
// de la hoja (PINGU: «se ve tapado por la pestaña que despliega la ficha»).
function getContainer() {
  const sitio = [...document.querySelectorAll('dialog:modal')].pop() || document.body
  if (!container) {
    container = document.createElement('div')
    container.className = 'toast-container'
    container.setAttribute('role', 'status')
    container.setAttribute('aria-live', 'polite')
    if (typeof container.showPopover === 'function') container.popover = 'manual'
  }
  if (container.parentElement !== sitio) sitio.appendChild(container)
  if (container.popover && !container.matches(':popover-open')) try { container.showPopover() } catch {}
  return container
}

// `accion` (873): un botón dentro del aviso («Compartir» al subir de
// nivel); `acciones`, varios (1084: Deshacer y Recibo). Con acción el aviso
// dura más, que hay que poder pulsarla.
export function showToast(message, type = 'error', { accion = null, acciones = accion ? [accion] : [] } = {}) {
  const el = document.createElement('div')
  el.className = `toast toast-${type}`
  el.textContent = message
  for (const accion of acciones) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'toast-accion'
    b.textContent = accion.texto
    b.addEventListener('click', () => { accion.alPulsar(); quitar() })
    el.appendChild(b)
  }
  getContainer().appendChild(el)
  requestAnimationFrame(() => el.classList.add('toast-visible'))
  const quitar = () => {
    el.classList.remove('toast-visible')
    el.addEventListener('transitionend', () => el.remove(), { once: true })
  }
  setTimeout(quitar, acciones.length ? 9000 : 4200)
}
