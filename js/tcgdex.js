import { supabase } from './supabase.js'
import { setsDelCatalogo } from './sets-catalogo.js'
import { expansionEnBusqueda, tocaProbarExpansion } from './mi-coleccion/busqueda.js'

const API = 'https://api.tcgdex.net/v2'
const ASSETS = 'https://assets.tcgdex.net'

import { MERCADOS, MERCADOS_A_IMPORTAR, MERCADOS_VISIBLES, MERCADO_POR_DEFECTO, NOMBRE_MERCADO, idiomaDeMercado, IDIOMA } from './mercados.js'
export { MERCADOS, MERCADOS_A_IMPORTAR, MERCADOS_VISIBLES, MERCADO_POR_DEFECTO, NOMBRE_MERCADO, idiomaDeMercado, IDIOMA }

import { esDelTCG, SERIES_FUERA } from './catalogo-series.js'
export const SERIES_EXCLUIDAS = SERIES_FUERA

export const IDIOMAS_CANDIDATOS = [
  'en', 'es', 'fr', 'de', 'it', 'pt', 'pt-br', 'nl', 'pl', 'ru',
  'ja', 'ko', 'zh-cn', 'zh-tw', 'id', 'th',
]

import { imagePathFromUrl } from './carta-detalle.js'
export { imagePathFromUrl }

export function cardImageUrl(imagePath, calidad = 'low', market = MERCADO_POR_DEFECTO) {
  if (!imagePath) return null
  return `${ASSETS}/${idiomaDeMercado(market)}/${imagePath}/${calidad}.webp`
}

async function pedir(ruta, idioma = IDIOMA) {
  const res = await fetch(`${API}/${idioma}/${ruta}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`TCGdex respondió ${res.status} en /${idioma}/${ruta}`)
  return res.json()
}

// Los sets de un mercado, ya sin las series excluidas.
export async function fetchSets(market = MERCADO_POR_DEFECTO) {
  const sets = await pedir('sets', idiomaDeMercado(market))
  return (sets || []).filter(esDelTCG)
}

export function fetchSet(setId, market = MERCADO_POR_DEFECTO) {
  return pedir(`sets/${encodeURIComponent(setId)}`, idiomaDeMercado(market))
}

export { setToRow, cardToRow, fechaDeSet, codigoLiveDeSet, sinDuplicados, porImagen } from './catalogo-tcgdex.js'

export function fetchCard(cardId, market = MERCADO_POR_DEFECTO) {
  return pedir(`cards/${encodeURIComponent(cardId)}`, idiomaDeMercado(market))
}

export { normalizeSearch } from './texto.js'
import { normalizeSearch } from './texto.js'

export async function searchCards(
  consulta,
  { limite = 48, desde = 0, setId = null, market = MERCADO_POR_DEFECTO } = {}
) {
  const texto = normalizeSearch(consulta)
  if (texto.length < 2) return { cartas: [], total: 0 }
  const palabras = texto.split(/\s+/).filter(Boolean)

  const pedir = async (nombres, enSets = null) => {
    let q = supabase
      .from('tcg_cards')
      .select('id, market, set_id, local_id, name, image_path,image_scrydex,image_tcggo, regulation_mark, tcg_sets(name, name_en, release_date)', { count: 'exact' })
      .eq('market', market)
    for (const palabra of nombres) q = q.like('name_search', `%${palabra.replace(/[%_]/g, '')}%`)
    if (setId) q = q.eq('set_id', setId)
    if (enSets) q = q.in('set_id', enSets)
    const { data, error, count } = await q.order('name_search').range(desde, desde + limite - 1)
    if (error) throw error
    return { cartas: data || [], total: count ?? 0 }
  }
  const r = await pedir(palabras)
  if (setId || desde > 0) return r
  const sets = await setsDelCatalogo(market, { cliente: supabase }).catch(() => [])
  const exp = expansionEnBusqueda(texto, sets)
  if (!tocaProbarExpansion(exp, r.cartas.length, limite)) return r
  const mas = await pedir(exp.texto.split(/\s+/).filter(Boolean), exp.setIds)
  const vistas = new Set(r.cartas.map((c) => c.id))
  const cartas = [...r.cartas, ...mas.cartas.filter((c) => !vistas.has(c.id))].slice(0, limite)
  return { cartas, total: cartas.length }
}

export function refCarta(id, market = MERCADO_POR_DEFECTO) {
  return market && market !== MERCADO_POR_DEFECTO ? `${id}@${market}` : String(id)
}

export function parseRefCarta(ref) {
  const [id, market] = String(ref || '').split('@')
  return { id, market: MERCADOS[market] ? market : MERCADO_POR_DEFECTO }
}

export async function cardsByIds(refs) {
  const unicas = [...new Set((refs || []).filter(Boolean))].map(parseRefCarta)
  if (unicas.length === 0) return []

  const porMercado = {}
  for (const { id, market } of unicas) (porMercado[market] ||= []).push(id)

  const tandas = await Promise.all(
    Object.entries(porMercado).map(([market, ids]) =>
      supabase
        .from('tcg_cards')
        .select('id, market, set_id, local_id, name, name_es, name_en, image_path,image_scrydex,image_tcggo, types, tcg_sets(name, name_en, tcg_online_code)')
        .eq('market', market)
        .in('id', ids)
    )
  )
  const fallo = tandas.find((t) => t.error)
  if (fallo) throw fallo.error
  return tandas.flatMap((t) => t.data || [])
}

export async function diagnosticarCatalogos(alAvanzar = () => {}) {
  const filas = []
  for (const lang of IDIOMAS_CANDIDATOS) {
    alAvanzar(`Preguntando por ${lang}…`)
    const fila = { lang, sets: null, series: [], error: null, setIds: [] }
    try {
      const sets = await pedir('sets', lang)
      fila.sets = Array.isArray(sets) ? sets.length : 0
      fila.setIds = (sets || []).map((s) => s.id)
      fila.cartas = (sets || []).reduce((n, s) => n + (s.cardCount?.total || 0), 0)
    } catch (err) {
      fila.error = err.message
      filas.push(fila)
      continue
    }
    try {
      const series = await pedir('series', lang)
      fila.series = (series || []).map((s) => `${s.id}${s.name && s.name !== s.id ? ` (${s.name})` : ''}`)
    } catch (err) {
      fila.series = [`— no se pudo leer: ${err.message}`]
    }
    filas.push(fila)
  }

  const porLang = Object.fromEntries(filas.filter((f) => f.sets).map((f) => [f.lang, new Set(f.setIds)]))
  const base = porLang.en || new Set()
  const choques = {}
  for (const [lang, ids] of Object.entries(porLang)) {
    if (lang === 'en') continue
    const comunes = [...ids].filter((id) => base.has(id))
    choques[lang] = {
      total: ids.size,
      compartidos: comunes.length,
      propios: ids.size - comunes.length,
      ejemplosCompartidos: comunes.slice(0, 8),
      ejemplosPropios: [...ids].filter((id) => !base.has(id)).slice(0, 8),
    }
  }
  return { filas, choques }
}

export function diagnosticoComoTexto({ filas, choques }) {
  const l = []
  l.push('=== IDIOMAS ===')
  for (const f of filas) {
    l.push(
      f.error
        ? `${f.lang.padEnd(6)} —  NO responde (${f.error.slice(0, 60)})`
        : `${f.lang.padEnd(6)} ${String(f.sets).padStart(4)} sets, ${String(f.cartas).padStart(6)} cartas declaradas`
    )
  }
  l.push('')
  l.push('=== SETS PROPIOS vs COMPARTIDOS CON EL CATÁLOGO INGLÉS ===')
  for (const [lang, c] of Object.entries(choques)) {
    l.push(`${lang.padEnd(6)} ${String(c.total).padStart(4)} sets · ${String(c.compartidos).padStart(4)} compartidos · ${String(c.propios).padStart(4)} propios`)
    if (c.ejemplosCompartidos.length) l.push(`       compartidos p.ej.: ${c.ejemplosCompartidos.join(', ')}`)
    if (c.ejemplosPropios.length) l.push(`       propios p.ej.: ${c.ejemplosPropios.join(', ')}`)
  }
  l.push('')
  l.push('=== SERIES POR IDIOMA ===')
  for (const f of filas) {
    if (f.error || !f.series.length) continue
    l.push(`${f.lang}: ${f.series.join(' | ')}`)
  }
  return l.join('\n')
}
