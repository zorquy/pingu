import { supabase } from './supabase.js'
import { claveDeNombre } from './clave-de-nombre.js'

export const MARCAS_LEGALES_DEFECTO = ['H', 'I', 'J']

let marcasCache = null

// Las marcas legales de la temporada, una sola vez por página.
export async function marcasLegales() {
  if (marcasCache) return marcasCache
  try {
    const { data } = await supabase.from('site_settings').select('value').eq('key', 'torneos_reglas').maybeSingle()
    const marcas = data?.value?.marcas_legales
    marcasCache = Array.isArray(marcas) && marcas.length ? marcas : MARCAS_LEGALES_DEFECTO
  } catch {
    marcasCache = MARCAS_LEGALES_DEFECTO
  }
  return marcasCache
}

const MERCADO = 'WEST'
export function setsRecientesSinMarca(sets, setsConMarcaVieja) {
  const fechas = (setsConMarcaVieja || []).map((id) => sets.find((s) => s.id === id)?.release_date).filter(Boolean).sort()
  const corte = fechas[0]
  if (!corte) return new Set()
  return new Set(sets.filter((s) => s.release_date && String(s.release_date) >= String(corte)).map((s) => s.id))
}
let recientesCache = null
export function coleccionesRecientes() {
  recientesCache ||= (async () => {
    try {
      const legales = await marcasLegales()
      const vieja = [...legales].sort()[0]
      const [cartas, sets] = await Promise.all([
        supabase.from('tcg_cards').select('set_id').eq('market', MERCADO).eq('regulation_mark', vieja).limit(2000),
        supabase.from('tcg_sets').select('id,release_date').eq('market', MERCADO),
      ])
      if (cartas.error || sets.error) throw cartas.error || sets.error
      return setsRecientesSinMarca(sets.data || [], [...new Set((cartas.data || []).map((r) => r.set_id))])
    } catch {
      // Sin poder preguntar, nada se da por legal sin su letra.
      return new Set()
    }
  })()
  return recientesCache
}

export async function nombresConReimpresionLegal(cartas) {
  const lista = (cartas || []).filter(Boolean)
  const nombres = [...new Set(lista.map((c) => c.name).filter(Boolean))]
  const claves = [...new Set(lista.map((c) => c.name_key).filter(Boolean))]
  const traducidos = [...new Set(lista.map((c) => c.name_es).filter(Boolean))]
  if (!nombres.length && !claves.length) return new Set()
  try {
    const [legales, recientes] = await Promise.all([marcasLegales(), coleccionesRecientes()])
    const sinLetra = [...recientes]
    const pedir = (columna, valores, conLetra) =>
      valores.length && (conLetra || sinLetra.length)
        ? (conLetra
            ? supabase.from('tcg_cards').select('name,name_es,name_en,name_key').eq('market', MERCADO).in(columna, valores).in('regulation_mark', legales)
            : supabase.from('tcg_cards').select('name,name_es,name_en,name_key').eq('market', MERCADO).in(columna, valores).is('regulation_mark', null).in('set_id', sinLetra)
          )
            .limit(1000)
            .then(({ data }) => data || [])
            .catch(() => [])
        : Promise.resolve([])
    const filas = (
      await Promise.all([
        pedir('name', nombres, true),
        pedir('name_key', claves, true),
        pedir('name_es', traducidos, true),
        pedir('name', nombres, false),
        pedir('name_key', claves, false),
      ])
    ).flat()
    const nombresLegales = new Set(filas.flatMap((r) => [r.name, r.name_es]).filter(Boolean))
    const clavesLegales = new Set(filas.map((r) => r.name_key).filter(Boolean))
    const con = new Set()
    for (const c of lista) {
      if (nombresLegales.has(c.name) || (c.name_es && nombresLegales.has(c.name_es)) || clavesLegales.has(c.name_key)) con.add(claveDeNombre(c))
    }
    return con
  } catch {
    return new Set()
  }
}

const reimpresiones = new Map()
export function hayReimpresionLegal(carta) {
  const c = typeof carta === 'string' ? { name: carta } : carta
  const clave = claveDeNombre(c)
  if (!reimpresiones.has(clave)) reimpresiones.set(clave, nombresConReimpresionLegal([c]).then((s) => s.has(clave)))
  return reimpresiones.get(clave)
}

export async function legalidadDeCarta(carta) {
  if (!carta) return null
  try {
    const marcas = await marcasLegales()
    const marca = String(carta.regulation_mark || '')
    if (marca && marcas.includes(marca)) return { marcas, reimpresion: false }
    const reimpresion = carta.name || carta.name_key ? await hayReimpresionLegal(carta) : false
    return { marcas, reimpresion }
  } catch {
    return null
  }
}
