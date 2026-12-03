
const firmas = new WeakMap()

export function pintarSiCambia(el, html) {
  if (!el) return false
  if (firmas.get(el) === html) return false
  firmas.set(el, html)
  el.innerHTML = html
  return true
}

export function textoSiCambia(el, texto) {
  if (!el) return false
  const nuevo = String(texto ?? '')
  if (el.textContent === nuevo) return false
  el.textContent = nuevo
  return true
}
