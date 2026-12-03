export function botonPegar(textarea, boton) {
  if (!textarea || !boton) return
  if (!navigator.clipboard?.readText) { boton.remove(); return }
  boton.hidden = false
  boton.addEventListener('click', async () => {
    try {
      const texto = await navigator.clipboard.readText()
      if (!texto) return textarea.focus()
      textarea.value = texto
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
      textarea.focus()
    } catch {
      textarea.focus()
    }
  })
}
