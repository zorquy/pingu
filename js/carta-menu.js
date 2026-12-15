// MANTENER PULSADA UNA CARTA (tanda 1506, PINGU: «todas menos la 1» de «Más
// app, tercera tanda»). En cualquier enlace a una carta fuera de Mi colección
// y /cartas (allí mantener pulsado es seleccionar), el dedo quieto medio
// segundo —o el botón derecho en el PC— levanta la carta y saca lo que más se
// hace con ella: Añadir a mi colección, La quiero, Compartir y Ver la ficha.
// Lo engancha app.js (`engancharMenuDeCarta`); este módulo y su hoja se bajan
// solo al abrirlo.
//
// Cada acción hace lo de siempre: «Añadir» abre la ficha con su hoja de
// añadir, «La quiero» es `laQuiero.alternar` (con su pregunta de idioma y su
// aviso), «Compartir» la hoja del teléfono (o copiar el enlace).
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { hojaInyectada } from './hoja.js'
import { showToast } from './toast.js'
import { cartaDeDireccion, pedirCarta, abrirCartaDeEnlace } from './ficha-rapida.js'

let abierto = null

export function cerrarMenuDeCarta() {
  abierto?.remove()
  abierto = null
  document.removeEventListener('keydown', alTeclear)
}
function alTeclear(e) { if (e.key === 'Escape') cerrarMenuDeCarta() }

const fila = (accion, texto, icono) => `<button type="button" class="cmenu-fila" data-cmenu="${accion}"><span>${escapeHtml(texto)}</span>${icono}</button>`

export async function abrirMenuDeCarta(enlace, { x = null, y = null } = {}) {
  cerrarMenuDeCarta()
  const url = new URL(enlace.href, location.href)
  const cual = cartaDeDireccion(url)
  if (!cual) return
  await hojaInyectada('css/carta-menu.css')
  const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }))
  const r = enlace.getBoundingClientRect()
  const img = enlace.querySelector('img')
  const movil = innerWidth < 600
  const capa = document.createElement('div')
  capa.className = 'cmenu'
  capa.innerHTML = `<div class="cmenu-velo"></div>
    <div class="cmenu-caja" role="menu" aria-label="Qué hacer con esta carta">
      ${img ? `<img class="cmenu-carta" src="${escapeHtml(img.currentSrc || img.src)}" alt="">` : ''}
      <div class="cmenu-lista">
        ${session ? fila('anadir', 'Añadir a mi colección', icons.layers(18)) + fila('quiero', 'La quiero', icons.heart(18)) + fila('doy', 'La doy', icons.arrowLeftRight(18)) : ''}
        ${fila('compartir', 'Compartir', icons.share(18))}
        ${fila('ficha', 'Ver la ficha', icons.chevronRight(18))}
      </div>
    </div>`
  document.body.append(capa)
  abierto = capa
  const caja = capa.querySelector('.cmenu-caja')
  // En el móvil, en el centro; en el PC, donde está el ratón (sin salirse).
  if (!movil) {
    const w = caja.offsetWidth
    const h = caja.offsetHeight
    caja.style.left = `${Math.max(16, Math.min(innerWidth - w - 16, x ?? r.left))}px`
    caja.style.top = `${Math.max(16, Math.min(innerHeight - h - 16, y ?? r.top))}px`
  }
  capa.querySelector('.cmenu-velo').addEventListener('click', cerrarMenuDeCarta)
  document.addEventListener('keydown', alTeclear)
  // Con el ratón (o el teclado) el foco va al menú; con el dedo, no (saldría el anillo).
  if (x != null) capa.querySelector('.cmenu-fila')?.focus({ preventScroll: true })

  // «La quiero» dice si ya la quieres (y entonces es «Quitar de La quiero»).
  let carta = null
  let deseos = null
  const quiero = capa.querySelector('[data-cmenu="quiero"]')
  if (quiero && session) {
    pedirCarta(cual).then(async (c) => {
      carta = c
      if (!c) return
      const { deseosDeCarta } = await import('./mi-coleccion/cambios.js')
      deseos = await deseosDeCarta(session.user.id, c.id)
      if (deseos?.some((d) => d.card_id === c.id)) quiero.querySelector('span').textContent = 'Quitar de «La quiero»'
    }).catch(() => {})
  }

  capa.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cmenu]')
    if (!b) return
    const accion = b.dataset.cmenu
    cerrarMenuDeCarta()
    // Lo de la lupa (`?ver=buscar`) se abre donde siempre, en Cartas › Buscar
    // (1388); «Añadir» sí abre la ficha rápida con su hoja.
    if (accion === 'ficha' && url.searchParams.get('ver') === 'buscar') {
      location.href = enlace.href
    } else if (accion === 'ficha' || accion === 'anadir' || accion === 'doy') {
      const ok = await abrirCartaDeEnlace(url, { luego: accion === 'ficha' ? null : accion }).catch(() => false)
      if (!ok) location.href = enlace.href
    } else if (accion === 'compartir') {
      const titulo = enlace.textContent.trim().split('\n')[0] || 'Una carta en PokeDoc'
      try {
        if (navigator.share) await navigator.share({ title: titulo, url: url.href })
        else { await navigator.clipboard.writeText(url.href); showToast('Enlace copiado.', 'success') }
      } catch {}
    } else if (accion === 'quiero') {
      try {
        carta ||= await pedirCarta(cual)
        if (!carta) return
        const { deseosDeCarta } = await import('./mi-coleccion/cambios.js')
        deseos ||= await deseosDeCarta(session.user.id, carta.id)
        const laQuiero = await import('./la-quiero.js')
        await laQuiero.alternar({ userId: session.user.id, cardId: carta.id, deseos: deseos || [], carta })
      } catch (err) {
        showToast(err?.message || 'No se ha podido.', err?.yaEstaba ? 'info' : 'error')
      }
    }
  })
}
