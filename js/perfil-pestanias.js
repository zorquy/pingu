
import { icons } from './icons.js'

const CONTENEDOR = 'profileTabs'

const ALIAS = { about: 'logros', medallas: 'logros', coleccion: 'vitrina', actividad: null, wall: null, muro: null }

const ORDEN = ['cambios', 'guides', 'foro', 'torneos', 'logros']

const cuentas = {}
let laHaTocado = false
let alAbrir = null
let propia = false

const botones = () => [...document.querySelectorAll(`#${CONTENEDOR} .tab-btn`)]
const hayResumen = () => botones().some((b) => b.dataset.ptab === 'resumen')
const botonDe = (nombre) => botones().find((b) => b.dataset.ptab === nombre)
// /evento/<usuario> (1029) pide Cambios sin decirlo en la consulta.
const pedidaEnDireccion = () => new URLSearchParams(location.search).get('ver') || window.location.hash.replace('#', '') || (/^\/evento\//.test(location.pathname) ? 'cambios' : '')
const nombreReal = (nombre) => (nombre in ALIAS ? ALIAS[nombre] : nombre)

export function abrirPestania(nombre) {
  const n = nombreReal(nombre)
  if (!n) return false
  const btn = botonDe(n)
  if (!btn || btn.hidden) return false
  for (const b of botones()) {
    b.classList.toggle('active', b === btn)
    b.setAttribute('aria-selected', String(b === btn))
  }
  for (const p of document.querySelectorAll('.tab-panel[id^="ptab-"]')) p.classList.toggle('active', p.id === `ptab-${n}`)
  alAbrir?.(n)
  return true
}

export function contarPestania(nombre, n) {
  cuentas[nombre] = n
  const btn = botonDe(nombre)
  if (!btn) return
  btn.querySelector('.pest-cuenta')?.remove()
  if (!n) return
  const chapa = document.createElement('span')
  chapa.className = 'pest-cuenta'
  chapa.textContent = n > 99 ? '99+' : String(n)
  btn.appendChild(chapa)
}

export function vitrinaLista({ visible, conCartas }) {
  const btn = botonDe('vitrina')
  if (!btn) return
  btn.hidden = !visible
  if (!visible && btn.classList.contains('active')) abrirLaQueTengaAlgo({ aunqueVacia: true })
  const pedida = nombreReal(pedidaEnDireccion())
  if (visible && !laHaTocado && (pedida === 'vitrina' || (!pedida && !hayResumen() && (conCartas || propia)))) abrirPestania('vitrina')
}

export function pestaniaLista(nombre, visible) {
  const btn = botonDe(nombre)
  if (!btn) return
  btn.hidden = !visible
  if (!visible && btn.classList.contains('active')) abrirLaQueTengaAlgo({ aunqueVacia: true })
  const pedida = nombreReal(pedidaEnDireccion())
  if (visible && pedida === nombre && !btn.classList.contains('active')) abrirPestania(nombre)
}

export function abrirLaQueTengaAlgo({ aunqueVacia = false } = {}) {
  if (laHaTocado || nombreReal(pedidaEnDireccion())) return
  // Con «Resumen» (1271) se queda en él; si la que estaba abierta se va, a él.
  if (hayResumen()) {
    if (!botones().some((b) => b.classList.contains('active') && !b.hidden)) abrirPestania('resumen')
    return
  }
  const vitrina = botonDe('vitrina')
  if (vitrina && !vitrina.hidden && vitrina.classList.contains('active')) return
  const conAlgo = ORDEN.find((n) => cuentas[n] > 0 && botonDe(n))
  if (conAlgo) abrirPestania(conAlgo)
  else if (aunqueVacia) abrirPestania(ORDEN.find((n) => botonDe(n)))
}

const ICONO_DE_PESTANIA = { resumen: 'home', vitrina: 'cards', cambios: 'arrowLeftRight', guides: 'bookOpen', foro: 'messageSquare', torneos: 'trophy', logros: 'star' }
export function ponerIconos(raiz = document) {
  for (const btn of raiz.querySelectorAll('[data-ptab]')) {
    const ic = icons[ICONO_DE_PESTANIA[btn.dataset.ptab]]
    if (ic && !btn.querySelector('.pest-ic')) btn.insertAdjacentHTML('afterbegin', `<span class="pest-ic" aria-hidden="true">${ic(15)}</span>`)
  }
}

export function montarPestanias({ alAbrir: cb, propia: esMia = false } = {}) {
  const caja = document.getElementById(CONTENEDOR)
  if (!caja) return
  ponerIconos(caja)
  alAbrir = cb
  propia = esMia
  for (const btn of botones()) {
    btn.addEventListener('click', (e) => {
      if (e.isTrusted) laHaTocado = true
      abrirPestania(btn.dataset.ptab)
      if (e.isTrusted) {
        const url = new URL(location.href)
        url.searchParams.set('ver', btn.dataset.ptab)
        url.hash = ''
        history.replaceState(null, '', url)
      }
    })
  }
  abrirLaDelHash()
}

export function abrirLaDelHash() {
  const nombre = nombreReal(pedidaEnDireccion())
  if (nombre && nombre !== 'vitrina') abrirPestania(nombre)
}
