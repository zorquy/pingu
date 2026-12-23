// EL «⋯» DE UNA PERSONA (1674): compartir su perfil, reportarla y bloquearla. En el móvil sube
// desde abajo; en el PC se abre al lado del botón. Se baja al tocarlo, no antes.
import { icons } from './icons.js'
import { escapeHtml } from './html.js'
import { hojaInyectada } from './hoja.js'
import { showToast } from './toast.js'
import { MOTIVOS, ponerBloqueo, reportar } from './bloqueos.js'

const fila = (que, icono, titulo, sub, clase = '') => `<button type="button" class="pm-fila ${clase}" data-pm="${que}"><span class="pm-ico">${icono}</span><span class="pm-t"><b>${titulo}</b>${sub ? `<small>${sub}</small>` : ''}</span></button>`

// `bloqueada` es null si la migración aún no está: entonces no se ofrece.
export async function abrirMasDePersona({ yo, persona, bloqueada = null, boton = null, alBloquear = null, compartir = true, reporte = ['user', persona.id] }) {
  await hojaInyectada('css/persona-mas.css')
  const nombre = escapeHtml(persona.display_name || persona.username || 'esta persona')
  const d = document.createElement('dialog')
  d.className = 'pm'
  d.setAttribute('aria-label', `Más opciones de ${persona.display_name || persona.username || 'esta persona'}`)
  const pintar = (html, foco) => { d.innerHTML = `<div class="pm-tirador" aria-hidden="true"></div>${html}`; colocar(); d.querySelector(foco || 'button')?.focus({ preventScroll: true }) }
  // En el PC, pegado a su botón y siempre entero en la pantalla, aunque el formulario sea más alto.
  const colocar = () => {
    if (!d.open || !boton || !matchMedia('(min-width: 901px)').matches) return
    const r = boton.getBoundingClientRect()
    d.style.setProperty('--pm-x', `${Math.max(16, Math.min(innerWidth - 336, r.right - 320))}px`)
    d.style.setProperty('--pm-y', `${Math.max(16, Math.min(r.bottom + 8, innerHeight - d.offsetHeight - 16))}px`)
  }
  const menu = () => pintar(`
    ${compartir ? fila('compartir', icons.share(20), 'Compartir perfil', '') : ''}
    ${fila('reportar', icons.flag(20), 'Reportar', 'Lo ve el equipo de PokeDoc')}
    ${bloqueada === null ? '' : bloqueada ? fila('quitar', icons.check(20), 'Desbloquear', 'Volveréis a poder escribiros') : fila('bloquear', icons.ban(20), 'Bloquear', 'No te podrá escribir ni proponer cambios', 'pm-mal')}`)
  const cerrar = () => { d.close(); d.remove(); boton?.focus?.({ preventScroll: true }) }

  d.addEventListener('click', async (e) => {
    if (e.target === d) return cerrar()
    const b = e.target.closest('[data-pm]')
    if (!b) return
    const que = b.dataset.pm
    if (que === 'cerrar') return cerrar()
    if (que === 'menu') return menu()
    if (que === 'compartir') {
      const url = `${location.origin}/usuario/${encodeURIComponent(persona.username || persona.id)}`
      cerrar()
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: persona.display_name || persona.username, url }).catch(() => {})
      return navigator.clipboard.writeText(url).then(() => showToast('Enlace copiado.', 'success'), () => showToast(url))
    }
    if (que === 'reportar') {
      return pintar(`<form class="pm-form"><h2>¿Qué ha pasado?</h2><div class="pm-motivos">${MOTIVOS.map(([k, t], i) => `<label><input type="radio" name="pmMotivo" value="${k}" ${i ? '' : 'checked'}/><span>${t}</span></label>`).join('')}</div>
        <label class="pm-detalle">Cuéntanos más, si quieres<textarea id="pmDetalle" rows="3" maxlength="800"></textarea></label>
        <div class="pm-botones"><button type="button" class="btn-secondary" data-pm="menu">Atrás</button><button type="submit" class="btn-primary">Enviar</button></div></form>`, 'input')
    }
    if (que === 'bloquear') {
      return pintar(`<div class="pm-form"><h2>¿Bloquear a ${nombre}?</h2><p>No podréis escribiros ni proponeros cambios, y dejáis de seguiros. En el foro, sus mensajes te saldrán plegados. No le avisamos.</p>
        <div class="pm-botones"><button type="button" class="btn-secondary" data-pm="menu">Atrás</button><button type="button" class="btn-primary pm-si" data-pm="si">Bloquear</button></div></div>`, '[data-pm="menu"]')
    }
    if (que === 'si' || que === 'quitar') {
      const si = que === 'si'
      b.disabled = true
      try {
        await ponerBloqueo(yo, persona.id, si)
        cerrar()
        showToast(si ? `Has bloqueado a ${persona.display_name || persona.username}.` : 'Desbloqueada.', 'success')
        alBloquear?.(si)
      } catch { b.disabled = false; showToast('No se ha podido guardar. Prueba otra vez.', 'error') }
    }
  })
  d.addEventListener('submit', async (e) => {
    e.preventDefault()
    const b = d.querySelector('[type="submit"]')
    b.disabled = true
    try {
      await reportar(yo, ...reporte, d.querySelector('[name="pmMotivo"]:checked')?.value, d.querySelector('#pmDetalle').value)
      cerrar()
      showToast('Gracias, lo revisa el equipo.', 'success')
    } catch (err) { b.disabled = false; showToast(/ritmo|rápido|espera/i.test(err.message) ? err.message : 'No se ha podido enviar. Prueba otra vez.', 'error') }
  })
  d.addEventListener('cancel', (e) => { e.preventDefault(); cerrar() })
  menu()
  document.body.appendChild(d)
  d.showModal()
  colocar()
}
