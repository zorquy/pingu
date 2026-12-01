// LO NUEVO DESDE TU ÚLTIMA VISITA (tanda 1510, A de «Lo nuevo, marcado»).
// PINGU: «cuando tengo la notificación y entro, no me marca que es nuevo… en
// general las notificaciones del menú, cuando entras, no te dicen qué es lo
// nuevo en toda la web». Desde la 1142 un aviso se da por leído al abrir la
// página a la que apunta, y su número se iba sin decir por qué. Ahora lo que
// se lee así sale un momento en una franja arriba: una línea por aviso, con
// «Ver» si su enlace lleva ancla (te baja hasta eso y lo ilumina), y
// «Entendido» para quitarla.
//
// Una pieza para toda la web: la pide notifications.js por `import()` solo
// cuando hay algo que enseñar (la portada no la baja). Va en el primer
// `[data-lo-nuevo-sitio]` de la página (Cruces pone uno; como su panel se
// repinta entero, avisa con `pd-lo-nuevo-sitio` y la franja vuelve) o, si no
// hay, arriba del `main`.
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { hojaInyectada } from './hoja.js'
import { entraEnLoNuevo } from './numeros-seccion.js'

// El ancla del enlace de un aviso (`/mi-coleccion?ver=cambios#cruce-<id>` →
// `cruce-<id>`), o ''.
export function anclaDe(link) {
  const i = String(link || '').indexOf('#')
  if (i < 0) return ''
  try { return decodeURIComponent(link.slice(i + 1)) } catch { return link.slice(i + 1) }
}

// El texto de una línea: el título y, si lo hay, lo que dice («@iker da una
// carta que buscas: Umbreon VMAX»), con el @nombre de delante en negrita.
// Devuelve HTML ya escapado.
export function lineaHtml(a) {
  const titulo = String(a?.title || '').trim()
  const cuerpo = String(a?.body || '').trim()
  const largo = cuerpo.length > 90 ? `${cuerpo.slice(0, 89)}…` : cuerpo
  const t = escapeHtml(titulo).replace(/^@[\w.-]+/, (m) => `<b>${m}</b>`)
  return largo ? `${t}: ${escapeHtml(largo)}` : t
}

// La franja y una línea, puras (la Guía de estilo de /admin las pinta igual).
export const franjaHtml = (filas = '') => `<div class="lo-nuevo-cab">${icons.bell(16)}<h2>Lo nuevo desde tu última visita</h2><button type="button" class="lo-nuevo-vale" data-lo-nuevo-vale>Entendido</button></div><ul class="lo-nuevo-lista">${filas}</ul>`
export function filaHtml(a) {
  const ancla = anclaDe(a?.link)
  return `<li><i class="lo-nuevo-punto" aria-hidden="true"></i><span class="lo-nuevo-texto">${lineaHtml(a)}</span>${ancla ? `<button type="button" class="lo-nuevo-ver" data-lo-nuevo-ir="${escapeHtml(ancla)}">Ver</button>` : ''}</li>`
}

let caja = null
const vistos = new Set()

function colocar() {
  if (!caja) return
  const sitio = [...document.querySelectorAll('[data-lo-nuevo-sitio]')].find((s) => s.isConnected)
  if (sitio) {
    if (caja.parentElement !== sitio) sitio.append(caja)
    return
  }
  if (caja.isConnected) return
  const main = document.querySelector('main')
  ;(main || document.body).prepend(caja)
}

const seVe = (el) => Boolean(el?.isConnected && el.getClientRects().length)
const buscar = (ancla) => document.getElementById(ancla) || document.querySelector(`[data-ancla="${CSS.escape(ancla)}"]`)

function iluminar(el) {
  if (el.tagName === 'DETAILS') el.open = true
  const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ block: 'center', behavior: quieto ? 'auto' : 'smooth' })
  el.classList.remove('lo-nuevo-luz')
  void el.offsetWidth
  el.classList.add('lo-nuevo-luz')
  setTimeout(() => el.classList.remove('lo-nuevo-luz'), 2600)
}

// «Ver»: si está a la vista, se va a él. Si no (otra pestaña, un filtro que
// lo esconde), se pone el ancla en la dirección: la página sabe abrir lo suyo
// (`#oferta-` abre «En curso», `#cruce-` vuelve a Todos) y se busca después.
function ir(ancla) {
  const el = buscar(ancla)
  if (seVe(el)) return iluminar(el)
  if (location.hash.slice(1) === ancla) history.replaceState(history.state, '', location.pathname + location.search)
  location.hash = ancla
  let intentos = 0
  const otraVez = () => {
    const x = buscar(ancla)
    if (seVe(x)) return iluminar(x)
    if (++intentos < 10) setTimeout(otraVez, 150)
  }
  setTimeout(otraVez, 150)
}

function crear() {
  caja = document.createElement('section')
  caja.className = 'lo-nuevo'
  caja.setAttribute('aria-label', 'Lo nuevo desde tu última visita')
  caja.innerHTML = franjaHtml()
  caja.addEventListener('click', (e) => {
    if (e.target.closest('[data-lo-nuevo-vale]')) {
      caja.remove()
      caja = null
      return
    }
    const ver = e.target.closest('[data-lo-nuevo-ir]')
    if (ver) ir(ver.dataset.loNuevoIr)
  })
}

export function ensenarLoNuevo(avisos = []) {
  const nuevos = (avisos || []).filter((a) => entraEnLoNuevo(a) && !vistos.has(a.id))
  if (!nuevos.length) return
  for (const a of nuevos) vistos.add(a.id)
  hojaInyectada('css/lo-nuevo.css').catch(() => {})
  if (!caja) crear()
  const lista = caja.querySelector('.lo-nuevo-lista')
  // Lo más nuevo arriba, como la campana.
  lista.insertAdjacentHTML('afterbegin', nuevos.map(filaHtml).join(''))
  colocar()
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('pd-lo-nuevo-sitio', colocar)
