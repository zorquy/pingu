import { showToast } from '../toast.js'
import { descargarImagenDecklist } from './decklist-imagen.js'

export { descargarImagenDecklist }

export async function copiarDecklist(rawText) {
  try {
    await navigator.clipboard.writeText(rawText || '')
    showToast('Lista copiada: pégala donde quieras.', 'success')
  } catch {
    showToast('No se ha podido copiar (el navegador lo ha impedido).', 'error')
  }
}

export function botonesExportarHtml() {
  return `
    <span class="torneo-exportar">
      <button type="button" class="btn-secondary" data-exportar-copiar>Copiar lista</button>
      <button type="button" class="btn-secondary" data-exportar-imagen>Descargar imagen</button>
    </span>`
}

export function engancharExportar(raiz, { nombre, rawText, parsed }) {
  raiz.querySelector('[data-exportar-copiar]')?.addEventListener('click', () => copiarDecklist(rawText))
  raiz.querySelector('[data-exportar-imagen]')?.addEventListener('click', () => descargarImagenDecklist(nombre, parsed))
}
