import { supabase } from './supabase.js'
import { sinReglas, reglasDeFilas } from './cardmarket.js'

export { sinReglas }

const enMemoria = new Map()

export function idiomasDeSet(setId, market = 'WEST', { cliente = supabase } = {}) {
  if (!setId) return Promise.resolve(null)
  const clave = `${market}|${setId}`
  if (!enMemoria.has(clave)) {
    enMemoria.set(clave, Promise.resolve()
      .then(() => cliente.rpc('idiomas_de_set', { p_set: setId, p_market: market }))
      .then(({ data, error }) => (error || !Array.isArray(data) || !data.length ? null : data))
      .catch(() => null))
  }
  return enMemoria.get(clave)
}

export function idiomasDeSetSinEsperar(setId, market = 'WEST', ms = 1500) {
  return Promise.race([idiomasDeSet(setId, market), new Promise((ok) => setTimeout(() => ok(null), ms))])
}

const reglasEnMemoria = new Map()
export function reglasDeVersiones(setId, market = 'WEST', { cliente = supabase } = {}) {
  if (!setId) return Promise.resolve(sinReglas())
  const clave = `${market}|${setId}`
  if (!reglasEnMemoria.has(clave)) {
    reglasEnMemoria.set(clave, Promise.resolve()
      .then(() => cliente.from('tcg_version_idioma').select('*').eq('set_id', setId).eq('market', market))
      .then(({ data, error }) => (error ? sinReglas() : reglasDeFilas(data)))
      .catch(() => sinReglas()))
  }
  return reglasEnMemoria.get(clave)
}
export const hayReglas = (r) => Boolean(r?.set?.size || r?.cartas?.size)
