export const CM_AZUL = '#00256a'

export function marcaCardmarket(alto = 20) {
  return (
    `<svg class="cm-marca" width="${alto}" height="${alto}" viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">` +
    `<g fill="${CM_AZUL}">` +
    '<path d="M6.4 16.4 12 14.4l7.8 31.4-5.6 2z"/>' +
    '<path d="M16 13.2 21.6 11.2l7.8 31.4-5.6 2z"/>' +
    // La flecha que SALE (vender), maciza y arriba a la derecha.
    '<path d="M35 11h19a3 3 0 0 1 3 3v19a3 3 0 0 1-5.1 2.1L45 27.2l-8.9 8.9a3 3 0 0 1-4.2-4.2l8.9-8.9-7.9-7.9A3 3 0 0 1 35 11z"/>' +
    '</g>' +
    `<path d="M29 39.5v11.9h11.9M30.6 49.8 46.4 34" stroke="${CM_AZUL}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
    '</svg>'
  )
}

export function logoCardmarket(alto = 22) {
  return (
    `<span class="cm-logo" style="--cm-azul:${CM_AZUL}">` +
    marcaCardmarket(alto) +
    '<span class="cm-logo-texto">cardmarket</span>' +
    '</span>'
  )
}
