export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function urlParaCss(url) {
  const s = String(url ?? '').trim()
  if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=]+$/i.test(s)) return s
  if (!/^(https:\/\/|blob:https:\/\/|\/(?!\/))/i.test(s)) return ''
  return s.replace(/[\s"'()\\<>&`]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)
}

export function esqueletoFilas(n = 3, { etiqueta = 'div' } = {}) {
  return `<${etiqueta} class="esq-filas" role="status" aria-busy="true"><span class="sr-only">Cargando</span>${'<span class="skeleton esq-fila"></span>'.repeat(n)}</${etiqueta}>`
}
