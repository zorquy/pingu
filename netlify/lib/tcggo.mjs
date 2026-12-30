// TCGGO (tanda 588): el cruce carta → producto de Cardmarket, ya hecho.
//
// TCGGO (tcggo.com) sirve por RapidAPI un catálogo de Pokémon TCG donde
// cada carta trae `cardmarket_id` (el `idProduct` de Cardmarket: el
// Tropius 1 de Pitch Black es el 895789, y en el fichero abierto de
// Cardmarket el 895789 es «Tropius [Fruity Aroma | Solar Beam]» de la
// expansión 6569) y `tcgplayer_id`, además de los dos precios. Es el
// emparejamiento que la 587 intentaba deducir a ciegas por el orden de los
// productos y que en la vida real casaba un 15 %: aquí viene dado, carta
// por carta, y se cruza con una llave de verdad — el código del set y el
// NÚMERO —, no por nombres.
//
// Lo que se pide y lo que cuesta: el plan es de pago por peticiones, así
// que todo lo de aquí es puro (sin red) y la función que lo usa cuenta
// cada petición y para en un tope. Las expansiones («episodes») vienen
// de 20 en 20 (~9 páginas); las cartas de una expansión, de 100 en 100.
//
// VARIABLES DE ENTORNO (de la función, no de aquí): TCGGO_API_KEY.
import { numeroComparable } from './scrydex.mjs'
import { normalizeSearch, tieneCJK } from '../../js/texto.js'
import { rarezaCanonica } from '../../js/rarezas-nombres.js'

// La puerta de RapidAPI, que costó cuatro peticiones de 404 encontrar: el
// PDF describe el servidor por dentro (/v1/tcgapi/{game}/…) y RapidAPI
// publica las rutas SIN ese prefijo: /pokemon/episodes, /pokemon/cards,
// /pokemon/episodes/{id}/cards (lo dice la ficha de la API en RapidAPI,
// «Getting Started», no el PDF). El mismo proveedor tiene otra puerta,
// «Pokémon TCG API» (pokemon-tcg-api.p.rapidapi.com, rutas sin /pokemon),
// que no es a la que está suscrito PINGU. `TCGGO_BASE` en Netlify cambia
// la base sin desplegar, y el host de la cabecera sale de ella.
export const HOST = 'cardmarket-api-tcg.p.rapidapi.com'
export const URL_BASE = `https://${HOST}/pokemon`

// La base que manda: la variable de entorno si está, si no la de serie.
// Sin barra final, y el host de la cabecera sale de ella.
export function baseDe(env = {}) {
  const base = String(env?.TCGGO_BASE || URL_BASE).trim().replace(/\/+$/, '')
  let host = HOST
  try { host = new URL(base).host } catch { /* una base rota se queda con el host de serie */ }
  return { base, host }
}
export const POR_PAGINA_CARTAS = 100

export function cabeceras(clave, host = HOST) {
  return { 'x-rapidapi-key': clave, 'x-rapidapi-host': host, accept: 'application/json' }
}

export const urlEpisodios = (pagina = 1, base = URL_BASE) => `${base}/episodes?page=${pagina}`
// `/cards?episode_id=` y no `/episodes/{id}/cards`: en su documentación el
// primero es el que enseña `cardmarket_id` en la respuesta; el ejemplo del
// segundo no lo trae, y no se da por hecho lo que un ejemplo no enseña.
// `fresco` (1291d): un parámetro que cambia en cada pulsación del botón. Las
// MEP llegaban al servidor SIN las 25 cartas más nuevas (ids 83575–83600)
// mientras el playground de PINGU, con la misma clave, daba las 164: la
// dirección de siempre devuelve una copia vieja. Con una dirección nueva no
// hay copia que valga.
export const urlCartasDeEpisodio = (idEpisodio, pagina = 1, base = URL_BASE, { versiones = false, porPagina = POR_PAGINA_CARTAS, fresco = null } = {}) => `${base}/cards?episode_id=${idEpisodio}&per_page=${porPagina}&page=${pagina}${versiones ? '&include_variants=1' : ''}${fresco ? `&_=${fresco}` : ''}`
// Hasta 20 cartas por su id de TCGGO en una petición (la «batch lookup»
// de su documentación, 929): así se piden los precios por idioma de las
// versiones que alguien tiene.
export const POR_LOTE_DE_IDS = 20
export const urlCartasPorIds = (ids, base = URL_BASE) => `${base}/cards?ids=${ids.slice(0, POR_LOTE_DE_IDS).join(',')}&per_page=${POR_LOTE_DE_IDS}`

// ¿Quedan páginas? Su `paging` es { current, total, per_page }.
// Cuántas cartas dice TCGGO que tiene la lista (`results`), o null (1291).
export function anunciadasDe(respuesta) {
  const n = Number(respuesta?.results)
  return Number.isInteger(n) && n >= 0 ? n : null
}

export function hayMasPaginas(respuesta) {
  const p = respuesta?.paging
  if (p && Number.isFinite(Number(p.total)) && Number.isFinite(Number(p.current))) return Number(p.current) < Number(p.total)
  return false
}

export const codigoComparable = (c) => String(c || '').trim().toUpperCase()
// Sin puntuación: «Celebrations: Classic Collection» es «Celebrations
// Classic Collection», y «HS—Triumphant» se compara como «hs triumphant».
export const nombreComparable = (n) => normalizeSearch(String(n || '').replace(/&/g, 'and')).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()
const palabrasDe = (n) => nombreComparable(n).split(' ').filter(Boolean)

// Lo que guardamos de cada expansión suya (de las ~170, solo lo que hace
// falta para reconocerla y pedir sus cartas).
export function resumirEpisodio(e) {
  return {
    id: e.id, nombre: e.name || '', codigo: e.code || null, cartas: e.cards_total ?? null, fecha: e.released_at || null, logo: typeof e.logo === 'string' ? e.logo : null,
    // El símbolo (929, su anuncio: «symbol next to logo», una dirección
    // entera de images.tcggo.com, null si no hay).
    simbolo: typeof e.symbol === 'string' && /^https?:\/\//.test(e.symbol) ? e.symbol : null,
    // Lo IMPRESO en la carta («120» de «125/120») y la serie a la que
    // pertenece (tanda 644): sin la serie un set nuevo caía en «Sin
    // clasificar» en /cartas.
    impresas: Number.isInteger(e.cards_printed_total) ? e.cards_printed_total : null,
    serie: typeof e.series?.name === 'string' && e.series.name.trim() ? e.series.name.trim() : null,
    serieId: typeof e.series?.slug === 'string' && e.series.slug.trim() ? e.series.slug.trim() : null,
    // El logo de su serie (1363, su anuncio: «series logos… in the v1 API
    // now», una dirección entera de images.tcggo.com o null): la cabecera de
    // cada era en la estantería.
    serieLogo: typeof e.series?.logo === 'string' && /^https?:\/\//.test(e.series.logo) ? e.series.logo : null,
    // Lo que vale la expansión entera (646): la suma de sus mínimos en
    // Cardmarket y en TCGplayer, en euros. Es lo que su web enseña como
    // «Valor del set», y cambia cada día.
    valorCm: totalPositivo(e.prices?.cardmarket?.total),
    valorTp: totalPositivo(e.prices?.tcgplayer?.total),
    // Las ediciones gemelas en el otro catálogo (1027, `related_episodes`):
    // su id (en la numeración de ESE catálogo), de qué catálogo y el nombre.
    gemelos: gemelosDeEpisodio(e),
  }
}

// LAS EDICIONES GEMELAS (1027). TCGGO cuelga de cada expansión sus
// `related_episodes` (EN ↔ JP): una occidental puede tener varias japonesas
// (Evoluciones en Paldea ↔ Triplet Beat, Snow Hazard y Clay Burst) y una
// japonesa una occidental. El catálogo lo dice `lang` o, si falta, el juego
// (`pokemon-jp`).
export function gemelosDeEpisodio(e) {
  return (Array.isArray(e?.related_episodes) ? e.related_episodes : [])
    .map((r) => ({ id: Number(r?.id), lang: String(r?.lang || (r?.game?.slug === 'pokemon-jp' ? 'jp' : 'en')).toLowerCase() === 'jp' ? 'jp' : 'en', nombre: typeof r?.name === 'string' ? r.name : '' }))
    .filter((r) => Number.isInteger(r.id) && r.id > 0)
}

// Qué `tcggo_gemelos` le toca a cada set nuestro, con las dos listas de
// expansiones (la occidental, del emparejador; la japonesa, del calco). Solo
// pares en los que TENEMOS los dos sets: un enlace a un set que no existe no
// lleva a ninguna parte. Devuelve solo lo que cambia; lo igual no se toca,
// y lo corregido a mano lo repone el disparador de la 885 encima.
export function gemelasDeEpisodios({ setsWest = [], setsJp = [], episodiosWest = [], episodiosJp = [] } = {}) {
  const porTcggo = (sets) => new Map((sets || []).filter((s) => s && !s.oculto && Number(s.tcggo_id) > 0).map((s) => [Number(s.tcggo_id), s]))
  const west = porTcggo(setsWest)
  const jp = porTcggo(setsJp)
  const quiere = new Map()
  const anotar = (set, market, id) => {
    const k = `${market}|${set.id}`
    if (!quiere.has(k)) quiere.set(k, { set, market, ids: new Set() })
    quiere.get(k).ids.add(Number(id))
  }
  let pares = 0
  for (const e of episodiosWest || []) {
    const mio = west.get(Number(e?.id))
    for (const g of e?.gemelos || []) {
      if (g.lang !== 'jp') continue
      const suya = jp.get(Number(g.id))
      if (!mio || !suya) continue
      anotar(mio, 'WEST', g.id)
      anotar(suya, 'JP', e.id)
      pares++
    }
  }
  for (const e of episodiosJp || []) {
    const mio = jp.get(Number(e?.id))
    for (const g of e?.gemelos || []) {
      if (g.lang === 'jp') continue
      const suya = west.get(Number(g.id))
      if (!mio || !suya) continue
      anotar(mio, 'JP', g.id)
      anotar(suya, 'WEST', e.id)
      pares++
    }
  }
  const ordenada = (l) => [...new Set((Array.isArray(l) ? l : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b)
  const cambios = []
  for (const [market, sets] of [['WEST', setsWest], ['JP', setsJp]]) {
    for (const s of sets || []) {
      if (!s || s.oculto) continue
      const nuevo = ordenada([...(quiere.get(`${market}|${s.id}`)?.ids || [])])
      const actual = ordenada(s.tcggo_gemelos)
      if (nuevo.join() === actual.join()) continue
      cambios.push({ id: s.id, market, nombre: s.name_en || s.name || s.id, de: actual.length ? actual : null, a: { tcggo_gemelos: nuevo.length ? nuevo : null } })
    }
  }
  return { cambios, pares }
}

const totalPositivo = (x) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null)

// Qué expansión suya es un set nuestro. PRIMERO por el nombre inglés
// exacto (sin puntuación), y solo si ningún nombre casa, por el CÓDIGO de
// TCG Live («PRE», «CRZ»: nuestro `tcg_online_code` y su `code`). El orden
// importa y costó 111 pares mal escritos: nuestro «RR» de EX Team Rocket
// Returns es el «RR» de Rising Rivals en TCGGO (ellos abrevian el primero
// «TRR»), y por código la primera pasada mandó Team Rocket Returns a los
// productos de Rising Rivals. Un código es una convención (la 508); un
// nombre exacto no se confunde. Si dos expansiones comparten código,
// decide el nombre; y como último recurso, la única expansión cuyo nombre
// contiene todas las palabras del nuestro («30th Classic Collection» en
// «30th Celebration: Classic Collection»). Varios sets nuestros pueden
// caer en la misma expansión (Crown Zenith y su Galarian Gallery): allí
// las GG viven dentro de la madre con su número «gg12», y el número separa.
// Sets nuestros cuyo nombre no se parece al de la expansión suya donde
// viven sus cartas, uno a uno y con el porqué: en TCGGO las cartas de la
// Classic Collection del 30 aniversario están dentro de «30th Celebration»
// (no hay expansión aparte), igual que las Trainer Gallery dentro de su
// set madre — pero esas se resuelven solas por el código.
export const ALIAS_EPISODIO = {
  '30th-c': '30th Celebration',
}

// Las expansiones que se prueban DESPUÉS si la elegida viene vacía: en
// TCGGO «Astral Radiance Trainer Gallery» existe como expansión pero no
// tiene cartas (viven en «Astral Radiance» con su número TG01), y lo mismo
// las Shiny Vault. Son las del mismo código y las cuyo nombre es el
// principio del nuestro («Hidden Fates» para «Hidden Fates Shiny Vault»).
export function alternativasDe(set, episodios, elegida) {
  const codigo = codigoComparable(set?.tcg_online_code)
  const nuestro = nombreComparable(set?.name_en || set?.name)
  const vistas = new Set(elegida ? [elegida.id] : [])
  const fuera = []
  for (const e of episodios || []) {
    if (vistas.has(e.id)) continue
    const suyo = nombreComparable(e.nombre)
    const mismoCodigo = codigo && codigoComparable(e.codigo) === codigo
    const esPrefijo = suyo && nuestro.startsWith(suyo + ' ')
    if (mismoCodigo || esPrefijo) { vistas.add(e.id); fuera.push(e) }
  }
  // Las de nombre más largo primero (la más específica), y la madre al final.
  return fuera.sort((a, b) => nombreComparable(b.nombre).length - nombreComparable(a.nombre).length)
}

export function episodioDeSet(set, episodios) {
  const alias = ALIAS_EPISODIO[String(set?.id || '')]
  if (alias) {
    const porAlias = (episodios || []).filter((e) => nombreComparable(e.nombre) === nombreComparable(alias))
    if (porAlias.length === 1) return { episodio: porAlias[0], por: 'alias' }
  }
  const nombresNuestros = [set?.name_en, set?.name].map(nombreComparable).filter(Boolean)
  const porNombreExacto = (episodios || []).filter((e) => nombresNuestros.includes(nombreComparable(e.nombre)))
  if (porNombreExacto.length === 1) return { episodio: porNombreExacto[0], por: 'nombre' }
  if (porNombreExacto.length > 1) return { episodio: null, porque: `${porNombreExacto.length} expansiones suyas con ese nombre` }
  // Todas nuestras palabras dentro del nombre suyo, y solo una expansión:
  // «Team Rocket Returns» en «EX Team Rocket Returns». Va ANTES que el
  // código porque ex7 [RR] casó por código con Rising Rivals dos veces
  // seguidas (la guarda del tcgid lo paró la segunda); un nombre entero
  // dentro de otro dice más que una abreviatura que cada catálogo escribe
  // a su manera.
  const palabras = palabrasDe(set?.name_en || set?.name)
  if (palabras.length >= 2) {
    const contienen = (episodios || []).filter((e) => { const suyas = palabrasDe(e.nombre); return palabras.every((p) => suyas.includes(p)) })
    if (contienen.length === 1) return { episodio: contienen[0], por: 'palabras' }
  }
  const codigo = codigoComparable(set?.tcg_online_code)
  if (codigo) {
    const porCodigo = (episodios || []).filter((e) => codigoComparable(e.codigo) === codigo)
    if (porCodigo.length === 1) return { episodio: porCodigo[0], por: 'codigo' }
    if (porCodigo.length > 1) {
      const porNombre = porCodigo.filter((e) => nombreComparable(e.nombre) === nombreComparable(set.name_en || set.name))
      if (porNombre.length === 1) return { episodio: porNombre[0], por: 'codigo+nombre' }
      return { episodio: null, porque: `${porCodigo.length} expansiones suyas con el código ${codigo}: ${porCodigo.map((e) => `${e.id} ${e.nombre}`).join(', ')}` }
    }
  }
  return { episodio: null, porque: codigo ? `ninguna expansión suya con el código ${codigo} ni el nombre «${set.name_en || set.name}»` : `nuestro set no tiene código de TCG Live y ninguna expansión suya se llama «${set.name_en || set.name}»` }
}

// Solo los dígitos de un número: «TG01» → «1», «SV001» → «1», «SWSH001» →
// «1». Para la segunda pasada, cuando los prefijos no coinciden.
export const soloDigitos = (n) => numeroComparable(n).replace(/[^0-9]/g, '')
const prefijoDeTcgid = (t) => String(t || '').toLowerCase().replace(/-[^-]*$/, '')

// Empareja las cartas de UN set nuestro con las de SU expansión, en tres
// pasadas, de la llave más fuerte a la más floja, y cada carta se casa una
// sola vez:
//   1. Su `tcgid` es EXACTAMENTE nuestro id (base1-4 = base1-4). Es lo que
//      separa la ilimitada de la 1.ª edición en Base Set, Jungle, Fossil,
//      Team Rocket, Gym y Neo, donde las dos llevan el mismo número: solo
//      una de las dos lleva el id de pokemontcg.io.
//   2. El NÚMERO, cuando es único en los dos lados.
//   3. Solo los DÍGITOS del número, cuando es único en los dos lados entre
//      lo que queda: nuestras Trainer Gallery van «TG01» y las suyas, que
//      viven en una expansión aparte, «1»; las Shiny Vault «SV001» / «1».
// Y en las pasadas 2 y 3, si hay VARIAS suyas con el mismo número, se queda
// la que tiene un tcgid que acaba en dígitos y las demás no: en las promos
// la sellada va «mepr-MEP001s» (o sin tcgid) y la normal «mepr-MEP001».
// Lo que queda sin par lo dice con el motivo, y si había varias suyas con
// el mismo número, cuáles (para saber qué distingue a las que sobran).
// TCGGO lista en `/cards` lo que VENDE de una expansión, y `type` dice
// qué es: «singles» son cartas sueltas; lo demás (sobres, cajas, lotes)
// no es una carta y no puede casar con ninguna nuestra ni crearse como
// tal (tanda 644). Sin `type` se toma por carta: el campo es suyo y puede
// no venir.
export function esCartaSuelta(c) {
  return !c?.type || String(c.type).toLowerCase() === 'singles'
}

// LAS VERSIONES DE UNA CARTA (806). TCGGO ha empezado a dar cada impresión
// como una carta aparte: la Reverse Holo del Snorlax de Plasma Storm es la
// 43552 y la normal la 12774 — mismo número, mismo nombre, el MISMO
// `cardmarket_id`, sin foto ni ataques, y NINGÚN campo que diga qué versión
// es (PINGU pasó las dos fichas). Sin esto, el catálogo creaba la segunda
// como carta nueva («tcggo-43552», un Snorlax duplicado) y los precios se
// quedaban con la primera que llegara, que podía ser la de la Reverse.
// Hasta saber cuál es cuál, la carta es UNA: la principal es la que trae
// foto, luego la que trae ataques o habilidades, y luego la de id más bajo
// (la que existía antes de las versiones). Las demás se devuelven aparte.
export function esMasPrincipal(a, b) {
  const foto = (c) => (typeof c?.image === 'string' && c.image ? 1 : 0)
  const juego = (c) => ((Array.isArray(c?.attacks) && c.attacks.length) || (Array.isArray(c?.abilities) && c.abilities.length) ? 1 : 0)
  if (foto(a) !== foto(b)) return foto(a) > foto(b)
  if (juego(a) !== juego(b)) return juego(a) > juego(b)
  return Number(a?.id) < Number(b?.id)
}

export function separarVersiones(suyas) {
  const grupos = new Map()
  const sueltas = []
  for (const s of suyas || []) {
    // Una versión es la MISMA carta en Cardmarket (mismo producto): una
    // sello de staff o de presentación lleva producto propio y es otra.
    const numero = String(s?.card_number ?? '').trim()
    const nombre = nombreComparable(s?.name)
    const producto = Number(s?.cardmarket_id)
    if (!numero || !nombre || !Number.isInteger(producto) || producto <= 0) { sueltas.push(s); continue }
    const k = `${numero}#${nombre}#${producto}`
    grupos.set(k, (grupos.get(k) || []).concat([s]))
  }
  const principales = [...sueltas]
  const versiones = []
  for (const g of grupos.values()) {
    const [p, ...resto] = [...g].sort((a, b) => (esMasPrincipal(a, b) ? -1 : esMasPrincipal(b, a) ? 1 : 0))
    principales.push(p)
    for (const v of resto) versiones.push({ de: p.id, id: v.id, numero: p.card_number, nombre: p.name })
  }
  return { principales, versiones }
}

export function emparejarPorNumero(cartas, todasSuyas, { setId = '' } = {}) {
  const suyas = (todasSuyas || []).filter(esCartaSuelta)
  const pares = []
  const sinPar = []
  const usados = new Set()
  const libres = () => (suyas || []).filter((s) => !usados.has(s.id))
  const casar = (c, s, por) => {
    const idProduct = Number(s.cardmarket_id)
    if (!Number.isInteger(idProduct) || idProduct <= 0) return false
    usados.add(s.id)
    pares.push({ id: c.id, numero: String(c.local_id ?? ''), idProduct, tcgplayerId: Number(s.tcgplayer_id) || null, tcggoId: s.id ?? null, tcgid: s.tcgid || null, por })
    return true
  }
  const pendientes = [...(cartas || [])]
  // 1. tcgid exacto.
  const porTcgid = new Map()
  for (const s of suyas || []) if (s.tcgid) porTcgid.set(String(s.tcgid).toLowerCase(), [...(porTcgid.get(String(s.tcgid).toLowerCase()) || []), s])
  for (let i = pendientes.length - 1; i >= 0; i--) {
    const c = pendientes[i]
    const candidatas = (porTcgid.get(String(c.id).toLowerCase()) || []).filter((s) => !usados.has(s.id))
    if (candidatas.length === 1 && casar(c, candidatas[0], 'tcgid')) pendientes.splice(i, 1)
  }
  // 2 y 3. Número entero; luego solo dígitos.
  for (const [clave, por] of [[numeroComparable, 'numero'], [soloDigitos, 'digitos']]) {
    const porClave = new Map()
    for (const s of libres()) {
      const n = clave(s.card_number)
      if (!n) continue
      porClave.set(n, [...(porClave.get(n) || []), s])
    }
    const nuestrasPorClave = new Map()
    for (const c of pendientes) {
      const n = clave(c.local_id)
      if (n) nuestrasPorClave.set(n, (nuestrasPorClave.get(n) || 0) + 1)
    }
    for (let i = pendientes.length - 1; i >= 0; i--) {
      const c = pendientes[i]
      const n = clave(c.local_id)
      let candidatas = (porClave.get(n) || []).filter((s) => !usados.has(s.id))
      if (candidatas.length > 1) {
        const normales = candidatas.filter((s) => /\d$/.test(String(s.tcgid || '')))
        if (normales.length === 1) candidatas = normales
      }
      if (candidatas.length !== 1 || nuestrasPorClave.get(n) !== 1) continue
      if (!casar(c, candidatas[0], por)) {
        sinPar.push({ id: c.id, numero: String(c.local_id ?? ''), porque: 'TCGGO no le da id de Cardmarket' })
        pendientes.splice(i, 1)
        continue
      }
      pendientes.splice(i, 1)
    }
  }
  // 4. Por NOMBRE, cuando el número no dice nada (652). El 30 aniversario
  // de TCGGO lleva dentro la Classic Collection, y sus números no son los
  // nuestros: TCGdex numera la Classic 001–030 y TCGGO la numera como la
  // carta original («Charizard 4/102», «Zacian V SSH138»). Por número no
  // casaba ni una, así que el catálogo las creó por SEGUNDA vez en el set
  // del Celebration —y las nuestras, sin foto, caían al respaldo de
  // Limitless por código + número, que con «30C» y «001» devuelve el
  // Exeggcute. Lo que queda sin casar por los tres pasos de arriba se casa
  // por el nombre inglés, solo cuando es ÚNICO en los dos lados entre lo
  // que queda: es la misma regla de unicidad que el número.
  const porNombre = new Map()
  for (const s of libres()) {
    const n = nombreComparable(s.name)
    if (n) porNombre.set(n, [...(porNombre.get(n) || []), s])
  }
  const nuestrasPorNombre = new Map()
  for (const c of pendientes) {
    const n = nombreComparable(c.name_en || c.name)
    if (n) nuestrasPorNombre.set(n, (nuestrasPorNombre.get(n) || 0) + 1)
  }
  for (let i = pendientes.length - 1; i >= 0; i--) {
    const c = pendientes[i]
    const n = nombreComparable(c.name_en || c.name)
    if (!n) continue
    const candidatas = (porNombre.get(n) || []).filter((s) => !usados.has(s.id))
    if (candidatas.length !== 1 || nuestrasPorNombre.get(n) !== 1) continue
    if (!casar(c, candidatas[0], 'nombre')) {
      sinPar.push({ id: c.id, numero: String(c.local_id ?? ''), porque: 'TCGGO no le da id de Cardmarket' })
      pendientes.splice(i, 1)
      continue
    }
    pendientes.splice(i, 1)
  }
  // Lo que queda, con el motivo.
  const porNumeroLibre = new Map()
  const porDigitosLibre = new Map()
  for (const s of libres()) {
    const n = numeroComparable(s.card_number)
    if (n) porNumeroLibre.set(n, [...(porNumeroLibre.get(n) || []), s])
    const d = soloDigitos(s.card_number)
    if (d) porDigitosLibre.set(d, [...(porDigitosLibre.get(d) || []), s])
  }
  const describir = (lista) => lista.map((s) => `«${s.name_numbered || s.name}» ${s.tcgid || 'sin tcgid'}`).join(', ')
  for (const c of pendientes) {
    const exactas = porNumeroLibre.get(numeroComparable(c.local_id)) || []
    const porDigitos = exactas.length ? [] : porDigitosLibre.get(soloDigitos(c.local_id)) || []
    sinPar.push({
      id: c.id,
      numero: String(c.local_id ?? ''),
      porque: exactas.length > 1
        ? `${exactas.length} cartas suyas con ese número: ${describir(exactas)}`
        : porDigitos.length > 1
          ? `${porDigitos.length} cartas suyas con esos dígitos: ${describir(porDigitos)}`
          : porDigitos.length === 1
            ? `una suya con esos dígitos pero otra nuestra también los tiene: ${describir(porDigitos)}`
            : 'ninguna carta suya con ese número',
    })
  }
  pares.sort((a, b) => (/^\d+$/.test(a.numero) && /^\d+$/.test(b.numero) ? Number(a.numero) - Number(b.numero) : a.numero.localeCompare(b.numero)))
  // De qué set dicen ser las suyas, por el prefijo de su tcgid (pl2-12 →
  // «pl2»): el más repetido entre los pares. Sirve para la guarda de la
  // función: si es el id de OTRO set nuestro, la expansión no es esta.
  const cuenta = new Map()
  for (const p of pares) if (p.tcgid) { const pre = prefijoDeTcgid(p.tcgid); cuenta.set(pre, (cuenta.get(pre) || 0) + 1) }
  const [prefijoDominante] = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0] || [null]
  return { pares, sinPar, sobran: suyas.length - usados.size, descartadas: (todasSuyas || []).length - suyas.length, prefijoDominante, ejemplosSuyos: libres().slice(0, 6).map((s) => String(s.card_number ?? '')) }
}

// Cómo contesta RapidAPI cuando se acaba el plan: 429 (límite por segundo
// o por mes) o 403 («You have exceeded the MONTHLY quota»). Con cualquiera
// de los dos la pasada PARA: seguir pidiendo es seguir gastando.
export function esLimiteDelPlan(estado, texto = '') {
  return estado === 429 || (estado === 403 && /quota|limit|exceeded/i.test(String(texto)))
}

// ── De una carta suya a nuestra fila de precios (tanda 589) ──
//
// Lo que TCGGO da por carta y NADIE más daba: el mínimo Near Mint de
// Cardmarket EN CADA IDIOMA (`lowest_near_mint` a secas es el general,
// que coincide con el inglés en su propia web; `_DE`, `_FR`, `_ES`, `_IT`
// los demás), las medias, cuántas hay a la venta, TCGplayer ya en euros,
// y las gradeadas (Cardmarket en euros, eBay en dólares). Un cero o un
// nulo se guarda como null: un precio que no está no vale cero.
const positivo = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)
// `graded` viene como `[]` cuando no hay nada y como objeto cuando hay:
// solo el objeto con algo dentro se guarda.
const objetoOnull = (v) => (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length ? v : null)

export function filaDePreciosTcggo(cardId, carta, { ahora = new Date(), mercado = 'WEST' } = {}) {
  const cm = carta?.prices?.cardmarket || {}
  const tp = carta?.prices?.tcg_player || {}
  const ebay = carta?.prices?.ebay || {}
  const idProduct = Number(carta?.cardmarket_id)
  // El coreano y el chino (671): su catálogo japonés da los mínimos de las
  // impresiones coreana y china al lado de la japonesa (en su web, «Korean
  // 8,00 € · Chinese 8,50 €»). No tenemos su JSON delante —PINGU no pudo
  // pedirlo: su clave del playground es BASIC—, así que se leen las
  // grafías que un catálogo puede usar y la primera que traiga cifra vale.
  const primera = (claves) => { for (const k of claves) { const v = positivo(cm[k]); if (v != null) return v } return null }
  return {
    card_id: cardId,
    ...(Number.isInteger(idProduct) && idProduct > 0 ? { cm_id_product: idProduct } : {}),
    cm_low: positivo(cm.lowest_near_mint),
    // En el mercado JP el general ES el japonés (ver cm_low_ja): escribirlo
    // como inglés afirmaba un precio inglés de una impresión japonesa (671).
    cm_low_en: mercado === 'JP' ? primera(['lowest_near_mint_EN']) : positivo(cm.lowest_near_mint),
    cm_low_de: positivo(cm.lowest_near_mint_DE),
    cm_low_fr: positivo(cm.lowest_near_mint_FR),
    cm_low_es: positivo(cm.lowest_near_mint_ES),
    cm_low_it: positivo(cm.lowest_near_mint_IT),
    // El japonés (642): su catálogo japonés lo da como `_JP`; y si una carta
    // del mercado JP solo trae el general, ese general ES el japonés.
    cm_low_ja: positivo(cm.lowest_near_mint_JP) ?? (mercado === 'JP' ? positivo(cm.lowest_near_mint) : null),
    cm_low_ko: primera(['lowest_near_mint_KR', 'lowest_near_mint_KO', 'lowest_near_mint_KOR']),
    cm_low_zh: primera(['lowest_near_mint_CN', 'lowest_near_mint_ZH', 'lowest_near_mint_TW', 'lowest_near_mint_TC', 'lowest_near_mint_SC', 'lowest_near_mint_CHT', 'lowest_near_mint_CHS', 'lowest_near_mint_CH']),
    cm_avg30: positivo(cm['30d_average']),
    cm_avg7: positivo(cm['7d_average']),
    cm_disponibles: Number.isInteger(cm.available_items) ? cm.available_items : null,
    cm_gradeadas: objetoOnull(cm.graded),
    ebay_gradeadas: objetoOnull(ebay.graded),
    tp_market_eur: tp.currency === 'EUR' ? positivo(tp.market_price) : null,
    tp_mid_eur: tp.currency === 'EUR' ? positivo(tp.mid_price) : null,
    tcggo_id: Number.isInteger(carta?.id) ? carta.id : null,
    tcggo_updated: ahora.toISOString(),
    origen: 'tcggo',
    checked_at: ahora.toISOString(),
  }
}

// Lo que se escribe de un set a partir de SU expansión: el logo, su id, y
// la fecha y el total solo si los nuestros están vacíos (lo decide la
// función de la base).
// Un set UNA vez por lote (938). Un set puede colgar de dos expansiones —su
// propio par y como hermano (853) de otra—, y un upsert que toca la misma
// fila dos veces lo rechaza Postgres entero (21000): la pasada de precios se
// paraba ahí, antes de escribir un solo precio. Gana la de su propio par
// (`propias`: set → expansión), y si no, la primera.
export function sinSetsRepetidos(filas, propias = {}) {
  const suya = (f) => Number(propias?.[f.id]?.episodio) === Number(f.tcggo_id)
  const orden = [...(filas || [])].sort((a, b) => Number(suya(b)) - Number(suya(a)))
  const vistos = new Set()
  return orden.filter((f) => (vistos.has(f.id) ? false : (vistos.add(f.id), true)))
}

export function filaDeSetTcggo(setId, episodio) {
  return {
    id: setId,
    tcggo_id: Number.isInteger(episodio?.id) ? episodio.id : null,
    logo: typeof episodio?.logo === 'string' && /^https?:\/\//.test(episodio.logo) ? episodio.logo : null,
    // Lo ignora la función de la base hasta la migración 929 (lee sus
    // columnas por nombre): mandarlo antes no rompe nada.
    simbolo: typeof episodio?.simbolo === 'string' && /^https?:\/\//.test(episodio.simbolo) ? episodio.simbolo : null,
    // El logo de su era (1363); lo ignora la base hasta su migración.
    logo_serie: typeof episodio?.serieLogo === 'string' && /^https?:\/\//.test(episodio.serieLogo) ? episodio.serieLogo : null,
    fecha: typeof episodio?.fecha === 'string' && /^\d{4}-\d{2}-\d{2}/.test(episodio.fecha) ? episodio.fecha.slice(0, 10) : null,
    cartas: Number.isInteger(episodio?.cartas) && episodio.cartas > 0 ? episodio.cartas : null,
    impresas: Number.isInteger(episodio?.impresas) && episodio.impresas > 0 ? episodio.impresas : null,
    valor_cm: totalPositivo(episodio?.valorCm),
    valor_tp: totalPositivo(episodio?.valorTp),
  }
}

// ── El catálogo desde TCGGO (tanda 640) ──

// El catálogo japonés es otro «juego» en su API: `/pokemon-jp/…`. La base
// de serie acaba en `/pokemon`; la japonesa se saca de ella para que
// TCGGO_BASE siga valiendo para las dos.
export function baseJpDe(base) {
  return String(base || '').replace(/\/pokemon$/, '/pokemon-jp')
}

// Su «supertype» a nuestra categoría (la de TCGdex: Pokemon | Trainer | Energy).
export function categoriaDe(supertype) {
  const s = String(supertype || '').toLowerCase()
  if (/pok/.test(s)) return 'Pokemon'
  if (/trainer|entrenador/.test(s)) return 'Trainer'
  if (/energ/.test(s)) return 'Energy'
  return null
}

// LA CLASE Y LA FASE DE UNA CARTA (1363). TCGGO da desde noviembre de 2026
// `card_type` («Pokémon», «Supporter», «Item»…) y `card_subtype` («Basic»,
// «Stage 1»…; null si no lo tienen), aparte de `supertype`, que en lo nuevo
// llega vacío. Sin clase, en Jugar una carta no es Pokémon ni Entrenador ni
// Energía: con Delta Reign hubo que clasificar a mano sus 141 (la 1281). Se
// pasa a NUESTROS valores (los de TCGdex: Pokemon | Trainer | Energy, Basic
// | Stage1 | Stage2, Supporter | Item | Stadium | Tool, Normal | Special) y
// lo que no se reconoce se queda en null: un campo que falta no es un NO
// (la 901), pero uno inventado sí miente.
const simple = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
export function fichaDeJuegoDe(carta) {
  const tipo = simple(carta?.card_type)
  const sub = simple(carta?.card_subtype)
  const ambos = `${tipo} ${sub}`
  const ficha = { category: null, trainer_type: null, stage: null, energy_type: null }
  const entrenador = (clase) => Object.assign(ficha, { category: 'Trainer', trainer_type: clase })
  // La herramienta antes que «Pokémon»: su nombre es «Pokémon Tool».
  if (/\b(pokemon tool|tool)\b/.test(ambos) && !/\benerg/.test(tipo)) entrenador('Tool')
  else if (/\bsupporter\b/.test(ambos)) entrenador('Supporter')
  else if (/\bstadium\b/.test(ambos)) entrenador('Stadium')
  else if (/\bitem\b/.test(ambos)) entrenador('Item')
  else if (/\btrainer\b/.test(tipo)) ficha.category = 'Trainer'
  else if (/\benerg/.test(tipo)) {
    ficha.category = 'Energy'
    if (/\bspecial\b/.test(ambos)) ficha.energy_type = 'Special'
    else if (/\bbasic\b/.test(ambos)) ficha.energy_type = 'Normal'
  } else if (/\bpokemon\b/.test(tipo)) {
    ficha.category = 'Pokemon'
    if (/^(basic|basico)$/.test(sub)) ficha.stage = 'Basic'
    else if (/^(stage|fase) ?1$/.test(sub)) ficha.stage = 'Stage1'
    else if (/^(stage|fase) ?2$/.test(sub)) ficha.stage = 'Stage2'
  }
  // Sin `card_type` (lo viejo, o lo que aún no lo tenga), lo de siempre.
  if (!ficha.category) ficha.category = categoriaDe(carta?.supertype)
  return ficha
}

// El id de un set que TCGGO tiene y nosotros no: su código en minúsculas
// si lo tiene y no está cogido (es lo que más se parece a los ids de
// TCGdex: «sv1a», «pbl»), y si no, «tg-<id suyo>».
export function idDeSetNuevo(episodio, idsNuestros) {
  const cogidos = new Set([...(idsNuestros || [])].map((x) => String(x).toLowerCase()))
  const codigo = String(episodio?.codigo || '').trim().toLowerCase().replace(/[^a-z0-9.-]/g, '')
  if (codigo && !cogidos.has(codigo)) return codigo
  return `tg-${episodio?.id}`
}

// La serie (la «era» de /cartas) de una expansión suya, en NUESTROS
// términos: si ya tenemos un set cuya serie se llama igual en inglés —o
// en el nombre a secas—, la suya es esa misma (`serie_id` incluido, que es
// lo que cruza con `tcg_eras`). Si no, la serie es nueva y entra con su
// slug por id y su nombre como inglés: mejor una era nueva con nombre que
// «Sin clasificar».
// Con `episodios` (la lista de TCGGO), primero la era de un HERMANO (825):
// un set nuestro a la vista cuya expansión es de la MISMA serie de TCGGO.
// Comparar el nombre de su serie con los de las nuestras falla en cuanto
// los dos catálogos la llaman distinto, y entonces cada set nuevo abría su
// propia era: Jungle suelto, fuera de la de Expansion Pack.
export function serieDeEpisodio(episodio, sets, episodios = null) {
  const clave = claveDeSerie(episodio)
  if (clave && Array.isArray(episodios)) {
    const porId = new Map(episodios.map((e) => [Number(e.id), e]))
    const hermano = (sets || []).find((s) => !s.oculto && s.serie_id && s.tcggo_id > 0 && Number(s.tcggo_id) !== Number(episodio.id) && claveDeSerie(porId.get(Number(s.tcggo_id))) === clave)
    if (hermano) return { serie_id: hermano.serie_id, serie_name: hermano.serie_name || null, serie_name_en: hermano.serie_name_en || episodio.serie || null, por: 'hermano' }
  }
  const nombre = nombreComparable(episodio?.serie)
  if (!nombre) return null
  const nuestro = (sets || []).find((s) => [s.serie_name_en, s.serie_name].map(nombreComparable).includes(nombre) && s.serie_id)
  if (nuestro) return { serie_id: nuestro.serie_id, serie_name: nuestro.serie_name || null, serie_name_en: nuestro.serie_name_en || null, por: 'nuestra' }
  return { serie_id: episodio?.serieId || null, serie_name: null, serie_name_en: episodio.serie, por: 'nueva' }
}

// La serie de una expansión suya, como CLAVE: el slug si lo trae y si no
// el nombre. Sin ninguna de las dos, null (no se sabe, no «otra serie»).
export function claveDeSerie(episodio) {
  if (episodio?.serieId) return `id:${String(episodio.serieId).toLowerCase()}`
  const n = nombreComparable(episodio?.serie)
  return n ? `n:${n}` : null
}

const PROMO = /\bpromos?\b/i
const slugDe = (x) => normalizeSearch(String(x || '')).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const mismaSerie = (s, e) => (s.serie_id || null) === e.serie_id && (s.serie_name || null) === (e.serie_name || null) && (s.serie_name_en || null) === (e.serie_name_en || null)

// LAS ERAS DEL JAPONÉS, COMO LAS TIENE TCGGO (825). PINGU: «Jungle no está
// en la era de Base, sale suelto, y hay un montón de sets fuera de era». La
// era de un set japonés se decidía UNA vez, al crearlo, comparando el NOMBRE
// de su serie con los nuestros (`serieDeEpisodio`), y lo que no casaba
// abría una era propia; los sets que ya existían conservaban la suya (de
// TCGdex o de Scrydex). Así que la misma serie de TCGGO acababa repartida en
// varias eras.
//
// Aquí la serie de TCGGO es la que AGRUPA, y lo nuestro solo pone el
// identificador: cada serie suya se queda con el `serie_id` que ya lleve la
// mayoría de sus sets —el que tenga era colocada a mano en /admin
// (`tcg_eras`, `aMano`) gana—, de modo que lo configurado no se pierde. Dos
// series suyas no comparten identificador (la más grande elige primero), y
// una serie en la que ningún set tiene uno estrena `tg-<slug>`.
//
// Un set cuya expansión no trae serie, y que está suelto, se coloca por los
// sets viejos (`viejos`) y por las fechas: ver más abajo.
//
// Y lo que alguien movió A MANO no se pisa: `puestas` es lo que esta pasada
// escribió la última vez; si el set ya no lo tiene, lo ha cambiado una
// persona (/admin → Colecciones) y se respeta.
export function erasDeTcggo(sets, episodios, opciones = {}) {
  const { aMano = new Set(), puestas = {} } = opciones
  const porId = new Map((episodios || []).map((e) => [Number(e.id), e]))
  const grupos = new Map()
  const sinSerie = []
  for (const s of sets || []) {
    if (!s || s.oculto || s.tcggo_id == null) continue
    const e = porId.get(Number(s.tcggo_id))
    if (!e) continue
    const clave = claveDeSerie(e)
    if (!clave) { sinSerie.push(s); continue }
    if (!grupos.has(clave)) grupos.set(clave, { clave, nombre: e.serie || null, slug: slugDe(e.serieId || e.serie), sets: [] })
    grupos.get(clave).sets.push(s)
  }
  const cogidos = new Set()
  const orden = [...grupos.values()].sort((a, b) => b.sets.length - a.sets.length || a.clave.localeCompare(b.clave))
  for (const g of orden) {
    const cuenta = new Map()
    for (const s of g.sets) if (s.serie_id) cuenta.set(s.serie_id, (cuenta.get(s.serie_id) || 0) + 1)
    const candidatos = [...cuenta.entries()]
      .filter(([id]) => !cogidos.has(id))
      .sort((a, b) => (aMano.has(b[0]) ? 1 : 0) - (aMano.has(a[0]) ? 1 : 0) || b[1] - a[1] || a[0].localeCompare(b[0]))
    let id = candidatos[0]?.[0] || null
    if (!id) {
      const base = `tg-${g.slug || 'serie'}`
      id = base
      for (let n = 2; cogidos.has(id); n++) id = `${base}-${n}`
    }
    cogidos.add(id)
    // El nombre propio (el de TCGdex o Scrydex, a veces en español) se
    // conserva del set que ya llevaba ese identificador; el inglés es el de
    // TCGGO, que es quien agrupa.
    const ref = g.sets.find((s) => s.serie_id === id && s.serie_name) || null
    g.serie = { serie_id: id, serie_name: ref?.serie_name || null, serie_name_en: g.nombre || ref?.serie_name_en || null }
    const fechas = g.sets.filter((s) => !PROMO.test(`${s.name || ''} ${s.name_en || ''}`)).map((s) => Date.parse(s.release_date || '')).filter(Number.isFinite)
    g.desde = fechas.length ? Math.min(...fechas) : null
    g.hasta = fechas.length ? Math.max(...fechas) : null
  }
  const destino = new Map()
  for (const g of orden) for (const s of g.sets) destino.set(s.id, { serie: g.serie, por: 'tcggo' })

  // LOS QUE TCGGO NO DICE DE QUÉ SERIE SON (la segunda pasada de la 825). En
  // producción TCGGO trae serie para 68 de los 255 sets japoneses: todo lo
  // antiguo —Expansion Pack, Jungle, Neo, ADV, PCG— viene sin ella. Un set
  // que ya está en una era con otros se queda donde está (es lo que dijeron
  // TCGdex o Scrydex). Los demás:
  //   · SIN ERA: sin `serie_id`, en un cajón («Other»: no es una era, se
  //     tragaba de 1999 a 2007) o colocado por esta pasada antes (`puestas`):
  //     se decide del todo.
  //   · SOLOS en su era: solo se mueven si otra era los CUBRE por fechas
  //     (Jungle dentro de Original) o por nombre; si caen en un hueco son
  //     una era de un set de verdad (VS, Web) y se quedan.
  // Por este orden:
  //   1. un set VIEJO escondido con el mismo nombre (`viejos`, los de
  //      TCGdex y Scrydex que el calco sustituyó): su era;
  //   2. un PROMO va a la era que empieza en los seis meses siguientes: los
  //      promos de una era salen antes que su primer set (PCG-P, DPt Promos);
  //   3. la era a la vista que cubre su fecha; si son dos (XY y Sun & Moon
  //      se solapan en 2016-2017), la que empezó más tarde;
  //   4. (solo los sin era) la era a la vista anterior, si el hueco es de
  //      menos de un año: una era dura hasta que empieza la siguiente (Team
  //      Rocket, 1997-11, entre Original y Vending);
  //   5. (solo los sin era) la de los sets viejos que cubre su fecha (una era
  //      entera que hoy no tiene nada a la vista), y si no, la anterior
  //      contando las de los viejos.
  // Si no, `sinEra` con el porqué. Las fechas de los promos no hacen tramo.
  const CAJON = /^(other|others|misc|miscellaneous)$/i
  const visibles = (sets || []).filter((s) => s && !s.oculto)
  const usoDeId = new Map()
  for (const s of visibles) if (s.serie_id) usoDeId.set(s.serie_id, (usoDeId.get(s.serie_id) || 0) + 1)
  const puestaPorEsta = (s) => Object.prototype.hasOwnProperty.call(puestas, s.id) && puestas[s.id] === (s.serie_id || null)
  const sinEraPropia = (s) => !s.serie_id || CAJON.test(s.serie_id) || puestaPorEsta(s)
  const solo = (s) => !sinEraPropia(s) && usoDeId.get(s.serie_id) === 1
  const enGrupo = new Set(orden.flatMap((g) => g.sets.map((x) => x.id)))
  const sinEraLista = sinSerie.filter(sinEraPropia)
  const solos = sinSerie.filter(solo)
  const esPromo = (s) => PROMO.test(`${s.name || ''} ${s.name_en || ''}`)
  const tramosDe = (lista, serieDe) => {
    const m = new Map()
    for (const s of lista) {
      const serie = serieDe(s)
      if (!serie?.serie_id || CAJON.test(serie.serie_id)) continue
      if (!m.has(serie.serie_id)) m.set(serie.serie_id, { serie, desde: null, hasta: null })
      const t = m.get(serie.serie_id)
      if (!t.serie.serie_name && serie.serie_name) t.serie = serie
      const d = Date.parse(s.release_date || '')
      if (esPromo(s) || !Number.isFinite(d)) continue
      t.desde = t.desde == null ? d : Math.min(t.desde, d)
      t.hasta = t.hasta == null ? d : Math.max(t.hasta, d)
    }
    return [...m.values()].filter((t) => t.desde != null)
  }
  const serieDeFila = (s) => (s.serie_id ? { serie_id: s.serie_id, serie_name: s.serie_name || null, serie_name_en: s.serie_name_en || null } : null)
  const viejos = (opciones.viejos || []).filter((s) => s?.serie_id && !CAJON.test(s.serie_id))
  const porNombreViejo = new Map()
  for (const v of viejos) for (const n of new Set([v.name_en, v.name].map(nombreComparable).filter(Boolean))) {
    if (!porNombreViejo.has(n)) porNombreViejo.set(n, new Map())
    porNombreViejo.get(n).set(v.serie_id, serieDeFila(v))
  }
  for (const s of [...solos, ...sinEraLista]) {
    const series = new Map()
    for (const n of new Set([s.name_en, s.name].map(nombreComparable).filter(Boolean))) for (const [id, serie] of porNombreViejo.get(n) || []) series.set(id, serie)
    if (series.size === 1) destino.set(s.id, { serie: [...series.values()][0], por: 'nombre' })
  }
  const DIAS = 86_400_000
  const masNueva = (tramos) => [...tramos].sort((a, b) => b.desde - a.desde)[0] || null
  const porFecha = (s, tramos, { entera }) => {
    const d = Date.parse(s.release_date || '')
    if (!Number.isFinite(d)) return { porque: 'sin fecha' }
    if (esPromo(s)) {
      const siguiente = tramos.filter((t) => t.desde >= d && t.desde - d <= 183 * DIAS).sort((a, b) => a.desde - b.desde)[0]
      if (siguiente) return { serie: siguiente.serie, por: 'fecha (promos de la era siguiente)' }
    }
    const cubren = tramos.filter((t) => t.desde <= d && d <= t.hasta)
    if (cubren.length) return { serie: masNueva(cubren).serie, por: cubren.length > 1 ? 'fecha (la más nueva de dos)' : 'fecha' }
    if (!entera) return { porque: 'en un hueco entre eras: es una era de un set' }
    // La anterior solo si el hueco es de menos de un año: más, y lo que falta
    // es una era entera que hoy no tiene nada a la vista (la dicen los viejos).
    const anterior = masNueva(tramos.filter((t) => t.desde <= d))
    if (anterior && d - anterior.hasta <= 365 * DIAS) return { serie: anterior.serie, por: 'fecha (la era anterior)' }
    const vieja = masNueva(cubre(tramosViejos, d))
    if (vieja) return { serie: vieja.serie, por: 'fecha de los viejos' }
    // Y como último recurso, la anterior contando también las de los viejos:
    // la era que falta a la vista puede estar entre las dos.
    const ultima = masNueva([...tramos, ...tramosViejos].filter((t) => t.desde <= d))
    if (ultima) return { serie: ultima.serie, por: 'fecha (la era anterior)' }
    return { porque: 'antes de todas las eras' }
  }
  const tramosViejos = tramosDe(viejos, serieDeFila)
  const cubre = (tramos, d) => tramos.filter((t) => t.desde <= d && d <= t.hasta)
  // Primero los solos, contra las eras firmes; los que se quedan cuentan
  // como era para los sin era (VS es una era aunque tenga un set).
  const firme = (s) => (enGrupo.has(s.id) ? destino.get(s.id).serie : !sinEraPropia(s) && !solo(s) ? serieDeFila(s) : null)
  const sinEra = []
  const tramosFirmes = tramosDe(visibles, (s) => destino.get(s.id)?.serie || firme(s))
  for (const s of solos) {
    if (destino.has(s.id)) continue
    const r = porFecha(s, tramosFirmes, { entera: false })
    if (r.serie && r.serie.serie_id !== s.serie_id) destino.set(s.id, { serie: r.serie, por: r.por })
  }
  const tramosVisibles = tramosDe(visibles, (s) => destino.get(s.id)?.serie || (sinEraPropia(s) ? null : serieDeFila(s)))
  for (const s of sinEraLista) {
    if (destino.has(s.id)) continue
    const r = porFecha(s, tramosVisibles, { entera: true })
    if (r.serie) destino.set(s.id, { serie: r.serie, por: r.por })
    else sinEra.push({ id: s.id, nombre: s.name_en || s.name || s.id, fecha: s.release_date || null, porque: r.porque })
  }

  const cambios = []
  const respetadas = []
  for (const s of sets || []) {
    const d = destino.get(s?.id)
    if (!d || mismaSerie(s, d.serie)) continue
    if (Object.prototype.hasOwnProperty.call(puestas, s.id) && puestas[s.id] !== (s.serie_id || null)) { respetadas.push(s.id); continue }
    cambios.push({ id: s.id, nombre: s.name_en || s.name || s.id, de: s.serie_id || null, a: d.serie, por: d.por, ...(s.serie_id === d.serie.serie_id ? { soloNombre: true } : {}) })
  }
  // Cómo queda la estantería japonesa, era a era: para mirarla en /admin sin
  // tener que abrir la web.
  const estanteria = new Map()
  for (const s of visibles) {
    const serie = destino.get(s.id)?.serie || serieDeFila(s)
    const id = serie?.serie_id || '(sin era)'
    if (!estanteria.has(id)) estanteria.set(id, { serie_id: id, nombre: serie?.serie_name_en || serie?.serie_name || null, sets: 0, desde: null, hasta: null })
    const e = estanteria.get(id)
    e.sets++
    const f = String(s.release_date || '').slice(0, 10)
    if (f) { if (!e.desde || f < e.desde) e.desde = f; if (!e.hasta || f > e.hasta) e.hasta = f }
  }
  return {
    cambios,
    respetadas,
    sinEra,
    conSerieDeTcggo: orden.reduce((t, g) => t + g.sets.length, 0),
    eras: orden.map((g) => ({ serie_id: g.serie.serie_id, nombre: g.nombre, sets: g.sets.length })),
    estanteria: [...estanteria.values()].sort((a, b) => String(a.desde || '9').localeCompare(String(b.desde || '9'))),
  }
}

export function filaDeSetNuevo(episodio, idsNuestros, serie = null) {
  return {
    id: idDeSetNuevo(episodio, idsNuestros),
    name: episodio?.nombre || `Expansión ${episodio?.id}`,
    name_en: episodio?.nombre || null,
    tcg_online_code: episodio?.codigo || null,
    release_date: typeof episodio?.fecha === 'string' && /^\d{4}-\d{2}-\d{2}/.test(episodio.fecha) ? episodio.fecha.slice(0, 10) : null,
    card_count_total: Number.isInteger(episodio?.cartas) && episodio.cartas > 0 ? episodio.cartas : null,
    card_count_official: Number.isInteger(episodio?.impresas) && episodio.impresas > 0 ? episodio.impresas : null,
    serie_id: serie?.serie_id || null,
    serie_name: serie?.serie_name || null,
    serie_name_en: serie?.serie_name_en || null,
    logo_tcggo: typeof episodio?.logo === 'string' && /^https?:\/\//.test(episodio.logo) ? episodio.logo : null,
    tcggo_id: episodio?.id ?? null,
  }
}

// De una carta suya a la fila de `tcggo_guardar_cartas`. Con `nuestra`
// (la carta que ya tenemos) se conserva NUESTRO id, número y nombre —son
// la llave de las colecciones— y solo se añade lo de TCGGO; sin ella, la
// carta se crea con id «tcggo-<id suyo>».
// EL NOMBRE INGLÉS DE UNA CARTA SUYA (811). PINGU, con el Tropius de Abyss
// Eye: «sigue en japonés». El catálogo japonés de TCGGO da `name` en
// japonés, y aquí se copiaba tal cual como `name_en`, así que la web —que
// enseña el inglés cuando el nombre propio es CJK (la 537)— no tenía nada
// que enseñar. Se coge el primer campo que NO sea CJK; y si no hay ninguno,
// su `slug`, que va en alfabeto latino («tropius», «mega-charizard-x-ex»).
// Sin nada de eso, null: un inglés en japonés no es un inglés.
const PALABRAS_DE_TCG = { ex: 'ex', gx: 'GX', v: 'V', vmax: 'VMAX', vstar: 'VSTAR', vunion: 'V-UNION', lv: 'LV.', tag: 'TAG', team: 'Team', break: 'BREAK', prime: 'Prime', legend: 'LEGEND', star: 'Star', tera: 'Tera' }
export function nombreDeSlug(slug) {
  const s = String(slug || '').trim().toLowerCase()
  if (!s || !/^[a-z0-9-]+$/.test(s)) return null
  const palabras = s.replace(/-s-/g, "'s-").replace(/-s$/, "'s").split('-').filter(Boolean)
  return palabras.map((p) => PALABRAS_DE_TCG[p] ?? (/^\d+$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(' ') || null
}
export function nombreInglesDe(carta) {
  for (const k of ['name_en', 'name_english', 'english_name', 'en_name', 'name_translated', 'name']) {
    const v = carta?.[k]
    if (typeof v === 'string' && v.trim() && !tieneCJK(v)) return v.trim()
  }
  return nombreDeSlug(carta?.slug)
}
// Cómo llega una carta suya, para /admin (811): sin un JSON delante, «el
// japonés de TCGGO viene en inglés» era una suposición.
export const muestraDeCarta = (c) => (c ? { id: c.id ?? null, name: c.name ?? null, slug: c.slug ?? null, name_numbered: c.name_numbered ?? null, lang: c.lang ?? null, ingles: nombreInglesDe(c), campos: Object.keys(c).slice(0, 40) } : null)

export function filaDeCartaTcggo(carta, { setId, nuestra = null } = {}) {
  const cm = Number(carta?.cardmarket_id)
  const tp = Number(carta?.tcgplayer_id)
  const hp = Number(carta?.hp)
  return {
    id: nuestra?.id || `tcggo-${carta?.id}`,
    set_id: nuestra?.set_id || setId,
    local_id: nuestra?.local_id ?? String(carta?.card_number ?? ''),
    name: nuestra?.name || carta?.name || `tcggo-${carta?.id}`,
    name_en: nombreInglesDe(carta),
    tcggo_id: Number.isInteger(carta?.id) ? carta.id : null,
    image_tcggo: typeof carta?.image === 'string' && /^https?:\/\//.test(carta.image) ? carta.image : null,
    cm_id_product: Number.isInteger(cm) && cm > 0 ? cm : null,
    tp_id_product: Number.isInteger(tp) && tp > 0 ? tp : null,
    rarity_en: rarezaCanonica(carta?.rarity),
    hp: Number.isInteger(hp) && hp > 0 ? hp : null,
    illustrator: typeof carta?.artist?.name === 'string' && carta.artist.name.trim() ? carta.artist.name.trim() : null,
    // Clase y fase (1363): la base solo las escribe si estaban vacías.
    ...fichaDeJuegoDe(carta),
  }
}

// Qué set nuestro es una expansión suya (al revés que `episodioDeSet`):
// por el código (sin caja), si no por el nombre inglés exacto, y solo si
// hay UNO. Es para el catálogo japonés, donde no hay pares de antes: allí
// nuestros ids de TCGdex («SV1a») SON sus códigos.
export function setDeEpisodio(episodio, sets) {
  const codigo = codigoComparable(episodio?.codigo)
  if (codigo) {
    const porCodigo = (sets || []).filter((s) => codigoComparable(s.tcg_online_code) === codigo || codigoComparable(s.id) === codigo)
    if (porCodigo.length === 1) return { set: porCodigo[0], por: 'codigo' }
    if (porCodigo.length > 1) return { set: null, porque: `${porCodigo.length} sets nuestros con el código ${codigo}` }
  }
  const nombre = nombreComparable(episodio?.nombre)
  if (nombre) {
    const porNombre = (sets || []).filter((s) => [s.name_en, s.name].map(nombreComparable).includes(nombre))
    if (porNombre.length === 1) return { set: porNombre[0], por: 'nombre' }
    if (porNombre.length > 1) return { set: null, porque: `${porNombre.length} sets nuestros con ese nombre` }
  }
  return { set: null, porque: 'ninguno nuestro con ese código ni ese nombre' }
}

// LA HUELLA (tanda 755): qué set nuestro es una expansión de TCGGO cuando
// ni el código ni el nombre lo dicen. PINGU: «TCGGO ha metido los sets
// japoneses de 2004 a 2008; ya los tenemos, de Scrydex, pero sin precio».
// Los que rellenó Scrydex no llevan el código de TCGGO y su inglés no
// siempre es el mismo («Team Rocket Strikes Back» / «Rocket Gang Strikes
// Back»), así que `setDeEpisodio` no los casaba y el calco habría CREADO
// el set otra vez. Lo que no depende de cómo lo escriba cada uno es el día
// de salida: los del MISMO día se desempatan por código, por cuenta, por
// ser de Scrydex, por estar a la vista y por el nombre; sin ninguno ese
// día, uno a `DIAS_DE_HOLGURA` con la cuenta exacta. Un empate que no se
// deshace es `dudoso` y NO se crea nada: crear sería duplicar. Proponer es
// esto; quien escribe lo confirma por número (la 508).
export const DIAS_DE_HOLGURA = 7
const fechaIso = (f) => (typeof f === 'string' && /^\d{4}[-/]\d{2}[-/]\d{2}/.test(f) ? f.slice(0, 10).replace(/\//g, '-') : null)
const diasEntre = (a, b) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000
const palabras = (n) => new Set(nombreComparable(n).split(' ').filter((p) => p.length > 1))
export function parecidoDeNombres(a, b) {
  const x = palabras(a)
  const y = palabras(b)
  if (!x.size || !y.size) return 0
  let comunes = 0
  for (const p of x) if (y.has(p)) comunes++
  return (2 * comunes) / (x.size + y.size)
}
export function setDeEpisodioPorHuella(episodio, sets) {
  const fecha = fechaIso(episodio?.fecha)
  if (!fecha) return { set: null, porque: 'su expansión no trae fecha' }
  const codigo = codigoComparable(episodio?.codigo)
  const cuentas = [episodio?.cartas, episodio?.impresas].filter((n) => Number.isInteger(n) && n > 0)
  const casaCuenta = (s) => [s.card_count_total, s.card_count_official].some((n) => n != null && cuentas.includes(Number(n)))
  // Un número negativo es nuestro: una hecha a mano con productos (1753). Sigue libre.
  const libres = (sets || []).filter((s) => !(s.tcggo_id > 0) || Number(s.tcggo_id) === episodio.id)
  const desempatar = (lista) => {
    let quedan = lista
    for (const filtro of [
      (s) => codigo && codigoComparable(String(s.id).replace(/_ja$/i, '')) === codigo,
      casaCuenta,
      (s) => Boolean(s.scrydex_id),
      (s) => !s.oculto,
    ]) {
      if (quedan.length === 1) return quedan[0]
      const f = quedan.filter(filtro)
      if (f.length) quedan = f
    }
    if (quedan.length === 1) return quedan[0]
    const nota = (s) => Math.max(parecidoDeNombres(episodio?.nombre, s.name_en), parecidoDeNombres(episodio?.nombre, s.name))
    const orden = [...quedan].sort((a, b) => nota(b) - nota(a))
    return nota(orden[0]) >= 0.5 && nota(orden[0]) > nota(orden[1]) ? orden[0] : null
  }
  const mismoDia = libres.filter((s) => fechaIso(s.release_date) === fecha)
  if (mismoDia.length) {
    const s = desempatar(mismoDia)
    return s ? { set: s, por: 'fecha' } : { set: null, dudoso: true, candidatos: mismoDia.map((x) => x.id), porque: `${mismoDia.length} sets nuestros salen ese día y nada los distingue` }
  }
  const cerca = libres.filter((s) => fechaIso(s.release_date) && diasEntre(fechaIso(s.release_date), fecha) <= DIAS_DE_HOLGURA && casaCuenta(s))
  if (cerca.length) {
    const s = desempatar(cerca)
    return s ? { set: s, por: 'fecha cercana y cuenta' } : { set: null, dudoso: true, candidatos: cerca.map((x) => x.id), porque: `${cerca.length} sets nuestros de esos días con esa cuenta` }
  }
  return { set: null, porque: 'ninguno nuestro de esa fecha' }
}

// ── El histórico de precios de una carta (tanda 643) ──

// `/history-prices?cardmarket_id=…`: el histórico por el id de Cardmarket,
// que es el que decidimos nosotros. Del más antiguo al más nuevo; una
// página son 30 fechas, que son dos o tres meses de muestras.
export const urlHistorial = (idProduct, base = URL_BASE) => `${base}/history-prices?cardmarket_id=${idProduct}&sort=asc`

// ── El valor de una EXPANSIÓN en el tiempo (tanda 1365) ──
//
// `/episodes/{id}/history-prices` (su anuncio de 2026-11-15): la suma de los
// mínimos de sus cartas día a día (lo mismo que `prices.cardmarket.total` de
// la lista, que es lo que apunta la pasada de precios en `tcg_set_valor`), y
// con `scope=products` la de sus productos sellados. Misma forma que el
// histórico de una carta: `data` por día ({ cm_low, tcg_player_market, … }) y
// páginas de 30 fechas.
export function urlValorDeEpisodio(id, { desde = null, pagina = 1, productos = false } = {}, base = URL_BASE) {
  return `${base}/episodes/${id}/history-prices?sort=asc${desde ? `&date_from=${desde}` : ''}&page=${pagina}${productos ? '&scope=products' : ''}`
}
// Los puntos de una página: [{ dia, cm, tp }] por día, solo con cifra.
export function puntosDeValor(respuesta) {
  const datos = respuesta?.data && typeof respuesta.data === 'object' && !Array.isArray(respuesta.data) ? respuesta.data : {}
  const fuera = []
  for (const [dia, v] of Object.entries(datos)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !v || typeof v !== 'object') continue
    const cm = positivo(v.cm_low)
    const tp = positivo(v.tcg_player_market)
    if (cm || tp) fuera.push({ dia, cm, tp })
  }
  return fuera.sort((a, b) => a.dia.localeCompare(b.dia))
}
// UN DÍA POR DÍA, con el último valor conocido en los huecos (1365). Su
// histórico no trae todos los días (son muestras), y la estantería pide el
// valor de fechas CONCRETAS (`fechasDeValor`: hoy y una por semana hacia
// atrás): con huecos, la mayoría no casaría y la gráfica seguiría corta. Se
// rellena del primer punto al último, nunca más allá: lo que no se sabe no se
// estira hasta hoy.
export function diaPorDia(puntos) {
  const lista = [...(puntos || [])].filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p?.dia)).sort((a, b) => a.dia.localeCompare(b.dia))
  if (!lista.length) return []
  const fuera = []
  const dia = (d) => d.toISOString().slice(0, 10)
  let k = 0
  let ultimo = null
  for (let t = new Date(`${lista[0].dia}T00:00:00Z`); dia(t) <= lista[lista.length - 1].dia; t = new Date(t.getTime() + 86_400_000)) {
    while (k < lista.length && lista[k].dia <= dia(t)) ultimo = lista[k++]
    if (ultimo) fuera.push({ dia: dia(t), cm: ultimo.cm, tp: ultimo.tp, real: ultimo.dia === dia(t) })
  }
  return fuera
}

// ── Las ventas de gradeadas en eBay (tanda 1364) ──
//
// `/ebay-sold-offers`: cada venta de una carta GRADEADA (casa, nota, precio,
// fecha y anuncio), la más nueva primero. Con `currency=EUR` los precios
// llegan en euros. Va por NUESTRO `tcggo_id` (o, sin él, por el id de
// Cardmarket): una petición por carta, que la función guarda una semana.
export const CASAS_VENTA = ['PSA', 'BGS', 'CGC', 'SGC', 'ACE', 'TAG']
export function urlVentasGradeadas({ tcggoId = null, idProduct = null } = {}, base = URL_BASE) {
  const llave = Number.isInteger(tcggoId) && tcggoId > 0 ? `id=${tcggoId}` : Number.isInteger(idProduct) && idProduct > 0 ? `cardmarket_id=${idProduct}` : null
  return llave ? `${base}/ebay-sold-offers?${llave}&per_page=30&currency=EUR` : null
}
// Una venta suya, en lo que guardamos: solo lo que se pinta. El enlace se
// limpia a la dirección del anuncio (sin su rastreo) y solo si es de eBay;
// lo que no se entiende (sin precio, sin casa conocida, sin fecha) no entra.
export function ventaDe(o) {
  const precio = Number(o?.price)
  const casa = String(o?.company || '').trim().toUpperCase()
  const nota = String(o?.grade ?? '').trim().replace(/^(psa|bgs|cgc|sgc|ace|tag)\s*/i, '')
  const fecha = typeof o?.ended_at === 'string' && !Number.isNaN(Date.parse(o.ended_at)) ? new Date(o.ended_at).toISOString() : null
  if (!Number.isFinite(precio) || precio <= 0 || !CASAS_VENTA.includes(casa) || !/^\d+(\.\d)?$/.test(nota) || !fecha) return null
  let enlace = null
  try {
    const u = new URL(String(o?.url || ''))
    if (u.protocol === 'https:' && /(^|\.)ebay\.[a-z.]{2,8}$/i.test(u.hostname) && /^\/itm\//.test(u.pathname)) enlace = `${u.origin}${u.pathname}`
  } catch { enlace = null }
  return {
    casa,
    nota,
    precio: Math.round(precio * 100) / 100,
    moneda: /^[A-Z]{3}$/.test(String(o?.currency || '')) ? o.currency : 'EUR',
    fecha,
    titulo: typeof o?.title === 'string' ? o.title.trim().slice(0, 140) : '',
    enlace,
  }
}
export function ventasDe(respuesta) {
  const lista = Array.isArray(respuesta?.data) ? respuesta.data : []
  return lista.map(ventaDe).filter(Boolean).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 30)
}

// Su respuesta es un objeto por fecha: { "2026-09-11": { cm_low, cm_low_de,
// cm_low_fr, cm_low_es, cm_low_it, tcg_player_market } }. No hay `_en`: el
// `cm_low` a secas es el general, que en su web es el inglés. Una fila por
// fecha, con lo que haya; una fecha sin ninguna cifra no se guarda.
export function filasDeHistorial(cardId, respuesta) {
  const datos = respuesta?.data && typeof respuesta.data === 'object' && !Array.isArray(respuesta.data) ? respuesta.data : {}
  const fuera = []
  for (const [dia, v] of Object.entries(datos)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !v || typeof v !== 'object') continue
    const fila = {
      card_id: cardId,
      dia,
      cm_low: positivo(v.cm_low),
      cm_low_en: positivo(v.cm_low),
      cm_low_es: positivo(v.cm_low_es),
      cm_low_de: positivo(v.cm_low_de),
      cm_low_fr: positivo(v.cm_low_fr),
      cm_low_it: positivo(v.cm_low_it),
      cm_low_ja: positivo(v.cm_low_jp ?? v.cm_low_ja),
      tp_market_eur: positivo(v.tcg_player_market),
      // La media de 30 días de Cardmarket, día a día (1364): la línea
      // «Media de 30 días» de la gráfica. Sin la migración no hay columna y
      // quien guarda la vuelve a intentar sin ella.
      cm_avg30: positivo(v.avg30),
      origen: 'tcggo',
    }
    if (fila.cm_low || fila.cm_low_es || fila.cm_low_de || fila.cm_low_fr || fila.cm_low_it || fila.cm_low_ja || fila.tp_market_eur) fuera.push(fila)
  }
  return fuera.sort((a, b) => a.dia.localeCompare(b.dia))
}

// ── Las versiones de una carta, una a una (tanda 807) ──
//
// Una versión (la Reverse del Snorlax de Plasma Storm, la 43552) no sale en
// el listado de su expansión ni en la búsqueda: solo se llega a ella por su
// id, con «Get card». Así que se recorren los ids y cada carta que conteste
// se coteja con las nuestras.
export const urlCarta = (id, base = URL_BASE) => `${base}/cards/${id}`

// La carta de una respuesta de «Get card»: `{ data: {…} }`, o la carta a
// pelo si algún día cambia el envoltorio. Lo que no es una carta, null.
// EL LOTE POR IDS NO DEVUELVE LAS VERSIONES (1028c, con la respuesta real
// del Lugia 140 de Darkness Ablaze que pegó PINGU): `/cards?ids=6545,39644`
// contesta la Standard y se calla la Reverse (39644), que SÍ contesta «Get
// card» (`/cards/39644`), con sus idiomas y su producto. Así que el lote se
// pide una vez y lo que no vuelve se repesca una a una (cada una cuenta como
// petición; `maxSueltas` acota). Devuelve las cartas que han contestado, las
// peticiones gastadas, `limite` si el plan ha dicho que no (lo que quede sin
// pedir se queda) y `sinRespuesta` (las que ni el lote ni «Get card» dan).
export async function pedirCartasPorIds({ ids, base = URL_BASE, headers = {}, fetchImpl = fetch, maxSueltas = POR_LOTE_DE_IDS } = {}) {
  const pedidos = [...new Set((ids || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, POR_LOTE_DE_IDS)
  const cartas = []
  let peticiones = 0
  const leer = async (url) => {
    const res = await fetchImpl(url, { headers })
    peticiones++
    const texto = await res.text()
    return { res, texto }
  }
  if (!pedidos.length) return { cartas, peticiones, limite: null, error: null, sinRespuesta: [] }
  const lote = await leer(urlCartasPorIds(pedidos, base))
  if (!lote.res.ok) {
    const fallo = { status: lote.res.status, texto: lote.texto.slice(0, 200) }
    return esLimiteDelPlan(lote.res.status, lote.texto) ? { cartas, peticiones, limite: fallo, error: null, sinRespuesta: pedidos } : { cartas, peticiones, limite: null, error: fallo, sinRespuesta: pedidos }
  }
  let datos
  try { datos = JSON.parse(lote.texto)?.data } catch { datos = null }
  if (!Array.isArray(datos)) return { cartas, peticiones, limite: null, error: { status: lote.res.status, texto: 'TCGGO ha contestado algo que no es JSON' }, sinRespuesta: pedidos }
  for (const c of datos) if (pedidos.includes(Number(c?.id)) && !cartas.some((x) => Number(x.id) === Number(c.id))) cartas.push(c)
  let limite = null
  const faltan = pedidos.filter((id) => !cartas.some((c) => Number(c.id) === id)).slice(0, Math.max(0, maxSueltas))
  for (const id of faltan) {
    const una = await leer(urlCarta(id, base))
    if (!una.res.ok) {
      if (esLimiteDelPlan(una.res.status, una.texto)) { limite = { status: una.res.status, texto: una.texto.slice(0, 200) }; break }
      continue
    }
    let c = null
    try { c = cartaDeRespuesta(JSON.parse(una.texto)) } catch { c = null }
    if (c && Number(c.id) === id) cartas.push(c)
  }
  return { cartas, peticiones, limite, error: null, sinRespuesta: pedidos.filter((id) => !cartas.some((c) => Number(c.id) === id)) }
}

export function cartaDeRespuesta(r) {
  const c = r && typeof r === 'object' && r.data && typeof r.data === 'object' && !Array.isArray(r.data) ? r.data : r
  return c && typeof c === 'object' && Number.isInteger(c.id) && c.id > 0 ? c : null
}

// ¿Qué es esta carta suya para nosotros? `candidatas` son cartas nuestras
// que pueden ser ella —por su producto de Cardmarket o por su expansión—:
// { id, set_id, local_id, producto, principal }, donde `principal` es el id
// de TCGGO con el que ya la conocemos (el de su fila de precio o el de la
// carta) y `producto` su `cardmarket_id`. Contesta un `tipo`:
//   · 'version'      → es otra impresión de `carta` (lo que se guarda):
//                      del mismo producto de Cardmarket o, con `version`
//                      en la ficha (861), del mismo nombre;
//   · 'principal'    → es la carta misma (ya la tenemos);
//   · 'sinPrincipal' → casa con una carta nuestra cuyo id de TCGGO no se
//                      sabe todavía: sin él no se puede decir cuál de las
//                      dos es la principal, y no se adivina;
//   · 'sinCarta'     → no casa con ninguna nuestra;
//   · 'otraCarta'    → mismo número, otro producto (un sello de staff);
//   · 'dudosa'       → casa con varias y ninguna la conoce;
//   · 'ajena'        → no es una carta suelta occidental.
// El número se exige SIEMPRE, también cuando casa por producto: un producto
// de Cardmarket mal emparejado no puede colgar una versión de otra carta.
// La etiqueta de una versión, si TCGGO la da (861): «Energy Symbol
// Pattern», «Quick Ball»… Las viejas (la Reverse del Snorlax, la del
// Tangrowth de Lost Thunder) vienen SIN el campo: ahí la web decide.
export const etiquetaDeVersion = (suya) => (typeof suya?.version === 'string' && suya.version.trim() ? suya.version.trim() : null)

export function decidirVersion(suya, candidatas = []) {
  if (!suya || !Number.isInteger(suya.id)) return { tipo: 'ajena', porque: 'no es una carta' }
  if (!esCartaSuelta(suya)) return { tipo: 'ajena', porque: `no es una carta suelta (${suya.type})` }
  if (suya.lang && String(suya.lang).toLowerCase() !== 'en') return { tipo: 'ajena', porque: `idioma ${suya.lang}` }
  const numero = soloDigitos(suya.card_number)
  if (!numero) return { tipo: 'sinCarta', porque: 'sin número' }
  const producto = Number(suya.cardmarket_id)
  const mismas = (candidatas || []).filter((c) => c && soloDigitos(c.local_id) === numero)
  const unicas = [...new Map(mismas.map((c) => [c.id, c])).values()]
  if (!unicas.length) return { tipo: 'sinCarta', porque: `ninguna nuestra con el número ${suya.card_number}` }
  if (unicas.some((c) => Number(c.principal) === suya.id)) return { tipo: 'principal', carta: unicas.find((c) => Number(c.principal) === suya.id) }
  // De las que casan por número, las del MISMO producto: una con otro
  // producto es otra carta (la sellada lleva el suyo)…
  let delProducto = unicas.filter((c) => !c.producto || Number(c.producto) === producto)
  // …SALVO que TCGGO diga que es una versión (861): a los patrones de Mega
  // Evolution (Energy Symbol Pattern, Quick Ball) Cardmarket les da
  // producto propio, y la ficha lleva `version`. Entonces vale la carta
  // nuestra del mismo número y el MISMO NOMBRE (el número solo se repite
  // entre galerías hermanas, y ahí el nombre distingue).
  if (!delProducto.length && etiquetaDeVersion(suya)) {
    const nombre = nombreComparable(suya.name)
    delProducto = unicas.filter((c) => c.nombre != null && nombre && nombreComparable(c.nombre) === nombre)
  }
  if (!delProducto.length) return { tipo: 'otraCarta', porque: `el número casa con ${unicas.map((c) => c.id).join(', ')}, con otro producto de Cardmarket${etiquetaDeVersion(suya) ? ' y otro nombre' : ''}` }
  if (delProducto.length > 1) return { tipo: 'dudosa', porque: `casa con ${delProducto.map((c) => c.id).join(', ')}` }
  const carta = delProducto[0]
  if (!Number.isInteger(Number(carta.principal)) || !Number(carta.principal)) return { tipo: 'sinPrincipal', carta }
  return { tipo: 'version', carta }
}

// ── Las versiones que vienen con la carta (929, `include_variants=1`) ──
//
// Su documentación (la 1.4, la que pasó PINGU): cada carta trae
// `variants: [{ type: 'reverse_holo', label: 'Reverse Holo', id: 35162,
// prices: { cardmarket: { currency: 'EUR', lowest_near_mint: 0.03 } } }]`.
// Un solo precio, el de TODOS los idiomas juntos («slim CM lows»): el de
// cada idioma lo pone después `tcggo-versiones-idioma` con el lote por ids,
// y solo para las versiones que alguien tiene. Por eso esta fila NO lleva
// las columnas por idioma: se escribe con `merge-duplicates`, y las que ya
// estaban se quedan.
const ETIQUETA_DE_TIPO = { reverse_holo: 'Reverse Holo', poke_ball: 'Poké Ball', master_ball: 'Master Ball' }
export function etiquetaDeTipo(tipo) {
  const t = String(tipo || '').trim()
  if (!t) return null
  return ETIQUETA_DE_TIPO[t] || t.split(/[_\s]+/).filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1)).join(' ')
}

// LA CARTA MISMA, COMO FILA DE VERSIÓN (937). PINGU, con el Dracloak del
// Prize Pack: TCGGO no le da ninguna versión y nosotros le ofrecíamos Normal
// y Reverse (las de TCGdex). Su `variants` llega VACÍO cuando no hay más que
// la carta, así que «TCGGO no dice nada» y «no se le ha preguntado» eran lo
// mismo. Esta fila, con la etiqueta «Standard» y el id de TCGGO de la carta,
// dice «TCGGO la ha mirado»: con ella la Reverse sale solo si TCGGO la da (la
// regla de la 931). Las mismas columnas que las de `filasDeVariantes`, para ir
// en el mismo lote.
export const ETIQUETA_DE_LA_CARTA = 'Standard'
export function filaDeLaCarta(suya, carta, { ahora = new Date(), mercado = 'WEST' } = {}) {
  const id = Number(suya?.id)
  if (!Number.isInteger(id) || id <= 0 || !carta?.id) return []
  return [{
    tcggo_id: id,
    market: mercado,
    card_id: carta.id,
    set_id: carta.set_id ?? null,
    numero: suya.card_number != null ? String(suya.card_number) : null,
    nombre: suya.name ?? null,
    etiqueta: ETIQUETA_DE_LA_CARTA,
    cm_low: positivo(suya?.prices?.cardmarket?.lowest_near_mint),
    actualizado_at: ahora.toISOString(),
  }]
}

export function filasDeVariantes(suya, carta, { ahora = new Date(), mercado = 'WEST' } = {}) {
  if (!Array.isArray(suya?.variants) || !carta?.id) return []
  const vistas = new Set()
  const filas = []
  for (const v of suya.variants) {
    const id = Number(v?.id)
    // La que es la carta misma, o una repetida, no es otra versión.
    if (!Number.isInteger(id) || id <= 0 || id === Number(suya.id) || vistas.has(id)) continue
    vistas.add(id)
    const etiqueta = typeof v.label === 'string' && v.label.trim() ? v.label.trim() : etiquetaDeTipo(v.type)
    filas.push({
      tcggo_id: id,
      market: mercado,
      card_id: carta.id,
      set_id: carta.set_id ?? null,
      numero: suya.card_number != null ? String(suya.card_number) : null,
      nombre: suya.name ?? null,
      etiqueta,
      cm_low: positivo(v?.prices?.cardmarket?.lowest_near_mint),
      actualizado_at: ahora.toISOString(),
    })
  }
  return filas
}

// LAS EDICIONES DE WIZARDS (935). Cada edición de una carta vieja es una fila
// de `tcg_card_versions` con `origen = 'edicion'` y su producto de Cardmarket
// (supabase-migration-935). TCGGO no las conoce como versiones: para él, la
// Shadowless del Charizard es OTRA carta (el producto 660224) que ya no
// tenemos como carta. Así que su precio se escribe en la edición por el
// producto. Si varias ediciones comparten producto (en Cardmarket la 1.ª
// edición va dentro del de la Shadowless o el de la Unlimited), el precio es
// de la que no lleva sello; la 1.ª edición toma el suyo de las versiones que
// TCGGO dé de ese producto (su «1st Edition»), que se cuelgan de la carta.
const RANGO_EDICION = (e) => [e.etiqueta === '1st Edition' ? 1 : 0, e.clase === 'impresion' ? 0 : 1, /^(Unlimited|Shadowless)$/.test(e.etiqueta || '') ? 0 : 1]
export function preciosDeEdiciones(ediciones, porProducto, { ahora = new Date(), mercado = 'WEST' } = {}) {
  const grupos = new Map()
  for (const e of ediciones || []) {
    const cm = Number(e?.cm_id_product)
    if (!e?.card_id || !Number.isInteger(cm) || cm <= 0 || !porProducto.has(cm)) continue
    const k = `${e.card_id}#${cm}`
    grupos.set(k, (grupos.get(k) || []).concat([e]))
  }
  const filas = []
  const variantes = []
  for (const lista of grupos.values()) {
    const [e] = [...lista].sort((a, b) => {
      const ra = RANGO_EDICION(a)
      const rb = RANGO_EDICION(b)
      for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i]
      return Number(b.tcggo_id) - Number(a.tcggo_id)
    })
    const suya = porProducto.get(Number(e.cm_id_product))
    const p = filaDePreciosTcggo(e.card_id, suya, { ahora, mercado })
    // Con las columnas que la fila ya tiene repetidas (la 526: un upsert
    // tiene que poder formar la fila aunque vaya a ser un update).
    filas.push({
      tcggo_id: e.tcggo_id, market: mercado, card_id: e.card_id, set_id: e.set_id ?? null, etiqueta: e.etiqueta ?? null,
      cm_id_product: Number(e.cm_id_product),
      cm_low: p.cm_low, cm_low_en: p.cm_low_en, cm_low_de: p.cm_low_de, cm_low_fr: p.cm_low_fr, cm_low_es: p.cm_low_es, cm_low_it: p.cm_low_it,
      cm_avg7: p.cm_avg7, cm_avg30: p.cm_avg30, cm_disponibles: p.cm_disponibles, tp_market_eur: p.tp_market_eur, tp_mid_eur: p.tp_mid_eur,
      actualizado_at: ahora.toISOString(),
    })
    variantes.push(...filasDeVariantes(suya, { id: e.card_id, set_id: e.set_id ?? null }, { ahora, mercado }))
  }
  return { filas, variantes }
}

// Una versión UNA vez por lote (932). Si dos cartas nuestras casan con la
// misma de TCGGO, sus versiones salen dos veces, y un upsert que toca la
// misma fila dos veces lo rechaza Postgres ENTERO (21000): se perdían todas
// las de la página. Gana la primera.
export function sinVersionesRepetidas(filas) {
  const vistas = new Set()
  return (filas || []).filter((f) => !vistas.has(f.tcggo_id) && vistas.add(f.tcggo_id))
}

// Los precios por idioma de una versión pedida por su id (929): solo las
// columnas de precio, para no pisar la etiqueta que puso la lista.
export function filaDeIdiomasDeVersion(suya, { cardId, market = 'WEST', ahora = new Date() } = {}) {
  const p = filaDePreciosTcggo(cardId, suya, { ahora, mercado: market })
  return {
    tcggo_id: suya.id, market, card_id: cardId,
    // Y su producto de Cardmarket (1028): con él, el enlace de la versión va
    // a ESA versión con los filtros, y no a una búsqueda por nombre.
    ...(p.cm_id_product ? { cm_id_product: p.cm_id_product } : {}),
    cm_low: p.cm_low, cm_low_en: p.cm_low_en, cm_low_de: p.cm_low_de, cm_low_fr: p.cm_low_fr,
    cm_low_es: p.cm_low_es, cm_low_it: p.cm_low_it, cm_low_ja: p.cm_low_ja,
    cm_avg7: p.cm_avg7, cm_avg30: p.cm_avg30, cm_disponibles: p.cm_disponibles,
    tp_market_eur: p.tp_market_eur, tp_mid_eur: p.tp_mid_eur,
    actualizado_at: ahora.toISOString(),
  }
}

// La fila de `tcg_card_versions` de una versión, con los precios que da
// «Get card» (los mismos campos que la fila de precio de la carta).
export function filaDeVersion(suya, carta, { ahora = new Date() } = {}) {
  const p = filaDePreciosTcggo(carta.id, suya, { ahora })
  const enlace = String(suya?.links?.cardmarket || '')
  return {
    tcggo_id: suya.id,
    market: 'WEST',
    card_id: carta.id,
    set_id: carta.set_id ?? null,
    numero: suya.card_number != null ? String(suya.card_number) : null,
    nombre: suya.name ?? null,
    // Lo que TCGGO llama la versión (861), o null: lo decide la web.
    etiqueta: etiquetaDeVersion(suya),
    cm_id_product: p.cm_id_product ?? null,
    // El enlace de TCGGO a Cardmarket lleva puesto el filtro de la versión
    // (PINGU: «te aplica ya el filtro de reverse»); solo si es suyo.
    link_cm: /^https:\/\/www\.tcggo\.com\/external\/cm\/\d+$/.test(enlace) ? enlace : null,
    cm_low: p.cm_low, cm_low_en: p.cm_low_en, cm_low_de: p.cm_low_de, cm_low_fr: p.cm_low_fr,
    cm_low_es: p.cm_low_es, cm_low_it: p.cm_low_it, cm_low_ja: p.cm_low_ja,
    cm_avg7: p.cm_avg7, cm_avg30: p.cm_avg30, cm_disponibles: p.cm_disponibles,
    tp_market_eur: p.tp_market_eur, tp_mid_eur: p.tp_mid_eur,
    actualizado_at: ahora.toISOString(),
  }
}

// EL ID DE CARDMARKET QUE TCGGO CORRIGE, EN EL OCCIDENTAL (1280). TCGGO está
// limpiando `cardmarket_id` mal puestos (su anuncio del 9 de noviembre). En el
// japonés la pasada de precios ya cambia el nuestro por el suyo (830); en el
// occidental casaba SOLO por el id que guardamos, y el emparejador no vuelve a
// mirar un set hecho: si TCGGO arreglaba el de una carta, la nuestra se
// quedaba con el viejo y dejaba de recibir precio, o —si su id viejo pasaba a
// otra carta suya— enseñaba el precio de otra carta, sin error.
//
// Se cambia el nuestro solo si TODO dice que es la misma carta y el mismo
// cambio:
//  · es la suya por su `tcggo_id` (lo escribe el catálogo cada semana);
//  · el número coincide (un `tcggo_id` mal puesto no se lleva un id ajeno);
//  · nadie lo ha corregido a mano en /admin (`aMano`: lo de la 885 manda);
//  · y el id nuevo no lo tiene otra carta nuestra que se vaya a quedar con él
//    (dos cartas con el mismo producto se enseñarían el mismo precio).
// Devuelve las correcciones ({ carta, de, a }) y cuántas se dejaron por duda.
export function cmQueCorregirWest(cartas, suyas, { aMano = new Set() } = {}) {
  const porTcggo = new Map()
  for (const s of suyas || []) {
    const id = Number(s?.id)
    if (Number.isInteger(id) && id > 0) porTcggo.set(id, s)
  }
  const propuestas = []
  let dudosas = 0
  for (const c of cartas || []) {
    const suya = porTcggo.get(Number(c?.tcggo_id))
    if (!suya) continue
    const a = Number(suya.cardmarket_id)
    if (!Number.isInteger(a) || a <= 0) continue
    const de = Number(c.cm_id_product_propio) || null
    if (de === a) continue
    if (aMano.has(c.id)) continue
    const nuestro = numeroComparable(c.local_id)
    if (!nuestro || nuestro !== numeroComparable(suya.card_number)) { dudosas++; continue }
    propuestas.push({ carta: c, de, a })
  }
  // Quién se queda con cada id después de corregir.
  const cambia = new Map(propuestas.map((p) => [p.carta.id, p.a]))
  const titulares = new Map()
  for (const c of cartas || []) {
    const queda = cambia.has(c.id) ? cambia.get(c.id) : Number(c.cm_id_product_propio) || null
    if (!queda) continue
    titulares.set(queda, (titulares.get(queda) || 0) + 1)
  }
  const corregir = []
  for (const p of propuestas) {
    if (titulares.get(p.a) > 1) { dudosas++; continue }
    corregir.push(p)
  }
  return { corregir, dudosas }
}

// El número de una carta de TCGGO escrito como los de nuestro set (1000,
// movida aquí en la 1291): «MEP 016» → «016» si casi todos los nuestros son
// cifras, con su mismo ancho. Si no, tal cual.
export function numeroComoLosNuestros(suyo, nuestros) {
  const t = suyo == null ? '' : String(suyo).trim()
  const m = t.match(/^[A-Za-z]+[\s-]*(\d+)$/)
  const cifras = (nuestros || []).map((n) => String(n ?? '').trim()).filter((n) => /^\d+$/.test(n))
  if (!m || !cifras.length || cifras.length * 2 < (nuestros || []).length) return t
  const ancho = Math.max(...cifras.map((n) => n.length))
  return String(Number(m[1])).padStart(ancho, '0')
}
