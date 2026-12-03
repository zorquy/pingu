import { supabase } from './supabase.js'
import { searchCards, normalizeSearch } from './tcgdex.js'
import { nombreDeSetLive, ALIAS_DE_CODIGO_LIVE, variantesDeNumero } from './torneos/comun.js'
import { marcasLegales } from './carta-legalidad.js'
import { letraDeEnergiaBasica } from './imagen-carta.js'
import { canonizarEntradas } from './impresiones-del-set.js'

export const COLUMNAS_DE_LISTA = 'id, set_id, local_id, name, name_es, name_en, name_key, category, image_path,image_scrydex,image_tcggo, regulation_mark'

const cache = new Map()
const setsPorCodigo = new Map() // código Live → set_id del espejo (o null)

export function esEnergiaBasica(linea) {
  return /^basic\b|b[áa]sica/i.test(linea.name)
}

let codigosDeAdmin = null
async function overridesDeSets() {
  if (codigosDeAdmin) return codigosDeAdmin
  try {
    const { data } = await supabase.from('site_settings').select('value').eq('key', 'torneos_sets_live').maybeSingle()
    codigosDeAdmin = data?.value?.codigos || {}
  } catch {
    codigosDeAdmin = {}
  }
  return codigosDeAdmin
}

async function setDeCodigo(codigo) {
  if (setsPorCodigo.has(codigo)) return setsPorCodigo.get(codigo)
  const clave = String(codigo || '').toUpperCase()

  const overrides = await overridesDeSets()
  if (overrides[clave]) {
    setsPorCodigo.set(codigo, overrides[clave])
    return overrides[clave]
  }

  if (ALIAS_DE_CODIGO_LIVE[clave]) {
    setsPorCodigo.set(codigo, ALIAS_DE_CODIGO_LIVE[clave])
    return ALIAS_DE_CODIGO_LIVE[clave]
  }

  let setId = null
  try {
    const { data } = await supabase
      .from('tcg_sets')
      .select('id')
      .eq('market', 'WEST')
      .eq('tcg_online_code', clave)
      .limit(1)
    setId = data?.[0]?.id || null
  } catch {
    setId = null
  }

  if (!setId) {
    const nombre = nombreDeSetLive(clave)
    if (nombre) {
      try {
        const { data } = await supabase.from('tcg_sets').select('id').eq('market', 'WEST').eq('name', nombre).limit(1)
        setId = data?.[0]?.id || null
      } catch {
        setId = null
      }
    }
  }

  setsPorCodigo.set(codigo, setId)
  return setId
}

export async function codigosSinResolver(parsed) {
  const lineas = [...(parsed?.pokemon || []), ...(parsed?.trainer || []), ...(parsed?.energy || [])]
  const codigos = [...new Set(lineas.map((l) => String(l.set || '').toUpperCase()).filter(Boolean))]
  const sinResolver = []
  for (const c of codigos) {
    if (!(await setDeCodigo(c))) sinResolver.push(c)
  }
  return sinResolver
}

export async function resolverCarta(linea) {
  const clave = `${normalizeSearch(linea.name)}|${linea.set}|${linea.number}`
  if (cache.has(clave)) return cache.get(clave)
  const nombreNorm = normalizeSearch(linea.name)
  let carta = null
  let exacta = false
  try {
    const setId = await setDeCodigo(linea.set)
    if (setId) {
      const codigo = String(linea.set || '').toUpperCase()
      const codigos = [codigo, ...Object.keys(ALIAS_DE_CODIGO_LIVE).filter((k) => ALIAS_DE_CODIGO_LIVE[k] === setId)]
      const { data } = await supabase
        .from('tcg_cards')
        .select(COLUMNAS_DE_LISTA)
        .eq('market', 'WEST')
        .eq('set_id', setId)
        .in('local_id', variantesDeNumero(linea.number, codigos))
        .limit(1)
      carta = data?.[0] || null
      exacta = Boolean(carta)
    }
    // Sin set en el espejo (o carta que no aparece): por nombre, como antes.
    if (!carta) {
      const { cartas } = await searchCards(linea.name, { limite: 24 })
      const gemelas = cartas.filter((c) => normalizeSearch(c.name) === nombreNorm)
      const legales = await marcasLegales()
      const fecha = (c) => String(c.tcg_sets?.release_date || '')
      const marca = (c) => String(c.regulation_mark || '')
      const mejor = [...gemelas].sort((a, b) => {
        const va = legales.includes(a.regulation_mark) ? 1 : 0
        const vb = legales.includes(b.regulation_mark) ? 1 : 0
        if (va !== vb) return vb - va
        if (marca(a) !== marca(b)) return marca(b).localeCompare(marca(a))
        return fecha(b).localeCompare(fecha(a))
      })
      carta = mejor.find((c) => c.local_id === String(linea.number)) || mejor[0] || cartas[0] || null
    }
  } catch {
    carta = null
  }
  const salida = carta ? { ...carta, exacta, regulation_mark: exacta ? carta.regulation_mark : null } : null
  cache.set(clave, salida)
  return salida
}

const SECCIONES_DE_LISTA = ['pokemon', 'trainer', 'energy']

export async function listaParaEnsenar(parsed) {
  const entradas = await Promise.all(
    SECCIONES_DE_LISTA.flatMap((seccion) =>
      (parsed?.[seccion] || []).map(async (linea) => ({ seccion, linea, n: linea.quantity, carta: await resolverCarta(linea) }))
    )
  )
  const sinIdentificar = entradas
    .filter((e) => (!e.carta || !e.carta.exacta) && !esEnergiaBasica(e.linea) && !letraDeEnergiaBasica(e.linea.name))
    .reduce((n, e) => n + e.n, 0)

  const exactas = entradas.filter((e) => e.carta?.exacta)
  let elegidas = exactas
  try {
    elegidas = await canonizarEntradas(exactas, { columnas: COLUMNAS_DE_LISTA })
  } catch {
    elegidas = exactas
  }
  const finales = []
  for (const e of [...elegidas, ...entradas.filter((x) => !x.carta?.exacta)]) {
    const letra = letraDeEnergiaBasica(e.linea.name)
    const misma = letra && finales.find((o) => o.letra === letra)
    if (!misma) {
      finales.push({ ...e, letra })
      continue
    }
    misma.n += e.n
    if (!misma.carta?.exacta && e.carta?.exacta) Object.assign(misma, { carta: e.carta, linea: e.linea })
  }
  const porSeccion = {}
  for (const seccion of SECCIONES_DE_LISTA) {
    porSeccion[seccion] = []
    for (const e of entradas.filter((x) => x.seccion === seccion)) {
      const final = finales.find((f) => f.linea === e.linea)
      if (!final) continue
      const carta = final.carta ? { ...final.carta, exacta: final.carta.exacta ?? true } : null
      porSeccion[seccion].push({
        ...final.linea,
        ...(carta?.cambio_de_set ? { set: carta.codigo_set || '' } : {}),
        number: carta?.exacta && carta.local_id ? carta.local_id : final.linea.number,
        quantity: final.n,
        carta,
      })
    }
  }
  return { porSeccion, sinIdentificar }
}
