import { supabase } from '../supabase.js'
import { conVariante, hayVariante, casaVersion } from '../deseo-version.js'

export const FICHERO_MIGRACION = 'supabase-migration-intercambios.sql'

function traducir(error) {
  if (!error) return null
  const sin = ['PGRST202', 'PGRST205', '42P01', '42703', '42883'].includes(error.code) ||
    /does not exist|Could not find/i.test(error.message || '')
  const e = new Error(sin ? `Falta ejecutar ${FICHERO_MIGRACION} en Supabase.` : error.message || 'No se ha podido consultar.')
  e.sinMigracion = sin
  return e
}

// Sin `variante`: esa la añade `conVariante` cuando la base la tiene (1047).
export const COLUMNAS_DESEO = 'id,user_id,card_id,idioma,prioridad,notas,created_at'

// ── Lo que busco ──

export async function deseosDe(userId) {
  const { data, error } = await conVariante(COLUMNAS_DESEO, (cols) => supabase
    .from('user_wants')
    .select(cols)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(2000))
  if (error) throw traducir(error)
  return data || []
}

export async function deseosDeCarta(userId, cardId) {
  const { data, error } = await conVariante(COLUMNAS_DESEO, (cols) => supabase.from('user_wants').select(cols).eq('user_id', userId).eq('card_id', cardId))
  if (error) throw traducir(error)
  return data || []
}

function yaEstaba(error) {
  if (error?.code !== '23505') return null
  const e = new Error('Esa carta ya está en tu lista de búsqueda.')
  e.yaEstaba = true
  return e
}

// Sin la columna, el deseo se apunta sin versión: es lo que hacía antes.
const sinVersionSiNoHay = (deseo) => {
  if (hayVariante() !== false || !('variante' in deseo)) return deseo
  const { variante, ...resto } = deseo
  return resto
}

export async function anadirDeseo(deseo) {
  const { data, error } = await conVariante(COLUMNAS_DESEO, (cols) =>
    supabase.from('user_wants').insert(sinVersionSiNoHay(deseo)).select(cols).single())
  if (error) throw yaEstaba(error) || traducir(error)
  return data
}

export async function anadirDeseos(userId, deseos) {
  const clave = (d) => [d.card_id, d.idioma || '', d.variante || ''].join('|')
  const ids = [...new Set((deseos || []).map((d) => d.card_id).filter(Boolean))]
  if (!userId || !ids.length) return []
  const ya = new Set()
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await conVariante(COLUMNAS_DESEO, (cols) => supabase.from('user_wants').select(cols).eq('user_id', userId).in('card_id', ids.slice(i, i + 150)))
    if (error) throw traducir(error)
    for (const d of data || []) ya.add(clave(d))
  }
  const nuevos = []
  for (const d of deseos) {
    if (!d?.card_id || ya.has(clave(d))) continue
    ya.add(clave(d))
    nuevos.push(sinVersionSiNoHay({ user_id: userId, card_id: d.card_id, idioma: d.idioma || null, ...(d.variante ? { variante: d.variante } : {}) }))
  }
  const hechos = []
  for (let i = 0; i < nuevos.length; i += 200) {
    const trozo = nuevos.slice(i, i + 200)
    const { data, error } = await conVariante(COLUMNAS_DESEO, (cols) => supabase.from('user_wants').insert(trozo).select(cols))
    if (error && error.code === '23505') {
      for (const d of trozo) {
        try {
          hechos.push(await anadirDeseo(d))
        } catch (err) {
          if (!err.yaEstaba) throw err
        }
      }
      continue
    }
    if (error) throw traducir(error)
    hechos.push(...(data || []))
  }
  return hechos
}

export async function cambiarDeseo(id, cambios) {
  const { data, error } = await conVariante(COLUMNAS_DESEO, (cols) => supabase.from('user_wants').update(sinVersionSiNoHay(cambios)).eq('id', id).select(cols))
  if (error) throw yaEstaba(error) || traducir(error)
  if (!data?.length) throw new Error('No se ha podido cambiar: ese deseo no es tuyo o ya no existe.')
  return data[0]
}

export async function borrarDeseo(id) {
  const { data, error } = await supabase.from('user_wants').delete().eq('id', id).select('id')
  if (error) throw traducir(error)
  if (!data?.length) throw new Error('No se ha podido quitar: ese deseo no es tuyo o ya no existe.')
}

export const cumpleDeseo = (deseo, copia) =>
  !!deseo && !!copia && deseo.card_id === copia.card_id && (!deseo.idioma || deseo.idioma === copia.idioma) && casaVersion(deseo, copia)

export async function tacharCumplidos(userId, copias) {
  const ids = [...new Set((copias || []).map((c) => c?.card_id).filter(Boolean))]
  if (!userId || !ids.length) return []
  const { data, error } = await conVariante(COLUMNAS_DESEO, (cols) => supabase.from('user_wants').select(cols).eq('user_id', userId).in('card_id', ids))
  if (error) throw traducir(error)
  const cumplidos = (data || []).filter((d) => copias.some((c) => cumpleDeseo(d, c)))
  if (!cumplidos.length) return []
  const { data: fuera, error: fallo } = await supabase.from('user_wants').delete().in('id', cumplidos.map((d) => d.id)).select('id')
  if (fallo) throw traducir(fallo)
  const borrados = new Set((fuera || []).map((f) => f.id))
  return cumplidos.filter((d) => borrados.has(d.id))
}

export async function devolverDeseos(filas) {
  for (const f of filas || []) {
    const { error } = await supabase.from('user_wants').insert(sinVersionSiNoHay({ ...f }))
    if (error && !yaEstaba(error)) throw traducir(error)
  }
}

export async function quienTiene(limite = 200) {
  const { data, error } = await supabase.rpc('intercambios_quien_tiene', { p_limite: limite })
  if (error) throw traducir(error)
  return data || []
}

export async function quienBusca(limite = 200) {
  const { data, error } = await supabase.rpc('intercambios_quien_busca', { p_limite: limite })
  if (error) throw traducir(error)
  return data || []
}

export async function quienDaEsta(cardId, limite = 20) {
  const { data, error } = await supabase.rpc('intercambios_de_carta', { p_card_id: cardId, p_limite: limite })
  if (error) throw traducir(error)
  return data || []
}

// El mejor gradeo que alguien ofrece de cada carta (1599): para la chapa de PSA en
// la miniatura del Mercado, como en el escaparate de una tienda. Sin la migración,
// ninguna (y el Mercado sigue igual).
export async function gradeadasDe(ids) {
  const lista = [...new Set((ids || []).filter(Boolean))].slice(0, 200)
  if (!lista.length) return new Map()
  const { data, error } = await supabase.rpc('mercado_gradeadas', { p_ids: lista })
  if (error || !Array.isArray(data)) return new Map()
  return new Map(data.map((f) => [f.card_id, f.gradeo]))
}

export const FICHERO_MERCADO = 'supabase-migration-mercado.sql'
export let mercadoConTiendas = null
export async function mercado({ market = 'WEST', idioma = null, texto = '', sets = null, soloMias = false, orden = 'nuevo', limite = 60, desde = 0, quien = 'todos' } = {}) {
  const args = {
    p_market: market,
    p_idioma: idioma || null,
    p_texto: texto || null,
    p_sets: sets?.length ? sets : null,
    p_solo_mias: Boolean(soloMias),
    p_orden: orden,
    p_limite: limite,
    p_desde: desde,
  }
  if (mercadoConTiendas !== false) {
    const r = await supabase.rpc('mercado_con_tiendas', { ...args, p_quien: quien })
    if (!r.error) {
      mercadoConTiendas = true
      return r.data || []
    }
    if (!traducir(r.error).sinMigracion) throw traducir(r.error)
    mercadoConTiendas = false
  }
  const { data, error } = await supabase.rpc('intercambios_mercado', args)
  if (error) {
    const e = traducir(error)
    if (e.sinMigracion) e.message = `Falta ejecutar ${FICHERO_MERCADO} en Supabase.`
    throw e
  }
  return data || []
}

export function porPersona(filas) {
  const gente = new Map()
  for (const f of filas || []) {
    if (!gente.has(f.user_id)) {
      gente.set(f.user_id, {
        user_id: f.user_id,
        username: f.username,
        display_name: f.display_name,
        avatar_url: f.avatar_url,
        reciproco: false,
        cartas: [],
      })
    }
    const g = gente.get(f.user_id)
    g.reciproco = g.reciproco || Boolean(f.reciproco)
    g.cartas.push(f)
  }
  return [...gente.values()].sort(
    (a, b) => Number(b.reciproco) - Number(a.reciproco) || b.cartas.length - a.cartas.length ||
      String(a.username || '').localeCompare(String(b.username || ''), 'es')
  )
}
