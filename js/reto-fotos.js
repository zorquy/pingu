import { cadenaDeEscaneo, esDorsoDePokemonTCG } from './escaneo-carta.js'

export const TEXTO_SIN_FOTO = 'Una de las cartas de hoy no tiene foto y la estamos cambiando. Vuelve en un rato.'

// 'ok', 'falla' (toda la cadena dice que no) o 'tarde'.
export function probarCadena(cadena, ms = 6000) {
  return new Promise((fin) => {
    if (!cadena?.length) return fin('falla')
    let i = 0
    let hecho = false
    const acabar = (r) => { if (!hecho) { hecho = true; clearTimeout(reloj); fin(r) } }
    const reloj = setTimeout(() => acabar('tarde'), ms)
    const img = new Image()
    img.onerror = () => { i++; if (i < cadena.length) img.src = cadena[i]; else acabar('falla') }
    img.onload = () => (esDorsoDePokemonTCG(img) ? img.onerror() : acabar(img.naturalWidth > 0 ? 'ok' : 'falla'))
    img.src = cadena[0]
  })
}

export async function cartasSinFoto(cartas, calidad = 'low') {
  const lista = (cartas || []).filter(Boolean)
  const r = await Promise.all(lista.map((c) => probarCadena(cadenaDeEscaneo(c, c?.tcg_sets?.tcg_online_code || null, calidad))))
  return lista.filter((_, i) => r[i] === 'falla').map((c) => c.id)
}

async function cuantasSinFoto(cadenas) {
  const r = await Promise.all((cadenas || []).map((c) => probarCadena(c)))
  return r.filter((x) => x === 'falla').length
}

export async function traerRetoConFotos(funcion, { libre = null, cartasDe, cadenasDe = null, calidad = 'low' }) {
  const faltan = async (r) => (cadenasDe ? cuantasSinFoto(cadenasDe(r)) : (await cartasSinFoto(cartasDe(r), calidad)).length)
  const pedir = async (revisar) => {
    const q = new URLSearchParams()
    if (libre) q.set('libre', libre)
    if (revisar) q.set('revisar', '1')
    if (!libre) q.set('v', '3')
    const res = await fetch(`/.netlify/functions/${funcion}${q.toString() ? `?${q}` : ''}`, { headers: { accept: 'application/json' }, ...(revisar ? { cache: 'no-store' } : {}) })
    const r = await res.json()
    if (!res.ok || r.error) throw new Error(r.error || `HTTP ${res.status}`)
    return r
  }
  const r = await pedir(false)
  if (!(await faltan(r))) return r
  const revisado = await pedir(true)
  if (!revisado.sinFoto?.length) return revisado
  const e = new Error('sin foto')
  e.sinFoto = true
  throw e
}
