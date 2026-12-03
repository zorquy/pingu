
const escapar = (t) =>
  String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function diapoHtml(titulo, dentro) {
  return `<article class="mc-diapo">
    <h3 class="mc-diapo-titulo">${escapar(titulo)}</h3>
    ${dentro}
  </article>`
}

export function tiraHtml(diapos, { idPuntos = '', etiqueta = 'Qué dato se está viendo' } = {}) {
  const dentro = (diapos || []).filter(Boolean).join('')
  if (!dentro) return ''
  return `<div class="mc-diapos mc-tira-datos">${dentro}</div>
    <div class="mc-puntos"${idPuntos ? ` id="${escapar(idPuntos)}"` : ''} role="tablist" aria-label="${escapar(etiqueta)}"></div>`
}
