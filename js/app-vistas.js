// PANTALLAS CON UNA COSA GRANDE (tanda 1645, solo en la app). Retos, Buscar y Cruces enseñan
// primero lo que toca: el reto siguiente, la carta que buscas, el cambio que os cuadra. Se
// visten los nodos que ya pinta cada página; aquí solo se ordenan y se les pone un nombre.
import { icons } from './icons.js'

const NUMEROS = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis']
// Un vigía que mira una vez por fotograma, para no repetir con cada nodo que llega.
function vigilar(win, nodo, hacer, opciones = { childList: true, subtree: true }) {
  if (!nodo) return
  let toca = false
  const ob = new win.MutationObserver(() => {
    if (toca) return
    toca = true
    win.requestAnimationFrame(() => { toca = false; hacer() })
  })
  ob.observe(nodo, opciones)
  hacer()
}
const poner = (el, c, si) => { if (el.classList.contains(c) !== si) el.classList.toggle(c, si) }

// ── RETOS ── El que toca, en grande; los demás, en lista; los hechos, abajo y apagados.
// `quedan`: cuántos faltan. Puro, para las pruebas.
export function fraseDeRetos(quedan, total = 6) {
  if (quedan <= 0) return '¡Los seis, hechos!'
  if (quedan >= total) return 'Seis retos para hoy'
  return quedan === 1 ? 'Te queda uno' : `Te quedan ${NUMEROS[quedan] || quedan}`
}
export function montarRetos(win) {
  const doc = win.document
  const lista = doc.getElementById('rtLista')
  const cab = doc.querySelector('.rt-cabecera')
  if (!lista || !cab) return
  doc.documentElement.classList.add('app-retos')
  const frase = doc.createElement('div')
  frase.className = 'app-rt-frase'
  frase.innerHTML = '<b></b><span></span>'
  cab.prepend(frase)
  const escribir = (el, t) => { if (el.textContent !== t) el.textContent = t }
  const vestir = () => {
    const todos = [...lista.querySelectorAll('.rt-reto')]
    // `.hecho` lo lleva el renglón del estado, no la ficha (js/retos.js).
    const hecho = (r) => Boolean(r.querySelector('.rt-reto-estado.hecho'))
    const quedan = todos.filter((r) => !hecho(r))
    // El que dejaste a medias va antes que uno sin tocar.
    const aMedias = quedan.find((r) => /^A medias/.test(r.querySelector('.rt-reto-estado')?.textContent || ''))
    const primero = aMedias || quedan[0]
    for (const r of todos) { poner(r, 'app-hecho', hecho(r)); poner(r, 'app-siguiente', r === primero) }
    if (primero) primero.dataset.boton = aMedias ? 'Seguir' : 'Jugar'
    escribir(frase.querySelector('b'), fraseDeRetos(quedan.length, todos.length))
    const n = (s) => Number(doc.querySelector(`#rtDia ${s} b`)?.textContent.replace(/\D/g, '')) || 0
    const racha = n('.rt-fuego')
    const trozos = [n('.rt-xp') ? `${n('.rt-xp')} XP hoy` : '', racha ? `${racha} ${racha === 1 ? 'día seguido' : 'días seguidos'}` : ''].filter(Boolean)
    escribir(frase.querySelector('span'), trozos.join(' · ') || (quedan.length ? 'Nuevos cada medianoche' : 'Mañana hay seis nuevos'))
  }
  vigilar(win, lista, vestir, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], characterData: true })
  vigilar(win, doc.getElementById('rtDia'), vestir)
}

// ── BUSCAR ── La primera carta, en grande con su precio y «Añadir»; las demás, en una fila;
// lo que no son cartas, junto bajo «También».
export function montarBuscar(win) {
  const doc = win.document
  const caja = doc.getElementById('searchResults')
  if (!caja) return
  const vestir = () => {
    const cartas = [...caja.querySelectorAll('.bs-grupo')].find((g) => g.querySelector('.bs-mejor, .bs-rejilla'))
    const todo = Boolean(caja.querySelector('.bs-todo')) || Boolean(cartas)
    poner(caja, 'app-todo', todo && Boolean(caja.querySelector('.bs-grupo')) && !caja.querySelector('#bsVistos'))
    if (cartas && !caja.querySelector('.app-primera') && !cartas.querySelector('.bs-aviso')) {
      const a = cartas.querySelector('.bs-mejor') || cartas.querySelector('.bs-rejilla > .bs-baldosa')
      if (a) {
        a.classList.add('app-primera')
        const b = doc.createElement('button')
        b.type = 'button'
        b.className = 'app-primera-anadir'
        b.addEventListener('click', async () => {
          b.disabled = true
          const { abrirCartaDeEnlace } = await import('./ficha-rapida.js')
          const abierta = await abrirCartaDeEnlace(a.href, { luego: 'anadir' }).catch(() => false)
          b.disabled = false
          if (!abierta) win.location.assign(a.href)
        })
        const hueco = doc.createElement('div')
        hueco.className = 'app-primera-caja'
        // La foto pequeña de la fila se ve grande: la de buena calidad.
        const foto = a.querySelector('.bs-foto')
        if (foto?.src.endsWith('/low.webp')) foto.src = foto.src.replace('/low.webp', '/high.webp')
        // Nombre, dónde y precio, juntos al lado: la ficha y la fila los traen distintos.
        const datos = doc.createElement('span')
        datos.className = 'app-primera-datos'
        const [nombre, donde, precio] = ['.bs-baldosa-nombre, .bs-texto b', 'small', '.bs-precio'].map((s) => a.querySelector(s))
        const tit = doc.createElement('b')
        tit.textContent = nombre?.textContent || ''
        datos.append(...[tit, donde, precio].filter(Boolean))
        nombre?.remove()
        a.querySelector('.bs-texto')?.remove()
        a.append(datos)
        cartas.before(hueco)
        hueco.append(a, b)
        // «Lo más probable» se queda sin nada: fuera.
        if (!cartas.querySelector('a')) cartas.remove()
      }
    }
    // Lo que tienes lo dice la marca, que llega después.
    const caj = caja.querySelector('.app-primera-caja')
    if (caj) {
      const tengo = caj.querySelector('.mk-tengo, .mk-fila-tengo')
      const n = tengo ? Number(tengo.textContent.replace(/\D/g, '')) || 1 : 0
      const t = n ? `Tienes ${n} · Añadir` : 'Añadir'
      const b = caj.querySelector('.app-primera-anadir')
      if (b.textContent !== t) b.textContent = t
    }
    const otros = [...caja.querySelectorAll('.bs-grupo')].filter((g) => g !== cartas && g.querySelector('.bs-fila:not(.bs-cartas, .bs-japon)'))
    if (cartas && otros.length && !caja.querySelector('.app-tambien')) {
      otros[0].insertAdjacentHTML('beforebegin', '<p class="bs-seccion app-tambien" aria-hidden="true">También</p>')
    }
  }
  vigilar(win, caja, vestir)
}

// ── CRUCES ── La fila entera propone; el nombre lleva a su perfil y el sobre, a escribirle.
export function montarCruces(win) {
  const doc = win.document
  const panel = doc.getElementById('mcCambiosPanel')
  if (!panel) return
  panel.addEventListener('click', (e) => {
    const fila = e.target.closest('.mc-cruce-t')
    if (!fila || e.target.closest('button, .mc-cruce-cabeza a, input, label')) return
    const b = fila.querySelector('[data-proponer]')
    if (!b) return
    // En captura: si no, la foto abriría la ficha de la carta.
    e.preventDefault()
    e.stopPropagation()
    b.click()
  }, true)
  const flechas = () => {
    for (const s of panel.querySelectorAll('.mc-cruce-solo:not([data-app])')) {
      s.dataset.app = ''
      s.insertAdjacentHTML('beforeend', `<span class="app-cruce-ir" aria-hidden="true">${icons.chevronRight(20)}</span>`)
    }
  }
  vigilar(win, panel, flechas)
}
