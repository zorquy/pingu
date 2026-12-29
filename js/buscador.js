import { supabase } from './supabase.js'
import { conVueltaAtras, terminoParaFiltro } from './busqueda.js'
import { precioDeFila, valorDe } from './cardmarket.js'
import { COLUMNAS_RANGO } from './rangos.js'
import { llevaElNumero } from './mi-coleccion/busqueda.js'
import { setsDelCatalogo } from './sets-catalogo.js'
import { buscarComoEnCartas } from './buscar-cartas.js'
import { nombreDeCarta } from './catalogo-series.js'
import { quitarFantasmas } from './tiendas-fantasma.js'
import { urlDeLogo } from './carta-ruta.js'
import { buscarProductos } from './productos-valor.js'
import { expansionesQueCasan, mejorResultado, esPersona, sinArroba } from './buscador-puro.js'

export const COLUMNAS_CARTA = 'id, market, set_id, local_id, name, name_es, name_en, image_path, image_tcggo, tcg_sets(name, name_en, serie_id, release_date, oculto)'
// El de la pestaña Buscar de Cartas: con 120 de vuelta, «hay más, afina».
export const TOPE_CARTAS = 120
const EN_JAPONES = 8

export function ordenarPorExpansion(lista, { numero = null, prefijo = null } = {}, sets = []) {
  const fechaDeSet = new Map(sets.map((s) => [s.id, s.release_date]))
  const fecha = (c) => String(c.tcg_sets?.release_date || fechaDeSet.get(c.set_id) || '')
  const impreso = (c) => (numero && llevaElNumero(c.local_id, numero, prefijo) ? 1 : 0)
  const conNumero = new Set(lista.filter(impreso).map((c) => c.set_id))
  const enSet = (c) => (conNumero.has(c.set_id) ? 1 : 0)
  const n = (c) => parseInt(String(c.local_id || '').replace(/\D+/g, ''), 10) || 0
  return [...lista].sort((x, y) =>
    enSet(y) - enSet(x) ||
    fecha(y).localeCompare(fecha(x)) ||
    String(x.set_id).localeCompare(String(y.set_id)) ||
    impreso(y) - impreso(x) ||
    nombreDeCarta(x).localeCompare(nombreDeCarta(y), 'es') ||
    n(x) - n(y))
}

export const GRUPOS = [
  ['cartas', 'Cartas'],
  // Las expansiones (972, B1: «151», «obsidiana», «MEW»).
  ['expansiones', 'Expansiones'],
  // Los productos sellados (968, Sergio: «tampoco busca sellado»).
  ['productos', 'Productos'],
  ['guias', 'Guías'],
  ['noticias', 'Noticias'],
  ['temas', 'Foro'],
  ['gente', 'Gente'],
]

async function articulos(kind, crudo, limite) {
  const patron = `%${terminoParaFiltro(crudo)}%`
  const base = () => {
    const q = supabase.from('guides').select('slug, title, description, cover_emoji, kind, published_at').not('published_at', 'is', null).eq('kind', kind)
    return kind === 'news' ? q.order('published_at', { ascending: false }) : q
  }
  const { data, error } = await conVueltaAtras(
    () => base().ilike('search_norm', patron).limit(limite),
    () => base().ilike('title', `%${crudo.replace(/[,()%]/g, ' ')}%`).limit(limite)
  )
  if (error) throw error
  return data || []
}

const CONSULTAS = {
  async cartas(crudo, limite) {
    const sets = await setsDelCatalogo('WEST', { cliente: supabase }).catch(() => [])
    const japonesas = setsDelCatalogo('JP', { cliente: supabase })
      .catch(() => [])
      .then((setsJp) => buscarComoEnCartas(crudo, TOPE_CARTAS, { columnas: COLUMNAS_CARTA, market: 'JP', sets: setsJp }))
      .then(async (r) => {
        // Las primeras, con su precio (1740). Lo parecido y las versiones no son «lo mismo, en japonés».
        const filas = r.parecidas || r.version ? [] : ordenarPorExpansion(r.lista, r.leida).slice(0, EN_JAPONES)
        const { data } = filas.length ? await supabase.from('tcg_card_prices').select('*').in('card_id', filas.map((c) => c.id)) : {}
        const porId = new Map((data || []).map((p) => [p.card_id, p]))
        for (const c of filas) c.valor = valorDe(precioDeFila(porId.get(c.id)), 'ja')
        return { total: r.lista.length, hayMas: r.lista.length >= TOPE_CARTAS, filas }
      })
      .catch(() => null)
    const { lista, porIlustrador, parecidas, version, leida } = await buscarComoEnCartas(crudo, TOPE_CARTAS, { columnas: COLUMNAS_CARTA, market: 'WEST', sets })
    const todas = ordenarPorExpansion(lista, leida, sets)
    // B2: la carta que lo escrito señala, arriba y en grande.
    const mejor = mejorResultado(todas, leida)
    const cartas = todas.slice(0, limite)
    if (mejor && !cartas.includes(mejor)) cartas.unshift(mejor)
    // Buscada una versión (1730), el precio de la corriente sería el de otra cosa.
    if (cartas.length && !version) {
      const { data: precios } = await supabase.from('tcg_card_prices').select('*').in('card_id', cartas.map((c) => c.id))
      const porId = new Map((precios || []).map((p) => [p.card_id, p]))
      for (const c of cartas) c.valor = valorDe(precioDeFila(porId.get(c.id)), 'es')
    }
    // El logo de su expansión, para la cabecera de cada grupo en /buscar.
    const porSet = new Map(sets.map((x) => [x.id, x]))
    for (const c of cartas) {
      const set = porSet.get(c.set_id)
      c.logosDelSet = set ? [set.logo_tcggo, set.logo_scrydex, urlDeLogo(set.logo_path, 'WEST'), set.symbol_scrydex].filter(Boolean) : []
    }
    const nombres = [...new Set(todas.slice(0, 80).map((c) => nombreDeCarta(c)))]
    return { filas: cartas, total: todas.length, hayMas: lista.length >= TOPE_CARTAS, porIlustrador, parecidas, mejor, nombres, japon: await japonesas }
  },
  // Los dos catálogos; de la lista de sets que ya baja la web (la CDN).
  async expansiones(crudo, limite) {
    const [west, jp] = await Promise.all([
      setsDelCatalogo('WEST', { cliente: supabase }),
      setsDelCatalogo('JP', { cliente: supabase }).catch(() => []),
    ])
    const r = expansionesQueCasan([...(west || []), ...(jp || [])], crudo, limite)
    for (const s of r.filas) s.logosDelSet = [s.logo_tcggo, s.logo_scrydex, urlDeLogo(s.logo_path, s.market || 'WEST'), s.symbol_scrydex].filter(Boolean)
    return { filas: r.filas, total: r.total, hayMas: false }
  },
  async productos(crudo, limite) {
    const { data, error } = await buscarProductos(crudo, { limite: limite + 1 })
    if (error) throw error
    const filas = data || []
    return { filas: filas.slice(0, limite), hayMas: filas.length > limite }
  },
  guias: (crudo, limite) => articulos('guide', crudo, limite),
  noticias: (crudo, limite) => articulos('news', crudo, limite),
  async temas(crudo, limite) {
    const patron = `%${terminoParaFiltro(crudo)}%`
    const { data: foros } = await supabase.from('forum_boards').select('id, is_hidden')
    const visibles = (foros || []).filter((f) => !f.is_hidden).map((f) => f.id)
    const base = () => (visibles.length ? supabase.from('forum_threads').select('id, title').in('board_id', visibles) : supabase.from('forum_threads').select('id, title'))
    const { data, error } = await conVueltaAtras(
      () => base().ilike('search_norm', patron).limit(limite),
      () => base().ilike('title', `%${crudo.replace(/[,()%]/g, ' ')}%`).limit(limite)
    )
    if (error) throw error
    return data || []
  },
  async gente(crudo, limite) {
    const plegado = terminoParaFiltro(crudo)
    const escrito = crudo.replace(/[,()%*\s]/g, '')
    if (!plegado) return []
    const { data, error } = await supabase
      .from('user_profiles')
      // Con el rango: el nombre se pinta con su color (la 386).
      .select(`id, username, display_name, avatar_url, ${COLUMNAS_RANGO}`)
      .or(`username.ilike.${escrito || plegado}*,search_norm.ilike.*${plegado}*`)
      .neq('is_banned', true)
      .order('username')
      .limit(limite)
    if (error) throw error
    // Sin la tienda de pruebas (1245).
    return quitarFantasmas(data || [])
  },
}

export async function buscarTodo(crudo, { limite = 4, grupos = GRUPOS.map(([g]) => g) } = {}) {
  let texto = String(crudo || '').trim()
  const salida = {}
  // B6: «@ibai» es una persona, y solo se pregunta a la gente.
  if (esPersona(texto)) {
    texto = sinArroba(texto)
    grupos = ['gente']
  }
  if (texto.length < 2) return salida
  await Promise.all(
    grupos.map(async (g) => {
      try {
        const r = await CONSULTAS[g](texto, limite)
        salida[g] = Array.isArray(r) ? { filas: r } : r
      } catch {
        salida[g] = { error: true }
      }
    })
  )
  if (Object.values(salida).every((g) => !g.error)) {
    const total = Object.values(salida).reduce((n, g) => n + (g.filas?.length || 0), 0)
    import('./busquedas-apunte.js').then((m) => m.apuntarBusqueda(texto, total)).catch(() => {})
  }
  return salida
}

export function todoVacio(resultado) {
  const grupos = Object.values(resultado || {})
  // Las cartas japonesas (972) también son algo que enseñar.
  return grupos.length > 0 && grupos.every((g) => !g.error && !g.filas?.length && !g.japon?.total)
}

const CLAVE = 'pokedoc-busquedas'
const MAXIMO = 6

export function recordarBusqueda(texto, almacen = globalThis.localStorage) {
  const t = String(texto || '').trim()
  if (t.length < 2) return
  try {
    const antes = leerRecientes(almacen).filter((x) => x.toLowerCase() !== t.toLowerCase())
    almacen.setItem(CLAVE, JSON.stringify([t, ...antes].slice(0, MAXIMO)))
  } catch {}
}

export function leerRecientes(almacen = globalThis.localStorage) {
  try {
    const v = JSON.parse(almacen.getItem(CLAVE) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAXIMO) : []
  } catch {
    return []
  }
}

// Quitar UNA (la × de su chip, 1147).
export function olvidarReciente(texto, almacen = globalThis.localStorage) {
  const t = String(texto || '').trim().toLowerCase()
  try {
    almacen.setItem(CLAVE, JSON.stringify(leerRecientes(almacen).filter((x) => x.toLowerCase() !== t)))
  } catch {}
}

export function olvidarRecientes(almacen = globalThis.localStorage) {
  try {
    almacen.removeItem(CLAVE)
  } catch {}
}
