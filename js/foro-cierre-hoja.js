// «¿Por qué lo cierras?», en la web (1734): la hoja de «¿En qué foro?», con los motivos. Da el motivo, o undefined si se deja.
import { icons } from './icons.js'
import { escapeHtml } from './app.js'
import { MOTIVOS } from './foro-cierre.js'

export function preguntarMotivo(cuantos = 1) {
  return new Promise((listo) => {
    const hoja = document.createElement('dialog')
    hoja.className = 'foro-elegir'
    hoja.setAttribute('aria-labelledby', 'foroMotivoTitulo')
    hoja.innerHTML = `<div class="foro-elegir-cabeza"><h2 id="foroMotivoTitulo">¿Por qué ${cuantos > 1 ? 'los' : 'lo'} cierras?</h2><button type="button" class="foro-elegir-cerrar" aria-label="Dejarlo">${icons.xCircle(20)}</button></div>
      <div class="foro-elegir-lista">${MOTIVOS.map((m, i) => `<button type="button" data-motivo="${i}">${icons[m.icono](18)}<span>${escapeHtml(m.nombre)}</span></button>`).join('')}</div>`
    let elegido
    hoja.addEventListener('click', (e) => {
      const b = e.target.closest('[data-motivo]')
      if (b) elegido = MOTIVOS[b.dataset.motivo].id
      if (b || e.target === hoja || e.target.closest('.foro-elegir-cerrar')) hoja.close()
    })
    hoja.addEventListener('close', () => { hoja.remove(); listo(elegido) })
    document.body.appendChild(hoja)
    hoja.showModal()
  })
}
