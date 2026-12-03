import { escapeHtml } from './html.js'

export function bandaSeccionHtml({ ceja = '', titulo = '', lema = '', cifras = [], derecha = '', id = '' } = {}) {
  const cifra = (c) => {
    const dentro = `<b>${escapeHtml(String(c.n))}</b><small>${escapeHtml(c.texto)}</small>`
    return c.accion ? `<button type="button" class="banda-s-cifra" ${c.accion}>${dentro}</button>` : `<span class="banda-s-cifra">${dentro}</span>`
  }
  return `<section class="banda-s"${id ? ` id="${escapeHtml(id)}"` : ''}>
    <div class="banda-s-texto">
      ${ceja ? `<span class="banda-s-ceja">${escapeHtml(ceja)}</span>` : ''}
      <h2>${escapeHtml(titulo)}</h2>
      ${lema ? `<p class="banda-s-lema">${escapeHtml(lema)}</p>` : ''}
      ${cifras.length ? `<div class="banda-s-cifras">${cifras.map(cifra).join('')}</div>` : ''}
    </div>
    ${derecha ? `<div class="banda-s-derecha">${derecha}</div>` : ''}
  </section>`
}

export function abanicoHtml(fotos = []) {
  return fotos.length >= 3 ? `<span class="banda-s-abanico" aria-hidden="true">${fotos.slice(0, 3).map((f) => `<span>${f}</span>`).join('')}</span>` : ''
}
