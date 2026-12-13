// El check de creador en TODA la web (tanda 1559, PINGU: «debería verse en todos
// los lados… en el foro, en actividad, en cualquier sitio donde salga el
// nombre»). En vez de pedir `is_creator` en cada una de las ~70 consultas que
// traen un nombre, se pide UNA vez la lista de creadores (unos pocos nombres de
// usuario, guardada media hora en el navegador) y se le pone el check a cada
// enlace a un perfil (`/usuario/<nombre>`) con texto. Lo que se pinte después
// (listas que cargan, el foro al paginar) lo coge el vigilante. Solo en un
// enlace cuyo texto lleva su nombre o su @ (1562b: salía tras «1 post ›»).
//
// No se le pone: a un enlace sin texto (solo la foto), al que ya lleva uno (el
// perfil y /creadores pintan el suyo, con su texto al pasar) ni al marcado con
// `data-sin-check`. Dentro de un enlace no puede ir algo que se enfoque, así que
// este check es una imagen con su `title`, no el botoncito del perfil.
import { supabase } from './supabase.js'

const CLAVE = 'pd-creadores-2'
const VIDA = 30 * 60 * 1000
const TEXTO = 'Creador de contenido · Colabora con PokeDoc'
const SVG = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>'

let nombres = null

async function creadores() {
  try {
    const g = JSON.parse(sessionStorage.getItem(CLAVE) || 'null')
    if (g && Date.now() - g.t < VIDA) return new Map(g.n)
  } catch {}
  const { data, error } = await supabase.from('user_profiles').select('username, display_name').eq('is_creator', true).limit(500)
  // Sin la migración 1556 no hay columna: sin checks, sin romper nada.
  if (error) return new Map()
  const n = (data || []).filter((p) => p.username).map((p) => [String(p.username).toLowerCase(), String(p.display_name || '').toLowerCase()])
  try { sessionStorage.setItem(CLAVE, JSON.stringify({ t: Date.now(), n })) } catch {}
  return new Map(n)
}

export function usuarioDeEnlace(href) {
  const m = /^(?:https?:\/\/[^/]+)?\/usuario\/([^/?#]+)/.exec(String(href || ''))
  if (!m) return ''
  try { return decodeURIComponent(m[1]).toLowerCase() } catch { return m[1].toLowerCase() }
}

// Dentro del enlace, el sitio del nombre: su `b`/`strong` si lo tiene (para que
// el check no quede detrás de la «@» o la fecha), y si no, el propio enlace.
function dondeVa(a) {
  const n = a.querySelector('b, strong, .nombre, [class*="nombre"]')
  return n && n.textContent.trim() ? n : a
}

// El check va pegado a la ÚLTIMA palabra del nombre (1572, PINGU: «queda como un
// poco abajo»): si el nombre cae al final de una línea, el check no salta solo a
// la siguiente; se lleva la palabra con él.
function pegarAlNombre(sitio, html) {
  const paseo = document.createTreeWalker(sitio, NodeFilter.SHOW_TEXT)
  let ultimo = null
  while (paseo.nextNode()) if (paseo.currentNode.textContent.trim()) ultimo = paseo.currentNode
  if (!ultimo) return void sitio.insertAdjacentHTML('beforeend', html)
  const t = ultimo.textContent
  const fin = t.trimEnd()
  const corte = Math.max(fin.lastIndexOf(' '), fin.lastIndexOf(' ')) + 1
  const junto = document.createElement('span')
  junto.className = 'creador-nombre-fin'
  junto.textContent = fin.slice(corte)
  junto.insertAdjacentHTML('beforeend', html)
  ultimo.textContent = t.slice(0, corte)
  ultimo.after(junto)
  if (t.length > fin.length) junto.after(document.createTextNode(t.slice(fin.length)))
}

export function marcar(raiz = document) {
  if (!nombres?.size) return 0
  let puestos = 0
  for (const a of raiz.querySelectorAll('a[href*="/usuario/"]')) {
    if (a.dataset.sinCheck !== undefined || a.dataset.marcaCreador) continue
    const quien = usuarioDeEnlace(a.getAttribute('href'))
    if (!nombres.has(quien)) continue
    // Sin texto aún (un esqueleto que se rellena luego), o solo la inicial de
    // la foto: se mira otra vez.
    const t = a.textContent.trim().toLowerCase()
    if (t.length < 2) continue
    // Solo si el enlace DICE su nombre (PINGU vio el check tras «1 post ›» en
    // /creadores): un «Ver perfil» o «3 guías» que lleva a su perfil no lo lleva.
    if (!t.includes(quien) && !(nombres.get(quien) && t.includes(nombres.get(quien)))) continue
    a.dataset.marcaCreador = '1'
    if (a.querySelector('.creador-check, .creador-check-mini') || a.parentElement?.querySelector(':scope > .creador-check')) continue
    pegarAlNombre(dondeVa(a), `<span class="creador-check-mini" role="img" aria-label="${TEXTO}" title="${TEXTO}">${SVG}</span>`)
    puestos++
  }
  return puestos
}

export async function vigilarCreadores() {
  nombres = await creadores()
  if (!nombres.size) return
  marcar()
  let pendiente = false
  new MutationObserver(() => {
    if (pendiente) return
    pendiente = true
    setTimeout(() => { pendiente = false; marcar() }, 150)
  }).observe(document.body, { childList: true, subtree: true })
}
