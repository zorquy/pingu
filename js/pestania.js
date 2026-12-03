
const partes = {}
let total = 0

let base = null
let ultimoPuesto = null
let vigilando = false

function sinContador(s) {
  return s.replace(/^\(\d+\+?\)\s/, '')
}

function aplicar() {
  const deseado = total > 0 ? `(${total > 99 ? '99+' : total}) ${base}` : base
  if (document.title === deseado) return
  ultimoPuesto = deseado
  document.title = deseado
}

function vigilar() {
  if (vigilando) return
  const el = document.querySelector('title')
  if (!el) return
  vigilando = true
  new MutationObserver(() => {
    // Nuestro propio cambio también dispara el observador: se ignora.
    if (document.title === ultimoPuesto) return
    base = sinContador(document.title)
    aplicar()
  }).observe(el, { childList: true, characterData: true, subtree: true })
}

export function anotarEnPestania(fuente, cuantos) {
  try {
    if (base === null) base = sinContador(document.title)
    partes[fuente] = Math.max(0, Number(cuantos) || 0)
    total = Object.values(partes).reduce((a, b) => a + b, 0)
    aplicar()
    vigilar()
  } catch {
    // Un título sin contador es perfectamente válido.
  }
}
