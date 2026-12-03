import { supabase } from './supabase.js'
import { normalizeSearch } from './texto.js'
import { ID_DE_POCKET, esDelTCG, deSetVisible } from './catalogo-series.js'
import { expansionEnBusqueda, tocaProbarExpansion } from './mi-coleccion/busqueda.js'

export const REGEX_POCKET = ID_DE_POCKET.source
export function sinPocket(q) {
  return q.not('set_id', 'imatch', REGEX_POCKET)
}

export const COLUMNAS_RESULTADO = 'id,market,set_id,local_id,name,name_es,name_en,image_path,image_scrydex,image_tcggo,tcg_sets(name,name_en,tcg_online_code,serie_id,oculto)'

const setsPorMercado = new Map()

export async function setsDelMercado(mercado) {
  if (setsPorMercado.has(mercado)) return setsPorMercado.get(mercado)
  const { data, error } = await supabase
    .from('tcg_sets')
    .select('id,name,name_en,release_date,tcg_online_code')
    .eq('market', mercado)
    .order('release_date', { ascending: false, nullsFirst: false })
    .limit(600)
  if (error) throw error
  const lista = (data || []).filter(esDelTCG)
  setsPorMercado.set(mercado, lista)
  return lista
}

export async function buscarEnCatalogo({ mercado, set = '', texto = '', limite = 60, soloTCG = false, columnas = COLUMNAS_RESULTADO, categoria = '' }) {
  const limpio = normalizeSearch(texto).normalize('NFC').trim()
  const palabras = limpio.split(/\s+/).filter(Boolean).slice(0, 4)
  if (!palabras.length && !set) return null
  const consulta = async (nombres, enSets = null) => {
    let q = supabase.from('tcg_cards').select(columnas).eq('market', mercado)
    if (soloTCG) q = sinPocket(q)
    if (categoria) q = q.eq('category', categoria)
    if (set) q = q.eq('set_id', set)
    if (enSets) q = q.in('set_id', enSets)
    for (const p of nombres) q = q.like('name_search', `%${p.replace(/[%_]/g, '')}%`)
    const { data, error } = await q.order('name_search').limit(limite)
    if (error) throw error
    return set ? data || [] : (data || []).filter(deSetVisible)
  }
  let lista = await consulta(palabras)
  if (!set) {
    const sets = await setsDelMercado(mercado).catch(() => [])
    const exp = expansionEnBusqueda(limpio, sets)
    if (tocaProbarExpansion(exp, lista.length, limite)) {
      const mas = await consulta(exp.texto.split(/\s+/).filter(Boolean), exp.setIds)
      const vistas = new Set(lista.map((c) => c.id))
      lista = [...lista, ...mas.filter((c) => !vistas.has(c.id))].slice(0, limite)
    }
  }
  return lista
}
