import { escapeHtml } from '../html.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../escaneo-carta.js'
import { nombreDeCarta } from '../catalogo-series.js'
import { casaConLoEscrito } from '../busqueda-pistas.js'
import { normalizeSearch } from '../texto.js'
import { TAPAS, TAPA_POR_DEFECTO, REJILLAS, rejillaDe, estiloDe } from './archivador.js'

const $ = (id) => document.getElementById(id)
// La portada se elige entre TODAS (1744): una tira corta y, si hay más, la cuadrícula entera con su buscador.
const PORTADAS_TIRA = 12
const PAGINAS_MAX = 120

export function estiloCompleto(estilo) {
  return {
    ...estiloDe(estilo),
    ventana: estilo?.ventana === 'no' ? 'no' : 'si',
    ...(estilo?.gris === true ? { gris: true } : {}),
    ...(estilo?.sinIconos === true ? { sinIconos: true } : {}),
  }
}

export function cambiosDelEditor(album, { nombre, descripcion, tapa, portada, is_public, estilo, rejilla }) {
  const c = {}
  const n = String(nombre || '').trim().slice(0, 80) || 'Mi álbum'
  if (n !== album.nombre) c.nombre = n
  const d = String(descripcion || '').slice(0, 500) || null
  if (d !== (album.descripcion || null)) c.descripcion = d
  if ('tapa' in album && tapa && TAPAS.some((t) => t.id === tapa) && tapa !== (album.tapa || null)) c.tapa = tapa
  if ('portada' in album && (portada || null) !== (album.portada || null)) c.portada = portada || null
  if (Boolean(is_public) !== Boolean(album.is_public)) c.is_public = Boolean(is_public)
  if ('estilo' in album && estilo) {
    // Sobre lo que el álbum ya tiene: la hoja no sabe del gris ni de los iconos.
    const nuevo = estiloCompleto({ ...(album.estilo && typeof album.estilo === 'object' ? album.estilo : {}), ...estilo })
    const antes = estiloCompleto(album.estilo)
    if (Object.keys(nuevo).some((k) => nuevo[k] !== antes[k])) c.estilo = nuevo
  }
  if ('rejilla' in album && rejilla && REJILLAS.some((r) => r.id === rejilla) && rejilla !== (album.rejilla || '3x3')) {
    c.rejilla = rejilla
    if (album.paginas) {
      const cartas = Array.isArray(album.cartas) ? album.cartas : []
      let ultima = -1
      cartas.forEach((x, i) => { if (x?.id) ultima = i })
      const hacen = Math.ceil((ultima + 1) / rejillaDe(rejilla).porPagina)
      if (hacen > album.paginas) c.paginas = Math.min(PAGINAS_MAX, hacen)
    }
  }
  return c
}

function portadaHtml(c, puesta) {
  const escaneo = c.set_id ? atributosDeEscaneo(cadenaDeEscaneo(c)) : null
  const nombre = nombreDeCarta(c) || c.id
  return `<button type="button" class="mc-albe-portada" data-portada="${escapeHtml(c.id)}" aria-pressed="${puesta === c.id}" title="${escapeHtml(nombre)}" aria-label="${escapeHtml(nombre)}">${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : `<span>${escapeHtml(nombre)}</span>`}</button>`
}

let portada = { puesta: null, ids: [], cartaDe: () => null, todas: false }
function pintarPortadas() {
  const { puesta, ids, cartaDe, todas } = portada
  const caja = $('mcAlbEditPortadas')
  caja.classList.toggle('todas', todas)
  $('mcAlbEditPortadaBuscar').classList.toggle('hidden', !todas)
  const q = todas ? normalizeSearch($('mcAlbEditPortadaBuscar').value) : ''
  // La puesta va delante en la tira: si es la número doscientos, también se ve.
  const visibles = todas ? ids : [...new Set([...(ids.includes(puesta) ? [puesta] : []), ...ids])].slice(0, PORTADAS_TIRA)
  const cartas = visibles.map(cartaDe).filter((c) => c && (!q || casaConLoEscrito(c, q)))
  const ninguna = q ? '' : `<button type="button" class="mc-albe-portada mc-albe-ninguna" data-portada="" aria-pressed="${!puesta}">Ninguna</button>`
  caja.innerHTML = ninguna + cartas.map((c) => portadaHtml(c, puesta)).join('') || '<p class="mc-albe-portada-nada">Ninguna carta así en este álbum.</p>'
}

let enganchado = false
let abierta = null // { album, alGuardar, alBorrar, vistaPrevia, traerTodas }

const GRUPOS = { mcAlbEditAcabado: 'acabadoOp', mcAlbEditHojas: 'hojasOp', mcAlbEditCierre: 'cierreOp', mcAlbEditVentana: 'ventanaOp', mcAlbEditRejilla: 'rejilla' }
function apretar(id, valor) {
  for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset[GRUPOS[id]] === valor))
}
const apretado = (id) => $(id).querySelector('[aria-pressed="true"]')?.dataset[GRUPOS[id]] || null

function pestania(cual) {
  for (const b of $('mcAlbEditPestanias').querySelectorAll('[data-albe-pestania]')) b.setAttribute('aria-pressed', String(b.dataset.albePestania === cual))
  for (const p of $('mcAlbEdit').querySelectorAll('[data-albe-panel]')) p.hidden = p.dataset.albePanel !== cual
}

function pintar(album, cartaDe, esBinder) {
  $('mcAlbEditNombre').value = album.nombre || ''
  $('mcAlbEditDescripcion').value = album.descripcion || ''
  $('mcAlbEditPublico').checked = Boolean(album.is_public)
  $('mcAlbEditTapasBloque').classList.toggle('hidden', !('tapa' in album))
  const tapa = album.tapa || TAPA_POR_DEFECTO
  $('mcAlbEditTapas').innerHTML = TAPAS.map((t) => `<button type="button" class="mc-tapa" data-tapa="${t.id}" aria-pressed="${t.id === tapa}" title="${escapeHtml(t.nombre)}"><span class="sr-only">${escapeHtml(t.nombre)}</span></button>`).join('')
  const conEstilo = 'estilo' in album
  for (const el of $('mcAlbEdit').querySelectorAll('.mc-albe-estilo')) el.classList.toggle('hidden', !conEstilo)
  const e = estiloCompleto(album.estilo)
  apretar('mcAlbEditAcabado', e.acabado)
  apretar('mcAlbEditHojas', e.hojas)
  apretar('mcAlbEditCierre', e.cierre)
  apretar('mcAlbEditVentana', e.ventana)
  $('mcAlbEditRejillaBloque').classList.toggle('hidden', !('rejilla' in album))
  $('mcAlbEditRejilla').innerHTML = REJILLAS.map((r) => `<button type="button" data-rejilla="${r.id}" aria-pressed="${r.id === (album.rejilla || '3x3')}">${r.columnas}×${r.filas}</button>`).join('')
  // La portada (764): una carta del álbum, o ninguna (la primera).
  const conPortada = 'portada' in album
  const ids = [...new Set((Array.isArray(album.cartas) ? album.cartas : []).map((c) => c?.id).filter(Boolean))]
  portada = { puesta: album.portada || null, ids, cartaDe, todas: false }
  const hay = conPortada && ids.some((id) => cartaDe(id))
  $('mcAlbEditPortadas').classList.toggle('hidden', !hay)
  $('mcAlbEditPortadaTodas').classList.toggle('hidden', !hay || ids.length <= PORTADAS_TIRA)
  $('mcAlbEditPortadaTodas').textContent = `Elegir entre las ${ids.length}`
  $('mcAlbEditPortadaBuscar').value = ''
  pintarPortadas()
  $('mcAlbEditVentanaBloque').classList.toggle('hidden', !conEstilo && !hay)
  $('mcAlbEditTitulo').textContent = esBinder ? 'Editar binder' : 'Editar álbum'
}

function leer() {
  return {
    nombre: $('mcAlbEditNombre').value,
    descripcion: $('mcAlbEditDescripcion').value,
    tapa: $('mcAlbEditTapas').querySelector('[aria-pressed="true"]')?.dataset.tapa || null,
    portada: portada.puesta,
    is_public: $('mcAlbEditPublico').checked,
    estilo: { acabado: apretado('mcAlbEditAcabado'), hojas: apretado('mcAlbEditHojas'), cierre: apretado('mcAlbEditCierre'), ventana: apretado('mcAlbEditVentana') },
    rejilla: apretado('mcAlbEditRejilla'),
  }
}

function repintarVista() {
  if (!abierta?.vistaPrevia) return
  const l = leer()
  const borrador = { ...abierta.album, nombre: l.nombre.trim() || 'Mi álbum', tapa: l.tapa || abierta.album.tapa, portada: l.portada, rejilla: l.rejilla || abierta.album.rejilla, estilo: estiloCompleto(l.estilo) }
  $('mcAlbEditVista').innerHTML = abierta.vistaPrevia(borrador)
}

function enganchar() {
  if (enganchado) return
  enganchado = true
  const dlg = $('mcAlbEdit')
  $('mcAlbEditCerrar').addEventListener('click', () => dlg.close())
  $('mcAlbEditCancelar').addEventListener('click', () => dlg.close())
  // Un clic en el fondo cierra (como el de «Empezar un álbum»).
  dlg.addEventListener('click', (e) => {
    const c = dlg.getBoundingClientRect()
    if (e.target === dlg && (e.clientX < c.left || e.clientX > c.right || e.clientY < c.top || e.clientY > c.bottom)) dlg.close()
  })
  $('mcAlbEditPestanias').addEventListener('click', (e) => {
    const b = e.target.closest('[data-albe-pestania]')
    if (b) pestania(b.dataset.albePestania)
  })
  $('mcAlbEditPortadas').addEventListener('click', (e) => {
    const b = e.target.closest('[data-portada]')
    if (!b) return
    portada.puesta = b.dataset.portada || null
    portada.todas = false
    $('mcAlbEditPortadaBuscar').value = ''
    $('mcAlbEditPortadaTodas').classList.toggle('hidden', portada.ids.length <= PORTADAS_TIRA)
    pintarPortadas()
    $('mcAlbEditPortadas').querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
    repintarVista()
  })
  $('mcAlbEditPortadaTodas').addEventListener('click', async () => {
    const b = $('mcAlbEditPortadaTodas')
    b.disabled = true
    const de = abierta
    await abierta?.traerTodas?.()
    b.disabled = false
    if (!de || abierta !== de) return
    portada.todas = true
    b.classList.add('hidden')
    pintarPortadas()
    $('mcAlbEditPortadaBuscar').focus({ preventScroll: true })
  })
  $('mcAlbEditPortadaBuscar').addEventListener('input', pintarPortadas)
  // Intro en el buscador no guarda el álbum: aún estás eligiendo.
  $('mcAlbEditPortadaBuscar').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault() })
  for (const id of ['mcAlbEditTapas', ...Object.keys(GRUPOS)]) {
    $(id).addEventListener('click', (e) => {
      const b = e.target.closest('[aria-pressed]')
      if (!b) return
      for (const otro of $(id).querySelectorAll('[aria-pressed]')) otro.setAttribute('aria-pressed', String(otro === b))
      repintarVista()
    })
  }
  $('mcAlbEditNombre').addEventListener('input', repintarVista)
  $('mcAlbEditForm').addEventListener('submit', async (e) => {
    e.preventDefault()
    if (!abierta) return
    const cambios = cambiosDelEditor(abierta.album, leer())
    const b = $('mcAlbEditGuardar')
    b.disabled = true
    try {
      if (Object.keys(cambios).length) await abierta.alGuardar(cambios)
      dlg.close()
    } finally {
      b.disabled = false
    }
  })
  $('mcAlbEditBorrar').addEventListener('click', async () => {
    if (!abierta) return
    // confirm() a propósito, como en /mazos: no se puede deshacer.
    if (!window.confirm(`¿Borrar el álbum «${abierta.album.nombre}»? Tus cartas no se tocan.`)) return
    const b = $('mcAlbEditBorrar')
    b.disabled = true
    try {
      await abierta.alBorrar()
      dlg.close()
    } finally {
      b.disabled = false
    }
  })
  dlg.addEventListener('close', () => { abierta = null })
}

export function abrirEditorDeAlbum({ album, cartaDe = () => null, esBinder = false, alGuardar, alBorrar, vistaPrevia = null, traerTodas = null, cual = 'datos' }) {
  if (!$('mcAlbEdit') || !album) return false
  enganchar()
  abierta = { album, alGuardar, alBorrar, vistaPrevia, traerTodas }
  pintar(album, cartaDe, esBinder)
  pestania(cual === 'aspecto' ? 'aspecto' : 'datos')
  repintarVista()
  $('mcAlbEdit').showModal()
  if (cual === 'aspecto') $('mcAlbEditPestanias').querySelector('[aria-pressed="true"]').focus()
  else $('mcAlbEditNombre').focus()
  return true
}

