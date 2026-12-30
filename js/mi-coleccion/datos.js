import { supabase } from '../supabase.js'
import { exitoDeColeccion } from '../exito.js'
import * as enNavegador from '../coleccion-local.js'
import { urlDePrecio, precioDe, precioDeFila, claveDeLinea, valorDeLinea } from '../cardmarket.js'
import { MERCADO_POR_DEFECTO } from '../mercados.js'
import { deSetVisible } from '../catalogo-series.js'
import { varianteDeEtiqueta, esFilaDeLaCarta, esClasica } from './variantes.js'
import { COLUMNAS_CARTA_DE_SET, COLUMNAS_VERSION, COLUMNAS_A_MANO, faltanColumnasAMano as faltanEn } from './columnas-set.js'

export const FICHERO_MIGRACION = 'supabase-migration-mi-coleccion.sql'

export function traducir(error) {
  if (!error) return null
  const sin = ['PGRST202', 'PGRST205', '42P01', '42703'].includes(error.code) || /does not exist|Could not find/i.test(error.message || '')
  const idioma = error.code === '23514' && /_idioma\b/.test(error.message || '')
  const e = new Error(
    idioma
      ? 'Falta ejecutar supabase-migration-911-idiomas-de-set.sql en Supabase: todavía no se puede guardar una carta en ese idioma.'
      : sin
        ? `Falta ejecutar ${FICHERO_MIGRACION} en Supabase.`
        : error.message || 'No se ha podido consultar.'
  )
  e.sinMigracion = sin
  return e
}

const COLUMNAS_BASE = 'id,user_id,card_id,market,idioma,estado,variante,cantidad,gradeo,valor_manual,created_at,updated_at,privado:user_collection_privado(precio_compra,notas)'

let hayCambio = true
export let COLUMNAS_LINEA = `${COLUMNAS_BASE},cambio`

function faltaLaColumnaCambio(error) {
  if (!hayCambio || !error) return false
  const esto = error.code === '42703' || /column .*cambio.* does not exist|'cambio' column/i.test(error.message || '')
  if (!esto) return false
  hayCambio = false
  COLUMNAS_LINEA = COLUMNAS_BASE
  return true
}

// Lo que pagaste y tus notas viven en su tabla, que solo lee su dueño (1698): en `user_collection` salían a cualquiera
// con la colección pública. Se piden junto a la línea y aquí se le devuelven a su sitio; de otra persona, vacías.
const PRIVADAS = ['precio_compra', 'notas']
// Sin la 1698 ejecutada, la consulta entera se rechaza (también un guardado, antes de guardar nada): se repite como antes.
async function conLineas(pedir) {
  const con = COLUMNAS_LINEA
  const r = await pedir(con)
  if (!con.includes('user_collection_privado') || !['PGRST200', 'PGRST205'].includes(r.error?.code) || !/user_collection_privado/.test(r.error.message || '')) return r
  COLUMNAS_LINEA = COLUMNAS_LINEA.replace('privado:user_collection_privado(precio_compra,notas)', PRIVADAS.join(','))
  return pedir(COLUMNAS_LINEA)
}
function conLoPrivado(l) {
  if (!l || !('privado' in l)) return l
  const { privado: p, ...linea } = l, privado = Array.isArray(p) ? p[0] : p
  return { ...linea, precio_compra: privado?.precio_compra ?? null, notas: privado?.notas ?? null }
}
// Lo que devuelve un guardado es de antes de que la base lo mudara: manda lo que se ha enviado.
const reciente = (fila, enviado) => ({ ...conLoPrivado(fila), ...Object.fromEntries(PRIVADAS.filter((k) => k in enviado).map((k) => [k, enviado[k] ?? null])) })
export async function crearLinea(linea) {
  const { data, error } = await conLineas((columnas) => supabase.from('user_collection').insert(linea).select(columnas).single())
  if (error) throw traducir(error)
  return reciente(data, linea)
}

let deTienda = false
let deNavegador = false
export const esColeccionLocal = () => deNavegador
export function usarColeccionLocal() {
  deNavegador = true
}
export const esStockDeTienda = () => deTienda
export function usarStockDeTienda() {
  deTienda = true
}
const COLUMNAS_STOCK = 'id,tienda_id,card_id,market,idioma,estado,variante,gradeo,unidades,coste,precio,ubicacion,visible,notas,created_at,updated_at'
const MAX_UNIDADES = 99999
export const lineaDeStock = (f) =>
  f && {
    id: f.id,
    user_id: f.tienda_id,
    card_id: f.card_id,
    market: f.market,
    idioma: f.idioma,
    estado: f.estado,
    variante: f.variante,
    cantidad: f.unidades,
    gradeo: f.gradeo,
    valor_manual: f.precio == null ? null : Number(f.precio),
    precio_compra: f.coste == null ? null : Number(f.coste),
    notas: f.notas,
    created_at: f.created_at,
    updated_at: f.updated_at,
    cambio: 0,
    ubicacion: f.ubicacion,
    visible: f.visible,
  }
const DE_LINEA = { cantidad: 'unidades', valor_manual: 'precio', precio_compra: 'coste' }
const PROPIAS = ['card_id', 'market', 'idioma', 'estado', 'variante', 'gradeo', 'notas', 'ubicacion', 'visible', 'updated_at']
export function cambiosDeStock(cambios) {
  const o = {}
  for (const [k, v] of Object.entries(cambios || {})) {
    if (v === undefined) continue
    if (DE_LINEA[k]) o[DE_LINEA[k]] = v
    else if (PROPIAS.includes(k)) o[k] = k === 'notas' && v != null ? String(v).slice(0, 300) : v
  }
  if ('unidades' in o) o.unidades = Math.max(0, Math.min(MAX_UNIDADES, Math.round(Number(o.unidades) || 0)))
  return o
}

export function sumaDeStock(ya, nueva) {
  const a = Number(ya?.unidades) || 0
  const b = Math.max(1, Number(nueva?.unidades) || 1)
  const o = { unidades: Math.min(MAX_UNIDADES, a + b) }
  const c1 = ya?.coste == null ? null : Number(ya.coste)
  const c2 = nueva?.coste == null ? null : Number(nueva.coste)
  if (c2 != null) o.coste = c1 == null || a === 0 ? c2 : Math.round(((c1 * a + c2 * b) / (a + b)) * 100) / 100
  if (nueva?.precio != null) o.precio = nueva.precio
  return o
}

async function stockDe(tiendaId, { mercado = null, cardId = null, cardIds = null, conAgotadas = false } = {}) {
  const filas = []
  for (let desde = 0; ; desde += 1000) {
    let q = supabase.from('tienda_stock').select(COLUMNAS_STOCK).eq('tienda_id', tiendaId).not('card_id', 'is', null)
    if (mercado) q = q.eq('market', mercado)
    if (cardId) q = q.eq('card_id', cardId)
    if (cardIds) q = q.in('card_id', cardIds)
    if (!conAgotadas) q = q.gt('unidades', 0)
    const { data, error } = await q.order('created_at', { ascending: false }).range(desde, desde + 999)
    if (error) throw traducir(error)
    filas.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return filas
}

async function escribirStock(id, columnas) {
  // Si esperaba en «Por poner», ponerle precio la saca a la venta (1731). Antes de
  // escribir, para que la línea vuelva ya a la vista.
  if (columnas.precio != null) await supabase.rpc('tienda_poner_a_la_venta', { p_ids: [id], p_precio: columnas.precio })
  const { data, error } = await supabase.from('tienda_stock').update(columnas).eq('id', id).select(COLUMNAS_STOCK)
  if (error) throw traducir(error)
  if (!data?.length) throw new Error('No se ha podido guardar: esa línea no es de tu stock o ya no existe.')
  return lineaDeStock(data[0])
}

async function anadirAlStock(tiendaId, linea, mercado) {
  const nueva = cambiosDeStock({ market: mercado, ...linea })
  const igual = (await stockDe(tiendaId, { cardId: linea.card_id, conAgotadas: true })).find((f) => claveDeLinea(lineaDeStock(f)) === claveDeLinea(linea))
  if (igual) return escribirStock(igual.id, sumaDeStock(igual, nueva))
  const { data, error } = await supabase.from('tienda_stock').insert(nueva).select(COLUMNAS_STOCK).single()
  if (error) throw traducir(error)
  if (!data) throw new Error('No se ha podido guardar en tu stock.')
  return lineaDeStock(data)
}

export async function lineasDe(userId, mercado = 'WEST') {
  if (deNavegador) return enNavegador.lineasDe(mercado)
  if (deTienda) return (await stockDe(userId, { mercado })).map(lineaDeStock)
  const filas = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await conLineas((columnas) => supabase
      .from('user_collection')
      .select(columnas)
      .eq('user_id', userId)
      .eq('market', mercado)
      .order('created_at', { ascending: false })
      .range(desde, desde + 999))
    if (error) {
      if (faltaLaColumnaCambio(error)) {
        desde -= 1000
        continue
      }
      throw traducir(error)
    }
    filas.push(...(data || []).map(conLoPrivado))
    if (!data || data.length < 1000) break
  }
  return filas
}

export const claveDeCarta = (id, market) => `${id}|${market || MERCADO_POR_DEFECTO}`
export const claveDeLineaEnMercado = (l) => claveDeCarta(l?.card_id, l?.market)

export async function lineasDeTodo(userId) {
  if (deNavegador) return enNavegador.lineasDe()
  if (deTienda) return (await stockDe(userId)).map(lineaDeStock)
  const filas = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await conLineas((columnas) => supabase
      .from("user_collection")
      .select(columnas)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(desde, desde + 999))
    if (error) {
      if (faltaLaColumnaCambio(error)) {
        desde -= 1000
        continue
      }
      throw traducir(error)
    }
    filas.push(...(data || []).map(conLoPrivado))
    if (!data || data.length < 1000) break
  }
  return filas
}

export async function cartasPorClaves(lineas) {
  const porMercado = new Map()
  for (const l of lineas || []) {
    if (!l?.card_id) continue
    const m = l.market || MERCADO_POR_DEFECTO
    if (!porMercado.has(m)) porMercado.set(m, new Set())
    porMercado.get(m).add(l.card_id)
  }
  const mapa = new Map()
  for (const [m, ids] of porMercado) {
    const unicos = [...ids]
    for (let i = 0; i < unicos.length; i += 150) {
      const { data, error } = await supabase
        .from("tcg_cards")
        .select(COLUMNAS_CARTA)
        .eq("market", m)
        .in("id", unicos.slice(i, i + 150))
      if (error) throw traducir(error)
      for (const c of data || []) mapa.set(claveDeCarta(c.id, c.market), c)
    }
  }
  return mapa
}

export async function lineasDeCarta(userId, cardId) {
  if (deNavegador) return enNavegador.lineasDeCarta(cardId)
  if (deTienda) return (await stockDe(userId, { cardId })).map(lineaDeStock)
  const { data, error } = await conLineas((columnas) => supabase.from('user_collection').select(columnas).eq('user_id', userId).eq('card_id', cardId))
  if (error) throw traducir(error)
  return (data || []).map(conLoPrivado)
}

export async function anadir(userId, linea, mercado = 'WEST') {
  // Al stock no se tacha nada: lo que una tienda tiene no cumple un deseo suyo.
  if (deTienda) return anadirAlStock(userId, linea, mercado)
  if (deNavegador) return enNavegador.anadir(linea, mercado)
  const existentes = await lineasDeCarta(userId, linea.card_id)
  const igual = existentes.find((l) => claveDeLinea(l) === claveDeLinea(linea))
  let puesta
  if (igual) {
    puesta = await actualizar(igual.id, { cantidad: Math.min(999, igual.cantidad + (linea.cantidad || 1)) })
  } else {
    puesta = await crearLinea({ market: mercado, ...linea })
  }
  await tacharDeseos(userId, [puesta], puesta)
  void exitoDeColeccion(supabase, userId)
  return puesta
}

const tachadosPor = new WeakMap()
const oyentesDeTachar = new Set()
export const deseosTachadosPor = (devuelto) => (devuelto && tachadosPor.get(devuelto)) || []
export function alTacharDeseos(fn) {
  oyentesDeTachar.add(fn)
  return () => oyentesDeTachar.delete(fn)
}
async function tacharDeseos(userId, copias, devuelto) {
  if (!copias?.length) return
  try {
    const { tacharCumplidos } = await import('./cambios.js')
    const filas = await tacharCumplidos(userId, copias)
    if (!filas.length) return
    if (devuelto) tachadosPor.set(devuelto, filas)
    for (const fn of oyentesDeTachar) fn(filas)
  } catch (err) {
    console.warn('No se ha podido quitar de «La quiero»:', err?.message || err)
  }
}

export async function anadirVarias(userId, nuevasLineas, mercado = 'WEST') {
  const porMeter = (nuevasLineas || []).map((l) => ({ cantidad: 1, ...l }))
  const ids = [...new Set(porMeter.map((l) => l.card_id))]
  if (!ids.length) return []
  if (deTienda) {
    const puestas = []
    for (const l of porMeter) puestas.push(await anadirAlStock(userId, l, mercado))
    return puestas
  }
  if (deNavegador) return porMeter.map((l) => enNavegador.anadir(l, mercado))
  const { data, error } = await conLineas((columnas) => supabase
    .from('user_collection')
    .select(columnas)
    .eq('user_id', userId)
    .in('card_id', ids))
  if (error) throw traducir(error)
  const porClave = new Map((data || []).map((l) => [claveDeLinea(l), conLoPrivado(l)]))
  const nuevas = []
  const suben = []
  for (const linea of porMeter) {
    const ya = porClave.get(claveDeLinea(linea))
    if (ya) suben.push({ ya, linea })
    else nuevas.push({ market: mercado, ...linea })
  }
  const puestas = []
  if (nuevas.length) {
    const { data: creadas, error: fallo } = await conLineas((columnas) => supabase
      .from('user_collection')
      .insert(nuevas)
      .select(columnas))
    if (fallo) throw traducir(fallo)
    if (!creadas?.length) throw new Error('No se ha podido guardar: revisa que has iniciado sesión.')
    const quedan = [...nuevas]
    for (const f of creadas) {
      const i = quedan.findIndex((n) => claveDeLinea(n) === claveDeLinea(f))
      puestas.push(reciente(f, i < 0 ? {} : quedan.splice(i, 1)[0]))
    }
  }
  for (const { ya: l, linea } of suben) {
    const cantidad = Math.min(999, (Number(l.cantidad) || 0) + Math.max(1, Number(linea.cantidad) || 1))
    const cambios = { cantidad }
    if (Number(linea.cambio) > 0) cambios.cambio = Math.min(cantidad, (Number(l.cambio) || 0) + Number(linea.cambio))
    puestas.push(await actualizar(l.id, cambios))
  }
  await tacharDeseos(userId, puestas, puestas)
  return puestas
}

export async function actualizar(id, cambios) {
  if (deNavegador) return enNavegador.actualizar(id, cambios)
  if (deTienda) return escribirStock(id, cambiosDeStock(cambios))
  const cuerpo = hayCambio ? cambios : { ...cambios, cambio: undefined }
  // Vaciarlo se dice en su tabla: por la línea, un vacío no borra (quien aún no lo ve lo manda vacío sin querer).
  const vacias = PRIVADAS.filter((k) => k in cambios && cambios[k] == null)
  if (vacias.length) {
    const { error } = await supabase.from('user_collection_privado').update(Object.fromEntries(vacias.map((k) => [k, null]))).eq('linea_id', id)
    if (error?.code !== 'PGRST205' && error) throw traducir(error)
  }
  const { data, error } = await conLineas((columnas) => supabase.from('user_collection').update(cuerpo).eq('id', id).select(columnas))
  if (error) throw traducir(error)
  if (!data?.length) throw new Error('No se ha podido guardar: esa línea no es tuya o ya no existe.')
  return reciente(data[0], cambios)
}

// «Separar una copia» (1599): de una línea con 2 o más, una pasa a su propia línea
// para editarla sola (gradearla, otro estado, otro precio…). Se inserta directa: `anadir`
// la juntaría otra vez con la igual. Una tienda no: su stock va por otro camino.
export async function separarUna(userId, linea) {
  if (deTienda || !linea?.id || (Number(linea.cantidad) || 0) < 2) return null
  if (deNavegador) return enNavegador.separar(linea.id)
  const copia = { user_id: userId, card_id: linea.card_id, market: linea.market || 'WEST', idioma: linea.idioma, estado: linea.estado, variante: linea.variante || 'normal', gradeo: linea.gradeo || null, valor_manual: linea.valor_manual ?? null, precio_compra: linea.precio_compra ?? null, cantidad: 1 }
  const nueva = await crearLinea(copia)
  const quedan = Number(linea.cantidad) - 1
  try {
    const queda = await actualizar(linea.id, { cantidad: quedan, cambio: Math.min(Number(linea.cambio) || 0, quedan) })
    return { queda, nueva }
  } catch (err) {
    // Si no se ha podido bajar la otra, se deshace: mejor nada que una copia de más.
    await supabase.from('user_collection').delete().eq('id', nueva.id)
    throw err
  }
}

export async function borrar(id) {
  if (deNavegador) return enNavegador.borrar(id)
  const { data, error } = await supabase.from(deTienda ? 'tienda_stock' : 'user_collection').delete().eq('id', id).select('id')
  if (error) throw traducir(error)
  if (!data?.length) throw new Error('No se ha podido borrar: esa línea no es tuya o ya no existe.')
}

export const COLUMNAS_CARTA = 'id,market,set_id,local_id,name,name_es,name_en,image_path,image_scrydex,image_tcggo,rarity,rarity_en,category,variants,illustrator,types,dex_ids,trainer_type,energy_type,cm_id_product_propio,tp_id_product_propio,tcg_sets(id,name,name_en,serie_id,serie_name_en,release_date,card_count_official,card_count_total,logo_path,tcg_online_code,oculto)'

export async function cartasPorIds(ids, mercado = 'WEST') {
  const unicos = [...new Set(ids.filter(Boolean))]
  const mapa = new Map()
  for (let i = 0; i < unicos.length; i += 150) {
    const { data, error } = await supabase.from('tcg_cards').select(COLUMNAS_CARTA).eq('market', mercado).in('id', unicos.slice(i, i + 150))
    if (error) throw traducir(error)
    for (const c of data || []) mapa.set(c.id, c)
  }
  return mapa
}

export async function cartasPorCardmarket(ids, mercado = 'WEST') {
  const unicos = [...new Set((ids || []).map(Number).filter((n) => n > 0))]
  const mapa = new Map()
  const poner = (cm, carta, variante) => {
    if (!mapa.has(cm)) mapa.set(cm, [])
    const lista = mapa.get(cm)
    if (!lista.some((x) => x.carta.id === carta.id && x.variante === variante)) lista.push({ carta, variante })
  }
  const deVersion = []
  for (let i = 0; i < unicos.length; i += 150) {
    const trozo = unicos.slice(i, i + 150)
    const [a, b] = await Promise.all([
      supabase.from('tcg_cards').select(COLUMNAS_CARTA).eq('market', mercado).in('cm_id_product_propio', trozo),
      supabase.from('tcg_card_versions').select('card_id,cm_id_product,etiqueta').eq('market', mercado).in('cm_id_product', trozo),
    ])
    if (a.error) throw traducir(a.error)
    for (const c of a.data || []) poner(Number(c.cm_id_product_propio), c, null)
    // Sin la tabla de versiones (una base vieja) se sigue con las cartas.
    if (!b.error) deVersion.push(...(b.data || []))
  }
  const faltan = deVersion.map((v) => v.card_id)
  const cartas = faltan.length ? await cartasPorIds(faltan, mercado) : new Map()
  for (const v of deVersion) {
    const c = cartas.get(v.card_id)
    if (c) poner(Number(v.cm_id_product), c, varianteDeEtiqueta(v.etiqueta))
  }
  return mapa
}

export async function cartasDeSet(setId, mercado = 'WEST') {
  const { data, error } = await supabase
    .from('tcg_cards')
    // La lista, en `columnas-set.js` (978): la comparte la función de la CDN.
    .select(COLUMNAS_CARTA_DE_SET)
    .eq('market', mercado)
    .eq('set_id', setId)
    .limit(1000)
  if (error) throw traducir(error)
  return data || []
}

export async function cartasDeSetsDesdeLaCdn(ids, mercado = 'WEST', { fetchImpl = fetch } = {}) {
  try {
    const res = await fetchImpl(`/.netlify/functions/cartas-set?market=${encodeURIComponent(mercado)}&sets=${encodeURIComponent(ids.join(','))}`, { signal: AbortSignal.timeout(4000) })
    if (!res.ok) return null
    const r = await res.json()
    if (!Array.isArray(r?.cartas) || !Array.isArray(r?.versiones)) return null
    return { cartas: r.cartas, versiones: registrarVersiones(r.versiones) }
  } catch {
    return null
  }
}

export async function cartasDeSets(ids, mercado = 'WEST') {
  const listas = await Promise.all(ids.map((id) => cartasDeSet(id, mercado)))
  return listas.flat()
}

export async function preciosGuardados(ids) {
  const unicos = [...new Set(ids.filter(Boolean))]
  const mapa = new Map()
  for (let i = 0; i < unicos.length; i += 150) {
    const { data, error } = await supabase.from('tcg_card_prices').select('*').in('card_id', unicos.slice(i, i + 150))
    if (error) {
      if (traducir(error).sinMigracion) return mapa
      throw traducir(error)
    }
    for (const f of data || []) mapa.set(f.card_id, f)
  }
  return mapa
}

export async function historicoDeCartas(ids, desde, { hasta = null, porTanda = 150, tope = null } = {}) {
  const unicos = [...new Set((ids || []).filter(Boolean))]
  const filas = []
  for (let i = 0; i < unicos.length; i += porTanda) {
    let q = supabase.from('tcg_card_history').select('card_id,dia,cm_low,cm_low_es,cm_low_en,cm_low_de,cm_low_fr,cm_low_it,cm_low_ja').in('card_id', unicos.slice(i, i + porTanda)).gte('dia', desde)
    if (hasta) q = q.lte('dia', hasta)
    q = q.order('dia')
    if (tope) q = q.limit(tope)
    const { data, error } = await q
    if (error) {
      if (traducir(error).sinMigracion) return filas
      throw traducir(error)
    }
    filas.push(...(data || []))
  }
  return filas
}

const dia = (ms) => new Date(ms).toISOString().slice(0, 10)
export async function historicoDeExtremos(ids, desde, { hoy = Date.now() } = {}) {
  const unicos = [...new Set((ids || []).filter(Boolean))]
  const d0 = new Date(`${String(desde).slice(0, 10)}T00:00:00Z`).getTime()
  const [primeros, ultimos] = await Promise.all([
    historicoDeCartas(unicos, dia(d0), { hasta: dia(d0 + 2 * 86_400_000) }),
    historicoDeCartas(unicos, dia(hoy - 2 * 86_400_000)),
  ])
  const conPrincipio = new Set(primeros.map((f) => f.card_id))
  const conFinal = new Set(ultimos.map((f) => f.card_id))
  const faltan = unicos.filter((id) => conFinal.has(id) && !conPrincipio.has(id))
  const tardias = faltan.length
    ? await historicoDeCartas(faltan, dia(d0 + 3 * 86_400_000), { hasta: dia(hoy - 3 * 86_400_000), porTanda: 25, tope: 1000 })
    : []
  // De las tardías, solo la PRIMERA foto de cada carta.
  const primeraDe = new Map()
  for (const f of tardias) if (!primeraDe.has(f.card_id)) primeraDe.set(f.card_id, f)
  return [...primeros, ...primeraDe.values(), ...ultimos]
}

export async function alertasActivas(userId, limite = 50) {
  const { data, error } = await supabase.from('user_price_alerts').select('id,card_id,market,idioma,tipo,umbral,created_at').eq('user_id', userId).eq('activo', true).order('created_at', { ascending: false }).limit(limite)
  if (error) {
    if (traducir(error).sinMigracion) return []
    throw traducir(error)
  }
  return data || []
}

const enVivo = new Map()
export function preciosEnVivo(cardId) {
  if (!enVivo.has(cardId)) {
    enVivo.set(
      cardId,
      fetch(urlDePrecio(cardId), { headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => (c ? { pricing: c.pricing || null, variants: c.variants || null } : null))
        .catch(() => null)
    )
  }
  return enVivo.get(cardId)
}

export function precioDeLinea(linea, guardados, vivos) {
  const reverse = linea.variante === 'reverse'
  // La versión entera (586): TCGplayer da un precio por cada una.
  const variante = linea.variante || 'normal'
  const suyas = (versionesPorCarta.get(linea.card_id) || []).filter((f) => !esFilaDeLaCarta(f) && varianteDeEtiqueta(f.etiqueta) === variante)
  const version = suyas.find((f) => tieneCifras(precioDeFila(f, { reverse: false, variante: 'normal' }))) || suyas[0]
  if (version) {
    const p = precioDeFila(!version.cm_id_product && version.link_cm ? { ...version, cm_url: version.link_cm } : version, { reverse: false, variante: 'normal' })
    if (tieneCifras(p)) return p
    if (version.origen === 'mano') return p || (version.link_cm ? { idProduct: null, url: version.link_cm, desde: null, tendencia: null, media30: null, media7: null, actualizado: null, reverse: false, prestado: false, usd: null, dudoso: false } : null)
    if (version.origen === 'edicion') {
      const fila = guardados.get(linea.card_id)
      const mismo = version.cm_id_product && Number(fila?.cm_id_product) === Number(version.cm_id_product) && variante !== 'primera'
      if (!mismo) return p
    }
    if (version.origen !== 'edicion' && !esClasica(variante)) return p
  }
  const guardado = precioDeFila(guardados.get(linea.card_id), { reverse, variante })
  if (tieneCifras(guardado)) return guardado
  const v = vivos.get(linea.card_id)
  const vivo = v ? precioDe(v.pricing, { reverse, variante }) : null
  if (tieneCifras(vivo)) return vivo
  return guardado || vivo
}

let sinColumnasAMano = false
const columnasDeVersion = () => (sinColumnasAMano ? COLUMNAS_VERSION : COLUMNAS_VERSION + COLUMNAS_A_MANO)
const faltanColumnasAMano = (error) => !sinColumnasAMano && faltanEn(`${error?.code} ${error?.message}`)
const versionesPorCarta = new Map()
export function registrarVersiones(filas) {
  for (const f of filas || []) {
    if (!f?.card_id) continue
    const l = versionesPorCarta.get(f.card_id) || []
    if (!l.some((x) => x.tcggo_id === f.tcggo_id)) l.push(f)
    versionesPorCarta.set(f.card_id, l)
  }
  return filas || []
}
export const versionesRegistradas = (cardId) => versionesPorCarta.get(cardId) || []
export function actualizarVersiones(filas, carta = null) {
  const porId = new Map((filas || []).filter((f) => f?.card_id && f.tcggo_id != null).map((f) => [`${f.card_id}|${f.tcggo_id}`, f]))
  if (!porId.size) return []
  const cambia = (lista) => (lista || []).map((x) => porId.get(`${x.card_id}|${x.tcggo_id}`) || x)
  for (const f of porId.values()) versionesPorCarta.set(f.card_id, cambia(versionesPorCarta.get(f.card_id)))
  for (const f of porId.values()) if (!versionesPorCarta.get(f.card_id).some((x) => x.tcggo_id === f.tcggo_id)) versionesPorCarta.get(f.card_id).push(f)
  if (carta && Array.isArray(carta.versiones)) carta.versiones = cambia(carta.versiones)
  return [...porId.values()]
}

const versionesPedidasAhora = new Set()
const DIAS_DE_VERSION = 7
export const versionDeTcggo = (f) => Number(f?.tcggo_id) > 0 && !['mano', 'edicion', 'tcgdex'].includes(f?.origen || '')
export function faltanIdiomasDeVersiones(filas, ahora = Date.now()) {
  const suyas = (filas || []).filter(versionDeTcggo)
  const conIdioma = (f) => ['cm_low_es', 'cm_low_en', 'cm_low_de', 'cm_low_fr', 'cm_low_it', 'cm_low_ja'].some((k) => Number(f[k]) > 0)
  const vieja = (f) => !f.actualizado_at || (ahora - new Date(f.actualizado_at).getTime()) / 86_400_000 > DIAS_DE_VERSION
  return suyas.some((f) => !conIdioma(f) || vieja(f))
}
export async function pedirVersionesAhora(cardId, market = MERCADO_POR_DEFECTO, { filas = null, carta = null, fetchImpl = fetch } = {}) {
  if (!cardId || versionesPedidasAhora.has(cardId)) return null
  if (!faltanIdiomasDeVersiones(filas || versionesPorCarta.get(cardId) || [])) return null
  versionesPedidasAhora.add(cardId)
  let nuevas
  try {
    const res = await fetchImpl(`/.netlify/functions/tcggo-versiones-ahora?card=${encodeURIComponent(cardId)}&market=${encodeURIComponent(market || MERCADO_POR_DEFECTO)}`)
    if (!res.ok) return null
    nuevas = (await res.json())?.filas
  } catch {
    return null
  }
  if (!Array.isArray(nuevas) || !nuevas.length) return null
  return actualizarVersiones(nuevas, carta)
}

export async function versionesDeSets(setIds, mercado = MERCADO_POR_DEFECTO) {
  const ids = [...new Set((setIds || []).filter(Boolean))]
  if (!ids.length) return []
  const todas = []
  for (let desde = 0; desde < 20000; desde += 1000) {
    const { data, error } = await supabase.from('tcg_card_versions').select(columnasDeVersion()).eq('market', mercado).in('set_id', ids).order('tcggo_id').range(desde, desde + 999)
    if (error && faltanColumnasAMano(error)) { sinColumnasAMano = true; desde -= 1000; continue }
    if (error) break
    todas.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return registrarVersiones(todas)
}

export async function versionesDeCartas(cardIds) {
  const ids = [...new Set((cardIds || []).filter(Boolean))]
  const todas = []
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await supabase.from('tcg_card_versions').select(columnasDeVersion()).in('card_id', ids.slice(i, i + 150)).order('tcggo_id').limit(1000)
    if (error && faltanColumnasAMano(error)) { sinColumnasAMano = true; i -= 150; continue }
    if (error) break
    todas.push(...(data || []))
  }
  return registrarVersiones(todas)
}

const LLAVE_VALOR = 'pd-valor-oficial'
export const VIGENCIA_VALOR_MS = 10 * 60 * 1000

export function firmaDeLineas(lineas) {
  const partes = (lineas || []).map((l) => [l.card_id, l.variante || 'normal', l.idioma || '', Number(l.cantidad) || 1, l.gradeo || '', l.valor_manual ?? ''].join('|')).sort()
  let h = 2166136261
  const t = partes.join(';')
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619)
  return `${partes.length}:${(h >>> 0).toString(36)}`
}

function valorGuardado(userId, firma, ahora = Date.now()) {
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(LLAVE_VALOR) || 'null')
    return v && v.uid === userId && v.firma === firma && Number.isFinite(v.total) && ahora - v.at >= 0 && ahora - v.at < VIGENCIA_VALOR_MS ? v.total : null
  } catch {
    return null
  }
}

function guardarValor(userId, firma, total) {
  try {
    globalThis.localStorage?.setItem(LLAVE_VALOR, JSON.stringify({ uid: userId, firma, total, at: Date.now() }))
  } catch { /* sin almacén, cada página suma: con los mismos datos, lo mismo */ }
}

export async function valorComoElPanel(userId, { lineas: dadas = null } = {}) {
  const lineas = dadas || (await lineasDeTodo(userId))
  if (!lineas.length) return { total: 0, lineas: 0 }
  const firma = firmaDeLineas(lineas)
  const yaSumado = valorGuardado(userId, firma)
  if (yaSumado != null) return { total: yaSumado, lineas: lineas.length, firma }
  const conVersion = [...new Set(lineas.filter((l) => l.variante && l.variante !== 'normal').map((l) => l.card_id))]
  const [guardados] = await Promise.all([
    preciosGuardados(lineas.map((l) => l.card_id)),
    conVersion.length ? versionesDeCartas(conVersion).catch(() => []) : [],
  ])
  const total = Math.round(valorDeLineas(lineas, guardados) * 100) / 100
  guardarValor(userId, firma, total)
  return { total, lineas: lineas.length, firma }
}

export function valorDeLineas(lineas, guardados, vivos = new Map()) {
  let total = 0
  for (const l of lineas || []) total += valorDeLinea(l, precioDeLinea(l, guardados, vivos)) || 0
  return total
}

export const tieneCifras = (p) => Boolean(p && (p.porIdioma || p.tpEur || p.tendencia || p.media30 || p.desde || p.usd?.mercado || p.usd?.desde))

export async function pokedexResumen(mercado = 'WEST') {
  const { data, error } = mercado === 'WEST'
    ? await supabase.rpc('pokedex_resumen')
    : await supabase.rpc('pokedex_resumen', { p_market: mercado })
  if (error) {
    if (traducir(error).sinMigracion) return []
    throw traducir(error)
  }
  return data || []
}

export async function cartasDeEspecie(dex, limite = 300, mercado = 'WEST') {
  const { data, error } = await supabase
    .from('tcg_cards')
    .select(COLUMNAS_CARTA)
    .eq('market', mercado)
    .contains('dex_ids', [Number(dex)])
    .limit(limite)
  if (error) {
    if (traducir(error).sinMigracion) return []
    throw traducir(error)
  }
  // Las de un set escondido, fuera (826): las tuyas las añade quien llama.
  return (data || []).filter(deSetVisible)
}

// Las mecánicas (1759): cuántas hay de cada una y las cartas de una. Van de mil en mil (la ex
// pasa de ochocientas) y traen lo mismo que las de un Pokémon.
export async function mecanicasResumen(mercado = 'WEST') {
  const { data, error } = await supabase.rpc('mecanicas_resumen', { p_market: mercado })
  if (error) throw traducir(error)
  return new Map((data || []).map((f) => [f.mecanica, Number(f.cartas)]))
}

export async function cartasDeMecanica(id, mercado = 'WEST') {
  const todas = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase.rpc('cartas_de_mecanica', { p_mecanica: id, p_market: mercado }).select(COLUMNAS_CARTA).order('id').range(desde, desde + 999)
    if (error) throw traducir(error)
    todas.push(...(data || []))
    if ((data || []).length < 1000) return todas.filter(deSetVisible)
  }
}

// Quién más sale en la ilustración de una carta (1760): [{ dex, leve }]: primero los que están de verdad; `leve` es un muñeco, un dibujo, una silueta…
export async function cameosDeCarta(id, mercado = 'WEST') {
  const { data, error } = await supabase.from('tcg_cameos').select('dex,leve').eq('card_id', id).eq('market', mercado || 'WEST').limit(60)
  // Sin la tabla (o sin red) la carta se enseña igual, sin este apartado.
  if (error) return []
  return (data || []).sort((a, b) => Number(a.leve) - Number(b.leve) || a.dex - b.dex)
}

// Las cartas de OTROS en las que sale este Pokémon (1760): primero donde está de verdad (`cameo: 1`)
// y luego donde es un dibujo, un muñeco o una silueta (`cameo: 2`). Sin la tabla, ninguna.
export async function cameosDeEspecie(dex, mercado = 'WEST') {
  const { data, error } = await supabase.from('tcg_cameos').select(`leve,tcg_cards!inner(${COLUMNAS_CARTA})`).eq('dex', dex).eq('market', mercado).order('card_id').limit(1000)
  if (error) return []
  return (data || []).filter((x) => x.tcg_cards).map((x) => ({ ...x.tcg_cards, cameo: x.leve ? 2 : 1 })).filter(deSetVisible)
}

export async function valorHistorico(userId, dias = 730) {
  const desde = new Date(Date.now() - dias * 86400000).toISOString().slice(0, 10)
  const { data, error } = await supabase
    .from('user_collection_value')
    .select('dia,valor,copias,distintas,sin_precio')
    .eq('user_id', userId)
    .gte('dia', desde)
    .order('dia', { ascending: true })
  if (error) {
    if (traducir(error).sinMigracion) return []
    throw traducir(error)
  }
  return data || []
}

// ── Perfil: colección pública o privada ──
export async function perfilPorUsuario(username) {
  const { data, error } = await supabase.from('user_profiles').select('id,username,display_name,coleccion_publica').eq('username', username).maybeSingle()
  if (error) throw traducir(error)
  return data
}

export async function ponerPublica(userId, publica) {
  const { data, error } = await supabase.from('user_profiles').update({ coleccion_publica: publica }).eq('id', userId).select('coleccion_publica')
  if (error) throw traducir(error)
  if (!data?.length) throw new Error('No se ha podido cambiar.')
  return data[0].coleccion_publica
}

export async function quienLaTiene(cardId, { todos = false } = {}) {
  if (todos) {
    const r = await supabase.rpc('coleccion_quien_la_tiene_todos', { p_card_id: cardId, p_limite: 12 })
    if (!r.error) return r.data || []
    if (!traducir(r.error).sinMigracion) throw traducir(r.error)
  }
  const { data, error } = await supabase.rpc('coleccion_quien_la_tiene', { p_card_id: cardId })
  if (error) {
    if (traducir(error).sinMigracion) return []
    throw traducir(error)
  }
  return data || []
}

export async function favoritosDeSets(userId) {
  const { data, error } = await supabase.from('collection_favorite_sets').select('set_id').eq('user_id', userId)
  if (error) {
    if (traducir(error).sinMigracion) return null
    throw traducir(error)
  }
  return new Set((data || []).map((f) => f.set_id))
}

export async function marcarFavorito(userId, setId, favorito) {
  const q = favorito
    ? supabase.from('collection_favorite_sets').upsert({ user_id: userId, set_id: setId })
    : supabase.from('collection_favorite_sets').delete().eq('user_id', userId).eq('set_id', setId)
  const { error } = await q
  if (error) throw traducir(error)
}
