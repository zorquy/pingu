export function comoDeshacer(pedida, nueva) {
  const pedidas = Math.max(1, Number(pedida?.cantidad) || 1)
  const quedan = Number(nueva?.cantidad) || 0
  if (!nueva?.id) return null
  if (quedan > pedidas) return { tipo: 'bajar', id: nueva.id, cantidad: quedan - pedidas }
  return { tipo: 'borrar', id: nueva.id }
}

let vivo = null
export function capaDeArriba(doc = document) {
  try {
    return [...doc.querySelectorAll('dialog[open]')].reverse().find((d) => d.matches(':modal')) || doc.body
  } catch {
    return doc.body
  }
}

export function avisoConDeshacer({ html, alDeshacer, segundos = 6, doc = document }) {
  vivo?.quitar()
  const el = doc.createElement('div')
  el.className = 'mc-deshacer'
  el.setAttribute('role', 'status')
  el.innerHTML = `<span class="mc-deshacer-texto">${html}</span><button type="button" class="mc-deshacer-boton">Deshacer</button><span class="mc-deshacer-tiempo" style="animation-duration:${segundos}s" aria-hidden="true"></span>`
  capaDeArriba(doc).appendChild(el)
  let hecho = false
  const quitar = () => {
    clearTimeout(t)
    el.remove()
    if (vivo?.el === el) vivo = null
  }
  let queda = segundos * 1000
  let desde = Date.now()
  let t = setTimeout(quitar, queda)
  el.addEventListener('pointerenter', () => {
    clearTimeout(t)
    queda -= Date.now() - desde
    el.classList.add('parado')
  })
  el.addEventListener('pointerleave', () => {
    desde = Date.now()
    t = setTimeout(quitar, Math.max(1500, queda))
    el.classList.remove('parado')
  })
  el.querySelector('button').addEventListener('click', async () => {
    if (hecho) return
    hecho = true
    el.querySelector('button').disabled = true
    try {
      await alDeshacer()
    } finally {
      quitar()
    }
  })
  vivo = { el, quitar }
  return vivo
}
