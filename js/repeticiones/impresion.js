const API = (idioma) => `https://api.tcgdex.net/v2/${idioma === 'en' ? 'en' : 'es'}`
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim()

// Nombre de carta (plano) → nombres de lo que se le ha visto usar (planos).
export function usosPorCarta(lectura) {
  const usos = new Map()
  const pon = (carta, que) => {
    if (!carta || !que) return
    const k = plano(carta)
    if (!usos.has(k)) usos.set(k, new Set())
    usos.get(k).add(plano(que))
  }
  for (const e of lectura?.eventos || []) {
    if (e.tipo === 'ataque') pon(e.pokemon, e.ataque)
    else if (e.tipo === 'usar') pon(e.pokemon, e.que)
  }
  return usos
}

// Los usos de una carta por su nombre, con la misma normalización.
export const usosDe = (mapa, nombre) => mapa?.get(plano(nombre)) || new Set()

// Lo que una ficha de TCGdex sabe hacer: sus ataques y sus habilidades.
const sabeHacer = (ficha) => new Set([...(ficha?.attacks || []), ...(ficha?.abilities || [])].map((x) => plano(x?.name)).filter(Boolean))

function casa(ficha, usos) {
  if (!ficha) return null
  const hace = sabeHacer(ficha)
  if (!hace.size) return null
  return [...usos].every((u) => hace.has(u))
}

export async function impresionQueCasa(nombre, usos, elegida, { pedir = fetch, tope = 12, idioma = 'es' } = {}) {
  if (!usos?.size || !elegida?.id) return null
  const ficha = (id) =>
    pedir(`${API(idioma)}/cards/${encodeURIComponent(id)}`, { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
  if (casa(await ficha(elegida.id), usos)) return null
  let lista = []
  try {
    const r = await pedir(`${API(idioma)}/cards?name=${encodeURIComponent(nombre)}`, { headers: { Accept: 'application/json' } })
    lista = r.ok ? await r.json() : []
  } catch {
    return null
  }
  const objetivo = plano(nombre)
  const candidatas = (Array.isArray(lista) ? lista : []).filter((c) => c?.id && c.id !== elegida.id && plano(c.name) === objetivo).slice(0, tope)
  for (const c of candidatas) {
    const f = await ficha(c.id)
    if (casa(f, usos)) return { id: f.id || c.id, set: f.set?.id || String(c.id).replace(/-[^-]+$/, ''), numero: f.localId || c.localId }
  }
  return null
}

export { masJugadas, esLaImpresion } from '../impresion-del-meta.js'
