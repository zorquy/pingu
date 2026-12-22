// EL CANDADO (tanda 1635): con la huella, la cara o el código del móvil para ver lo que vale
// tu colección. Quien pregunta es el sistema (PokeDocPlugin.autenticar): PokeDoc solo sabe
// sí o no. Se pone en Ajustes; dura lo que la app abierta y se vuelve a echar a los dos
// minutos de tenerla en segundo plano. No es cifrado: es para que nadie mire por encima.
import { icons } from './icons.js'

export const LLAVE = 'pd-app-cerrojo'
const RATO = 2 * 60 * 1000
const pd = (win) => win.Capacitor?.Plugins?.PokeDoc
export const sePuede = (win = window) => (pd(win)?.puedeAutenticar?.() || Promise.resolve({})).then((r) => Boolean(r?.puede)).catch(() => false)
export const pedir = (titulo, win = window) => pd(win).autenticar({ titulo }).then(() => true, () => false)

export function montarCerrojoDelMarco(marco, win = window) {
  const c = (marco.cerrojo ||= { puesto: false, abierto: false })
  const avisar = () => {
    for (const p of marco.pestanas.values()) for (const t of [...p.raices.values(), ...p.pila]) {
      try {
        t.f.contentDocument.documentElement.classList.toggle('app-cerrada', c.puesto && !c.abierto)
        t.f.contentWindow.dispatchEvent(new t.f.contentWindow.Event('pd-cerrojo'))
      } catch {}
    }
  }
  let preguntando = null
  c.abrir = () => (preguntando ||= pedir('Ver tu colección', win).then((bien) => {
    preguntando = null
    if (bien) { c.abierto = true; avisar() }
    return bien
  }))
  c.poner = (si) => {
    c.puesto = si
    c.abierto = true
    try { if (si) win.localStorage.setItem(LLAVE, '1'); else win.localStorage.removeItem(LLAVE) } catch {}
    avisar()
  }
  // Si el móvil ya no tiene huella ni código, el candado no se podría abrir: fuera.
  if (c.puesto) void sePuede(win).then((si) => { if (!si) c.poner(false) })
  let fuera = 0
  win.document.addEventListener('visibilitychange', () => {
    if (win.document.hidden) { fuera = Date.now(); return }
    if (!c.puesto || !c.abierto || !fuera || Date.now() - fuera < RATO) return
    c.abierto = false
    avisar()
  })
}

// En la página: en TU colección, una pantalla que tapa; en las demás solo se difuminan las
// cifras (css/app-nativa.css) y tocarlas pregunta.
export function montarCerrojoDeLaPagina(win = window) {
  const doc = win.document
  const raiz = doc.documentElement
  const c = win.parent.PokeDocMarco?.cerrojo
  if (!c) return
  const mia = /^\/mi-coleccion(\.html)?$/.test(win.location.pathname) && !new URLSearchParams(win.location.search).get('u')
  let tapa = null
  let preguntado = false
  const preguntar = () => { if (!doc.hidden && c.puesto && !c.abierto) void c.abrir?.() }
  const pintar = () => {
    const cerrada = c.puesto && !c.abierto
    if (!mia) return
    if (!cerrada) { tapa?.remove(); tapa = null; preguntado = false; return }
    if (!tapa) {
      tapa = doc.createElement('div')
      tapa.className = 'app-candado'
      tapa.innerHTML = `<span class="app-candado-dibujo">${icons.lock(40)}</span><h2>Tu colección, solo tuya</h2><p>Con tu huella, tu cara o el código del móvil.</p><button type="button" class="btn-primary">Ver mi colección</button>`
      tapa.querySelector('button').addEventListener('click', preguntar)
      doc.body.append(tapa)
    }
    if (!preguntado && !doc.hidden) { preguntado = true; win.setTimeout(preguntar, 250) }
  }
  win.addEventListener('pd-cerrojo', pintar)
  // Al salir y volver a la pestaña se vuelve a preguntar una vez.
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) preguntado = false; else pintar() })
  if (!mia) doc.addEventListener('click', (e) => {
    if (!raiz.classList.contains('app-cerrada') || !e.target.closest('.hoy-valor, [data-valor-tuyo]')) return
    e.preventDefault()
    e.stopPropagation()
    preguntar()
  }, true)
  pintar()
}
