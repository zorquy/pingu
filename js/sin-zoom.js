// SIN ZOOM EN EL IPHONE INSTALADO (tanda 1545). PINGU pellizcó en Mercado y
// la página entera se encogía y bailaba con hueco negro alrededor: en una app
// eso no pasa. iOS no hace caso de `user-scalable=no` desde la versión 10,
// así que se paran sus gestos de pellizco (`gesturestart` y compañía, solo de
// WebKit) y el doble toque que amplía (`touch-action` en el CSS). Solo en la
// app instalada: en Safari, quien necesite ampliar sigue pudiendo. Los
// pellizcos propios (las columnas de Mi colección) van por `touchmove` y
// siguen funcionando.
export const GESTOS = ['gesturestart', 'gesturechange', 'gestureend']

export function montarSinZoom({ doc = document } = {}) {
  const parar = (e) => { if (e.cancelable !== false) e.preventDefault() }
  for (const t of GESTOS) doc.addEventListener(t, parar, { passive: false })
  doc.documentElement.classList.add('sin-zoom')
  return parar
}
