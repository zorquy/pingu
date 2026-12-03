export function hojaInyectada(ruta) {
  const href = ruta.startsWith('/') ? ruta : `/${ruta}`
  const ya = document.querySelector(`link[href="${href}"], link[href="${ruta}"]`)
  if (ya?.sheet) return Promise.resolve()
  const l = ya || document.createElement('link')
  const lista = new Promise((ok) => {
    l.addEventListener('load', ok, { once: true })
    l.addEventListener('error', ok, { once: true })
    setTimeout(ok, 3000)
  })
  if (!ya) {
    l.rel = 'stylesheet'
    l.href = href
    document.head.appendChild(l)
  }
  return lista
}
