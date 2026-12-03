import { supabase } from '../supabase.js'
import { tipoDeEspecie } from '../tipos-de-especie.js'
import { dexExacto } from '../torneos/sprites-pokemon.js'
import { canonizarCarta } from '../carta-detalle.js'

export const FICHERO_MIGRACION = 'supabase-migration-meta.sql'

function traducir(error) {
  if (!error) return null
  const sinMigracion = error.code === 'PGRST202' || error.code === 'PGRST205' || error.code === '42P01' || /Could not find the function/i.test(error.message || '')
  const e = new Error(sinMigracion ? `Falta ejecutar ${FICHERO_MIGRACION} en Supabase.` : error.message || 'No se ha podido consultar.')
  e.sinMigracion = sinMigracion
  return e
}

async function rpc(nombre, args) {
  const { data, error } = await supabase.rpc(nombre, args)
  if (error) throw traducir(error)
  return data || []
}

export const resumen = (dias, fuente = null) => rpc('meta_resumen', { p_dias: dias, p_fuente: fuente })

export async function totales(dias, fuente = null) {
  const filas = await rpc('meta_totales', { p_dias: dias, p_fuente: fuente })
  return filas[0] || { torneos: 0, jugadores: 0, desde: null, ultima_lectura: null }
}

export const listaMedia = (arquetipo, dias, fuente = null) => rpc('meta_lista_media', { p_arquetipo: arquetipo, p_dias: dias, p_fuente: fuente })

export const listasDestacadas = (arquetipo, dias, limite = 12, fuente = null) =>
  rpc('meta_listas', { p_arquetipo: arquetipo, p_dias: dias, p_limite: limite, p_fuente: fuente })

export async function arquetipo(id) {
  const { data, error } = await supabase.from('meta_arquetipos').select('id,nombre,iconos,visto_at').eq('id', id).maybeSingle()
  if (error) throw traducir(error)
  return data
}

// ── Las guías ──
const COLUMNAS_GUIA = 'id,slug,title,description,category_id,blocks,level,estimated_mins,cover_image,guide_rarity,published_at,author_id'

export async function guiasDe(arquetipoId) {
  const { data, error } = await supabase
    .from('meta_guias')
    .select(`guide_id,added_by,created_at,guides(${COLUMNAS_GUIA})`)
    .eq('arquetipo', arquetipoId)
    .order('created_at', { ascending: true })
  if (error) throw traducir(error)
  return (data || []).filter((f) => f.guides?.published_at)
}

export async function guiasVinculables(userId, esAdmin) {
  const pedir = (conTipo) => {
    let q = supabase.from('guides').select(conTipo ? 'id,title,kind' : 'id,title').not('published_at', 'is', null).order('published_at', { ascending: false }).limit(esAdmin ? 300 : 100)
    if (!esAdmin) q = q.eq('author_id', userId)
    if (conTipo) q = q.or('kind.is.null,kind.neq.news')
    return q
  }
  let { data, error } = await pedir(true)
  if (error) ({ data, error } = await pedir(false))
  if (error) throw traducir(error)
  return data || []
}

export async function vincularGuia(arquetipoId, guideId) {
  const { error } = await supabase.from('meta_guias').insert({ arquetipo: arquetipoId, guide_id: guideId })
  if (error) {
    if (error.code === '23505') throw new Error('Esa guía ya está vinculada a este mazo.')
    if (error.code === '42501') throw new Error('Solo puedes vincular guías tuyas que ya estén publicadas.')
    throw traducir(error)
  }
}

export async function desvincularGuia(arquetipoId, guideId) {
  const { data, error } = await supabase.from('meta_guias').delete().eq('arquetipo', arquetipoId).eq('guide_id', guideId).select('guide_id')
  if (error) throw traducir(error)
  if (!data?.length) throw new Error('No puedes quitar esta guía: solo quien la vinculó, su autor o un admin.')
}

export async function partidasDeEjemplo(arquetipo, limite = 6) {
  const { data, error } = await supabase.rpc('repeticiones_publicas', { p_arquetipo: arquetipo, p_limite: limite })
  if (error) return null
  return data || []
}

export function dexDeIcono(icono) {
  const s = String(icono || '').toLowerCase()
  if (!s) return null
  return dexExacto(s.replace(/-/g, ' ')) ?? dexExacto(s.split('-')[0]) ?? null
}

export const TIPOS_CON_BARRA = new Set(['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Dragon', 'Colorless'])

export function tipoMasRepetido(cartas, dex) {
  const cuenta = new Map()
  for (const c of cartas || []) {
    if (!(c.dex_ids || []).includes(dex)) continue
    const t = (canonizarCarta({ types: c.types }).types || [])[0]
    if (!TIPOS_CON_BARRA.has(t)) continue
    cuenta.set(t, (cuenta.get(t) || 0) + 1)
  }
  let mejor = null
  for (const [t, n] of cuenta) if (!mejor || n > mejor[1]) mejor = [t, n]
  return mejor?.[0] || null
}

const TIPO_DE_LETRA = { G: 'Grass', R: 'Fire', W: 'Water', L: 'Lightning', P: 'Psychic', F: 'Fighting', D: 'Darkness', M: 'Metal', N: 'Dragon', C: 'Colorless', Y: 'Fairy' }
export function tiposDeEspecies(filas) {
  return new Map((filas || []).map((f) => [f.arquetipo, TIPO_DE_LETRA[tipoDeEspecie(dexDeIcono((f.iconos || [])[0]))]]).filter(([, t]) => t))
}

export async function tiposDeArquetipos(filas) {
  const dexDe = new Map((filas || []).map((f) => [f.arquetipo, dexDeIcono((f.iconos || [])[0])]).filter(([, d]) => d))
  const dexes = [...new Set(dexDe.values())]
  if (!dexes.length) return tiposDeEspecies(filas)
  const { data, error } = await supabase.from('tcg_cards').select('dex_ids, types').eq('market', 'WEST').overlaps('dex_ids', dexes).limit(4000)
  if (error) throw traducir(error)
  const deCartas = new Map([...dexDe].map(([a, d]) => [a, tipoMasRepetido(data, d)]).filter(([, t]) => t))
  return new Map([...tiposDeEspecies(filas), ...deCartas])
}
