// LOS AVISOS DE QUE HAY APP (tanda 1741): cerrar la tira, el QR del ordenador y su
// tarjeta. Solo se baja si están encendidos (generar-tiendas.mjs); el porqué, en SCHEMA 1741.
import { enlacesDeLaPagina, enlaceAbrir, botonDeTienda, botonesDeTiendas } from './tiendas-app.js'
import { icons } from './icons.js'

const leer = (k, a = localStorage) => { try { return a.getItem(k) } catch { return null } }
const poner = (k, v, a = localStorage) => { try { a.setItem(k, v) } catch {} }
const QR = 'https://pokedoc.es/app'
const elQR = (tam) => import('./qr.js').then((m) => m.svgQR(QR, { tam }))

// «veces:cuándo»: lo lee la línea de la cabecera de cada página.
export const cerradaOtraVez = (antes, ahora = Date.now()) => `${(Number(String(antes || '').split(':')[0]) || 0) + 1}:${ahora}`

function montarTira(tienda) {
  const raiz = document.documentElement, tira = document.getElementById('tiraApp')
  if (!tira) return
  const abrir = tira.querySelector('#tiraAppAbrir')
  if (raiz.dataset.movil === 'android') {
    abrir.href = enlaceAbrir(location, tienda.android)
    // Chrome dice si la app está en el móvil; se guarda para acertar desde el principio la próxima vez.
    navigator.getInstalledRelatedApps?.().then((l) => {
      const esta = l.some((x) => x.platform === 'play')
      raiz.classList.toggle('app-puesta', esta)
      try { esta ? localStorage.setItem('pd-app-puesta', '1') : localStorage.removeItem('pd-app-puesta') } catch {}
    }).catch(() => {})
  }
  if (!raiz.classList.contains('con-tira')) return
  // Lo que va fijo arriba (volver y compartir de una carta) baja lo que se vea de la tira.
  const alto = tira.offsetHeight
  let antes = alto
  const seguir = () => { const v = Math.max(0, alto - scrollY); if (v !== antes) raiz.style.setProperty('--tira', `${(antes = v)}px`) }
  addEventListener('scroll', seguir, { passive: true })
  seguir()
  tira.querySelector('#tiraAppNo').addEventListener('click', () => {
    poner('pd-tira-app', cerradaOtraVez(leer('pd-tira-app')))
    removeEventListener('scroll', seguir)
    raiz.classList.remove('con-tira')
    raiz.style.removeProperty('--tira')
  })
}

function montarBoton(tiendas) {
  const boton = document.getElementById('navApp'), caja = boton.parentElement
  let pop = null
  const cerrar = (foco) => { if (!pop || pop.hidden) return; pop.hidden = true; boton.setAttribute('aria-expanded', 'false'); if (foco) boton.focus() }
  boton.addEventListener('click', async () => {
    if (pop && !pop.hidden) return cerrar()
    if (!pop) {
      pop = Object.assign(document.createElement('div'), { id: 'navAppPop', className: 'nav-app-pop' })
      pop.setAttribute('role', 'dialog')
      pop.setAttribute('aria-label', 'La app de PokeDoc')
      pop.innerHTML = `<span class="app-qr">${await elQR(148)}</span><b>PokeDoc en tu móvil</b><p>Apunta con la cámara para descargarla. Es gratis.</p>${botonesDeTiendas(tiendas)}`
      caja.appendChild(pop)
    }
    pop.hidden = false
    boton.setAttribute('aria-expanded', 'true')
  })
  document.addEventListener('click', (e) => { if (!caja.contains(e.target)) cerrar() })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(true) })
}

// La tarjeta del ordenador: en la segunda página que abres, y una sola vez en la vida.
async function montarEsquina() {
  const va = leer('pd-app-pc')
  if (va === 'x') return
  if (va !== '1') return poner('pd-app-pc', '1')
  const qr = await elQR(84)
  poner('pd-app-pc', 'x')
  const t = Object.assign(document.createElement('aside'), { className: 'app-esquina' })
  t.setAttribute('aria-label', 'La app de PokeDoc')
  t.innerHTML = `<span class="app-qr">${qr}</span><div><b>PokeDoc ya está en tu móvil</b><p>Apunta con la cámara y descárgala gratis.</p></div><button type="button" class="tira-app-no" aria-label="Cerrar">${icons.x(18)}</button>`
  t.querySelector('button').addEventListener('click', () => t.remove())
  document.body.appendChild(t)
}

// Quien guardó la web en su pantalla de inicio: se le dice una vez que ya hay app.
function montarParaLaGuardada(tiendas) {
  if (leer('pd-app-real')) return
  poner('pd-app-real', '1')
  const cual = /iPhone|iPod/.test(navigator.userAgent) ? 'ios' : 'android'
  const t = Object.assign(document.createElement('div'), { className: 'bm-instalar bm-instalar-tarjeta app-real' })
  t.setAttribute('role', 'region')
  t.setAttribute('aria-label', 'La app de PokeDoc')
  t.innerHTML = `<div class="bm-instalar-texto"><b>PokeDoc ya tiene su app</b><span>Descárgala y quita este icono.</span></div>${botonDeTienda(cual, tiendas[cual])}<button type="button" class="tira-app-no" aria-label="Ahora no">${icons.x(18)}</button>`
  t.querySelector('button').addEventListener('click', () => t.remove())
  document.body.appendChild(t)
}

export function montarAvisosDeLaApp() {
  const tiendas = enlacesDeLaPagina(), raiz = document.documentElement
  if (!tiendas || raiz.classList.contains('en-app')) return
  montarBoton(tiendas)
  montarTira(tiendas)
  if (!document.getElementById('tiraApp')) return // se juega o se escribe: nada que salte
  const movil = matchMedia('(max-width: 900px)').matches, guardada = matchMedia('(display-mode: standalone)').matches || navigator.standalone
  if (movil && guardada) montarParaLaGuardada(tiendas)
  else if (!movil && !guardada) montarEsquina().catch(() => {})
}
