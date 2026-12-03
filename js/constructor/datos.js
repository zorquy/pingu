import { supabase } from '../supabase.js'
import { normalizeSearch } from '../tcgdex.js'
import { codigoLiveDeNombreDeSet, ALIAS_DE_CODIGO_LIVE, variantesDeNumero } from '../torneos/comun.js'
import { masJugadas, laMasJugada, esLaImpresion, impresionesDelMeta, seccionDeCarta } from '../impresion-del-meta.js'
import { marcasLegales, coleccionesRecientes, setsRecientesSinMarca, nombresConReimpresionLegal } from '../carta-legalidad.js'
import { canonizarCarta } from '../carta-detalle.js'
import { claveDeNombre, esEnergiaBasica, idDeEnergiaBasica, letraDeCartaDeEnergia, letraDeEnergia, plano } from './nucleo.js'
import { canonizarEntradas } from '../impresiones-del-set.js'
import { esDelTCG } from '../catalogo-series.js'
import { CAMPOS_DE_FICHA, CAMPOS_DE_JUEGO, faltanDatos, claveDeGemela, completarConGemelas } from './gemelas.js'

export { marcasLegales, coleccionesRecientes, setsRecientesSinMarca, nombresConReimpresionLegal }

export const COLUMNAS =
  'id,market,set_id,local_id,name,name_es,name_en,name_key,image_path,image_scrydex,image_tcggo,category,stage,evolve_from,trainer_type,energy_type,suffix,rarity,rarity_en,regulation_mark,hp,types,tcg_sets(serie_id,tcg_online_code)'

const MERCADO = 'WEST'

const canonizar = (filas) => (filas || []).map(canonizarCarta)

const CODIGOS_EXTRA = { svp: 'PR-SV', swshp: 'PR-SW', smp: 'PR-SM', xyp: 'PR-XY', bwp: 'PR-BLW', sve: 'SVE', mee: 'MEE', mep: 'MEP' }
const ALIAS_DE_CODIGO = ALIAS_DE_CODIGO_LIVE
export const PREFIJO_PROMO = { swshp: 'SWSH', smp: 'SM', xyp: 'XY', bwp: 'BW' }

let setsCache = null
export async function cargarSets() {
  if (setsCache) return setsCache
  const [{ data, error }, ajustes] = await Promise.all([
    supabase
      .from('tcg_sets')
      .select('id,name,serie_id,serie_name,tcg_online_code,release_date,card_count_official')
      .eq('market', MERCADO),
    supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'torneos_sets_live')
      .maybeSingle()
      .then((r) => r.data?.value?.codigos || {})
      .catch(() => ({})),
  ])
  if (error) throw error
  const sets = (data || []).slice()
  sets.sort((a, b) => String(b.release_date || '').localeCompare(String(a.release_date || '')))

  const codigoDeId = new Map()
  const idDeCodigo = new Map()
  for (const s of sets) {
    const codigo = (s.tcg_online_code || codigoLiveDeNombreDeSet(s.name) || CODIGOS_EXTRA[s.id] || '').toUpperCase() || null
    if (codigo) {
      codigoDeId.set(s.id, codigo)
      if (!idDeCodigo.has(codigo)) idDeCodigo.set(codigo, s.id)
    }
  }
  for (const [codigo, id] of Object.entries(ALIAS_DE_CODIGO)) if (!idDeCodigo.has(codigo)) idDeCodigo.set(codigo, id)
  for (const [codigo, id] of Object.entries(ajustes)) {
    idDeCodigo.set(String(codigo).toUpperCase(), id)
    codigoDeId.set(id, String(codigo).toUpperCase())
  }
  const idsDeCodigo = new Map()
  for (const [id, codigo] of codigoDeId) idsDeCodigo.set(codigo, [...(idsDeCodigo.get(codigo) || []), id])
  setsCache = { sets, codigoDeId, idDeCodigo, idsDeCodigo, porId: new Map(sets.map((s) => [s.id, s])) }
  return setsCache
}

export const esLegalPorMarca = (c, legales, recientes) => legales.includes(c?.regulation_mark) || (!c?.regulation_mark && !!recientes?.has(c?.set_id))

const CATEGORIAS = { P: ['Pokemon', 'Pokémon'], T: ['Trainer', 'Entrenador'], E: ['Energy', 'Energía'] }
const SUBTIPOS = {
  partidario: ['Supporter', 'Partidario'],
  objeto: ['Item', 'Objeto'],
  herramienta: ['Tool', 'Herramienta', 'Pokémon Tool'],
  estadio: ['Stadium', 'Estadio'],
  basica: ['Básico', 'Normal', 'Basic'],
  especial: ['Special', 'Especial'],
}
export const TIPOS = [
  { id: 'planta', nombre: 'Planta', valores: ['Grass', 'Planta'] },
  { id: 'fuego', nombre: 'Fuego', valores: ['Fire', 'Fuego'] },
  { id: 'agua', nombre: 'Agua', valores: ['Water', 'Agua'] },
  { id: 'rayo', nombre: 'Rayo', valores: ['Lightning', 'Rayo', 'Eléctrica', 'Eléctrico', 'Relámpago'] },
  { id: 'psiquico', nombre: 'Psíquico', valores: ['Psychic', 'Psíquico', 'Psíquica'] },
  { id: 'lucha', nombre: 'Lucha', valores: ['Fighting', 'Lucha', 'Combate'] },
  { id: 'oscura', nombre: 'Oscuridad', valores: ['Darkness', 'Oscura', 'Oscuro', 'Oscuridad', 'Siniestra', 'Siniestro'] },
  { id: 'metalica', nombre: 'Metálica', valores: ['Metal', 'Metálica', 'Metálico', 'Acero'] },
  { id: 'dragon', nombre: 'Dragón', valores: ['Dragon', 'Dragón'] },
  { id: 'hada', nombre: 'Hada', valores: ['Fairy', 'Hada'] },
  { id: 'incolora', nombre: 'Incolora', valores: ['Colorless', 'Incolora', 'Incoloro'] },
]
const SERIES_EXPANDIDO = ['bw', 'xy', 'sm', 'swsh', 'sv', 'me']

function aplicarFiltros(q, { categoria, subtipo, tipo, set, formato, legales, recientes = new Set() }) {
  if (categoria && CATEGORIAS[categoria]) q = q.in('category', CATEGORIAS[categoria])
  if (subtipo === 'basica') q = q.eq('set_id', 'mee')
  else if (subtipo === 'especial') q = q.in('category', CATEGORIAS.E).not('set_id', 'in', '(sve,mee)')
  else if (subtipo && SUBTIPOS[subtipo]) q = q.in('trainer_type', SUBTIPOS[subtipo])
  if (tipo) {
    const t = TIPOS.find((x) => x.id === tipo)
    if (t) q = q.overlaps('types', t.valores)
  }
  if (set) q = q.eq('set_id', set)
  if (formato === 'standard') {
    const nuevas = [...recientes].filter((id) => /^[\w.-]+$/.test(id))
    q = q.or(`regulation_mark.in.(${legales.join(',')}),set_id.eq.mee${nuevas.length ? `,and(regulation_mark.is.null,set_id.in.(${nuevas.join(',')}))` : ''}`)
  } else if (formato === 'expanded') {
    q = q.or(SERIES_EXPANDIDO.map((s) => `set_id.like.${s}*`).join(','))
  }
  return q
}

export async function buscarCartas({ texto = '', categoria = '', subtipo = '', tipo = '', set = '', formato = 'standard', desde = 0, limite = 60 } = {}) {
  const [legales, recientes] = await Promise.all([marcasLegales(), formato === 'standard' ? coleccionesRecientes() : new Set()])
  const palabras = normalizeSearch(texto).split(/\s+/).filter(Boolean)
  if (!palabras.length && !categoria && !subtipo && !tipo && !set) return { cartas: [], total: 0, sinFiltro: true }

  let q = supabase.from('tcg_cards').select(COLUMNAS, { count: 'exact' }).eq('market', MERCADO)
  for (const p of palabras) q = q.like('name_search', `%${p.replace(/[%_]/g, '')}%`)
  q = aplicarFiltros(q, { categoria, subtipo, tipo, set, formato, legales, recientes })
  q = set || subtipo === 'basica' ? q.order('local_id') : q.order('name_search').order('set_id', { ascending: false })
  const { data, error, count } = await q.range(desde, desde + limite - 1)
  if (error) throw error
  const leidas = (data || []).length
  let cartas = canonizar(data).filter(soloUnaBasica)
  let total = count ?? cartas.length

  // Cero en casa y hay texto: puede estar escrito en inglés.
  if (!cartas.length && palabras.length && desde === 0) {
    const ids = await idsPorNombreIngles(texto)
    if (ids.length) {
      let q2 = supabase.from('tcg_cards').select(COLUMNAS).eq('market', MERCADO).in('id', ids)
      q2 = aplicarFiltros(q2, { categoria, subtipo, tipo, set, formato, legales })
      const { data: d2 } = await q2.limit(limite)
      cartas = canonizar(d2).filter(soloUnaBasica)
      total = cartas.length
    }
  }
  return { cartas, total, leidas }
}

const soloUnaBasica = (c) => !esEnergiaBasica(c) || c.set_id === 'mee' || !letraDeCartaDeEnergia(c)

const ingles = new Map()
export async function idsPorNombreIngles(texto) {
  const t = String(texto || '').trim()
  if (t.length < 3) return []
  if (ingles.has(t)) return ingles.get(t)
  const promesa = cartasInglesas(t).then((lista) => lista.map((c) => c.id))
  ingles.set(t, promesa)
  return promesa
}

const inglesas = new Map()
function cartasInglesas(t) {
  if (!inglesas.has(t)) {
    inglesas.set(
      t,
      fetch(`https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(t)}`, { headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : []))
        .then((lista) => (Array.isArray(lista) ? lista.filter((c) => c?.id).slice(0, 200) : []))
        .catch(() => [])
    )
  }
  return inglesas.get(t)
}

export async function cartasPorIds(ids, { completar = true } = {}) {
  const unicos = [...new Set(ids.filter(Boolean))]
  if (!unicos.length) return new Map()
  const fuera = new Map()
  for (let i = 0; i < unicos.length; i += 100) {
    const { data, error } = await supabase.from('tcg_cards').select(COLUMNAS).eq('market', MERCADO).in('id', unicos.slice(i, i + 100))
    if (error) throw error
    for (const c of canonizar(data)) fuera.set(c.id, c)
  }
  if (completar) for (const c of await completarConOtras([...fuera.values()])) fuera.set(c.id, c)
  return fuera
}

const GEMELAS_POR_CONSULTA = 8
async function completarConOtras(cartas, { campos = CAMPOS_DE_FICHA, canonizarGemelas = true } = {}) {
  const necesitan = (c) => faltanDatos(c, campos) && !esEnergiaBasica(c) && claveDeGemela(c)
  const claves = [...new Set(cartas.filter(necesitan).map(claveDeGemela))]
  if (!claves.length) return cartas
  try {
    const { porId } = await cargarSets()
    const gemelas = []
    for (let i = 0; i < claves.length; i += GEMELAS_POR_CONSULTA) {
      const { data, error } = await supabase
        .from('tcg_cards')
        .select(`id,set_id,local_id,name_key,regulation_mark,${campos.join(',')}`)
        .eq('market', MERCADO)
        .in('name_key', claves.slice(i, i + GEMELAS_POR_CONSULTA))
        .not('category', 'is', null)
        .limit(1000)
      if (error) throw error
      // Ni las de TCG Pocket: se llaman igual y no son del juego de cartas.
      const delJuego = (data || []).filter((g) => esDelTCG(porId.get(g.set_id) || { id: g.set_id }))
      gemelas.push(...(canonizarGemelas ? canonizar(delJuego) : delJuego))
    }
    const totalDeSet = (id) => porId.get(id)?.card_count_official ?? null
    return cartas.map((c) => (necesitan(c) ? completarConGemelas(c, gemelas, { campos, totalDeSet }) : c))
  } catch {
    return cartas
  }
}

const COLUMNAS_DE_JUEGO = 'id,set_id,local_id,category,name_key,attacks,abilities,retreat,weaknesses,resistances,hp,types,stage,evolve_from,rarity,rarity_en'

export async function detallesDeJuego(ids) {
  const unicos = [...new Set(ids.filter(Boolean))]
  const fuera = new Map()
  for (let i = 0; i < unicos.length; i += 100) {
    const { data, error } = await supabase.from('tcg_cards').select(COLUMNAS_DE_JUEGO).eq('market', MERCADO).in('id', unicos.slice(i, i + 100))
    if (error) throw error
    for (const c of data || []) fuera.set(c.id, Object.fromEntries(Object.entries(c).filter(([, v]) => v != null)))
  }
  const sinJugar = [...fuera.values()].filter((c) => (!c.category || /pok/i.test(String(c.category))) && (!c.hp || !Array.isArray(c.attacks) || !c.attacks.length))
  for (const c of await completarConOtras(sinJugar, { campos: CAMPOS_DE_JUEGO, canonizarGemelas: false })) fuera.set(c.id, c)
  await completarEvolveFrom(fuera)
  return fuera
}

const esEvolucionSinPadre = (c) => c && !c.evolve_from && /(1|2)/.test(String(c.stage || '')) && c.name_key
async function completarEvolveFrom(fuera) {
  const faltan = [...fuera.values()].filter(esEvolucionSinPadre)
  if (!faltan.length) return
  const claves = [...new Set(faltan.map((c) => c.name_key))]
  const { data } = await supabase.from('tcg_cards').select('name_key,evolve_from').eq('market', MERCADO).in('name_key', claves.slice(0, 100)).not('evolve_from', 'is', null).limit(300)
  const padre = new Map()
  for (const f of data || []) if (f.evolve_from && !padre.has(f.name_key)) padre.set(f.name_key, f.evolve_from)
  for (const c of faltan) if (padre.has(c.name_key)) c.evolve_from = padre.get(c.name_key)
}

export async function resolverLineas(lineas) {
  const { idDeCodigo, idsDeCodigo } = await cargarSets()
  const legales = await marcasLegales()
  const resueltas = []
  const sinResolver = []

  const candidatos = new Map() // línea → [ids]
  for (const l of lineas) {
    const letra = letraDeEnergia(l.nombre) || letraDeEnergiaPorNumero(l.set, l.numero)
    const esBasica =
      letra &&
      (letraDeEnergiaPorNumero(l.set, l.numero) ||
        /^(basic\s+)?(\{[a-z]\}|[a-z]+)\s+energy$/i.test(plano(l.nombre)) ||
        /^energia\s+\S+$/.test(plano(l.nombre)))
    if (esBasica) {
      candidatos.set(l, [idDeEnergiaBasica(letra), `sve-${String('GRWLPFDM'.indexOf(letra) + 1).padStart(3, '0')}`])
      continue
    }
    if (l.set && l.numero) {
      const setId = idDeCodigo.get(l.set) || null
      if (setId) {
        const num = String(l.numero)
        const ids = [`${setId}-${num}`, `${setId}-${num.padStart(3, '0')}`, `${setId}-${num.replace(/^0+(?=\d)/, '')}`]
        const pre = PREFIJO_PROMO[setId]
        if (pre && /^\d+$/.test(num)) ids.push(`${setId}-${pre}${num}`, `${setId}-${pre}${num.padStart(2, '0')}`, `${setId}-${pre}${num.padStart(3, '0')}`)
        const galeria = /^(TG|GG)0*(\d+)$/i.exec(num)
        if (galeria) {
          for (const otro of idsDeCodigo?.get(l.set) || []) {
            const g = galeria[1].toUpperCase()
            ids.push(`${otro}-${g}${galeria[2]}`, `${otro}-${g}${galeria[2].padStart(2, '0')}`)
          }
        }
        candidatos.set(l, ids)
      }
    }
  }
  const porId = await cartasPorIds([...candidatos.values()].flat(), { completar: false })

  const porNumero = await cartasPorNumero(lineas.filter((l) => !(candidatos.get(l) || []).some((id) => porId.has(id)) && l.set && l.numero && !esBasicaDeLinea(l)), idsDeCodigo, idDeCodigo)

  const porNombre = []
  for (const l of lineas) {
    const carta = (candidatos.get(l) || []).map((id) => porId.get(id)).find(Boolean) || porNumero.get(l)
    if (carta) resueltas.push({ linea: l, carta, exacta: true })
    else porNombre.push(l)
  }

  const deNombre = []
  for (let i = 0; i < porNombre.length; i += 6) {
    const tanda = porNombre.slice(i, i + 6)
    const res = await Promise.all(tanda.map((l) => mejorPorNombre(l.nombre, legales)))
    tanda.forEach((l, k) => {
      if (res[k]) deNombre.push({ linea: l, carta: res[k], exacta: false })
      else sinResolver.push(l)
    })
  }
  resueltas.push(...(await preferirLaDelMeta(deNombre, { idDeCodigo, idsDeCodigo })))

  const { codigoDeId } = await cargarSets()
  const juntas = await canonizarEntradas(
    resueltas.map((r) => ({ carta: r.carta, n: r.linea.n, linea: r.linea, exacta: r.exacta })),
    { columnas: COLUMNAS, codigoDeSet: (id) => codigoDeId.get(id) || '' }
  ).catch(() => resueltas.map((r) => ({ carta: r.carta, n: r.linea.n, linea: r.linea, exacta: r.exacta })))
  // Y a las que ganan, lo que les falte de ficha, de otra impresión (913).
  const completas = await completarConOtras(juntas.map((e) => canonizarCarta(e.carta)))
  return {
    resueltas: juntas.map((e, k) => ({ linea: { ...e.linea, n: e.n }, carta: completas[k], exacta: e.exacta })),
    sinResolver,
  }
}

function esBasicaDeLinea(l) {
  const letra = letraDeEnergia(l.nombre) || letraDeEnergiaPorNumero(l.set, l.numero)
  return Boolean(
    letra &&
      (letraDeEnergiaPorNumero(l.set, l.numero) ||
        /^(basic\s+)?(\{[a-z]\}|[a-z]+)\s+energy$/i.test(plano(l.nombre)) ||
        /^energia\s+\S+$/.test(plano(l.nombre)))
  )
}

async function cartasPorNumero(lineas, idsDeCodigo, idDeCodigo) {
  const fuera = new Map()
  if (!lineas.length) return fuera
  const deLinea = new Map()
  for (const l of lineas) {
    const codigo = String(l.set).toUpperCase()
    const sets = [...new Set([idDeCodigo.get(codigo), ...(idsDeCodigo?.get(codigo) || [])].filter(Boolean))]
    if (!sets.length) continue
    const codigos = [codigo, ...Object.keys(ALIAS_DE_CODIGO).filter((k) => sets.includes(ALIAS_DE_CODIGO[k]))]
    deLinea.set(l, { sets, numeros: variantesDeNumero(l.numero, codigos) })
  }
  const sets = [...new Set([...deLinea.values()].flatMap((x) => x.sets))]
  const numeros = [...new Set([...deLinea.values()].flatMap((x) => x.numeros))]
  if (!sets.length || !numeros.length) return fuera
  try {
    const { data, error } = await supabase.from('tcg_cards').select(COLUMNAS).eq('market', MERCADO).in('set_id', sets).in('local_id', numeros).limit(1000)
    if (error) throw error
    const filas = canonizar(data)
    for (const [l, { sets: suyos, numeros: suyas }] of deLinea) {
      const carta = filas.find((c) => suyos.includes(c.set_id) && suyas.includes(String(c.local_id)))
      if (carta) fuera.set(l, carta)
    }
  } catch {
    // Sin respuesta, esas líneas siguen por el nombre, como antes.
  }
  return fuera
}

const mismoNombre = (a, b) => {
  const de = (c) => [c?.name, c?.name_en, c?.name_es, c?.name_key].filter(Boolean).map(plano)
  const nb = new Set(de(b))
  return de(a).some((n) => nb.has(n))
}

async function preferirLaDelMeta(entradas, { idDeCodigo, idsDeCodigo }) {
  const cambiables = entradas.filter((e) => e.carta && !esEnergiaBasica(e.carta))
  if (!cambiables.length) return entradas
  let filas
  try {
    filas = await impresionesDelMeta(cambiables.flatMap((e) => [e.carta.name_en, e.carta.name, e.linea.nombre]))
  } catch {
    return entradas
  }
  // Por sección: la Ultra Ball se busca entre los Entrenadores.
  const porSeccion = new Map()
  const mejorDe = (c) => {
    const s = seccionDeCarta(c) || ''
    if (!porSeccion.has(s)) porSeccion.set(s, masJugadas(filas, { seccion: s || null }))
    return porSeccion.get(s)
  }
  const { codigoDeId } = await cargarSets()
  const pedir = []
  for (const e of cambiables) {
    const mejor = mejorDe(e.carta)
    const buena = laMasJugada(mejor, e.carta.name_en) || laMasJugada(mejor, e.carta.name) || laMasJugada(mejor, e.linea.nombre)
    if (!buena || esLaImpresion(codigoDeId.get(e.carta.set_id), e.carta.local_id, buena)) continue
    pedir.push({ e, linea: { n: e.linea.n, nombre: e.linea.nombre, set: buena.set, numero: buena.numero } })
  }
  if (!pedir.length) return entradas
  // Por su id (TCGdex) y, si no, por su número (TCGGO), como una línea con código.
  const ids = new Map()
  for (const p of pedir) {
    const setId = idDeCodigo.get(p.linea.set)
    if (setId) ids.set(p, [`${setId}-${p.linea.numero}`, `${setId}-${String(p.linea.numero).padStart(3, '0')}`, `${setId}-${String(p.linea.numero).replace(/^0+(?=\d)/, '')}`])
  }
  const porId = await cartasPorIds([...ids.values()].flat(), { completar: false }).catch(() => new Map())
  const faltan = pedir.filter((p) => !(ids.get(p) || []).some((id) => porId.has(id)))
  const porNumero = await cartasPorNumero(faltan.map((p) => p.linea), idsDeCodigo, idDeCodigo)
  const cambio = new Map()
  for (const p of pedir) {
    const carta = (ids.get(p) || []).map((id) => porId.get(id)).find(Boolean) || porNumero.get(p.linea)
    if (carta && mismoNombre(carta, p.e.carta)) cambio.set(p.e, carta)
  }
  return entradas.map((e) => (cambio.has(e) ? { ...e, carta: cambio.get(e) } : e))
}

export function letraDeEnergiaPorNumero(set, numero) {
  const codigo = String(set || '').toUpperCase()
  const n = Number(String(numero || '').replace(/^0+(?=\d)/, ''))
  const tope = codigo === 'MEE' ? 16 : codigo === 'SVE' ? 8 : 0
  if (!tope || !Number.isInteger(n) || n < 1 || n > tope) return null
  return 'GRWLPFDM'[(n - 1) % 8]
}

async function mejorPorNombre(nombre, legales) {
  const objetivo = normalizeSearch(nombre)
  const { sets, porId, codigoDeId } = await cargarSets()
  const recientes = await coleccionesRecientes()
  const legal = (c) => esLegalPorMarca(c, legales, recientes)
  const enTcgLive = (c) => codigoDeId.has(c?.set_id)
  const conFicha = (c) => Boolean(c?.category)
  const delJuego = (c) => esDelTCG(porId.get(c?.set_id) || { id: c?.set_id })
  const orden = new Map(sets.map((s, i) => [s.id, i]))
  const esExacta = (c) => normalizeSearch(c.name) === objetivo || (c.name_es && normalizeSearch(c.name_es) === objetivo) || c.name_key === objetivo
  const elegir = (lista, yaExactas = false) => {
    const exactas = yaExactas ? lista : lista.filter(esExacta)
    const todas = exactas.length ? exactas : lista
    const delTcg = todas.filter(delJuego)
    const pool = delTcg.length ? delTcg : todas
    const algunaLegal = exactas.length > 0 && pool.some(legal)
    const noPokemon = (c) => c?.category && c.category !== 'Pokemon'
    const escalon = (c) => (legal(c) && enTcgLive(c) ? 3 : enTcgLive(c) && algunaLegal && noPokemon(c) ? 2 : legal(c) ? 1 : 0)
    return [...pool].sort((a, b) => {
      const ea = escalon(a)
      const eb = escalon(b)
      if (ea !== eb) return eb - ea
      const la = legal(a) ? 1 : 0
      const lb = legal(b) ? 1 : 0
      if (la !== lb) return lb - la
      const fa = conFicha(a) ? 1 : 0
      const fb = conFicha(b) ? 1 : 0
      if (fa !== fb) return fb - fa
      if (la && (!a.regulation_mark || !b.regulation_mark)) return (orden.get(a.set_id) ?? 9999) - (orden.get(b.set_id) ?? 9999)
      const ma = String(a.regulation_mark || '')
      const mb = String(b.regulation_mark || '')
      if (ma !== mb) return mb.localeCompare(ma)
      return (orden.get(a.set_id) ?? 9999) - (orden.get(b.set_id) ?? 9999)
    })[0]
  }
  try {
    const [{ cartas }, deFuera, porClave] = await Promise.all([
      buscarCartas({ texto: nombre, formato: 'libre', limite: 60 }),
      String(nombre).trim().length >= 3 ? cartasInglesas(String(nombre).trim()) : [],
      objetivo
        ? supabase.from('tcg_cards').select(COLUMNAS).eq('market', MERCADO).eq('name_key', objetivo).limit(300).then((r) => canonizar(r.data))
        : [],
    ])
    const exactasCasa = [...cartas.filter(esExacta), ...porClave]
    const idsIngles = deFuera.filter((c) => normalizeSearch(c.name) === objetivo).map((c) => c.id)
    const exactasFuera = idsIngles.length ? [...(await cartasPorIds(idsIngles, { completar: false })).values()] : []
    const exactas = [...new Map([...exactasCasa, ...exactasFuera].map((c) => [c.id, c])).values()]
    if (exactas.length) return elegir(exactas, true)
    // Nadie se llama exactamente así: lo que más se le parezca.
    if (cartas.length) return elegir(cartas)
    if (deFuera.length) {
      const todas = [...(await cartasPorIds(deFuera.map((c) => c.id), { completar: false })).values()]
      if (todas.length) return elegir(todas)
    }
    return null
  } catch {
    return null
  }
}

export const FICHERO_MIGRACION = 'supabase-migration-mazos.sql'
function traducirError(error) {
  if (!error) return null
  const falta = error.code === 'PGRST205' || error.code === '42P01' || /user_decks/.test(String(error.message || '')) && /not find|does not exist/i.test(String(error.message || ''))
  const e = new Error(falta ? `Falta ejecutar ${FICHERO_MIGRACION} en el SQL Editor de Supabase: hasta entonces los mazos no se pueden guardar.` : error.message || 'No se ha podido guardar.')
  e.faltaMigracion = falta
  return e
}

const COLUMNAS_MAZO = 'id,user_id,name,format,cards,cover_card,is_public,created_at,updated_at'

export async function misMazos(userId) {
  const { data, error } = await supabase.from('user_decks').select(COLUMNAS_MAZO).eq('user_id', userId).order('updated_at', { ascending: false })
  if (error) throw traducirError(error)
  return data || []
}

export async function cargarMazo(id) {
  const { data, error } = await supabase.from('user_decks').select(COLUMNAS_MAZO).eq('id', id).maybeSingle()
  if (error) throw traducirError(error)
  return data
}

export async function guardarMazo({ id, name, format, cards, cover_card, is_public }) {
  const fila = { name: String(name || '').trim().slice(0, 80) || 'Mazo sin nombre', format, cards, cover_card: cover_card || null, is_public: !!is_public }
  const consulta = id
    ? supabase.from('user_decks').update(fila).eq('id', id).select(COLUMNAS_MAZO).maybeSingle()
    : supabase.from('user_decks').insert(fila).select(COLUMNAS_MAZO).maybeSingle()
  const { data, error } = await consulta
  if (error) throw traducirError(error)
  if (!data) {
    const e = new Error(id ? 'Ese mazo ya no está en tu cuenta.' : 'No se ha guardado. Prueba otra vez.')
    e.sinFila = Boolean(id)
    throw e
  }
  return data
}

export async function cambiarPortada(id, cartaId) {
  const { data, error } = await supabase.from('user_decks').update({ cover_card: cartaId }).eq('id', id).select(COLUMNAS_MAZO).maybeSingle()
  if (error) throw traducirError(error)
  if (!data) throw new Error('No se ha cambiado: este mazo no es tuyo.')
  return data
}

export async function borrarMazo(id) {
  const { error, count } = await supabase.from('user_decks').delete({ count: 'exact' }).eq('id', id)
  if (error) throw traducirError(error)
  if (count === 0) throw new Error('No se ha borrado: el mazo no existe o no es tuyo.')
}
