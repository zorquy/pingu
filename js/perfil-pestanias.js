
import { icons } from './icons.js'

const CONTENEDOR = 'profileTabs'

// LAS CUATRO PARTES (1562, PINGU eligió la 1 de «Perfil desde cero»: «todo lo que
// tenemos lo podemos hacer en esas 4 pestañas… colección, aprende, jugar y
// comunidad»). Las pestañas que se ven son las cuatro partes de la web; las de
// antes siguen en el HTML, escondidas (`.pest-vieja`), porque son las que dicen
// si una cosa tiene algo (`pestaniaLista`) y cuántas (`contarPestania`). Abrir
// una parte abre todos sus paneles, uno debajo de otro, con su cabecera
// (`[data-grupo-cab]`: sus cifras). Una parte sin nada no sale.
export const GRUPOS = { coleccion: ['vitrina', 'cambios'], aprender: ['guides', 'logros'], jugar: ['torneos'], comunidad: ['conpokedoc', 'foro'] }
const grupoDe = (n) => (n in GRUPOS ? n : Object.keys(GRUPOS).find((g) => GRUPOS[g].includes(n)) || null)

const ALIAS = { about: 'logros', medallas: 'logros', resumen: 'coleccion', actividad: null, wall: null, muro: null }

const cuentas = {}
let laHaTocado = false
let alAbrir = null
let propia = false
let conCartas = false

const botones = () => [...document.querySelectorAll(`#${CONTENEDOR} .tab-btn[data-ptab]`)]
const grupos = () => [...document.querySelectorAll(`#${CONTENEDOR} .tab-btn[data-pgrupo]`)]
const botonDe = (nombre) => botones().find((b) => b.dataset.ptab === nombre)
const grupoBtn = (g) => grupos().find((b) => b.dataset.pgrupo === g)
// /evento/<usuario> (1029) pide Cambios sin decirlo en la consulta.
const pedidaEnDireccion = () => new URLSearchParams(location.search).get('ver') || window.location.hash.replace('#', '') || (/^\/evento\//.test(location.pathname) ? 'cambios' : '')
const nombreReal = (nombre) => (nombre in ALIAS ? ALIAS[nombre] : nombre)
// Una parte se ve si alguno de sus paneles se ve (los de la tuya, siempre).
const vivos = (g) => GRUPOS[g].filter((n) => botonDe(n) && !botonDe(n).hidden)

function refrescarGrupos() {
  for (const b of grupos()) b.hidden = !vivos(b.dataset.pgrupo).length
}

export function abrirPestania(nombre) {
  const g = grupoDe(nombreReal(nombre))
  if (!g) return false
  const btn = grupoBtn(g)
  if (!btn || btn.hidden) return false
  for (const b of grupos()) {
    b.classList.toggle('active', b === btn)
    b.setAttribute('aria-selected', String(b === btn))
  }
  const dentro = vivos(g)
  for (const b of botones()) b.classList.toggle('active', dentro.includes(b.dataset.ptab))
  for (const p of document.querySelectorAll('.tab-panel[id^="ptab-"]')) p.classList.toggle('active', dentro.includes(p.id.slice(5)))
  for (const p of document.querySelectorAll('.tab-panel[data-grupo-cab]')) p.classList.toggle('active', p.dataset.grupoCab === g)
  for (const n of dentro) alAbrir?.(n)
  // Si piden una de dentro (?ver=conpokedoc desde Creadores, 1584), esa.
  if (g === 'comunidad') verEnComunidad(GRUPOS.comunidad.includes(nombreReal(nombre)) ? nombreReal(nombre) : undefined)
  return true
}

// COMUNIDAD SIN BAJAR (1567, PINGU: «tienes que scrollear hasta abajo para
// llegar a lo del foro»): sus cifras «con PokeDoc» y «en el foro» son botones,
// y debajo se ve una de las dos cosas. Empieza por «con PokeDoc» si la hay.
// «Con PokeDoc» suele llegar DESPUÉS que el foro (1584, PINGU: desde Creadores se
// abría «en el foro»): mientras la persona no elija, manda el orden, no lo
// primero que llegó.
let enComunidad = null
let comElegida = false
function verEnComunidad(que) {
  const hay = (n) => Boolean(botonDe(n) && !botonDe(n).hidden && document.getElementById(`ptab-${n}`))
  const opciones = ['conpokedoc', 'foro'].filter(hay)
  const cual = opciones.includes(que) ? que : comElegida && opciones.includes(enComunidad) ? enComunidad : opciones[0]
  if (!cual) return
  enComunidad = cual
  for (const n of ['conpokedoc', 'foro']) document.getElementById(`ptab-${n}`)?.classList.toggle('com-fuera', opciones.length > 1 && n !== cual)
  for (const b of document.querySelectorAll('[data-com-ver]')) b.setAttribute('aria-pressed', String(opciones.length > 1 && b.dataset.comVer === cual))
}

export function contarPestania(nombre, n) {
  cuentas[nombre] = n
  for (const c of document.querySelectorAll(`[data-cifra-de="${nombre}"] b`)) c.textContent = (Number(n) || 0).toLocaleString('es-ES')
  const btn = botonDe(nombre)
  if (!btn) return
  btn.querySelector('.pest-cuenta')?.remove()
  if (!n) return
  const chapa = document.createElement('span')
  chapa.className = 'pest-cuenta'
  chapa.textContent = n > 99 ? '99+' : String(n)
  btn.appendChild(chapa)
}

export function vitrinaLista({ visible, conCartas: hay }) {
  const btn = botonDe('vitrina')
  if (!btn) return
  btn.hidden = !visible
  conCartas = Boolean(hay)
  // Lo de Cambios espera a la vitrina, que va encima: si sale antes, la vitrina
  // al llegar lo empuja (un salto, 1526).
  document.querySelector('.perfil-cuerpo')?.classList.add('vitrina-lista')
  refrescarGrupos()
  abrirLaQueTengaAlgo({ aunqueVacia: true })
}

export function pestaniaLista(nombre, visible) {
  const btn = botonDe(nombre)
  if (!btn) return
  btn.hidden = !visible
  refrescarGrupos()
  const pedida = grupoDe(nombreReal(pedidaEnDireccion()))
  const activa = grupos().find((b) => b.classList.contains('active'))?.dataset.pgrupo
  // Si cambia lo que se ve de la parte abierta, se vuelve a abrir (sus paneles).
  if (activa && activa === grupoDe(nombre)) abrirPestania(activa)
  else if (visible && pedida === grupoDe(nombre) && !laHaTocado) abrirPestania(nombre)
  if (!visible) abrirLaQueTengaAlgo({ aunqueVacia: true })
}

// Por cuál se abre (1562, PINGU eligió «la que tenga más»): la tuya, por
// Colección; la de otra persona, por la parte en la que más tenga.
const PESO = (g) => (g === 'coleccion' ? (conCartas ? 1000 : 0) : 0) + GRUPOS[g].reduce((a, n) => a + (Number(cuentas[n]) || 0), 0)
export function abrirLaQueTengaAlgo({ aunqueVacia = false } = {}) {
  if (laHaTocado || nombreReal(pedidaEnDireccion())) return
  const activa = grupos().find((b) => b.classList.contains('active') && !b.hidden)
  const visibles = grupos().filter((b) => !b.hidden).map((b) => b.dataset.pgrupo)
  if (!visibles.length) return
  if (propia) {
    if (!activa) abrirPestania(visibles[0])
    return
  }
  const mejor = [...visibles].sort((a, b) => PESO(b) - PESO(a))[0]
  if (PESO(mejor) > 0 || aunqueVacia || !activa) {
    if (activa?.dataset.pgrupo !== mejor) abrirPestania(mejor)
  }
}

const ICONO_DE_PESTANIA = { resumen: 'home', conpokedoc: 'sparkles', vitrina: 'cards', cambios: 'arrowLeftRight', guides: 'bookOpen', foro: 'messageSquare', torneos: 'trophy', logros: 'star', coleccion: 'cards', aprender: 'bookOpen', jugar: 'trophy', comunidad: 'messageSquare' }
export function ponerIconos(raiz = document) {
  for (const btn of raiz.querySelectorAll('[data-ptab], [data-pgrupo]')) {
    const ic = icons[ICONO_DE_PESTANIA[btn.dataset.ptab || btn.dataset.pgrupo]]
    if (ic && !btn.querySelector('.pest-ic')) btn.insertAdjacentHTML('afterbegin', `<span class="pest-ic" aria-hidden="true">${ic(15)}</span>`)
  }
}

export function montarPestanias({ alAbrir: cb, propia: esMia = false } = {}) {
  const caja = document.getElementById(CONTENEDOR)
  if (!caja) return
  ponerIconos(caja)
  alAbrir = cb
  propia = esMia
  for (const btn of [...botones(), ...grupos()]) {
    btn.addEventListener('click', (e) => {
      const cual = btn.dataset.pgrupo || btn.dataset.ptab
      if (e.isTrusted) laHaTocado = true
      abrirPestania(cual)
      if (e.isTrusted) {
        const url = new URL(location.href)
        url.searchParams.set('ver', grupoDe(cual) || cual)
        url.hash = ''
        history.replaceState(null, '', url)
      }
    })
  }
  for (const b of document.querySelectorAll('[data-com-ver]')) b.addEventListener('click', () => { comElegida = true; verEnComunidad(b.dataset.comVer) })
  refrescarGrupos()
  abrirLaDelHash()
}

// Sin «Más» (1562): cuatro partes caben siempre. Se queda por si alguien la llama.
export function repartirPestanias() {}

export function abrirLaDelHash() {
  const nombre = nombreReal(pedidaEnDireccion())
  if (nombre) abrirPestania(nombre)
}
