export const UMBRAL = { lado: 60, cerrar: 110, subir: 60 }

export function decidirGesto({ dx, dy }, { arriba = true } = {}) {
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (ax >= UMBRAL.lado && ax > ay * 2) return dx < 0 ? 'siguiente' : 'anterior'
  if (arriba && ay > ax * 1.5) {
    if (dy >= UMBRAL.cerrar) return 'cerrar'
    if (dy <= -UMBRAL.subir) return 'subir'
  }
  return null
}

const AJENO = 'input, textarea, select, [contenteditable], .mc-ed-historial, #mcEdHistorial, .mc-editor-campos'

export function seDesplazaDeLado(el, hasta, { win = window } = {}) {
  for (let n = el; n && n !== hasta && n.nodeType === 1; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(win.getComputedStyle(n).overflowX)) return true
  }
  return false
}

export function engancharGestos(hoja, acciones, { win = window } = {}) {
  let inicio = null
  let tira = false
  hoja.addEventListener('touchstart', (e) => {
    const sub = acciones.subhoja?.() || null
    if (e.touches.length !== 1 || e.target.closest?.(AJENO) || (sub && !sub.contains(e.target) && !e.target.closest?.('.mc-subvelo'))) {
      inicio = null
      return
    }
    const t = e.touches[0]
    const movil = sub || hoja
    inicio = { x: t.clientX, y: t.clientY, arriba: movil.scrollTop <= 0, deLado: Boolean(sub) || seDesplazaDeLado(e.target, hoja, { win }), sub }
    tira = false
  }, { passive: true })
  hoja.addEventListener('touchmove', (e) => {
    if (!inicio) return
    const t = e.touches[0]
    const dy = t.clientY - inicio.y
    const dx = t.clientX - inicio.x
    if (inicio.arriba && dy > 0 && dy > Math.abs(dx)) {
      tira = true
      if (e.cancelable) e.preventDefault()
      ;(inicio.sub || hoja).style.transform = `translateY(${Math.round(dy)}px)`
    }
  }, { passive: false })
  const soltar = (e) => {
    if (!inicio) return
    const t = e.changedTouches[0]
    let gesto = decidirGesto({ dx: t.clientX - inicio.x, dy: t.clientY - inicio.y }, { arriba: inicio.arriba })
    if (inicio.deLado && (gesto === 'anterior' || gesto === 'siguiente')) gesto = null
    const sub = inicio.sub
    inicio = null
    if (tira) (sub || hoja).style.transform = ''
    tira = false
    if (sub) {
      if (gesto === 'cerrar') acciones.cerrarSub?.()
      return
    }
    if (gesto) acciones[gesto]?.()
  }
  hoja.addEventListener('touchend', soltar)
  hoja.addEventListener('touchcancel', () => {
    if (inicio?.sub) inicio.sub.style.transform = ''
    inicio = null
    hoja.style.transform = ''
  })
}

export function entrarPorElLado(el, paso, { win = window } = {}) {
  if (!el) return
  el.classList.remove('mc-entra-izquierda', 'mc-entra-derecha')
  void el.offsetWidth
  el.classList.add(paso > 0 ? 'mc-entra-derecha' : 'mc-entra-izquierda')
  win.setTimeout(() => el.classList.remove('mc-entra-izquierda', 'mc-entra-derecha'), 400)
}

let ultimoOrigen = null

export function crecerDesde(origen, abrir, { doc = document, win = window, destino: selDestino = '#mcEdFoto img' } = {}) {
  const quieto = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ultimoOrigen = origen || null
  if (!origen || quieto || typeof doc.startViewTransition !== 'function') return abrir()
  // Las barras de la app (con su propio nombre) se quedaban pintadas encima de
  // la carta mientras volaba (1624): durante el vuelo, son parte de la página.
  doc.documentElement.classList.add('vuela-carta')
  origen.style.viewTransitionName = 'mc-carta-que-crece'
  let destino = null
  const t = doc.startViewTransition(() => {
    origen.style.viewTransitionName = ''
    abrir()
    destino = doc.querySelector(selDestino)
    if (destino) destino.style.viewTransitionName = 'mc-carta-que-crece'
    // La hoja no entra además por su lado (1624, en la app): la carta volaba
    // hacia una ficha que aún estaba fuera de la pantalla.
    const hoja = destino?.closest('dialog')
    hoja?.classList.add('crecio')
    hoja?.addEventListener('close', () => win.setTimeout(() => hoja.classList.remove('crecio'), 50), { once: true })
  })
  const limpiar = () => {
    doc.documentElement.classList.remove('vuela-carta')
    origen.style.viewTransitionName = ''
    if (destino) destino.style.viewTransitionName = ''
  }
  t.finished.then(limpiar, limpiar)
  // Una saltada rechaza `ready`, y sin esto sale en el registro de errores (910).
  t.ready.catch(() => {})
  return t
}

export function volverAlHueco(cerrar, { doc = document, win = window } = {}) {
  const origen = ultimoOrigen
  ultimoOrigen = null
  const desde = doc.querySelector('#mcEdFoto img')
  const quieto = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  // Sin hueco a donde volver, la hoja sale como ha entrado cualquier otra (1624).
  const salir = () => { desde?.closest('dialog')?.classList.remove('crecio'); return cerrar() }
  if (!origen?.isConnected || !desde || quieto || typeof doc.startViewTransition !== 'function') return salir()
  const r = origen.getBoundingClientRect()
  if (!r.width || r.bottom < 0 || r.top > win.innerHeight) return salir()
  doc.documentElement.classList.add('vuela-carta')
  desde.style.viewTransitionName = 'mc-carta-que-crece'
  const t = doc.startViewTransition(() => {
    desde.style.viewTransitionName = ''
    cerrar()
    origen.style.viewTransitionName = 'mc-carta-que-crece'
  })
  const limpiar = () => {
    doc.documentElement.classList.remove('vuela-carta')
    desde.style.viewTransitionName = ''
    origen.style.viewTransitionName = ''
  }
  t.finished.then(limpiar, limpiar)
  // Una saltada rechaza `ready`, y sin esto sale en el registro de errores (910).
  t.ready.catch(() => {})
  return t
}
