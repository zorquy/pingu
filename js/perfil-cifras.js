import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { fotosDe, imgDeFoto, engancharCadena } from './fotos-cadena.js'

// La colección entera de alguien, en la vista con buscador y filtros (944).
export const urlDeColeccion = (username) => `/mi-coleccion?u=${encodeURIComponent(username)}&ver=cartas`

const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('es-ES', { useGrouping: 'always' }) : '—')

export function cifrasHtml({ cartas = null, guias = null, servido = null, torneos = null, propia = false, coleccion = '', privada = false } = {}) {
  const conServido = typeof servido === 'number' && servido > 0
  const losa = (seccion, icono, valor, rotulo, { href = '', ver = '', title = '', nota = '' } = {}) => {
    const dentro = `<span class="perfil-losa-dib" aria-hidden="true">${icono}</span><span class="perfil-losa-t"><span class="rotulo">${rotulo}</span><span class="valor">${valor}</span>${nota}</span>`
    const t = title ? ` title="${escapeHtml(title)}"` : ''
    const attrs = `class="perfil-cifra perfil-losa" data-losa="${seccion}"${t}`
    if (href) return `<a ${attrs} href="${escapeHtml(href)}">${dentro}</a>`
    if (ver) return `<button type="button" ${attrs} data-ver="${ver}">${dentro}</button>`
    return `<div ${attrs}>${dentro}</div>`
  }
  const notaServido = conServido ? `<small class="perfil-cifra-nota">${icons.sprout(12)} le han servido a ${n(servido)}</small>` : ''
  return (
    (privada && !propia
      ? losa('cartas', icons.cards(20), '—', 'Cartas', { nota: '<small class="perfil-losa-sub">colección privada</small>' })
      : losa('cartas', icons.cards(20), n(cartas), 'Cartas', { href: propia ? '/mi-coleccion' : coleccion, nota: `<small class="perfil-losa-sub">en ${propia ? 'tu' : 'su'} colección</small>` })) +
    losa('aprender', icons.bookOpen(20), n(guias), 'Guías', {
      ver: 'guides',
      title: conServido ? (servido === 1 ? 'A 1 persona le han servido sus guías' : `A ${n(servido)} personas les han servido sus guías`) : '',
      nota: notaServido || '<small class="perfil-losa-sub">publicadas</small>',
    }) +
    losa('jugar', icons.trophy(20), n(torneos), 'Torneos', { ver: 'torneos', nota: '<small class="perfil-losa-sub">jugados</small>' })
  )
}

export function ponerCartasEnLosa(lote, vitrina) {
  const dib = lote?.querySelector('[data-losa="cartas"] .perfil-losa-dib')
  // Con su cadena de respaldo (1296), como en el Resumen.
  const fotos = fotosDe(vitrina, 3).map((f) => ({ ...f, alt: '' }))
  if (!dib || !fotos.length) return
  dib.classList.add('perfil-losa-abanico')
  dib.innerHTML = fotos.map((f) => imgDeFoto(f, 28, 39)).join('')
  engancharCadena(dib)
}

export async function contarCartasYTorneos(supabase, userId) {
  const cuenta = async (consulta) => {
    try {
      const { count, error } = await consulta
      return error ? null : count ?? null
    } catch {
      return null
    }
  }
  const [cartas, torneos] = await Promise.all([
    cuenta(supabase.from('user_collection').select('id', { count: 'exact', head: true }).eq('user_id', userId)),
    cuenta(supabase.from('tournament_registrations').select('tournament_id', { count: 'exact', head: true }).eq('user_id', userId)),
  ])
  return { cartas, torneos }
}
