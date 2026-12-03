import { supabase } from './supabase.js'
import { marcasLegales } from './carta-legalidad.js'
import { normalizeSearch } from './texto.js'
import { esEnergiaBasica } from './constructor/nucleo.js'
import { impresionBase, impresionMasComun, juntarReimpresiones, fueraDeLaColeccion } from './impresion-canonica.js'

const oficiales = new Map() // set_id → cartas de la colección oficial (0 = no se sabe)
const hermanas = new Map() // `${set_id}|${name_key}` → filas

async function cuentasOficiales(setIds) {
  const faltan = [...new Set(setIds)].filter((s) => s && !oficiales.has(s))
  if (faltan.length) {
    const consulta = supabase
      .from('tcg_sets')
      .select('id,card_count_official')
      .in('id', faltan)
      .then(({ data }) => new Map((data || []).map((s) => [s.id, Number(s.card_count_official) || 0])))
      .catch(() => new Map())
    for (const s of faltan) oficiales.set(s, consulta.then((m) => m.get(s) || 0))
  }
  const cuentas = new Map()
  for (const s of new Set(setIds)) if (s) cuentas.set(s, await oficiales.get(s))
  return cuentas
}

async function impresionesHermanas(setId, claves, columnas) {
  const faltan = claves.filter((k) => !hermanas.has(`${setId}|${k}`))
  if (faltan.length) {
    const consulta = supabase
      .from('tcg_cards')
      .select(`${columnas},attacks`)
      .eq('set_id', setId)
      .in('name_key', faltan)
      .limit(200)
      .then(({ data }) => data || [])
      .catch(() => [])
    for (const k of faltan) hermanas.set(`${setId}|${k}`, consulta.then((filas) => filas.filter((f) => f.name_key === k)))
  }
  return (await Promise.all(claves.map((k) => hermanas.get(`${setId}|${k}`)))).flat()
}

const reimpresiones = new Map() // `${columnas}|${nombre normalizado}` → filas
const fechas = new Map() // set_id → { fecha, codigo } (fecha de salida y código de TCG Live)
const COLUMNAS_DE_RAREZA = 'id,set_id,local_id,name,name_es,name_en,name_key,category,image_path,image_scrydex,image_tcggo,rarity,rarity_en,regulation_mark,hp,attacks'

const trozos = (lista) => {
  const fuera = []
  let nivel = 0
  let actual = ''
  for (const ch of String(lista || '')) {
    if (ch === ',' && nivel === 0) {
      fuera.push(actual)
      actual = ''
      continue
    }
    if (ch === '(') nivel++
    else if (ch === ')') nivel = Math.max(0, nivel - 1)
    actual += ch
  }
  fuera.push(actual)
  return fuera.map((c) => c.trim()).filter(Boolean)
}
function columnasCon(columnas) {
  const todas = new Set([...trozos(columnas), ...trozos(COLUMNAS_DE_RAREZA)])
  return [...todas].join(',')
}

const NOMBRES_POR_CONSULTA = 8

function consultaDeReimpresiones(claves, nombres, sel) {
  const pedir = () => supabase.from('tcg_cards').select(sel).eq('market', 'WEST')
  return Promise.all([
    pedir().in('name_key', claves).limit(1000),
    nombres.length ? pedir().in('name_es', nombres).limit(1000) : { data: [] },
  ]).then(([a, b]) => [...(a.data || []), ...(b.data || [])])
}

async function reimpresionesDe(cartas, columnas) {
  const conReimpresiones = cartas.filter((c) => !esEnergiaBasica(c))
  const nombresDe = (c) => [...new Set([c.name_key, normalizeSearch(c.name), normalizeSearch(c.name_es)].filter(Boolean))]
  const sel = columnasCon(columnas)
  const llave = (k) => `${sel}|${k}`
  const pendientes = conReimpresiones.filter((c) => nombresDe(c).some((k) => !reimpresiones.has(llave(k))))
  for (let i = 0; i < pendientes.length; i += NOMBRES_POR_CONSULTA) {
    const tanda = pendientes.slice(i, i + NOMBRES_POR_CONSULTA)
    const claves = [...new Set(tanda.flatMap(nombresDe))].filter((k) => !reimpresiones.has(llave(k)))
    if (!claves.length) continue
    const nombres = [...new Set(tanda.flatMap((c) => [c.name_es, c.name]).filter(Boolean))]
    const consulta = consultaDeReimpresiones(claves, nombres, sel)
      .then((filas) => [...new Map(filas.map((f) => [f.id, f])).values()])
      // Sin ellas se queda la impresión que había: es lo que se hacía antes.
      .catch(() => [])
    for (const k of claves) {
      reimpresiones.set(
        llave(k),
        consulta.then((filas) => filas.filter((f) => [f.name_key, normalizeSearch(f.name), normalizeSearch(f.name_es)].includes(k)))
      )
    }
  }
  const claves = [...new Set(conReimpresiones.flatMap(nombresDe))]
  const filas = (await Promise.all(claves.map((k) => reimpresiones.get(llave(k))))).flat()
  return [...new Map(filas.map((f) => [f.id, f])).values()]
}

async function fechasDeSets(setIds) {
  const faltan = [...new Set(setIds)].filter((s) => s && !fechas.has(s))
  if (faltan.length) {
    const consulta = supabase
      .from('tcg_sets')
      .select('id,release_date,tcg_online_code')
      .in('id', faltan)
      .then(({ data }) => new Map((data || []).map((s) => [s.id, { fecha: s.release_date || '', codigo: s.tcg_online_code || '' }])))
      .catch(() => new Map())
    for (const s of faltan) fechas.set(s, consulta.then((m) => m.get(s) || { fecha: '', codigo: '' }))
  }
  const out = new Map()
  for (const s of new Set(setIds)) if (s) out.set(s, await fechas.get(s))
  return out
}

async function aLaMasComun(entradas, columnas) {
  const cartas = entradas.map((e) => e.carta).filter(Boolean)
  if (!cartas.length) return entradas
  const [filas, legales] = await Promise.all([reimpresionesDe(cartas, columnas), marcasLegales().catch(() => [])])
  if (!filas.length) return entradas
  const deSet = await fechasDeSets([...filas.map((f) => f.set_id), ...cartas.map((c) => c.set_id)])
  const porId = new Map(filas.map((f) => [f.id, f]))
  return entradas.map((e) => {
    if (!e.carta) return e
    const propia = { ...(porId.get(e.carta.id) || {}), ...e.carta }
    for (const k of 'rarity,rarity_en,attacks,hp,name_es,image_path,image_scrydex,image_tcggo'.split(',')) if (propia[k] == null && porId.get(e.carta.id)?.[k] != null) propia[k] = porId.get(e.carta.id)[k]
    const mejor = impresionMasComun(propia, filas, { legales, fechaDeSet: (id) => deSet.get(id)?.fecha, codigoDeSet: (id) => deSet.get(id)?.codigo })
    if (mejor === propia) return e
    return { ...e, carta: mejor.set_id === propia.set_id ? mejor : { ...mejor, cambio_de_set: true, codigo_set: deSet.get(mejor.set_id)?.codigo || '' } }
  })
}

async function conAtaques(cartas) {
  const sin = cartas.filter((c) => c && !Array.isArray(c.attacks))
  if (!sin.length) return
  try {
    const { data } = await supabase.from('tcg_cards').select('id,attacks').in('id', [...new Set(sin.map((c) => c.id))])
    const porId = new Map((data || []).map((f) => [f.id, f.attacks]))
    for (const c of sin) if (porId.has(c.id)) c.attacks = porId.get(c.id)
  } catch {
    // Sin ataques, mismaCarta() dice que no: no se junta, que es lo seguro.
  }
}

export async function canonizarEntradas(entradasDadas, { columnas, codigoDeSet = () => '' } = {}) {
  const entradas = await aLaMasComun(entradasDadas, columnas).catch(() => entradasDadas)
  const cartas = entradas.map((e) => e.carta).filter(Boolean)
  if (!cartas.length) return entradas
  const cuentas = await cuentasOficiales(cartas.map((c) => c.set_id))

  // Regla 1: las que están fuera de la colección oficial, a su base.
  const porSet = new Map()
  for (const c of cartas) {
    if (!c.name_key || !fueraDeLaColeccion(c, cuentas.get(c.set_id))) continue
    if (!porSet.has(c.set_id)) porSet.set(c.set_id, new Set())
    porSet.get(c.set_id).add(c.name_key)
  }
  const bases = new Map()
  await Promise.all(
    [...porSet].map(async ([setId, claves]) => {
      const filas = await impresionesHermanas(setId, [...claves], columnas)
      for (const c of cartas.filter((x) => x.set_id === setId && claves.has(x.name_key))) {
        const original = filas.find((f) => f.id === c.id) || c
        bases.set(c.id, impresionBase({ ...c, attacks: original.attacks }, filas, cuentas.get(setId)))
      }
    })
  )
  const conBase = entradas.map((e) => (e.carta && bases.has(e.carta.id) ? { ...e, carta: bases.get(e.carta.id) } : e))

  const sets = new Map()
  for (const e of conBase) {
    if (!e.carta?.name_key) continue
    if (!sets.has(e.carta.name_key)) sets.set(e.carta.name_key, new Set())
    sets.get(e.carta.name_key).add(e.carta.set_id)
  }
  const repetidos = conBase.filter((e) => e.carta && (sets.get(e.carta.name_key)?.size || 0) > 1 && /^pok/i.test(String(e.carta.category || '')))
  await conAtaques(repetidos.map((e) => e.carta))
  return juntarReimpresiones(conBase, codigoDeSet)
}
