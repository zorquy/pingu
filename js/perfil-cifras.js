import { escapeHtml } from './html.js'
import { fotosDe, imgDeFoto, engancharCadena } from './fotos-cadena.js'

// La colección entera de alguien, en la vista con buscador y filtros (944).
export const urlDeColeccion = (username) => `/mi-coleccion?u=${encodeURIComponent(username)}&ver=cartas`

const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('es-ES', { useGrouping: 'always' }) : '—')

// La fila de cifras de la cabecera (1555, PINGU: «demasiadas cosas»): cartas y
// torneos aquí; los logros y los seguidores los pone la cabecera en su celda
// (`franjaLogros`, `btnShowFollowers`). Las guías van en su pestaña.
export function cifrasHtml({ cartas = null, torneos = null, propia = false, coleccion = '', privada = false } = {}) {
  const celda = (clave, valor, rotulo, { href = '', ver = '', title = '' } = {}) => {
    const dentro = `<b>${valor}</b><small>${rotulo}</small>`
    const t = title ? ` title="${escapeHtml(title)}"` : ''
    const attrs = `class="pc-cifra" data-cifra="${clave}"${t}`
    if (href) return `<a ${attrs} href="${escapeHtml(href)}">${dentro}</a>`
    if (ver) return `<button type="button" ${attrs} data-ver="${ver}">${dentro}</button>`
    return `<span ${attrs}>${dentro}</span>`
  }
  const cartasCelda = privada && !propia
    ? celda('cartas', '—', 'cartas', { title: 'Colección privada' })
    : celda('cartas', n(cartas), cartas === 1 ? 'carta' : 'cartas', { href: propia ? '/mi-coleccion' : coleccion })
  return cartasCelda + celda('torneos', n(torneos), torneos === 1 ? 'torneo' : 'torneos', { ver: 'torneos' })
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
