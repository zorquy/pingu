import { rotuloDeCatalogo } from './rotulos-catalogo.js'
import { banderaHtml } from '../precio-vista.js'

const MOVIL = '(max-width: 599px)'
const esMovil = () => typeof matchMedia === 'function' && matchMedia(MOVIL).matches
export const porPagina = (movil = esMovil()) => (movil ? 24 : 48)
export const CATALOGOS = ['todas', 'WEST', 'JP']
const LLAVE = (vista) => `mc-lista-catalogo-${vista}`
const miles = (n) => (Number(n) || 0).toLocaleString('es-ES', { useGrouping: 'always' })

export function listaDeDireccion(vista, busqueda = typeof location === 'undefined' ? '' : location.search, pp = porPagina()) {
  const p = new URLSearchParams(busqueda)
  const [v, c] = String(p.get('tramo') || '').split(':')
  if (v !== vista) return null
  const cat = c === 'WEST' || c === 'JP' ? c : 'todas'
  const hasta = Math.floor(Number(p.get('hasta'))) || Math.floor(Number(p.get('pag'))) * pp || 0
  return { cat, hasta: Math.max(0, hasta) }
}

export function catalogoDe(vista) {
  const d = listaDeDireccion(vista)
  if (d) return d.cat
  try {
    const g = localStorage.getItem(LLAVE(vista))
    return CATALOGOS.includes(g) ? g : 'todas'
  } catch {
    return 'todas'
  }
}

export const hastaDe = (vista) => listaDeDireccion(vista)?.hasta || 0

export function apuntarLista(vista, { cat = catalogoDe(vista), hasta = 0 } = {}, pp = porPagina()) {
  if (typeof location === 'undefined') return
  const url = new URL(location.href)
  url.searchParams.delete('pag')
  if (cat === 'todas' && hasta <= pp) {
    url.searchParams.delete('tramo')
    url.searchParams.delete('hasta')
  } else {
    url.searchParams.set('tramo', `${vista}:${cat}`)
    if (hasta > pp) url.searchParams.set('hasta', String(hasta))
    else url.searchParams.delete('hasta')
  }
  if (url.href !== location.href) history.replaceState(history.state, '', url)
}

export function elegirCatalogo(vista, cat) {
  try { localStorage.setItem(LLAVE(vista), cat) } catch { /* sin almacenamiento: vale para esta visita */ }
  apuntarLista(vista, { cat, hasta: 0 })
}

export function ordenDe(totales, cat) {
  return ['WEST', 'JP'].filter((m) => (cat === 'todas' || cat === m) && (Number(totales[m]) || 0) > 0).map((m) => [m, Number(totales[m]) || 0])
}

export function selectorDeCatalogoHtml(vista, totales, cat) {
  const w = Number(totales.WEST) || 0
  const j = Number(totales.JP) || 0
  if (!w || !j) return ''
  const b = (v, texto, n, bandera = '') => `<button type="button" data-lista-cat="${v}" data-lista-vista="${vista}" aria-pressed="${cat === v}">${bandera}<span>${texto}</span> <small>${miles(n)}</small></button>`
  return `<div class="mc-seg mc-seg-sueltas mc-lista-cats" role="group" aria-label="Catálogo">${b('todas', 'Los dos', w + j)}${b('WEST', 'Occidental', w, banderaHtml('occ'))}${b('JP', 'Japonés', j, banderaHtml('ja'))}</div>`
}

export function catalogoALaBarra(rejilla, barra, { tras = null, doc = document } = {}) {
  if (!rejilla || !barra) return
  barra.querySelector(':scope > .mc-lista-cats')?.remove()
  if (doc.documentElement.classList.contains('con-barra-movil')) return
  const sel = rejilla.querySelector(':scope > .mc-lista-cats')
  if (!sel) return
  if (tras?.parentElement === barra) tras.after(sel)
  else barra.appendChild(sel)
}

// El catálogo tocado en el selector, o undefined si el clic no era suyo.
export function catalogoDelClic(e) {
  const b = e.target.closest?.('[data-lista-cat]')
  return b ? { vista: b.dataset.listaVista, cat: b.dataset.listaCat } : undefined
}

const vivas = new Map()
let enganchado = false
function enganchar() {
  if (enganchado || typeof document === 'undefined') return
  enganchado = true
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-lista-mas-boton]')
    if (!b) return
    const l = vivas.get(b.closest('[data-lista-mas]')?.dataset.listaMas)
    if (l) void l.mas()
  })
}

export function listaQueCrece({ vista, orden, pedir, pintar, cargadas = {}, pp = porPagina(), alCrecer = null }) {
  enganchar()
  const total = Object.fromEntries(orden)
  const hechas = Object.fromEntries(orden.map(([m]) => [m, [...(cargadas[m] || [])]]))
  const conRotulo = orden.length > 1
  let pidiendo = null
  let fallo = false
  let observador = null
  let centinela = null
  let muerta = false

  const contadas = () => orden.reduce((n, [m]) => n + hechas[m].length, 0)
  const quedan = () => orden.some(([m]) => hechas[m].length < total[m])
  // El rótulo se queda pegado arriba mientras bajas por su catálogo.
  const rotulo = (m) => (conRotulo ? rotuloDeCatalogo(m, total[m]).replace('class="mc-catalogo-rotulo"', 'class="mc-catalogo-rotulo mc-rotulo-pegado"') : '')
  const pieHtml = () => {
    if (fallo) return `<div class="mc-lista-mas" data-lista-mas="${vista}"><p>No se han podido traer más.</p><button type="button" class="btn-secondary" data-lista-mas-boton>Volver a intentarlo</button></div>`
    if (quedan()) return `<div class="mc-lista-mas" data-lista-mas="${vista}" aria-live="polite"><span class="mc-lista-cargando" aria-hidden="true"><i></i><i></i><i></i></span><button type="button" class="btn-secondary" data-lista-mas-boton>Ver más</button></div>`
    const n = contadas()
    return n > pp ? `<p class="mc-lista-fin" data-lista-mas="${vista}">Ya están todas · ${miles(n)}</p>` : ''
  }

  function html() {
    let s = ''
    for (const [m] of orden) if (hechas[m].length) s += rotulo(m) + hechas[m].map(pintar).join('')
    return s + pieHtml()
  }

  function armar(raiz) {
    observador?.disconnect()
    if (muerta) return
    centinela = raiz?.querySelector?.(`[data-lista-mas="${vista}"]`) || null
    if (!centinela || fallo || !quedan() || typeof IntersectionObserver === 'undefined') return
    observador = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) void mas() }, { rootMargin: '0px 0px 800px 0px' })
    observador.observe(centinela)
    // Con el observador puesto, «Ver más» sobra: llega sola.
    centinela.classList.add('sola')
  }

  async function mas(n = pp) {
    if (pidiendo || muerta) return pidiendo
    pidiendo = (async () => {
      let trozo = ''
      let quiere = n
      fallo = false
      centinela?.classList.add('trayendo')
      try {
        for (const [m] of orden) {
          if (quiere <= 0) break
          const ya = hechas[m].length
          if (ya >= total[m]) continue
          const nuevas = await pedir(m, ya, Math.min(quiere, total[m] - ya))
          if (muerta) return
          if (!nuevas?.length) { total[m] = ya; continue }
          if (!ya) trozo += rotulo(m)
          hechas[m].push(...nuevas)
          trozo += nuevas.map(pintar).join('')
          quiere -= nuevas.length
        }
      } catch {
        fallo = true
      }
      if (muerta || !centinela?.isConnected) return
      const padre = centinela.parentElement
      centinela.insertAdjacentHTML('beforebegin', trozo)
      centinela.insertAdjacentHTML('beforebegin', pieHtml())
      centinela.remove()
      armar(padre)
      apuntarLista(vista, { hasta: contadas() }, pp)
      alCrecer?.(cargadasAhora())
    })().finally(() => { pidiendo = null })
    return pidiendo
  }

  const cargadasAhora = () => Object.fromEntries(orden.map(([m]) => [m, hechas[m]]))
  const lista = {
    html, armar, mas, contadas, quedan,
    cargadas: cargadasAhora,
    morir() { muerta = true; observador?.disconnect(); if (vivas.get(vista) === lista) vivas.delete(vista) },
  }
  vivas.get(vista)?.morir()
  vivas.set(vista, lista)
  return lista
}

export function listaLocalHtml({ vista, items, mercadoDe, pintar, totales = null, alCrecer = null }) {
  const por = { WEST: [], JP: [] }
  for (const x of items) por[mercadoDe(x) === 'JP' ? 'JP' : 'WEST'].push(x)
  const cuentas = totales || { WEST: por.WEST.length, JP: por.JP.length }
  let cat = catalogoDe(vista)
  // Un catálogo elegido que se ha quedado vacío: los dos.
  if (cat !== 'todas' && !cuentas[cat]) cat = 'todas'
  const orden = ordenDe({ WEST: por.WEST.length, JP: por.JP.length }, cat)
  const pp = porPagina()
  const quiero = Math.max(pp, hastaDe(vista))
  const cargadas = {}
  let resto = quiero
  for (const [m] of orden) {
    cargadas[m] = por[m].slice(0, Math.max(0, resto))
    resto -= cargadas[m].length
  }
  const lista = listaQueCrece({ vista, orden, pp, cargadas, pintar, alCrecer, pedir: async (m, desde, n) => por[m].slice(desde, desde + n) })
  return { lista, html: `${selectorDeCatalogoHtml(vista, cuentas, cat)}${lista.html()}` }
}
