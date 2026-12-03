const UMBRAL = 8

const ESPERA_EN_BORDE = 600

export function activarArrastre(zona, { elemento, huecos, bordes, puede, alSoltar, alBorde, pulsacionLarga = 0, puedeLargo = () => true, papelera = null, alPapelera = null }) {
  let inicio = null // { x, y, indice, el, pointerId }
  let pendiente = null // la pulsación larga que todavía no ha cogido nada
  const sinDesplazar = (ev) => { if (ev.cancelable) ev.preventDefault() }
  function cancelarPendiente() {
    if (!pendiente) return
    clearTimeout(pendiente.t)
    pendiente = null
  }
  let fantasma = null
  let destino = null
  let enBorde = null
  let temporizadorBorde = 0
  let tragarClic = false
  let sobrePapelera = false

  function elementoBajo(x, y) {
    return document.elementFromPoint(x, y)
  }

  function marcarDestino(nuevo) {
    if (destino === nuevo) return
    destino?.classList.remove('mc-destino')
    destino = nuevo
    destino?.classList.add('mc-destino')
  }

  function vigilarBorde(borde) {
    if (enBorde === borde) return
    clearTimeout(temporizadorBorde)
    enBorde = borde
    if (!borde) return
    temporizadorBorde = setTimeout(() => {
      alBorde?.(borde)
      zona.querySelector(`${elemento}[data-indice="${inicio?.indice}"]`)?.classList.add('mc-arrastrando')
      enBorde = null
    }, ESPERA_EN_BORDE)
  }

  function empezar(e) {
    const caja = inicio.el
    const r = caja.getBoundingClientRect()
    fantasma = document.createElement('div')
    fantasma.className = 'mc-arrastre'
    fantasma.style.width = `${r.width}px`
    fantasma.style.height = `${r.height}px`
    const foto = caja.querySelector('img')
    if (foto) fantasma.appendChild(foto.cloneNode())
    document.body.appendChild(fantasma)
    inicio.dx = e.clientX - r.left
    inicio.dy = e.clientY - r.top
    caja.classList.add('mc-arrastrando')
    document.body.classList.add('mc-arrastrando-carta')
    papelera?.()?.classList.remove('hidden')
    try { zona.setPointerCapture(e.pointerId) } catch { /* un puntero que ya no está */ }
    mover(e)
  }

  function mover(e) {
    // Si el pliego se ha repintado mientras tanto, la de origen se vuelve a marcar.
    if (!zona.querySelector('.mc-arrastrando')) zona.querySelector(`${elemento}[data-indice="${inicio?.indice}"]`)?.classList.add('mc-arrastrando')
    fantasma.style.transform = `translate(${e.clientX - inicio.dx}px, ${e.clientY - inicio.dy}px)`
    const bajo = elementoBajo(e.clientX, e.clientY)
    const cubo = papelera?.()
    sobrePapelera = Boolean(cubo && bajo && cubo.contains(bajo))
    cubo?.classList.toggle('activa', sobrePapelera)
    const caja = sobrePapelera ? null : bajo?.closest(`${elemento}, ${huecos}`)
    marcarDestino(caja && zona.contains(caja) && !caja.classList.contains('mc-arrastrando') ? caja : null)
    vigilarBorde(bordes ? bajo?.closest(bordes) || null : null)
  }

  function limpiar() {
    clearTimeout(temporizadorBorde)
    enBorde = null
    marcarDestino(null)
    fantasma?.remove()
    fantasma = null
    zona.querySelector('.mc-arrastrando')?.classList.remove('mc-arrastrando')
    document.body.classList.remove('mc-arrastrando-carta')
    const cubo = papelera?.()
    cubo?.classList.add('hidden')
    cubo?.classList.remove('activa')
    sobrePapelera = false
    document.removeEventListener('touchmove', sinDesplazar)
    inicio = null
  }

  zona.addEventListener('dragstart', (e) => e.preventDefault())

  zona.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || inicio) return
    const el = e.target.closest(elemento)
    if (!el || !zona.contains(el)) return
    // Un botón dentro del bolsillo (quitar, mover) se pulsa, no se coge.
    if (e.target.closest('button')) return
    if (!puede(e)) {
      if (!pulsacionLarga || e.pointerType === 'mouse' || !puedeLargo(e)) return
      cancelarPendiente()
      pendiente = { x: e.clientX, y: e.clientY, el, pointerId: e.pointerId, ultimo: e }
      pendiente.t = setTimeout(() => {
        const p = pendiente
        pendiente = null
        if (!p || !p.el.isConnected) return
        inicio = { x: p.x, y: p.y, indice: Number(p.el.dataset.indice), el: p.el, pointerId: p.pointerId }
        document.addEventListener('touchmove', sinDesplazar, { passive: false })
        try { navigator.vibrate?.(12) } catch { /* sin vibración */ }
        empezar(p.ultimo)
      }, pulsacionLarga)
      return
    }
    inicio = { x: e.clientX, y: e.clientY, indice: Number(el.dataset.indice), el, pointerId: e.pointerId }
  })

  zona.addEventListener('pointermove', (e) => {
    if (pendiente && e.pointerId === pendiente.pointerId) {
      if (Math.hypot(e.clientX - pendiente.x, e.clientY - pendiente.y) >= UMBRAL) cancelarPendiente()
      else pendiente.ultimo = e
      return
    }
    if (!inicio || e.pointerId !== inicio.pointerId) return
    if (!fantasma) {
      if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < UMBRAL) return
      empezar(e)
    } else mover(e)
  })

  function soltar(e) {
    cancelarPendiente()
    if (!inicio || e.pointerId !== inicio.pointerId) return
    if (!fantasma) return limpiar()
    const de = inicio.indice
    const hueco = destino
    const aLaPapelera = sobrePapelera
    tragarClic = true
    setTimeout(() => { tragarClic = false }, 0)
    limpiar()
    if (aLaPapelera) return alPapelera?.(de)
    if (!hueco) return
    const a = hueco.matches(elemento) || hueco.dataset.indice != null ? Number(hueco.dataset.indice) : null
    if (a !== de) alSoltar(de, a)
  }
  zona.addEventListener('pointerup', soltar)
  zona.addEventListener('pointercancel', () => {
    cancelarPendiente()
    limpiar()
  })
  zona.addEventListener('contextmenu', (e) => {
    if (pendiente || inicio) e.preventDefault()
  })

  // El clic que viene detrás de un arrastre no es un clic.
  zona.addEventListener('click', (e) => {
    if (!tragarClic) return
    tragarClic = false
    e.preventDefault()
    e.stopPropagation()
  }, true)
}
