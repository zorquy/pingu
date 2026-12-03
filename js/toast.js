let container = null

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
