import { supabase } from './supabase.js'
import { normalizeSearch } from './texto.js'
import { esDelTCG, deSetVisible } from './catalogo-series.js'
import { rarezaEnBusqueda } from './rarezas-nombres.js'
import { cartasConVersion, versionEnBusqueda } from './version-dicha.js'
import { entenderBusqueda, partirBusqueda, filtroDeNumero, conPrefijoPegado, prefijoSuelto, expansionEnBusqueda, tocaProbarExpansion } from './mi-coleccion/busqueda.js'

// Ni TCG Pocket (694) ni las cartas de un set escondido (826).
const delTCG = (c) => esDelTCG({ id: c.set_id, serie_id: c.tcg_sets?.serie_id }) && deSetVisible(c)

// Lo que la base da como mucho por respuesta (808: corta a 1.000 sin avisar).
const POR_PAGINA = 1000

async function pedirHasta(montar, limite) {
  if (limite <= POR_PAGINA) {
    const { data, error } = await montar().order('name_search').order('id').limit(limite)
    if (error) throw error
    return data || []
  }
  const todas = []
  for (let desde = 0; desde < limite; desde += POR_PAGINA) {
    const hasta = Math.min(limite, desde + POR_PAGINA) - 1
    const { data, error } = await montar().order('name_search').order('id').range(desde, hasta)
    if (error) throw error
    todas.push(...(data || []))
    if ((data || []).length < hasta - desde + 1) break
  }
  return todas
}

export async function buscarCartasUnaVez(texto, limite = 60, opciones = {}) {
  return (await pedirHasta(() => consultaDeBusqueda(texto, opciones), limite)).filter(delTCG)
}

function consultaDeBusqueda(texto, { columnas, market = 'WEST', setIds = null, variantes = null, filtroLocal = null, filtrar = null } = {}) {
  const { nombre, numero, prefijo } = partirBusqueda(texto)
  let q = supabase.from('tcg_cards').select(columnas).eq('market', market)
  // «151/165» y «MEW 151» (765): la expansión ya la ha dicho quien escribe.
  if (setIds?.length) q = q.in('set_id', setIds)
  if (variantes?.length) {
    const limpias = variantes.map((x) => String(x).replace(/[%_*,()]/g, '')).filter(Boolean)
    if (limpias.length) q = q.or(limpias.map((x) => `name_search.like.*${x}*`).join(','))
  } else {
    for (const p of nombre) q = q.like('name_search', `%${p.replace(/[%_]/g, '')}%`)
  }
  if (numero) q = q.or(filtroDeNumero(numero, prefijo))
  if (filtroLocal) q = q.or(filtroLocal)
  if (filtrar) q = filtrar(q)
  return q
}

export async function buscarCartas(texto, limite = 60, opciones = {}) {
  let lista = await buscarCartasUnaVez(texto, limite, opciones)
  const pegado = lista.length ? null : conPrefijoPegado(texto)
  if (pegado) lista = await buscarCartasUnaVez(pegado, limite, opciones)
  // Y «Pikachu XY», las letras solas (853): las de Pikachu cuyo número empieza por XY.
  const suelto = lista.length ? null : prefijoSuelto(texto)
  if (suelto) lista = await buscarCartasUnaVez(suelto.texto, limite, { ...opciones, filtroLocal: suelto.filtro })
  if (!opciones.setIds?.length && !opciones.variantes?.length) {
    const sets = typeof opciones.sets === 'function' ? await opciones.sets() : opciones.sets || []
    const exp = expansionEnBusqueda(texto, sets)
    if (tocaProbarExpansion(exp, lista.length, limite)) {
      const mas = await buscarCartasUnaVez(exp.texto, limite, { ...opciones, setIds: exp.setIds })
      const vistas = new Set(lista.map((c) => c.id))
      lista = [...lista, ...mas.filter((c) => !vistas.has(c.id))]
    }
  }
  return lista
}

// La búsqueda parecida (1613): la base puntúa cada carta por lo que se parece a cada
// palabra (pg_trgm) y aquí se piden esas cartas en ese orden. Sin la migración, nada.
export async function buscarParecidas(crudo, limite = 60, { columnas, market = 'WEST', filtrar = null } = {}) {
  const texto = String(crudo ?? '').trim()
  if (texto.length < 3) return []
  const { data, error } = await supabase.rpc('buscar_cartas_parecidas', { p_texto: texto, p_market: market, p_limite: Math.min(limite, 200) })
  if (error || !data?.length) return []
  const orden = new Map(data.map((f, i) => [f.id, i]))
  let q = supabase.from('tcg_cards').select(columnas).eq('market', market).in('id', [...orden.keys()])
  if (filtrar) q = filtrar(q)
  const { data: cartas, error: e2 } = await q
  if (e2) return []
  return (cartas || []).filter(delTCG).sort((a, b) => orden.get(a.id) - orden.get(b.id))
}

export async function buscarPorIlustrador(texto, limite = 60, { columnas, market = 'WEST' } = {}) {
  const { nombre } = partirBusqueda(texto)
  if (!nombre.length) return []
  const montar = () => {
    let q = supabase.from('tcg_cards').select(columnas).eq('market', market)
    for (const p of nombre) q = q.ilike('illustrator', `%${p.replace(/[%_]/g, '')}%`)
    return q
  }
  return (await pedirHasta(montar, limite)).filter(delTCG)
}

export async function buscarComoEnCartas(crudo, limite, { sets = [], ...opciones } = {}) {
  const leida = entenderBusqueda(crudo, sets)
  const texto = normalizeSearch(leida.texto)
  // «Pikachu SAR» o «rara ilustración especial» (1564): la rareza va como
  // filtro y lo que queda, como nombre. Si así no sale nada, se busca como
  // se escribió, por si la palabra era parte del nombre.
  const rareza = rarezaEnBusqueda(texto, opciones.market)
  if (rareza) {
    const filtrar = opciones.filtrar
    const conRareza = { ...opciones, sets, setIds: leida.setIds, filtrar: (q) => (filtrar ? filtrar(q) : q).in('rarity', rareza.formas) }
    const lista = await buscarCartas(rareza.resto, limite, conRareza)
    if (lista.length) return { lista, porIlustrador: false, rareza: rareza.clave, leida: { ...leida, ...partirBusqueda(rareza.resto) } }
  }
  let lista = await buscarCartas(texto, limite, { ...opciones, sets, setIds: leida.setIds })
  // «mew 151» puede ser el set o el Pokémon: si como set no hay nada, como nombre.
  if (!lista.length && leida.codigo) lista = await buscarCartas(normalizeSearch(crudo), limite, { ...opciones, sets })
  // «charizard metal» (1730): no hay carta que se llame así, pero sí un Charizard con esa versión.
  const dicha = lista.length ? null : versionEnBusqueda(normalizeSearch(crudo))
  if (dicha) {
    const suya = entenderBusqueda(dicha.resto, sets), busca = normalizeSearch(suya.texto)
    const todas = await buscarCartas(busca, Math.max(limite, 600), { ...opciones, sets, setIds: suya.setIds })
    const con = todas.length ? await cartasConVersion(todas, dicha.id, opciones.market).catch(() => []) : []
    if (con.length) return { lista: con.slice(0, limite), porIlustrador: false, parecidas: false, version: dicha.id, leida: { ...suya, ...partirBusqueda(busca) } }
  }
  let porIlustrador = false
  if (!lista.length) {
    lista = await buscarPorIlustrador(texto, limite, opciones)
    porIlustrador = lista.length > 0
  }
  // 1613: si así no sale nada, las más parecidas (una errata, una palabra de más, «delta»).
  let parecidas = false
  if (!lista.length) {
    lista = await buscarParecidas(crudo, limite, opciones).catch(() => [])
    parecidas = lista.length > 0
  }
  return { lista, porIlustrador, parecidas, leida: { ...leida, ...partirBusqueda(texto) } }
}
