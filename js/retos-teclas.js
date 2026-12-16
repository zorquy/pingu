// Los retos con el teclado (tanda 1589, «Cursos por temas»: en el PC, grande y
// con teclas). En ¿Quién es ese Pokémon?, ¿De qué expansión es? y ¿Más caro o
// más barato?, el 1, 2, 3… pulsan la opción de ese número, la que se ve y se
// puede tocar. No hace nada mientras escribes en un campo ni con Ctrl/Cmd/Alt.
const OPCIONES = '.qe-opcion, .qx-opcion, .mcr-boton'

export function opcionDeTecla(tecla, raiz = document) {
  const n = Number(tecla)
  if (!Number.isInteger(n) || n < 1 || n > 9) return null
  const vivas = [...raiz.querySelectorAll(OPCIONES)].filter((b) => !b.disabled && b.offsetParent !== null)
  return vivas[n - 1] || null
}

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"], dialog[open]')) return
    const boton = opcionDeTecla(e.key)
    if (!boton) return
    e.preventDefault()
    boton.click()
  })
}
