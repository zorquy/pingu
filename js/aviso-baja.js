// EL AVISO QUE BAJA DESDE ARRIBA (tanda 1503, PINGU eligió lo recomendado de
// «Más app, segunda tanda»: «mensajes, tratos y tu ronda»). La campana ya se
// entera en tiempo real (vivo.js, 227), pero solo cambiaba su número: si te
// escribían mientras mirabas tu colección, no te enterabas. Ahora, cuando
// llega uno de esos avisos, baja una tarjeta arriba (en el PC, en la esquina)
// unos segundos: tocarla te lleva y lo da por leído; deslizarla hacia arriba
// (o la X) la quita. Lo que apunta a la página en la que estás ya lo ha dado
// por leído notifications.js (`leerLasDeAqui`), así que no baja. Los mensajes
// privados no pasan por la campana: los baja el sobre (nav-messages.js) con el
// toque de quien te escribe.
//
// Lo baja notifications.js por `import()` al llegar un aviso: la portada no
// carga ni este módulo ni su hoja.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { hojaInyectada } from './hoja.js'

const DURA_MS = 6000

// Los que bajan: mensajes privados, todo lo de un trato y tu ronda o partida.
export const bajaElTipo = (tipo) => tipo === 'private_message' || tipo === 'torneo_ronda' || tipo === 'torneo_partida' || String(tipo || '').startsWith('cambio_')

// De los recién llegados, el que baja: el más nuevo de los que bajan y sin
// leer. Puro (`antes` son los ids que ya se tenían).
export function elQueBaja(antes, ahora) {
  const ya = new Set(antes || [])
  return (ahora || [])
    .filter((n) => n && !ya.has(n.id) && !n.read_at && bajaElTipo(n.type))
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0] || null
}

const iconoDe = (tipo) => (tipo === 'private_message' ? icons.messageSquare : String(tipo).startsWith('cambio_') ? icons.arrowLeftRight : icons.trophy)

export function avisoBajaHtml(n) {
  return `<div class="aviso-baja-icono" aria-hidden="true">${iconoDe(n.type)(20)}</div>
    <a class="aviso-baja-texto" href="${escapeHtml(n.link || '/avisos')}"><b>${escapeHtml(n.title || 'PokeDoc')}</b>${n.body ? `<span>${escapeHtml(n.body)}</span>` : ''}</a>
    <button type="button" class="aviso-baja-x" aria-label="Quitar el aviso">${icons.x(16)}</button>`
}

let actual = null
export async function bajarAviso(n, { doc = document, win = window } = {}) {
  if (!n) return
  await hojaInyectada('css/aviso-baja.css')
  actual?.quitar()
  const caja = doc.createElement('div')
  caja.className = 'aviso-baja'
  caja.setAttribute('role', 'status')
  caja.innerHTML = avisoBajaHtml(n)
  doc.body.append(caja)
  let reloj = null
  const quitar = () => {
    win.clearTimeout(reloj)
    caja.classList.add('se-va')
    win.setTimeout(() => caja.remove(), 260)
    if (actual?.caja === caja) actual = null
  }
  actual = { caja, quitar }
  const esperar = () => { win.clearTimeout(reloj); reloj = win.setTimeout(quitar, DURA_MS) }
  esperar()
  // Con el ratón encima o el dedo puesto no se va.
  caja.addEventListener('mouseenter', () => win.clearTimeout(reloj))
  caja.addEventListener('mouseleave', esperar)
  caja.querySelector('.aviso-baja-x').addEventListener('click', quitar)
  // Un aviso de la campana se da por leído al tocarlo (y se quita de la lista,
  // como pide la campana: `pd-avisos-cambiados`). Un mensaje no tiene fila de
  // aviso: se lee al abrir la conversación.
  caja.querySelector('.aviso-baja-texto').addEventListener('click', () => {
    if (!n.id) return
    supabase.from('user_notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id).then(() => {}, () => {})
    win.__pdAvisos = (win.__pdAvisos || []).filter((x) => x.id !== n.id)
    win.dispatchEvent(new Event('pd-avisos-cambiados'))
  })
  // Hacia arriba con el dedo, fuera.
  let y0 = null
  caja.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; win.clearTimeout(reloj) }, { passive: true })
  caja.addEventListener('touchmove', (e) => {
    if (y0 == null) return
    const dy = Math.min(0, e.touches[0].clientY - y0)
    caja.style.translate = `0 ${dy}px`
  }, { passive: true })
  caja.addEventListener('touchend', (e) => {
    const dy = (e.changedTouches[0]?.clientY ?? y0) - y0
    y0 = null
    caja.style.translate = ''
    if (dy < -30) quitar()
    else esperar()
  })
  return caja
}
