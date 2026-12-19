import { icons } from '../icons.js'

export const PESTANAS = {
  torneo: ['Resumen', 'info', 'Resumen'],
  jugadores: ['Jugadores', 'users', 'Jugadores'],
  jugar: ['Tu mesa', 'gamepad', 'Tu mesa'],
  rondas: ['Rondas', 'layoutGrid', 'Rondas'],
  clasificacion: ['Clasificación', 'trophy', 'Tabla'],
  meta: ['Mazos', 'cards', 'Mazos'],
  jueces: ['Jueces', 'shield', 'Jueces'],
}
const ORDEN = ['jugar', 'clasificacion', 'rondas', 'meta', 'torneo', 'jugadores']
const ORDEN_DE_PESTANAS = { antes: ORDEN, juego: ORDEN, fin: ORDEN }
const FILA = { antes: ['torneo', 'jugadores'], juego: ['torneo', 'clasificacion', 'rondas', 'meta'], fin: ['torneo', 'clasificacion', 'rondas', 'meta'] }
// En la fila del móvil caben cinco; con más, las últimas van en «Más».
const CABEN_ABAJO = 5
const MOVIL = '(max-width: 900px)'

let f = null
let pestanaActiva = null
let elegidaAMano = false

export function faseDeLaFicha(torneo) {
  if (['finished', 'cancelled'].includes(torneo?.status)) return 'fin'
  if (torneo?.status === 'in_progress') return 'juego'
  return 'antes'
}

function pestanaDeEntrada(fase, visibles) {
  const hay = (id) => visibles.some((p) => p.id === id)
  if (fase === 'fin') return hay('clasificacion') ? 'clasificacion' : 'torneo'
  if (fase === 'juego') return hay('jugar') ? 'jugar' : hay('rondas') ? 'rondas' : 'torneo'
  return 'torneo'
}

const $ = (id) => document.getElementById(id)
const enMovil = () => window.matchMedia?.(MOVIL).matches

export function montarPestanas(funciones) {
  f = funciones
  // «Volver al torneo» de la barra del modo juez (1447).
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-salir-juez]')) irAPestanaConUrl(null)
  })
  window.matchMedia?.(MOVIL).addEventListener?.('change', () => pintarPestanas(true))
  const pegado = $('torneoPegado')
  if (pegado && 'ResizeObserver' in window) {
    new ResizeObserver(() => document.documentElement.style.setProperty('--torneo-pegado-alto', `${pegado.offsetHeight}px`)).observe(pegado)
  }
}

// El mando en el Modo juez (1607, Manso: «que en el modo juez puedas sacar
// rondas, empezar el torneo, cerrar inscripciones…»): se MUEVE, con sus
// manejadores, a la consola; al salir vuelve a Rondas y encima de las pestañas.
const DE_ARRIBA = ['torneoSinEmpezar', 'torneoAdminAcciones', 'torneoCerrarRondas']
// Antes de empezar no hay pestaña Rondas (1472), así que el mando va arriba,
// debajo de «Cerrar inscripciones», en el móvil y en el PC (1608).
function colocarMando(enJuez, fase) {
  const sitio = $('torneoJuezMando')
  const mando = $('rondasAdmin')
  if (!sitio || !mando) return
  if (enJuez) {
    for (const id of DE_ARRIBA) if ($(id) && $(id).parentNode !== sitio) sitio.appendChild($(id))
    if (mando.parentNode !== sitio) sitio.appendChild(mando)
    return
  }
  const pegado = $('torneoPegado')
  for (const id of DE_ARRIBA) if ($(id)?.parentNode === sitio) pegado.before($(id))
  if (fase === 'antes') {
    if (mando.nextElementSibling !== pegado) pegado.before(mando)
  } else if (mando.parentNode !== $('torneoRondasCaja')) $('pareoManual').before(mando)
}

export function pestanaAbierta() {
  return pestanaActiva
}

export function irAPestana(id) {
  pestanaActiva = id
  elegidaAMano = true
  pintarPestanas()
}

function colocar(nav) {
  document.documentElement.classList.remove('torneo-app')
  document.getElementById('torneoRail')?.remove()
  const pegado = $('torneoPegado')
  if (pegado && nav.parentNode !== pegado) pegado.prepend(nav)
}

function botonHtml(p, cuenta) {
  const [texto, icono, corto] = PESTANAS[p.id]
  return `<button type="button" class="seg-btn${p.id === pestanaActiva ? ' activa' : ''}" data-pestana="${p.id}"${p.id === pestanaActiva ? ' aria-current="page"' : ''}><span class="torneo-tab-ic" aria-hidden="true">${icons[icono]?.(20) || ''}</span><span class="torneo-tab-txt"><span class="torneo-tab-largo">${texto}</span><span class="torneo-tab-corto" aria-hidden="true">${corto}</span></span>${cuenta(p.id)}</button>`
}

function pintarBotonJuez(hayJueces, pendientes) {
  const sitio = document.querySelector('#torneoCabecera .torneo-ficha-cabecera')
  let b = $('btnModoJuez')
  if (!hayJueces) {
    b?.remove()
    return
  }
  if (!b && sitio) {
    b = document.createElement('button')
    b.type = 'button'
    b.id = 'btnModoJuez'
    b.className = 'torneo-modo-juez'
    b.dataset.pestana = 'jueces'
    b.addEventListener('click', () => irAPestanaConUrl(pestanaActiva === 'jueces' ? null : 'jueces'))
    sitio.prepend(b)
  }
  if (!b) return
  const dentro = pestanaActiva === 'jueces'
  const html = `${icons.shield(16)}<span class="torneo-modo-juez-txt">${dentro ? 'Salir del modo juez' : 'Modo juez'}</span>${pendientes && !dentro ? `<span class="torneo-pestana-aviso">${pendientes}<span class="sr-only"> pendiente${pendientes === 1 ? '' : 's'}</span></span>` : ''}`
  f.pintarSiCambia(b, html)
  b.classList.toggle('activa', dentro)
  b.setAttribute('aria-pressed', String(dentro))
}

// Ir a una pestaña (o, con null, a la de entrada) dejándolo en la dirección.
function irAPestanaConUrl(id) {
  pestanaActiva = id
  elegidaAMano = Boolean(id)
  const url = new URL(location.href)
  if (id) url.searchParams.set('ver', id)
  else url.searchParams.delete('ver')
  history.replaceState(null, '', url)
  pintarPestanas()
  window.scrollTo({ top: 0 })
}

function pintarTuLinea(fase, visibles) {
  const linea = $('torneoTuLinea')
  if (!linea) return
  const hay = visibles.some((p) => p.id === 'jugar')
  const barra = $('torneoBarraViva')
  const conBarra = Boolean(barra && !barra.classList.contains('hidden') && barra.classList.contains('con-mia'))
  const ver = hay && !conBarra && pestanaActiva !== 'jugar' && pestanaActiva !== 'jueces'
  linea.classList.toggle('hidden', !ver)
  if (!ver) return
  const texto = fase === 'fin' ? '<b>Tu torneo</b><span>tu puesto, tus rivales y tu lista</span>' : '<b>Tu mesa</b><span>lo que te toca ahora</span>'
  f.pintarSiCambia(linea, `${icons.gamepad?.(18) || ''}${texto}${icons.chevronRight?.(16) || '›'}`)
  if (!linea.dataset.enganchada) {
    linea.dataset.enganchada = '1'
    linea.addEventListener('click', () => irAPestanaConUrl('jugar'))
  }
}

// `forzar`: el ancho ha cambiado y la barra se rehace aunque nada más cambie.
export function pintarPestanas(forzar = false) {
  if (!f) return
  const torneo = f.torneo()
  const fase = faseDeLaFicha(torneo)
  // Los inscritos: su pestaña antes de empezar; luego, al final de Info.
  const inscritos = $('torneoInscritosCaja')
  const suSitio = document.querySelector(`[data-panel="${fase === 'antes' ? 'jugadores' : 'torneo'}"]`)
  if (inscritos && suSitio && inscritos.parentNode !== suSitio) suSitio.appendChild(inscritos)
  const visibles = ORDEN_DE_PESTANAS[fase]
    .filter((id) => id !== 'jugadores' || fase === 'antes')
    .map((id) => ({ id }))
    .filter((p) => {
      const panel = document.querySelector(`[data-panel="${p.id}"]`)
      return panel && [...panel.children].some((caja) => !caja.classList.contains('hidden'))
    })
  const pedidaTal = new URLSearchParams(location.search).get('ver')
  const pedida = pedidaTal === 'meta' && !visibles.some((p) => p.id === 'meta') ? 'clasificacion' : pedidaTal
  // Jueces no está en la fila, pero se puede estar en él (el «Modo juez»).
  const panelJueces = document.querySelector('[data-panel="jueces"]')
  const hayJueces = Boolean(panelJueces && [...panelJueces.querySelectorAll('#torneoJuezCifras, .torneo-juez-col > .simple-card:not(.torneo-juez-chat)')].some((caja) => !caja.classList.contains('hidden')))
  const sePuede = (id) => visibles.some((p) => p.id === id) || (id === 'jueces' && hayJueces)
  if (!pestanaActiva) pestanaActiva = sePuede(pedida) ? pedida : pestanaDeEntrada(fase, visibles)
  if (!elegidaAMano && pedida && pestanaActiva !== pedida && sePuede(pedida)) pestanaActiva = pedida
  if (!sePuede(pestanaActiva)) pestanaActiva = visibles.length ? pestanaDeEntrada(fase, visibles) : 'torneo'
  document.documentElement.dataset.torneoPestana = pestanaActiva
  colocarMando(pestanaActiva === 'jueces', fase)

  const nav = $('torneoPestanas')
  const fila = FILA[fase].filter((id) => visibles.some((p) => p.id === id)).map((id) => ({ id }))
  const visible = fila.length >= 2 && pestanaActiva !== 'jueces'
  nav.style.setProperty('--pestanas', String(fila.length))
  nav.classList.toggle('hidden', !visible)
  colocar(nav)
  // La de jueces lleva cuántas cosas esperan (394); la de jugadores, cuántos hay.
  const pendientes = f.pendientesDeJuez()
  const activos = f.activos()
  pintarBotonJuez(hayJueces, pendientes)
  const cuenta = (id) =>
    id === 'jueces' && pendientes
      ? ` <span class="torneo-pestana-aviso">${pendientes}<span class="sr-only"> pendiente${pendientes === 1 ? '' : 's'}</span></span>`
      : id === 'jugadores' && activos
        ? ` <span class="torneo-pestana-cuenta">${activos}</span>`
        : ''
  let html
  if (enMovil() && fila.length > CABEN_ABAJO) {
    const delante = fila.slice(0, CABEN_ABAJO - 1)
    const resto = fila.slice(CABEN_ABAJO - 1)
    const dentro = resto.some((p) => p.id === pestanaActiva)
    html =
      delante.map((p) => botonHtml(p, cuenta)).join('') +
      `<button type="button" class="seg-btn torneo-tab-mas${dentro ? ' activa' : ''}" aria-expanded="false" aria-controls="torneoTabMenu"><span class="torneo-tab-ic" aria-hidden="true">${icons.moreHorizontal?.(20) || ''}</span><span class="torneo-tab-txt">Más</span>${resto.some((p) => cuenta(p.id)) ? '<span class="torneo-tab-punto" aria-hidden="true"></span>' : ''}</button>` +
      `<div class="torneo-tab-menu hidden" id="torneoTabMenu">${resto.map((p) => botonHtml(p, cuenta)).join('')}</div>`
  } else {
    html = fila.map((p) => botonHtml(p, cuenta)).join('')
  }
  pintarTuLinea(fase, visibles)
  const cambiaron = f.pintarSiCambia(nav, html) || forzar
  document.querySelectorAll('.torneo-panel').forEach((s) => {
    s.classList.toggle('hidden', s.dataset.panel !== pestanaActiva)
  })
  if (pestanaActiva === 'torneo') f.alAbrirInfo?.()
  if (!cambiaron) return
  const mas = nav.querySelector('.torneo-tab-mas')
  mas?.addEventListener('click', () => {
    const menu = $('torneoTabMenu')
    const abrir = menu.classList.contains('hidden')
    menu.classList.toggle('hidden', !abrir)
    mas.setAttribute('aria-expanded', String(abrir))
  })
  nav.querySelectorAll('[data-pestana]').forEach((b) =>
    b.addEventListener('click', () => {
      const antes = pestanaActiva
      pestanaActiva = b.dataset.pestana
      elegidaAMano = true
      const url = new URL(location.href)
      if (pestanaActiva === pestanaDeEntrada(faseDeLaFicha(f.torneo()), visibles)) url.searchParams.delete('ver')
      else url.searchParams.set('ver', pestanaActiva)
      history.replaceState(null, '', url)
      pintarPestanas()
      const cuerpo = document.querySelector('.torneo-ficha-cuerpo')
      if (antes !== pestanaActiva && cuerpo) {
        const y = cuerpo.getBoundingClientRect().top + window.scrollY - 140
        if (window.scrollY > y) window.scrollTo({ top: Math.max(0, y) })
      }
    })
  )
}
