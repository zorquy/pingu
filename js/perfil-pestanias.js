
import { icons } from './icons.js'

const CONTENEDOR = 'profileTabs'

const ALIAS = { about: 'logros', medallas: 'logros', coleccion: 'vitrina', actividad: null, wall: null, muro: null }

const ORDEN = ['cambios', 'guides', 'foro', 'torneos', 'logros']

const cuentas = {}
let laHaTocado = false
let alAbrir = null
let propia = false

const botones = () => [...document.querySelectorAll(`#${CONTENEDOR} .tab-btn:not(.pest-mas)`)]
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
  marcarMas()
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
  if (btn.classList.contains('en-mas')) repartirPestanias()
}

export function vitrinaLista({ visible, conCartas }) {
  const btn = botonDe('vitrina')
  if (!btn) return
  btn.hidden = !visible
  repartirPestanias()
  if (!visible && btn.classList.contains('active')) abrirLaQueTengaAlgo({ aunqueVacia: true })
  const pedida = nombreReal(pedidaEnDireccion())
  if (visible && !laHaTocado && (pedida === 'vitrina' || (!pedida && !hayResumen() && (conCartas || propia)))) abrirPestania('vitrina')
}

export function pestaniaLista(nombre, visible) {
  const btn = botonDe(nombre)
  if (!btn) return
  btn.hidden = !visible
  repartirPestanias()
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

const ICONO_DE_PESTANIA = { resumen: 'home', conpokedoc: 'sparkles', vitrina: 'cards', cambios: 'arrowLeftRight', guides: 'bookOpen', foro: 'messageSquare', torneos: 'trophy', logros: 'star' }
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
  repartirPestanias()
  matchMedia(MOVIL).addEventListener?.('change', () => repartirPestanias())
}

// En el móvil caben cinco (1555, PINGU: «el menú… se corta»): si hay más, las
// de menos uso van en «Más», una hoja pequeña debajo. El botón de verdad de
// cada pestaña no se duplica: «Más» lo pulsa.
const MOVIL = '(max-width: 599px)'
const PRIORIDAD = ['resumen', 'conpokedoc', 'vitrina', 'cambios', 'torneos', 'logros', 'guides', 'foro']
const peso = (b) => {
  const i = PRIORIDAD.indexOf(b.dataset.ptab)
  return i < 0 ? PRIORIDAD.length : i
}
export function repartirPestanias() {
  const caja = document.getElementById(CONTENEDOR)
  if (!caja) return
  let mas = caja.querySelector('.pest-mas')
  for (const b of botones()) b.classList.remove('en-mas')
  const vis = botones().filter((b) => !b.hidden)
  if (!matchMedia(MOVIL).matches || vis.length <= 5) {
    if (mas) mas.hidden = true
    caja.querySelector('.pest-mas-menu')?.setAttribute('hidden', '')
    return
  }
  const fuera = [...vis].sort((a, b) => peso(a) - peso(b)).slice(4)
  for (const b of fuera) b.classList.add('en-mas')
  if (!mas) {
    caja.insertAdjacentHTML('beforeend', `<button type="button" class="tab-btn pest-mas" aria-haspopup="menu" aria-expanded="false"><span class="pest-ic" aria-hidden="true">${icons.moreHorizontal(15)}</span>Más</button><div class="pest-mas-menu" role="menu" hidden></div>`)
    mas = caja.querySelector('.pest-mas')
    const menu = caja.querySelector('.pest-mas-menu')
    const cerrar = () => {
      menu.hidden = true
      mas.setAttribute('aria-expanded', 'false')
    }
    mas.addEventListener('click', () => {
      menu.hidden = !menu.hidden
      mas.setAttribute('aria-expanded', String(!menu.hidden))
    })
    menu.addEventListener('click', (e) => {
      const ir = e.target.closest('[data-pest-ir]')
      if (!ir) return
      cerrar()
      botonDe(ir.dataset.pestIr)?.click()
    })
    document.addEventListener('click', (e) => {
      if (!menu.hidden && !e.target.closest('.pest-mas, .pest-mas-menu')) cerrar()
    })
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        cerrar()
        mas.focus()
      }
    })
  }
  mas.hidden = false
  caja.querySelector('.pest-mas-menu').innerHTML = fuera.map((b) => `<button type="button" role="menuitem" data-pest-ir="${b.dataset.ptab}">${b.innerHTML}</button>`).join('')
  marcarMas()
}
function marcarMas() {
  const mas = document.querySelector(`#${CONTENEDOR} .pest-mas`)
  if (mas) mas.classList.toggle('active', botones().some((b) => b.classList.contains('en-mas') && b.classList.contains('active')))
}

export function abrirLaDelHash() {
  const nombre = nombreReal(pedidaEnDireccion())
  if (nombre && nombre !== 'vitrina') abrirPestania(nombre)
}
