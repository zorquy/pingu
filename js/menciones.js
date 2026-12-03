import { supabase } from './supabase.js'
import { profileUrl } from './app.js'
import { COLUMNAS_RANGO, claseDeRango, estiloDeRango, nombreDeRango } from './rangos.js'

const PATRON = /(^|[^a-z0-9@._-])@([a-z0-9][a-z0-9._-]{1,29})/gi
const limpio = (n) => n.toLowerCase().replace(/[._-]+$/, '')

export function candidatosDe(nombre) {
  const n = limpio(nombre)
  if (!n.includes('.')) return [n]
  return [...new Set([n.replace(/\.+/g, '-'), n.replace(/\.+/g, ''), n.split('.')[0]])].filter((x) => x.length >= 2)
}

const MAXIMO = 5

export function nombresMencionados(texto, { tope = MAXIMO } = {}) {
  const vistos = new Set()
  for (const m of String(texto || '').matchAll(PATRON)) {
    const n = limpio(m[2])
    if (n.length < 2) continue
    vistos.add(n)
    if (vistos.size >= tope) break
  }
  return [...vistos]
}

const BLOQUES = 'p, div, br, li, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, tr, td, pre, hr'

export function textoPlano(html) {
  if (typeof DOMParser === 'undefined') return String(html || '').replace(/<[^>]*>/g, ' ')
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html')
  doc.body.querySelectorAll(BLOQUES).forEach((el) => el.before(' '))
  return doc.body.textContent || ''
}

export async function perfilesMencionados(html, { avisar = false } = {}) {
  const nombres = nombresMencionados(textoPlano(html), { tope: avisar ? MAXIMO : 400 })
  if (!nombres.length) return []
  const filtros = []
  for (const n of nombres) {
    for (const c of candidatosDe(n)) filtros.push(`username.ilike.${c}`)
    if (n.includes('.')) filtros.push(`display_name.ilike."${n}"`)
  }
  const unicos = [...new Set(filtros)]
  try {
    const trozos = []
    for (let i = 0; i < unicos.length; i += 60) trozos.push(unicos.slice(i, i + 60))
    const respuestas = await Promise.all(
      trozos.map((t) => supabase.from('user_profiles').select(`id, username, display_name, ${COLUMNAS_RANGO}`).or(t.join(',')))
    )
    const vistos = new Map()
    for (const { data, error } of respuestas) {
      if (error) continue
      for (const p of data || []) vistos.set(p.id, p)
    }
    const todos = [...vistos.values()]
    if (!avisar) return todos
    const mapa = porNombre(todos)
    const elegidos = new Map()
    for (const n of nombres) {
      const p = perfilDe(n, mapa)
      if (p) elegidos.set(p.id, p)
    }
    return [...elegidos.values()]
  } catch {
    return []
  }
}

export function encajeDe(nombre, perfilesPorNombre) {
  const n = limpio(nombre)
  const mapa = perfilesPorNombre || {}
  if (!n.includes('.')) return mapa[n] ? { perfil: mapa[n], entero: true } : null
  const [guion, junto, antes] = [n.replace(/\.+/g, '-'), n.replace(/\.+/g, ''), n.split('.')[0]]
  const lleno = mapa[guion] || mapa[junto] || mapa[`~${n}`]
  if (lleno) return { perfil: lleno, entero: true }
  return antes.length >= 2 && mapa[antes] ? { perfil: mapa[antes], entero: false } : null
}
export const perfilDe = (nombre, mapa) => encajeDe(nombre, mapa)?.perfil || null

export function enlazarMenciones(html, perfilesPorNombre) {
  if (!html || typeof DOMParser === 'undefined') return html
  const nombres = Object.keys(perfilesPorNombre || {})
  if (!nombres.length) return html

  const doc = new DOMParser().parseFromString(html, 'text/html')
  const paseador = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  const pendientes = []
  while (paseador.nextNode()) {
    const nodo = paseador.currentNode
    if (nodo.parentElement?.closest('a, code, pre')) continue
    if (PATRON.test(nodo.nodeValue)) pendientes.push(nodo)
    PATRON.lastIndex = 0
  }

  pendientes.forEach((nodo) => {
    const trozos = doc.createDocumentFragment()
    let ultimo = 0
    const texto = nodo.nodeValue
    for (const m of texto.matchAll(PATRON)) {
      const encaje = encajeDe(m[2], perfilesPorNombre)
      if (!encaje) continue
      const { perfil } = encaje
      const desde = m.index + m[1].length
      const escrito = m[2].replace(/[._-]+$/, '')
      const largo = 1 + (encaje.entero ? escrito.length : escrito.split('.')[0].length)
      if (desde > ultimo) trozos.appendChild(doc.createTextNode(texto.slice(ultimo, desde)))
      const a = doc.createElement('a')
      a.className = `mencion${claseDeRango(perfil)}`
      const estilo = estiloDeRango(perfil)
      if (estilo) {
        a.setAttribute('style', estilo)
        a.title = nombreDeRango(perfil)
      }
      if (perfil.tipo === 'tienda') a.dataset.nombreTienda = ''
      a.href = profileUrl(perfil)
      a.textContent = `@${perfil.username}`
      trozos.appendChild(a)
      ultimo = desde + largo
    }
    if (ultimo === 0) return
    if (ultimo < texto.length) trozos.appendChild(doc.createTextNode(texto.slice(ultimo)))
    nodo.parentNode.replaceChild(trozos, nodo)
  })

  return doc.body.innerHTML
}

// Un diccionario nombre → perfil, listo para enlazarMenciones().
export function porNombre(perfiles) {
  const mapa = {}
  ;(perfiles || []).forEach((p) => {
    if (p?.username) mapa[p.username.toLowerCase()] = p
    // El nombre que se ve, con su punto («~sergio.m»), para `perfilDe`.
    if (p?.display_name && p.display_name.includes('.')) mapa[`~${p.display_name.toLowerCase()}`] = p
  })
  return mapa
}
