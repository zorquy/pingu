// TRES COSAS PEQUEÑAS QUE SE NOTAN (tanda 1644, solo en la app): las hojas de filtros suben a
// media altura, las fotos de lo que viene se bajan antes de llegar y cada gesto se cuenta una vez.
import { esHojaDeAbajo } from './hoja-arrastre.js'

// UNA HOJA LARGA, A MEDIA ALTURA. Se ve lo de detrás y lo primero de la hoja; al tirar hacia
// arriba (o al desplazarla) sube entera, como en el sistema. Las que ya son cortas, igual.
export function montarHojas(win) {
  const doc = win.document
  const MEDIAS = 'dialog.mc-panel-filtros, dialog.mc-bandeja'
  const alAbrir = (d) => {
    d.classList.remove('app-media', 'app-entera')
    if (!d.open || !d.matches(MEDIAS)) return
    const r = d.getBoundingClientRect()
    if (esHojaDeAbajo({ ...r.toJSON(), top: Math.max(25, r.top) }, win.innerHeight, win.innerWidth) && r.height > win.innerHeight * 0.66) d.classList.add('app-media')
  }
  new win.MutationObserver((L) => { for (const m of L) if (m.target.tagName === 'DIALOG') alAbrir(m.target) }).observe(doc.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] })
  let y = 0
  doc.addEventListener('touchstart', (e) => { y = e.touches[0].clientY }, { passive: true })
  doc.addEventListener('touchmove', (e) => {
    const d = e.target.closest?.('dialog.app-media')
    if (d && y - e.touches[0].clientY > 14) { d.classList.replace('app-media', 'app-entera'); win.navigator.vibrate?.(5) }
  }, { passive: true })
}

// LAS FOTOS, ANTES DE LLEGAR. El navegador espera a que estén cerca; con el dedo rápido se ven
// los huecos. Con la lista parada se piden las de las dos pantallas siguientes.
export function montarFotosDeAntemano(win) {
  const doc = win.document
  if (win.navigator.connection?.saveData) return
  let reloj = 0
  const pedir = () => {
    if (doc.hidden) return
    const alto = win.innerHeight
    let n = 0
    for (const img of doc.querySelectorAll('main img[loading="lazy"]')) {
      if (n >= 24) break
      const r = img.getBoundingClientRect()
      if (!r.width || r.top < alto || r.top > alto * 3 || r.left > win.innerWidth * 2) continue
      img.loading = 'eager'
      n++
    }
  }
  const pronto = () => { win.clearTimeout(reloj); reloj = win.setTimeout(pedir, 350) }
  win.addEventListener('scroll', pronto, { passive: true })
  win.setTimeout(pedir, 1500)
}

// UNA PISTA, UNA VEZ. Un gesto que no se ve no existe: la primera vez que hay uno, una línea lo
// cuenta y no vuelve. Una por apertura de la app, y nunca encima de una hoja.
const PISTAS = [
  { id: 'partes', texto: 'Desliza a los lados para cambiar de parte', hay: (d) => d.querySelectorAll('.bm-burbuja > a, .mc-pestanias > :is(a, button)').length > 1 && d.defaultView.PokeDocVeces > 2 },
  { id: 'archivar', texto: 'Desliza una conversación para archivarla', hay: (d) => /^\/mensajes/.test(d.location.pathname) && !d.location.search && d.querySelectorAll('.msg-fila').length > 1 },
  { id: 'leido', texto: 'Desliza un aviso para darlo por leído', hay: (d) => /^\/avisos/.test(d.location.pathname) && d.querySelector('.nav-bell-item.unread') },
  { id: 'carta', texto: 'Mantén pulsada una carta para añadirla o darla', hay: (d) => d.querySelectorAll('.mc-bolsillo-enlace').length > 5 },
]
export const pistaQueToca = (doc, vistas) => PISTAS.find((p) => !vistas.includes(p.id) && p.hay(doc)) || null
export function montarPistas(win) {
  const doc = win.document
  const marco = (() => { try { return win.frameElement?.__tj?.marco || null } catch { return null } })()
  if (!marco) return
  const leer = () => { try { return JSON.parse(win.localStorage.getItem('pd-app-pistas') || '[]') } catch { return [] } }
  win.PokeDocVeces = marco.veces = (marco.veces || 0) + 1
  // La lista puede tardar en llegar: se mira tres veces.
  for (const ms of [1800, 4000, 8000]) win.setTimeout(() => {
    if (doc.hidden || marco.pistaDada || doc.querySelector('dialog[open]')) return
    const p = pistaQueToca(doc, leer())
    if (!p) return
    marco.pistaDada = true
    try { win.localStorage.setItem('pd-app-pistas', JSON.stringify([...leer(), p.id])) } catch {}
    const e = doc.createElement('p')
    e.className = 'app-pista'
    e.setAttribute('role', 'status')
    e.textContent = p.texto
    doc.body.append(e)
    const fuera = () => { e.classList.add('sale'); win.setTimeout(() => e.remove(), 300) }
    win.setTimeout(fuera, 4200)
    e.addEventListener('click', fuera)
  }, ms)
}
