import { icons } from '../icons.js'
import { escapeHtml } from '../html.js'
import { deducirIconos } from './arquetipos.js'
import { spriteDeCarta, atributosDeRespaldo } from './sprites-pokemon.js'

// El nombre de una lista sin catálogo: sus dos Pokémon, como en Mis partidas.
export function nombreDeLista(parsed) {
  return deducirIconos(parsed)
    .map((i) => i.nombre)
    .filter(Boolean)
    .join(' ')
}

const ventana = () => document.getElementById('torneoListaVentana')

// Se engancha una vez: la X, tocar fuera y Escape (este lo da el navegador).
export function montarVentanaLista() {
  const v = ventana()
  if (!v || v.dataset.montada) return
  v.dataset.montada = '1'
  const x = document.getElementById('torneoListaCerrar')
  if (x) {
    x.innerHTML = icons.x?.(18) || ''
    x.addEventListener('click', () => v.close())
  }
  // Tocar el fondo (el propio <dialog>, fuera de la caja) la cierra.
  v.addEventListener('click', (e) => {
    if (e.target === v) v.close()
  })
}

export function abrirVentanaLista() {
  const v = ventana()
  if (!v) return
  if (!v.open) v.showModal?.()
  // Sin lista, al cuadro de texto; con lista, se ve primero la lista.
  const texto = document.getElementById('decklistTexto')
  if (texto && !texto.value.trim() && !texto.readOnly) texto.focus({ preventScroll: true })
}

export function cerrarVentanaLista() {
  if (ventana()?.open) ventana().close()
}

export function pintarTuMazo(datos, pintar) {
  const caja = document.getElementById('torneoMazoCaja')
  if (!caja) return
  caja.classList.toggle('hidden', !datos?.visible)
  if (!datos?.visible) return
  const conCartas = Boolean(datos.parsed?.pokemon?.length)
  const nombre = conCartas ? nombreDeLista(datos.parsed) : ''
  const urls = conCartas ? deducirIconos(datos.parsed).map((i) => spriteDeCarta(i.nombre)).filter(Boolean) : []
  const dibujo = urls.length
    ? `<span class="torneo-mazo-sprites" aria-hidden="true">${urls.map((u) => `<img src="${escapeHtml(u)}" alt="" width="56" height="56" loading="lazy"${atributosDeRespaldo(u)} />`).join('')}</span>`
    : `<span class="torneo-mazo-sprites vacio" aria-hidden="true">${icons.cards?.(26) || ''}</span>`
  pintar(
    caja,
    `${dibujo}
    <span class="torneo-mazo-texto"><b>${escapeHtml(nombre || (conCartas ? 'Tu lista' : 'Sin lista'))}</b><span>${escapeHtml(datos.sub || '')}</span></span>
    <button type="button" class="${conCartas ? 'link-btn' : 'btn-primary'} torneo-mazo-boton" data-abrir-lista>${escapeHtml(datos.boton || 'Ver')}</button>`
  )
}

export function engancharAbrirLista() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-abrir-lista]')) abrirVentanaLista()
  })
}
