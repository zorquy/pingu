// EL MODO EVENTO, EN LA APP (tanda 1656). Lo que se hace en una feria es enseñar el código, y
// compartía pantalla con filtros, botones y la lista. Aquí es la pantalla entera, con el brillo
// arriba y sin apagarse; lo que buscas y lo que das, a un toque. El código y las cuentas son los
// que ya pinta js/evento.js.
import { icons } from './icons.js'
import { vigilar } from './app-vistas.js'
import { brillo } from './app-codigo.js'

const QR = (t) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20v.01M20 17v4h-3"/></svg>`

export function montarEvento(win) {
  const doc = win.document
  const raiz = doc.documentElement
  const $ = (id) => doc.getElementById(id)
  const pase = $('eventoQr')
  if (!pase) return
  raiz.classList.add('app-evento')
  const capa = doc.createElement('section')
  capa.className = 'app-ev'
  capa.setAttribute('aria-label', 'Tu código')
  capa.innerHTML = `<header><button type="button" data-ev="salir" aria-label="Salir del modo evento">${icons.x(22)}</button><button type="button" data-ev="compartir" aria-label="Compartir mi enlace">${icons.share(20)}</button></header>
    <div class="app-ev-medio"></div>
    <footer><button type="button" data-ev="busco"><b></b><span>busco</span></button><button type="button" data-ev="doy"><b></b><span>doy</span></button></footer>`
  doc.body.append(capa)
  const volver = doc.createElement('button')
  volver.type = 'button'
  volver.className = 'app-ev-volver'
  volver.innerHTML = `${QR(20)}Mi código`
  doc.body.append(volver)

  let nombre = ''
  vigilar(win, pase, () => {
    const qr = pase.querySelector('.evento-pase-qr')
    if (!qr) return
    nombre = pase.querySelector('.evento-pase-quien strong')?.textContent || ''
    const medio = capa.querySelector('.app-ev-medio')
    const av = pase.querySelector('.evento-pase-av').cloneNode(true)
    const h = doc.createElement('h2')
    h.textContent = nombre
    const lema = doc.createElement('p')
    lema.textContent = pase.querySelector('.evento-pase-lema')?.textContent || ''
    medio.replaceChildren(av, h, qr.cloneNode(true), lema)
    const n = [...pase.querySelectorAll('.evento-pase-cifras b')].map((b) => b.textContent)
    capa.querySelectorAll('footer b').forEach((b, i) => { b.textContent = n[i] ?? '0' })
  })

  const alCodigo = (si) => { raiz.classList.toggle('app-ev-lista', !si); if (si) win.scrollTo(0, 0) }
  capa.addEventListener('click', (e) => {
    const que = e.target.closest('[data-ev]')?.dataset.ev
    if (que === 'salir') { if (win.history.length > 1) win.history.back(); else win.location.assign('/mi-coleccion') }
    if (que === 'compartir') void win.navigator.share?.({ title: `Las cartas de ${nombre}`, url: pase.dataset.enlace })?.catch(() => {})
    if (que === 'busco' || que === 'doy') { doc.querySelector(`.evento-pestanas [data-lista="${que}"]`)?.click(); alCodigo(false) }
  })
  volver.addEventListener('click', () => alCodigo(true))

  // El brillo sigue a la capa: al ir a la lista, a otra sección o salir, vuelve a como estaba.
  new win.IntersectionObserver((v) => brillo(v[v.length - 1].isIntersecting, win)).observe(capa)
  win.addEventListener('pagehide', () => brillo(false, win))
  doc.addEventListener('visibilitychange', () => brillo(!doc.hidden && !raiz.classList.contains('app-ev-lista'), win))
}
