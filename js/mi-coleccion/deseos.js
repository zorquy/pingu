// LOS DESEOS Y LOS CAMBIOS DE MI COLECCIÓN, aparte (tanda 895, R4).
//
// «La quiero», «Las que doy», Cambios y el Mercado: solo los abre quien
// tiene cuenta y entra en esas pestañas, y /cartas (el catálogo público,
// la misma pantalla) los bajaba enteros. Entran por import() la primera
// vez. El estado de la pantalla llega en `ctx` (getters y setters de
// mi-coleccion.js: cambia mientras se usa) y se lee siempre a través de él.
import { BAJAR } from './fila-filtros.js'
import { escapeHtml, avatarStyle, getInitial } from '../app.js'
import { showToast } from '../toast.js'
import { supabase } from '../supabase.js'
import { normalizeSearch } from '../tcgdex.js'
import { rutaDeCarta } from '../carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../escaneo-carta.js'
import { nombreDeSet } from '../catalogo-series.js'
import { idiomaDe, estadoDe, euros, valorDeLinea } from '../cardmarket.js'
import { chapaDeEstadoHtml } from '../estado-chapa.js'
import { banderaHtml } from '../precio-vista.js'
import { icons } from '../icons.js'
import * as datos from './datos.js'
import { abrirAviso } from '../avisos-precio.js'
import * as laQuiero from '../la-quiero.js'
import { preguntarDeseo, usaTabla } from '../idioma-deseo.js'
import { idiomasPara, planDeDeseos, planDeCombos, combosDe, textoDeIdiomas } from '../deseo-idiomas.js'
import { porNumero, rangoDeRareza } from './orden.js'
import { ordenarCartas } from './filtros.js'
import { OTRA } from './gradeo.js'
import { entenderBusqueda, partirBusqueda } from './busqueda.js'
import { casaVersion, deseosPorCartaYVersion } from '../deseo-version.js'
import { nombreDeVariante, versionDeVariante } from './variantes.js'
import { chapaDeVersionHtml } from './iconos-version.js'
import { lineaDeSetHtml } from './linea-set.js'
import { porCatalogo } from './rotulos-catalogo.js'
import * as listasDeseo from './listas-deseo.js'
import { listaLocalHtml, catalogoDe, elegirCatalogo, catalogoDelClic, catalogoALaBarra } from './tramos.js'
import { hojaInyectada } from '../hoja.js'
import { bandaSeccionHtml, abanicoHtml } from '../banda-seccion.js'
import { bandaDeDeseosHtml, miles } from './banda-deseos.js'
import { fotoDeCruces, nuevosDesde, nuevosPorAvisos, marcarNuevos } from './cruces-nuevos.js'

const $ = (id) => document.getElementById(id)

// Lo compartido con mi-coleccion.js llega aquí (ver `ctxDeseos` allí).
let ctx = null
export function montar(c) {
  ctx = c
  engancharTramos()
}

// TODO HACIA ABAJO (1125): «La quiero» y «Las que doy», como el Mercado.
// Su lista ya está entera en el navegador, así que cada tanda es un trozo
// del arreglo (`listaLocalHtml`). Un oyente para las dos, una vez.
const PANEL_DE = { quiero: 'mcQuieroPanel', doy: 'mcDoyPanel' }
const REJILLA_DE = { quiero: 'mcQuieroRejilla', doy: 'mcDoyRejilla' }
const BARRA_DE = { quiero: 'mcQuieroBarra', doy: 'mcDoyBarra' }
const pintado = { quiero: undefined, doy: undefined }
let tramosEnganchados = false
const aLaVista = (vista) => { const p = $(PANEL_DE[vista]); return Boolean(p && !p.hidden && !p.classList.contains('hidden') && p.offsetParent) }
const repintarVista = (vista) => (vista === 'quiero' ? pintarQuiero() : void pintarDoy())
function engancharTramos() {
  if (tramosEnganchados) return
  tramosEnganchados = true
  document.addEventListener('click', (e) => {
    const t = catalogoDelClic(e)
    if (!t || !PANEL_DE[t.vista]) return
    e.preventDefault()
    if (t.cat === catalogoDe(t.vista)) return
    elegirCatalogo(t.vista, t.cat)
    repintarVista(t.vista)
  })
  window.addEventListener('popstate', () => {
    for (const v of ['quiero', 'doy']) if (aLaVista(v) && catalogoDe(v) !== pintado[v]) repintarVista(v)
  })
}
// La rejilla de una de las dos: una tanda (o lo que había a la vista) y la
// lista lista para crecer en cuanto el HTML esté puesto.
function rejillaPorTramos(vista, items, mercadoDe, pintar) {
  const { lista, html } = listaLocalHtml({ vista, items, mercadoDe, pintar })
  pintado[vista] = catalogoDe(vista)
  // Quien llama mete este HTML en la página en la misma instrucción; al
  // acabar, la rejilla ya está y se puede vigilar su final.
  queueMicrotask(() => {
    lista.armar($(REJILLA_DE[vista]))
    catalogoALaBarra($(REJILLA_DE[vista]), $(BARRA_DE[vista]))
  })
  return html
}
// Una carta o un precio traído de fuera de tu colección va también a su
// sitio aparte (939), que la carga de la colección no borra.
function ponerCarta(k, v) {
  ctx.cartas.set(k, v)
  ctx.cartasDeFuera?.set(k, v)
}
function ponerPrecio(k, v) {
  ctx.guardados.set(k, v)
  ctx.preciosDeFuera?.set(k, v)
}

let tablon = null
let cambiosCargados = false
let tablonTiene = []
let tablonBusca = []

export async function abrirCambios() {
  const caja = $('mcCambiosPanel')
  if (!caja) return
  if (cambiosCargados) return pintarCambios()
  caja.innerHTML = '<div class="skeleton" style="height:180px"></div>'
  try {
    tablon = await import('./tablon.js')
    await cargarDeseos()
    cambiosCargados = true
    await pintarCambios()
  } catch (err) {
    // Sin la migración no se enseña un tablón vacío, que parecería que
    // no hay nadie: se dice qué falta. Es el mismo trato que le da el
    // resto de la página a `sinMigracion`.
    caja.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`
  }
}

// Tus tratos enviados o aceptados, con lo que lleva cada uno (quién da qué
// carta). Sin la migración de los tratos, o si falla, ninguno: Cruces sale como
// antes en vez de no salir.
async function tratosVivos(yo) {
  if (!yo) return []
  try {
    const { data: ofertas, error } = await supabase.from('trade_offers').select('id,de,para,estado').or(`de.eq.${yo},para.eq.${yo}`).in('estado', ['enviada', 'aceptada'])
    if (error || !ofertas?.length) return []
    const { data: items, error: e2 } = await supabase.from('trade_offer_items').select('oferta,quien,card_id,cantidad').in('oferta', ofertas.map((o) => o.id))
    if (e2) return []
    return ofertas.map((o) => ({ ...o, items: (items || []).filter((it) => it.oferta === o.id) }))
  } catch {
    return []
  }
}

// LOS CRUCES (773): una tarjeta por persona con lo que te da y lo que le
// das, lado a lado y con lo que vale cada lado. Filtros (1217, PINGU): Todos,
// Perfectos y En curso, que son los tratos que llevas (antes iban encima de
// los cruces; «Gente que sigo» se fue). Llegar con `#oferta-<id>` abre «En
// curso».
let crucesFiltro = location.hash.startsWith('#oferta-') ? 'curso' : 'todos'

// LO NUEVO (1510, `cruces-nuevos.js`): lo que viste la última vez se lee UNA
// vez por página (así «Nuevo» no se va al repintar, que pasa a cada cambio) y
// se reescribe con lo de ahora en cada pintada. En este navegador y por cuenta.
let crucesAntes
const claveDeVistos = () => `pd-cruces-vistos:${ctx.sesion?.user?.id || 'anon'}`
function vistosDeAntes() {
  if (crucesAntes === undefined) {
    try { crucesAntes = JSON.parse(localStorage.getItem(claveDeVistos()) || 'null') } catch { crucesAntes = null }
  }
  return crucesAntes
}
function apuntarVistos(gente) {
  try { localStorage.setItem(claveDeVistos(), JSON.stringify(fotoDeCruces(gente))) } catch {}
}
// El nombre de una carta tal como lo escribe el aviso (`coalesce(name_es, name)`).
const nombreDeFila = (f) => { const c = ctx.cartas.get(f.card_id); return c ? c.name_es || c.name || '' : '' }
async function pintarCambios() {
  const caja = $('mcCambiosPanel')
  const doy = ctx.loQueDoy()
  let tiene = []
  let busca = []
  try {
    // Las dos direcciones a la vez: son independientes y la pantalla
    // las enseña juntas.
    ;[tiene, busca] = await Promise.all([
      ctx.deseos.length ? pedirQuienTiene() : Promise.resolve([]),
      doy.length ? pedirQuienBusca() : Promise.resolve([]),
    ])
  } catch (err) {
    caja.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`
    return
  }
  // Lo que ya va en un trato vivo con esa persona no se vuelve a ofrecer (1241).
  ;[tiene, busca] = tablon.sinLoDeTratosVivos(tiene, busca, await tratosVivos(ctx.sesion?.user?.id), ctx.sesion?.user?.id)
  tablonTiene = tiene
  tablonBusca = busca
  // Las cartas del tablón pueden no estar en el mapa: son de OTRA gente
  // y esta página solo cargó las tuyas.
  const faltan = [...tiene, ...busca, ...ctx.deseos].map((f) => f.card_id).filter((id) => !ctx.cartas.has(id))
  if (faltan.length) await completarCartasDeFuera(faltan, ctx.mercado)
  const precios = [...new Set([...tiene, ...busca].map((f) => f.card_id))].filter((id) => !ctx.guardados.has(id))
  if (precios.length) for (const [k, v] of await datos.preciosGuardados(precios).catch(() => new Map())) ponerPrecio(k, v)
  await hojaInyectada('css/seccion.css').catch(() => {})
  // Las cifras de la banda cuentan (1214); en las demás páginas lo pide app.js.
  import('../cifras-cuentan.js').catch(() => {})
  const vacio = !doy.length && !ctx.deseos.length
  const cruda = tablon.cruzarPorPersona(tiene, busca)
  const gente = marcarNuevos(cruda, nuevosDesde(cruda, vistosDeAntes()), nuevosPorAvisos(cruda, window.__pdLoNuevo || [], nombreDeFila))
  apuntarVistos(cruda)
  const perfectos = gente.filter((p) => p.perfecto).length
  const visibles = gente.filter((p) => (crucesFiltro === 'perfectos' ? p.perfecto : true))
  const curso = crucesFiltro === 'curso'
  // Los tres chips; el número de «En curso» lo pone `pintarMisCambiosArriba`.
  const vivas = $('mcMisCambios')?.dataset.vivas
  const chips = `<div class="mc-cruces-filtros" role="group" aria-label="Qué enseñar">
       <button type="button" class="seg-btn" data-cruces-filtro="todos" aria-pressed="${crucesFiltro === 'todos'}"><span class="seg-ico seg-ico-chico" aria-hidden="true">${icons.layoutGrid(16)}</span>Todos <span class="mc-deseos-n">${gente.length}</span></button>
       <button type="button" class="seg-btn" data-cruces-filtro="perfectos" aria-pressed="${crucesFiltro === 'perfectos'}"><span class="seg-ico seg-ico-chico" aria-hidden="true">${icons.sparkles(16)}</span>Perfectos <span class="mc-deseos-n">${perfectos}</span></button>
       <button type="button" class="seg-btn" data-cruces-filtro="curso" aria-pressed="${curso}"><span class="seg-ico seg-ico-chico" aria-hidden="true">${icons.clock(16)}</span>En curso <span class="mc-deseos-n" data-curso-n>${vivas ?? ''}</span></button>
     </div>`
  const valor = (f) => ctx.precioDeDeseo({ card_id: f.card_id, idioma: f.idioma })
  // Cruces nunca vacío (1166, C2): con algo apuntado y nadie enfrente, tus
  // cuentas arriba (cada una lleva a su pestaña), una línea que dice por qué
  // y BOTONES para salir. Antes era una frase con «el Mercado» escrito
  // dentro y sin nada que pulsar — en la pantalla que más mira quien acaba
  // de apuntar sus primeras cartas.
  const sinNadie = () => {
    const n = ctx.deseos.length
    const d = doy.length
    const cuentas = `<div class="mc-cruces-cuentas">
      <button type="button" class="mc-cruces-cuenta" data-ir-quiero><b>${n}</b><span>${n === 1 ? 'carta buscas' : 'cartas buscas'} ›</span></button>
      <button type="button" class="mc-cruces-cuenta" data-deseos-vista="doy"><b>${d}</b><span>${d === 1 ? 'carta das' : 'cartas das'} ›</span></button>
    </div>`
    const [frase, salidas] = !n
      ? ['Apunta lo que buscas y aquí saldrá quién lo da.', `<button type="button" class="btn-primary" data-deseos-vista="mercado">Ir al Mercado</button><button type="button" class="btn-secondary" data-ir-quiero>Ver La quiero</button>`]
      : !d
        ? ['Todavía nadie da lo que buscas. Pon algo para cambio y saldrá también quién busca lo tuyo.', `<button type="button" class="btn-primary" data-deseos-vista="doy">Poner cartas para cambio</button><button type="button" class="btn-secondary" data-deseos-vista="mercado">Ir al Mercado</button>`]
        : ['Todavía nadie encaja contigo. En el Mercado está todo lo que se da.', `<button type="button" class="btn-primary" data-deseos-vista="mercado">Ir al Mercado</button><button type="button" class="btn-secondary" data-deseos-vista="doy">Poner más cartas para cambio</button>`]
    // La banda sale también sin nadie (1216): lo que buscas, lo que das y los
    // tratos en curso no dependen de que alguien encaje. Las cuentas de antes
    // quedan solo si no hay banda (no debería pasar).
    return `${bandaDeCruces([], 0, d) || `<div class="mc-quiero-cabeza">${cuentas}</div>`}<div data-lo-nuevo-sitio></div>${chips}${curso ? '<div data-curso-sitio></div>' : `<div class="mc-cruces-vacio"><p class="empty-state">${frase}</p><div class="mc-cruces-salidas">${salidas}</div></div>`}`
  }
  // «En curso» vive en `#mcMisCambios`, que se pinta una vez y se MUEVE a su
  // sitio en cada repintado (con sus botones ya enganchados): se saca antes
  // del `innerHTML`, que si no se lo llevaría.
  const mis = $('mcMisCambios')
  mis?.remove()
  caja.innerHTML = vacio
    // Sin nada apuntado no se enseña un tablón vacío: se enseña CÓMO
    // funciona, que es lo que hace falta la primera vez.
    ? `<ol class="mc-cambio-pasos">
         <li><span class="mc-cambio-paso">1</span><div><strong>Apunta lo que buscas</strong><p class="subtext">Con el corazón, en <button type="button" class="link-btn" data-deseos-vista="mercado">el Mercado</button> o en <button type="button" class="link-btn" data-ir-quiero>La quiero</button>.</p></div></li>
         <li><span class="mc-cambio-paso">2</span><div><strong>Pon para cambio lo que te sobra</strong><p class="subtext">Lo que sobra lo decides tú: marca una copia y di cuántas das, en <button type="button" class="link-btn" data-deseos-vista="doy">Las que doy</button>.</p></div></li>
         <li><span class="mc-cambio-paso">3</span><div><strong>Aquí sale con quién encajas</strong><p class="subtext">Y le escribes desde aquí, sin salir de PokeDoc.</p></div></li>
       </ol>`
    : !gente.length ? sinNadie() : `${bandaDeCruces(gente, perfectos, doy.length)}
       <div data-lo-nuevo-sitio></div>
       ${chips}
       ${curso ? '<div data-curso-sitio></div>' : visibles.length
         ? `<div class="mc-cruces-rejilla en-cascada">${visibles.map((p) => tablon.cruceTarjetaHtml(p, { cartas: ctx.cartas, valor, euros })).join('')}</div>`
         : '<p class="empty-state">Ningún cruce perfecto todavía.</p>'}`
  if (mis) {
    const sitio = caja.querySelector('[data-curso-sitio]')
    // Sin nada apuntado (los pasos), los tratos que haya van arriba.
    if (sitio) sitio.replaceWith(mis)
    else caja.prepend(mis)
    mis.hidden = sitio ? false : !(vacio && Number(mis.dataset.vivas || 0) > 0)
  }
  engancharCambios()
  // La franja de lo nuevo (js/lo-nuevo.js) vuelve a su sitio: el innerHTML se la ha llevado.
  window.dispatchEvent(new Event('pd-lo-nuevo-sitio'))
  void pintarMisCambiosArriba()
  // «12 cambios · todos bien» al lado de cada persona (798, NU4).
  import('../cambios-hechos.js').then((m) => m.ponerConfianza(document.querySelector('.mc-cruces-rejilla'))).catch(() => {})
}

// La banda de arriba de Cruces (1208): cuántas personas encajan, lo que
// buscas y das (cada cifra lleva a su lista) y los perfectos, con tres
// cartas de las que te darían en abanico. Desde la 1208 los cruces son una
// rejilla de tarjetas iguales (`cruceTarjetaHtml`), por orden de cuánto
// encajan; antes eran bandas con el primero en grande y los demás plegados.
function bandaDeCruces(gente, perfectos, das) {
  const fotos = []
  for (const p of gente) {
    for (const f of [...p.teDa, ...p.leDas]) {
      const c = ctx.cartas.get(f.card_id)
      const escaneo = c ? atributosDeEscaneo(cadenaDeEscaneo(c)) : ''
      if (escaneo && fotos.length < 3) fotos.push(`<img ${escaneo} alt="" width="245" height="342" loading="lazy" />`)
    }
    if (fotos.length >= 3) break
  }
  return bandaSeccionHtml({
    ceja: 'Deseos y cambios · Cruces',
    titulo: gente.length ? `${gente.length} ${gente.length === 1 ? 'persona encaja' : 'personas encajan'} contigo` : 'Nadie encaja contigo todavía',
    lema: gente.length ? 'Tienen cartas que buscas o buscan cartas que das. Primero, las que más encajan.' : 'En cuanto alguien tenga lo que buscas o busque lo que das, sale aquí.',
    cifras: [
      { n: ctx.deseos.length, texto: ctx.deseos.length === 1 ? 'carta buscas' : 'cartas buscas', accion: 'data-ir-quiero' },
      { n: das, texto: das === 1 ? 'carta das' : 'cartas das', accion: 'data-deseos-vista="doy"' },
      { n: perfectos, texto: perfectos === 1 ? 'cruce perfecto' : 'cruces perfectos' },
      // Los tratos en curso (1213): nace con guion y lo pone
      // `pintarMisCambiosArriba` cuando sabe cuántos hay.
      { n: '—', texto: 'tratos en curso', accion: 'data-ir-curso' },
    ],
    derecha: abanicoHtml(fotos),
  })
}

// El buscador de la lista de búsqueda, con su propio turno: dos
// buscadores en la misma página compartiendo contador se pisarían.
let turnoDeseo = 0

// EL BUSCADOR DE «LA QUIERO» (768). PINGU: «no funciona, solo busca unas
// pocas cartas, y no puedes escoger si son japonesas». Es el motor de
// Buscar —nombre, número, «151/165», «MEW 151» y, si no sale nada, el
// ilustrador— con los resultados por expansión, con su logo. Desde la 1034
// busca en LOS DOS catálogos a la vez (PINGU: el selector «Pokémon / Pokémon
// Japón» «no tiene sentido» si la lista ya los separa): lo occidental
// primero y lo japonés debajo, con su rótulo si salen de los dos.
const TOPE_DESEO = 120
async function buscarEnCatalogo(crudo, market) {
  const sets = (await ctx.cargarSetsDeTodos().catch(() => [])).filter((x) => (x.market || 'WEST') === market)
  const leida = entenderBusqueda(crudo, sets)
  let lista = await ctx.buscarCartas(normalizeSearch(leida.texto), TOPE_DESEO, { setIds: leida.setIds, market, sets })
  if (!lista.length && leida.codigo) lista = await ctx.buscarCartas(normalizeSearch(crudo), TOPE_DESEO, { market, sets })
  if (!lista.length) lista = await ctx.buscarPorIlustrador(normalizeSearch(crudo), TOPE_DESEO, { market })
  return { market, lista: lista.map((c) => ({ ...c, market: c.market || market })), sets }
}
function resultadosHtml({ market, lista, sets }, yaEstan) {
  const filas = new Map(sets.map((x) => [x.id, x]))
  return ctx.gruposPorExpansion(lista).map((g) => {
    const set = filas.get(g.set.id) || g.set
    const logos = ctx.contexto.logosDeSet({ ...set, market })
    return `<div class="mc-bus-grupo">
        <span class="mc-bus-grupo-logo">${logos.length ? `<img ${atributosDeEscaneo(logos, 'this.remove()')} alt="" width="96" height="48" loading="lazy" />` : ''}</span>
        <span class="mc-bus-grupo-texto"><b>${escapeHtml(nombreDeSet(set) || g.set.id)}</b><small>${g.cartas.length} ${g.cartas.length === 1 ? 'resultado' : 'resultados'}</small></span>
      </div>${ordenarCartas(g.cartas, 'numero', 'asc', { nombre: (c) => ctx.nombreDe(c), valor: () => null, rango: rangoDeRareza, porNumero }).map((c) => {
        const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
        const ya = yaEstan.has(c.id)
        return `<button type="button" class="mc-resultado mc-deseo-resultado" data-desear="${escapeHtml(c.id)}"${ya ? ' disabled' : ''} aria-label="${escapeHtml(`${ya ? 'Ya buscas' : 'Apuntar'} ${ctx.nombreDe(c)} (${c.local_id})`)}">
          <span class="mc-resultado-foto"><span class="mc-carta-sinfoto">${escapeHtml(ctx.nombreDe(c))}</span>${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}<span class="mc-deseo-corazon${ya ? ' puesto' : ''}" aria-hidden="true">${laQuiero.corazon(16)}</span></span>
          <span class="mc-resultado-nombre">${escapeHtml(ctx.nombreDe(c))}</span>
          <span class="mc-resultado-set">${ya ? 'Ya la buscas' : `${escapeHtml(c.local_id)}`}</span>
        </button>`
      }).join('')}`
  }).join('')
}
async function buscarParaDesear() {
  const caja = $('mcDeseoResultados')
  const cuenta = $('mcDeseoCuantas')
  const crudo = $('mcDeseoBuscar').value
  const mio = ++turnoDeseo
  const { soloNumero } = partirBusqueda(normalizeSearch(crudo))
  if (normalizeSearch(crudo).trim().length < 2 && !soloNumero) {
    caja.classList.add('hidden')
    caja.innerHTML = ''
    if (cuenta) cuenta.textContent = ''
    return
  }
  caja.classList.remove('hidden')
  caja.innerHTML = '<div class="skeleton" style="height:160px"></div>'
  let tramos
  try {
    tramos = (await Promise.all(['WEST', 'JP'].map((m) => buscarEnCatalogo(crudo, m)))).filter((t) => t.lista.length)
  } catch (err) {
    if (mio !== turnoDeseo) return
    caja.innerHTML = `<p class="subtext">${escapeHtml(err.message)}</p>`
    return
  }
  if (mio !== turnoDeseo) return
  // Las que ya están apuntadas se enseñan, pero desactivadas: quitarlas
  // de la lista haría pensar que el buscador no las encuentra.
  const yaEstan = new Set(ctx.deseos.map((d) => d.card_id))
  const total = tramos.reduce((a, t) => a + t.lista.length, 0)
  if (cuenta) cuenta.textContent = total ? `${total} ${total === 1 ? 'carta' : 'cartas'}${tramos.some((t) => t.lista.length >= TOPE_DESEO) ? ' · hay más, afina la búsqueda' : ''}` : ''
  caja.innerHTML = total
    ? tramos.map((t) => `${tramos.length > 1 ? `<h3 class="mc-catalogo-rotulo mc-deseo-rotulo">${banderaHtml(t.market === 'JP' ? 'ja' : 'occ')}<span>${t.market === 'JP' ? 'Japonés' : 'Occidental'}</span><small>${t.lista.length}</small></h3>` : ''}${resultadosHtml(t, yaEstan)}`).join('')
    : '<p class="subtext">Ninguna carta así. Prueba con menos letras, o con el número («151/165»).</p>'
  // Y al mapa, que es de donde lo saca la lista al repintarse.
  for (const t of tramos) for (const c of t.lista) if (!ctx.cartas.has(c.id)) ponerCarta(c.id, c)
}

// El panel se repinta entero en cada cambio, así que los oyentes van
// UNA vez y sobre la caja de fuera —que no se repinta— y no sobre lo de
// dentro. Sin esto, apuntar tres deseos deja tres oyentes y el cuarto
// clic hace la misma cosa cuatro veces.
let cambiosEnganchados = false

function engancharCambios() {
  const caja = $('mcCambiosPanel')
  if (cambiosEnganchados) return
  cambiosEnganchados = true
  // Un aviso de un trato con la página abierta (`#oferta-<id>`) abre «En curso».
  window.addEventListener('hashchange', () => {
    // «Ver» de la franja de lo nuevo (1510) con la persona escondida por un
    // filtro: se vuelve a Todos, que es donde está.
    if (location.hash.startsWith('#cruce-') && crucesFiltro !== 'todos') {
      crucesFiltro = 'todos'
      return void pintarCambios()
    }
    if (!location.hash.startsWith('#oferta-') || crucesFiltro === 'curso') return
    crucesFiltro = 'curso'
    void pintarCambios()
  })
  // Un aviso de cruces que se da por leído con Cruces abierto (llega en
  // vivo, o la página tardó en pintar): se repinta con su «Nuevo».
  window.addEventListener('pd-lo-nuevo', (e) => {
    if (!(e.detail || []).some((a) => /^trade_/.test(a?.type || ''))) return
    if (caja.isConnected && caja.offsetParent) void pintarCambios()
  })
  caja.addEventListener('click', async (e) => {
    const escribir = e.target.closest('[data-escribir]')
    if (escribir) return abrirMensaje(escribir.dataset.escribir, escribir.dataset.direccion)
    // «Proponer cambio» (942): la propuesta ya rellena con lo que os cruzáis.
    const proponer = e.target.closest('[data-proponer]')
    if (proponer) return void proponerA(proponer.dataset.proponer)
    // Una fila de cruce plegada (1044): su flecha, o cualquier sitio de la
    // fila que no sea un enlace o un botón, la despliega.
    const desplegar = e.target.closest('[data-desplegar]')
    if (desplegar) return void tablon.desplegarCruce(desplegar.closest('.mc-cruce-fila'))
    const fila = e.target.closest('.mc-cruce-fila')
    if (fila && !e.target.closest('a, button, .mc-cruce-detalle')) return void tablon.desplegarCruce(fila)
    const filtro = e.target.closest('[data-cruces-filtro]')
    if (filtro) {
      crucesFiltro = filtro.dataset.crucesFiltro
      return void pintarCambios()
    }

    const alResumen = e.target.closest('[data-ir-resumen]')
    if (alResumen) return ctx.cambiarPestania('resumen')

    // UN CAMINO ESCRITO EN PROSA ES UN ENLACE QUE NADIE COMPRUEBA (tanda
    // 524, y es la tercera vez). Estos dos textos decían «en la pestaña
    // “Cartas”», y esa pestaña SALIÓ DEL MENÚ en la 447 — la pantalla
    // sigue, pero se llega por el panel. O sea que llevaba desde entonces
    // mandando a buscar una pestaña que no está, en la primera pantalla de
    // Cambios. Un botón se rompe si su destino se borra; una frase, no.
    const aCartas = e.target.closest('[data-ir-cartas]')
    if (aCartas) return ctx.cambiarPestania('cartas')

    // Lo que buscas vive en «La quiero» desde la 751.
    if (e.target.closest('[data-ir-quiero]')) return ctx.cambiarPestania('quiero')
    // Los tratos en curso, en su chip (1217).
    if (e.target.closest('[data-ir-curso]')) {
      crucesFiltro = 'curso'
      return void pintarCambios()
    }
  })
}

async function proponerA(userId) {
  const p = tablon.cruzarPorPersona(tablonTiene.filter((f) => f.user_id === userId), tablonBusca.filter((f) => f.user_id === userId))[0]
  const otro = { id: userId, username: p?.username, display_name: p?.display_name, avatar_url: p?.avatar_url }
  const fila = (f) => ({ card_id: f.card_id, market: f.market || ctx.cartas.get(f.card_id)?.market || 'WEST', idioma: f.idioma || null, variante: f.variante || null })
  try {
    const m = await import('../cambio-propuesta.js')
    await m.abrirPropuesta({ sesion: ctx.sesion, otro, prefill: { suyas: (p?.teDa || []).map(fila), mias: (p?.leDas || []).map(fila) }, alEnviar: () => void pintarMisCambiosArriba() })
  } catch (err) {
    showToast(err.message, 'error')
  }
}

// «Tus cambios» (942), arriba de los cruces: lo que está en curso.
async function pintarMisCambiosArriba() {
  const caja = $('mcMisCambios')
  if (!caja || !ctx.sesion) return
  try {
    const m = await import('../cambio-propuesta.js')
    await m.pintarMisCambios(caja, { sesion: ctx.sesion, tarjetas: true })
  } catch { caja.hidden = true }
  // Se ve en su chip, o encima de los pasos si no hay nada apuntado y hay tratos.
  const enSuSitio = crucesFiltro === 'curso' && caja.parentElement?.id === 'mcCambiosPanel'
  // Sin chips (no tienes nada apuntado), también con solo el Historial (1225):
  // un trato hecho ya no cuenta como vivo y su «¿Qué tal fue?» no puede
  // quedarse escondido.
  const arriba = !document.querySelector('#mcCambiosPanel .mc-cruces-filtros') && (Number(caja.dataset.vivas || 0) > 0 || !!caja.querySelector('.cp-historial'))
  caja.hidden = !(enSuSitio || arriba)
  const n = caja.dataset.vivas ?? '0'
  const cifra = document.querySelector('[data-ir-curso] b')
  if (cifra) cifra.textContent = n
  const chip = document.querySelector('[data-curso-n]')
  if (chip) chip.textContent = n
}

// El mensaje se deja ESCRITO, no enviado: quien lo manda lo lee antes.
// Un botón que manda un mensaje a un desconocido sin enseñárselo es una
// forma rápida de quedar mal, y encima con el nombre de la casa.
function abrirMensaje(userId, direccion) {
  if (direccion === 'cruce') {
    const conCarta = (filas) => filas.filter((f) => f.user_id === userId).map((f) => ({ ...f, carta: ctx.cartas.get(f.card_id) }))
    const p = tablon.cruzarPorPersona(conCarta(tablonTiene), conCarta(tablonBusca))[0]
    const texto = tablon.borradorDeCruce(p?.teDa || [], p?.leDas || [])
    location.href = `/mensajes.html?with=${encodeURIComponent(userId)}&texto=${encodeURIComponent(texto)}`
    return
  }
  const filas = (direccion === 'tiene' ? tablonTiene : tablonBusca).filter((f) => f.user_id === userId)
  const persona = { reciproco: filas.some((f) => f.reciproco) }
  const texto = tablon.borradorDe(persona, filas.map((f) => ({ ...f, carta: ctx.cartas.get(f.card_id) })), direccion)
  location.href = `/mensajes.html?with=${encodeURIComponent(userId)}&texto=${encodeURIComponent(texto)}`
}

// ── EL MERCADO (tanda 770) ──
//
// Lo pinta js/mi-coleccion/mercado.js, que entra al abrir la pestaña; aquí
// queda lo que es de la página: las cartas de otra gente (que no están en
// memoria), tus deseos y las dos consultas de los cruces, que comparten el
// Mercado, las cuentas del selector y las tres listas.

const desajuste = (err) => import('../error-log.js').then((m) => m.recargarSiDesajuste(err), () => false)

export async function abrirMercado() {
  try {
    ctx.mercadoMod = ctx.mercadoMod || (await import('./mercado.js'))
    if (ctx.sesion) await cargarDeseos().catch(() => null)
    await ctx.mercadoMod.abrir(ctx.contexto)
  } catch (err) {
    // Módulos de dos despliegues (la 910): se recarga sola en vez de pintar
    // el error del navegador.
    if (await desajuste(err)) return void ($('mcMercadoRejilla') && ($('mcMercadoRejilla').innerHTML = '<p class="empty-state">Actualizando la página…</p>'))
    if ($('mcMercadoRejilla')) $('mcMercadoRejilla').innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`
  }
}

export async function completarCartasDeFuera(ids, market) {
  const sinCarta = [...new Set(ids)].filter((id) => !ctx.cartas.has(id))
  const sinPrecio = [...new Set(ids)].filter((id) => !ctx.guardados.has(id))
  const [nuevas, precios] = await Promise.all([
    sinCarta.length ? datos.cartasPorIds(sinCarta, market).catch(() => new Map()) : new Map(),
    sinPrecio.length ? datos.preciosGuardados(sinPrecio).catch(() => new Map()) : new Map(),
  ])
  for (const [k, v] of nuevas) ponerCarta(k, { ...v, market: v.market || market })
  for (const [k, v] of precios) ponerPrecio(k, v)
  // Los cruces y las listas no dicen de qué catálogo es cada carta (777):
  // la que no está en el elegido se busca en el otro, o sale sin foto.
  const otro = market === 'JP' ? 'WEST' : 'JP'
  const siguen = sinCarta.filter((id) => !ctx.cartas.has(id))
  if (siguen.length) for (const [k, v] of await datos.cartasPorIds(siguen, otro).catch(() => new Map())) ponerCarta(k, { ...v, market: v.market || otro })
}

// Las dos direcciones del cambio, pedidas UNA vez y compartidas. Se olvidan
// cuando cambia lo que las decide: tus deseos (quién tiene) o lo que das
// (quién busca).
let pidiendoTiene = null
let pidiendoBusca = null
export async function pedirQuienTiene() {
  if (!ctx.sesion) return []
  ctx.cambios = ctx.cambios || (await import('./cambios.js'))
  pidiendoTiene = pidiendoTiene || ctx.cambios.quienTiene().catch((err) => { pidiendoTiene = null; throw err })
  return pidiendoTiene
}
export async function pedirQuienBusca() {
  if (!ctx.sesion) return []
  ctx.cambios = ctx.cambios || (await import('./cambios.js'))
  pidiendoBusca = pidiendoBusca || ctx.cambios.quienBusca().catch((err) => { pidiendoBusca = null; throw err })
  return pidiendoBusca
}

// Apuntar una carta: SIEMPRE preguntando el idioma (771) y, si tiene
// varias, la versión (1047). Vale para el buscador de «La quiero», el
// Mercado y su ficha.
export async function quererCarta(c) {
  if (!ctx.sesion) return false
  await cargarDeseos()
  // Si ya la quieres y la ventana va en tabla (1138), se abre con TODO lo
  // pedido marcado: «la portuguesa normal, además» es una casilla más.
  if (usaTabla(c) && ctx.deseos.some((x) => x.card_id === c.id && !x.provisional)) {
    await cambiarDeseoDeBaldosa(c.id, null)
    return ctx.deseos.some((x) => x.card_id === c.id)
  }
  const r = await preguntarDeseo({ nombre: ctx.nombreDe(c), market: c.market || ctx.mercado, setId: c.set_id, carta: c })
  if (r === undefined) return false
  // Un deseo por idioma y versión marcados (1128, 1129); los que ya tenías no
  // se repiten.
  const clave = (x) => `${x.idioma || ''}|${x.variante || ''}`
  const ya = new Set(ctx.deseos.filter((x) => x.card_id === c.id).map(clave))
  const combos = (r.combos || combosDe(r, c.market || ctx.mercado)).filter((x) => !ya.has(clave(x)))
  if (!combos.length) {
    showToast('Esa carta ya está en tu lista de búsqueda.', 'info')
    return false
  }
  // CAMBIA YA, CONFIRMA DESPUÉS, DESHAZ SI FALLA (896, R6): la carta entra
  // en la lista como filas provisionales y se repinta todo; las de verdad las
  // sustituyen cuando llegan, y si la base dice que no, se quitan.
  const provisionales = combos.map((x, i) => ({ id: `provisional-${Date.now()}-${i}`, user_id: ctx.sesion.user.id, card_id: c.id, idioma: x.idioma, variante: x.variante, created_at: new Date().toISOString(), provisional: true }))
  ctx.deseos = [...provisionales, ...ctx.deseos]
  alCambiarDeseos()
  const hechas = []
  try {
    for (const x of combos) hechas.push(await ctx.cambios.anadirDeseo({ user_id: ctx.sesion.user.id, card_id: c.id, idioma: x.idioma, ...(x.variante ? { variante: x.variante } : {}) }))
    ctx.deseos = [...hechas, ...ctx.deseos.filter((x) => !provisionales.includes(x))]
    const versiones = [...new Set(combos.map((x) => x.variante).filter(Boolean))].map(nombreDeVariante)
    const idiomas = [...new Set(combos.map((x) => x.idioma))]
    const como = [versiones.join(' y '), textoDeIdiomas(idiomas, (i) => idiomaDe(i).nombre)].filter(Boolean).join(', ')
    showToast(`${ctx.nombreDe(c) || 'Apuntada'}, en «La quiero»${como ? ` (${como})` : ''}. Si alguien la da, saldrá en Cruces.`, 'success')
  } catch (err) {
    // Lo que sí entró se queda; lo que no, fuera.
    ctx.deseos = [...hechas, ...ctx.deseos.filter((x) => !provisionales.includes(x))]
    alCambiarDeseos()
    showToast(err.message, err.yaEstaba ? 'info' : 'error')
    return hechas.length > 0
  }
  alCambiarDeseos()
  return true
}
// Quitar el corazón quita la carta en TODOS sus idiomas, como en la ficha
// (la 751): si ya no la quieres, no la quieres en ninguno. Con `variante`
// (1047, el corazón de una baldosa de «La quiero»), solo esa versión: la
// Holo y la Normal son dos baldosas. `null` es la de «cualquier versión».
export async function quitarDeseosDe(cardId, variante) {
  await cargarDeseos()
  const es = (x) => x.card_id === cardId && (variante === undefined || (x.variante || null) === variante)
  // Primero sale de la lista (896); si la base no la borra, vuelve.
  const quitadas = ctx.deseos.filter(es)
  ctx.deseos = ctx.deseos.filter((x) => !es(x))
  alCambiarDeseos()
  try {
    for (const d of quitadas.filter((x) => !x.provisional)) await ctx.cambios.borrarDeseo(d.id)
    showToast('Quitada de «La quiero».', 'success')
  } catch (err) {
    ctx.deseos = [...quitadas, ...ctx.deseos]
    alCambiarDeseos()
    showToast(err.message, 'error')
  }
}
function alCambiarDeseos() {
  pidiendoTiene = null
  pintarCuentasDeDeseos()
  pintarLoseta()
  if (ctx.pestania === 'quiero') pintarQuiero()
  if (ctx.pestania === 'mercado') ctx.mercadoMod?.repintar()
  void contarDeseosYCambios()
}
function alCambiarLoQueDoy() {
  pidiendoBusca = null
  pidiendoTiene = null
  void contarDeseosYCambios()
}

// LAS CUENTAS DEL SELECTOR (770): cuántas da la gente, cuántas quieres,
// cuántas das y con cuánta gente cruzas. `null` = no se sabe, y entonces el
// botón no lleva número (un «0» diría que no hay).
const cuentasDeDeseos = { mercado: null, cruces: null, perfectos: false }
export function pintarCuentasDeDeseos(n = {}) {
  Object.assign(cuentasDeDeseos, n)
  const valores = {
    mercado: cuentasDeDeseos.mercado,
    quiero: ctx.sesion && Array.isArray(ctx.deseos) ? ctx.deseos.length : null,
    doy: ctx.sesion && ctx.esMia ? new Set(ctx.loQueDoy().map((l) => l.card_id)).size : null,
    cruces: ctx.sesion ? cuentasDeDeseos.cruces : null,
  }
  for (const el of document.querySelectorAll('[data-deseos-n]')) {
    const v = valores[el.dataset.deseosN]
    el.textContent = v == null ? '' : v.toLocaleString('es-ES', { useGrouping: 'always' })
    el.classList.toggle('hidden', v == null)
    // En el móvil un «0» no cabe y no dice nada que no diga la pestaña (1038).
    el.classList.toggle('cero', v === 0)
  }
  for (const el of document.querySelectorAll('[data-deseos-punto]')) el.classList.toggle('hidden', !(ctx.sesion && cuentasDeDeseos.perfectos))
  // Sin cuenta solo hay Mercado: las otras tres son TUS listas.
  for (const b of document.querySelectorAll('.mc-deseos-seg [data-deseos-vista]')) b.classList.toggle('hidden', !ctx.sesion && b.dataset.deseosVista !== 'mercado')
  // Los tres pasos, hasta que tengas algo que buscas Y algo que das.
  const sabe = Array.isArray(ctx.deseos)
  const completo = ctx.sesion && sabe && ctx.deseos.length > 0 && ctx.loQueDoy().length > 0
  $('mcDeseosPasos')?.classList.toggle('hidden', Boolean(completo) || (ctx.sesion && !sabe))
}
export async function contarDeseosYCambios() {
  if (!ctx.sesion) return pintarCuentasDeDeseos()
  await cargarDeseos().catch(() => null)
  pintarCuentasDeDeseos()
  const [tiene, busca] = await Promise.all([pedirQuienTiene().catch(() => null), pedirQuienBusca().catch(() => null)])
  if (tiene && busca) {
    const todas = [...tiene, ...busca]
    pintarCuentasDeDeseos({ cruces: new Set(todas.map((f) => f.user_id)).size, perfectos: todas.some((f) => f.reciproco) })
  }
}

// /mi-coleccion?ver=mercado SIN CUENTA (770): el escaparate. Sin colección
// detrás no hay menú (las demás pestañas son tuyas), y el corazón y
// «Escribir» llevan a crear la cuenta con la vuelta puesta.


// ── «LA QUIERO» (tanda 751) ──
//
// Es «Lo que buscas» de los cambios en su propia pantalla, con lo que le
// faltaba para usarla a diario: el precio de cada carta y lo que suma
// (K1), su aviso de precio (K2, los avisos de la 665) y compartirla como
// imagen (Y3). Quién te las da sigue en Cambios: es la misma lista
// cruzada con la de los demás.

// La lista se pide UNA vez y la comparten el Panel, Cambios, «La quiero»
// y el corazón de la ficha. Si dos piden a la vez, esperan a la misma.
let cargandoDeseos = null
export function cargarDeseos() {
  if (Array.isArray(ctx.deseos)) return Promise.resolve(ctx.deseos)
  if (!cargandoDeseos) {
    cargandoDeseos = (async () => {
      ctx.cambios = ctx.cambios || (await import('./cambios.js'))
      // Con su copia en este navegador, como las líneas (1318, A4).
      const { conCopia } = await import('./sin-red.js')
      ctx.deseos = await conCopia(`${ctx.sesion.user.id}:deseos`, () => ctx.cambios.deseosDe(ctx.sesion.user.id))
      return ctx.deseos
    })().catch((err) => {
      cargandoDeseos = null
      throw err
    })
  }
  return cargandoDeseos
}

// El precio de lo que quieres es el de su idioma; «cualquier idioma»,
// el de la carta en español, que es el que se pinta en el resto de la
// pantalla.


// Tus avisos de precio de estas cartas: id → avisos encendidos. null = no
// se sabe (sin la migración de la 665), y entonces la fila no dice si hay
// aviso, en vez de decir que no lo hay.
let avisosDeQuiero = null
async function pedirAvisosDeQuiero(ids) {
  if (!ids.length) return new Map()
  const { data, error } = await supabase.from('user_price_alerts').select('id,card_id,tipo,umbral,activo').eq('user_id', ctx.sesion.user.id).eq('activo', true).in('card_id', ids.slice(0, 300))
  if (error) return null
  const mapa = new Map()
  for (const a of data || []) mapa.set(a.card_id, [...(mapa.get(a.card_id) || []), a])
  return mapa
}

export async function abrirQuiero() {
  const caja = $('mcQuieroPanel')
  if (!caja) return
  if (!Array.isArray(ctx.deseos)) caja.innerHTML = '<div class="skeleton" style="height:180px"></div>'
  try {
    await cargarDeseos()
  } catch (err) {
    caja.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`
    return
  }
  pintarQuiero()
  // Las listas (1057): sin la migración, null y la barra se queda en «Todas».
  if (!listasDeseo.hayListas()) await listasDeseo.cargarListas(ctx.sesion?.user?.id).catch(() => null)
  if (listaAbierta && !listasDeseo.lasListas().some((l) => l.id === listaAbierta)) listaAbierta = null
  // La carta, su precio y tus avisos llegan después y repintan: lo que
  // quieres casi nunca lo tienes, así que no está en memoria.
  await completarQuiero()
  if (ctx.pestania === 'quiero') pintarQuiero()
}

// QUIÉN DE LOS QUE SIGUES LA TIENE (766, DC1): por cada carta de tu lista,
// la gente a la que sigues que la tiene en su colección pública. Una
// llamada para toda la lista (`coleccion_seguidos_y_mis_deseos`, migración
// 766); sin ella, la de la ficha (la 403) carta a carta, solo para las
// primeras veinte. `null` = no se sabe (la fila no dice nada).
let seguidosDeQuiero = null
async function pedirSeguidosQueLaTienen(ids) {
  if (!ids.length) return new Map()
  const mapa = new Map()
  const { data, error } = await supabase.rpc('coleccion_seguidos_y_mis_deseos')
  if (!error) {
    for (const f of data || []) mapa.set(f.card_id, [...(mapa.get(f.card_id) || []), f])
    return mapa
  }
  const primeras = ids.slice(0, 20)
  for (let i = 0; i < primeras.length; i += 4) {
    const trozo = await Promise.all(primeras.slice(i, i + 4).map((id) => datos.quienLaTiene(id).then((g) => [id, g]).catch(() => [id, null])))
    for (const [id, g] of trozo) if (g?.length) mapa.set(id, g)
  }
  return mapa
}
// «La tiene @ana» / «La tienen @ana y 2 más» (de los que sigues).
export function textoDeSeguidos(gente) {
  if (!gente?.length) return ''
  const primero = `@${gente[0].username}`
  if (gente.length === 1) return `La tiene ${primero}, a quien sigues`
  return `La tienen ${primero} y ${gente.length - 1} más de los que sigues`
}

async function completarQuiero() {
  const ids = [...new Set(ctx.deseos.map((d) => d.card_id))]
  void pedirQuienTiene().then((tiene) => {
    tieneDeQuiero = tiene || []
    dantesDeQuiero = dantesPorCarta(tiene)
    if (ctx.pestania === 'quiero') pintarQuiero()
  }).catch(() => null)
  void pedirSeguidosQueLaTienen(ids).then((m) => {
    seguidosDeQuiero = m
    if (ctx.pestania === 'quiero') pintarQuiero()
  }).catch(() => null)
  const sinCarta = ids.filter((id) => !ctx.cartas.has(id))
  const sinPrecio = ids.filter((id) => !ctx.guardados.has(id))
  const [nuevas, precios, avisos] = await Promise.all([
    sinCarta.length ? datos.cartasPorIds(sinCarta, ctx.mercado).catch(() => new Map()) : new Map(),
    sinPrecio.length ? datos.preciosGuardados(sinPrecio).catch(() => new Map()) : new Map(),
    pedirAvisosDeQuiero(ids).catch(() => null),
  ])
  for (const [k, v] of nuevas) ponerCarta(k, v)
  // Lo que no está en el catálogo que miras puede ser del otro (768): la
  // lista mezcla occidentales y japonesas.
  const deOtro = sinCarta.filter((id) => !ctx.cartas.has(id))
  if (deOtro.length) for (const [k, v] of await datos.cartasPorIds(deOtro, ctx.mercado === 'JP' ? 'WEST' : 'JP').catch(() => new Map())) ponerCarta(k, v)
  for (const [k, v] of precios) ponerPrecio(k, v)
  avisosDeQuiero = avisos
}

// «La quiero» en REJILLA (771). PINGU: «que aparezcan las cartas de la
// gente». Una baldosa por carta (dos idiomas apuntados son una carta), con
// en qué idioma la quieres, lo que cuesta, su aviso y QUIÉN LA DA, que sale
// de los cruces (`intercambios_quien_tiene`). La prioridad se fue: «con que
// esté en favoritos ya está» —la columna sigue en la base, sin enseñarse—.
let quieroFiltro = 'todas'
let dantesDeQuiero = null // card_id → [personas] · null = no se sabe
let tieneDeQuiero = [] // las filas de `intercambios_quien_tiene`, tal cual
// Quién da lo de una baldosa: de esa carta y, si pediste una versión, de esa
// (1047). Una persona, una vez.
function dantesDe(g) {
  if (!dantesDeQuiero) return []
  if (!g.variante) return dantesDeQuiero.get(g.card_id) || []
  return dantesPorCarta(tieneDeQuiero.filter((f) => f.card_id === g.card_id && casaVersion(g, f))).get(g.card_id) || []
}
export function deseosPorCarta(lista = []) {
  const m = new Map()
  for (const d of lista) m.set(d.card_id, [...(m.get(d.card_id) || []), d])
  return [...m.entries()].map(([card_id, filas]) => ({ card_id, filas }))
}
// Quién da cada carta de tu lista, una persona una vez.
export function dantesPorCarta(tiene = []) {
  const m = new Map()
  for (const f of tiene) {
    const lista = m.get(f.card_id) || []
    if (!lista.some((p) => p.user_id === f.user_id)) lista.push(f)
    m.set(f.card_id, lista)
  }
  return m
}
// Los tramos por catálogo (1033) viven en rotulos-catalogo.js desde la 1038,
// que los usa también el Mercado.
export { porCatalogo }
const mercadoDeCarta = (id) => ctx.cartas.get(id)?.market || 'WEST'

// La lista que se mira (1057): null = Todas. Se recuerda en el navegador.
let listaAbierta = (() => { try { return localStorage.getItem('mc-quiero-lista') || null } catch { return null } })()
function ponerListaAbierta(id) {
  listaAbierta = id || null
  try { listaAbierta ? localStorage.setItem('mc-quiero-lista', listaAbierta) : localStorage.removeItem('mc-quiero-lista') } catch {}
}
const enLista = (id, g) => listasDeseo.cartasDe(id).has(listasDeseo.claveDeCarta(g.card_id, mercadoDeCarta(g.card_id)))
// Cuántas cartas QUE SIGUES QUERIENDO hay en una lista (null = Todas).
function cuantasEn(id) {
  const grupos = deseosPorCartaYVersion(ctx.deseos || [])
  return id == null ? grupos.length : grupos.filter((g) => enLista(id, g)).length
}

// SELECCIONAR (1057): marcar baldosas y, abajo, meterlas en una lista,
// sacarlas de la abierta o quitarlas de «La quiero». La clave es carta y
// versión, como una baldosa.
let marcando = false
const marcadas = new Set()
const claveDeGrupo = (g) => `${g.card_id}|${g.variante || ''}`

function pintarBarraQuiero({ n, conAlguien }) {
  const lista = listasDeseo.lasListas().find((l) => l.id === listaAbierta) || null
  const punto = $('mcQuieroListaPunto')
  if (punto) {
    punto.hidden = !lista
    if ($('mcQuieroListaIcono')) $('mcQuieroListaIcono').hidden = !!lista
    punto.style.setProperty('--c', lista?.color || 'transparent')
  }
  if ($('mcQuieroListaRotulo')) $('mcQuieroListaRotulo').textContent = lista ? lista.nombre : 'Todas'
  if ($('mcQuieroListaN')) $('mcQuieroListaN').textContent = String(n)
  // Filtros (1372): sale cuando hay algo que separar, y en color con un
  // filtro puesto. Lo que se elige va en la hoja (`abrirHojaQuiero`).
  ultimoQuiero = { n, conAlguien }
  pintarBotonFiltros('mcQuieroFiltros', conAlguien !== null && n > 0, quieroFiltro !== 'todas')
  if ($('mcDeseosHoja')?.open && hojaDe === 'quiero') abrirHojaQuiero()
  $('mcQuieroSeleccionar')?.setAttribute('aria-pressed', String(marcando))
}

// LA BANDA DE «LA QUIERO» (1217): cuántas buscas, lo que valen y cuántas
// da alguien; en el PC (en el móvil la esconde la hoja). La cuenta y la nota
// de debajo de la rejilla siguen para el móvil y se esconden con ella.
function pintarBandaQuiero({ n, suma, conAlguien, lista, grupos }) {
  const alta = $('mcDeseoAlta')
  if (!alta) return
  let caja = $('mcQuieroBanda')
  if (!caja) {
    alta.insertAdjacentHTML('beforebegin', '<div id="mcQuieroBanda"></div>')
    caja = $('mcQuieroBanda')
    // «alguien las da» filtra como el chip «La dan».
    caja.addEventListener('click', (e) => void clicEnBarra(e))
  }
  void hojaInyectada('css/seccion.css').catch(() => {})
  if (!n) { caja.innerHTML = ''; return }
  const cifras = [{ n: miles(n), texto: n === 1 ? 'carta' : 'cartas' }]
  if (suma != null) cifras.push({ n: euros(suma), texto: 'lo que valen' })
  if (conAlguien != null) cifras.push({ n: miles(conAlguien), texto: 'alguien las da', accion: 'data-quiero-filtro="dan"' })
  caja.innerHTML = bandaDeDeseosHtml({
    vista: 'quiero',
    titulo: lista ? `${miles(n)} ${n === 1 ? 'carta' : 'cartas'} en «${lista.nombre}»` : `${miles(n)} ${n === 1 ? 'carta que buscas' : 'cartas que buscas'}`,
    lema: lista ? 'Esta lista la ves solo tú; las cartas siguen en «La quiero», que la ve todo el mundo.' : 'Lo que te falta. La cara de encima es alguien que la da; el resto, nadie todavía.',
    cifras,
    cartas: grupos.map((g) => ctx.cartas.get(g.card_id)),
  })
}

function pintarQuiero() {
  const caja = $('mcQuieroPanel')
  if (!caja || !Array.isArray(ctx.deseos)) return
  // Una baldosa por carta y versión (1047): la Holo y la Normal son dos.
  const todos = deseosPorCartaYVersion(ctx.deseos)
  const lista = listasDeseo.lasListas().find((l) => l.id === listaAbierta) || null
  const grupos = lista ? todos.filter((g) => enLista(lista.id, g)) : todos
  const precios = grupos.map((g) => ctx.precioDeDeseo(g.filas[0]))
  const conPrecio = precios.filter((v) => v != null)
  const suma = conPrecio.reduce((a, v) => a + v, 0)
  const n = grupos.length
  const sinPrecio = n - conPrecio.length
  const dan = (g) => dantesDe(g).length
  const conAlguien = dantesDeQuiero ? grupos.filter((g) => dan(g) > 0).length : null
  const visibles = grupos.map((g, i) => ({ g, precio: precios[i] })).filter(({ g }) =>
    quieroFiltro === 'todas' || !dantesDeQuiero || (quieroFiltro === 'dan' ? dan(g) > 0 : dan(g) === 0))
  pintarBarraQuiero({ n, conAlguien })
  pintarBandaQuiero({ n, suma: conPrecio.length ? suma : null, conAlguien, lista, grupos })
  // Sin nada apuntado, el buscador sale abierto: es lo único que hacer (la propuesta).
  if (!todos.length && !$('mcDeseoAlta')?.classList.contains('buscando')) {
    $('mcDeseoAlta')?.classList.add('buscando')
    $('mcQuieroMas')?.setAttribute('aria-expanded', 'true')
    if ($('mcQuieroMas')?.firstElementChild) $('mcQuieroMas').firstElementChild.textContent = '✕'
  }
  caja.classList.toggle('mc-quiero-marcando', marcando)
  caja.innerHTML = n
    ? `<div class="mc-mercado-rejilla mc-deseos-rejilla" id="mcQuieroRejilla">${rejillaPorTramos('quiero', visibles, ({ g }) => mercadoDeCarta(g.card_id), ({ g, precio }) => deseoHtml(g, precio))}</div>
       <p class="mc-quiero-cifra" id="mcQuieroCifra"><b>${n.toLocaleString('es-ES', { useGrouping: 'always' })}</b> ${n === 1 ? 'carta' : 'cartas'}${conPrecio.length ? ` · unos <b>${escapeHtml(euros(suma))}</b>` : ''}${conPrecio.length && sinPrecio ? ` <small>(${sinPrecio} sin precio)</small>` : ''}</p>
       ${visibles.length ? '' : `<p class="subtext">${quieroFiltro === 'dan' ? 'Nadie da todavía ninguna de estas.' : 'Todas estas las da alguien.'}</p>`}
       <p class="subtext mc-quiero-nota">${lista ? 'Esta lista la ves solo tú; las cartas siguen en «La quiero», que la ve todo el mundo.' : 'Tu lista la ve todo el mundo: es lo que hace que alguien te escriba. Quítala tocando el corazón.'}</p>`
    : lista && todos.length
      ? `<div class="mc-quiero-vacio">
           <span class="mc-quiero-vacio-icono" aria-hidden="true">${laQuiero.corazon(28)}</span>
           <p><strong>«${escapeHtml(lista.nombre)}» está vacía</strong></p>
           <p class="subtext">Apunta una carta con el «+» y entrará aquí, o vuelve a «Todas», toca «Seleccionar» y mete las que quieras.</p>
         </div>`
      : `<div class="mc-quiero-vacio">
           <span class="mc-quiero-vacio-icono" aria-hidden="true">${laQuiero.corazon(28)}</span>
           <p><strong>Apunta las cartas que te faltan</strong></p>
           <p class="subtext">Con el «+» de arriba, con el corazón de cada carta o en el <button type="button" class="link-btn" data-deseos-vista="mercado">Mercado</button>. Te diremos lo que cuestan, te avisamos si bajan y quién las da.</p>
         </div>`
  if (marcando) for (const el of caja.querySelectorAll('.mc-deseo-baldosa')) el.classList.toggle('marcada', marcadas.has(el.dataset.deseoClave))
  pintarSelQuiero()
  engancharQuiero()
}

// La barra de abajo de Seleccionar: la de siempre (`.mc-sel`), con sus
// acciones. Se crea una vez y se esconde fuera del modo.
function selQuiero() {
  let b = $('mcQuieroSel')
  if (b) return b
  b = document.createElement('div')
  b.id = 'mcQuieroSel'
  b.className = 'mc-sel mc-quiero-sel hidden'
  document.body.append(b)
  b.addEventListener('click', (e) => void accionDeSel(e))
  return b
}
function pintarSelQuiero() {
  const b = selQuiero()
  b.classList.toggle('hidden', !marcando || ctx.pestania !== 'quiero')
  if (!marcando) return
  const k = marcadas.size
  const lista = listasDeseo.lasListas().find((l) => l.id === listaAbierta) || null
  const acciones = [
    listasDeseo.hayListas() ? `<button type="button" class="mc-sel-accion" data-sel-quiero="lista"${k ? '' : ' disabled'}>${icons.folder(22)}A una lista</button>` : '',
    lista ? `<button type="button" class="mc-sel-accion" data-sel-quiero="sacar"${k ? '' : ' disabled'}>${icons.folder(22)}Sacar de la lista</button>` : '',
    // El idioma de todas las marcadas de una vez (1064).
    `<button type="button" class="mc-sel-accion" data-sel-quiero="idioma"${k ? '' : ' disabled'}>${icons.edit(22)}Idioma</button>`,
    `<button type="button" class="mc-sel-accion mc-sel-quitar" data-sel-quiero="quitar"${k ? '' : ' disabled'}>${icons.trash(22)}Ya no la quiero</button>`,
  ].filter(Boolean)
  b.style.setProperty('--acciones', String(acciones.length))
  b.innerHTML = `<div class="mc-sel-arriba">
      <button type="button" class="mc-sel-cerrar" data-sel-quiero="salir" aria-label="Salir de la selección">✕</button>
      <p class="mc-sel-cuenta" role="status" aria-live="polite">${k ? `${k} ${k === 1 ? 'marcada' : 'marcadas'}` : 'Toca las cartas'}</p>
      <button type="button" class="mc-sel-todas" data-sel-quiero="todas">Seleccionar todas</button>
    </div>
    <div class="mc-sel-abajo">${acciones.join('')}</div>`
}
function salirDeSel() {
  marcando = false
  marcadas.clear()
  pintarQuiero()
}
async function accionDeSel(e) {
  const b = e.target.closest('[data-sel-quiero]')
  if (!b) return
  const que = b.dataset.selQuiero
  if (que === 'salir') return salirDeSel()
  if (que === 'todas') {
    for (const el of document.querySelectorAll('#mcQuieroRejilla .mc-deseo-baldosa')) marcadas.add(el.dataset.deseoClave)
    return pintarQuiero()
  }
  const elegidas = [...marcadas].map((k) => { const [card_id, v] = k.split('|'); return { card_id, variante: v || null, market: mercadoDeCarta(card_id) } })
  if (!elegidas.length) return
  if (que === 'lista') {
    const id = await listasDeseo.elegirLista({ para: new Set(elegidas.map((x) => x.card_id)).size, cuenta: cuantasEn })
    if (!id) return
    try {
      const n = await listasDeseo.meterEnLista(id, elegidas)
      const l = listasDeseo.lasListas().find((x) => x.id === id)
      showToast(n ? `${n === 1 ? 'Metida' : `${n} metidas`} en «${l?.nombre}».` : `Ya estaban en «${l?.nombre}».`, 'success')
      salirDeSel()
    } catch (err) {
      showToast(err.message, 'error')
    }
    return
  }
  if (que === 'sacar' && listaAbierta) {
    try {
      await listasDeseo.sacarDeLista(listaAbierta, elegidas)
      showToast('Sacadas de la lista (siguen en «La quiero»).', 'success')
      salirDeSel()
    } catch (err) {
      showToast(err.message, 'error')
    }
    return
  }
  if (que === 'idioma') {
    const claves = new Set(marcadas)
    const grupos = deseosPorCartaYVersion(ctx.deseos.filter((d) => !d.provisional)).filter((g) => claves.has(`${g.card_id}|${g.variante || ''}`))
    if (!grupos.length) return
    const r = await preguntarDeseo({ nombre: `${grupos.length} ${grupos.length === 1 ? 'carta' : 'cartas'}`, market: elegidas.every((x) => x.market === 'JP') ? 'JP' : 'WEST', varias: grupos.length })
    if (r === undefined) return
    b.disabled = true
    try {
      const n = await cambiarIdiomaDeVarias(grupos, r.idiomas)
      showToast(n ? `Cambiado el idioma de ${n === 1 ? 'una' : n}.` : 'Ya estaban en ese idioma.', 'success')
      salirDeSel()
    } catch (err) {
      showToast(err.message, 'error')
      b.disabled = false
    }
    alCambiarDeseos()
    return
  }
  if (que === 'quitar') {
    // Dos toques, como en tu colección: borrar varias de golpe no se hace sin querer.
    if (!b.classList.contains('confirmando')) {
      b.classList.add('confirmando')
      b.lastChild.textContent = '¿Seguro?'
      return
    }
    marcando = false
    marcadas.clear()
    for (const x of elegidas) await quitarDeseosDe(x.card_id, x.variante)
  }
}

// LA HOJA DE FILTROS DE «LA QUIERO» Y «LAS QUE DOY» (1372). Una para las
// dos, colgada del body: Mostrar con sus cuentas, Limpiar y «Ver N cartas».
// Elegir repinta la lista debajo y la hoja se queda abierta hasta «Ver».
let ultimoQuiero = { n: 0, conAlguien: null }
let ultimoDoy = { n: 0, nBuscan: null }
let hojaDe = null
function pintarBotonFiltros(id, sale, puesto) {
  const b = $(id)
  if (!b) return
  b.classList.toggle('hidden', !sale)
  b.classList.toggle('mc-filtros-puestos', Boolean(sale && puesto))
  const c = b.querySelector('.mc-filtros-cuenta')
  if (c) { c.textContent = puesto ? '1' : ''; c.classList.toggle('hidden', !puesto) }
}
function hojaDeDeseos() {
  let d = $('mcDeseosHoja')
  if (d) return d
  document.body.insertAdjacentHTML('beforeend', `<dialog class="mc-panel-filtros" id="mcDeseosHoja" aria-labelledby="mcDeseosHojaTitulo">
    <div class="mc-panel-cabecera"><h2 id="mcDeseosHojaTitulo">Filtros</h2><button type="button" class="mc-panel-cerrar" data-hoja-cerrar aria-label="Cerrar los filtros">✕</button></div>
    <div class="mc-panel-cuerpo"><div class="mc-grupo-filtro" data-hoja="mostrar"><h3>Mostrar</h3><div class="mc-seg mc-seg-chips mc-seg-sueltas" role="group" aria-label="Cuáles" id="mcDeseosHojaMostrar"></div></div></div>
    <div class="mc-panel-pie"><button type="button" class="btn-secondary mc-panel-limpiar" data-hoja-valor="todas">Limpiar</button><button type="button" class="btn-primary" data-hoja-cerrar id="mcDeseosHojaVer">Ver resultados</button></div>
  </dialog>`)
  d = $('mcDeseosHoja')
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-hoja-cerrar]')) return d.close()
    const b = e.target.closest('[data-hoja-valor]')
    if (!b) return
    if (hojaDe === 'quiero') { quieroFiltro = b.dataset.hojaValor; pintarQuiero() }
    if (hojaDe === 'doy') { doyFiltro = b.dataset.hojaValor; void pintarDoy() }
  })
  return d
}
function pintarHojaDeDeseos(opciones, puesto, ver) {
  const d = hojaDeDeseos()
  $('mcDeseosHojaMostrar').innerHTML = opciones.map(([v, texto, n]) => `<button type="button" data-hoja-valor="${v}" aria-pressed="${v === puesto}">${texto}${n == null ? '' : ` <small>${n}</small>`}</button>`).join('')
  $('mcDeseosHojaVer').textContent = ver === 0 ? 'Ninguna carta: cambia el filtro' : `Ver ${ver.toLocaleString('es-ES', { useGrouping: 'always' })} ${ver === 1 ? 'carta' : 'cartas'}`
  if (!d.open) d.showModal()
}
function abrirHojaQuiero() {
  hojaDe = 'quiero'
  const { n, conAlguien } = ultimoQuiero
  const dan = conAlguien ?? 0
  const ver = quieroFiltro === 'dan' ? dan : quieroFiltro === 'nadie' ? n - dan : n
  pintarHojaDeDeseos([['todas', 'Todas', null], ['dan', 'Las que alguien da', dan], ['nadie', 'Las que nadie da', n - dan]], quieroFiltro, ver)
}
function abrirHojaDoy() {
  hojaDe = 'doy'
  const { n, nBuscan } = ultimoDoy
  const b = nBuscan ?? 0
  const ver = doyFiltro === 'buscan' ? b : doyFiltro === 'nadie' ? n - b : n
  pintarHojaDeDeseos([['todas', 'Todas', null], ['buscan', 'Las que busca alguien', b], ['nadie', 'Las que no busca nadie', n - b]], doyFiltro, ver)
}

// La barra (1057): la lista, «+», Filtros (1372), Seleccionar y ⋯.
// Devuelve true si el clic era suyo.
async function clicEnBarra(e) {
  if (e.target.closest('#mcQuieroFiltros')) {
    abrirHojaQuiero()
    return true
  }
  const filtro = e.target.closest('[data-quiero-filtro]')
  if (filtro) {
    quieroFiltro = filtro.dataset.quieroFiltro
    pintarQuiero()
    return true
  }
  if (e.target.closest('#mcQuieroMas')) {
    const alta = $('mcDeseoAlta')
    const abierto = alta.classList.toggle('buscando')
    $('mcQuieroMas').setAttribute('aria-expanded', String(abierto))
    $('mcQuieroMas').firstElementChild.textContent = abierto ? '✕' : '+'
    if (abierto) $('mcDeseoBuscar')?.focus()
    return true
  }
  if (e.target.closest('#mcQuieroSeleccionar')) {
    marcando = !marcando
    marcadas.clear()
    pintarQuiero()
    return true
  }
  if (e.target.closest('#mcQuieroLista')) {
    if (!listasDeseo.hayListas()) {
      showToast('Las listas llegan en cuanto se active la base (falta la migración 1057).', 'info')
      return true
    }
    const id = await listasDeseo.elegirLista({ abierta: listaAbierta, cuenta: cuantasEn })
    if (id === undefined) return true
    ponerListaAbierta(id)
    marcadas.clear()
    pintarQuiero()
    return true
  }
  if (e.target.closest('#mcQuieroMenu')) {
    const lista = listasDeseo.lasListas().find((l) => l.id === listaAbierta) || null
    const accion = await listasDeseo.menuDeLaQuiero({ lista })
    if (accion === 'compartir') compartirMisListas()
    if (accion === 'cardmarket') {
      const { abrirLaQuiero } = await import('./para-cardmarket.js')
      abrirLaQuiero(ctx, { lista, cartasDeLista: lista ? listasDeseo.cartasDe(lista.id) : null })
    }
    if (accion === 'imagen') compartirLaQuiero()
    // Con una lista abierta, el evento enseña esa (1058).
    if (accion === 'evento') location.href = lista ? `/evento?lista=${encodeURIComponent(lista.id)}` : '/evento'
    if (accion === 'album') {
      try {
        await ctx.albumDeLaQuiero()
      } catch (err) {
        showToast(err.message || 'No se ha podido crear el álbum.', 'error')
      }
    }
    if (accion === 'editar' && lista) {
      const r = await listasDeseo.editarHoja({ lista })
      if (r === 'borrada') ponerListaAbierta(null)
      if (r) pintarQuiero()
    }
    return true
  }
  return false
}

let quieroEnganchado = false
// Lo que cambia las listas desde fuera (la ficha, 1059) repinta «La quiero»:
// con una lista abierta, la carta que entra o sale se ve.
if (typeof document !== 'undefined') document.addEventListener('pd-listas-cambian', () => { if (ctx && Array.isArray(ctx.deseos)) pintarQuiero() })
function engancharQuiero() {
  const caja = $('mcQuieroPanel')
  if (quieroEnganchado) return
  quieroEnganchado = true
  // El buscador vive fuera de lo que se repinta (768): lo que escribes no
  // se borra cuando llega el precio o quién la tiene.
  let esperaDeseo = null
  $('mcDeseoBuscar')?.addEventListener('input', () => {
    clearTimeout(esperaDeseo)
    esperaDeseo = setTimeout(buscarParaDesear, 250)
  })
  $('mcDeseoAlta')?.addEventListener('click', async (e) => {
    if (await clicEnBarra(e)) return
    const desear = e.target.closest('[data-desear]')
    if (!desear) return
    desear.disabled = true
    // Se pregunta el idioma (771); la japonesa, en japonés.
    const c = ctx.cartas.get(desear.dataset.desear)
    const puesta = c ? await quererCarta(c) : false
    if (!puesta) {
      desear.disabled = false
      return
    }
    // Con una lista abierta, entra también en ella (1057).
    if (listaAbierta && c) await listasDeseo.meterEnLista(listaAbierta, [{ card_id: c.id, market: c.market || 'WEST' }]).catch((err) => showToast(err.message, 'error'))
    // Se queda la búsqueda: lo normal es apuntar varias seguidas.
    void buscarParaDesear()
    await completarQuiero()
    pintarQuiero()
  })
  caja.addEventListener('click', (e) => {
    if (!marcando) return
    const el = e.target.closest('.mc-deseo-baldosa')
    if (!el) return
    e.preventDefault()
    e.stopPropagation()
    const k = el.dataset.deseoClave
    marcadas.has(k) ? marcadas.delete(k) : marcadas.add(k)
    el.classList.toggle('marcada', marcadas.has(k))
    pintarSelQuiero()
  }, true)
  caja.addEventListener('click', async (e) => {
    if (e.target.closest('[data-ir-cambios]')) return ctx.cambiarPestania('cambios')
    if (e.target.closest('#mcQuieroCompartir')) return compartirLaQuiero()
    if (e.target.closest('#mcQuieroTexto')) return compartirMisListas()
    // Un binder con esta lista (1031), para ordenarla a mano.
    if (e.target.closest('#mcQuieroAlbum')) {
      const b = e.target.closest('#mcQuieroAlbum')
      b.disabled = true
      try {
        await ctx.albumDeLaQuiero()
      } catch (err) {
        showToast(err.message || 'No se ha podido crear el álbum.', 'error')
      } finally {
        b.disabled = false
      }
      return
    }

    // El aviso de precio de la fila (K2) es el «Avísame» de la ficha, con
    // el idioma que buscas y su precio de ahora para proponer el umbral.
    const avisar = e.target.closest('[data-avisar-deseo]')
    if (avisar) {
      const d = ctx.deseos.find((x) => x.id === avisar.dataset.avisarDeseo)
      if (!d) return
      return abrirAviso({ cardId: d.card_id, market: ctx.cartas.get(d.card_id)?.market || ctx.mercado, idioma: d.idioma || 'es', precio: ctx.precioDeDeseo(d) })
    }

    const quien = e.target.closest('[data-ver-quien]')
    if (quien) return void verQuienDa(quien.dataset.verQuien)
    // El corazón quita la carta (en todos sus idiomas), como en la ficha.
    const quitar = e.target.closest('[data-quitar-deseo-carta]')
    if (quitar) {
      quitar.disabled = true
      await quitarDeseosDe(quitar.dataset.quitarDeseoCarta, quitar.dataset.quitarDeseoVersion || null)
      return
    }
    // La línea de idioma y versión cambia lo que pediste (1047, C1).
    const cambiar = e.target.closest('[data-cambiar-deseo]')
    if (cambiar) return void cambiarDeseoDeBaldosa(cambiar.dataset.cambiarDeseo, cambiar.dataset.cambiarVersion || null)
  })
  // Al cerrar el diálogo de aviso, la fila dice el aviso que acabas de
  // poner (o quitar). El diálogo lo crea avisos-precio.js al abrirlo por
  // primera vez, así que se escucha en el documento: `close` no sube, pero
  // se ve en la captura.
  document.addEventListener('close', async (e) => {
    if (e.target?.id !== 'pvAvisoDialogo' || ctx.pestania !== 'quiero' || !Array.isArray(ctx.deseos)) return
    avisosDeQuiero = await pedirAvisosDeQuiero([...new Set(ctx.deseos.map((d) => d.card_id))]).catch(() => null)
    pintarQuiero()
  }, true)
}

// Tu lista en una imagen (Y3), para pegarla en un grupo de cambios. El
// dibujo entra al pulsar.
// ── DESEOS Y CAMBIOS (763, DC1) ──
//
// Las tres vistas van con el mismo selector arriba: «La quiero» y «Las que
// doy» son dos listas de la misma pestaña, y «Cruces» es la de Cambios
// (quién encaja contigo). Así se llega a las tres desde cualquiera, sin un
// menú más.
let vistaDeseos = 'quiero'
export function ponerVistaDeseos(v) {
  if (v === 'cruces') return ctx.cambiarPestania('cambios')
  if (v === 'mercado') return ctx.cambiarPestania('mercado')
  vistaDeseos = v
  if (ctx.pestania !== 'quiero') ctx.cambiarPestania('quiero')
  for (const b of document.querySelectorAll('#mcPanelQuiero .mc-deseos-seg [data-deseos-vista]')) b.setAttribute('aria-pressed', String(b.dataset.deseosVista === v))
  $('mcQuieroPanel')?.classList.toggle('hidden', v !== 'quiero')
  $('mcDeseoAlta')?.classList.toggle('hidden', v !== 'quiero')
  $('mcDoyPanel')?.classList.toggle('hidden', v !== 'doy')
  $('mcQuieroSel')?.classList.toggle('hidden', v !== 'quiero' || !marcando)
  $('mcDoySel')?.classList.toggle('hidden', v !== 'doy' || !marcandoDoy)
  if (v === 'doy') void pintarDoy()
}

// «LAS QUE DOY» EN REJILLA (772): tus copias puestas a cambio, cada una con
// cuántas das de las que tienes (− y +, sin abrir el editor) y QUIÉN LA
// BUSCA, que es lo que hace que merezca la pena darla. «Poner más para
// cambio» abre Buscar en modo elegir: tocas una que tengas y se pone una
// copia más para cambio.
async function pintarDoy() {
  const caja = $('mcDoyPanel')
  if (!caja) return
  const doy = ctx.loQueDoy()
  const poner = `<button type="button" class="btn-primary mc-doy-poner" id="mcDoyPoner" aria-label="Poner más para cambio"><span aria-hidden="true">+</span><span>Poner más<span class="mc-q-largo"> para cambio</span></span></button>`
  if (!doy.length) {
    caja.innerHTML = `<div class="mc-quiero-vacio">
        <span class="mc-quiero-vacio-icono" aria-hidden="true">${icons.package(28)}</span>
        <p><strong>Todavía no das ninguna</strong></p>
        <p class="subtext">Lo que pongas para cambio sale en el Mercado, con tu nombre, y te decimos quién lo busca.</p>
        ${poner}
      </div>`
    return
  }
  const ids = [...new Set(doy.map((l) => l.card_id))]
  const sinPrecio = ids.filter((id) => !ctx.guardados.has(id))
  let buscan = null
  try {
    const [precios, quien] = await Promise.all([
      sinPrecio.length ? datos.preciosGuardados(sinPrecio).catch(() => new Map()) : new Map(),
      pedirQuienBusca().catch(() => null),
    ])
    for (const [k, v] of precios) ponerPrecio(k, v)
    // `null` = no se sabe (sin la migración): la baldosa no dice «nadie».
    if (quien) buscan = dantesPorCarta(quien)
  } catch {
    buscan = null
  }
  if (vistaDeseos !== 'doy') return
  const todas = doy.map((l) => ({ l, c: ctx.cartaDeDoy(l), precio: valorDeLinea({ ...l, cantidad: 1 }, ctx.precioDe(l)) ?? null }))
  const suma = todas.reduce((a, f) => a + (f.precio || 0) * Number(f.l.cambio), 0)
  const copias = todas.reduce((a, f) => a + Number(f.l.cambio), 0)
  const laBuscan = (f) => (buscan?.get(f.l.card_id) || []).length > 0
  const nBuscan = buscan ? todas.filter(laBuscan).length : null
  const filas = todas.filter((f) => doyFiltro === 'todas' || !buscan || (doyFiltro === 'buscan' ? laBuscan(f) : !laBuscan(f)))
  ultimoDoy = { n: todas.length, nBuscan }
  // La barra (1057b): la misma de «La quiero», sin listas: Seleccionar,
  // la cuenta, «+» Poner más, ⋯ y Todas / La buscan / Nadie.
  // La banda (1217), como en La quiero: en el PC; en el móvil la esconde la
  // hoja y quedan la cuenta de la barra y la nota de abajo.
  void hojaInyectada('css/seccion.css').catch(() => {})
  const cifrasBanda = [{ n: miles(copias), texto: copias === 1 ? 'copia das' : 'copias das' }]
  if (suma) cifrasBanda.push({ n: euros(suma), texto: 'lo que valen' })
  if (nBuscan != null) cifrasBanda.push({ n: miles(nBuscan), texto: nBuscan === 1 ? 'la busca alguien' : 'las busca alguien', accion: 'data-doy-filtro="buscan"' })
  const banda = `<div id="mcDoyBanda">${bandaDeDeseosHtml({
    vista: 'doy',
    titulo: `${miles(todas.length)} ${todas.length === 1 ? 'carta que das' : 'cartas que das'}`,
    lema: 'Sale en el Mercado con tu nombre. La cara de encima es alguien que la busca.',
    cifras: cifrasBanda,
    cartas: todas.map((f) => f.c),
  })}</div>`
  caja.innerHTML = `${banda}<div class="mc-mandos mc-quiero-barra mc-doy-barra" id="mcDoyBarra">
      <button type="button" class="mc-boton-filtro" id="mcDoySeleccionar" aria-pressed="${marcandoDoy}">${icons.checkSquare(18)}<span class="mc-chip-texto">Seleccionar</span></button>
      <span class="mc-doy-cifra" id="mcDoyCifra"><b>${copias.toLocaleString('es-ES', { useGrouping: 'always' })}</b> ${copias === 1 ? 'copia' : 'copias'}${suma ? ` · <b>${escapeHtml(euros(suma))}</b>` : ''}</span>
      <button type="button" class="mc-chip-mando mc-doy-mas" id="mcDoyPoner" aria-label="Poner más para cambio"><span aria-hidden="true">+</span><span class="mc-q-largo">Poner más</span></button>
      <button type="button" class="mc-chip-mando mc-quiero-menu" id="mcDoyMenu" aria-label="Más: compartir, modo evento" aria-haspopup="dialog"><span aria-hidden="true">⋯</span></button>
      ${buscan ? `<button type="button" class="mc-boton-filtro${doyFiltro !== 'todas' ? ' mc-filtros-puestos' : ''}" id="mcDoyFiltros" aria-haspopup="dialog">${icons.checkCircle(18)}<span class="mc-chip-texto">Mostrar</span><span class="mc-filtros-cuenta${doyFiltro !== 'todas' ? '' : ' hidden'}">1</span>${BAJAR}</button>` : ''}
    </div>
    <div class="mc-mercado-rejilla mc-doy-rejilla${marcandoDoy ? ' mc-doy-marcando' : ''}" id="mcDoyRejilla">${rejillaPorTramos('doy', filas, ({ l, c }) => l.market || c?.market || 'WEST', ({ l, c, precio }) => {
      const nombre = ctx.nombreDe(c) || l.card_id
      const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
      const gente = buscan?.get(l.card_id) || []
      const das = Number(l.cambio)
      const tienes = Number(l.cantidad)
      // Compacta como «La quiero» (1057b): la campana encima de la foto, y
      // quién la busca en una chapa sobre ella (1061), para que todas midan
      // lo mismo; el contador, «− N de M +» en una línea.
      return `<article class="mc-merc mc-doy-baldosa${marcadasDoy.has(l.id) ? ' marcada' : ''}" data-doy-linea="${escapeHtml(l.id)}">
        <span class="mc-merc-cabeza"><a class="mc-merc-abrir" href="${c ? escapeHtml(rutaDeCarta(c)) : '#'}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} aria-label="${escapeHtml(`Ver ${nombre}`)}">
          <span class="mc-merc-foto"><span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}${l.variante && l.variante !== 'normal' ? chapaDeVersionHtml(l.variante) : ''}</span>
        </a>${chapasHtml([gente.length ? `<button type="button" class="mc-chapa-gente mc-deseo-quien" data-deseos-vista="cruces" aria-label="${gente.length === 1 ? 'La busca 1 persona' : `La buscan ${gente.length} personas`}">${mercadoAvatares(gente, 3)}<span class="mc-merc-texto"><span class="mc-merc-largo">${gente.length === 1 ? 'Busca ' : 'Buscan '}</span>${gente.length}</span></button>` : ''])}</span>
        <button type="button" class="mc-quiero-aviso mc-doy-aviso" data-avisar-doy="${escapeHtml(l.card_id)}" data-idioma="${escapeHtml(l.idioma || 'es')}" aria-label="Avísame si ${escapeHtml(nombre)} cambia de precio" title="Avísame si cambia de precio">${icons.bell(16)}</button>
        <span class="mc-merc-nombre">${escapeHtml(nombre)}</span>
        ${lineaDeSetHtml(c)}
        <span class="mc-merc-fila mc-deseo-precio-fila"><b class="mc-quiero-precio${precio == null ? ' sin' : ''}">${precio == null ? 'sin precio' : escapeHtml(euros(precio))}</b>${banderaHtml(l.idioma || 'es')}${l.gradeo ? '' : chapaDeEstadoHtml(estadoDe(l.estado).id)}</span>
        <span class="mc-merc-fila mc-doy-paso">
          <button type="button" class="mc-doy-boton" data-doy-menos="${escapeHtml(l.id)}" aria-label="Dar una menos de ${escapeHtml(nombre)}">−</button>
          <span class="mc-doy-cuantas"><span class="mc-merc-largo">Doy </span>${das} de ${tienes}</span>
          <button type="button" class="mc-doy-boton" data-doy-mas="${escapeHtml(l.id)}"${das >= tienes ? ' disabled' : ''} aria-label="Dar una más de ${escapeHtml(nombre)}">+</button>
        </span>
      </article>`
    })}</div>
    ${filas.length ? '' : `<p class="subtext">${doyFiltro === 'buscan' ? 'Nadie busca todavía ninguna de estas.' : 'Todas estas las busca alguien.'}</p>`}
    <p class="subtext mc-doy-nota">Lo que das sale en el Mercado, con tu nombre.</p>`
  engancharDoy()
  pintarSelDoy()
  if ($('mcDeseosHoja')?.open && hojaDe === 'doy') abrirHojaDoy()
}

// SELECCIONAR EN «LAS QUE DOY» (1057b): marcar copias y, abajo, dejar de
// darlas o darlas todas. La clave es la línea.
let doyFiltro = 'todas'
let marcandoDoy = false
const marcadasDoy = new Set()
let doyEnganchado = false
function engancharDoy() {
  if (doyEnganchado) return
  const caja = $('mcDoyPanel')
  if (!caja) return
  doyEnganchado = true
  caja.addEventListener('click', (e) => {
    if (!marcandoDoy) return
    const el = e.target.closest('.mc-doy-baldosa')
    if (!el) return
    e.preventDefault()
    e.stopPropagation()
    const k = el.dataset.doyLinea
    marcadasDoy.has(k) ? marcadasDoy.delete(k) : marcadasDoy.add(k)
    el.classList.toggle('marcada', marcadasDoy.has(k))
    pintarSelDoy()
  }, true)
  caja.addEventListener('click', async (e) => {
    const filtro = e.target.closest('[data-doy-filtro]')
    if (filtro) {
      doyFiltro = filtro.dataset.doyFiltro
      return void pintarDoy()
    }
    if (e.target.closest('#mcDoyFiltros')) return abrirHojaDoy()
    if (e.target.closest('#mcDoySeleccionar')) {
      marcandoDoy = !marcandoDoy
      marcadasDoy.clear()
      return void pintarDoy()
    }
    if (e.target.closest('#mcDoyMenu')) {
      const accion = await listasDeseo.menuDe({ titulo: 'Las que doy', opciones: [['compartir', 'Compartir la lista', 'en texto, para pegarla en un grupo'], ['cardmarket', 'Para Cardmarket', 'un CSV con el id de Cardmarket de cada una'], ['evento', 'Modo evento', 'tu QR para una feria']] })
      if (accion === 'compartir') compartirMisListas()
      // 1459: lo que das, con el id de producto de Cardmarket de cada carta.
      if (accion === 'cardmarket') (await import('./para-cardmarket.js')).descargarLoQueDoy(ctx)
      if (accion === 'evento') location.href = '/evento'
    }
  })
}
function pintarSelDoy() {
  let b = $('mcDoySel')
  if (!b) {
    b = document.createElement('div')
    b.id = 'mcDoySel'
    b.className = 'mc-sel mc-quiero-sel hidden'
    document.body.append(b)
    b.addEventListener('click', (e) => void accionDeSelDoy(e))
  }
  b.classList.toggle('hidden', !marcandoDoy || ctx.pestania !== 'quiero' || vistaDeseos !== 'doy')
  if (!marcandoDoy) return
  const k = marcadasDoy.size
  b.style.setProperty('--acciones', '2')
  b.innerHTML = `<div class="mc-sel-arriba">
      <button type="button" class="mc-sel-cerrar" data-sel-doy="salir" aria-label="Salir de la selección">✕</button>
      <p class="mc-sel-cuenta" role="status" aria-live="polite">${k ? `${k} ${k === 1 ? 'marcada' : 'marcadas'}` : 'Toca las cartas'}</p>
      <button type="button" class="mc-sel-todas" data-sel-doy="todas">Seleccionar todas</button>
    </div>
    <div class="mc-sel-abajo">
      <button type="button" class="mc-sel-accion" data-sel-doy="todo"${k ? '' : ' disabled'}>${icons.package(22)}Darlas todas</button>
      <button type="button" class="mc-sel-accion mc-sel-quitar" data-sel-doy="nada"${k ? '' : ' disabled'}>${icons.trash(22)}Ya no las doy</button>
    </div>`
}
async function accionDeSelDoy(e) {
  const b = e.target.closest('[data-sel-doy]')
  if (!b) return
  const que = b.dataset.selDoy
  if (que === 'salir') {
    marcandoDoy = false
    marcadasDoy.clear()
    return void pintarDoy()
  }
  if (que === 'todas') {
    for (const el of document.querySelectorAll('#mcDoyRejilla .mc-doy-baldosa')) marcadasDoy.add(el.dataset.doyLinea)
    return void pintarDoy()
  }
  const lineas = [...marcadasDoy].map((id) => ctx.lineasDeTodas().find((x) => x.id === id)).filter(Boolean)
  marcandoDoy = false
  marcadasDoy.clear()
  let fallos = 0
  for (const l of lineas) {
    const cambio = que === 'todo' ? Number(l.cantidad) || 0 : 0
    if (cambio === Number(l.cambio)) continue
    try {
      ctx.cambiarLinea(l.id, await datos.actualizar(l.id, { cambio }))
    } catch {
      fallos++
    }
  }
  if (fallos) showToast(`No se han podido cambiar ${fallos}.`, 'error')
  else showToast(que === 'todo' ? 'Das todas las copias que tienes de esas.' : 'Ya no las das. Siguen en tu colección.', 'success')
  alCambiarLoQueDoy()
  void pintarDoy()
}

// − y + de una baldosa: cuántas copias de esa línea das. Al llegar a 0 la
// carta sale de la lista (sigue en tu colección).
export async function cambiarLoQueDoy(id, delta) {
  const l = ctx.lineasDeTodas().find((x) => x.id === id)
  if (!l) return
  const cambio = Math.max(0, Math.min(Number(l.cantidad) || 0, (Number(l.cambio) || 0) + delta))
  if (cambio === Number(l.cambio)) return
  try {
    const nueva = await datos.actualizar(id, { cambio })
    ctx.cambiarLinea(id, nueva)
    if (!cambio) showToast('Ya no la das. Sigue en tu colección.', 'success')
  } catch (err) {
    showToast(err.message, 'error')
  }
  alCambiarLoQueDoy()
  void pintarDoy()
}

// «Poner más para cambio»: Buscar en modo elegir. Una que tienes pasa a dar
// una copia más (la línea con más copias libres); una que no tienes no se
// puede dar, y se dice.
export function ponerMasParaCambio() {
  ctx.elegirCarta({
    titulo: 'Toca una carta tuya para ponerla a cambio',
    alElegir: async (c, variante = null) => {
      const deEsa = ctx.lineasDeTodas().filter((l) => l.card_id === c.id && (!c.market || !l.market || l.market === c.market) && (!variante || (l.variante || 'normal') === variante))
      const mias = deEsa.filter((l) => Number(l.cambio || 0) < Number(l.cantidad || 0))
        .sort((a, b) => (b.cantidad - (b.cambio || 0)) - (a.cantidad - (a.cambio || 0)))
      ctx.cambiarPestania('quiero')
      ponerVistaDeseos('doy')
      if (!mias.length) {
        showToast(deEsa.length ? 'Ya das todas las copias que tienes de esa.' : 'Esa no la tienes: añádela a tu colección primero.', 'info')
        return
      }
      await cambiarLoQueDoy(mias[0].id, 1)
      showToast(`${ctx.nombreDe(c)}: das ${Number(ctx.lineasDeTodas().find((l) => l.id === mias[0].id)?.cambio || 0)}.`, 'success')
    },
    alCancelar: () => {
      ctx.cambiarPestania('quiero')
      ponerVistaDeseos('doy')
    },
  })
}

// La lista en TEXTO (763): para pegarla en un grupo o en una red, que es
// donde se hacen los cambios de verdad. Sirve para las dos listas.
export function textoDeLista(titulo, filas) {
  return [titulo, ...filas.map((f) => `• ${f.nombre}${f.detalle ? ` (${f.detalle})` : ''}${f.cuantas > 1 ? ` ×${f.cuantas}` : ''}`)].join('\n')
}
async function compartirTexto(texto, titulo) {
  try {
    if (navigator.share) await navigator.share({ title: titulo, text: texto })
    else {
      await navigator.clipboard.writeText(texto)
      showToast('Lista copiada: pégala donde quieras.', 'success')
    }
  } catch (err) {
    if (err?.name !== 'AbortError') showToast('No se ha podido compartir.', 'error')
  }
}
// «Compartir lista» (766, DC1): UN texto con las dos listas —«Busco…» y
// «Doy…»— y el enlace a tu perfil, que es donde te escriben. Es lo que se
// pega en un grupo de cambios: quien lo lee ve las dos mitades del trato.
export function textoDeCambio({ busco = [], doy = [], enlace = '' }) {
  const partes = []
  if (busco.length) partes.push(textoDeLista('Busco:', busco))
  if (doy.length) partes.push(textoDeLista('Doy:', doy))
  if (enlace) partes.push(`Escríbeme en PokeDoc: ${enlace}`)
  return partes.join('\n\n')
}
function filaDeTexto(c, id, cuantas = 1) {
  return { nombre: ctx.nombreDe(c) || id, detalle: [nombreDeSet(c?.tcg_sets), c?.local_id].filter(Boolean).join(' · '), cuantas }
}
function compartirMisListas() {
  const busco = (Array.isArray(ctx.deseos) ? ctx.deseos : []).map((d) => filaDeTexto(ctx.cartas.get(d.card_id), d.card_id))
  const doy = ctx.loQueDoy().map((l) => filaDeTexto(ctx.cartaDeDoy(l), l.card_id, Number(l.cambio)))
  if (!busco.length && !doy.length) return showToast('Apunta primero lo que buscas o lo que das.', 'info')
  const enlace = ctx.dueno?.username ? `${location.origin}/usuario/${encodeURIComponent(ctx.dueno.username)}` : location.origin
  return compartirTexto(textoDeCambio({ busco, doy, enlace }), 'Busco y doy')
}
export const compartirLoQueDoy = compartirMisListas

async function compartirLaQuiero() {
  const b = $('mcQuieroCompartir')
  if (b) b.disabled = true
  try {
    const { compartirLaQuiero: compartir } = await import('./imagen-quiero.js')
    await compartir({ cartas: ctx.deseos.map((d) => ({ carta: ctx.cartas.get(d.card_id), idioma: d.idioma })), nombre: ctx.dueno?.username || '' })
  } catch (err) {
    showToast(err.message || 'No se ha podido hacer la imagen.', 'error')
  } finally {
    if (b) b.disabled = false
  }
}

// El corazón de la ficha (K1): la carta abierta, pulsado si la quieres.
export function pintarLoseta(id = $('mcEdQuiero')?.dataset.quiero || null) {
  const b = $('mcEdQuiero')
  if (!b) return
  laQuiero.pintarLoseta(b, id, ctx.esMia && ctx.sesion ? ctx.deseos : null)
  pintarDeseoDeFicha(id)
}

// CÓMO LA QUIERES, EN LA FICHA (1064, PINGU: «si yo abro una carta de las que
// quiero… que me deje editar el idioma»). Una fila por versión pedida, como
// la de «Versión»: «La quieres · Español · Holo», y tocarla abre la misma
// ventana que la línea de la baldosa de «La quiero».
export function pintarDeseoDeFicha(id = $('mcEdQuiero')?.dataset.quiero || null) {
  const caja = $('mcEdDeseos')
  if (!caja) return
  const mios = id && ctx.esMia && ctx.sesion && Array.isArray(ctx.deseos) ? ctx.deseos.filter((d) => d.card_id === id && !d.provisional) : []
  caja.classList.toggle('hidden', !mios.length)
  caja.innerHTML = deseosPorCartaYVersion(mios).map((g) => {
    const idiomas = g.filas.some((x) => !x.idioma) ? 'cualquier idioma' : g.filas.map((x) => idiomaDe(x.idioma).nombre).join(', ')
    const texto = `${idiomas}${g.variante ? ` · ${nombreDeVariante(g.variante)}` : ''}`
    return `<button type="button" class="mc-fila mc-fila-deseo" data-cambiar-deseo-ficha="${escapeHtml(g.card_id)}" data-cambiar-version="${escapeHtml(g.variante || '')}" aria-label="${escapeHtml(`La quieres en ${texto}. Cambiar`)}"><i class="mc-fila-ico" aria-hidden="true">${laQuiero.corazon(18)}</i><span class="mc-fila-texto"><small>La quieres</small><b>${escapeHtml(texto.charAt(0).toUpperCase() + texto.slice(1))}</b></span><i class="mc-fila-flecha" aria-hidden="true">${icons.edit(16)}</i></button>`
  }).join('')
}

// La baldosa de lo que quieres (771): la del Mercado, con tu idioma, el
// precio, el aviso y quién la da. La foto abre la ficha de la carta; «Ver
// quién» abre la del Mercado, con la lista de personas.
function deseoHtml(g, precio = ctx.precioDeDeseo(g.filas[0])) {
  const c = ctx.cartas.get(g.card_id)
  const nombre = ctx.nombreDe(c) || g.card_id
  // La foto de la versión pedida, si la tiene (934), y detrás la de la carta.
  const propia = g.variante && c ? versionDeVariante(c, g.variante)?.imagen : null
  const cadena = cadenaDeEscaneo(c)
  const escaneo = atributosDeEscaneo(propia ? [propia, ...cadena.filter((u) => u !== propia)] : cadena)
  const d = g.filas[0]
  const baja = (avisosDeQuiero?.get(g.card_id) || []).find((a) => a.tipo === 'baja')
  // Si ya está por debajo de lo que pusiste, se dice (la maqueta K1): el
  // aviso llegará en la pasada siguiente, pero lo estás mirando ahora.
  const cumple = baja && precio != null && precio <= Number(baja.umbral)
  // Compacta como el Mercado (1057, PINGU): la campana encima de la foto,
  // arriba a la izquierda; abajo el precio y el idioma, y «La da N» solo si
  // alguien la da, en una chapa sobre la foto (1061: todas miden lo mismo).
  const idiomas = g.filas.map((x) => x.idioma).filter(Boolean)
  const idioma = g.filas.some((x) => !x.idioma)
    ? '<span class="mc-deseo-cualquiera">Cualquiera</span>'
    : idiomas.slice(0, 2).map((i) => banderaHtml(i)).join('') + (idiomas.length > 2 ? `<small>+${idiomas.length - 2}</small>` : '')
  const dan = dantesDe(g)
  return `<article class="mc-merc mc-deseo-baldosa" data-deseo-carta="${escapeHtml(g.card_id)}" data-deseo-clave="${escapeHtml(`${g.card_id}|${g.variante || ''}`)}">
    <span class="mc-merc-cabeza"><a class="mc-merc-abrir" href="${c ? escapeHtml(rutaDeCarta(c)) : '#'}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} aria-label="${escapeHtml(`Ver ${nombre}`)}">
      <span class="mc-merc-foto"><span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}${g.variante ? chapaDeVersionHtml(g.variante) : ''}</span>
    </a>${chapasHtml([
      dan.length ? `<button type="button" class="mc-chapa-gente mc-deseo-quien" data-ver-quien="${escapeHtml(g.card_id)}" aria-label="${dan.length === 1 ? 'La da 1 persona' : `La dan ${dan.length} personas`}">${mercadoAvatares(dan, 3)}<span class="mc-merc-texto"><span class="mc-merc-largo">${dan.length === 1 ? 'La da ' : 'La dan '}</span>${dan.length}</span></button>` : '',
      seguidosChapaHtml(seguidosDeQuiero?.get(g.card_id)),
    ])}</span>
    <button type="button" class="mc-quiero-aviso${baja ? ' puesto' : ''}${cumple ? ' cumple' : ''}" data-avisar-deseo="${escapeHtml(d.id)}" aria-label="${baja ? `Te aviso si ${escapeHtml(nombre)} baja de ${escapeHtml(euros(Number(baja.umbral)))}` : `Avísame si ${escapeHtml(nombre)} baja de precio`}" title="${baja ? `${cumple ? '¡Ya está por debajo de ' : 'Te aviso por debajo de '}${escapeHtml(euros(Number(baja.umbral)))}` : 'Avísame si baja'}">${icons.bell(16)}</button>
    <button type="button" class="mc-merc-corazon puesto" data-quitar-deseo-carta="${escapeHtml(g.card_id)}" data-quitar-deseo-version="${escapeHtml(g.variante || '')}" aria-pressed="true" aria-label="Quitar ${escapeHtml(nombre)}${g.variante ? ` (${escapeHtml(nombreDeVariante(g.variante))})` : ''} de tu lista">${laQuiero.corazon(16)}</button>
    <span class="mc-merc-nombre">${escapeHtml(nombre)}</span>
    ${lineaDeSetHtml(c)}
    <span class="mc-merc-fila mc-deseo-precio-fila">
      <b class="mc-quiero-precio${precio == null ? ' sin' : ''}">${precio == null ? 'sin precio' : escapeHtml(euros(precio))}</b>
      <button type="button" class="mc-deseo-cambiar" data-cambiar-deseo="${escapeHtml(g.card_id)}" data-cambiar-version="${escapeHtml(g.variante || '')}" aria-label="${escapeHtml(`Cambiar cómo quieres ${nombre}`)}">${idioma}</button>
    </span>
  </article>`
}

// Los avatares de la gente, con el mismo dibujo que el Mercado (el módulo
// del Mercado entra por `import()`, así que esto no puede pedírselo).
// Las chapas de gente sobre la foto (1061b, PINGU: «vamos a ser consistentes»):
// abajo a la izquierda, en las tres pestañas; la de «los que sigues» (763)
// también, con el texto entero para quien lee y al pasar el ratón.
function chapasHtml(chapas) {
  const hay = chapas.filter(Boolean)
  return hay.length ? `<span class="mc-merc-chapas">${hay.join('')}</span>` : ''
}

function seguidosChapaHtml(gente) {
  const texto = textoDeSeguidos(gente)
  if (!texto) return ''
  return `<span class="mc-chapa-gente mc-chapa-sigues" title="${escapeHtml(texto)}">${mercadoAvatares(gente, 2)}<span class="mc-merc-texto" aria-hidden="true"><span class="mc-merc-largo">Sigues · </span>${gente.length}</span><span class="sr-only">${escapeHtml(texto)}</span></span>`
}

function mercadoAvatares(gente = [], max = 4) {
  return `<span class="mc-gente" aria-hidden="true">${gente.slice(0, max).map((p) => `<span class="mc-gente-av" style="${avatarStyle(p)}">${p.avatar_url ? '' : escapeHtml(getInitial(p.display_name || p.username || '?'))}</span>`).join('')}</span>`
}

// CAMBIAR LO QUE PEDISTE (1047, la C1 de la propuesta): la misma ventana
// del corazón con lo puesto. Desde la 1128, con TODOS sus idiomas marcados, y
// desde la 1129 se pueden marcar más versiones: se quedan las parejas que
// sigan marcadas, la que solo cambia de versión se cambia, se borran las
// desmarcadas y se apuntan las nuevas (`planDeCombos`). Cambia ya y, si la
// base dice que no, vuelve a lo que diga la base (896).
//
// En TABLA (1138) se cambian TODOS los deseos de la carta a la vez, sea cual
// sea la versión desde la que se abre: la tabla los enseña todos, y lo que
// desmarques se borra (sin ninguna, la carta sale de la lista).
export async function cambiarDeseoDeBaldosa(cardId, variante) {
  await cargarDeseos()
  // Desde la ficha de un álbum o de otra expansión (1064) la carta puede no
  // estar en las de la vista: se busca también en las de fuera.
  const c = ctx.cartas.get(cardId) || ctx.cartasDeFuera?.get(cardId)
  const tabla = usaTabla(c)
  const filas = ctx.deseos.filter((x) => x.card_id === cardId && (tabla || (x.variante || null) === variante) && !x.provisional)
  if (!filas.length) return
  const puesto = tabla ? { combos: filas.map((f) => ({ idioma: f.idioma || null, variante: f.variante || null })) } : { idiomas: filas.map((f) => f.idioma || null), variantes: [variante] }
  const r = await preguntarDeseo({ nombre: ctx.nombreDe(c) || '', market: c?.market || ctx.mercado, setId: c?.set_id || null, carta: c, puesto })
  if (r === undefined) return
  const clave = (x) => `${x.idioma || ''}|${x.variante || ''}`
  const combos = r.combos || combosDe(r, c?.market || ctx.mercado)
  // Lo que esa carta ya tiene en OTRAS filas (otra versión) no se repite (el
  // índice único de la 1047). Si TODO lo que pides ya estaba en otra fila, se
  // dice aquí, sin preguntar a la base, y no se toca nada. En tabla no hay
  // otras filas: están todas.
  const ocupados = ctx.deseos.filter((x) => x.card_id === cardId && !filas.includes(x) && !x.provisional).map((x) => ({ idioma: x.idioma || null, variante: x.variante || null }))
  const deFilas = new Set(filas.map(clave))
  const deOtras = new Set(ocupados.map(clave))
  if (!tabla && !combos.some((x) => deFilas.has(clave(x))) && combos.every((x) => deOtras.has(clave(x)))) {
    showToast('Esa carta ya está en tu lista de búsqueda.', 'info')
    return
  }
  const plan = planDeCombos(filas, combos, ocupados)
  if (!plan.cambiar.length && !plan.borrar.length && !plan.anadir.length) return
  const antes = ctx.deseos
  const fuera = new Set(plan.borrar)
  const provisionales = plan.anadir.map((x, i) => ({ id: `provisional-${Date.now()}-${i}`, user_id: ctx.sesion.user.id, card_id: cardId, idioma: x.idioma, variante: x.variante, created_at: new Date().toISOString(), provisional: true }))
  ctx.deseos = [...provisionales, ...ctx.deseos.filter((x) => !fuera.has(x.id)).map((x) => {
    const cb = plan.cambiar.find((p) => p.id === x.id)
    return cb ? { ...x, ...cb.cambios } : x
  })]
  alCambiarDeseos()
  try {
    const nuevas = []
    for (const p of plan.cambiar) nuevas.push(await ctx.cambios.cambiarDeseo(p.id, p.cambios))
    for (const id of plan.borrar) await ctx.cambios.borrarDeseo(id)
    for (const x of plan.anadir) nuevas.push(await ctx.cambios.anadirDeseo({ user_id: ctx.sesion.user.id, card_id: cardId, idioma: x.idioma, ...(x.variante ? { variante: x.variante } : {}) }))
    ctx.deseos = [...nuevas.filter((n) => !antes.some((x) => x.id === n.id)), ...antes.filter((x) => !fuera.has(x.id)).map((x) => nuevas.find((n) => n.id === x.id) || x)]
    showToast(tabla && !combos.length ? 'Quitada de «La quiero».' : 'Cambiado.', 'success')
  } catch (err) {
    // A medias no se sabe qué entró: lo de verdad lo dice la base.
    ctx.deseos = antes
    try { ctx.deseos = await ctx.cambios.deseosDe(ctx.sesion.user.id) } catch {}
    showToast(err.message, err.yaEstaba ? 'info' : 'error')
  }
  alCambiarDeseos()
}

// EL IDIOMA DE VARIAS (1064): cada carta y versión marcada pasa a UN deseo en
// ese idioma. Apuntada en varios idiomas, se queda con uno (se borran los
// demás ANTES de cambiar, o el índice único de la 1047 diría que ya está).
// Una japonesa no existe en español: con un idioma occidental va en
// «cualquiera». Devuelve cuántas cambiaron.
async function cambiarIdiomaDeVarias(grupos, idiomas) {
  ctx.cambios = ctx.cambios || (await import('./cambios.js'))
  let n = 0
  for (const g of grupos) {
    // Desde la 1128, los mismos idiomas para todas (las japonesas, los suyos).
    const otras = ctx.deseos.filter((d) => d.card_id === g.card_id && !g.filas.includes(d) && (d.variante || null) === (g.variante || null)).map((d) => d.idioma || null)
    const plan = planDeDeseos(g.filas, idiomasPara(idiomas, mercadoDeCarta(g.card_id)), g.variante || null, otras)
    if (!plan.borrar.length && !plan.anadir.length) continue
    for (const id of plan.borrar) await ctx.cambios.borrarDeseo(id)
    const nuevas = []
    for (const idioma of plan.anadir) nuevas.push(await ctx.cambios.anadirDeseo({ user_id: ctx.sesion.user.id, card_id: g.card_id, idioma, ...(g.variante ? { variante: g.variante } : {}) }))
    const fuera = new Set(plan.borrar)
    ctx.deseos = [...nuevas, ...ctx.deseos.filter((d) => !fuera.has(d.id))]
    n++
  }
  return n
}

// «Ver quién»: la ficha del Mercado de esa carta, desde cualquier vista.
async function verQuienDa(cardId) {
  try {
    ctx.mercadoMod = ctx.mercadoMod || (await import('./mercado.js'))
    await ctx.mercadoMod.abrirFichaDe(ctx.contexto, cardId)
  } catch (err) {
    if (await desajuste(err)) return
    showToast(err.message, 'error')
  }
}
