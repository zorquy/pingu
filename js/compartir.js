import { showToast } from './toast.js'
import { icons } from './icons.js'

const COPIA_OK = 'Enlace copiado'

export function compartirHtml(id, { clase = 'btn-secondary', texto = 'Compartir' } = {}) {
  // Sin texto es un botón de icono (787, PA5): el nombre va en `aria-label`.
  if (!texto) return `<button type="button" class="${clase}" id="${id}" aria-label="Compartir">${icons.share(16)}</button>`
  return `<button type="button" class="${clase}" id="${id}">${icons.share(14)} ${texto}</button>`
}

function copiarAlaAntigua(url) {
  const campo = document.createElement('textarea')
  campo.value = url
  campo.setAttribute('readonly', '')
  campo.style.position = 'fixed'
  campo.style.top = '-1000px'
  document.body.appendChild(campo)
  campo.select()
  let bien = false
  try {
    bien = document.execCommand('copy')
  } catch {
    bien = false
  }
  campo.remove()
  return bien
}

export async function copiarEnlace(url) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      return true
    }
  } catch {
  }
  return copiarAlaAntigua(url)
}

// `boton` es el elemento; `datos` lleva el título y la dirección.
export function engancharCompartir(boton, { titulo, url } = {}) {
  if (!boton) return
  boton.addEventListener('click', async () => {
    const enlace = url || window.location.href
    if (navigator.share) {
      try {
        await navigator.share({ title: titulo || document.title, url: enlace })
        return
      } catch (e) {
        if (e?.name === 'AbortError') return
      }
    }
    showToast((await copiarEnlace(enlace)) ? COPIA_OK : 'No se ha podido copiar el enlace')
  })
}
