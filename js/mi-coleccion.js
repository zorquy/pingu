import { escapeHtml, getSession, getProfile, profileUrl, avatarStyle, getInitial } from './app.js'
import { claveDeVista, pintarUltimaVista, guardarVista, tomarPartes, vistaAlDia } from './ultima-vista.js'
import { claveDeSet, leerGuardado, guardar as guardarCartasDeSet } from './mi-coleccion/cartas-guardadas.js'
import { COLUMNAS_CARTA_DE_SET } from './mi-coleccion/columnas-set.js'
import { urlParaCss } from './html.js'
import { atributosDeRango } from './rangos.js'
import { showToast } from './toast.js'
import { supabase } from './supabase.js'
import { setsDelCatalogo } from './sets-catalogo.js'
import { normalizeSearch } from './tcgdex.js'
import { tieneCJK, variantesDeMarcas } from './texto.js'
import { rutaDeCarta, urlDeLogo, urlDeLogoPorPartes } from './carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { rarezaEs, rarezaDeCarta, rarezaCrudaDeCarta, marcaDeCartaHtml, categoriaEs, tipoEs, entrenadorEs, faseEs, familiaDeBrillo, formasDeRareza, marcaDeRarezaHtml, CATEGORIAS_ES, TIPOS_ES, ENTRENADORES_ES, RAREZAS_ES, RAREZAS_JP, formasDeRarezaJp } from './carta-traducciones.js'
import { esDelTCG, padreDeColeccion, idsDeColeccion, plegarHermanos, registrarEpisodios, variacionSemanal, eraDeSet, nombreCortoDeSet, nombreDeSet, nombreDeCarta, nombresDeCartaParaBuscar, logosDePago, deSetVisible } from './catalogo-series.js'
import {
  IDIOMAS,
  ESTADOS,
  VARIANTES,
  ESTADO_POR_DEFECTO,
  idiomaDe,
  estadoDe,
  varianteDe,
  euros,
  valorDeLinea, deDondeSaleElValor, resumenDePrecio , precioParaIdioma, idiomasParaAnadirEn, versionesDeLosIdiomas, idiomasDeLaVersion, idiomaDePrecioDelSet } from './cardmarket.js'
import { idiomasDeSet, reglasDeVersiones, sinReglas, hayReglas } from './idiomas-de-set.js'
import { tarjetasDePrecio, banderaHtml, chipDeIdiomaHtml, engancharVentasGradeadas } from './precio-vista.js'
import { icons, icon } from './icons.js'
import { botonOcultarHtml } from './mi-coleccion/valor-oculto.js'
import { ICONOS_COLECCION } from './mi-coleccion/iconos.js'
import * as datos from './mi-coleccion/datos.js'
import { tiendaRecordada, recordarTienda } from './tienda-puertas.js'
// «Avísame» (665), en el bloque de precio de la ficha.
import { engancharAvisos, abrirAviso } from './avisos-precio.js'
// «La quiero» (751): el corazón de la ficha.
import * as laQuiero from './la-quiero.js'
import { pintarDoy, darUna, abrirCualesDas } from './la-doy.js'
import { preguntarIdioma } from './idioma-deseo.js'
import * as albumes from './mi-coleccion/albumes.js'
import { gruposDeEstanteria } from './mi-coleccion/estanteria.js'
import { migasHtml } from './mi-coleccion/migas.js'
import { ordenar, porNumero, rangoDeRareza, ORDENES_DEX, ordenDex, sentidoDe } from './mi-coleccion/orden.js'
import { ORDENES_COLECCION, GRUPOS_FILTRO, ordenarLineas, pasaLosFiltros, filtrosVacios, sentidoNatural, FILTROS_CATALOGO, filtrosCatalogoVacios, valoresDeCartas, pasaFiltrosDeCarta, pasaFiltrosCrudos } from './mi-coleccion/filtros.js'
import { meterEnLaHoja, claveEnLaHoja, tituloEnLaHoja } from './mi-coleccion/hoja-filtros.js'
import { balanceDeCompra } from './mi-coleccion/balance.js'
import { textoDeLoQueFalta } from './mi-coleccion/lo-que-falta.js'
import { copiarEnlace } from './compartir.js'
import { archivadorHtml, textoDePaginas } from './mi-coleccion/archivador.js'
import { variantesDeCarta, tieneVarias, nombreDeVariante, varianteDeCarta, pegarVersiones, varianteDeEtiqueta, seSabenVariantes, corregirVersionesImposibles, cuentaParaMaestro, versionDeVariante, TODAS as TODAS_LAS_VARIANTES } from './mi-coleccion/variantes.js'
import { montarEleccion } from './mi-coleccion/elegir-version.js'
import { iconoDeVersion, chapaDeVersionHtml } from './mi-coleccion/iconos-version.js'
import { CASAS, OTRA, notasDeCasa, escribirGradeo, leerGradeo } from './mi-coleccion/gradeo.js'
import { gradeoHtml, engancharGradeo } from './gradeo-elegir.js'
import { chapaDeEstadoHtml } from './estado-chapa.js'
import { segmentar, elegidosDe } from './mi-coleccion/segmentado.js'
import { ordenYSentido, guardarOrdenYSentido, filtrosDeLaVisita, guardarFiltros } from './recordar.js'
import { mitadTocada, montarFilaDeFiltros, FLECHA } from './mi-coleccion/fila-filtros.js'
import { ponerHtml } from './pintar-sin-tirar.js'
import { dibujoDeCategoria, dibujoDeOrden, dibujoDeOpcion, dibujoDeEntrenador, filaDeOpcionHtml, EN_FILAS } from './mi-coleccion/iconos-filtro.js'
import { ORDENES_LISTA, ordenGrupoHtml, ordenarLista, rotuloDeOrden, ordenPorExpansion } from './mi-coleccion/orden-hoja.js'
import { simboloDeTipoHtml } from './mi-coleccion/energias.js'
import { comoDeshacer, avisoConDeshacer } from './mi-coleccion/deshacer.js'
import { progresoDeSet, barrasDeSet, porcentaje } from './mi-coleccion/progreso-set.js'
import { MERCADO_POR_DEFECTO } from './mercados.js'
import { engancharGestos, entrarPorElLado, crecerDesde, volverAlHueco } from './mi-coleccion/gestos-ficha.js'
import { abrirEnsenar, celebrarSetCompleto, celebrarAnadida } from './mi-coleccion/ensenar.js'
import { engancharPellizco } from './mi-coleccion/pellizco.js'
import { montarColumnaFiltros } from './mi-coleccion/filtros-columna.js'
import { entenderBusqueda, partirBusqueda } from './mi-coleccion/busqueda.js'
import { esDeVersion } from './version-dicha.js'
import { ICONO_DE_PISTA, PARA_AFINAR, casaConLoEscrito, filtroDeRareza, leerPistas, quitarPista } from './busqueda-pistas.js'
import { buscarCartas as buscarCartasComun, buscarPorIlustrador as buscarPorIlustradorComun, buscarComoEnCartas } from './buscar-cartas.js'
import { albumesDeLaLateral, albumesHtml, engancharArrastre } from './mi-coleccion/arrastrar-a-album.js'
import { encolar, vaciarCola, copiaDeColeccion, guardarCopia } from './mi-coleccion/cola.js'
import * as sinRed from './mi-coleccion/sin-red.js'
import * as enNavegador from './coleccion-local.js'
import { apuntarVisto } from './vistos.js'

const $ = (id) => document.getElementById(id)
const params = new URLSearchParams(location.search)

// ── Estado de la página ──
let sesion = null
let dueno = null // { id, username, display_name, coleccion_publica }
// Las cuatro cifras de la cabecera, tal como se pintaron (tanda 571).
let resumenHero = null
let esMia = false
let lineas = []
let cartas = new Map() // id → fila de tcg_cards
let lineasTodo = []
let cartasTodo = new Map() // `id|market` → fila de tcg_cards
const cartaDeLinea = (l) => cartas.get(l?.card_id)
const cartaDeLineaTodo = (l) => cartasTodo.get(datos.claveDeLineaEnMercado(l))
let guardados = new Map() // id → fila de tcg_card_prices
const vivos = new Map() // id → { pricing, variants } pedido a TCGdex
const PESTANAS = ['cartas', 'album', 'carpetas', 'pokedex', 'resumen', 'buscar', 'cambios', 'quiero', 'productos', 'mercado', 'movimientos', 'ranking', 'anadidas', 'estadisticas', 'colores', 'ilustradores']
const VISTAS_DEL_PANEL = ['movimientos', 'ranking', 'anadidas', 'estadisticas']
// Las que en la app son una pantalla suya, con su «‹» (1651 y 1654).
const VISTAS_APARTE = [...VISTAS_DEL_PANEL, 'colores', 'ilustradores']
const MUDANZAS = { anadir: 'cartas', albumes: 'carpetas' }
const pedida = params.get('ver')
let pestania = PESTANAS.includes(pedida) ? pedida : MUDANZAS[pedida] || 'resumen'
const modoCatalogo = document.body.dataset.modo === 'catalogo'
// Productos (968): adonde lleva un producto el buscador de arriba, sin cuenta.
const PESTANAS_CATALOGO = ['album', 'productos', 'buscar']
const PESTANA_POR_DEFECTO = modoCatalogo ? 'album' : 'resumen'
let modoTienda = modoCatalogo && Boolean(tiendaRecordada())
// «Tienes 3» de una persona; «3 en stock» de una tienda.
const tienesTexto = (n) => (modoTienda ? `${n} en stock` : `Tienes ${n}`)
const A_MI_COLECCION = () => (modoTienda ? 'Añadir al stock' : 'Añadir a mi colección')
if (modoTienda) prepararModoTienda()
if (modoCatalogo && !PESTANAS_CATALOGO.includes(pestania)) pestania = PESTANA_POR_DEFECTO
let albumesAbiertos = false

function irA(cambios, { push = true } = {}) {
  const url = new URL(location.href)
  for (let [k, v] of Object.entries(cambios)) {
    if (k === 'ver' && v === PESTANA_POR_DEFECTO) v = null
    if (v == null || v === '') url.searchParams.delete(k)
    else url.searchParams.set(k, String(v))
  }
  if (url.href === location.href) return
  if (push) history.pushState(null, '', url)
  else history.replaceState(null, '', url)
  window.dispatchEvent(new Event('pd-ruta-cambiada'))
}

function aplicarDireccion() {
  const p = new URLSearchParams(location.search)
  const pedidaAhora = p.get('ver')
  const ver = PESTANAS.includes(pedidaAhora) ? pedidaAhora : MUDANZAS[pedidaAhora] || PESTANA_POR_DEFECTO
  if (ver !== pestania) cambiarPestania(ver, { push: false })
  if (ver === 'album') {
    const set = p.get('set')
    if (set && album.set !== set) void abrirAlbum(set, { push: false })
    else if (!set && album.set) volverALaEstanteria({ push: false })
  }
  if (ver === 'pokedex') {
    // Abierta puede haber una especie (su número) o una mecánica («vmax», 1759).
    const dex = p.get('mec') || Number(p.get('dex')) || null
    if (dex && especieAbierta !== dex) void pintarEspecie(dex, { push: false })
    else if (!dex) {
      especieAbierta = null
      pintarPokedex()
    }
  }
  // Y el álbum abierto (856): atrás desde dentro de uno vuelve a la lista.
  if (ver === 'carpetas' && albumesAbiertos) {
    const a = p.get('album') || null
    if (a !== albumes.abiertoId()) void albumes.entrar(a)
  }
}

function subirNivel() {
  if (pestania === 'album' && album.set) {
    volverALaEstanteria()
    return true
  }
  if (pestania === 'pokedex' && especieAbierta != null) {
    especieAbierta = null
    irA({ dex: null, mec: null, cameos: null })
    pintarPokedex()
    return true
  }
  if (pestania === 'carpetas' && albumes.abiertoId()) {
    albumes.salir()
    return true
  }
  return false
}

window.addEventListener('popstate', aplicarDireccion)

document.addEventListener('pokedoc:seccion-otra-vez', (e) => {
  e.preventDefault()
  if (subirNivel()) return
  if (cuantosFiltros() || $('mcBuscar')?.value) {
    if ($('mcBuscar')) $('mcBuscar').value = ''
    limpiarFiltros()
  }
})

const VISTAS = [
  { id: 'es', bandera: '', nombre: 'Occidental', mercado: 'WEST', enEspanol: true },
  { id: 'en', bandera: '🇬🇧', nombre: 'Pokémon (en inglés)', mercado: 'WEST', enEspanol: false, oculta: true },
  { id: 'ja', bandera: '🇯🇵', nombre: 'Japonés', mercado: 'JP', enEspanol: true },
  { id: 'zh', bandera: '🇨🇳', nombre: 'Chino', mercado: 'CN', enEspanol: false, oculta: true },
]
const VISTAS_VISIBLES = VISTAS.filter((v) => !v.oculta)
const CLAVE_MERCADO = 'mc-vista'

function vistaGuardada() {
  try {
    const v = localStorage.getItem(CLAVE_MERCADO)
    return VISTAS_VISIBLES.some((x) => x.id === v) ? v : 'es'
  } catch {
    return 'es'
  }
}
function vistaDeDireccion() {
  try {
    const c = new URLSearchParams(location.search).get('catalogo')
    return VISTAS_VISIBLES.find((v) => v.mercado === c)?.id || null
  } catch {
    return null
  }
}
let vista = vistaDeDireccion() || vistaGuardada()
const laVista = () => VISTAS.find((v) => v.id === vista) || VISTAS[0]
let mercado = laVista().mercado

const IDIOMA_UNICO_DE_VISTA = { ja: 'ja', zh: 'zh' }

function idiomasDeLaVista() {
  const solo = IDIOMA_UNICO_DE_VISTA[vista]
  if (solo) return IDIOMAS.filter((i) => i.id === solo)
  return IDIOMAS.filter((i) => i.id !== 'zh' && i.id !== 'ko' && i.id !== 'nl')
}

function idiomaDeLaVista() {
  const lista = idiomasDeLaVista()
  return (lista.find((i) => i.id === vista) || lista[0])?.id
}

const anadir = { carta: null, variante: null, base: null, idiomas: null, reglas: sinReglas(), darla: false }

const cartasDeFuera = new Map()
const preciosDeFuera = new Map()
function cartaPorId(cardId) {
  return cartas.get(cardId) || cartasDeFuera.get(cardId) || cartaDeLineaTodo({ card_id: cardId, market: mercado }) || album.cartas.find((x) => x.id === cardId) || ultimaBusqueda.find((x) => x.id === cardId) || cartasDeLaEspecieAhora().find((x) => x.id === cardId) || null
}

const misLineasDe = (cardId) => lineas.filter((l) => l.card_id === cardId)

const DIBUJO_MAS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
function masHtml(c, nombre, variante = null) {
  if (!esMia || !sesion || !c?.id) return ''
  const v = variante ? varianteDe(variante) : null
  return `<span class="mc-mas" role="button" tabindex="0" data-anadir="${escapeHtml(c.id)}"${v ? ` data-variante="${escapeHtml(v.id)}"` : ''} aria-label="Añadir ${escapeHtml(nombre)}${v ? ` (${escapeHtml(v.nombre)})` : ''} ${modoTienda ? 'a tu stock' : 'a mi colección'}" title="${A_MI_COLECCION()}">${DIBUJO_MAS}</span>`
}

function abrirAnadir(cardId, variante = null, base = null) {
  const c = cartaPorId(cardId)
  if (!c) { showToast('No encuentro esa carta. Recarga la página y vuelve a intentarlo.', 'error'); return }
  if (!sesion || !esMia) { showToast('Inicia sesión para añadir cartas a tu colección.', 'error'); return }
  anadir.carta = c
  anadir.variante = variante
  anadir.base = base
  anadir.darla = false
  anadir.reglas = sinReglas()
  const d = $('mcAnadirDialogo')
  pintarCartaDeAnadir(variante)
  const set = c.tcg_sets?.name ? c.tcg_sets : (todosLosSets || []).find((x) => x.id === c.set_id) || c.tcg_sets
  $('mcAdNombre').textContent = nombreDe(c)
  $('mcAdSet').textContent = [nombreDeSet(set) || c.set_id, c.local_id].filter(Boolean).join(' · ')
  const copias = misLineasDe(cardId).reduce((n, l) => n + (Number(l.cantidad) || 0), 0)
  $('mcAdTienes').textContent = copias ? (modoTienda ? `Ya hay ${copias} en tu stock` : `Ya tienes ${copias}`) : ''
  $('mcAdTienes').classList.toggle('hidden', !copias)
  prepararAnadir()
  if (!d.open) d.showModal()
  void idiomasDeSet(c.set_id, c.market || mercado).then((delSet) => {
    if (anadir.carta !== c || !d.open || !delSet) return
    const lista = idiomasParaAnadir(delSet)
    const puesto = idiomaDeAnadir()
    anadir.idiomas = lista
    pintarIdiomasDeAnadir(lista, lista.some((i) => i.id === puesto) ? puesto : lista[0]?.id)
    aplicarVersionesDeAnadir()
  })
  // Las versiones de cada idioma (956, y las de la carta, 958), también después.
  void reglasDeVersiones(c.set_id, c.market || mercado).then((reglas) => {
    if (anadir.carta !== c || !d.open || !hayReglas(reglas)) return
    anadir.reglas = reglas
    aplicarVersionesDeAnadir()
  })
  // Las versiones de TCGGO llegan después y amplían el desplegable (862).
  void completarVersionesDe(c).then((hay) => {
    if (!hay || anadir.carta !== c || !d.open) return
    aplicarVersionesDeAnadir()
  })
}

const versionesDeLaCarta = (c) => variantesParaEditar(c, anadir.variante || null)
function versionesParaAnadir(c) {
  return versionesDeLosIdiomas(versionesDeLaCarta(c), anadir.reglas, (anadir.idiomas || idiomasDeLaVista()).map((i) => i.id), c.id)
}
function aplicarVersionesDeAnadir() {
  const c = anadir.carta
  if (!c) return
  const puesta = $('mcAdVariante').value
  const vs = versionesParaAnadir(c)
  const propia = varianteDeCarta(c)
  const sigue = vs.some((v) => v.id === puesta) ? puesta : vs.some((v) => v.id === propia) ? propia : vs[0]?.id
  $('mcAdVariante').innerHTML = opciones(vs, sigue)
  eleccionDeVersion().actualizar(vs)
  pintarCartaDeAnadir()
  pintarIdiomasDeAnadir(anadir.idiomas || idiomasDeLaVista(), idiomaDeAnadir())
}

let eleccion = null
function pintarCartaDeAnadir(variante = $('mcAdVariante')?.value) {
  const c = anadir.carta
  if (!c) return
  const escaneo = atributosDeEscaneo(escaneoDeVersion(c, variante))
  $('mcAdCarta').innerHTML = escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="eager" />` : ''
}
const eleccionDeVersion = () => (eleccion ||= montarEleccion({ form: $('mcAdForm'), select: $('mcAdVariante'), lista: $('mcAdElegir'), fija: $('mcAdVersionFija') }))
const copiasDeVersion = (cardId, id) => misLineasDe(cardId).filter((x) => (x.variante || 'normal') === id).reduce((n, x) => n + (Number(x.cantidad) || 0), 0)

function prepararAnadir() {
  const c = anadir.carta
  const idiomas = idiomasDeLaVista()
  anadir.idiomas = idiomas
  const recordado = anadir.base?.idioma || $('mcTocarIdioma')?.value || idiomaDeLaVista()
  $('mcAdEstado').innerHTML = opciones(ESTADOS, $('mcTocarEstado')?.value || ESTADO_POR_DEFECTO)
  const vs = versionesParaAnadir(c)
  const propia = varianteDeCarta(c)
  const puesta = anadir.variante && vs.some((v) => v.id === anadir.variante) ? anadir.variante : vs.some((v) => v.id === propia) ? propia : vs.some((v) => v.id === 'normal') ? 'normal' : vs[0]?.id
  $('mcAdVariante').innerHTML = opciones(vs, puesta)
  eleccionDeVersion().abrir({ versiones: vs, puesta: anadir.variante, seSabe: seSabenVariantes(c), tienes: (id) => copiasDeVersion(c.id, id), precio: (id) => precioDeVersionEnFicha({ card_id: c.id, idioma: idiomaDeAnadir(), variante: vs[0]?.id }, id) })
  pintarIdiomasDeAnadir(idiomas, idiomas.some((i) => i.id === recordado) ? recordado : idiomas[0]?.id)
  const cajaGradeo = $('mcAdGradeoCaja')
  if (cajaGradeo) {
    cajaGradeo.innerHTML = gradeoHtml(anadir.base?.gradeo || '', { nombre: 'mcAdGradeo' })
    const campoEstado = $('mcAdEstado').closest('.mc-ad-campo')
    campoEstado?.classList.toggle('hidden', Boolean(anadir.base?.gradeo))
    anadir.gradeo = engancharGradeo(cajaGradeo, (g) => campoEstado?.classList.toggle('hidden', !!g))
  }
  $('mcAdCantidad').value = '1'
  $('mcAdCompra').value = ''
  if ($('mcAdPrecio')) $('mcAdPrecio').value = ''
  $('mcAdGuardar').disabled = false
  rotularGuardar()
}

// El botón dice lo que va a hacer (712): «Añadir 3 copias», no «Guardar».
function rotularGuardar() {
  const n = Math.max(1, Math.min(999, Math.round(Number($('mcAdCantidad')?.value) || 1)))
  $('mcAdGuardar').textContent = modoTienda ? `Añadir ${n} al stock` : anadir.darla ? (n === 1 ? 'Añadir y darla' : `Añadir ${n} y darlas`) : `Añadir ${n} ${n === 1 ? 'copia' : 'copias'}`
}

function pintarIdiomasDeAnadir(idiomas, puesto) {
  const c = anadir.carta
  const variante = $('mcAdVariante')?.value || ''
  const valen = new Set(c ? idiomasDeLaVersion(idiomas, versionesDeLaCarta(c), anadir.reglas, variante, c.id) : idiomas.map((i) => i.id))
  const elegido = valen.has(puesto) ? puesto : idiomas.find((i) => valen.has(i.id))?.id
  const nombre = variante ? nombreDeVariante(variante) : ''
  $('mcAdIdiomas').innerHTML = idiomas.map((i) => chipDeIdiomaHtml(i, i.id === elegido, { noSalio: valen.has(i.id) ? '' : nombre })).join('')
}

const idiomaDeAnadir = () => $('mcAdIdiomas').querySelector('.mc-idioma-chip.activo')?.dataset.idioma || idiomaDeLaVista()

// Los idiomas de la hoja de añadir con los de su set ya sabidos (911).
function idiomasParaAnadir(delSet) {
  return idiomasParaAnadirEn(vista === 'ja' ? 'JP' : 'WEST', idiomasDeLaVista(), delSet)
}

async function guardarAnadir(e) {
  e.preventDefault()
  const c = anadir.carta
  if (!c || !sesion) return
  const boton = $('mcAdGuardar')
  boton.disabled = true
  const linea = {
    card_id: c.id,
    idioma: idiomaDeAnadir(),
    estado: $('mcAdEstado').value,
    variante: $('mcAdVariante').value,
    cantidad: Math.max(1, Math.min(999, Math.round(Number($('mcAdCantidad').value) || 1))),
  }
  // «La doy» sin tenerla (1583): entra ya dándola entera.
  if (anadir.darla && !modoTienda) linea.cambio = linea.cantidad
  // Gradeada (1234): la etiqueta de la cápsula, y el estado NM (no aplica).
  const gradeo = modoTienda ? anadir.gradeo?.valor() : null
  if (gradeo) Object.assign(linea, { gradeo, estado: 'NM' })
  // Lo que pagaste, solo si lo has escrito: un cero no es «no lo sé».
  const pagado = Number(String($('mcAdCompra').value || '').replace(',', '.'))
  if (Number.isFinite(pagado) && pagado > 0) linea.precio_compra = pagado
  // Y en una tienda, a cuánto la vende (1075): va a `precio` del stock.
  const precio = Number(String($('mcAdPrecio')?.value || '').replace(',', '.'))
  if (modoTienda && Number.isFinite(precio) && precio > 0) linea.valor_manual = precio
  if (navigator.onLine === false) {
    encolar({ userId: sesion.user.id, linea, mercado, nombre: nombreDe(c) })
    $('mcAnadirDialogo').close()
    boton.disabled = false
    showToast(`Sin conexión: ${nombreDe(c)} se añadirá en cuanto vuelva la red.`, 'success')
    return
  }
  try {
    const nueva = await datos.anadir(sesion.user.id, linea, mercado)
    meterLinea(nueva, c)
    $('mcAnadirDialogo').close()
    recordarLoUsado(linea)
    avisarAnadida(c, linea, nueva)
    repintar()
    celebrarAnadida($('mcAlbum'), c.id)
    if ($('mcEditor').open && cartaAbierta === c.id) abrirEditor(nueva)
  } catch (err) {
    showToast(err.message, 'error')
    boton.disabled = false
  }
}

function recordarLoUsado(linea) {
  for (const [id, valor] of [['mcTocarIdioma', linea.idioma], ['mcTocarEstado', linea.estado]]) {
    const sel = $(id)
    if (!sel || !valor || ![...sel.options].some((o) => o.value === valor)) continue
    sel.value = valor
    sel.onchange?.()
  }
}

function avisarAnadida(c, linea, nueva) {
  const total = misLineasDe(c.id).reduce((n, l) => n + (Number(l.cantidad) || 0), 0)
  const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
  const plan = comoDeshacer(linea, nueva)
  const tachados = datos.deseosTachadosPor(nueva)
  avisoConDeshacer({
    html: `${escaneo ? `<img ${escaneo} alt="" width="28" height="39" loading="lazy" />` : ''}<span><b>${escapeHtml(nombreDe(c))}</b> añadida · ${escapeHtml([IDIOMAS.find((i) => i.id === linea.idioma)?.nombre, ESTADOS.find((e) => e.id === linea.estado)?.nombre].filter(Boolean).join(' · '))}${linea.idioma || linea.estado ? ' · ' : ''}${modoTienda ? `${total} en stock` : `ya tienes ${total}`}${textoTachados(tachados)}</span>`,
    alDeshacer: async () => {
      if (await deshacerAnadida(plan, c, tachados)) showToast(`Deshecho: ${nombreDe(c)} vuelve a como estaba.`, 'success')
    },
  })
}

async function deshacerAnadida(plan, c, tachados = []) {
  if (!plan) return false
  try {
    if (plan.tipo === 'borrar') {
      await datos.borrar(plan.id)
      quitarLinea(plan.id)
    } else {
      const vuelta = await datos.actualizar(plan.id, { cantidad: plan.cantidad })
      cambiarLinea(plan.id, vuelta)
    }
    await devolverTachados(tachados).catch((err) => showToast(`La carta se ha quitado, pero no ha vuelto a «La quiero»: ${err.message}`, 'error'))
    repintar()
    if ($('mcEditor').open && cartaAbierta === c.id) abrirCarta(c.id)
    return true
  } catch (err) {
    showToast(`No se ha podido deshacer: ${err.message}`, 'error')
    return false
  }
}

let avisoDatos = null
const idiomasDeLaFicha = new Map()
function idiomaDePrecioDeFicha(l, c, tuya) {
  if (tuya) return l.idioma
  const market = c?.market || l.market || 'WEST'
  return idiomaDePrecioDelSet(l.idioma, c?.set_id ? idiomasDeLaFicha.get(`${market}:${c.set_id}`) : null)
}
let repintarHistorialDeFicha = null
function pintarPrecioDeFicha(l, c, tuya) {
  const precio = precioDe(l)
  const market = c?.market || l.market || 'WEST'
  avisoDatos = { market, idioma: idiomaDePrecioDeFicha(l, c, tuya), precio: precioParaIdioma(precio, idiomaDePrecioDeFicha(l, c, tuya))?.valor ?? null }
  const clave = c?.set_id ? `${market}:${c.set_id}` : null
  $('mcEdPrecioBloque').innerHTML = tarjetasDePrecio(precio, {
    idioma: l.idioma, estado: l.estado, variante: l.variante, nombre: nombreDe(c), tcgplayerId: c?.tp_id_product_propio || null,
    rotuloActivo: tuya ? 'tu copia' : 'tu idioma', idiomasDelSet: clave ? idiomasDeLaFicha.get(clave) || null : null,
  })
  // Las últimas ventas de gradeadas, al abrir «Gradeadas» (1364).
  engancharVentasGradeadas($('mcEdPrecioBloque'), l.card_id)
  if (clave && !idiomasDeLaFicha.has(clave)) {
    idiomasDeLaFicha.set(clave, null)
    void idiomasDeSet(c.set_id, market).then((lista) => {
      idiomasDeLaFicha.set(clave, lista || null)
      if (lista?.length && $('mcEditor').open && cartaAbierta === l.card_id) {
        pintarPrecioDeFicha(lineaDeLaFicha() || l, c, tuya)
        repintarHistorialDeFicha?.()
      }
    })
  }
  if (tuya) pintarResumenDeCopia(l, precio)
  void refrescarVersionesDeFicha(l, c, tuya)
  return precio
}

async function refrescarVersionesDeFicha(l, c, tuya) {
  const id = l?.card_id
  if (!id) return
  const nuevas = await datos.pedirVersionesAhora(id, c?.market || l.market || 'WEST', { carta: c })
  if (!nuevas?.length) return
  if (!$('mcEditor').open || cartaAbierta !== id) return
  const actual = lineaDeLaFicha() || l
  pintarPrecioDeFicha(actual, c, tuya)
  pintarVersionDeFicha(actual, c)
}

const preciosPedidos = new Set()
async function completarPrecioDeFicha(l, c, tuya) {
  const id = l.card_id
  if (preciosPedidos.has(id)) return
  preciosPedidos.add(id)
  try {
    if (!guardados.has(id)) {
      const mapa = await datos.preciosGuardados([id])
      for (const [k, v] of mapa) guardados.set(k, v)
    }
    if (!datos.tieneCifras(precioDe(l)) && !vivos.has(id)) {
      const v = await datos.preciosEnVivo(id)
      if (v) vivos.set(id, v)
    }
  } catch {
    return
  }
  if (!$('mcEditor').open || cartaAbierta !== id) return
  const actual = lineas.find((x) => x.id === $('mcEditor').dataset.linea) || l
  pintarPrecioDeFicha(actual, c, Boolean(actual.id))
}

function pintarAccionesDeFicha(l) {
  const caja = $('mcEdAcciones')
  if (!caja) return
  caja.classList.toggle('hidden', !esMia || !sesion)
  const n = misLineasDe(l.card_id).reduce((a, x) => a + (Number(x.cantidad) || 0), 0)
  const tienes = $('mcEdTienes')
  const deEsta = Number(l.cantidad) || 0
  tienes.classList.toggle('hidden', n === 0)
  tienes.textContent = n ? tienesTexto(n) : ''
  $('mcEdEditar')?.classList.toggle('hidden', !l.id)
  const conCopia = Boolean(l.id)
  caja.classList.toggle('mc-sin-copias', !conCopia)
  $('mcEdMenos')?.classList.toggle('hidden', !conCopia)
  const mas = $('mcEdMas')
  if (mas) {
    const gradeada = conCopia && modoTienda && Boolean(l.gradeo)
    mas.setAttribute('aria-label', gradeada ? 'Otra gradeada: elige su nota' : conCopia ? `Una copia más (${deEsta} de esta)` : A_MI_COLECCION())
    mas.title = gradeada ? 'Otra gradeada: elige su nota' : conCopia ? 'Una copia más, igual que esta' : A_MI_COLECCION()
  }
  const aviso = $('mcEdAviso')
  if (aviso) aviso.dataset.aviso = l.card_id || ''
  pintarLoseta(l.card_id || null)
  pintarDoyDeFicha(l.card_id || null)
}

// «La doy» de la ficha (1583): las copias de la carta abierta, de todos los idiomas.
const lineasDeLaCartaAbierta = (id = cartaAbierta) => (id ? lineasDeTodas().filter((x) => x.card_id === id) : [])
function pintarDoyDeFicha(id = cartaAbierta) {
  const b = $('mcEdDoy')
  if (!b) return
  if (!esMia || !sesion || modoTienda || !id) { b.classList.add('hidden'); return }
  b.dataset.carta = id
  pintarDoy(b, lineasDeLaCartaAbierta(id))
}

// La línea que la ficha tiene abierta, o null si es una carta que no tienes.
const lineaDeLaFicha = () => lineas.find((x) => x.id === $('mcEditor').dataset.linea) || null

async function sumarCopia(l, paso) {
  const antes = Number(l.cantidad) || 0
  $('mcEdCantidad').value = String(Math.max(0, antes + paso))
  await guardarEditor()
  const ahora = lineas.find((x) => x.id === l.id)
  if (paso < 0 || !ahora || Number(ahora.cantidad) !== antes + paso) return
  const c = cartaPorId(l.card_id)
  const total = misLineasDe(l.card_id).reduce((n, x) => n + (Number(x.cantidad) || 0), 0)
  avisoConDeshacer({
    html: `<span><b>${escapeHtml(nombreDe(c) || l.card_id)}</b>: una más · ${modoTienda ? `${total} en stock` : `ya tienes ${total}`}</span>`,
    alDeshacer: async () => {
      if (await deshacerAnadida({ tipo: 'cantidad', id: l.id, cantidad: antes }, c)) showToast(`Deshecho: ${nombreDe(c)} vuelve a como estaba.`, 'success')
    },
  })
}

function precioDeVersionEnFicha(l, id) {
  const propia = datos.versionesRegistradas(l.card_id).some((f) => varianteDeEtiqueta(f.etiqueta) === id)
  if (!propia && id !== (l.variante || 'normal')) return null
  return precioParaIdioma(precioDe({ ...l, variante: id }), l.idioma)?.valor ?? null
}

const fichaAncha = () => Boolean(window.matchMedia?.('(min-width: 761px)').matches)

function cerrarSubhojas() {
  if (fichaAncha()) return
  if (!$('mcEdVersiones')?.classList.contains('hidden')) $('mcEdVersion')?.click()
  if (!$('mcEdCopiaBloque')?.classList.contains('hidden')) $('mcEdEditar')?.click()
}

function pintarVersionDeFicha(l, c) {
  const fila = $('mcEdVersion')
  const lista = $('mcEdVersiones')
  if (!fila || !lista) return
  const actual = l.variante || 'normal'
  const versiones = variantesQueExisten(c, actual)
  fila.classList.toggle('hidden', versiones.length < 2)
  fila.setAttribute('aria-expanded', 'false')
  lista.classList.toggle('hidden', !(fichaAncha() && versiones.length > 1))
  $('mcEdVersionNombre').textContent = nombreDeVariante(actual)
  const icoFila = $('mcEdVersion')?.querySelector('.mc-fila-ico')
  if (icoFila) icoFila.innerHTML = iconoDeVersion(actual, 18)
  const mias = misLineasDe(l.card_id)
  lista.innerHTML = versiones
    .map((v) => {
      const tengo = mias.filter((x) => (x.variante || 'normal') === v.id).reduce((n, x) => n + (Number(x.cantidad) || 0), 0)
      const precio = precioDeVersionEnFicha(l, v.id)
      return `<button type="button" class="mc-version${v.id === actual ? ' activa' : ''}" data-version="${escapeHtml(v.id)}" aria-pressed="${v.id === actual}">
        <span class="mc-version-icono">${iconoDeVersion(v.id, 20)}</span>
        <span class="mc-version-texto"><b>${escapeHtml(v.nombre)}</b><small>${tengo ? tienesTexto(tengo) : modoTienda ? 'Sin stock' : 'No la tienes'}</small></span>
        <span class="mc-version-precio">${precio != null ? euros(precio) : ''}</span>
        <span class="mc-version-check${tengo ? ' si' : ''}" aria-label="${tengo ? 'La tienes' : 'No la tienes'}">${tengo ? '✓' : ''}</span>
      </button>`
    })
    .join('')
}

// Tus OTRAS líneas de esta carta, para cambiar la ficha a ellas.
function pintarOtrasCopias(l) {
  const caja = $('mcEdOtrasCopias')
  if (!caja) return
  const otras = misLineasDe(l.card_id).filter((x) => x.id !== l.id)
  caja.classList.toggle('hidden', !otras.length)
  caja.innerHTML = otras.length
    ? `<span class="mc-otras-rotulo">También tienes</span>${otras.map((x) => `<button type="button" class="mc-otra-copia" data-linea-otra="${escapeHtml(x.id)}"><span class="mc-ficha-chapas">${chipsDe(x)}</span><b>×${x.cantidad}</b></button>`).join('')}`
    : ''
}

function variantesQueExisten(carta, variante) {
  const hay = variantesConLasTuyas(carta, []).map((v) => ({ id: v.nuestro, nombre: v.nombre }))
  if (!variante || hay.some((v) => v.id === variante)) return hay
  return [...hay, { id: variante, nombre: nombreDeVariante(variante) }]
}

function variantesConLasTuyas(carta, siNoSeSabe) {
  const hay = variantesDeCarta(carta, siNoSeSabe)
  const tuyas = [...new Set(misLineasDe(carta?.id).map((l) => l.variante || 'normal'))].filter((id) => !hay.some((v) => v.nuestro === id))
  return [...hay, ...tuyas.map((id) => ({ suyo: null, nuestro: id, nombre: nombreDeVariante(id) }))]
}

function variantesParaEditar(carta, variante) {
  const hay = variantesDeCarta(carta, TODAS_LAS_VARIANTES).map((v) => ({ id: v.nuestro, nombre: v.nombre }))
  if (!variante || hay.some((v) => v.id === variante)) return hay
  return [...hay, { id: variante, nombre: nombreDeVariante(variante) }]
}

function corregirConVersiones(conVersiones) {
  const por = new Map((conVersiones || []).filter((c) => c?.id && c.versiones).map((c) => [c.id, c]))
  if (!por.size) return
  const de = (l) => por.get(l.card_id)
  const suyas = (l) => por.has(l.card_id) && (l.market || 'WEST') === (por.get(l.card_id).market || 'WEST')
  corregirVersionesImposibles(lineas.filter(suyas), de)
  corregirVersionesImposibles(lineasTodo.filter(suyas), de)
}

// Si ya van de camino (las del buscador, `versionesDeLaLista`), espera a esas.
const versionesEnCamino = new Map()
async function completarVersionesDe(c) {
  if (!c?.id || c.versiones !== undefined) return false
  const filas = await (versionesEnCamino.get(c.id) || datos.versionesDeCartas([c.id])).catch(() => [])
  const suyas = filas.filter((f) => f.card_id === c.id)
  if (c.versiones === undefined) pegarVersiones([c], suyas)
  if (c.versiones === undefined) c.versiones = []
  corregirConVersiones([c])
  return suyas.length > 0
}

function versionesDeLaLista(lista) {
  const yaDeCamino = [...new Set(lista.map((c) => versionesEnCamino.get(c?.id)).filter(Boolean))]
  const sin = lista.filter((c) => c?.id && c.versiones === undefined && !versionesEnCamino.has(c.id))
  if (!sin.length) return Promise.all(yaDeCamino).catch(() => {})
  const pedido = datos.versionesDeCartas(sin.map((c) => c.id))
  for (const c of sin) versionesEnCamino.set(c.id, pedido)
  const listo = pedido
    .then((filas) => {
      pegarVersiones(sin, filas)
      for (const c of sin) if (c.versiones === undefined) c.versiones = []
      corregirConVersiones(sin)
    })
    .catch(() => {})
    .finally(() => { for (const c of sin) if (versionesEnCamino.get(c.id) === pedido) versionesEnCamino.delete(c.id) })
  return Promise.all([listo, ...yaDeCamino]).catch(() => {})
}

function pintarGradeo(guardado) {
  const { casa, nota, libre } = leerGradeo(guardado)
  $('mcEdGradeoCasa').innerHTML = opciones(
    [{ id: '', nombre: 'Sin gradear' }, ...CASAS.map((c) => ({ id: c.id, nombre: c.nombre })), { id: OTRA, nombre: 'Otra' }],
    casa
  )
  $('mcEdGradeo').value = libre
  pintarNotaDeGradeo(casa, nota)
}

function pintarNotaDeGradeo(casa, nota = '') {
  const notas = notasDeCasa(casa)
  const sel = $('mcEdGradeoNota')
  sel.innerHTML = opciones([{ id: '', nombre: 'Sin nota' }, ...notas.map((n) => ({ id: n, nombre: n }))], nota)
  $('mcEdGradeoNotaLabel').classList.toggle('hidden', !notas.length)
  $('mcEdGradeoLibreLabel').classList.toggle('hidden', casa !== OTRA)
}

function idiomasParaEditar(idioma, delSet = null, market = vista === 'ja' ? 'JP' : 'WEST') {
  const lista = market === 'JP' ? idiomasParaAnadirEn('JP', [], delSet) : idiomasDeLaVista()
  if (!idioma || lista.some((i) => i.id === idioma)) return lista
  return [...lista, ...IDIOMAS.filter((i) => i.id === idioma)]
}

const claveDeIdioma = (id) => `${id}-${vista}`
let favoritos = null

let cambios = null // el módulo de consultas, cuando llegue
let deseos = null
datos.alTacharDeseos((filas) => {
  const fuera = new Set(filas.map((f) => f.id))
  if (Array.isArray(deseos)) deseos = deseos.filter((d) => !fuera.has(d.id))
  repintarDeseos(filas)
})
function repintarDeseos(filas) {
  refrescarCorazones()
  for (const id of new Set(filas.map((f) => f.card_id))) {
    if (deseosMod || ($('mcEditor')?.open && cartaAbierta === id)) pintarLoseta(id)
  }
  if (pestania === 'quiero') void abrirQuiero()
}
// Deshacer un «añadida» que tachó deseos los devuelve (1063).
async function devolverTachados(filas) {
  if (!filas?.length) return
  const { devolverDeseos } = await import('./mi-coleccion/cambios.js')
  await devolverDeseos(filas)
  if (Array.isArray(deseos)) {
    const ya = new Set(deseos.map((d) => d.id))
    deseos = [...filas.filter((f) => !ya.has(f.id)), ...deseos].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  }
  repintarDeseos(filas)
}
// «· sale de La quiero» en el aviso de lo que se acaba de añadir.
const textoTachados = (filas) => (filas?.length ? ' · sale de «La quiero»' : '')
let pokedex = null
let totalesPokedex = new Map()
let pdxSoloMios = false
let pdxSoloFaltan = false
let pdxIdioma = ''
let pokedexCargada = false
let especieAbierta = null

const nombreDe = (c) => nombreDeCarta(c, { enEspanol: laVista().enEspanol }) || 'Carta'

function aviso(html) {
  $('mcAviso').innerHTML = html
  $('mcAviso').classList.toggle('hidden', !html)
}

function opciones(lista, activo) {
  return lista.map((o) => `<option value="${escapeHtml(o.id)}"${o.id === activo ? ' selected' : ''}>${escapeHtml(o.nombre)}</option>`).join('')
}

// ── Precios ──
const precioDe = (l) => datos.precioDeLinea(l, guardados, vivos)

const EN_VIVO_POR_VISITA = 40

const SIN_VIVOS = new Map()
const yaSeSabe = (id) => datos.tieneCifras(datos.precioDeLinea({ card_id: id }, guardados, SIN_VIVOS))

async function completarPrecios() {
  const delCatalogo = lineas.map((l) => l.card_id)
  const faltan = [...new Set([...delCatalogo, ...lineasTodo.map((l) => l.card_id)])]
    .filter((id) => !vivos.has(id) && !yaSeSabe(id))
    .slice(0, EN_VIVO_POR_VISITA)
  let i = 0
  const trabajador = async () => {
    while (i < faltan.length) {
      const id = faltan[i++]
      const v = await datos.preciosEnVivo(id)
      if (v) vivos.set(id, v)
    }
  }
  await Promise.all([trabajador(), trabajador(), trabajador(), trabajador()])
}

let valorOficial = null // { firma, total }
let pidiendoValor = ''
function valorDeAhora() {
  const todas = lineasTodo.length ? lineasTodo : lineas
  if (esMia && !modoTienda && !sesion?.local && sesion?.user?.id && lineasTodo.length) {
    const firma = datos.firmaDeLineas(lineasTodo)
    if (valorOficial?.firma === firma) return valorOficial.total
    if (pidiendoValor !== firma) {
      pidiendoValor = firma
      datos.valorComoElPanel(sesion.user.id, { lineas: lineasTodo }).then((r) => {
        if (datos.firmaDeLineas(lineasTodo) !== firma) return
        valorOficial = { firma, total: r.total }
        const cifra = document.querySelector('#mcValorCaja .mc-cartera-cifra')
        if (cifra) cifra.textContent = eurosConMiles(r.total + productosDelPanel)
        if (document.getElementById('mcCarteraGrafica')) void pintarValorEnElTiempo()
        if (productosDelPanel) void pintarRepartoProductos()
      }).catch(() => { pidiendoValor = '' })
    }
  }
  return datos.valorDeLineas(todas, guardados)
}

function pintarHero() {
  const quien = esMia ? 'tu' : dueno?.display_name || dueno?.username || ''
  const av = $('mcHeroAvatar')
  if (av) {
    const perfil = { avatar_url: dueno?.avatar_url || null, display_name: dueno?.display_name, username: dueno?.username }
    av.setAttribute('style', avatarStyle(perfil))
    av.textContent = perfil.avatar_url ? '' : getInitial(dueno?.display_name || dueno?.username || 'P')
  }
  const desde = $('mcHeroDesde')
  if (!desde) return
  const todo = lineasTodo.length ? lineasTodo : lineas
  if (!todo.length) {
    desde.textContent = esMia ? 'Todavía no has añadido ninguna carta.' : ''
    return
  }
  const primera = todo.reduce((a, b) => (String(a.created_at || '9') <= String(b.created_at || '9') ? a : b))
  const cuando = primera?.created_at ? new Date(primera.created_at) : null
  desde.textContent = cuando && !Number.isNaN(cuando.getTime())
    ? `Coleccionando desde ${cuando.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}`
    : ''
  void quien
}

function pintarResumen() {
  const todo = lineasTodo.length ? lineasTodo : lineas
  const buscaTodo = lineasTodo.length ? cartaDeLineaTodo : cartaDeLinea
  const claveTodo = lineasTodo.length ? datos.claveDeLineaEnMercado : (l) => l.card_id
  const copias = todo.reduce((s, l) => s + l.cantidad, 0)
  const distintas = new Set(todo.map(claveTodo)).size
  let valor = 0
  let sinPrecio = 0
  let pagado = 0
  let conCompra = 0
  for (const l of todo) {
    const v = valorDeLinea(l, precioDe(l))
    if (v) valor += v
    else sinPrecio += l.cantidad
    if (Number(l.precio_compra) > 0) {
      pagado += Number(l.precio_compra) * l.cantidad
      conCompra += l.cantidad
    }
  }
  const sets = new Set(todo.map((l) => {
    const c = buscaTodo(l)
    return c?.set_id ? `${c.set_id}|${c.market || l.market || ''}` : null
  }).filter(Boolean)).size
  resumenHero = { copias, distintas, sets, valor: euros(valor) }
  // Sin tirar (1525): las cifras que no cambian se quedan.
  ponerHtml($('mcResumen'), `
    <div class="mc-cifra"><dt>Cartas</dt><dd>${copias.toLocaleString('es-ES', { useGrouping: 'always' })}</dd></div>
    <div class="mc-cifra"><dt>Distintas</dt><dd>${distintas.toLocaleString('es-ES', { useGrouping: 'always' })}</dd></div>
    <div class="mc-cifra"><dt>Colecciones</dt><dd>${sets.toLocaleString('es-ES', { useGrouping: 'always' })}</dd></div>
    <div class="mc-cifra mc-cifra-valor"><dt>Valor${botonOcultarHtml()}</dt><dd>${euros(valor)}</dd><small class="mc-cifra-cambio hidden" id="mcCifraCambio"></small></div>
`)
  // Y el cambio del mes, si el histórico ya ha llegado (tanda 582).
  pintarCambioDelMes()
  void pagado
  void conCompra
  pintarHero()
  const cuantosCatalogos = new Set(todo.map((l) => l.market || MERCADO_POR_DEFECTO)).size
  const avisos = []
  if (todo.length && sinPrecio) {
    avisos.push(`${sinPrecio} ${sinPrecio === 1 ? 'carta no tiene' : 'cartas no tienen'} precio todavía.`)
  }
  if (cuantosCatalogos > 1) {
    avisos.push('Estas cifras y el Panel son de TODA tu colección; Cartas, Expansiones y Pokédex son del catálogo que tengas elegido.')
  }
  $('mcResumenNota').textContent = avisos.join(' ')
  if (historico) void pintarValorEnElTiempo()
}

function meterLinea(l, carta = null) {
  // ¿Era la que faltaba? Se mira antes y después (725, X9).
  const delAlbum = album.set && (carta?.set_id || cartas.get(l.card_id)?.set_id) === album.set
  const antes = delAlbum ? albumCompleto() : null
  meterLineaSinMirar(l, carta)
  if (antes === false && albumCompleto()) {
    const elSet = (todosLosSets || []).find((x) => x.id === album.set) || null
    const nombre = elSet ? nombreDeSet(elSet) : album.set
    const logo = elSet ? [elSet.logo_tcggo, elSet.logo_scrydex, urlDeLogo(elSet.logo_path, elSet.market || mercado)].find(Boolean) : null
    const lista = album.cartas.map((c) => ({ numero: String(c?.local_id ?? '?'), nombre: nombreDe(c), tengo: true }))
    const compartir = () => import('./mi-coleccion/imagen-checklist.js')
      .then(({ compartirChecklist }) => compartirChecklist({ nombre, cartas: lista }))
      .catch((err) => showToast(err?.message || 'No se ha podido hacer la imagen.', 'error'))
    celebrarSetCompleto({ setId: `${mercado}:${album.set}`, nombre, total: album.cartas.length, logo, compartir })
  }
}

function albumCompleto() {
  if (!album.set || !album.cartas?.length) return null
  const elSet = (todosLosSets || []).find((x) => x.id === album.set) || null
  const { completo } = progresoDeSet({ cartas: album.cartas, set: elSet, tengo: tengoEnAlbum })
  return completo.total > 0 ? completo.tengo >= completo.total : null
}

function meterLineaSinMirar(l, carta = null) {
  corregirVersionesImposibles([l], () => carta || cartas.get(l.card_id))
  for (const lista of [lineas, lineasTodo]) {
    const i = lista.findIndex((x) => x.id === l.id)
    if (i >= 0) lista[i] = l
    else lista.unshift(l)
  }
  if (carta) {
    if (!cartas.has(l.card_id)) cartas.set(l.card_id, carta)
    const k = datos.claveDeLineaEnMercado(l)
    if (!cartasTodo.has(k)) cartasTodo.set(k, { ...carta, market: carta.market || l.market || mercado })
  }
}

function cambiarLinea(id, nueva) {
  // Lo que vuelve de la base puede traer la «normal» de antes (927).
  corregirVersionesImposibles([nueva], (l) => cartas.get(l.card_id))
  lineas = lineas.map((l) => (l.id === id ? nueva : l))
  lineasTodo = lineasTodo.map((l) => (l.id === id ? nueva : l))
}

function quitarLinea(id) {
  lineas = lineas.filter((l) => l.id !== id)
  lineasTodo = lineasTodo.filter((l) => l.id !== id)
}

function repetidas(ls = lineas, clave = (l) => l.card_id, busca = cartaDeLinea) {
  const porCarta = new Map()
  for (const l of ls) {
    const k = clave(l)
    if (!porCarta.has(k)) porCarta.set(k, { n: 0, linea: l })
    porCarta.get(k).n += l.cantidad
  }
  return [...porCarta.entries()]
    .filter(([, v]) => v.n > 1)
    .map(([k, v]) => ({ carta: busca(v.linea), id: v.linea.card_id, clave: k, tengo: v.n, sobran: v.n - 1 }))
    .sort((a, b) => b.sobran - a.sobran)
}

function masValiosas(cuantas = 10, ls = lineas, clave = (l) => l.card_id, busca = cartaDeLinea) {
  const porCarta = new Map()
  for (const l of ls) {
    const v = valorDeLinea(l, precioDe(l))
    if (!v) continue
    const unidad = v / (Number(l.cantidad) || 1)
    const k = clave(l)
    if (unidad > (porCarta.get(k)?.valor || 0)) porCarta.set(k, { valor: unidad, linea: l })
  }
  return [...porCarta.entries()]
    .sort((a, b) => b[1].valor - a[1].valor)
    .slice(0, cuantas)
    .map(([k, v]) => ({ carta: busca(v.linea), id: v.linea.card_id, clave: k, valor: v.valor }))
}

function repartoPor(saca, ls = lineas, clave = (l) => l.card_id, busca = cartaDeLinea) {
  const cuenta = new Map()
  const vistas = new Map()
  for (const l of ls) if (!vistas.has(clave(l))) vistas.set(clave(l), l)
  for (const l of vistas.values()) {
    const k = saca(busca(l))
    if (!k) continue
    cuenta.set(k, (cuenta.get(k) || 0) + 1)
  }
  return [...cuenta.entries()].sort((a, b) => b[1] - a[1])
}

function barrasHtml(filas) {
  if (!filas.length) return ''
  const mayor = filas[0][1]
  return `<ul class="mc-reparto">${filas
    .map(
      ([nombre, n]) => `<li>
        <span class="mc-reparto-nombre">${escapeHtml(nombre)}</span>
        <span class="mc-barra" aria-hidden="true"><i style="--ancho:${Math.round((n / mayor) * 100)}%"></i></span>
        <span class="mc-reparto-n">${n}</span>
      </li>`
    )
    .join('')}</ul>`
}

function filaDeCartaHtml(c, derecha) {
  const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
  return `<li class="mc-fila-carta">
    <a href="${c ? escapeHtml(rutaDeCarta(c)) : '#'}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''}>
      <span class="mc-fila-foto">${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}</span>
      <span class="mc-fila-nombre">${escapeHtml(nombreDe(c))}<small>${escapeHtml(nombreDeSet(c?.tcg_sets))}</small></span>
    </a>
    <span class="mc-fila-dato">${derecha}</span>
  </li>`
}

function pTodo() {
  return lineasTodo.length
    ? [lineasTodo, datos.claveDeLineaEnMercado, cartaDeLineaTodo]
    : [lineas, (l) => l.card_id, cartaDeLinea]
}

const conMiles = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' })
const eurosConMiles = (v) => conMiles.format(Number(v) || 0)

function fichasDeCartera() {
  const r = resumenHero
  if (!r) return ''
  const n = (v) => Number(v || 0).toLocaleString('es-ES', { useGrouping: 'always' })
  return `<p class="mc-cartera-sub" aria-label="Tu colección en cifras"><span><b>${n(r.copias)}</b> ${r.copias === 1 ? 'carta' : 'cartas'}</span><span><b>${n(r.distintas)}</b> ${r.distintas === 1 ? 'distinta' : 'distintas'}</span><span><b>${n(r.sets)}</b> ${r.sets === 1 ? 'expansión' : 'expansiones'}</span></p>`
}

let repartoVersion = 0
// Lo que valen tus productos, cuando el Panel ya lo sabe (1205).
let productosDelPanel = 0
let leyendaDeProductos = ''
export function repartoDeValor(cartasValor, productos) {
  const c = Math.max(0, Number(cartasValor) || 0)
  const p = Math.max(0, Number(productos?.total) || 0)
  const total = c + p
  const pct = (x) => (total > 0 ? Math.round((x / total) * 100) : 0)
  return { total, cartas: c, productos: p, pctCartas: pct(c), pctProductos: total > 0 ? 100 - pct(c) : 0 }
}
export function leyendaDeProductosHtml(r, unidades = 0, sinPrecio = 0) {
  const e = (x) => escapeHtml(eurosConMiles(x))
  const cuantos = `${unidades} ${unidades === 1 ? 'producto' : 'productos'}${sinPrecio ? `, ${sinPrecio} sin precio` : ''}`
  return `<div class="mc-reparto-leyenda">
    <span class="mc-reparto-dato"><i class="mc-reparto-punto mc-reparto-cartas" aria-hidden="true"></i>Cartas <b>${e(r.cartas)}</b></span>
    <button type="button" class="mc-reparto-dato mc-reparto-ir" data-ir-a="productos" aria-label="Productos: ${e(r.productos)} (${escapeHtml(cuantos)}). Ver tus productos"><i class="mc-reparto-punto mc-reparto-productos" aria-hidden="true"></i>Productos <b>${e(r.productos)}</b><span aria-hidden="true">›</span></button>
  </div>`
}
function ponerLeyendaDeProductos() {
  document.querySelectorAll('#mcValorCaja .mc-reparto-leyenda').forEach((x) => x.remove())
  const fuera = $('mcCarteraReparto')
  fuera?.classList.add('hidden')
  if (!leyendaDeProductos) return
  const lienzo = document.querySelector('#mcCarteraGrafica .mc-valor-lienzo')
  if (lienzo) {
    lienzo.insertAdjacentHTML('beforeend', leyendaDeProductos)
    lienzo.querySelector('.mc-reparto-leyenda')?.addEventListener('pointerdown', (e) => e.stopPropagation())
  } else if (fuera && !$('mcCarteraGrafica')?.hasAttribute('aria-busy')) {
    fuera.innerHTML = leyendaDeProductos
    fuera.classList.remove('hidden')
  }
}
async function pintarRepartoProductos() {
  const mia = ++repartoVersion
  let v = null
  try {
    v = await (await import('./productos-valor.js')).valorParaElPanel(sesion?.user?.id)
  } catch { v = null }
  if (mia !== repartoVersion || !$('mcValorCaja')) return
  productosDelPanel = v?.unidades ? Number(v.total) || 0 : 0
  if (!v?.unidades) {
    leyendaDeProductos = ''
    return ponerLeyendaDeProductos()
  }
  const r = repartoDeValor(valorDeAhora(), v)
  const cifra = document.querySelector('#mcValorCaja .mc-cartera-cifra')
  if (cifra) {
    cifra.textContent = eurosConMiles(r.total)
    import('./contar.js').then(({ contarCifra }) => contarCifra(cifra, 'valor', r.total, eurosConMiles)).catch(() => {})
  }
  leyendaDeProductos = leyendaDeProductosHtml(r, v.unidades, v.sinPrecio)
  ponerLeyendaDeProductos()
}

let historico = null
const ctxPanel = {
  get escanerDelMovil() {
    return escanerDelMovil
  },
  get panelFiable() {
    return panelFiable
  },
  get esMia() {
    return esMia
  },
  set esMia(x) {
    esMia = x
  },
  get eurosConMiles() {
    return eurosConMiles
  },
  set eurosConMiles(x) {
    eurosConMiles = x
  },
  get sesion() {
    return sesion
  },
  set sesion(x) {
    sesion = x
  },
  get nombreDe() {
    return nombreDe
  },
  set nombreDe(x) {
    nombreDe = x
  },
  get lineasTodo() {
    return lineasTodo
  },
  set lineasTodo(x) {
    lineasTodo = x
  },
  get lineas() {
    return lineas
  },
  set lineas(x) {
    lineas = x
  },
  get precioDe() {
    return precioDe
  },
  set precioDe(x) {
    precioDe = x
  },
  get cartaDeLineaTodo() {
    return cartaDeLineaTodo
  },
  set cartaDeLineaTodo(x) {
    cartaDeLineaTodo = x
  },
  get cartaDeLinea() {
    return cartaDeLinea
  },
  set cartaDeLinea(x) {
    cartaDeLinea = x
  },
  get mercado() {
    return mercado
  },
  set mercado(x) {
    mercado = x
  },
  get loQueDoy() {
    return loQueDoy
  },
  set loQueDoy(x) {
    loQueDoy = x
  },
  get deseos() {
    return deseos
  },
  set deseos(x) {
    deseos = x
    refrescarCorazones()
  },
  get modoCatalogo() {
    return modoCatalogo
  },
  get modoTienda() {
    return modoTienda
  },
  set modoCatalogo(x) {
    modoCatalogo = x
  },
  get cartas() {
    return cartas
  },
  set cartas(x) {
    cartas = x
  },
  get esqueletoDeSets() {
    return esqueletoDeSets
  },
  set esqueletoDeSets(x) {
    esqueletoDeSets = x
  },
  get pestania() {
    return pestania
  },
  set pestania(x) {
    pestania = x
  },
  get carpetasLista() {
    return carpetasLista
  },
  set carpetasLista(x) {
    carpetasLista = x
  },
  get carpetas() {
    return carpetas
  },
  set carpetas(x) {
    carpetas = x
  },
  get carpetasResumen() {
    return carpetasResumen
  },
  set carpetasResumen(x) {
    carpetasResumen = x
  },
  get todosLosSets() {
    return todosLosSets
  },
  set todosLosSets(x) {
    todosLosSets = x
  },
  get historico() {
    return historico
  },
  set historico(x) {
    historico = x
  },
  get resumenHero() {
    return resumenHero
  },
  set resumenHero(x) {
    resumenHero = x
  },
  get dueno() {
    return dueno
  },
  set dueno(x) {
    dueno = x
  },
  pTodo,
  repetidas,
  masValiosas,
  repartoPor,
  valorDeAhora,
  fichasDeCartera,
  pintarRepartoProductos,
  ponerLeyendaDeProductos,
  barrasHtml,
  filaDeCartaHtml,
  tarjetaDeSet,
  filaDeSetHtml,
  cargarSetsDeTodos,
  cuantasPorSet,
  totalDe,
  cargarValoresDeSets,
  guardarPanel,
  // Para volver al Panel desde sus vistas (1171).
  cambiarPestania: (...a) => cambiarPestania(...a),
  // Añadidas apunta lo pagado a mano (1172) y lo deja en memoria.
  cambiarLinea: (...a) => cambiarLinea(...a),
}
let panelMod = null
const panel = () =>
  panelMod ? Promise.resolve(panelMod) : import('./mi-coleccion/panel.js').then((m) => { m.montar(ctxPanel); panelMod = m; return m })
function pintarResumenPanel(...a) {
  return panelMod ? panelMod.pintarResumenPanel(...a) : panel().then((m) => m.pintarResumenPanel(...a))
}
function pintarVistazos(...a) {
  return panelMod ? panelMod.pintarVistazos(...a) : panel().then((m) => m.pintarVistazos(...a))
}
function pintarCambioDelMes(...a) {
  // Sin cuenta (1328) no hay histórico: ni se baja el Panel.
  if (sesion?.local) return Promise.resolve()
  return panelMod ? panelMod.pintarCambioDelMes(...a) : panel().then((m) => m.pintarCambioDelMes(...a))
}
function pintarValorEnElTiempo(...a) {
  if (sesion?.local) return Promise.resolve()
  return panelMod ? panelMod.pintarValorEnElTiempo(...a) : panel().then((m) => m.pintarValorEnElTiempo(...a))
}

let cartaAbierta = null

// El resumen de tu copia (645): las chapas, cuántas y cuánto vale.
function pintarResumenDeCopia(l, precio) {
  const chapas = $('mcEdCopiaChapas')
  const vale = $('mcEdCopiaVale')
  if (!chapas || !vale) return
  chapas.innerHTML = chipsDe(l)
  const n = Number(l.cantidad) || 0
  const total = valorDeLinea(l, precio)
  const pagado = Number(l.precio_compra)
  const partes = [`${n} ${n === 1 ? 'copia' : 'copias'}`]
  if (total) partes.push(`${n === 1 ? 'vale' : 'valen'} <b>${euros(total)}</b>${notaDelValor(l, precio)}`)
  if (Number.isFinite(pagado) && pagado > 0) partes.push(`pagaste ${euros(pagado)}`)
  if (l.notas) partes.push('con nota')
  vale.innerHTML = partes.join(' · ')
}

function chipsDe(l) {
  const chips = [idiomaDe(l.idioma).id.toUpperCase()]
  if (l.variante !== 'normal') chips.push(varianteDe(l.variante).nombre)
  // El estado con su color de Cardmarket (1249); con gradeo no aplica.
  let base = `<span class="mc-chip">${escapeHtml(chips[0])}</span>${l.gradeo ? '' : chapaDeEstadoHtml(estadoDe(l.estado).id)}${chips.slice(1).map((c) => `<span class="mc-chip">${escapeHtml(c)}</span>`).join('')}`
  if (l.gradeo) {
    const casa = leerGradeo(l.gradeo).casa
    base += `<span class="mc-chip mc-chip-gradeo"${casa && casa !== OTRA ? ` data-casa="${escapeHtml(casa)}"` : ''}>${escapeHtml(l.gradeo)}</span>`
  }
  const doy = Number(l.cambio) || 0
  return base + (doy > 0 ? `<span class="mc-chip mc-chip-cambio">${icons.refreshCw(11)}doy ${doy}</span>` : '')
}

function notaDelValor(l, precio) {
  const { origen, gradeada } = deDondeSaleElValor(l, precio)
  if (origen === 'manual') return ' (tu valor)'
  if (origen === 'gradeada') return ` (precio ${escapeHtml(gradeada.casa)} ${escapeHtml(gradeada.nota)}${gradeada.origen === 'ebay' ? ', ventas en eBay' : ''})`
  if (origen === 'sin-gradear') return ` <span class="mc-nota-precio" title="No hay precio de ${escapeHtml(l.gradeo)} para esta carta: se enseña el de la carta sin gradear. Puedes poner el tuyo en «Tu valor».">sin gradear</span>`
  return ''
}

function notaDePrecio(l, precio) {
  if (!precio?.prestado || (l && typeof l.valor_manual === 'number' && l.valor_manual > 0)) return ''
  return ' <span class="mc-nota-precio" title="Cardmarket no publica precio del reverso holográfico de esta carta. Se enseña el de la versión normal, que es el mínimo que vale.">de la normal</span>'
}

function lineaHtml(l) {
  const c = cartas.get(l.card_id) || cartaDeLineaTodo(l)
  const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
  const variante = l.variante !== 'normal' ? varianteDe(l.variante).nombre : ''
  const brillo = c ? familiaDeBrillo(rarezaCrudaDeCarta(c)) : null
  const etiqueta = `${nombreDe(c)}${nombreDeSet(c?.tcg_sets) ? `, ${nombreDeSet(c.tcg_sets)}` : ''}${
    variante ? `, ${variante}` : ''
  }${l.cantidad > 1 ? `, ${l.cantidad} copias` : ''}`
  const sel = marcadasAhora()
  const marcando = sel && marcarEnAhora() === 'cartas'
  const puesta = marcando && sel.has(l.id)
  return `
    <article class="mc-carta${puesta ? ' marcada' : ''}" data-linea="${escapeHtml(l.id)}">
      <button type="button" class="mc-carta-foto carta-scan-holo"${
        brillo ? ` data-brillo="${brillo}"` : ''
      } data-ficha aria-label="${escapeHtml(etiqueta)}"${marcando ? ` aria-pressed="${puesta ? 'true' : 'false'}"` : ''}>
        ${
          `<span class="mc-carta-sinfoto">${escapeHtml(nombreDe(c))}${
            c?.local_id ? `<small>${escapeHtml(c.local_id)}</small>` : ''
          }</span>` +
          (escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : '')
        }
        ${veloDeVariante(l.variante)}
        ${l.cantidad > 1 ? `<span class="mc-cantidad">×${l.cantidad}</span>` : ''}
        ${varianteDe(l.variante).id === 'normal' ? '' : chapaDeVarianteHtml(l.variante)}
        <span class="mc-sel-marca" aria-hidden="true"></span>
      </button>
    </article>`
}

const filtros = filtrosVacios()
const GRUPOS = GRUPOS_FILTRO
const ordenDeCartas = ordenYSentido('cartas', 'valor', ORDENES_COLECCION.map((o) => o.id))
let ordenElegido = ordenDeCartas.orden
let sentidoElegido = ordenDeCartas.sentido || sentidoNatural(ordenElegido)

const AYUDAS = {
  categoriaEs, tipoEs, rarezaEs, entrenadorEs, varianteDe, estadoDe,
  carta: (l) => cartas.get(l.card_id),
  nombre: (c) => nombreDe(c),
  valor: (l) => valorDeLinea(l, precioDe(l)) || 0,
  rango: rangoDeRareza,
  porNumero,
}

function valoresDeGrupo(g) {
  const vistos = new Set()
  for (const l of lineas) for (const v of g.de(l, cartas.get(l.card_id), AYUDAS)) if (v) vistos.add(v)
  return [...vistos].sort((a, b) => a.localeCompare(b, 'es'))
}

function pintarHojaOrden() {
  const lista = $('mcOrdenLista')
  if (!lista) return
  lista.innerHTML = ORDENES_COLECCION.map((o) => {
    const elegido = o.id === ordenElegido
    return `<li><button type="button" class="mc-orden-opcion${elegido ? ' elegido' : ''}" data-orden="${escapeHtml(o.id)}" aria-current="${elegido ? 'true' : 'false'}">
      <span class="mc-orden-icono" aria-hidden="true">${icons[o.icono] ? icons[o.icono](18) : ''}</span>
      <span class="mc-orden-nombre">${escapeHtml(o.nombre)}</span>
      <span class="mc-orden-marca" aria-hidden="true">${elegido ? icons.checkCircle(18) : ''}</span>
    </button></li>`
  }).join('')
  for (const b of $('mcHojaOrden').querySelectorAll('[data-sentido]')) {
    const puesto = b.dataset.sentido === sentidoElegido
    b.classList.toggle('elegido', puesto)
    b.setAttribute('aria-checked', puesto ? 'true' : 'false')
  }
  const rotulo = $('mcOrdenRotulo')
  if (rotulo) rotulo.textContent = ORDENES_COLECCION.find((o) => o.id === ordenElegido)?.nombre || 'Ordenar'
  const flecha = $('mcOrdenFlecha')
  if (flecha) flecha.innerHTML = FLECHA[sentidoElegido === 'desc' ? 'desc' : 'asc']
}

function pintarGruposDeChips() {
  const cuerpo = $('mcFiltrosCuerpo')
  if (!cuerpo) return
  meterEnLaHoja(cuerpo, GRUPOS.map(grupoDeChipsHtml).join(''))
}

function grupoDeChipsHtml(g) {
  {
    const valores = valoresDeGrupo(g)
    if (valores.length < 2) return ''
    const clave = claveEnLaHoja(g.id)
    if (EN_FILAS.has(clave)) {
      const cuantas = (v) => lineas.filter((l) => g.de(l, cartas.get(l.card_id), AYUDAS).includes(v)).length
      const lista = clave === 'rareza' ? [...valores].sort((a, b) => (rangoDeRareza(a) ?? 999) - (rangoDeRareza(b) ?? 999) || a.localeCompare(b, 'es')) : valores
      return `<div class="mc-grupo-filtro" data-hoja="${clave}"><h3>${escapeHtml(tituloEnLaHoja(g.id, g.nombre))}</h3><div class="mc-chips-filtro mc-seg-lista">${lista
        .map((v) => {
          const puesto = filtros[g.id].has(v)
          return filaDeOpcionHtml({ dibujo: dibujoDeOpcion(clave, v), nombre: v, cuenta: cuantas(v), puesto, atributos: `data-grupo="${g.id}" data-valor="${escapeHtml(v)}" aria-pressed="${puesto ? 'true' : 'false'}"` })
        })
        .join('')}</div></div>`
    }
    if (g.id === 'energia') {
      return `<div class="mc-grupo-filtro" data-hoja="energia"><h3>${tituloEnLaHoja('energia')}</h3><div class="mc-chips-filtro mc-chips-energia">${valores
        .map((v) => {
          const puesto = filtros[g.id].has(v)
          return `<button type="button" class="chip-filtro chip-energia-nombre${puesto ? ' activa' : ''}" data-grupo="${g.id}" data-valor="${escapeHtml(v)}" aria-pressed="${puesto ? 'true' : 'false'}">${simboloDeTipoHtml(v, { tam: 22 })}${escapeHtml(v)}</button>`
        })
        .join('')}</div></div>`
    }
    return `<div class="mc-grupo-filtro" data-hoja="${claveEnLaHoja(g.id)}"><h3>${escapeHtml(tituloEnLaHoja(g.id, g.nombre))}</h3><div class="mc-chips-filtro">${valores
      .map((v) => {
        const puesto = filtros[g.id].has(v)
        const marca = g.id === 'rareza' ? marcaDeRarezaHtml(v, { familia: true }) : g.id === 'energia' ? simboloDeTipoHtml(v) : ''
        return `<button type="button" class="chip-filtro${puesto ? ' activa' : ''}" data-grupo="${g.id}" data-valor="${escapeHtml(v)}" aria-pressed="${puesto ? 'true' : 'false'}">${marca}${escapeHtml(v)}</button>`
      })
      .join('')}</div></div>`
  }
}

function cuantosFiltros() {
  return GRUPOS.reduce((n, g) => n + filtros[g.id].size, 0) +
    ($('mcFiltroSet')?.value ? 1 : 0) + ($('mcFiltroIdioma')?.value ? 1 : 0) +
    (rangoDePrecio().puesto ? 1 : 0)
}

function rangoDePrecio() {
  const leer = (id) => { const v = String($(id)?.value ?? '').replace(',', '.').trim(); const n = Number(v); return v !== '' && Number.isFinite(n) && n >= 0 ? n : null }
  let desde = leer('mcFiltroPrecioDesde'), hasta = leer('mcFiltroPrecioHasta')
  if (desde !== null && hasta !== null && desde > hasta) [desde, hasta] = [hasta, desde]
  return { desde, hasta, puesto: desde !== null || hasta !== null }
}
function topeDePrecio() {
  let tope = 0
  for (const l of lineas) {
    const total = valorDeLinea(l, precioDe(l))
    if (total) tope = Math.max(tope, total / (Number(l.cantidad) || 1))
  }
  return Math.max(10, Math.ceil(tope / 5) * 5)
}
function pintarTiradores() {
  const min = $('mcPrecioTiradorMin'), max = $('mcPrecioTiradorMax')
  if (!min || !max) return
  const tope = topeDePrecio()
  const { desde, hasta } = rangoDePrecio()
  for (const t of [min, max]) t.max = String(tope)
  min.value = String(Math.min(desde ?? 0, tope))
  max.value = String(Math.min(hasta ?? tope, tope))
  const caja = $('mcRangoDoble')
  caja?.style.setProperty('--desde', `${(Number(min.value) / tope) * 100}%`)
  caja?.style.setProperty('--hasta', `${(Number(max.value) / tope) * 100}%`)
  for (const b of document.querySelectorAll('#mcPrecioAtajos [data-precio-atajo]')) {
    const [d, h] = b.dataset.precioAtajo.split('-').map((x) => (x === '' ? null : Number(x)))
    b.setAttribute('aria-pressed', d === desde && h === hasta ? 'true' : 'false')
  }
}
function moverTirador(cual) {
  const min = $('mcPrecioTiradorMin'), max = $('mcPrecioTiradorMax')
  const tope = Number(max.max)
  let a = Number(min.value), b = Number(max.value)
  // Los tiradores no se cruzan: el que se mueve empuja hasta el otro.
  if (a > b) { if (cual === 'min') a = b; else b = a }
  $('mcFiltroPrecioDesde').value = a > 0 ? String(a) : ''
  $('mcFiltroPrecioHasta').value = b < tope ? String(b) : ''
  pintarTiradores()
  pintarCartas()
  pintarCuentaDeFiltros()
}
function pasaElPrecio(l, rango) {
  if (!rango.puesto) return true
  const total = valorDeLinea(l, precioDe(l))
  if (!total) return false
  const copia = total / (Number(l.cantidad) || 1)
  return (rango.desde === null || copia >= rango.desde) && (rango.hasta === null || copia <= rango.hasta)
}

function rotularVer(id, n, { mas = false } = {}) {
  const b = $(id)
  if (!b) return
  b.textContent = n === 0 ? 'Ninguna carta: afloja algún filtro' : `Ver ${n.toLocaleString('es-ES', { useGrouping: 'always' })}${mas ? '+' : ''} ${n === 1 ? 'carta' : 'cartas'}`
}

function limpiarFiltros() {
  for (const g of GRUPOS) filtros[g.id].clear()
  $('mcFiltroSet').value = ''
  pintarColumnaSets()
  $('mcFiltroIdioma').value = ''
  if ($('mcFiltroPrecioDesde')) $('mcFiltroPrecioDesde').value = ''
  if ($('mcFiltroPrecioHasta')) $('mcFiltroPrecioHasta').value = ''
  pintarTiradores()
  pintarGruposDeChips()
  pintarCartas()
  pintarCuentaDeFiltros()
}

function pintarCuentaDeFiltros() {
  const chapa = $('mcFiltrosCuenta')
  if (!chapa) return
  const n = cuantosFiltros()
  chapa.textContent = n ? String(n) : ''
  chapa.classList.toggle('hidden', n === 0)
  $('mcFiltrosQuitar')?.classList.toggle('hidden', n === 0 && !$('mcBuscar')?.value)
  filaDeCartas?.actualizar({ conPreparar: true })
}

// La colección de otra persona frente a la tuya (1687).
let frente = null
async function montarFrenteDeOtro() {
  if (frente) return frente.pintar()
  if (!coleccionAjena() || !sesion || sesion.local || modoTienda) return
  try {
    const [m, mias] = await Promise.all([import('./mi-coleccion/frente-ui.js'), datos.lineasDeTodo(sesion.user.id)])
    if (mias.length) frente = m.montarFrente({ antesDe: $('mcCartas'), suyas: () => lineas, mias, alCambiar: pintarCartas })
  } catch { /* sin comparar, la lista de siempre */ }
}

function lineasFiltradas() {
  const texto = normalizeSearch($('mcBuscar').value)
  const set = $('mcFiltroSet').value
  const idioma = $('mcFiltroIdioma').value
  const rango = rangoDePrecio()
  const filtradas = lineas.filter((l) => {
    const c = cartas.get(l.card_id)
    if (set && c?.set_id !== set) return false
    if (idioma && l.idioma !== idioma) return false
    if (!pasaElPrecio(l, rango)) return false
    if (texto && !casaConLoEscrito(c, texto)) return false
    if (frente && !frente.deja(l)) return false
    return pasaLosFiltros(l, c, filtros, AYUDAS)
  })
  return ordenarLineas(filtradas, ordenElegido, sentidoElegido, AYUDAS)
}

function escalonarLlegada(caja) {
  if (!caja || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const cartas = [...caja.querySelectorAll('.mc-bolsillo, .mc-rejilla-celda, .mc-carta')].slice(0, 24)
  cartas.forEach((c, i) => { c.style.setProperty('--i', String(i)); c.classList.add('llega') })
  setTimeout(() => cartas.forEach((c) => { c.classList.remove('llega'); c.style.removeProperty('--i') }), 24 * 45 + 400)
}

let columnaFiltros = null
let cartasPendientes = false

function pintarCartas() {
  cartasPendientes = false
  // La forma de la rejilla (1525) se va con la primera pintada de verdad.
  document.documentElement.classList.remove('mc-ver-cartas')
  if (columnaFiltros?.enColumna()) pintarGruposDeChips()
  const lista = lineasFiltradas()
  const primeraVez = !$('mcCartas').querySelector('.mc-carta[data-linea]')
  // Sin tirar (1525): las casillas que no cambian (y sus fotos) se quedan.
  ponerHtml($('mcCartas'), lista.map(lineaHtml).join(''))
  if (primeraVez) escalonarLlegada($('mcCartas'))
  $('mcCartasVacio').classList.toggle('hidden', lineas.length > 0)
  $('mcFiltros').classList.toggle('hidden', !lineas.length)
  $('mcSinResultados').classList.toggle('hidden', !lineas.length || lista.length > 0)
  pintarCuantas(lista.length)
  rotularVer('mcFiltrosVer', lista.length)
  ponerArrastrables()
}

const conMenuAlLado = () => document.documentElement.classList.contains('mc-menu-al-lado')
function ponerArrastrables() {
  if (!conMenuAlLado()) return
  for (const a of $('mcCartas').querySelectorAll('.mc-carta[data-linea]')) a.draggable = true
}

let arrastreEnganchado = false
async function montarAlbumesLaterales() {
  if (!conMenuAlLado() || !esMia) return
  const boton = document.querySelector('#mcMenu [data-pestania="album"]')
  if (!boton) return
  if (!carpetas) {
    try { carpetas = await import('./mi-coleccion/carpetas.js') } catch { return }
  }
  const lista = await carpetas.listarCarpetas().catch(() => null)
  if (!lista) return
  carpetasLista = lista
  carpetasResumen = await carpetas.resumenDeCarpetas().catch(() => carpetasResumen)
  let caja = $('mcLatAlbumes')
  if (!caja) {
    caja = document.createElement('div')
    caja.id = 'mcLatAlbumes'
    $('mcMenu').after(caja)
  }
  caja.innerHTML = albumesHtml(albumesDeLaLateral(carpetas.arbolDeCarpetas(carpetasLista), carpetasResumen))
  ponerArrastrables()
  if (arrastreEnganchado) return
  arrastreEnganchado = true
  engancharArrastre({
    rejilla: $('mcCartas'),
    caja,
    avisar: showToast,
    meter: async (carpeta, linea) => {
      await carpetas.meterEnCarpeta(carpeta, linea)
      // La cuenta del álbum, al día: se repinta desde la base.
      void montarAlbumesLaterales()
      return carpetasLista.find((c) => c.id === carpeta)?.nombre || 'el álbum'
    },
    abrir: (carpeta) => {
      carpetaAbierta = carpeta
      cambiarPestania('carpetas')
    },
  })
}

function pintarCuantas(cuantas) {
  const caja = $('mcCuantas')
  if (!caja) return
  const total = lineas.length
  caja.textContent = !total
    ? ''
    : cuantas === total
      ? `${total.toLocaleString('es-ES', { useGrouping: 'always' })} ${total === 1 ? 'carta' : 'cartas'}`
      : `${cuantas.toLocaleString('es-ES', { useGrouping: 'always' })} de ${total.toLocaleString('es-ES', { useGrouping: 'always' })}`
}

function pintarFiltros() {
  const sets = new Map()
  for (const l of lineas) {
    const c = cartas.get(l.card_id)
    if (c?.set_id) sets.set(c.set_id, nombreDeSet(c.tcg_sets) || c.set_id)
  }
  const actual = $('mcFiltroSet').value
  $('mcFiltroSet').innerHTML = '<option value="">Todas las colecciones</option>' + [...sets].sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([id, n]) => `<option value="${escapeHtml(id)}"${id === actual ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('')
  pintarColumnaSets()
  filaDeCartas?.actualizar({ conPreparar: true })
}

function pintarColumnaSets() {
  const caja = $('mcColumnaSets')
  if (!caja) return
  const cuantas = new Map()
  for (const l of lineas) {
    const c = cartas.get(l.card_id)
    if (!c?.set_id) continue
    const ya = cuantas.get(c.set_id) || { nombre: nombreDeSet(c.tcg_sets) || c.set_id, n: 0 }
    ya.n += Number(l.cantidad) || 1
    cuantas.set(c.set_id, ya)
  }
  const actual = $('mcFiltroSet').value
  const fila = (id, nombre, n) => `<button type="button" class="mc-columna-set" data-columna-set="${escapeHtml(id)}" aria-pressed="${id === actual ? 'true' : 'false'}"><span>${escapeHtml(nombre)}</span>${n == null ? '' : `<b>${n.toLocaleString('es-ES', { useGrouping: 'always' })}</b>`}</button>`
  caja.innerHTML = fila('', 'Todas', null) + [...cuantas].sort((a, b) => b[1].n - a[1].n || a[1].nombre.localeCompare(b[1].nombre, 'es')).map(([id, x]) => fila(id, x.nombre, x.n)).join('')
}

let vecindario = null // { modo: 'linea' | 'carta', ids: [], i }

const llaveDeVecino = (carta, variante) => (variante ? `${carta}|${variante}` : carta)
function fijarVecindario(zona, selector, atributo, actual, variante = null) {
  const ids = [...($(zona)?.querySelectorAll(selector) || [])]
    .map((x) => (atributo === 'carta' && x.dataset.carta ? llaveDeVecino(x.dataset.carta, x.dataset.variante) : x.dataset[atributo]))
    .filter(Boolean)
  const i = ids.indexOf(atributo === 'carta' ? llaveDeVecino(actual, variante) : actual)
  vecindario = i < 0 ? null : { modo: atributo === 'linea' ? 'linea' : 'carta', ids, i }
}

async function abrirVecino(paso) {
  if (!vecindario) return
  const i = vecindario.i + paso
  if (i < 0 || i >= vecindario.ids.length) return
  await cerrarGuardadoPendiente()
  vecindario.i = i
  const id = vecindario.ids[i]
  if (vecindario.modo === 'linea') {
    const l = lineas.find((x) => x.id === id)
    if (l) abrirEditor(l)
    return
  }
  const [carta, variante] = id.split('|')
  abrirCarta(carta, null, variante || null)
}

function pintarPasosDeLaFicha() {
  const pasos = $('mcEdPasos')
  if (!pasos) return
  pasos.hidden = !vecindario || vecindario.ids.length < 2
  if (!vecindario) return
  $('mcEdSitio').textContent = `${vecindario.i + 1} de ${vecindario.ids.length}`
  $('mcEdAnterior').disabled = vecindario.i === 0
  $('mcEdSiguiente').disabled = vecindario.i >= vecindario.ids.length - 1
}

function abrirCarta(cardId, carta = null, variante = null) {
  // Para «Lo último que has visto» de /buscar (1504).
  apuntarVisto({ tipo: 'carta', id: cardId })
  const miaDeTodo = lineasTodo.find((x) => x.card_id === cardId) || null
  const encontrada = carta
    || cartas.get(cardId)
    || album.cartas?.find((x) => x.id === cardId)
    || cartasDeLaEspecieAhora().find((x) => x.id === cardId)
    || ultimaBusqueda.find((x) => x.id === cardId)
    || (miaDeTodo ? cartaDeLineaTodo(miaDeTodo) : null)
  if (encontrada && !cartas.has(cardId) && (!encontrada.market || encontrada.market === mercado)) cartas.set(cardId, encontrada)
  const mia = variante
    ? lineas.find((x) => x.card_id === cardId && (x.variante || 'normal') === variante)
    : lineas.find((x) => x.card_id === cardId) || miaDeTodo
  if (mia) return abrirEditor(mia)
  abrirEditor({ id: null, card_id: cardId, cantidad: 0, idioma: idiomaDeLaVista(), estado: ESTADO_POR_DEFECTO, variante: variante || varianteDeCarta(encontrada), versionPuesta: variante })
}

let versionDeLaFicha = null

function pintarFotoDeFicha(c, l) {
  const escaneo = atributosDeEscaneo(escaneoDeVersion(c, l?.variante, 'high'))
  const brillo = c ? familiaDeBrillo(rarezaCrudaDeCarta(c)) : null
  $('mcEdFoto').innerHTML = escaneo
    ? `<span class="carta-scan-holo"${brillo ? ` data-brillo="${brillo}"` : ''}${varianteDe(l?.variante).id === 'reverse' ? ' data-impresion="reverse"' : ''}><img ${escaneo} alt="" width="600" height="825" decoding="async" loading="eager" fetchpriority="high" /></span>`
    : ''
  const fondo = $('mcEdFondo')
  const foto = $('mcEdFoto').querySelector('img')
  if (fondo) {
    fondo.style.backgroundImage = ''
    const poner = () => {
      const src = foto.currentSrc || foto.src
      fondo.style.backgroundImage = urlParaCss(src) ? `url("${urlParaCss(src)}")` : ''
    }
    if (foto?.complete && foto.naturalWidth) poner()
    else foto?.addEventListener('load', poner, { once: true })
  }
  const caja = $('mcEdFoto').querySelector('.carta-scan-holo')
  if (caja) import('./carta-holo.js').then(({ montarHolo }) => montarHolo(caja)).catch(() => {})
}

function escaneoDeVersion(c, variante, calidad = 'low') {
  const propia = c && variante ? versionDeVariante(c, variante)?.imagen : null
  const cadena = cadenaDeEscaneo(c, null, calidad)
  return propia ? [propia, ...cadena.filter((u) => u !== propia)] : cadena
}

let alLado = null
if (window.matchMedia?.('(min-width: 1360px) and (pointer: fine)').matches) import('./mi-coleccion/carta-al-lado.js').then((m) => m.preparar().then(() => { alLado = m })).catch(() => {})

function abrirEditor(l) {
  const c = cartas.get(l.card_id) || cartaDeLineaTodo(l)
  const d = $('mcEditor')
  const tuya = Boolean(l.id)
  const seguirAbierto = d.open && cartaAbierta === l.card_id && !$('mcEdCopiaBloque')?.classList.contains('hidden')
  if (!seguirAbierto) {
    $('mcEdCopiaBloque')?.classList.add('hidden')
    $('mcEdCopiaCampos')?.classList.add('hidden')
    $('mcEdEditar')?.setAttribute('aria-expanded', 'false')
    const rotuloEditar = $('mcEdEditar')?.querySelector('span')
    if (rotuloEditar) rotuloEditar.textContent = 'Editar'
  }
  pintarAccionesDeFicha(l)
  $('mcEdEntrarBloque')?.classList.toggle('hidden', Boolean(sesion))
  const entrar = $('mcEdEntrar')
  if (entrar && !sesion) entrar.href = `/auth.html?volver=${encodeURIComponent(location.pathname + location.search)}`
  pintarFotoDeFicha(c, l)
  $('mcEditorTitulo').textContent = nombreDe(c)
  const suSet = setDeCarta(c)
  $('mcEdSet').innerHTML = c
    ? `<a href="${escapeHtml(direccionDeSet(c))}">${simboloDeSetHtml(suSet)}${escapeHtml(nombreDeSet(suSet) || c.set_id || '')}</a>${c.local_id ? ` · ${escapeHtml(c.local_id)}` : ''}`
    : escapeHtml(l.card_id)
  $('mcEdChapas').innerHTML = chipsDe(l)
  $('mcEdChapas').classList.toggle('hidden', tuya || !l.user_id)
  $('mcEdTabla').innerHTML = tablaDeCarta(c, l.variante)
  void completarDatosDeFicha(c, l)
  pintarCameosDeLaFicha(c)
  pintarAlbumesDeLaFicha(c, l)
  pintarQuienLaTiene(l.card_id)
  const mercadoDeFicha = c?.market || l.market || (vista === 'ja' ? 'JP' : 'WEST')
  $('mcEdIdioma').innerHTML = opciones(idiomasParaEditar(l.idioma, null, mercadoDeFicha), l.idioma)
  if (mercadoDeFicha === 'JP' && c?.set_id) {
    void idiomasDeSet(c.set_id, 'JP').then((delSet) => {
      if (!delSet?.length || cartaAbierta !== l.card_id) return
      const sel = $('mcEdIdioma')
      const puesto = sel.value
      sel.innerHTML = opciones(idiomasParaEditar(puesto, delSet, 'JP'), puesto)
    })
  }
  $('mcEdEstado').innerHTML = opciones(ESTADOS, l.estado)
  $('mcEdVariante').innerHTML = opciones(variantesParaEditar(c, l.variante), l.variante)
  void completarVersionesDe(c).then((hay) => {
    if (!hay || !$('mcEditor')?.open) return
    const puesta = $('mcEdVariante').value
    $('mcEdVariante').innerHTML = opciones(variantesParaEditar(c, puesta), puesta)
    if (cartaAbierta === l.card_id) {
      pintarVersionDeFicha(l, c)
      const texto = $('mcEdMas')?.querySelector('.mc-mas-texto')
      if (texto) texto.textContent = versionDeLaFicha && tieneVarias(c) ? `Añadir ${nombreDeVariante(versionDeLaFicha)}` : A_MI_COLECCION()
    }
    if (cartaAbierta === l.card_id && ['mano', 'fundida'].includes(versionDeVariante(c, l.variante)?.origen)) {
      pintarFotoDeFicha(c, l)
      $('mcEdTabla').innerHTML = tablaDeCarta(c, l.variante)
    }
  })
  $('mcEdCantidad').value = l.cantidad
  $('mcEdCambio').value = Number(l.cambio) || 0
  pintarSeparar(l, tuya)
  pintarGradeo(l.gradeo)
  $('mcEdValor').value = l.valor_manual ?? ''
  $('mcEdCompra').value = l.precio_compra ?? ''
  $('mcEdNotas').value = l.notas || ''
  pintarNota(l.notas || '')
  const precio = pintarPrecioDeFicha(l, c, tuya)
  if (!datos.tieneCifras(precio)) void completarPrecioDeFicha(l, c, tuya)
  pintarOtrasCopias(l)
  pintarVersionDeFicha(l, c)
  if (!seguirAbierto) {
    $('mcEdCopiaCampos')?.classList.add('hidden')
    $('mcEdEditar')?.setAttribute('aria-expanded', 'false')
  }
  const historial = $('mcEdHistorial')
  if (historial) {
    historial.classList.add('hidden')
    historial.innerHTML = ''
    const esta = l.card_id
    repintarHistorialDeFicha = null
    import('./carta-historial.js')
      .then(({ montarHistorial, cargadorDeMarcas }) => (d.dataset.linea === String(l.id) || cartaAbierta === esta ? montarHistorial(historial, esta, () => idiomaDePrecioDeFicha(l, c, tuya), { marcas: cargadorDeMarcas(supabase, c?.market || l.market || 'WEST'), ...(fichaAncha() ? { alto: 104 } : {}) }) : null))
      .then((r) => { if (cartaAbierta === esta && typeof r === 'function') repintarHistorialDeFicha = r })
      .catch(() => {})
    cartaAbierta = esta
  }
  const ficha = $('mcEdFicha')
  if (c) {
    ficha.href = rutaDeCarta(c)
    ficha.hidden = false
  } else {
    ficha.hidden = true
  }
  d.dataset.linea = l.id
  versionDeLaFicha = l.id ? null : l.versionPuesta || null
  const masTexto = $('mcEdMas')?.querySelector('.mc-mas-texto')
  if (masTexto) masTexto.textContent = versionDeLaFicha && tieneVarias(c) ? `Añadir ${nombreDeVariante(versionDeLaFicha)}` : A_MI_COLECCION()
  pintarPasosDeLaFicha()
  const yaAbierta = d.open
  // En una pantalla grande, al lado de la lista (1687); si no, el pop-up.
  if (yaAbierta) alLado?.alPasar(l.card_id, versionDeLaFicha)
  else if (alLado?.cabeAlLado()) alLado.abrirAlLado(d, { pasar: (p) => void abrirVecino(p), cual: () => cartaAbierta, version: versionDeLaFicha })
  else {
    d.showModal()
    d.tabIndex = -1
    d.focus({ preventScroll: true })
  }
  if (yaAbierta) d.scrollTop = 0
}

function direccionDeSet(c) {
  const id = c?.set_id || c?.tcg_sets?.id
  if (!id) return '#'
  const p = new URLSearchParams()
  if (!modoCatalogo) p.set('ver', 'album')
  p.set('set', id)
  if ((c.market || mercado) === 'JP') p.set('catalogo', 'JP')
  return `${location.pathname}?${p}`
}

function direccionDeIlustrador(c) {
  const p = new URLSearchParams()
  p.set('ver', 'buscar')
  p.set('q', c.illustrator)
  if ((c.market || mercado) === 'JP') p.set('catalogo', 'JP')
  return `${location.pathname}?${p}`
}

const CLASES_DE_VERSION = { impresion: 'Impresión', sello: 'Sello', adicional: 'Adicional' }
function setDeCarta(c) {
  if (!c) return null
  const deEstanteria = (todosLosSets || []).find((s) => s.id === c.set_id && (s.market || mercado) === (c.market || mercado)) || null
  return deEstanteria || c.tcg_sets ? { ...(deEstanteria || {}), ...(c.tcg_sets || {}) } : null
}

const datosPedidos = new Set()
async function completarDatosDeFicha(c, l) {
  if (!c?.id || 'illustrator' in c) return
  const clave = `${c.market || mercado}|${c.id}`
  if (datosPedidos.has(clave)) return
  datosPedidos.add(clave)
  const { data, error } = await supabase.from('tcg_cards').select('illustrator,dex_ids,types,hp').eq('id', c.id).eq('market', c.market || mercado).maybeSingle()
  if (error || !data) return datosPedidos.delete(clave)
  for (const [k, v] of Object.entries(data)) if (!(k in c)) c[k] = v
  if ($('mcEditor')?.open && cartaAbierta === l.card_id) $('mcEdTabla').innerHTML = tablaDeCarta(c, l.variante)
}

function tablaDeCarta(c, variante = null) {
  if (!c) return ''
  const suya = variante ? versionDeVariante(c, variante) : null
  const aMano = suya?.origen === 'mano' ? suya : null
  const elSet = setDeCarta(c)
  const fecha = aMano?.lanzamiento || elSet?.release_date
  const fila = (icono, rotulo, valor, href = null) => {
    const dentro = `<span class="mc-fila-ico" aria-hidden="true">${icono}</span><span class="mc-fila-texto"><small>${escapeHtml(rotulo)}</small><b>${valor}</b></span>`
    return href
      ? `<a class="mc-fila mc-atrib" href="${escapeHtml(href)}">${dentro}<span class="mc-fila-flecha" aria-hidden="true">${icons.chevronRight(16)}</span></a>`
      : `<div class="mc-fila mc-atrib">${dentro}</div>`
  }
  const set = nombreDeSet(elSet) || c.set_id
  const numero = aMano?.numero || (c.local_id ? `${c.local_id}${elSet?.card_count_official ? `/${elSet.card_count_official}` : ''}` : '')
  const tipos = Array.isArray(c.types) ? c.types.filter(Boolean) : []
  const filas = [
    aMano?.salio_en ? fila(icons.cards(18), 'Salió en', escapeHtml(aMano.salio_en)) : '',
    aMano?.clase ? fila(iconoDeVersion(variante, 18), 'Versión', escapeHtml(CLASES_DE_VERSION[aMano.clase] || aMano.clase)) : '',
    c.illustrator ? fila(icons.palette(18), 'Ilustrador', escapeHtml(c.illustrator), direccionDeIlustrador(c)) : '',
    fecha ? fila(icons.calendar(18), 'Salió', escapeHtml(new Date(fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }))) : '',
    set ? fila(icons.layers(18), 'Expansión', `${escapeHtml(set)}${numero ? ` · ${escapeHtml(numero)}` : ''}`, direccionDeSet(c)) : '',
    // La rareza lleva su marca impresa (la de la esquina de la carta).
    rarezaDeCarta(c) ? fila(marcaDeCartaHtml(c) || icons.star(18), 'Rareza', escapeHtml(rarezaDeCarta(c))) : '',
    tipos.length ? fila(simboloDeTipoHtml(tipos[0], { tam: 20 }) || icons.droplet(18), 'Tipo de energía', escapeHtml(tipos.map(tipoEs).join(', '))) : '',
    c.category ? fila(icons.cards(18), 'Categoría', escapeHtml(categoriaEs(c.category))) : '',
    Array.isArray(c.dex_ids) && c.dex_ids.length === 1 ? fila(icons.hash(18), 'N.º nacional', escapeHtml(String(c.dex_ids[0]))) : '',
  ]
  return filas.filter(Boolean).join('')
}

let guardadoPendiente = null

async function cerrarGuardadoPendiente() {
  if (!guardadoPendiente) return
  clearTimeout(guardadoPendiente)
  guardadoPendiente = null
  await guardarEditor()
}

function leerEditor() {
  const num = (v) => (String(v).trim() === '' ? null : Math.max(0, Math.round(Number(String(v).replace(',', '.')) * 100) / 100))
  const cantidad = Math.max(0, Math.min(999, Math.round(Number($('mcEdCantidad').value) || 0)))
  return {
    idioma: $('mcEdIdioma').value,
    estado: $('mcEdEstado').value,
    variante: $('mcEdVariante').value,
    cantidad,
    gradeo: escribirGradeo($('mcEdGradeoCasa').value, $('mcEdGradeoCasa').value === OTRA ? $('mcEdGradeo').value : $('mcEdGradeoNota').value),
    cambio: Math.max(0, Math.min(cantidad, Math.round(Number($('mcEdCambio').value) || 0))),
    valor_manual: num($('mcEdValor').value),
    precio_compra: num($('mcEdCompra').value),
    notas: $('mcEdNotas').value.trim().slice(0, 280) || null,
  }
}

// «Separar una copia» (1599, PINGU: «si tienes dos copias, una en raw y otra en PSA,
// no te deja hacer distinción»): con 2 o más en la línea, lo de debajo cambia TODAS.
function pintarSeparar(l, tuya = true) {
  const caja = $('mcEdSeparar')
  if (!caja) return
  const n = Number(l?.cantidad) || 0
  const se = tuya && !modoTienda && n > 1
  caja.classList.toggle('hidden', !se)
  if (se) $('mcEdSepararTexto').textContent = `Esto cambia tus ${n} copias a la vez. ¿Una es distinta (gradeada, otro estado…)? `
}

async function separarCopia() {
  const d = $('mcEditor')
  const l = lineas.find((x) => x.id === d.dataset.linea) || lineasTodo.find((x) => x.id === d.dataset.linea)
  if (!l || (Number(l.cantidad) || 0) < 2) return
  await cerrarGuardadoPendiente()
  const boton = $('mcEdSepararBtn')
  if (boton) boton.disabled = true
  try {
    const r = await datos.separarUna(sesion?.user?.id, lineas.find((x) => x.id === l.id) || l)
    if (!r) return
    cambiarLinea(r.queda.id, r.queda)
    meterLineaSinMirar(r.nueva, cartas.get(r.nueva.card_id) || null)
    abrirEditor(r.nueva)
    repintar()
    showToast('Separada: ahora editas solo esta copia. Ponle su gradeo, su estado o su precio.', 'success')
  } catch (err) {
    showToast(err?.message || 'No se ha podido separar la copia.', 'error')
  } finally {
    if (boton) boton.disabled = false
  }
}

function pintarNota(texto, abierta = false) {
  const puesta = $('mcEdNotaPuesta')
  const campo = $('mcEdNotaCampo')
  const abrir = $('mcEdNotaAbrir')
  if (!puesta || !campo || !abrir) return
  campo.classList.toggle('hidden', !abierta)
  puesta.classList.toggle('hidden', abierta || !texto)
  abrir.classList.toggle('hidden', abierta || Boolean(texto))
  puesta.textContent = texto
}

async function guardarEditor({ retardo = 0 } = {}) {
  const d = $('mcEditor')
  const id = d.dataset.linea
  if (!id) return
  clearTimeout(guardadoPendiente)
  if (retardo) {
    guardadoPendiente = setTimeout(() => {
      guardadoPendiente = null
      void guardarEditor()
    }, retardo)
    return
  }
  const cambios = leerEditor()
  const aviso = $('mcEdEstadoGuardado')
  try {
    if (cambios.cantidad === 0) {
      if (!window.confirm('¿Quitar esta carta de tu colección? No se puede deshacer.')) {
        const l = lineas.find((x) => x.id === id)
        $('mcEdCantidad').value = String(l?.cantidad ?? 1)
        return
      }
      await datos.borrar(id)
      quitarLinea(id)
      d.dataset.linea = ''
      d.close()
      showToast('Quitada de tu colección.', 'success')
      repintar()
      return
    }
    const nueva = await datos.actualizar(id, cambios)
    cambiarLinea(id, nueva)
    pintarSeparar(nueva)
    pintarDoyDeFicha()
    if (aviso) {
      aviso.textContent = 'Guardado'
      aviso.classList.add('visible')
      clearTimeout(aviso.dataset.reloj)
      aviso.dataset.reloj = setTimeout(() => aviso.classList.remove('visible'), 1600)
    }
    $('mcEdChapas').innerHTML = chipsDe(nueva)
    pintarResumenDeCopia(nueva, precioDe(nueva))
    // Y el «Tienes N» y la versión (915): el contador de arriba es el mismo dato.
    pintarAccionesDeFicha(nueva)
    pintarVersionDeFicha(nueva, cartaPorId(nueva.card_id))
    repintar()
  } catch (err) {
    if (aviso) {
      aviso.textContent = 'No se ha podido guardar'
      aviso.classList.add('visible')
    }
    showToast(err.message, 'error')
  }
}

let albumResumen = null
let album = { set: null, cartas: [], pagina: 0, soloFaltan: false, soloTengo: false, paraCambio: false, split: false, vista: 'cuadricula', idioma: '', sentido: null }
let filaDelAlbum = null
// Y las de Cartas y Buscar (1513), con la misma pieza.
let filaDeCartas = null
let filaDeBuscar = null
const CLAVE_ORDEN = 'pd-orden-expansion'
function ordenRecordado() {
  try {
    const r = JSON.parse(localStorage.getItem(CLAVE_ORDEN) || 'null')
    if (r && ORDENES_DEX.some((o) => o.id === r.orden)) return { orden: r.orden, sentido: r.sentido === 'asc' || r.sentido === 'desc' ? r.sentido : null }
  } catch {}
  return { orden: 'numero', sentido: null }
}
function recordarOrden() {
  try { localStorage.setItem(CLAVE_ORDEN, JSON.stringify({ orden: $('mcAlbumOrden')?.value || 'numero', sentido: album.sentido })) } catch {}
}
function pintarSentidoDelAlbum() {
  const id = $('mcAlbumOrden')?.value || 'numero'
  const o = ordenDex(id)
  const sentido = sentidoDe(id, album.sentido)
  const caja = $('mcAlbumSentido')
  for (const b of caja ? [...caja.querySelectorAll('[data-sentido]')] : []) {
    b.textContent = o.frases[b.dataset.sentido]
    b.setAttribute('aria-checked', b.dataset.sentido === sentido ? 'true' : 'false')
    // El sentido útil de ese orden va delante («Más caras primero»).
    if (b.dataset.sentido === o.natural) caja.prepend(b)
  }
  filaDelAlbum?.actualizar()
}
// Lo mismo en Buscar (1521): ordenada por precio, el suyo encima.
function precioDeResultadoHtml(c, variante = 'normal') {
  const p = precioDeCartaDelAlbum(c, variante || 'normal')
  return p ? `<span class="mc-precio-casilla">${escapeHtml(euros(p))}</span>` : ''
}
// Ordenada por precio, cada casilla lleva el suyo encima (1512).
function precioEnCasillaHtml(c, variante) {
  if (($('mcAlbumOrden')?.value || '') !== 'precio') return ''
  const p = precioDeCartaDelAlbum(c, variante)
  return p ? `<span class="mc-precio-casilla">${escapeHtml(euros(p))}</span>` : ''
}

const VISTAS_DE_ALBUM = [
  { id: 'cuadricula', nombre: 'Cuadrícula', icono: 'image' },
  { id: 'lista', nombre: 'Lista', icono: 'alignLeft' },
  { id: 'archivador', nombre: 'Archivador', icono: 'layers' },
]
const BOLSILLOS_DE_ARCHIVADOR = [
  { n: 4, columnas: 2 },
  { n: 9, columnas: 3 },
  { n: 12, columnas: 3 },
  { n: 16, columnas: 4 },
  { n: 20, columnas: 4 },
  { n: 25, columnas: 5 },
]
// Gusto de quien mira, en su navegador, como la vista.
const ajusteDeArchivador = { bolsillos: 9, saltarPrimera: false }
const CLAVE_ARCHIVADOR = 'mc-album-archivador'
const CLAVE_VISTA_ALBUM = 'mc-album-vista'
let soloEmpezadas = false
let queSets = 'todas'
let ordenSets = 'era'
let ponerQueSets = null
try { ordenSets = localStorage.getItem('mc-estanteria-orden') || 'era' } catch {}
let todosLosSets = null
let erasAMano = null

async function cargarEras() {
  if (erasAMano) return erasAMano
  let { data, error } = await supabase.from('tcg_eras').select('id,nombre,orden,grupo').eq('market', mercado)
  if (error) ({ data } = await supabase.from('tcg_eras').select('id,nombre,orden').eq('market', mercado))
  erasAMano = new Map((data || []).map((e) => [e.id, { nombre: e.nombre, orden: e.orden, grupo: e.grupo || null }]))
  return erasAMano
}

let setsDeTodos = null
async function cargarSetsDeTodos() {
  if (setsDeTodos) return setsDeTodos
  const sets = await setsDelCatalogo('todos', { cliente: supabase }).catch(() => null)
  if (!sets) return []
  setsDeTodos = sets.filter((s) => esDelTCG(s) && !s.oculto)
  return setsDeTodos
}

async function cargarSets() {
  if (todosLosSets) return todosLosSets
  const sets = await setsDelCatalogo(mercado, { cliente: supabase }).catch(() => null)
  if (!sets) return []
  todosLosSets = sets.filter((s) => esDelTCG(s) && !s.oculto)
  return todosLosSets
}

function tengoDe(cardId, variante = null, idioma = null) {
  return lineas
    .filter((l) => l.card_id === cardId && (!variante || (l.variante || 'normal') === variante) && (!idioma || l.idioma === idioma))
    .reduce((s, l) => s + l.cantidad, 0)
}

const tengoEnAlbum = (cardId, variante = null) => tengoDe(cardId, variante, album.idioma || null)

function montarDesplegableDeEras(sets, mercado, eras = null) {
  const sel = $('mcEstanteriaSerie')
  if (!sel) return
  // El rótulo que haya puesto PINGU manda sobre el del catálogo (tanda 550).
  const series = [...new Map(sets.filter((s) => s.serie_id)
    .map((s) => [s.serie_id, eras?.get?.(s.serie_id)?.nombre || eraDeSet(s) || s.serie_id])).entries()]
  const firma = `${mercado}|${series.map(([id, n]) => `${id}:${n}`).join(',')}`
  if (sel.dataset.firma === firma) return
  const antes = sel.value
  sel.dataset.firma = firma
  sel.innerHTML = '<option value="">Todas las series</option>'
    + series.map(([id, n]) => `<option value="${escapeHtml(id)}">${escapeHtml(n)}</option>`).join('')
  sel.value = series.some(([id]) => id === antes) ? antes : ''
}

let variacionDeSets = new Map()
let seriesDeSets = new Map()
export function fechasDeValor(ahora = new Date(), { semanas = 39, dias = 8 } = {}) {
  const dia = (n) => new Date(ahora.getTime() - n * 86_400_000).toISOString().slice(0, 10)
  const fechas = new Set()
  for (let k = 0; k < dias; k++) fechas.add(dia(k))
  for (let s = 1; s <= semanas; s++) fechas.add(dia(s * 7))
  return [...fechas].sort()
}
const valoresPedidos = new Map()
async function cargarValoresDeSets({ todos = false } = {}) {
  const clave = todos ? '*' : mercado
  let ya = valoresPedidos.get(clave)
  if (!ya || Date.now() - ya.desde >= 60_000) {
    ya = { pedido: pedirValoresDeSets({ todos }), desde: Date.now() }
    valoresPedidos.set(clave, ya)
  }
  const filas = await ya.pedido
  if (!filas) {
    valoresPedidos.delete(clave)
    variacionDeSets = new Map()
    seriesDeSets = new Map()
    return
  }
  const hace8 = new Date(Date.now() - 8 * 86_400_000).toISOString().slice(0, 10)
  variacionDeSets = variacionSemanal(filas.filter((f) => String(f.dia) >= hace8))
  seriesDeSets = seriesDeValor(filas)
}
async function pedirValoresDeSets({ todos = false } = {}) {
  try {
    let consulta = supabase.from('tcg_set_valor').select('set_id,dia,valor_cm').in('dia', fechasDeValor()).order('dia').limit(20000)
    if (!todos) consulta = consulta.eq('market', mercado)
    const { data, error } = await consulta
    return error ? null : data || []
  } catch {
    return null
  }
}

function seriesDeValor(filas) {
  const m = new Map()
  for (const f of filas || []) {
    const v = Number(f?.valor_cm)
    if (!f?.set_id || !Number.isFinite(v) || v <= 0) continue
    if (!m.has(f.set_id)) m.set(f.set_id, [])
    m.get(f.set_id).push(v)
  }
  return m
}

function chispaHtml(serie) {
  if (!Array.isArray(serie) || serie.length < 3) return ''
  const ancho = 64
  const alto = 20
  const max = Math.max(...serie)
  const min = Math.min(...serie)
  const span = max - min || 1
  const puntos = serie.map((v, i) => `${((i / (serie.length - 1)) * ancho).toFixed(1)},${(2 + (1 - (v - min) / span) * (alto - 4)).toFixed(1)}`).join(' ')
  const tono = serie[serie.length - 1] > serie[0] ? 'sube' : serie[serie.length - 1] < serie[0] ? 'baja' : 'igual'
  return `<svg class="mc-set-chispa ${tono}" viewBox="0 0 ${ancho} ${alto}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${puntos}" vector-effect="non-scaling-stroke"/></svg>`
}

export function graficaDeSetHtml(serie) {
  if (!Array.isArray(serie) || serie.length < 3) return ''
  const ancho = 300
  const alto = 60
  const max = Math.max(...serie)
  const min = Math.min(...serie)
  const span = max - min || 1
  const xy = serie.map((v, i) => [((i / (serie.length - 1)) * ancho).toFixed(1), (4 + (1 - (v - min) / span) * (alto - 8)).toFixed(1)])
  const linea = xy.map((p) => p.join(',')).join(' ')
  const area = `0,${alto} ${linea} ${ancho},${alto}`
  const tono = serie[serie.length - 1] > serie[0] ? 'sube' : serie[serie.length - 1] < serie[0] ? 'baja' : 'igual'
  return `<svg class="mc-set-grafica ${tono}" viewBox="0 0 ${ancho} ${alto}" preserveAspectRatio="none" aria-hidden="true"><polygon points="${area}"/><polyline points="${linea}" vector-effect="non-scaling-stroke"/></svg>`
}

const fmtEnteroEuros = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' })

const esqueletoDeSets = (n = 4) => `<div class="mc-estanteria mc-esq" aria-hidden="true">${'<div class="mc-esq-set"><i class="mc-esq-cab"></i><i class="mc-esq-fila"></i><i class="mc-esq-grafica"></i></div>'.repeat(n)}</div>`
const esqueletoDeAlbum = (n = 12) => `<p class="sr-only">Cargando la colección…</p><div class="mc-album-rejilla mc-esq" aria-hidden="true">${'<div class="mc-celda"><i class="mc-esq-bolsillo"></i></div>'.repeat(n)}</div>`

async function pintarEstanteria() {
  if (!todosLosSets && $('mcEstanteriaRejilla')) $('mcEstanteriaRejilla').innerHTML = esqueletoDeSets(6)
  // Los sets y sus valores no dependen uno de otro: a la vez (983).
  const [sets] = await Promise.all([cargarSets(), cargarValoresDeSets()])
  registrarEpisodios(sets)
  const cuantas = cuantasPorSet()
  const eras = await cargarEras()
  montarDesplegableDeEras(sets, mercado, eras)
  const texto = normalizeSearch($('mcEstanteriaBuscar')?.value || '').trim()
  const serie = $('mcEstanteriaSerie')?.value || ''
  const cumple = (s) =>
    (!serie || s.serie_id === serie) &&
    (!texto || normalizeSearch(`${s.name} ${nombreDeSet(s)} ${s.id}`).includes(texto)) &&
    (queSets !== 'empezadas' || cuantas.has(s.id)) &&
    (queSets !== 'completas' || (totalCon(s, cuantas.get(s.id) || 0) > 0 && (cuantas.get(s.id) || 0) >= totalDe(s)))

  const seVe = (s) => modoCatalogo || esMia || cuantas.has(s.id)
  const visibles = plegarHermanos(sets.map((s) => ({ ...s }))).filter((s) => cumple(s) && seVe(s))
  const fecha = (x) => Date.parse(x.release_date || '') || 0
  const llevas = (x) => (totalCon(x, cuantas.get(x.id) || 0) ? (cuantas.get(x.id) || 0) / totalDe(x) : 0)
  const faltan = (x) => {
    const n = cuantas.get(x.id) || 0, t = totalCon(x, n)
    if (!t || !n) return [2, -fecha(x)]
    return n >= t ? [1, -fecha(x)] : [0, t - n]
  }
  const grupos = ordenSets === 'era' || modoCatalogo && (ordenSets === 'progreso' || ordenSets === 'casi')
    ? gruposDeEstanteria(visibles, favoritos || new Set(), eras)
    : [{ id: 'todas', titulo: '', sets: [...visibles].sort(
      ordenSets === 'casi' ? (a, b) => { const fa = faltan(a), fb = faltan(b); return fa[0] - fb[0] || fa[1] - fb[1] }
        : ordenSets === 'progreso' ? (a, b) => llevas(b) - llevas(a) || fecha(b) - fecha(a)
        : ordenSets === 'nuevas' ? (a, b) => fecha(b) - fecha(a)
          : (a, b) => String(nombreDeSet(a) || a.name).localeCompare(String(nombreDeSet(b) || b.name), 'es')) }]

  const lista = true
  ponerHtml($('mcEstanteriaRejilla'), grupos
    .map((g) => `${g.titulo ? `<h3 class="mc-estanteria-titulo${g.logo ? ' mc-era-con-logo' : ''}">${g.logo ? `<img class="mc-era-logo" src="${escapeHtml(g.logo)}" alt="" loading="lazy" decoding="async">` : ''}${escapeHtml(g.titulo)}</h3>` : ''}
      <div class="mc-estanteria${lista ? ' mc-estanteria-lista' : ''}">${g.sets.map((x) => (lista ? filaDeSet : tarjetaDeSet)(x, cuantas.get(x.id) || 0)).join('')}</div>`)
    .join(''))
  // Un logo de era que no carga se quita: el nombre ya dice cuál es (1363).
  for (const img of $('mcEstanteriaRejilla').querySelectorAll('.mc-era-logo')) {
    const quitar = () => { img.closest('.mc-estanteria-titulo')?.classList.remove('mc-era-con-logo'); img.remove() }
    if (img.complete && !img.naturalWidth) quitar()
    else img.addEventListener('error', quitar, { once: true })
  }
  const totalSinFiltrar = sets.filter(seVe).length
  const filtrado = visibles.length === 0 && totalSinFiltrar > 0
  $('mcAlbumVacio').classList.toggle('hidden', visibles.length > 0 || filtrado)
  $('mcAlbumFiltrado')?.classList.toggle('hidden', !filtrado)
  if (filtrado) {
    $('mcAlbumFiltradoCuantas').textContent =
      `Tienes ${totalSinFiltrar.toLocaleString('es-ES', { useGrouping: 'always' })} ${totalSinFiltrar === 1 ? 'colección' : 'colecciones'} que mirar; estos filtros las esconden todas.`
  }
  const hay = totalSinFiltrar
  const caja = $('mcEstanteriaCuantas')
  if (caja) {
    caja.textContent = !hay
      ? ''
      : visibles.length === hay
        ? `${hay.toLocaleString('es-ES', { useGrouping: 'always' })} ${hay === 1 ? 'colección' : 'colecciones'}`
        : `${visibles.length.toLocaleString('es-ES', { useGrouping: 'always' })} de ${hay.toLocaleString('es-ES', { useGrouping: 'always' })}`
  }
}

function cuantasPorSet() {
  const cuantas = new Map()
  for (const id of new Set(lineas.map((l) => l.card_id))) {
    const s = cartas.get(id)?.set_id
    if (s) {
      const suyo = padreDeColeccion(s) || s
      cuantas.set(suyo, (cuantas.get(suyo) || 0) + 1)
    }
  }
  return cuantas
}

async function pintarHermanos(setId) {
  const caja = $('mcAlbumHermanos')
  if (!caja) return
  const sets = todosLosSets || (await cargarSets().catch(() => null)) || []
  if (album.set !== setId) return
  const cuantas = cuantasPorSet()
  const seVe = (s) => modoCatalogo || esMia || cuantas.has(s.id)
  const visibles = plegarHermanos(sets.map((s) => ({ ...s }))).filter(seVe)
  const eras = await cargarEras().catch(() => null)
  if (album.set !== setId) return
  const grupo = gruposDeEstanteria(visibles, new Set(), eras).find((g) => g.sets.some((x) => x.id === setId))
  if (!grupo) {
    caja.innerHTML = ''
    return
  }
  const mia = conProgreso()
  // La fila de volver va la primera (856): donde estaban las pestañas.
  caja.innerHTML = `<button type="button" class="mc-hermanos-volver" id="mcHermanosVolver"><span class="mc-miga-flecha" aria-hidden="true"></span>Expansiones</button><h3 class="mc-hermanos-era">${escapeHtml(grupo.titulo || '')}</h3><ul>${grupo.sets.map((x) => {
    const tengo = cuantas.get(x.id) || 0
    const total = totalCon(x, tengo)
    const codigo = x.tcg_online_code || (/^tcggo-/i.test(String(x.id)) ? '' : String(x.id).toUpperCase().slice(0, 6))
    const pct = total ? Math.min(100, Math.round((tengo / total) * 100)) : 0
    const actual = x.id === setId
    return `<li><button type="button" class="mc-hermano${actual ? ' actual' : ''}${mia && total && tengo >= total ? ' completo' : ''}" data-hermano="${escapeHtml(x.id)}"${actual ? ' aria-current="page"' : ''}>
      ${(() => {
        // El logo también aquí (749): es lo que se reconoce de un vistazo.
        const dibujos = [x.logo_tcggo, x.logo_scrydex, urlDeLogo(x.logo_path, x.market || mercado)].filter(Boolean)
        return dibujos.length
          ? `<span class="mc-set-marca mc-hermano-logo" data-codigo="${escapeHtml(codigo)}"><img ${atributosDeEscaneo(dibujos, "this.parentNode.classList.add('sin-logo');this.remove()")} alt="" loading="lazy" width="56" height="28" /></span>`
          : `<span class="mc-set-codigo">${escapeHtml(codigo)}</span>`
      })()}
      <span class="mc-hermano-info"><span class="mc-hermano-nombre">${escapeHtml(nombreDeSet(x) || x.id)}</span>${mia && total ? `<span class="mc-hermano-barra" aria-hidden="true"><i style="--ancho:${pct}%"></i></span>` : ''}</span>
      <span class="mc-hermano-cuenta">${!total ? '' : mia ? `${tengo}/${total}` : total}</span>
    </button></li>`
  }).join('')}</ul>`
}

function totalDe(set) {
  return set?.card_count_total || set?.card_count_official || 0
}

function totalCon(set, tengo) {
  const total = totalDe(set)
  return total && tengo > total ? 0 : total
}

const conProgreso = () => Boolean(esMia && sesion && (!sesion.local || enNavegador.hayLocales()))
function anilloDeSet(tengo, total) {
  if (!conProgreso() || !total) return ''
  const pct = Math.min(100, Math.round((tengo / total) * 100))
  const completo = tengo >= total
  return `<span class="mc-set-anillo${completo ? ' completo' : ''}" style="--pct:${pct}" role="img" aria-label="${tengo} de ${total}"><i aria-hidden="true"></i>`
    + `<b aria-hidden="true">${completo ? icon('<polyline points="20 6 9 17 4 12"></polyline>', 18) : `${pct}%`}</b></span>`
}

function simboloDeSetHtml(set) {
  const url = typeof set?.symbol_tcggo === 'string' && /^https:\/\//.test(set.symbol_tcggo) ? set.symbol_tcggo : null
  return url ? `<img class="mc-simbolo" ${atributosDeEscaneo([url], 'this.remove()')} alt="" width="16" height="16" loading="lazy" />` : ''
}

function filaDeSetHtml(set, tengo) {
  const total = totalCon(set, tengo)
  const pct = total ? Math.round((tengo / total) * 100) : 0
  const suMercado = set.market || mercado
  const logo = urlDeLogo(set.logo_path, suMercado)
  const logoAMano = set.logo_path ? null : urlDeLogoPorPartes(set.serie_id, set.id, suMercado)
  const logoIngles = suMercado === 'WEST' ? null : urlDeLogoPorPartes(set.serie_id, set.id, 'WEST')
  const simbolo = set.symbol_url ? `${set.symbol_url}.webp` : null
  const dibujos = [...logosDePago({ market: suMercado, ...set }), logo, logoAMano, logoIngles, set.symbol_scrydex, simbolo].filter(Boolean)
  const completo = total && tengo >= total
  const nombre = nombreDeSet(set) || set.id
  // `--pct`: el anillo de la baldosa del Panel (1212).
  return `<button type="button" class="mc-set-fila${completo ? ' completo' : ''}" style="--pct:${pct}" data-set="${escapeHtml(set.id)}" data-market="${escapeHtml(suMercado)}" aria-label="${escapeHtml(`${nombre}: ${total ? `${tengo} de ${total}` : `${tengo} cartas`}`)}">
    <span class="mc-set-fila-logo">${dibujos.length ? `<img ${atributosDeEscaneo(dibujos)} alt="" loading="lazy" />` : ''}</span>
    <span class="mc-set-fila-nombre"><b>${escapeHtml(nombre)}</b>${total ? `<span class="mc-barra" aria-hidden="true"><i style="--ancho:${pct}%"></i></span>` : ''}</span>
    <em>${total ? `${tengo} / ${total}` : tengo}</em>
  </button>`
}

function tarjetaDeSet(set, tengo) {
  const total = totalCon(set, tengo)
  const pct = total ? Math.round((tengo / total) * 100) : 0
  const logo = urlDeLogo(set.logo_path, set.market || mercado)
  const logoAMano = set.logo_path ? null : urlDeLogoPorPartes(set.serie_id, set.id, set.market || mercado)
  const suMercado = set.market || mercado
  const logoIngles = suMercado === 'WEST' ? null : urlDeLogoPorPartes(set.serie_id, set.id, 'WEST')
  const simbolo = set.symbol_url ? `${set.symbol_url}.webp` : null
  const dibujos = [...logosDePago({ market: suMercado, ...set }), logo, logoAMano, logoIngles, set.symbol_scrydex, simbolo].filter(Boolean)
  const completo = total && tengo >= total
  const codigo = set.tcg_online_code || (/^tcggo-/i.test(String(set.id)) ? '' : String(set.id).toUpperCase().slice(0, 6))
  const fecha = set.release_date
    ? new Date(set.release_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
    : ''
  const era = eraDeSet(set) || ''
  const v = variacionDeSets.get(set?.id)
  const semanal = v?.pct === null || v?.pct === undefined ? '' : `<b class="${v.pct > 0 ? 'sube' : v.pct < 0 ? 'baja' : 'igual'}">${v.pct > 0 ? '+' : ''}${v.pct} %</b>`
  const serie = seriesDeSets.get(set?.id)
  return `
    <button type="button" class="mc-set-tarjeta${completo ? ' completo' : ''}" data-set="${escapeHtml(set.id)}" data-market="${escapeHtml(set.market || mercado)}">
      <span class="mc-set-cab">
        ${dibujos.length ? `<span class="mc-set-arte" style="--arte:url('${urlParaCss(dibujos[0])}')" aria-hidden="true"></span>` : ''}
        <span class="mc-set-mini"><span class="mc-set-logo">${dibujos.length ? `<img ${atributosDeEscaneo(dibujos)} alt="" loading="lazy" />` : ''}</span></span>
        <span class="mc-set-info">
          <span class="mc-set-titulo">
            <span class="mc-set-nombre">${simboloDeSetHtml(set)}${escapeHtml(nombreCortoDeSet(set) || set.id)}</span>
            ${codigo ? `<span class="mc-set-codigo">${escapeHtml(codigo)}</span>` : ''}
          </span>
          ${era || fecha ? `<span class="mc-set-sub">${escapeHtml([era, fecha].filter(Boolean).join(' · '))}</span>` : ''}
          ${total ? `<span class="mc-set-corta">${conProgreso() ? `${tengo} de ${total}${completo ? ' · completa' : ''}` : `${total} cartas`}</span>` : ''}
        </span>
        ${anilloDeSet(tengo, total)}
      </span>
      <span class="mc-set-cifras">
        ${v?.ahora ? `<span class="mc-set-cifra mc-set-valor" title="Lo que vale la expansión entera: la suma de sus mínimos en Cardmarket"><i>Valor</i>${chispaHtml(serie)}<b>${escapeHtml(fmtEnteroEuros.format(v.ahora))} €</b></span>` : ''}
        ${semanal ? `<span class="mc-set-cifra"><i>Semanal</i>${semanal}</span>` : ''}
        ${total
          ? `<span class="mc-set-cifra mc-set-progreso"><i>${conProgreso() ? 'Tienes' : 'Cartas'}</i><span class="mc-set-cuenta">${conProgreso() ? `${tengo} de ${total}${completo ? ' · completa' : ''}` : total}</span>${conProgreso() ? `<span class="mc-barra" aria-hidden="true"><i style="--ancho:${pct}%"></i></span>` : ''}</span>`
          : '<span class="mc-set-cifra"><i>Cartas</i><span class="mc-set-cuenta">Sin numeración</span></span>'}
      </span>
      ${graficaDeSetHtml(serie)}
      <span class="mc-set-pie"><span class="mc-set-chip">${total ? `${total} cartas` : 'Expansión'}</span><span class="mc-set-ver">Ver →</span></span>
    </button>`
}

function dibujosDeSet(set) {
  const suMercado = set.market || mercado
  const logoAMano = set.logo_path ? null : urlDeLogoPorPartes(set.serie_id, set.id, suMercado)
  const logoIngles = suMercado === 'WEST' ? null : urlDeLogoPorPartes(set.serie_id, set.id, 'WEST')
  const simbolo = set.symbol_url ? `${set.symbol_url}.webp` : null
  return [...logosDePago({ market: suMercado, ...set }), urlDeLogo(set.logo_path, suMercado), logoAMano, logoIngles, set.symbol_scrydex, simbolo].filter(Boolean)
}

function valorEnLinea(set) {
  if (!modoCatalogo) return ''
  const v = variacionDeSets.get(set?.id)
  if (!v?.ahora) return ''
  const pct = v.pct === null || v.pct === undefined ? '' : ` <b class="${v.pct > 0 ? 'sube' : v.pct < 0 ? 'baja' : 'igual'}">${v.pct > 0 ? '+' : v.pct < 0 ? '−' : ''}${Math.abs(v.pct)} %</b>`
  return `<span class="mc-set-valor-linea"> · ${chispaHtml(seriesDeSets.get(set?.id))}${escapeHtml(fmtEnteroEuros.format(v.ahora))} €${pct}</span>`
}

function filaDeSet(set, tengo) {
  const total = totalCon(set, tengo)
  const completo = total && tengo >= total
  const codigo = set.tcg_online_code || (/^tcggo-/i.test(String(set.id)) ? '' : String(set.id).toUpperCase().slice(0, 6))
  const dibujos = dibujosDeSet(set)
  const mia = conProgreso()
  // Sin un total que se pueda afirmar, lo que tienes (1371), no «Sin numeración».
  const cuenta = !total ? (mia && tengo ? `${tengo} ${tengo === 1 ? 'carta' : 'cartas'}` : 'Sin numeración') : mia ? `${tengo}/${total}` : `${total} cartas`
  const logo = dibujos.length > 0
  const anio = (String(set.release_date || '').match(/^\d{4}/) || [])[0]
  const corta = [anio, cuenta].filter(Boolean).join(' · ')
  const codigoEnLinea = logo && codigo ? `<span class="mc-set-corta-codigo">${escapeHtml(codigo)} · </span>` : ''
  const pct = mia && total ? Math.min(100, Math.round((tengo / total) * 100)) : null
  const marca = logo
    ? `<span class="mc-set-marca" data-codigo="${escapeHtml(codigo || '')}"><img ${atributosDeEscaneo(dibujos, "this.parentNode.classList.add('sin-logo');this.parentNode.closest('.mc-set-fila')?.classList.remove('con-logo');this.remove()")} alt="" loading="lazy" width="96" height="48" /></span>`
    : `<span class="mc-set-codigo">${escapeHtml(codigo || '·')}</span>`
  return `
    <button type="button" class="mc-set-tarjeta mc-set-fila${logo ? ' con-logo' : ''}${completo ? ' completo' : ''}" data-set="${escapeHtml(set.id)}" data-market="${escapeHtml(set.market || mercado)}">
      ${logo ? `<span class="mc-set-fondo" aria-hidden="true"><img ${atributosDeEscaneo(dibujos)} alt="" loading="lazy" width="96" height="48" /></span>` : ''}
      ${marca}
      <span class="mc-set-info">
        <span class="mc-set-nombre">${simboloDeSetHtml(set)}${escapeHtml(nombreCortoDeSet(set) || set.id)}</span>
        <span class="mc-set-corta">${codigoEnLinea}${escapeHtml(corta)}${completo && mia ? ' · <b class="mc-set-completa">Completa</b>' : ''}${valorEnLinea(set)}</span>
        ${pct !== null ? `<span class="mc-set-barra" aria-hidden="true"><i style="--ancho:${pct}%"></i></span>` : ''}
      </span>
      ${anilloDeSet(tengo, total)}
    </button>`
}

function respaldarNombresDeSet(zona) {
  zona.addEventListener('error', (e) => {
    const img = e.target
    if (!img.matches?.('.mc-set-logo img')) return
    if ((img.dataset.respaldos || '').trim()) return
    img.remove()
  }, true)
}

function pintarEstrella() {
  const b = $('mcAlbumFavorito')
  if (!b) return
  const puede = esMia && favoritos instanceof Set && Boolean(album.set)
  b.classList.toggle('hidden', !puede)
  if (!puede) return
  const marcada = favoritos.has(album.set)
  b.classList.toggle('activa', marcada)
  b.setAttribute('aria-pressed', marcada ? 'true' : 'false')
  const dice = marcada ? 'Quitar de favoritas' : 'Marcar como favorita'
  const texto = $('mcAlbumFavoritoTexto')
  if (texto) texto.textContent = dice
  b.title = dice
  b.setAttribute('aria-label', dice)
}

async function cambiarFavorita() {
  if (sesion?.local) return pedirCuenta('marcar tus expansiones favoritas')
  if (!(favoritos instanceof Set) || !album.set) return
  const marcada = favoritos.has(album.set)
  if (marcada) favoritos.delete(album.set)
  else favoritos.add(album.set)
  pintarEstrella()
  try {
    await datos.marcarFavorito(sesion.user.id, album.set, !marcada)
  } catch (err) {
    if (marcada) favoritos.add(album.set)
    else favoritos.delete(album.set)
    pintarEstrella()
    aviso(`<p>${escapeHtml(err.message)}</p>`)
  }
}

function vigilarCabeceraDeAlbum() {
  const cabecera = document.querySelector('#mcArchivadorZona .mc-album-barra')
  const pegada = $('mcAlbumPegada')
  if (!cabecera || !pegada || !('IntersectionObserver' in window)) return
  const io = new IntersectionObserver((vistas) => {
    const v = vistas[vistas.length - 1]
    const zonaVisible = !$('mcArchivadorZona').classList.contains('hidden')
    pegada.classList.toggle('hidden', !zonaVisible || v.isIntersecting || v.boundingClientRect.top > 0)
  })
  io.observe(cabecera)
}

let sitioDeLaEstanteria = 0
let finDeDeslizar = null
function deslizando(sentido, cambiar) {
  cambiar()
  const puede = window.matchMedia('(max-width: 720px)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!puede) return
  const raiz = document.documentElement
  clearTimeout(finDeDeslizar)
  delete raiz.dataset.desliza
  void raiz.offsetWidth
  raiz.dataset.desliza = sentido
  finDeDeslizar = setTimeout(() => { delete raiz.dataset.desliza }, 400)
}
function entrarEnExpansion(setId) {
  sitioDeLaEstanteria = window.scrollY
  deslizando('entra', () => {
    void abrirAlbum(setId)
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
}
function salirDeExpansion() {
  deslizando('sale', () => {
    volverALaEstanteria()
    window.scrollTo({ top: sitioDeLaEstanteria, behavior: 'instant' })
  })
}

function volverALaEstanteria({ push = true } = {}) {
  $('mcAlbumPegada')?.classList.add('hidden')
  if (push) irA({ set: null })
  album.set = null
  album.pagina = 0
  $('mcEstanteriaZona').classList.remove('hidden')
  $('mcArchivadorZona').classList.add('hidden')
  document.documentElement.classList.remove('mc-set-abierta')
  pintarEstanteria()
}

async function abrirAlbum(setId, { push = true } = {}) {
  if (push) irA({ ver: 'album', set: setId })
  if (marcadasAhora()) modoMarcar(false)
  album.set = setId
  album.pagina = 0
  $('mcEstanteriaZona').classList.add('hidden')
  $('mcArchivadorZona').classList.remove('hidden')
  document.documentElement.classList.add('mc-set-abierta')
  if (!todosLosSets) {
    await cargarSets().catch(() => null)
    if (album.set !== setId) return
  }
  const set = (todosLosSets || []).find((s) => s.id === setId)
  $('mcAlbumTitulo').textContent = nombreDeSet(set) || ''
  if ($('mcAlbumPegadaNombre')) $('mcAlbumPegadaNombre').textContent = nombreDeSet(set) || ''
  if ($('mcAlbumPegadaCuenta')) $('mcAlbumPegadaCuenta').textContent = ''
  pintarLogoDeAlbum(set)
  void pintarGemelaDeAlbum(set)
  $('mcAlbumVer')?.classList.toggle('hidden', !sesion)
  $('mcAlbumCambio')?.closest('[data-hoja="mostrar"]')?.classList.toggle('hidden', !sesion)
  if ($('mcAlbumLinea')) $('mcAlbumLinea').textContent = ''
  pintarEstrella()
  recuperarQueDelAlbum()
  pintarSoloFaltan()
  $('mcAlbumMigas').innerHTML = migasHtml([{ texto: 'Expansiones', id: 'mcAlbumVolver' }])
  pintarPantallaMontada(setId, set)
  void pintarHermanos(setId)
  const ids = idsDeColeccion(setId)
  const clave = claveDeSet(mercado, ids.length ? ids : [setId], COLUMNAS_CARTA_DE_SET)
  const poner = (texto) => {
    const r = JSON.parse(texto)
    datos.registrarVersiones(r.versiones)
    album.cartas = [...r.cartas].sort(porNumero)
    pegarVersiones(album.cartas, r.versiones)
    corregirConVersiones(album.cartas)
  }
  const red = pedirSet(setId, ids)
  red.catch(() => null)
  let pintado = null
  const guardado = await Promise.race([leerGuardado(clave).catch(() => null), new Promise((ok) => setTimeout(ok, 150, null))])
  if (album.set !== setId) return
  if (guardado) {
    try {
      poner(guardado)
      pintarAlbum()
      void cargarPreciosDelAlbum(setId)
      pintado = guardado
    } catch {
      pintado = null
    }
  }
  let texto
  try {
    const r = await red
    texto = JSON.stringify({ cartas: r.cartas, versiones: r.versiones })
  } catch (err) {
    // Sin red pero con lo guardado, se queda lo guardado: es el catálogo.
    if (!pintado && album.set === setId) $('mcAlbum').innerHTML = `<p class="subtext">${escapeHtml(err.message)}</p>`
    return
  }
  void guardarCartasDeSet(clave, texto)
  if (album.set !== setId || texto === pintado) return
  // Ha cambiado algo desde la última vez (o no había última vez): se repinta.
  poner(texto)
  void cargarPreciosDelAlbum(setId)
  pintarAlbum()
}

const enCamino = new Map()
function pedirSet(setId, ids = idsDeColeccion(setId)) {
  const clave = `${mercado}|${setId}`
  const hay = enCamino.get(clave)
  if (hay && Date.now() - hay.t < 30000) return hay.promesa
  const todos = ids.length ? ids : [setId]
  const cdn = datos.cartasDeSetsDesdeLaCdn(todos, mercado)
  const directo = () => Promise.all([
    ids.length > 1 ? datos.cartasDeSets(ids, mercado) : datos.cartasDeSet(setId, mercado),
    datos.versionesDeSets(todos, mercado).catch(() => []),
  ]).then(([cartas, versiones]) => ({ cartas, versiones }))
  const promesa = Promise.race([cdn, new Promise((ok) => setTimeout(ok, 700, null))])
    .then((r) => r || Promise.any([cdn.then((x) => x || Promise.reject(null)), directo()]))
    .catch((e) => { throw e?.errors?.find(Boolean) || e })
  promesa.catch(() => enCamino.delete(clave))
  enCamino.set(clave, { promesa, t: Date.now() })
  return promesa
}
function precargarSet(setId) {
  if (!setId || album.set === setId) return
  void pedirSet(setId).catch(() => null)
}

function pintarPantallaMontada(setId, set) {
  const ids = idsDeColeccion(setId)
  const delSet = ids.length ? (todosLosSets || []).filter((x) => ids.includes(String(x.id).toLowerCase())) : set ? [set] : []
  const total = delSet.reduce((n, x) => n + totalDe(x), 0)
  const tengo = cuantasPorSet().get(setId) || 0
  // Un total que tus cartas desmienten (1371) no se pinta: el esqueleto.
  if (!total || tengo > total || album.vista === 'archivador') {
    $('mcAlbum').innerHTML = esqueletoDeAlbum()
    return
  }
  const pct = Math.round((tengo / total) * 100)
  const n = (x) => x.toLocaleString('es-ES', { useGrouping: 'always' })
  if ($('mcAlbumProgreso')) {
    colocarGemela({ aCasa: true })
    $('mcAlbumProgreso').innerHTML = `<div class="mc-avance">
      <p class="mc-avance-linea"><b>${n(tengo)} de ${n(total)}</b> <span>· ${pct} %</span></p>
      <span class="mc-avance-barra" role="progressbar" aria-label="Lo que tienes de esta expansión" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="--ancho:${pct}%"></i></span>
    </div>`
    colocarGemela()
  }
  if ($('mcAlbumLinea')) $('mcAlbumLinea').textContent = `${n(tengo)} de ${n(total)} · ${pct} %`
  const clase = album.vista === 'lista' ? 'mc-album-lista' : 'mc-album-rejilla'
  const hueco = album.vista === 'lista' ? '<i class="mc-hueco mc-hueco-fila"></i>' : '<div class="mc-celda"><i class="mc-bolsillo mc-hueco"></i></div>'
  $('mcAlbum').innerHTML = `<p class="sr-only">Cargando la colección…</p><div class="${clase} mc-huecos" aria-hidden="true">${hueco.repeat(Math.min(total, 1200))}</div>`
}

const ROTULO_GEMELA = { JP: 'Edición japonesa', WEST: 'Edición occidental' }
const ROTULO_GEMELAS = { JP: 'Ediciones japonesas', WEST: 'Ediciones occidentales' }
async function pintarGemelaDeAlbum(set) {
  const sitio = $('mcAlbumGemela')
  const menu = $('mcAlbumGemelaMenu')
  if (!sitio) return
  sitio.classList.add('hidden')
  sitio.innerHTML = ''
  menu?.classList.add('hidden')
  const ids = Array.isArray(set?.tcggo_gemelos) ? set.tcggo_gemelos.map(Number).filter((n) => Number.isInteger(n) && n > 0) : []
  if (!ids.length) return
  const otro = (set.market || mercado) === 'JP' ? 'WEST' : 'JP'
  const lista = await setsDelCatalogo(otro, { cliente: supabase }).catch(() => null)
  if (album.set !== set.id || !lista) return
  const gemelas = lista.filter((s) => ids.includes(Number(s.tcggo_id)) && !s.oculto && esDelTCG(s))
  if (!gemelas.length) return
  const ruta = (g) => `${location.pathname}?ver=album&set=${encodeURIComponent(g.id)}&catalogo=${encodeURIComponent(otro)}`
  const ico = icons.arrowLeftRight(14)
  if (gemelas.length === 1) {
    const g = gemelas[0]
    sitio.innerHTML = `<a class="mc-gemela" href="${escapeHtml(ruta(g))}" data-set="${escapeHtml(g.id)}" data-market="${escapeHtml(otro)}">${ico}<span>${ROTULO_GEMELA[otro]}</span> <i>· ${escapeHtml(nombreDeSet(g) || g.id)}</i></a>`
  } else {
    sitio.innerHTML = `<details class="mc-menu-caja mc-gemela-varias"><summary class="mc-gemela">${ico}<span>${ROTULO_GEMELAS[otro]}</span> <i>· ${gemelas.length}</i></summary><div class="mc-menu">${gemelas.map((g) => `<a class="mc-menu-opcion" href="${escapeHtml(ruta(g))}" data-set="${escapeHtml(g.id)}" data-market="${escapeHtml(otro)}">${escapeHtml(nombreDeSet(g) || g.id)}</a>`).join('')}</div></details>`
  }
  sitio.classList.remove('hidden')
  if (menu) {
    menu.href = ruta(gemelas[0])
    menu.dataset.set = gemelas[0].id
    menu.dataset.market = otro
    $('mcAlbumGemelaMenuTexto').textContent = gemelas.length === 1 ? `Ver la ${ROTULO_GEMELA[otro].toLowerCase()}` : `Ver ${ROTULO_GEMELAS[otro].toLowerCase()} (${gemelas.length})`
    menu.classList.remove('hidden')
  }
  colocarGemela()
}

function colocarGemela({ aCasa = false } = {}) {
  const sitio = $('mcAlbumGemela')
  if (!sitio) return
  const linea = aCasa ? null : $('mcAlbumProgreso')?.querySelector('.mc-avance-linea')
  const destino = linea || document.querySelector('#mcArchivadorZona .mc-album-nombre')
  if (destino && sitio.parentElement !== destino) destino.append(sitio)
}

function pintarLogoDeAlbum(set) {
  const caja = $('mcAlbumLogo')
  const barra = caja?.closest('.mc-album-barra')
  if (!caja || !barra) return
  const dibujos = set ? [set.logo_tcggo, set.logo_scrydex, urlDeLogo(set.logo_path, set.market || mercado)].filter(Boolean) : []
  const con = dibujos.length > 0
  barra.classList.toggle('con-logo', con)
  caja.classList.toggle('hidden', !con)
  $('mcAlbumMeta')?.classList.toggle('hidden', !con)
  const quitar = "var b=this.closest('.mc-album-barra');if(b){b.classList.remove('con-logo');b.querySelector('#mcAlbumMeta')?.classList.add('hidden');b.querySelector('#mcAlbumFondo').innerHTML=''}this.parentNode.classList.add('hidden');this.remove()"
  caja.innerHTML = con ? `<img ${atributosDeEscaneo(dibujos, quitar)} alt="" width="160" height="64" loading="eager" />` : ''
  if ($('mcAlbumFondo')) $('mcAlbumFondo').innerHTML = con ? `<img ${atributosDeEscaneo(dibujos)} alt="" width="160" height="64" loading="eager" />` : ''
  if (con && $('mcAlbumMeta')) {
    const fecha = set.release_date ? new Date(`${String(set.release_date).slice(0, 10)}T12:00:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : ''
    const total = totalDe(set)
    $('mcAlbumMeta').innerHTML = simboloDeSetHtml(set) + escapeHtml([set.tcg_online_code, fecha, total ? `${total.toLocaleString('es-ES', { useGrouping: 'always' })} cartas` : ''].filter(Boolean).join(' · '))
  }
}

function marcaDeBolsillo(cardId, variante = 'normal') {
  const sel = marcadasAhora()
  if (!sel) return ''
  const clave = claveMarca(cardId, variante)
  return ` data-marca="${escapeHtml(clave)}" role="button" aria-pressed="${sel.has(clave) ? 'true' : 'false'}"`
}
const claseMarcada = (cardId, variante = 'normal') =>
  marcadasAhora()?.has(claveMarca(cardId, variante)) ? ' marcada' : ''

const chapaDeVarianteHtml = (id) => chapaDeVersionHtml(id)

const insigniaDeVersion = (id) => iconoDeVersion(id, 14)
function marcaDeTengoHtml(n, versiones = []) {
  if (!n) return ''
  const insignias = (n > 1 ? `<i class="mc-insignia mc-insignia-n">${n}</i>` : '') +
    versiones.map((id) => `<i class="mc-insignia" data-var="${escapeHtml(id)}">${insigniaDeVersion(id)}</i>`).join('')
  return `<span class="mc-tengo-marca" aria-hidden="true">✓</span>${insignias ? `<span class="mc-insignias" aria-hidden="true">${insignias}</span>` : ''}`
}

const laQuieres = (cardId) => esMia && Array.isArray(deseos) && deseos.some((d) => d.card_id === cardId)
const CORAZON_QUIERO = () => `<span class="mc-quiero-marca" aria-hidden="true">${laQuiero.corazon(14)}</span>`
const quieroHtml = (cardId, n) => (!n && laQuieres(cardId) ? CORAZON_QUIERO() : '')
const VISTAS_CON_CORAZON = [
  // La expansión: el bolsillo del archivador y la celda de la cuadrícula.
  { sel: '#mcAlbum .mc-bolsillo-enlace[data-carta]', casilla: (a) => a.closest('.mc-bolsillo'), hueco: (a) => a },
  { sel: '#mcAlbum .mc-rejilla-celda[data-carta]', casilla: (a) => a, hueco: (a) => a },
  // La especie de la Pokédex y los resultados de Buscar: sobre la foto.
  { sel: '#mcPokedexPanel .pdx-carta[data-carta]', casilla: (a) => a, hueco: (a) => a.querySelector('.pdx-carta-foto') },
  { sel: '#mcBuscarResultados .mc-resultado[data-carta]', casilla: (a) => a, hueco: (a) => a.querySelector('.mc-resultado-foto') },
  // Los bolsillos de Mis álbumes (los pinta albumes.js).
  { sel: '#mcAlbumesDetalle a.mc-bolsillo[data-carta]', casilla: (a) => a, hueco: (a) => a },
]
function refrescarCorazones() {
  for (const vista of VISTAS_CON_CORAZON) {
    for (const a of document.querySelectorAll(vista.sel)) {
      const hueco = vista.hueco(a)
      if (!hueco) continue
      const quiere = !vista.casilla(a)?.classList.contains('tengo') && laQuieres(a.dataset.carta)
      const marca = hueco.querySelector(':scope > .mc-quiero-marca')
      if (quiere && !marca) hueco.insertAdjacentHTML('beforeend', CORAZON_QUIERO())
      else if (!quiere && marca) marca.remove()
      // Y lo que se lee en voz alta, igual que lo que se ve.
      const etiqueta = a.getAttribute('aria-label') || ''
      const nueva = quiere ? etiqueta.replace(/, te falta$/, ', te falta y la quieres') : etiqueta.replace(/, te falta y la quieres$/, ', te falta')
      if (nueva !== etiqueta) a.setAttribute('aria-label', nueva)
    }
  }
  // La lista de la expansión lleva el corazón en la columna de la cuenta.
  for (const fila of document.querySelectorAll('#mcAlbum .mc-album-fila[data-carta]:not(.tengo)')) {
    const cuenta = fila.querySelector('.mc-album-fila-cuenta')
    if (cuenta) cuenta.innerHTML = cuentaDeFilaHtml(fila.dataset.carta, 0)
  }
}
const cuentaDeFilaHtml = (cardId, n) => (n ? `×${n}` : laQuieres(cardId) ? `<span class="mc-album-fila-quiero" title="La quieres">${laQuiero.corazon(14)}</span>` : '—')

function versionesQueTienes(c, tengo = tengoEnAlbum) {
  const suya = varianteDeCarta(c)
  const ids = [...new Set([...variantesDeCarta(c).map((v) => v.nuestro), 'normal', 'reverse', 'holo', 'primera'])]
  return ids.filter((id) => id !== suya && tengo(c.id, id))
}
// Y lo mismo en palabras, para quien no ve las insignias.
const conVersiones = (vs) => (vs.length ? `, con ${vs.map((id) => nombreDeVariante(id)).join(' y ')}` : '')

function veloDeVariante(id) {
  return id && id !== 'normal' && id !== 'holo' && id !== 'primera' ? '<span class="mc-velo-reverse" aria-hidden="true"></span>' : ''
}

function bolsilloDeVariante(c, v) {
  const n = tengoEnAlbum(c.id, v.nuestro)
  // Con la foto de su versión, si la tiene (934).
  const escaneo = atributosDeEscaneo(escaneoDeVersion(c, v.nuestro))
  const nombre = nombreDe(c)
  const etiqueta = `${nombre} (${c.local_id}), ${v.nombre}${n ? `, tienes ${n}` : laQuieres(c.id) ? ', te falta y la quieres' : ', te falta'}`
  const dentro = `
    <span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>
    ${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}
    ${veloDeVariante(v.nuestro)}
    <span class="mc-bolsillo-num">${escapeHtml(c.local_id)}</span>
    ${marcaDeTengoHtml(n)}
    ${quieroHtml(c.id, n)}
    ${chapaDeVarianteHtml(v.nuestro)}
    ${precioEnCasillaHtml(c, v.nuestro)}
    ${masHtml(c, nombre, v.nuestro)}`
  // Su precio al pasar el ratón (929): el de ESA versión.
  const precio = precioDeCartaDelAlbum(c, v.nuestro)
  const enlace = `<a class="mc-bolsillo-enlace" href="${escapeHtml(rutaDeCarta(c))}" data-carta="${escapeHtml(c.id)}" data-variante="${escapeHtml(v.nuestro)}" aria-label="${escapeHtml(etiqueta)}" title="${escapeHtml(`${v.nombre}${precio ? ` · ${euros(precio)}` : ''}`)}"${marcaDeBolsillo(c.id, v.nuestro)}>${dentro}</a>`
  return `<div class="mc-bolsillo${n ? ' tengo' : ''}${esMia ? claseMarcada(c.id, v.nuestro) : ''}">${enlace}</div>`
}

function bolsilloHtml(c) {
  if (c.__variante) return bolsilloDeVariante(c, c.__variante)
  const n = tengoEnAlbum(c.id)
  const vs = n ? versionesQueTienes(c) : []
  const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
  const nombre = nombreDe(c)
  const etiqueta = `${nombre} (${c.local_id})${n ? `, tienes ${n}${conVersiones(vs)}` : laQuieres(c.id) ? ', te falta y la quieres' : ', te falta'}`
  const dentro = `
    <span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>
    ${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}
    <span class="mc-bolsillo-num">${escapeHtml(c.local_id)}</span>
    ${marcaDeTengoHtml(n, vs)}
    ${quieroHtml(c.id, n)}
    ${precioEnCasillaHtml(c)}
    ${masHtml(c, nombre)}`
  const enlace = `<a class="mc-bolsillo-enlace" href="${escapeHtml(rutaDeCarta(c))}" data-carta="${escapeHtml(c.id)}" aria-label="${escapeHtml(etiqueta)}"${marcaDeBolsillo(c.id, varianteDeCarta(c))}>${dentro}</a>`
  return `<div class="mc-bolsillo${n ? ' tengo' : ''}${esMia ? claseMarcada(c.id, varianteDeCarta(c)) : ''}">${enlace}</div>`
}

// Debajo de la carta (1711): su nombre y, en la otra línea, su número con la rareza impresa o la versión que es. El enlace ya
// lo dice todo para el lector; tocar el nombre abre la carta igual.
function celdaDeAlbumHtml(c) {
  const v = c.__variante
  const abajo = v
    ? `${v.nuestro === 'normal' ? '' : iconoDeVersion(v.nuestro, 13)}<span>${escapeHtml(v.nuestro === 'reverse' ? 'Reverse' : v.nombre)}</span>`
    : marcaDeRarezaHtml(rarezaDeCarta(c), { familia: true })
  return `<div class="mc-celda">${bolsilloHtml(c)}<div class="mc-pie-carta" aria-hidden="true"><b>${escapeHtml(nombreDe(c))}</b><small>${escapeHtml(c.local_id || '')} ${abajo}</small></div></div>`
}

function pintarFiltrosDeAlbum() {
  const opcionesDe = (saca, vacio) => {
    const valores = [...new Set(album.cartas.map(saca).filter(Boolean))].sort((a, b) =>
      String(a).localeCompare(String(b), 'es')
    )
    return `<option value="">${vacio}</option>` +
      valores.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('')
  }
  const rareza = $('mcAlbumRareza')
  const tipo = $('mcAlbumTipo')
  const orden = $('mcAlbumOrden')
  if (orden && !orden.options.length) {
    // Los de Dex (1512), y el que recuerdas puesto.
    orden.innerHTML = ORDENES_DEX.map((o) => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.nombre)}</option>`).join('')
    orden.value = ordenRecordado().orden
    album.sentido = ordenRecordado().sentido
    pintarSentidoDelAlbum()
  }
  const idioma = $('mcAlbumIdioma')
  if (idioma && idioma.dataset.vista !== vista) {
    idioma.innerHTML = '<option value="">Cualquier idioma</option>' + opciones(idiomasDeLaVista(), '')
    idioma.dataset.vista = vista
    album.idioma = ''
  }
  const llave = `${album.set}|${album.cartas.length}`
  if (rareza.dataset.set !== llave) {
    const rarezas = [...new Set(album.cartas.map((c) => rarezaDeCarta(c)).filter(Boolean))]
    const rango = (r) => rangoDeRareza(r) ?? 999
    rarezas.sort((a, b) => rango(a) - rango(b) || a.localeCompare(b, 'es'))
    rareza.innerHTML = '<option value="" selected>Cualquier rareza</option>' + rarezas.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('')
    tipo.innerHTML = opcionesDe((c) => (c.category ? categoriaEs(c.category) : null), 'Cualquier categoría')
    // La fase y el tipo de entrenador (1512), de lo que hay en el set.
    const fase = $('mcAlbumFase')
    if (fase) {
      fase.innerHTML = opcionesDe((c) => (c.stage ? faseEs(c.stage) : null), 'Cualquier fase')
      $('mcAlbumGrupoFase')?.classList.toggle('hidden', fase.options.length <= 2)
    }
    const entrenador = $('mcAlbumEntrenador')
    if (entrenador) {
      entrenador.innerHTML = opcionesDe((c) => (c.trainer_type ? entrenadorEs(c.trainer_type) : null), 'Cualquiera')
      $('mcAlbumGrupoEntrenador')?.classList.toggle('hidden', entrenador.options.length <= 2)
    }
    const energia = $('mcAlbumEnergia')
    if (energia) {
      const tipos = [...new Set(album.cartas.flatMap((c) => (Array.isArray(c.types) ? c.types.map(tipoEs) : [])))].sort((a, b) => a.localeCompare(b, 'es'))
      energia.innerHTML = '<option value="">Todos</option>' + tipos.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('')
      $('mcAlbumGrupoEnergia')?.classList.toggle('hidden', tipos.length < 2)
    }
    rareza.dataset.set = llave
    $('mcAlbumGrupoRareza')?.classList.toggle('hidden', rareza.options.length <= 1)
    $('mcAlbumGrupoTipo')?.classList.toggle('hidden', tipo.options.length <= 1)
    const version = $('mcAlbumVersion')
    if (version) {
      const hay = []
      for (const c of album.cartas) for (const v of variantesDeCarta(c)) if (!hay.some((x) => x.nuestro === v.nuestro)) hay.push(v)
      const antes = elegidosDe(version)
      version.innerHTML = '<option value="">Todas</option>' + hay.map((v) => `<option value="${escapeHtml(v.nuestro)}">${escapeHtml(v.nombre)}</option>`).join('')
      for (const o of version.options) o.selected = o.value ? antes.includes(o.value) : !antes.some((v) => hay.some((x) => x.nuestro === v))
      $('mcAlbumGrupoVersion')?.classList.toggle('hidden', hay.length < 2)
    }
    recuperarFiltrosDeAlbum()
  }
}

// Lo que filtras en una expansión sigue puesto en la siguiente (1756); lo que ese set no tiene se queda esperando.
const FILTROS_DE_EXPANSION = ['mcAlbumRareza', 'mcAlbumTipo', 'mcAlbumEnergia', 'mcAlbumFase', 'mcAlbumEntrenador', 'mcAlbumVersion']
function recuperarFiltrosDeAlbum() {
  const f = filtrosDeLaVisita('expansion')
  for (const id of FILTROS_DE_EXPANSION) {
    const s = $(id)
    const hay = s && (f[id] || []).filter((v) => [...s.options].some((o) => o.value === v))
    if (!hay?.length) continue
    for (const o of s.options) o.selected = o.value ? hay.includes(o.value) : false
    s.dispatchEvent(new Event('pd-repintar'))
  }
  for (const id of ['mcAlbumPrecioDesde', 'mcAlbumPrecioHasta']) if ($(id)) $(id).value = f[id] || ''
}
function recordarPrecioDelAlbum() {
  guardarFiltros('expansion', { mcAlbumPrecioDesde: $('mcAlbumPrecioDesde')?.value || '', mcAlbumPrecioHasta: $('mcAlbumPrecioHasta')?.value || '' })
}
function recordarQueDelAlbum() {
  guardarFiltros('expansion', { que: album.soloFaltan ? 'faltan' : album.soloTengo ? 'tengo' : album.paraCambio ? 'cambio' : '' })
}
function recuperarQueDelAlbum() {
  const que = sesion ? filtrosDeLaVisita('expansion').que : ''
  album.soloFaltan = que === 'faltan'
  album.soloTengo = que === 'tengo'
  album.paraCambio = que === 'cambio'
}

function precioDeCartaDelAlbum(c, variante = 'normal') {
  const linea = { card_id: c.id, cantidad: 1, variante }
  return valorDeLinea(linea, precioDe(linea)) ?? null
}
function rangoDelAlbum() {
  const leer = (id) => { const v = String($(id)?.value ?? '').replace(',', '.').trim(); const n = Number(v); return v !== '' && Number.isFinite(n) && n >= 0 ? n : null }
  let desde = leer('mcAlbumPrecioDesde'), hasta = leer('mcAlbumPrecioHasta')
  if (desde !== null && hasta !== null && desde > hasta) [desde, hasta] = [hasta, desde]
  return { desde, hasta, puesto: desde !== null || hasta !== null }
}
async function cargarPreciosDe(ids) {
  const faltan = [...new Set(ids)].filter((id) => !guardados.has(id))
  if (!faltan.length) return
  try {
    const mapa = await datos.preciosGuardados(faltan)
    for (const [id, fila] of mapa) if (!guardados.has(id)) guardados.set(id, fila)
  } catch { /* sin precios, «Precio» deja lo que no se sabe al final */ }
}
async function cargarPreciosDelAlbum(setId) {
  const faltan = (album.cartas || []).map((c) => c.id).filter((id) => !guardados.has(id))
  if (!faltan.length) return
  try {
    const mapa = await datos.preciosGuardados(faltan)
    if (album.set !== setId) return
    for (const [id, fila] of mapa) if (!guardados.has(id)) guardados.set(id, fila)
    pintarTiradoresDelAlbum()
    if (rangoDelAlbum().puesto || $('mcAlbumOrden')?.value === 'precio') pintarAlbum()
    else pintarTiraDeSet((todosLosSets || []).find((x) => x.id === setId) || null)
  } catch {}
}
function topeDelAlbum() {
  let tope = 0
  for (const c of album.cartas || []) { const p = precioDeCartaDelAlbum(c); if (p) tope = Math.max(tope, p) }
  return Math.max(10, Math.ceil(tope / 5) * 5)
}
function pintarTiradoresDelAlbum() {
  const min = $('mcAlbumTiradorMin'), max = $('mcAlbumTiradorMax')
  if (!min || !max) return
  const tope = topeDelAlbum()
  const { desde, hasta } = rangoDelAlbum()
  for (const t of [min, max]) t.max = String(tope)
  min.value = String(Math.min(desde ?? 0, tope))
  max.value = String(Math.min(hasta ?? tope, tope))
  const caja = $('mcAlbumRangoDoble')
  caja?.style.setProperty('--desde', `${(Number(min.value) / tope) * 100}%`)
  caja?.style.setProperty('--hasta', `${(Number(max.value) / tope) * 100}%`)
  // El atajo puesto es el que coincide con lo escrito, sin más memoria.
  for (const b of document.querySelectorAll('#mcAlbumPrecioAtajos [data-precio-atajo]')) {
    const [d, h] = b.dataset.precioAtajo.split('-').map((x) => (x === '' ? null : Number(x)))
    b.setAttribute('aria-pressed', d === desde && h === hasta ? 'true' : 'false')
  }
}
function moverTiradorDelAlbum(cual) {
  const min = $('mcAlbumTiradorMin'), max = $('mcAlbumTiradorMax')
  const tope = Number(max.max)
  let a = Number(min.value), b = Number(max.value)
  if (a > b) { if (cual === 'min') a = b; else b = a }
  $('mcAlbumPrecioDesde').value = a > 0 ? String(a) : ''
  $('mcAlbumPrecioHasta').value = b < tope ? String(b) : ''
  cambioDePrecioDelAlbum()
}
function cambioDePrecioDelAlbum() {
  recordarPrecioDelAlbum()
  pintarTiradoresDelAlbum()
  album.pagina = 0
  pintarAlbum()
}

function cartasDelAlbumFiltradas() {
  album.idioma = $('mcAlbumIdioma')?.value || ''
  // Varios de cada grupo a la vez (1512): pasa la carta que case con UNO.
  const rareza = elegidosDe($('mcAlbumRareza'))
  const tipo = elegidosDe($('mcAlbumTipo'))
  const energia = elegidosDe($('mcAlbumEnergia'))
  const fase = elegidosDe($('mcAlbumFase'))
  const entrenador = elegidosDe($('mcAlbumEntrenador'))
  const texto = normalizeSearch($('mcAlbumBuscar')?.value || '').trim()
  const rango = rangoDelAlbum()
  const versiones = elegidosDe($('mcAlbumVersion'))
  const cuantas = (c) => (versiones.length ? Math.max(...versiones.map((v) => tengoEnAlbum(c.id, v))) : tengoEnAlbum(c.id, null))
  const doyEnAlbum = album.paraCambio ? new Set(loQueDoy().map((l) => l.card_id)) : new Set()
  const encajan = album.cartas.filter((c) => {
    if (versiones.length && !cuantas(c) && !variantesDeCarta(c).some((v) => versiones.includes(v.nuestro))) return false
    if (album.soloFaltan && cuantas(c)) return false
    if (album.soloTengo && !cuantas(c)) return false
    if (album.paraCambio && !doyEnAlbum.has(c.id)) return false
    if (rareza.length && !rareza.includes(rarezaDeCarta(c))) return false
    if (tipo.length && (!c.category || !tipo.includes(categoriaEs(c.category)))) return false
    if (energia.length && !(Array.isArray(c.types) && c.types.map(tipoEs).some((t) => energia.includes(t)))) return false
    if (fase.length && (!c.stage || !fase.includes(faseEs(c.stage)))) return false
    if (entrenador.length && (!c.trainer_type || !entrenador.includes(entrenadorEs(c.trainer_type)))) return false
    // Nombre, número o ilustrador (1512), como el buscador de Dex.
    if (texto && !normalizeSearch(`${nombreDe(c)} ${c.local_id || ''} ${c.illustrator || ''}`).includes(texto)) return false
    if (rango.puesto) {
      const p = precioDeCartaDelAlbum(c)
      if (p === null || (rango.desde !== null && p < rango.desde) || (rango.hasta !== null && p > rango.hasta)) return false
    }
    return true
  })
  const orden = $('mcAlbumOrden')?.value || 'numero'
  const ordenadas = ordenar(encajan, orden, { tengo: tengoDe, nombre: nombreDe, precio: (c) => precioDeCartaDelAlbum(c), sentido: album.sentido })
  const ids = idsDeColeccion(album.set)
  if (orden !== 'numero' || sentidoDe('numero', album.sentido) !== 'asc' || ids.length < 2) return ordenadas
  const bloque = (c) => Math.max(0, ids.indexOf(String(c.set_id || '').toLowerCase()))
  return ordenadas.sort((a, b) => bloque(a) - bloque(b))
}

function pintarVistaDeAlbum() {
  const actual = VISTAS_DE_ALBUM.find((v) => v.id === album.vista) || VISTAS_DE_ALBUM[0]
  const rotulo = $('mcAlbumVistaRotulo')
  if (rotulo) rotulo.textContent = actual.nombre
  const boton = $('mcAlbumVista')
  if (boton) {
    const siguiente = VISTAS_DE_ALBUM[(VISTAS_DE_ALBUM.indexOf(actual) + 1) % VISTAS_DE_ALBUM.length]
    boton.setAttribute('aria-label', `Cómo se ven las cartas: ${actual.nombre}. Toca para ${siguiente.nombre.toLowerCase()}`)
    // El dibujo del botón es el de la vista puesta (927), como en Dex.
    if (boton.dataset.icono !== actual.icono) {
      boton.querySelector('svg')?.remove()
      boton.dataset.icono = actual.icono
      pintarIconos()
    }
  }
  $('mcAlbumArchivadorAjustes')?.classList.toggle('hidden', actual.id !== 'archivador')
  $('mcAlbumPaginas')?.classList.toggle('hidden', actual.id !== 'archivador')
  for (const b of document.querySelectorAll('#mcAlbumBolsillos [data-bolsillos]')) {
    b.setAttribute('aria-checked', Number(b.dataset.bolsillos) === ajusteDeArchivador.bolsillos ? 'true' : 'false')
  }
  for (const b of document.querySelectorAll('#mcAlbumPrimera [data-primera]')) {
    b.setAttribute('aria-checked', (b.dataset.primera === 'saltar') === ajusteDeArchivador.saltarPrimera ? 'true' : 'false')
  }
}

// Tocar la mitad que ya está puesta no hace nada; el teclado, que no toca ninguna, alterna.
const yaEsta = (e) => { const m = mitadTocada(e); return Boolean(m) && (m === 'separar') === Boolean(album.split) }

function pintarVistaVariantes() {
  const bb = $('mcBuscarVariantes')
  if (bb) {
    bb.classList.toggle('activo', !album.split)
    bb.setAttribute('aria-pressed', album.split ? 'false' : 'true')
    if ($('mcBuscarVariantesRotulo')) $('mcBuscarVariantesRotulo').textContent = album.split ? 'Separar' : 'Apilar'
  }
  const b = $('mcVistaVariantes')
  if (!b) return
  b.classList.toggle('activo', !album.split)
  b.setAttribute('aria-pressed', album.split ? 'false' : 'true')
  b.title = album.split ? 'Cada versión en su casilla' : 'Una casilla por carta, con sus versiones'
  const rotulo = $('mcVistaVariantesRotulo')
  if (rotulo) rotulo.textContent = album.split ? 'Separar' : 'Apilar'
}

function limpiarFiltrosDeAlbum() {
  guardarFiltros('expansion', null)
  if ($('mcAlbumPrecioDesde')) $('mcAlbumPrecioDesde').value = ''
  if ($('mcAlbumPrecioHasta')) $('mcAlbumPrecioHasta').value = ''
  pintarTiradoresDelAlbum()
  for (const id of ['mcAlbumRareza', 'mcAlbumTipo', 'mcAlbumEnergia', 'mcAlbumFase', 'mcAlbumEntrenador', 'mcAlbumIdioma', 'mcAlbumVersion']) {
    if (!$(id)) continue
    $(id).value = ''
    $(id).dispatchEvent(new Event('pd-repintar'))
  }
  album.idioma = ''
  album.soloFaltan = false
  album.soloTengo = false
  album.paraCambio = false
  album.pagina = 0
  pintarSoloFaltan()
  pintarAlbum()
}

function pintarSoloFaltan() {
  const b = $('mcAlbumSoloFaltan')
  if (!b) return
  b.classList.toggle('activo', album.soloFaltan)
  b.setAttribute('aria-pressed', album.soloFaltan ? 'true' : 'false')
  const t = $('mcAlbumSoloTengo')
  t?.classList.toggle('activo', Boolean(album.soloTengo))
  t?.setAttribute('aria-pressed', album.soloTengo ? 'true' : 'false')
  $('mcAlbumCambio')?.setAttribute('aria-pressed', album.paraCambio ? 'true' : 'false')
  // «Todas» (748) está puesta cuando no lo está ninguna de las otras.
  $('mcAlbumTodas')?.setAttribute('aria-pressed', !album.soloFaltan && !album.soloTengo && !album.paraCambio ? 'true' : 'false')
}

function filaDeAlbumHtml(c) {
  const v = c.__variante || null
  const n = tengoEnAlbum(c.id, v?.nuestro || null)
  const vs = n && !v ? versionesQueTienes(c) : []
  const nombre = nombreDe(c)
  // Separadas (929), cada fila con el precio de SU versión.
  const precio = precioDeCartaDelAlbum(c, v?.nuestro || varianteDeCarta(c))
  return `<a class="mc-album-fila${n ? ' tengo' : ''}" href="${escapeHtml(rutaDeCarta(c))}" data-carta="${escapeHtml(c.id)}">
    <span class="mc-album-fila-num">${escapeHtml(c.local_id || '')}</span>
    <span class="mc-album-fila-nombre">${escapeHtml(nombre)}${v ? ` <small>${iconoDeVersion(v.nuestro || v.id, 14)}${escapeHtml(v.nombre)}</small>` : ''}</span>
    ${vs.length ? `<span class="mc-album-fila-versiones" aria-label="${escapeHtml(`También ${vs.map((id) => nombreDeVariante(id)).join(' y ')}`)}">${vs.map((id) => `<i class="mc-insignia" data-var="${escapeHtml(id)}">${insigniaDeVersion(id)}</i>`).join('')}</span>` : ''}
    ${rarezaDeCarta(c) ? `<span class="mc-album-fila-rareza">${escapeHtml(rarezaDeCarta(c))}</span>` : ''}
    <span class="mc-album-fila-precio">${precio != null ? escapeHtml(euros(precio)) : ''}</span>
    <span class="mc-album-fila-cuenta">${cuentaDeFilaHtml(c.id, n)}</span>
  </a>`
}

const PINTOR_DE_VISTA = {
  cuadricula: { clase: 'mc-album-rejilla', celda: celdaDeAlbumHtml },
  lista: { clase: 'mc-album-lista', celda: filaDeAlbumHtml },
}

function archivadorDeExpansionHtml(lista, elSet) {
  const forma = BOLSILLOS_DE_ARCHIVADOR.find((b) => b.n === ajusteDeArchivador.bolsillos) || BOLSILLOS_DE_ARCHIVADOR[1]
  const deUnaVez = window.matchMedia('(min-width: 900px)').matches ? 2 : 1
  const logos = elSet ? contexto.logosDeSet(elSet) : []
  const portada = ajusteDeArchivador.saltarPrimera
    ? `<span class="mc-hoja-tapa">${logos.length ? `<img ${atributosDeEscaneo(logos, 'this.remove()')} alt="" width="160" height="80" />` : ''}<b>${escapeHtml(elSet?.name || '')}</b></span>`
    : null
  const armado = archivadorHtml({
    lista,
    pagina: album.pagina,
    deUnaVez,
    pintarBolsillo: (c) => bolsilloHtml(c),
    porPagina: forma.n,
    columnas: forma.columnas,
    conEsquinas: true,
    portada,
  })
  album.pagina = armado.pagina
  const primera = armado.pagina === 0
  const ultima = armado.pagina + deUnaVez >= armado.paginas
  return `<div class="mc-exp-archivador" data-de-una-vez="${deUnaVez}">${armado.html}
    <div class="mc-exp-paginas">
      <button type="button" class="mc-chip-mando mc-chip-solo-icono" data-pasar="-1" aria-label="Página anterior"${primera ? ' disabled' : ''}>‹</button>
      <span>${escapeHtml(textoDePaginas(armado.pagina, armado.paginas, deUnaVez))}</span>
      <button type="button" class="mc-chip-mando mc-chip-solo-icono" data-pasar="1" aria-label="Página siguiente"${ultima ? ' disabled' : ''}>›</button>
    </div>
  </div>`
}

function pasarPaginaDeExpansion(paso) {
  const caja = $('mcAlbum')?.querySelector('.mc-exp-archivador')
  if (!caja) return
  const deUnaVez = Number(caja.dataset.deUnaVez || 1)
  album.pagina = Math.max(0, album.pagina + paso * deUnaVez)
  pintarAlbum()
  $('mcAlbum').querySelector('.mc-exp-archivador')?.scrollIntoView({ block: 'nearest' })
}

function pintarAlbum() {
  pintarFiltrosDeAlbum()
  const lista = cartasDelAlbumFiltradas()
  const total = album.cartas.length
  rotularVer('mcAlbumFiltrosVer', lista.length)
  if (lista.length && rangoDelAlbum().puesto && $('mcAlbumFiltrosVer')) {
    const suma = lista.reduce((n, c) => n + (precioDeCartaDelAlbum(c) || 0), 0)
    if (suma) $('mcAlbumFiltrosVer').textContent += ` · unos ${euros(Math.round(suma))}`.replace(',00', '')
  }
  const filtrando = lista.length !== total
  // Lo que ya dice el trío (1711) no se repite: la línea sale cuando además hay un filtro.
  const conTrio = album.soloTengo || album.soloFaltan ? album.cartas.filter((c) => Boolean(tengoEnAlbum(c.id)) === Boolean(album.soloTengo)).length : total
  $('mcAlbumCuenta').textContent = filtrando && lista.length !== conTrio ? `${lista.length} de ${conTrio} cartas a la vista` : ''
  const elSet = (todosLosSets || []).find((x) => x.id === album.set) || null
  pintarTiraDeSet(elSet)

  if (!lista.length) {
    $('mcAlbum').innerHTML = album.cartas.length
      ? '<p class="subtext">Ninguna carta de esta colección encaja con esos filtros.</p>'
      : '<p class="subtext">¡No te falta ninguna! Colección completa.</p>'
    return
  }
  const versiones = elegidosDe($('mcAlbumVersion'))
  const paraPintar = album.split
    ? lista.flatMap((c) => variantesConLasTuyas(c).filter((v) => !versiones.length || versiones.includes(v.nuestro)).map((v) => ({ ...c, __variante: v })))
    : lista
  const pintor = PINTOR_DE_VISTA[album.vista] || PINTOR_DE_VISTA.cuadricula
  const desdeEsqueleto = Boolean($('mcAlbum').querySelector('.mc-esq'))
  $('mcAlbum').innerHTML = album.vista === 'archivador'
    ? archivadorDeExpansionHtml(paraPintar, elSet)
    : `<div class="${pintor.clase}">${paraPintar.map(pintor.celda).join('')}</div>`
  if (desdeEsqueleto) escalonarLlegada($('mcAlbum'))
  album.aLaVista = paraPintar
  album.filtrando = filtrando
  pintarBotonDeFaltan(filtrando)
  filaDelAlbum?.actualizar()
}

function loQueFaltaAhora() {
  return (album.aLaVista || []).filter((c) => !tengoEnAlbum(c.id, c.__variante?.nuestro || null))
}

function pintarBotonDeFaltan(filtrando) {
  const boton = $('mcFaltanCopiar')
  if (!boton) return
  const cuantas = loQueFaltaAhora().length
  boton.disabled = !cuantas
  const dice = cuantas
    ? `Copiar las ${cuantas} que me faltan`
    : filtrando ? 'No te falta ninguna de estas' : 'No te falta ninguna'
  const texto = $('mcFaltanCopiarTexto')
  if (texto) texto.textContent = dice
  boton.title = dice
  boton.setAttribute('aria-label', dice)
}

async function copiarLoQueFalta() {
  const faltan = loQueFaltaAhora()
  if (!faltan.length) return
  const elSet = (todosLosSets || []).find((x) => x.id === album.set) || null
  const texto = textoDeLoQueFalta(faltan, {
    nombreDelSet: elSet?.name,
    codigo: elSet?.tcg_online_code,
    total: album.split ? null : album.cartas.length,
    filtrando: Boolean(album.filtrando),
  })
  const bien = await copiarEnlace(texto)
  showToast(bien ? `Copiadas ${faltan.length}. Ya puedes pegarlas donde quieras.` : 'No se ha podido copiar.', bien ? 'success' : 'error')
}

function pintarTiraDeSet(elSet) {
  const caja = $('mcAlbumProgreso')
  if (!caja) return
  const barras = barrasDeSet(progresoDeSet({ cartas: album.cartas, set: elSet, tengo: tengoEnAlbum }))
  const completo = { tengo: album.cartas.filter((c) => tengoEnAlbum(c.id) > 0).length, total: album.cartas.length }
  const pct = porcentaje(completo) ?? 0
  // Separadas (1711), se cuentan versiones: la barra y el trío dicen lo mismo.
  const cuenta = pintarCuentasDelTrio(completo)
  const pctVisto = porcentaje(cuenta) ?? 0
  // La barra pegada del móvil (856) lleva la misma cuenta.
  if ($('mcAlbumPegadaCuenta')) $('mcAlbumPegadaCuenta').textContent = esMia && sesion ? `${completo.tengo}/${completo.total}` : String(completo.total || '')
  const mias = lineas.filter((l) => album.cartas.some((c) => c.id === l.card_id))
  const valor = mias.reduce((n, l) => n + (valorDeLinea(l, precioDe(l)) || 0), 0)
  const caras = masValiosasDe(mias, 2)
  albumResumen = elSet
    ? { nombre: nombreDeSet(elSet) || album.set, logoUrl: [elSet.logo_tcggo, elSet.logo_scrydex, urlDeLogo(elSet.logo_path, elSet.market || mercado)].find(Boolean) || null, tengo: completo.tengo, total: completo.total, pct, valor: mias.length && valor ? valor : 0 }
    : null
  $('mcAlbumCompartir')?.classList.toggle('hidden', !(albumResumen && esMia && sesion))
  const linea = $('mcAlbumLinea')
  if (linea) {
    linea.textContent = [
      `${completo.tengo.toLocaleString('es-ES', { useGrouping: 'always' })} de ${completo.total.toLocaleString('es-ES', { useGrouping: 'always' })}`,
      `${pct} %`,
      ...(mias.length && valor ? [`${euros(valor)} ${modoTienda ? 'a tu precio' : 'las tuyas'}`] : []),
    ].join(' · ')
  }

  const n = (x) => x.toLocaleString('es-ES', { useGrouping: 'always' })
  colocarGemela({ aCasa: true })
  caja.innerHTML = `<div class="mc-avance">
      <p class="mc-avance-linea"><b>${n(cuenta.tengo)} de ${n(cuenta.total)}${album.split ? ' versiones' : ''}</b> <span>· ${pctVisto} %</span>${mias.length && valor ? ` <span class="mc-avance-valor">${escapeHtml(euros(valor))}</span>` : ''}</p>
      <span class="mc-avance-barra" role="progressbar" aria-label="Lo que tienes de esta expansión" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pctVisto}"><i style="--ancho:${pctVisto}%"></i></span>
    </div>`
  colocarGemela()
  const cifras = $('mcAlbumCifras')
  if (cifras) {
    cifras.innerHTML = `${barras
      .map((b) => `<div class="mc-barra-fila">
          <span class="mc-barra-nombre">${escapeHtml(b.nombre)}</span>
          <span class="mc-barra" aria-hidden="true"><i style="--ancho:${porcentaje(b) ?? 0}%"></i></span>
          <span class="mc-barra-cuenta"><strong>${b.tengo}</strong> de ${b.total}</span>
        </div>`)
      .join('')}${faltaMaestro()}${mias.length && valor
      ? `<p class="mc-menu-cifras-valor">Lo tuyo vale <strong>${escapeHtml(euros(valor))}</strong>${caras.length ? ` · la que más, ${escapeHtml(nombreDe(caras[0].carta))}` : ''}</p>`
      : ''}<hr class="mc-menu-raya" />`
  }
}

// Cuántas hay en cada una: por cartas o, separadas, por versiones.
function pintarCuentasDelTrio(completo) {
  let { tengo, total } = completo
  if (album.split) {
    tengo = total = 0
    for (const c of album.cartas) for (const v of variantesConLasTuyas(c)) { total++; if (tengoEnAlbum(c.id, v.nuestro)) tengo++ }
  }
  for (const [id, n] of [['mcAlbumTodas', total], ['mcAlbumSoloTengo', tengo], ['mcAlbumSoloFaltan', total - tengo]]) if ($(id)) $(id).querySelector('small').textContent = n
  return { tengo, total }
}

function faltaMaestro() {
  if (!esMia || !sesion || !album.cartas?.length) return ''
  let suma = 0
  let faltan = 0
  let sinPrecio = 0
  for (const c of album.cartas) {
    for (const v of variantesDeCarta(c).filter(cuentaParaMaestro)) {
      if (tengoEnAlbum(c.id, v.nuestro)) continue
      faltan++
      const p = precioDeCartaDelAlbum(c, v.nuestro)
      if (p) suma += p
      else sinPrecio++
    }
  }
  if (!faltan) return ''
  if (!suma) return ''
  return `<p class="mc-menu-cifras-valor">Completar el maestro: unos <strong>${escapeHtml(euros(Math.round(suma)).replace(',00', ''))}</strong>${sinPrecio ? ` · ${sinPrecio} sin precio` : ''}</p>`
}

function masValiosasDe(filas, cuantas = 3) {
  const porCarta = new Map()
  for (const l of filas) {
    const v = valorDeLinea(l, precioDe(l))
    if (!v) continue
    const unidad = v / (Number(l.cantidad) || 1)
    if (unidad > (porCarta.get(l.card_id) || 0)) porCarta.set(l.card_id, unidad)
  }
  return [...porCarta.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, cuantas)
    .map(([id, v]) => ({ carta: cartas.get(id) || album.cartas.find((c) => c.id === id), id, valor: v }))
}

const claveMarca = (cardId, variante = 'normal') => `${cardId}|${variante || 'normal'}`
const ctxSeleccion = {
  get modoTienda() { return modoTienda },
  get pestania() { return pestania },
  get lineas() { return lineas },
  get cartas() { return cartas },
  get sesion() { return sesion },
  get mercado() { return mercado },
  get todosLosSets() { return todosLosSets },
  get album() { return album },
  get esMia() { return esMia },
  get cambios() { return cambios },
  set cambios(x) { cambios = x },
  get deseos() { return deseos },
  set deseos(x) { deseos = x },
  pintarCartas, pintarAlbum, misLineasDe, cambiarLinea, quitarLinea, repintar, refrescarCorazones, meterLinea, pintarResumen, claveMarca,
  // Para la Pokédex y Buscar (1054): la carta de un id y su versión de serie.
  cartaPorId, varianteDe: (id) => varianteDeCarta(cartaPorId(id)) || 'normal',
  // «Las quiero» de la selección (1064): el mismo camino que álbumes y Mercado.
  quererVarias: (ids) => quererVarias(ids),
}
let selMod = null
const seleccionModulo = () => selMod ? Promise.resolve(selMod) : import('./mi-coleccion/seleccion.js').then((m) => { m.montar(ctxSeleccion); selMod = m; return m })
// Sin el módulo no hay nada marcado: la rejilla pinta como siempre.
const marcadasAhora = () => (selMod ? selMod.marcadasAhora() : null)
const marcarEnAhora = () => (selMod ? selMod.marcarEnAhora() : 'album')
function modoMarcar(...a) { return selMod ? selMod.modoMarcar(...a) : seleccionModulo().then((m) => m.modoMarcar(...a)) }
// Estas dos solo se llaman con algo marcado, o sea con el módulo puesto.
function alternarMarca(...a) { return selMod?.alternarMarca(...a) }
function alternarLinea(...a) { return selMod?.alternarLinea(...a) }

let turnoBuscarTodo = 0
let ultimaBusqueda = []
// La versión escrita al buscar («charizard metal», 1730): se ve solo esa, aunque esté puesto «Apilar».
let versionBuscada = null
const buscarPorVersiones = () => album.split || Boolean(versionBuscada)
const resultadosDe = (c) => (buscarPorVersiones() ? variantesConLasTuyas(c).filter((v) => !versionBuscada || esDeVersion(versionBuscada, v.nuestro)).map((v) => resultadoHtml(c, v)).join('') : resultadoHtml(c))
const filtrosCatalogo = filtrosCatalogoVacios()
let { orden: ordenCatalogo, sentido: sentidoCatalogo } = ordenYSentido('buscar', 'salida', ORDENES_LISTA.map((o) => o.id))

const MAPAS = { CATEGORIAS_ES, TIPOS_ES, ENTRENADORES_ES, RAREZAS_ES, RAREZAS_JP }

// Cada catálogo, sus opciones (tanda 1564): el japonés tiene sus rarezas.
const mapaDeGrupo = (g, market = mercado) => MAPAS[(market === 'JP' && g.mapaJp) || g.mapa] || {}

// Al cambiar de catálogo, fuera lo que el nuevo no tiene: una SAR puesta en
// el japonés dejaría el occidental filtrando por algo que no existe, sin
// una opción visible para quitarla.
function podarFiltrosDelCatalogo() {
  for (const g of FILTROS_CATALOGO) {
    const mapa = mapaDeGrupo(g)
    for (const v of [...filtrosCatalogo[g.id]]) if (!(v in mapa)) filtrosCatalogo[g.id].delete(v)
  }
}

function pintarGruposDelCatalogo() {
  const cuerpo = $('mcBuscarGrupos')
  if (!cuerpo) return
  meterEnLaHoja(cuerpo, FILTROS_CATALOGO.map((g) => {
    const mapa = mapaDeGrupo(g)
    const energia = claveEnLaHoja(g.id) === 'energia'
    const filas = EN_FILAS.has(g.id)
    const entradas = Object.entries(mapa)
    if (g.id === 'rarity') entradas.sort((a, b) => (rangoDeRareza(a[0]) ?? 999) - (rangoDeRareza(b[0]) ?? 999))
    return `<div class="mc-grupo-filtro" data-hoja="${claveEnLaHoja(g.id)}"><h3>${escapeHtml(tituloEnLaHoja(g.id, g.nombre))}</h3><div class="mc-chips-filtro${filas ? ' mc-seg-lista' : ''}">${entradas
      .map(([clave, rotulo]) => {
        const puesto = filtrosCatalogo[g.id].has(clave)
        const pulsado = `data-cgrupo="${g.id}" data-cvalor="${escapeHtml(clave)}" aria-pressed="${puesto ? 'true' : 'false'}"`
        if (filas) return filaDeOpcionHtml({ dibujo: dibujoDeOpcion(g.id, clave), nombre: rotulo, puesto, atributos: pulsado })
        const simbolo = energia ? simboloDeTipoHtml(clave, { tam: 22 }) : ''
        return `<button type="button" class="chip-filtro${energia ? ' chip-energia-nombre' : ''}${puesto ? ' activa' : ''}" ${pulsado}>${simbolo}${escapeHtml(rotulo)}</button>`
      })
      .join('')}</div></div>`
  }).join(''))
  pintarCuentaDeBuscar()
}

function pintarCuentaDeBuscar() {
  filaDeBuscar?.actualizar()
}

function pintarBandejaCatalogo() {
  const caja = $('mcBuscarOrdenChips')
  if (!caja) return
  ponerHtml(caja, ordenGrupoHtml({ orden: ordenCatalogo, sentido: sentidoCatalogo, attr: 'bus' }))
}

async function pintarAntesDeBuscar() {
  const caja = $('mcBuscarAntes')
  if (!caja) return
  try {
    const m = await import('./mi-coleccion/buscar-recientes.js')
    if (!todosLosSets) await cargarSets().catch(() => null)
    caja.innerHTML = m.recientesHtml() + m.setsDeAhoraHtml(todosLosSets || [], vista === 'ja' ? 'JP' : 'WEST')
  } catch { /* sin esto, el buscador sigue igual */ }
}

async function buscarEnTodo({ variantes = null } = {}) {
  const campo = $('mcBuscarTodo')
  if (!campo) return
  if (!todosLosSets) await cargarSets().catch(() => null)
  const leida = entenderBusqueda(campo.value, todosLosSets || [])
  const texto = normalizeSearch(leida.texto)
  const mio = ++turnoBuscarTodo
  // «Pikachu japonés» se busca en el catálogo japonés, sin que se quede puesto para la próxima vez.
  const pide = leerPistas(campo.value)
  if (mercado !== 'JP' && pide.resto.length > 1 && pide.pistas.some((p) => p.tipo === 'idioma')) {
    await cambiarVista(VISTAS_VISIBLES.find((v) => v.mercado === 'JP')?.id, { recordar: false })
    if (mercado === 'JP') return
  }
  const vacio = $('mcBuscarVacio')
  const caja = $('mcBuscarResultados')
  const cuenta = $('mcBuscarCuantas')
  const { soloNumero } = partirBusqueda(texto)
  if ($('mcBuscarTambien')) $('mcBuscarTambien').innerHTML = ''
  if (texto.length < 2 && !soloNumero) {
    vacio?.classList.remove('hidden')
    caja.innerHTML = ''
    if (cuenta) cuenta.textContent = ''
    pintarPistas([], 0)
    void pintarAntesDeBuscar()
    return
  }
  vacio?.classList.add('hidden')
  caja.innerHTML = '<div class="skeleton" style="height:180px"></div>'
  const TOPE = 2000
  let lista
  let porIlustrador = false
  let parecidas = false
  try {
    const r = await buscarComoEnCartas(campo.value, TOPE, opcionesDeBuscar({ filtros: filtrosCatalogo, variantes, sets: todosLosSets || [], idioma: true }))
    lista = r.lista
    porIlustrador = r.porIlustrador
    parecidas = r.parecidas
    if (mio === turnoBuscarTodo) {
      versionBuscada = r.version || null
      pintarPistas(r.pistas || [], parecidas ? 0 : lista.length)
    }
  } catch (error) {
    if (mio !== turnoBuscarTodo) return
    caja.innerHTML = `<p class="empty-state">${escapeHtml(error.message)}</p>`
    return
  }
  if (mio !== turnoBuscarTodo) return
  if (ordenCatalogo === 'precio') await cargarPreciosDe(lista.map((c) => c.id))
  if (mio !== turnoBuscarTodo) return
  lista = ordenarLista(lista, ordenCatalogo, sentidoCatalogo, { tengo: (id) => tengoDe(id), nombre: (c) => nombreDe(c), precio: (c) => precioDeCartaDelAlbum(c) })
  if (cuenta) {
    const cuantas = lista.length ? `${lista.length} ${lista.length === 1 ? 'carta' : 'cartas'}` : ''
    const tope = lista.length >= TOPE ? ' · hay más, afina la búsqueda' : ''
    cuenta.textContent = cuantas + (porIlustrador ? ' · por ilustrador' : '') + (versionBuscada ? ` · solo la versión ${nombreDeVariante(versionBuscada)}` : '') + (parecidas ? ' · nada exacto, las más parecidas' : '') + tope
  }
  // Aquí el tope de la consulta manda: con 120 de vuelta pueden ser más.
  rotularVer('mcBuscarFiltrosVer', lista.length, { mas: lista.length >= TOPE })
  ultimaBusqueda = lista
  const versiones = versionesDeLaLista(lista)
  afinar = { serie: '', set: '', que: afinar.que }
  if (!todosLosSets) await cargarSets().catch(() => null)
  if (buscarPorVersiones()) await versiones
  if (mio !== turnoBuscarTodo) return
  pintarResultadosBuscar()
  void enElOtroCatalogo(campo.value, mio)
  const conEllas = buscarPorVersiones()
  void versiones.then(() => { if (!conEllas && album.split && mio === turnoBuscarTodo) pintarResultadosBuscar() })
}

// Lo mismo en el otro catálogo (1740). Con filtros, eligiendo carta o con «japonés» escrito, no: ya has dicho cuáles quieres.
async function enElOtroCatalogo(escrito, mio) {
  const caja = $('mcBuscarTambien'), otra = VISTAS_VISIBLES.find((v) => v.mercado !== mercado)
  if (!caja || !otra || eligiendo || versionBuscada || FILTROS_CATALOGO.some((g) => filtrosCatalogo[g.id].size) || leerPistas(escrito).pistas.some((p) => p.tipo === 'idioma')) return
  const sigue = () => mio === turnoBuscarTodo && !eligiendo
  const { pintarTambienEn } = await import('./mi-coleccion/tambien-en.js')
  await pintarTambienEn(caja, {
    market: otra.mercado,
    sigue,
    buscar: async (tope) => buscarComoEnCartas(escrito, tope, opcionesDeBuscar({ market: otra.mercado, sets: await setsPara(otra.mercado) })),
    preparar: async (lista) => {
      if (ordenCatalogo === 'precio') await cargarPreciosDe(lista.map((c) => c.id))
      return ordenarLista(lista, ordenCatalogo, sentidoCatalogo, { tengo: (id) => tengoDe(id), nombre: (c) => nombreDe(c), precio: (c) => precioDeCartaDelAlbum(c) })
    },
    cartaHtml: (c) => resultadoHtml(c),
    ir: async (carta) => {
      window.scrollTo({ top: 0, behavior: 'instant' })
      await cambiarVista(otra.id, { recordar: false })
      if (carta) abrirCarta(carta.id, carta)
    },
  })
}

let afinar = { serie: '', set: '', que: 'todas' }
// Lo que se ha entendido además del nombre (1733), con su aspa; y si salen muchas, con qué afinar.
let conPista = false
function pintarPistas(pistas, cuantas) {
  const caja = $('mcBuscarPistas')
  if (!caja) return
  conPista = pistas.length > 0
  caja.innerHTML = conPista
    ? pistas.map((p) => `<button type="button" class="mc-pista puesta" data-quita="${escapeHtml(p.dicho)}" data-tipo="${p.tipo}" aria-label="Quitar ${escapeHtml(p.rotulo)}">${(icons[ICONO_DE_PISTA[p.tipo]] || icons.gem)(16)}${escapeHtml(p.rotulo)}${icons.x(14)}</button>`).join('')
    : cuantas > 20 ? PARA_AFINAR.map(([rotulo, texto]) => `<button type="button" class="mc-pista" data-pon="${texto}">${rotulo}</button>`).join('') : ''
}
function tocarPista(e) {
  const b = e.target.closest('.mc-pista'), campo = $('mcBuscarTodo')
  if (!b || !campo) return
  campo.value = b.dataset.pon ? `${campo.value.trim()} ${b.dataset.pon}` : quitarPista(campo.value, b.dataset.quita)
  // «Japonés» cambió de catálogo: al quitarlo se vuelve al que estaba puesto.
  if (b.dataset.tipo === 'idioma') void cambiarVista(vistaGuardada(), { recordar: false })
  campo.dispatchEvent(new Event('input', { bubbles: true }))
}
function resultadoHtml(c, v = null) {
  // La Metal o la Master Ball tienen su foto.
  const propia = v ? versionDeVariante(c, v.nuestro)?.imagen : null
  const escaneo = atributosDeEscaneo([...(propia ? [propia] : []), ...cadenaDeEscaneo(c)])
  const n = esMia ? tengoDe(c.id, v?.nuestro || null) : 0
  const vs = n && !v ? versionesQueTienes(c, tengoDe) : []
  const marcas = esMia ? marcaDeTengoHtml(n, vs) + quieroHtml(c.id, n) : ''
  const etiqueta = `${nombreDe(c)} (${c.local_id})${v ? `, ${v.nombre}` : ''}${n ? `, tienes ${n}${conVersiones(vs)}` : esMia ? (laQuieres(c.id) ? ', te falta y la quieres' : ', te falta') : ''}`
  return `<a class="mc-resultado${n ? ' tengo' : ''}" href="${escapeHtml(rutaDeCarta(c))}" data-carta="${escapeHtml(c.id)}"${v ? ` data-variante="${escapeHtml(v.nuestro)}"` : ''} aria-label="${escapeHtml(etiqueta)}">
          <span class="mc-resultado-foto">
            <span class="mc-carta-sinfoto">${escapeHtml(nombreDe(c))}</span>
            ${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}
            ${v ? `${veloDeVariante(v.nuestro)}${chapaDeVarianteHtml(v.nuestro)}` : ''}${marcas}${ordenCatalogo === 'precio' ? precioDeResultadoHtml(c, v?.nuestro) : ''}
          </span>
          <span class="mc-resultado-nombre">${escapeHtml(nombreDe(c))}</span>
          <span class="mc-resultado-set">${escapeHtml(nombreDeSet(c.tcg_sets) || c.set_id)} · ${escapeHtml(c.local_id)}</span>
        </a>`
}
export function gruposPorExpansion(lista, { asc = false, enOrden = false } = {}) {
  const porSet = new Map()
  for (const c of lista) {
    const k = c.set_id
    if (!porSet.has(k)) porSet.set(k, { set: c.tcg_sets || { id: k }, cartas: [] })
    porSet.get(k).cartas.push(c)
  }
  if (enOrden) return [...porSet.values()]
  const fecha = (g) => String(g.set?.release_date || '')
  return [...porSet.values()].sort((a, b) => (asc ? fecha(a).localeCompare(fecha(b)) : fecha(b).localeCompare(fecha(a))) || String(a.set.id).localeCompare(String(b.set.id)))
}
function pintarResultadosBuscar() {
  const caja = $('mcBuscarResultados')
  if (!caja) return
  const mias = new Set(lineas.map((l) => l.card_id))
  const serieDe = (c) => c.tcg_sets?.serie_id || ''
  let lista = ultimaBusqueda
  pintarAfinar(lista)
  if (afinar.serie) lista = lista.filter((c) => serieDe(c) === afinar.serie)
  if (afinar.set) lista = lista.filter((c) => c.set_id === afinar.set)
  if (afinar.que === 'tengo') lista = lista.filter((c) => mias.has(c.id))
  if (afinar.que === 'faltan') lista = lista.filter((c) => !mias.has(c.id))
  if (ultimaBusqueda.length) rotularVer('mcBuscarFiltrosVer', lista.length)
  pintarCuentaDeBuscar()
  if (!ultimaBusqueda.length) {
    caja.innerHTML = '<p class="empty-state">No encuentro ninguna carta así. Prueba con menos letras.</p>'
    return
  }
  if (!lista.length) {
    // El vacío dice CUÁL es (la 510): ha vuelto algo, y lo esconde lo de afinar.
    caja.innerHTML = `<p class="empty-state">${afinar.que === 'tengo' ? 'No tienes ninguna de estas.' : afinar.que === 'faltan' ? 'Ya las tienes todas.' : 'Ninguna de estas es de esa serie o expansión.'}</p>`
    return
  }
  const sets = new Map((todosLosSets || []).map((x) => [x.id, x]))
  const porExpansion = ordenPorExpansion(ordenCatalogo) && !conPista
  const grupos = porExpansion ? gruposPorExpansion(lista, { enOrden: true }) : [{ set: null, cartas: lista }]
  caja.innerHTML = grupos.map((g) => {
    if (!g.set) return g.cartas.map(resultadosDe).join('')
    const set = sets.get(g.set.id) || g.set
    const logos = contexto.logosDeSet(set)
    const tengoDeSet = new Set(lineas.filter((l) => cartas.get(l.card_id)?.set_id === g.set.id).map((l) => l.card_id)).size
    const total = totalCon(set, tengoDeSet)
    const partes = [esMia && sesion && total ? `tienes ${tengoDeSet} de ${total}` : total ? `${total} cartas` : '', `${g.cartas.length} ${g.cartas.length === 1 ? 'resultado' : 'resultados'}`].filter(Boolean)
    return `<div class="mc-bus-grupo" data-grupo-set="${escapeHtml(g.set.id)}">
        <span class="mc-bus-grupo-logo">${logos.length ? `<img ${atributosDeEscaneo(logos, 'this.remove()')} alt="" width="96" height="48" loading="lazy" />` : ''}</span>
        <span class="mc-bus-grupo-texto"><b>${escapeHtml(nombreDeSet(set) || g.set.id)}</b><small>${escapeHtml(partes.join(' · '))}</small></span>
      </div>${g.cartas.map(resultadosDe).join('')}`
  }).join('')
}
function pintarQueDeBuscar() {
  const seg = $('mcBuscarQue')
  if (!seg) return
  $('mcBuscarGrupoQue')?.classList.toggle('hidden', !(esMia && sesion && ultimaBusqueda.length))
  for (const b of seg.querySelectorAll('[data-bus-que]')) b.setAttribute('aria-pressed', String(b.dataset.busQue === afinar.que))
}
function pintarAfinar(lista) {
  $('mcBuscarVariantes')?.classList.toggle('hidden', !lista.length)
  const filas = new Map((todosLosSets || []).map((x) => [x.id, x]))
  // En el MISMO orden que los grupos: de lo más nuevo a lo más viejo.
  const enOrden = gruposPorExpansion(lista).flatMap((g) => g.cartas)
  const series = new Map()
  for (const c of enOrden) if (c.tcg_sets?.serie_id && !series.has(c.tcg_sets.serie_id)) series.set(c.tcg_sets.serie_id, eraDeSet(filas.get(c.set_id) || c.tcg_sets) || c.tcg_sets.serie_id)
  const nombreSerie = (id) => series.get(id) || id
  $('mcBuscarSerie').innerHTML = `<option value="">Todas las series</option>${[...series.keys()].map((id) => `<option value="${escapeHtml(id)}"${id === afinar.serie ? ' selected' : ''}>${escapeHtml(nombreSerie(id))}</option>`).join('')}`
  const sets = new Map()
  for (const c of enOrden) if (!afinar.serie || c.tcg_sets?.serie_id === afinar.serie) sets.set(c.set_id, nombreDeSet(c.tcg_sets) || c.set_id)
  if (afinar.set && !sets.has(afinar.set)) afinar.set = ''
  $('mcBuscarSet').innerHTML = `<option value="">Todas las expansiones</option>${[...sets].map(([id, nombre]) => `<option value="${escapeHtml(id)}"${id === afinar.set ? ' selected' : ''}>${escapeHtml(nombre)}</option>`).join('')}`
  // Un grupo con una sola opción no filtra nada: no se ofrece.
  $('mcBuscarGrupoSerie')?.classList.toggle('hidden', series.size < 2 && !afinar.serie)
  $('mcBuscarGrupoSet')?.classList.toggle('hidden', sets.size < 2 && !afinar.set)
  pintarQueDeBuscar()
}

const ctxEscaner = {
  get esMia() {
    return esMia
  },
  get sesion() {
    return sesion
  },
  get mercado() {
    return mercado
  },
  get ultimaBusqueda() {
    return ultimaBusqueda
  },
  abrirAnadir,
  claveDeIdioma,
  idiomaDeLaVista,
  idiomasDeLaVista,
  misLineasDe,
  nombreDe,
  variantesParaEditar,
  meterLinea,
  repintar,
  deshacerAnadida,
  cambiarPestania,
  buscarEnTodo,
  get columnas() {
    return COLUMNAS_BUSCAR
  },
  get sets() {
    return todosLosSets || []
  },
  cargarSets,
}
let escanerMod = null
const escanerModulo = () =>
  escanerMod ? Promise.resolve(escanerMod) : import('./mi-coleccion/escaner-ui.js').then((m) => { m.montar(ctxEscaner); escanerMod = m; return m })
// El de la app (1625): en vivo y con el lector del propio móvil. En el navegador
// no hay lector, y el de la 447 sigue sin puerta (758).
let vivoMod = null
function ponerPuertaDelEscaner() {
  if (!esMia || modoTienda || !window.Capacitor?.Plugins?.PokeDoc?.leerTexto) return
  ;(vivoMod ||= import('./mi-coleccion/escaner-vivo.js')).then((m) => m.montarPuerta(abrirEscaner)).catch(() => {})
}
function abrirEscaner() {
  if (window.Capacitor?.Plugins?.PokeDoc?.leerTexto) {
    return (vivoMod ||= import('./mi-coleccion/escaner-vivo.js')).then((m) => m.abrirEscanerVivo(ctxEscaner)).catch(() => showToast('No se ha podido abrir el escáner.', 'error'))
  }
  return escanerModulo().then((m) => m.abrirEscaner()).catch(() => showToast('No se ha podido cargar el escáner.', 'error'))
}

// EL MÓVIL COMO ESCÁNER (1687): en el ordenador, y de momento solo para el equipo, que es quien
// tiene la app. Al publicarla se quita la pregunta y sale a todos.
let escanerDelMovil = false
async function mirarEscanerDelMovil() {
  if (!esMia || modoTienda || sesion?.local || !sesion?.user?.id || !matchMedia('(min-width: 1024px) and (pointer: fine)').matches) return
  const { data } = await supabase.from('user_profiles').select('is_admin').eq('id', sesion.user.id).maybeSingle()
  if (!data?.is_admin) return
  escanerDelMovil = true
  if (pestania === 'resumen') pintarResumenPanel()
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('#mcEscanerMovil')) return
  void import('./mi-coleccion/escaner-del-movil.js').then((m) => m.abrir(ctxEscaner)).catch(() => showToast('No se ha podido abrir el escáner.', 'error'))
})

// ── Pestaña «Añadir» ──
let seleccion = null
let turnoBusqueda = 0

function variantesDeValor(clave, market = mercado) {
  if (market === 'JP' && clave in RAREZAS_JP) return formasDeRarezaJp(clave)
  const traducciones = [CATEGORIAS_ES, TIPOS_ES, ENTRENADORES_ES, RAREZAS_ES]
    .map((m) => m[clave])
    .filter((v) => v && v !== clave)
  return [...new Set([clave, ...traducciones, ...formasDeRareza(clave)])]
}

const COLUMNAS_BUSCAR = 'id,market,set_id,local_id,name,name_es,name_en,image_path,image_scrydex,image_tcggo,rarity,rarity_en,category,variants,types,trainer_type,illustrator,dex_ids,tcg_sets(id,name,name_en,serie_id,serie_name_en,release_date,tcg_online_code,oculto)'

function opcionesDeBuscar({ filtros: fcat = null, market = mercado, sets = null, ...resto } = {}) {
  return {
    ...resto,
    columnas: COLUMNAS_BUSCAR,
    market,
    sets: sets || (() => setsPara(market)),
    filtrar: (q) => {
      for (const g of FILTROS_CATALOGO) {
        const puestos = [...(fcat?.[g.id] || [])].flatMap((v) => variantesDeValor(v, market))
        if (!puestos.length) continue
        // La rareza está en dos columnas, y el japonés solo rellena la inglesa: preguntando por la otra no salía ninguna.
        q = g.id === 'rarity' ? q.or(filtroDeRareza(puestos, market)) : g.array ? q.overlaps(g.columna, puestos) : q.in(g.columna, puestos)
      }
      return q
    },
  }
}

function buscarCartas(texto, limite = 60, opciones = {}) {
  return buscarCartasComun(texto, limite, opcionesDeBuscar(opciones))
}

async function setsPara(market) {
  if (market === mercado) return cargarSets().catch(() => [])
  return cargarSetsDeTodos().catch(() => []).then((xs) => xs.filter((s) => (s.market || 'WEST') === market))
}

function buscarPorIlustrador(texto, limite = 60, { market = mercado } = {}) {
  return buscarPorIlustradorComun(texto, limite, { columnas: COLUMNAS_BUSCAR, market })
}

async function buscar() {
  const texto = normalizeSearch($('mcBuscar').value)
  const mio = ++turnoBusqueda
  if (!esMia || texto.length < 2) {
    $('mcCatalogo').classList.add('hidden')
    $('mcAnadirResultados').innerHTML = ''
    return
  }
  $('mcCatalogo').classList.remove('hidden')
  let lista
  try {
    lista = await buscarCartas(texto)
  } catch (error) {
    if (mio !== turnoBusqueda) return
    $('mcAnadirResultados').innerHTML = `<p class="subtext">${escapeHtml(error.message)}</p>`
    return
  }
  if (mio !== turnoBusqueda) return
  $('mcAnadirResultados').innerHTML = lista.length
    ? lista
        .map((c) => {
          const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
          return `<button type="button" class="mc-resultado" data-carta="${escapeHtml(c.id)}">
            ${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}
            <span class="mc-resultado-nombre">${escapeHtml(nombreDe(c))}</span>
            <span class="mc-resultado-set">${escapeHtml(nombreDeSet(c.tcg_sets) || c.set_id)} · ${escapeHtml(c.local_id)}</span>
          </button>`
        })
        .join('')
    : '<p class="subtext">No encuentro ninguna carta con ese nombre.</p>'
  buscar.ultimas = new Map(lista.map((c) => [c.id, c]))
}

async function elegir(cardId) {
  const c = buscar.ultimas?.get(cardId)
  if (!c) return
  seleccion = c
  const escaneoElegida = atributosDeEscaneo(cadenaDeEscaneo(c))
  $('mcAnadirElegida').innerHTML = `${escaneoElegida ? `<img ${escaneoElegida} alt="" width="245" height="342" loading="lazy" />` : ''}
    <div><strong>${escapeHtml(nombreDe(c))}</strong><p class="subtext">${escapeHtml(nombreDeSet(c.tcg_sets))} · ${escapeHtml(c.local_id)}</p><p class="subtext" id="mcAnadirPrecio">Buscando precio…</p></div>`
  const vs = variantesParaEditar(c, null)
  $('mcAnadirVariante').innerHTML = opciones(vs, vs.some((v) => v.id === 'normal') ? 'normal' : vs[0]?.id)
  void completarVersionesDe(c).then((hay) => {
    if (!hay || seleccion !== c) return
    const puesta = $('mcAnadirVariante').value
    $('mcAnadirVariante').innerHTML = opciones(variantesParaEditar(c, puesta), puesta)
  })
  $('mcAnadirForm').classList.remove('hidden')
  $('mcAnadirForm').scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  const v = await datos.preciosEnVivo(c.id)
  if (seleccion?.id !== c.id) return
  if (v) vivos.set(c.id, v)
  const p = datos.precioDeLinea({ card_id: c.id, variante: $('mcAnadirVariante').value }, guardados, vivos)
  // Con el idioma con el que se va a añadir (589): «Desde 140 € en español».
  $('mcAnadirPrecio').textContent = datos.tieneCifras(p) ? resumenDePrecio(p, $('mcTocarIdioma')?.value || idiomaDeLaVista()) : 'Sin precio.'
}

async function anadirSeleccion(e) {
  e.preventDefault()
  if (!seleccion) return
  const boton = $('mcAnadirBoton')
  boton.disabled = true
  try {
    const nueva = await datos.anadir(sesion.user.id, {
      card_id: seleccion.id,
      idioma: $('mcAnadirIdioma').value,
      estado: $('mcAnadirEstado').value,
      variante: $('mcAnadirVariante').value,
      cantidad: Math.max(1, Math.min(999, Math.round(Number($('mcAnadirCantidad').value) || 1))),
    }, mercado)
    meterLinea(nueva, seleccion)
    cartas.set(seleccion.id, seleccion)
    showToast(`${nombreDe(seleccion)} añadida${textoTachados(datos.deseosTachadosPor(nueva))}.`, 'success')
    $('mcAnadirCantidad').value = 1
    repintar()
  } catch (err) {
    showToast(err.message, 'error')
  } finally {
    boton.disabled = false
  }
}

let eligiendo = null
function elegirCarta({ titulo = '', alElegir, alCancelar = null } = {}) {
  eligiendo = { alElegir, alCancelar }
  $('mcEligiendoTexto').textContent = titulo
  $('mcEligiendo')?.classList.remove('hidden')
  cambiarPestania('buscar')
  if (window.matchMedia?.('(pointer: fine)').matches) $('mcBuscarTodo')?.focus({ preventScroll: true })
}
function dejarDeElegir() {
  eligiendo = null
  $('mcEligiendo')?.classList.add('hidden')
}

function centrarPestaniaActiva() {
  const menu = $('mcMenu')
  const activa = menu?.querySelector('[data-pestania].activa')
  if (!activa || menu.scrollWidth <= menu.clientWidth) return
  menu.scrollLeft = Math.max(0, activa.offsetLeft - (menu.clientWidth - activa.offsetWidth) / 2)
}

const PANEL_DE_CARTAS = { pokedex: 'mcPanelPokedex', carpetas: 'mcPanelCarpetas', productos: 'mcPanelProductos' }
function ponerPestanasDeCartas(nueva) {
  const fila = $('mcCartasPestanas')
  if (!fila) return
  const sitio = nueva === 'album' ? document.querySelector('#mcEstanteriaZona .mc-estanteria-cabeza') : $(PANEL_DE_CARTAS[nueva])
  if (sitio && fila.parentNode !== sitio) sitio.prepend(fila)
}

// ¿Es la colección de otra persona (`?u=` de alguien que no eres tú)? (1515)
const coleccionAjena = () => Boolean(params.get('u')) && !esMia && Boolean(dueno)

function cambiarPestania(nueva, { push = true } = {}) {
  // En la app (1651) las vistas del Panel son pantallas suyas, con su «‹».
  if (push && VISTAS_APARTE.includes(nueva) && nueva !== pestania && document.documentElement.classList.contains('en-app') && !document.documentElement.dataset.parte) return void location.assign(`/mi-coleccion?ver=${nueva}&parte=1`)
  // Salir de Buscar deja de elegir: el bolsillo se queda como estaba.
  if (eligiendo && nueva !== 'buscar') dejarDeElegir()
  const otra = nueva !== pestania
  // Lo seleccionado es de la rejilla que estabas mirando.
  if (otra && marcadasAhora()) modoMarcar(false)
  pestania = nueva
  for (const b of document.querySelectorAll('[data-pestania]')) {
    const activa = (b.dataset.pestania === nueva || (b.dataset.tambien || '').split(' ').includes(nueva)) && !(coleccionAjena() && b.closest('#mcMenu'))
    b.classList.toggle('activa', activa)
    // Las de Cartas (1366) son botones de una fila, no pestañas de un menú.
    b.setAttribute(b.closest('.mc-cartas-pestanas') ? 'aria-pressed' : 'aria-selected', String(activa))
  }
  for (const b of document.querySelectorAll('[data-ajena-pestania]')) {
    const delMenu = document.querySelector(`#mcMenu [data-pestania="${b.dataset.ajenaPestania}"]`)
    b.setAttribute('aria-pressed', String(b.dataset.ajenaPestania === nueva || (delMenu?.dataset.tambien || '').split(' ').includes(nueva)))
  }
  ponerPestanasDeCartas(nueva)
  centrarPestaniaActiva()
  esqueletoDelPanel()
  for (const [id, nombre] of [['mcPanelCartas', 'cartas'], ['mcPanelAlbum', 'album'], ['mcPanelResumen', 'resumen'], ['mcPanelCarpetas', 'carpetas'], ['mcPanelPokedex', 'pokedex'], ['mcPanelBuscar', 'buscar'], ['mcPanelCambios', 'cambios'], ['mcPanelQuiero', 'quiero'], ['mcPanelProductos', 'productos'], ['mcPanelMercado', 'mercado'], ['mcPanelMovimientos', 'movimientos'], ['mcPanelRanking', 'ranking'], ['mcPanelAnadidas', 'anadidas'], ['mcPanelEstadisticas', 'estadisticas'], ['mcPanelColores', 'colores'], ['mcPanelIlustradores', 'ilustradores']]) {
    $(id)?.classList.toggle('hidden', nombre !== nueva)
  }
  if (nueva === 'cartas' && cartasPendientes) pintarCartas()
  const url = new URL(location.href)
  $('mcResumenNota')?.classList.toggle('hidden', nueva !== 'resumen')
  $('mcFuente')?.classList.toggle('hidden', !['cartas', ...VISTAS_DEL_PANEL].includes(nueva))
  pintarCabecera(nueva)
  if (nueva === PESTANA_POR_DEFECTO) url.searchParams.delete('ver')
  else url.searchParams.set('ver', nueva)
  if (nueva !== 'carpetas') url.searchParams.delete('album')
  if (nueva !== 'album') url.searchParams.delete('set')
  if (nueva !== 'pokedex') for (const k of ['dex', 'mec', 'por', 'cameos']) url.searchParams.delete(k)
  if (nueva !== 'anadidas') url.searchParams.delete('sin')
  history.replaceState(null, '', url)
  // La campanita mira si algún aviso apuntaba a esta vista (1262).
  window.dispatchEvent(new Event('pd-ruta-cambiada'))
  if (push && otra) window.scrollTo({ top: 0, behavior: 'instant' })
  if (nueva === 'carpetas' && !albumesAbiertos && esMia) {
    albumesAbiertos = true
    albumes.entrar(params.get('album'))
  }
  if (nueva === 'album' && !album.set) pintarEstanteria()
  if (nueva === 'resumen') {
    pintarResumenPanel()
    void pintarVistazos()
  }
  if (nueva === 'estadisticas') void panel().then((m) => m.pintarEstadisticas()).catch((err) => { const p = $('mcPanelEstadisticas'); if (p) p.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>` })
  else if (VISTAS_DEL_PANEL.includes(nueva)) void import('./mi-coleccion/movimientos.js').then((m) => m.abrir(ctxPanel, nueva)).catch((err) => { const p = $({ ranking: 'mcPanelRanking', anadidas: 'mcPanelAnadidas' }[nueva] || 'mcPanelMovimientos'); if (p) p.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>` })
  if (nueva === 'colores' || nueva === 'ilustradores') {
    const id = nueva === 'colores' ? 'mcPanelColores' : 'mcPanelIlustradores'
    void import(`./mi-coleccion/tus-${nueva}.js`).then((m) => m.abrir(ctxPanel)).catch((err) => { const p = $(id); if (p) p.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>` })
  }
  if (nueva === 'cambios' && esMia) abrirCambios()
  if (nueva === 'quiero' && esMia) void abrirQuiero()
  if (nueva === 'mercado') void abrirMercado()
  if (['mercado', 'quiero', 'cambios'].includes(nueva)) void contarDeseosYCambios()
  if (nueva === 'carpetas') abrirCarpetas()
  // Los productos (762): su módulo entra al abrir la pestaña.
  if (nueva === 'productos') void import('./mi-coleccion/productos.js').then((m) => m.abrir(contexto)).catch((err) => { $('mcProdRejilla').innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>` })
  if (nueva === 'pokedex') abrirPokedex()

}

let carpetas = null
let carpetasLista = []
let carpetasResumen = new Map()
let carpetaAbierta = null

async function pintarQuienLaTiene(cardId) {
  const bloque = $('mcEdQuienBloque')
  const hueco = $('mcEdQuien')
  if (!bloque || !hueco || !cardId) return
  // Y las tiendas que la tienen (1069), aparte: no es «de los que sigues».
  import('./en-tiendas.js').then((m) => m.pintarEnTiendas($('mcEdTiendas'), cardId, { sigue: () => $('mcEditor').open && cartaAbierta === cardId })).catch(() => {})
  bloque.classList.add('hidden')
  let gente = []
  try {
    gente = await datos.quienLaTiene(cardId, { todos: true })
  } catch {
    return
  }
  if (!$('mcEditor').open || cartaAbierta !== cardId) return
  if (!gente.length) return
  bloque.classList.remove('hidden')
  const total = Number(gente[0]?.total) || gente.length
  const persona = (g) => {
    const nombre = g.display_name || g.username || 'Alguien'
    const da = Number(g.da) || 0
    return `<a class="mc-quien-persona" href="${escapeHtml(profileUrl(g) + (da ? `${profileUrl(g).includes('?') ? '&' : '?'}ver=cambios` : ''))}"${atributosDeRango(g)}>
        <span class="mc-quien-arriba"><span class="mini-avatar" style="${avatarStyle(g)}">${g.avatar_url ? '' : escapeHtml(getInitial(nombre))}</span><span class="mc-quien-nombre">${escapeHtml(nombre)}</span></span>
        <span class="mc-quien-abajo"><span class="mc-quien-cuantas">×${Number(g.copias) || 1}</span>${da ? '<span class="mc-quien-da">la da</span>' : g.sigues ? '<span class="mc-quien-sigues">la sigues</span>' : ''}</span>
      </a>`
  }
  const mas = gente.length - 6
  hueco.innerHTML = gente.slice(0, 6).map(persona).join('')
    + (mas > 0 ? `<button type="button" class="mc-quien-mas" data-quien-mas>Ver ${mas} más</button>` : '')
    + (total > gente.length ? `<p class="mc-quien-pie">Y ${total - gente.length} más que la tienen.</p>` : '')
  hueco.querySelector('[data-quien-mas]')?.addEventListener('click', (e) => {
    e.currentTarget.insertAdjacentHTML('beforebegin', gente.slice(6).map(persona).join(''))
    e.currentTarget.remove()
  }, { once: true })
}

const ctxCarpetas = {
  get carpetas() { return carpetas },
  set carpetas(x) { carpetas = x },
  get carpetasLista() { return carpetasLista },
  set carpetasLista(x) { carpetasLista = x },
  get carpetasResumen() { return carpetasResumen },
  set carpetasResumen(x) { carpetasResumen = x },
  get carpetaAbierta() { return carpetaAbierta },
  set carpetaAbierta(x) { carpetaAbierta = x },
  get lineas() { return lineas },
  get cartas() { return cartas },
  get pestania() { return pestania },
  lineaHtml, cambiarPestania,
}
let carpetasMod = null
const carpetasModulo = () => carpetasMod ? Promise.resolve(carpetasMod) : import('./mi-coleccion/carpetas-ui.js').then((m) => { m.montar(ctxCarpetas); carpetasMod = m; return m })
function abrirCarpetas() { return carpetasModulo().then((m) => m.abrirCarpetas()).catch((err) => { const caja = $('mcCarpetasPanel'); if (caja) caja.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>` }) }
function recargarCarpetas() { return carpetasModulo().then((m) => m.recargarCarpetas()) }
function pintarCameosDeLaFicha(c) {
  const caja = $('mcEdCameos')
  caja?.classList.add('hidden')
  if (caja && c?.id) import('./cameos.js').then((m) => m.pintarCameos(caja, c)).catch(() => {})
}
function pintarAlbumesDeLaFicha(c, l) {
  const caja = $('mcEdAlbumes')
  if (!caja) return
  if (!sesion || sesion.local || !c?.id) return void caja.classList.add('hidden')
  import('./en-tus-albumes.js')
    .then((m) => m.pintarEnTusAlbumes(caja, { carta: c, userId: sesion.user.id, variante: l?.id ? l.variante || null : null }))
    .catch(() => caja.classList.add('hidden'))
}

const ctxPokedex = {
  get pokedex() { return pokedex },
  set pokedex(x) { pokedex = x },
  get pokedexCargada() { return pokedexCargada },
  set pokedexCargada(x) { pokedexCargada = x },
  get totalesPokedex() { return totalesPokedex },
  set totalesPokedex(x) { totalesPokedex = x },
  get especieAbierta() { return especieAbierta },
  set especieAbierta(x) { especieAbierta = x },
  get pdxSoloMios() { return pdxSoloMios },
  set pdxSoloMios(x) { pdxSoloMios = x },
  get pdxSoloFaltan() { return pdxSoloFaltan },
  set pdxSoloFaltan(x) { pdxSoloFaltan = x },
  get pdxIdioma() { return pdxIdioma },
  set pdxIdioma(x) { pdxIdioma = x },
  get mercado() { return mercado },
  get lineas() { return lineas },
  get cartas() { return cartas },
  get album() { return album },
  // Para «Seleccionar» en la barra de una especie (1054).
  get esMia() { return esMia },
  get sesion() { return sesion },
  params, AYUDAS,
  rotularVer, idiomasDeLaVista, masHtml, nombreDe, tengoDe, precioDeCarta: precioDeCartaDelAlbum, cargarPreciosDe, versionesQueTienes, marcaDeTengoHtml, quieroHtml, laQuieres, pintarVistas, pintarIconos, irA, corregirConVersiones, subirNivel, pintarVistaVariantes,
}
let pdxMod = null
const pokedexModulo = () => pdxMod ? Promise.resolve(pdxMod) : import('./mi-coleccion/pokedex-ui.js').then((m) => { m.montar(ctxPokedex); pdxMod = m; return m })
function abrirPokedex() { return pokedexModulo().then((m) => m.abrirPokedex()).catch((err) => { const caja = $('mcPokedexPanel'); if (caja) caja.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>` }) }
function pintarPokedex() { return pdxMod ? pdxMod.pintarPokedex() : pokedexModulo().then((m) => m.pintarPokedex()) }
function pintarEspecie(...a) { return pokedexModulo().then((m) => m.pintarEspecie(...a)) }
// Sin el módulo no hay especie abierta: la ficha busca en lo demás.
const cartasDeLaEspecieAhora = () => (pdxMod ? pdxMod.cartasDeLaEspecieAhora() : [])

const lineasDeTodas = () => (lineasTodo.length ? lineasTodo : lineas)
const loQueDoy = () => lineasDeTodas().filter((l) => Number(l.cambio) > 0)
const cartaDeDoy = (l) => (lineasTodo.length ? cartaDeLineaTodo(l) : null) || cartas.get(l.card_id)

let mercadoMod = null
async function abrirFichaDeCambios(cardId, opciones) {
  try {
    mercadoMod = mercadoMod || (await import('./mi-coleccion/mercado.js'))
    await mercadoMod.abrirFichaDe(contexto, cardId, opciones)
  } catch (err) {
    // Dos despliegues mezclados (la 910): recarga sola, sin el error a la vista.
    if (await import('./error-log.js').then((m) => m.recargarSiDesajuste(err), () => false)) return
    showToast(err.message, 'error')
  }
}
function iniciarMercadoSinCuenta() {
  dueno = null
  esMia = false
  $('mcTitulo').textContent = 'Mercado de cambios'
  document.title = 'Mercado de cambios — PokeDoc'
  for (const id of ['mcResumen', 'mcResumenNota', 'mcCargando', 'mcCompartir']) $(id)?.classList.add('hidden')
  document.querySelector('.mc-pestanias')?.classList.add('hidden')
  $('mcMercadoEntrar')?.classList.remove('hidden')
  if ($('mcMercadoEntrarEnlace')) $('mcMercadoEntrarEnlace').href = contexto.urlDeRegistro()
  cambiarPestania('mercado', { push: false })
}
// El de la versión que pides (1047): la Holo no cuesta lo que la Normal.
function precioDeDeseo(d) {
  const l = { card_id: d.card_id, cantidad: 1, variante: d.variante || 'normal', idioma: d.idioma || 'es' }
  return valorDeLinea(l, precioDe(l)) ?? null
}
const ctxDeseos = {
  pTodo,
  cartasDeFuera,
  preciosDeFuera,
  get cambios() {
    return cambios
  },
  set cambios(x) {
    cambios = x
  },
  get cartas() {
    return cartas
  },
  set cartas(x) {
    cartas = x
  },
  get deseos() {
    return deseos
  },
  set deseos(x) {
    deseos = x
    refrescarCorazones()
  },
  get dueno() {
    return dueno
  },
  set dueno(x) {
    dueno = x
  },
  get esMia() {
    return esMia
  },
  set esMia(x) {
    esMia = x
  },
  get favoritos() {
    return favoritos
  },
  set favoritos(x) {
    favoritos = x
  },
  get guardados() {
    return guardados
  },
  set guardados(x) {
    guardados = x
  },
  get mercado() {
    return mercado
  },
  set mercado(x) {
    mercado = x
  },
  get mercadoMod() {
    return mercadoMod
  },
  set mercadoMod(x) {
    mercadoMod = x
  },
  get pestania() {
    return pestania
  },
  set pestania(x) {
    pestania = x
  },
  get sesion() {
    return sesion
  },
  set sesion(x) {
    sesion = x
  },
  get vista() {
    return vista
  },
  set vista(x) {
    vista = x
  },
  get cartaDeDoy() {
    return cartaDeDoy
  },
  set cartaDeDoy(x) {
    cartaDeDoy = x
  },
  get contexto() {
    return contexto
  },
  set contexto(x) {
    contexto = x
  },
  get lineasDeTodas() {
    return lineasDeTodas
  },
  set lineasDeTodas(x) {
    lineasDeTodas = x
  },
  get loQueDoy() {
    return loQueDoy
  },
  set loQueDoy(x) {
    loQueDoy = x
  },
  get nombreDe() {
    return nombreDe
  },
  set nombreDe(x) {
    nombreDe = x
  },
  get precioDe() {
    return precioDe
  },
  set precioDe(x) {
    precioDe = x
  },
  buscarCartas,
  buscarPorIlustrador,
  cambiarLinea,
  cambiarPestania,
  cargarSetsDeTodos,
  elegirCarta,
  gruposPorExpansion,
  repetidas,
  precioDeDeseo,
  iniciarMercadoSinCuenta,
  // «Hacer un álbum» desde La quiero (1031): se pasa a Álbumes y se crea.
  albumDeLaQuiero: async () => {
    cambiarPestania('carpetas')
    await albumes.crearBinderDeLaQuiero()
  },
}
let deseosMod = null
const deseosModulo = () =>
  deseosMod ? Promise.resolve(deseosMod) : import('./mi-coleccion/deseos.js').then((m) => { m.montar(ctxDeseos); deseosMod = m; return m })
function abrirCambios(...a) {
  return deseosMod ? deseosMod.abrirCambios(...a) : deseosModulo().then((m) => m.abrirCambios(...a))
}
function abrirMercado(...a) {
  return deseosMod ? deseosMod.abrirMercado(...a) : deseosModulo().then((m) => m.abrirMercado(...a))
}
function completarCartasDeFuera(...a) {
  return deseosMod ? deseosMod.completarCartasDeFuera(...a) : deseosModulo().then((m) => m.completarCartasDeFuera(...a))
}
function pedirQuienTiene(...a) {
  return deseosMod ? deseosMod.pedirQuienTiene(...a) : deseosModulo().then((m) => m.pedirQuienTiene(...a))
}
function pedirQuienBusca(...a) {
  return deseosMod ? deseosMod.pedirQuienBusca(...a) : deseosModulo().then((m) => m.pedirQuienBusca(...a))
}
function quererCarta(...a) {
  return deseosMod ? deseosMod.quererCarta(...a) : deseosModulo().then((m) => m.quererCarta(...a))
}
async function quererVarias(ids) {
  if (sesion?.local) { pedirCuenta('apuntar las cartas que quieres'); return null }
  const cambios = await import('./mi-coleccion/cambios.js')
  const { preguntarDeseo } = await import('./idioma-deseo.js')
  if (!Array.isArray(deseos)) await cargarDeseos().catch(() => {})
  const ya = new Set((Array.isArray(deseos) ? deseos : []).map((d) => d.card_id))
  const nuevasIds = [...new Set(ids)].filter((id) => !ya.has(id))
  if (!nuevasIds.length) return 0
  const markets = nuevasIds.map((id) => cartaPorId(id)?.market || mercado)
  const soloJapon = markets.every((m) => m === 'JP')
  const r = await preguntarDeseo({ nombre: nuevasIds.length === 1 ? nombreDe(cartaPorId(nuevasIds[0])) || '' : `${nuevasIds.length} cartas`, market: soloJapon ? 'JP' : 'WEST', varias: nuevasIds.length > 1 ? nuevasIds.length : 0 })
  if (r === undefined) return null
  const { idiomasPara } = await import('./deseo-idiomas.js')
  let nuevas = 0
  for (const [i, id] of nuevasIds.entries()) {
    let entro = false
    for (const idioma of idiomasPara(r.idiomas, markets[i])) {
      try {
        const d = await cambios.anadirDeseo({ user_id: sesion.user.id, card_id: id, idioma })
        if (Array.isArray(deseos)) deseos = [d, ...deseos]
        entro = true
      } catch (err) {
        if (!err.yaEstaba) throw err
      }
    }
    if (entro) nuevas++
  }
  refrescarCorazones()
  return nuevas
}
function quitarDeseosDe(...a) {
  return deseosMod ? deseosMod.quitarDeseosDe(...a) : deseosModulo().then((m) => m.quitarDeseosDe(...a))
}
function pintarCuentasDeDeseos(...a) {
  return deseosMod ? deseosMod.pintarCuentasDeDeseos(...a) : deseosModulo().then((m) => m.pintarCuentasDeDeseos(...a))
}
function contarDeseosYCambios(...a) {
  return deseosMod ? deseosMod.contarDeseosYCambios(...a) : deseosModulo().then((m) => m.contarDeseosYCambios(...a))
}
function cargarDeseos(...a) {
  return deseosMod ? deseosMod.cargarDeseos(...a) : deseosModulo().then((m) => m.cargarDeseos(...a))
}
function abrirQuiero(...a) {
  return deseosMod ? deseosMod.abrirQuiero(...a) : deseosModulo().then((m) => m.abrirQuiero(...a))
}
function ponerVistaDeseos(...a) {
  return deseosMod ? deseosMod.ponerVistaDeseos(...a) : deseosModulo().then((m) => m.ponerVistaDeseos(...a))
}
function cambiarLoQueDoy(...a) {
  return deseosMod ? deseosMod.cambiarLoQueDoy(...a) : deseosModulo().then((m) => m.cambiarLoQueDoy(...a))
}
function ponerMasParaCambio(...a) {
  return deseosMod ? deseosMod.ponerMasParaCambio(...a) : deseosModulo().then((m) => m.ponerMasParaCambio(...a))
}
function pintarLoseta(...a) {
  return deseosMod ? deseosMod.pintarLoseta(...a) : deseosModulo().then((m) => m.pintarLoseta(...a))
}
function cambiarDeseoDeBaldosa(...a) {
  return deseosMod ? deseosMod.cambiarDeseoDeBaldosa(...a) : deseosModulo().then((m) => m.cambiarDeseoDeBaldosa(...a))
}
function compartirLoQueDoy(...a) {
  return deseosMod ? deseosMod.compartirLoQueDoy(...a) : deseosModulo().then((m) => m.compartirLoQueDoy(...a))
}

function repintar() {
  if (sesion?.local) pintarFranjaLocal()
  pintarResumen()
  pintarFiltros()
  if (pestania === 'cartas') pintarCartas()
  else cartasPendientes = true
  if (album.set) pintarAlbum()
  if (pestania === 'resumen') pintarResumenPanel()
  if (pestania === 'resumen') void pintarVistazos()
  if (pestania === 'cambios' && esMia) abrirCambios()
  if (pestania === 'quiero' && esMia) void abrirQuiero()
  if (pestania === 'mercado') mercadoMod?.repintar()
  if (['mercado', 'quiero', 'cambios'].includes(pestania)) pintarCuentasDeDeseos()
  if (pestania === 'pokedex') abrirPokedex()
  if (pestania === 'carpetas') albumes.repintarSiAbierto()
}

function pintarIconos() {
  for (const el of document.querySelectorAll('[data-icono]')) {
    // La flechita del desplegable (`.mc-boton-v`) no es SU icono (1570: el
    // botón «Filtros» de Expansiones se quedaba sin él y con el texto apretado).
    if (el.querySelector(':scope > svg:not(.mc-boton-v)')) continue
    const dibujar = ICONOS_COLECCION[el.dataset.icono] || icons[el.dataset.icono]
    if (dibujar) el.insertAdjacentHTML('afterbegin', dibujar(18))
  }
}

// ── IMPORTAR, EXPORTAR Y LA IMAGEN (1011): ./mi-coleccion/extras.js, por import() ──
const ctxExtras = {
  get sesion() { return sesion },
  get mercado() { return mercado },
  get dueno() { return dueno },
  get lineasTodo() { return lineasTodo },
  get lineas() { return lineas },
  get cartasTodo() { return cartasTodo },
  get cartas() { return cartas },
  get resumenHero() { return resumenHero },
  cargarColeccion, repintar, pTodo, masValiosas, nombreDe, cargarSets, tengoDe,
  // Importar a «La quiero» (1459): la lista en memoria se vuelve a pedir.
  olvidarDeseos() { deseos = null },
}
let extrasMod = null
const extrasModulo = () => extrasMod ? Promise.resolve(extrasMod) : import('./mi-coleccion/extras.js').then((m) => { m.montar(ctxExtras); extrasMod = m; return m })

function enganchar() {
  pintarIconos()
  // El selector de catálogo (tanda 437), en los tres sitios a la vez.
  pintarVistas()
  document.addEventListener('change', (e) => {
    const sel = e.target.closest?.('.mc-mercado')
    if (sel) void cambiarVista(sel.value)
  })
  for (const b of document.querySelectorAll('[data-pestania]')) b.addEventListener('click', () => {
    if (coleccionAjena() && b.closest('#mcMenu')) {
      location.href = b.dataset.pestania === PESTANA_POR_DEFECTO ? '/mi-coleccion' : `/mi-coleccion?ver=${encodeURIComponent(b.dataset.pestania)}`
      return
    }
    if (b.dataset.pestania === pestania && subirNivel()) return
    cambiarPestania(b.dataset.pestania)
  })
  for (const b of document.querySelectorAll('[data-ir-pestania]')) b.addEventListener('click', () => cambiarPestania(b.dataset.irPestania))
  // El escáner desde el vacío (729): el mismo botón que el de Buscar.
  for (const b of document.querySelectorAll('[data-vacio-escanear]')) b.addEventListener('click', () => void abrirEscaner())

  let esperaCatalogo = null
  for (const id of ['mcBuscar', 'mcFiltroSet', 'mcFiltroIdioma']) {
    $(id).addEventListener(id === 'mcBuscar' ? 'input' : 'change', () => {
      pintarCartas()
      pintarCuentaDeFiltros()
      if (id !== 'mcBuscar') return
      clearTimeout(esperaCatalogo)
      esperaCatalogo = setTimeout(buscar, 250)
    })
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('#mcImportarAbrir, .mc-importar-abrir, #mcExportar, #mcImagenCrear')
    if (!b) return
    void extrasModulo().then((m) => m.pulsar(b)).catch((err) => showToast(err.message || 'No se ha podido cargar.', 'error'))
  })
  // El informe en PDF (1413): su módulo entra al pulsarlo.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#mcInforme')
    if (!b) return
    void import('./mi-coleccion/informe.js').then((m) => m.hacerInforme(ctxPanel, b)).catch((err) => showToast(err.message || 'No se ha podido hacer el informe.', 'error'))
  })

  $('mcEdMas')?.addEventListener('click', () => {
    if (!cartaAbierta) return
    const l = lineaDeLaFicha()
    if (l && l.card_id === cartaAbierta && modoTienda && l.gradeo) abrirAnadir(cartaAbierta, l.variante || null, { gradeo: l.gradeo, idioma: l.idioma })
    else if (l && l.card_id === cartaAbierta) void sumarCopia(l, 1)
    else abrirAnadir(cartaAbierta, versionDeLaFicha)
  })
  $('mcEdMenos')?.addEventListener('click', () => {
    const l = lineaDeLaFicha()
    if (l) void sumarCopia(l, -1)
  })
  $('mcEdAnadirOtra')?.addEventListener('click', () => cartaAbierta && abrirAnadir(cartaAbierta))
  $('mcEdVersion')?.addEventListener('click', () => {
    const lista = $('mcEdVersiones')
    const abrir = lista.classList.contains('hidden')
    lista.classList.toggle('hidden', !abrir)
    $('mcEdVersion').setAttribute('aria-expanded', String(abrir))
  })
  $('mcEdVersiones')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-version]')
    if (!b || !cartaAbierta) return
    const mia = misLineasDe(cartaAbierta).find((x) => (x.variante || 'normal') === b.dataset.version)
    if (mia) abrirEditor(mia)
    else {
      cerrarSubhojas()
      abrirAnadir(cartaAbierta, b.dataset.version)
    }
  })
  $('mcEdCompartir')?.addEventListener('click', async () => {
    const c = cartaPorId(cartaAbierta)
    if (!c) return
    const url = new URL(rutaDeCarta(c), location.origin).href
    const titulo = `${nombreDe(c)} · PokeDoc`
    try {
      if (navigator.share) await navigator.share({ title: titulo, url })
      else {
        await navigator.clipboard.writeText(url)
        showToast('Enlace copiado.', 'success')
      }
    } catch (err) {
      if (err?.name !== 'AbortError') showToast('No se ha podido compartir. Copia la dirección de la ficha completa.', 'error')
    }
  })
  $('mcEdSepararBtn')?.addEventListener('click', () => void separarCopia())
  $('mcEdOtrasCopias')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-linea-otra]')
    const otra = b && (lineas.find((x) => x.id === b.dataset.lineaOtra) || lineasTodo.find((x) => x.id === b.dataset.lineaOtra))
    if (otra) abrirEditor(otra)
  })
  $('mcAdCerrar')?.addEventListener('click', () => $('mcAnadirDialogo').close())
  $('mcAnadirDialogo')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close() })
  segmentar($('mcAdEstado'), { etiqueta: 'Estado de la copia', corto: (o) => o.value })
  segmentar($('mcAdVariante'), { etiqueta: 'Versión de la copia' })
  // Otra versión: su foto y sus idiomas (1006).
  $('mcAdVariante')?.addEventListener('change', () => {
    pintarCartaDeAnadir()
    pintarIdiomasDeAnadir(anadir.idiomas || idiomasDeLaVista(), idiomaDeAnadir())
  })
  for (const ev of ['input', 'change']) $('mcAdCantidad')?.addEventListener(ev, rotularGuardar)
  $('mcAdIdiomas')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.mc-idioma-chip')
    if (!chip) return
    pintarIdiomasDeAnadir(anadir.idiomas || idiomasDeLaVista(), chip.dataset.idioma)
    $('mcAdIdiomas').querySelector(`[data-idioma="${CSS.escape(chip.dataset.idioma)}"]`)?.focus()
  })
  $('mcAdForm')?.addEventListener('submit', (e) => void guardarAnadir(e))

  $('mcEdQuitar')?.addEventListener('click', () => {
    $('mcEdCantidad').value = '0'
    guardarEditor()
  })
  $('mcEdEditar')?.addEventListener('click', () => {
    const bloque = $('mcEdCopiaBloque')
    const abierto = bloque.classList.contains('hidden')
    bloque.classList.toggle('hidden', !abierto)
    $('mcEdCopiaCampos').classList.toggle('hidden', !abierto)
    $('mcEdEditar').setAttribute('aria-expanded', String(abierto))
    const rotulo = $('mcEdEditar').querySelector('span') || $('mcEdEditar')
    rotulo.textContent = abierto ? 'Listo' : 'Editar'
  })
  $('mcEdQuitarResumen')?.addEventListener('click', () => $('mcEdQuitar')?.click())
  for (const i of document.querySelectorAll('#mcEditor [data-icono]')) i.innerHTML = icons[i.dataset.icono]?.(18) || ''
  engancharAvisos($('mcEdPrecioSeccion'), () => avisoDatos || {})
  // El corazón (751): pone o quita la carta abierta de «La quiero».
  for (const i of document.querySelectorAll('[data-icono-quiero]')) i.innerHTML = laQuiero.corazon(16)
  $('mcEdQuiero')?.addEventListener('click', async () => {
    const b = $('mcEdQuiero')
    const id = b.dataset.quiero
    if (sesion?.local) return pedirCuenta('apuntar las cartas que quieres')
    if (!id || !Array.isArray(deseos)) return
    // La loseta cambia ya (899); si la base dice que no, vuelve.
    const antes = deseos
    const carta = cartas.get(id) || cartasDeFuera.get(id) || null
    if (carta && carta.versiones === undefined && !deseos.some((d) => d.card_id === id)) await completarVersionesDe(carta).catch(() => {})
    try {
      deseos = await laQuiero.alternar({ userId: sesion.user.id, cardId: id, deseos, carta, alCambiar: (d) => { deseos = d; pintarLoseta(id); refrescarCorazones() } })
    } catch (err) {
      deseos = antes
      showToast(err.message, err.yaEstaba ? 'info' : 'error')
    }
    pintarLoseta(id)
    refrescarCorazones()
    if (pestania === 'quiero') void abrirQuiero()
  })

  // «La doy» (1583): lo mismo que el botón de /carta, con la lista de aquí.
  $('mcEdDoy')?.addEventListener('click', () => {
    if (sesion?.local) return pedirCuenta('marcar las cartas que das')
    const id = $('mcEdDoy').dataset.carta || cartaAbierta
    if (!id) return
    const mias = lineasDeLaCartaAbierta(id)
    if (!mias.length) {
      abrirAnadir(id, versionDeLaFicha)
      anadir.darla = true
      rotularGuardar()
      return
    }
    const guardar = async (l, v) => {
      const nueva = await datos.actualizar(l.id, { cambio: v })
      cambiarLinea(l.id, nueva)
      if ($('mcEditor').dataset.linea === l.id) $('mcEdCambio').value = String(v)
      return nueva
    }
    const alCambiar = () => { pintarDoyDeFicha(id); repintar() }
    const dadas = mias.reduce((a, l) => a + (Number(l.cambio) || 0), 0)
    if (mias.length === 1 && !dadas) {
      mias[0].cambio = 1
      pintarDoy($('mcEdDoy'), mias)
      return darUna(mias[0], { guardar, alCambiar })
    }
    abrirCualesDas(cartaPorId(id) || { id }, mias, { guardar, alCambiar })
  })

  // Cómo la quieres (1064): la fila de la ficha abre la ventana del corazón.
  $('mcEdDeseos')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cambiar-deseo-ficha]')
    if (b) void cambiarDeseoDeBaldosa(b.dataset.cambiarDeseoFicha, b.dataset.cambiarVersion || null)
  })

  $('mcEdNotaAbrir').addEventListener('click', () => {
    pintarNota($('mcEdNotas').value, true)
    $('mcEdNotas').focus()
  })
  $('mcEdNotaPuesta').addEventListener('click', () => {
    pintarNota($('mcEdNotas').value, true)
    $('mcEdNotas').focus()
  })
  $('mcEdNotaCerrar').addEventListener('click', () => pintarNota($('mcEdNotas').value, false))
  $('mcEdNotaQuitar').addEventListener('click', () => {
    $('mcEdNotas').value = ''
    pintarNota('', false)
    guardarEditor()
  })

  $('mcAbrirFiltros').addEventListener('click', () => {
    pintarGruposDeChips()
    $('mcPanelFiltros').showModal()
    pintarTiradores()
  })
  $('mcFiltrosCerrar').addEventListener('click', () => $('mcPanelFiltros').close())
  $('mcFiltrosVer').addEventListener('click', () => $('mcPanelFiltros').close())
  $('mcPanelFiltros').addEventListener('click', (e) => {
    if (e.target !== e.currentTarget) return
    const r = e.currentTarget.getBoundingClientRect()
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    if (!dentro) e.currentTarget.close()
  })
  for (const id of ['mcFiltroPrecioDesde', 'mcFiltroPrecioHasta']) {
    $(id)?.addEventListener('input', () => { pintarCartas(); pintarCuentaDeFiltros(); pintarTiradores() })
  }
  $('mcPrecioTiradorMin')?.addEventListener('input', () => moverTirador('min'))
  $('mcPrecioTiradorMax')?.addEventListener('input', () => moverTirador('max'))
  $('mcPrecioAtajos')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-precio-atajo]')
    if (!b) return
    const puesto = b.getAttribute('aria-pressed') === 'true'
    const [d, h] = b.dataset.precioAtajo.split('-')
    $('mcFiltroPrecioDesde').value = puesto ? '' : d
    $('mcFiltroPrecioHasta').value = puesto ? '' : h
    pintarCartas()
    pintarCuentaDeFiltros()
    pintarTiradores()
  })
  // Los chips los pinta la hoja entera, así que se escucha el panel.
  $('mcPanelFiltros').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip-filtro[data-grupo]')
    if (!chip) return
    const conjunto = filtros[chip.dataset.grupo]
    if (conjunto.has(chip.dataset.valor)) conjunto.delete(chip.dataset.valor)
    else conjunto.add(chip.dataset.valor)
    pintarGruposDeChips()
    pintarCartas()
    pintarCuentaDeFiltros()
  })
  $('mcAbrirOrden').addEventListener('click', () => {
    pintarHojaOrden()
    $('mcHojaOrden').showModal()
  })
  $('mcOrdenCerrar').addEventListener('click', () => $('mcHojaOrden').close())
  $('mcHojaOrden').addEventListener('click', (e) => {
    const sentido = e.target.closest('[data-sentido]')
    if (sentido) {
      sentidoElegido = sentido.dataset.sentido
      guardarOrdenYSentido('cartas', ordenElegido, sentidoElegido)
      pintarHojaOrden()
      pintarCartas()
      return
    }
    const criterio = e.target.closest('[data-orden]')
    if (criterio) {
      ordenElegido = criterio.dataset.orden
      sentidoElegido = sentidoNatural(ordenElegido)
      guardarOrdenYSentido('cartas', ordenElegido, sentidoElegido)
      pintarHojaOrden()
      pintarCartas()
      $('mcHojaOrden').close()
      return
    }
    // Pulsar fuera de la hoja la cierra, como el panel de filtros.
    const c = e.currentTarget.getBoundingClientRect()
    const dentro = e.clientX >= c.left && e.clientX <= c.right && e.clientY >= c.top && e.clientY <= c.bottom
    if (!dentro) e.currentTarget.close()
  })
  $('mcFiltrosLimpiar').addEventListener('click', limpiarFiltros)
  $('mcColumnaSets')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-columna-set]')
    if (!b) return
    $('mcFiltroSet').value = b.dataset.columnaSet
    $('mcFiltroSet').dispatchEvent(new Event('change'))
  })
  $('mcFiltroSet').addEventListener('change', pintarColumnaSets)
  filaDeCartas = montarFilaDeFiltros({
    caja: $('mcCartasBotones'),
    panel: $('mcPanelFiltros'),
    // Expansión y Más (1523): lo que antes solo abría la rueda.
    botones: ['rareza', 'tipo', 'version', 'idioma', 'precio', 'expansion', 'mas'],
    preparar: () => { pintarGruposDeChips(); pintarTiradores() },
    // «Limpiar» quita también lo escrito, como la ✕ de antes.
    limpiar: () => $('mcFiltrosQuitar')?.click(),
    buscador: $('mcBuscar'),
  })
  // En el ordenador, el panel es una columna fija junto a la rejilla (738).
  columnaFiltros = montarColumnaFiltros({ seccion: $('mcPanelCartas'), panel: $('mcPanelFiltros'), boton: $('mcAbrirFiltros'), cerrar: $('mcFiltrosCerrar'), alAbrir: () => { pintarGruposDeChips(); pintarTiradores() } })
  $('mcFiltrosQuitar').addEventListener('click', () => {
    $('mcBuscar').value = ''
    limpiarFiltros()
  })
  $('mcCartas').addEventListener('click', (e) => {
    if (marcadasAhora() && marcarEnAhora() === 'cartas') {
      const t = e.target.closest('.mc-carta[data-linea]')
      if (t) { e.preventDefault(); alternarLinea(t) }
      return
    }
    if (!e.target.closest('[data-ficha], [data-editar]')) return
    const l = lineas.find((x) => x.id === e.target.closest('[data-linea]').dataset.linea)
    if (!l) return
    fijarVecindario('mcCartas', '[data-linea]', 'linea', l.id)
    if ($('mcEditor').open) abrirEditor(l)
    else crecerDesde(e.target.closest('[data-linea]').querySelector('img'), () => abrirEditor(l))
  })
  $('mcFaltanCopiar')?.addEventListener('click', () => void copiarLoQueFalta())
  $('mcAlbumCompartir')?.addEventListener('click', () => {
    $('mcAlbumMenu')?.removeAttribute('open')
    if (!albumResumen) return
    import('./mi-coleccion/imagen-expansion.js')
      .then(({ compartirExpansion }) => compartirExpansion(albumResumen))
      .catch((err) => showToast(err?.message || 'No se ha podido compartir.', 'error'))
  })
  $('mcAlbumEnsenar')?.addEventListener('click', () => {
    $('mcAlbumMenu')?.removeAttribute('open')
    const mias = (album.cartas || []).filter((c) => tengoEnAlbum(c.id) > 0)
    if (!mias.length) return showToast('Todavía no tienes ninguna de esta colección.', 'error')
    abrirEnsenar(mias.map((c) => ({ fotos: cadenaDeEscaneo(c, null, 'high'), nombre: nombreDe(c), detalle: `${nombreDeSet(c.tcg_sets) || c.set_id} · ${c.local_id}` })))
  })

  $('mcPanelResumen')?.addEventListener('click', (e) => {
    // «Compartir» de Tu mes (1173): la imagen con el marco de redes.
    if (e.target.closest('[data-mes-compartir]')) return void panel().then((m) => m.compartirMes())
    const ir = e.target.closest('[data-ir-a]')
    if (ir) {
      if (ir.dataset.irA === 'album' && queSets !== 'empezadas') ponerQueSets?.('empezadas')
      // «N cartas sin apuntar lo que pagaste» (1173) abre Añadidas filtradas.
      if (ir.dataset.sin) {
        const u = new URL(location.href)
        u.searchParams.set('sin', ir.dataset.sin)
        history.replaceState(null, '', u)
      }
      return cambiarPestania(ir.dataset.irA)
    }
    const set = e.target.closest('[data-set]')
    if (!set) return
    if (set.dataset.market && set.dataset.market !== mercado) {
      location.href = `${location.pathname}?ver=album&set=${encodeURIComponent(set.dataset.set)}&catalogo=${encodeURIComponent(set.dataset.market)}`
      return
    }
    cambiarPestania('album')
    void abrirAlbum(set.dataset.set)
  })

  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-seleccionar]')) return
    void seleccionModulo().then((m) => m.modoMarcar(!m.marcadasAhora())).catch(() => showToast('No se ha podido cargar la selección.', 'error'))
  })

  // Las flechas y el cerrar de la ficha (tanda 422).
  $('mcEdAnterior')?.addEventListener('click', () => void abrirVecino(-1))
  $('mcEdSiguiente')?.addEventListener('click', () => void abrirVecino(1))
  const deLado = (paso) => {
    const flecha = $(paso > 0 ? 'mcEdSiguiente' : 'mcEdAnterior')
    if ($('mcEdPasos')?.hidden || !flecha || flecha.disabled) return
    void abrirVecino(paso).then(() => entrarPorElLado($('mcEdFoto'), paso))
  }
  if ($('mcEditor')) {
    engancharGestos($('mcEditor'), {
      anterior: () => deLado(-1),
      siguiente: () => deLado(1),
      cerrar: () => $('mcEdCerrar')?.click(),
      subir: () => $('mcEditor').classList.add('mc-editor-entera'),
      subhoja: () => (fichaAncha() ? null : [$('mcEdVersiones'), $('mcEdCopiaBloque')].find((x) => x && !x.classList.contains('hidden')) || null),
      cerrarSub: cerrarSubhojas,
    })
    $('mcEdSubvelo')?.addEventListener('click', cerrarSubhojas)
    $('mcEditor').addEventListener('close', () => $('mcEditor').classList.remove('mc-editor-entera'))
  }
  // Al cerrar con la «×», la carta vuelve a su hueco (796, MV12).
  $('mcEdCerrar')?.addEventListener('click', () => volverAlHueco(() => $('mcEditor').close()))
  $('mcEditor')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget && fichaAncha()) volverAlHueco(() => $('mcEditor').close())
  })
  document.addEventListener('pokedoc:lateral', () => void montarAlbumesLaterales())
  $('mcEditor').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    if (e.target.closest('input, select, textarea')) return
    e.preventDefault()
    void abrirVecino(e.key === 'ArrowRight' ? 1 : -1)
  })

  $('mcEditor').addEventListener('click', (e) => {
    if (e.target !== e.currentTarget) return
    const r = e.currentTarget.getBoundingClientRect()
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    if (!dentro) e.currentTarget.close()
  })

  $('mcCartas').addEventListener('pointerover', (e) => {
    const caja = e.target.closest('.mc-carta-foto')
    // En la rejilla, solo con ratón: con el dedo, el gesto es desplazarse.
    if (e.pointerType === 'touch' || !caja || caja.dataset.holoPuesto) return
    caja.dataset.holoPuesto = '1'
    import('./carta-holo.js').then(({ montarHolo }) => montarHolo(caja)).catch(() => {})
  })

  for (const b of document.querySelectorAll('.mc-contador-btn')) {
    b.addEventListener('click', () => {
      const campo = b.closest('.mc-contador-mando')?.querySelector('input')
      if (!campo) return
      const n = Math.round(Number(campo.value) || 0) + Number(b.dataset.paso)
      const tope = Number(campo.max)
      const suelo = Number(campo.min)
      campo.value = String(Math.min(Number.isFinite(tope) ? tope : 999, Math.max(Number.isFinite(suelo) ? suelo : 0, n)))
      campo.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }

  for (const id of ['mcEdIdioma', 'mcEdEstado', 'mcEdVariante', 'mcEdGradeoNota']) {
    $(id).addEventListener('change', () => guardarEditor())
  }
  $('mcEdGradeoCasa').addEventListener('change', (e) => {
    pintarNotaDeGradeo(e.target.value)
    guardarEditor()
  })
  for (const id of ['mcEdCantidad', 'mcEdCambio']) {
    $(id).addEventListener('change', () => guardarEditor())
  }
  for (const id of ['mcEdGradeo', 'mcEdValor', 'mcEdCompra', 'mcEdNotas']) {
    $(id).addEventListener('input', () => guardarEditor({ retardo: 600 }))
  }
  $('mcEditor').addEventListener('close', () => {
    if (guardadoPendiente) {
      clearTimeout(guardadoPendiente)
      guardadoPendiente = null
    }
  })

  // La estantería: buscar, filtrar por serie y abrir una colección.
  for (const id of ['mcEstanteriaBuscar', 'mcEstanteriaSerie']) {
    $(id).addEventListener(id === 'mcEstanteriaBuscar' ? 'input' : 'change', () => pintarEstanteria())
  }
  document.addEventListener('pokedoc:escanear', (e) => {
    if (!esMia) return
    e.preventDefault()
    void abrirEscaner()
  })

  // El buscador de todo el catálogo (tanda 447).
  $('mcBuscarTodo')?.addEventListener('input', () => void buscarEnTodo())
  $('mcBuscarPistas')?.addEventListener('click', tocarPista)
  // Afinar lo que ha vuelto (761): sin volver a preguntar a la base.
  $('mcBuscarSerie')?.addEventListener('change', (e) => {
    afinar.serie = e.target.value
    afinar.set = ''
    pintarResultadosBuscar()
  })
  $('mcBuscarSet')?.addEventListener('change', (e) => {
    afinar.set = e.target.value
    pintarResultadosBuscar()
  })
  $('mcBuscarVariantes')?.addEventListener('click', (e) => {
    if (yaEsta(e)) return
    album.split = !album.split
    try { localStorage.setItem('mc-split', album.split ? '1' : '0') } catch {}
    pintarVistaVariantes()
    pintarResultadosBuscar()
  })
  $('mcBuscarQue')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bus-que]')
    if (!b) return
    afinar.que = b.dataset.busQue
    pintarResultadosBuscar()
    pintarCuentaDeBuscar()
  })
  $('mcBuscarOrdenChips')?.addEventListener('click', (e) => {
    const sentido = e.target.closest('[data-bus-sentido]')
    const criterio = e.target.closest('[data-bus-orden]')
    if (!sentido && !criterio) return
    if (sentido) sentidoCatalogo = sentido.dataset.busSentido
    else if (criterio.dataset.busOrden !== ordenCatalogo) {
      // Un orden nuevo empieza en su sentido útil: Precio, las más caras.
      ordenCatalogo = criterio.dataset.busOrden
      sentidoCatalogo = null
    }
    guardarOrdenYSentido('buscar', ordenCatalogo, sentidoCatalogo)
    pintarBandejaCatalogo()
    filaDeBuscar?.actualizar()
    void buscarEnTodo()
  })
  filaDeBuscar = montarFilaDeFiltros({
    caja: $('mcBuscarBotones'),
    panel: $('mcBuscarPanelFiltros'),
    botones: ['orden', 'mostrar', 'rareza', 'tipo', 'expansion'],
    preparar: () => { pintarGruposDelCatalogo(); pintarBandejaCatalogo() },
    rotuloDeOrden: () => rotuloDeOrden(ordenCatalogo, sentidoCatalogo),
  })
  $('mcBuscarFiltrosCerrar')?.addEventListener('click', () => $('mcBuscarPanelFiltros').close())
  $('mcBuscarFiltrosVer')?.addEventListener('click', () => $('mcBuscarPanelFiltros').close())
  $('mcBuscarFiltrosLimpiar')?.addEventListener('click', () => {
    for (const g of FILTROS_CATALOGO) filtrosCatalogo[g.id].clear()
    afinar.serie = ''
    afinar.set = ''
    afinar.que = 'todas'
    pintarQueDeBuscar()
    pintarGruposDelCatalogo()
    void buscarEnTodo()
  })
  $('mcBuscarGrupos')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-cgrupo]')
    if (!chip) return
    const conjunto = filtrosCatalogo[chip.dataset.cgrupo]
    if (conjunto.has(chip.dataset.cvalor)) conjunto.delete(chip.dataset.cvalor)
    else conjunto.add(chip.dataset.cvalor)
    pintarGruposDelCatalogo()
    void buscarEnTodo()
  })
  $('mcBuscarPanelFiltros')?.addEventListener('click', (e) => {
    const c = e.currentTarget.getBoundingClientRect()
    const dentro = e.clientX >= c.left && e.clientX <= c.right && e.clientY >= c.top && e.clientY <= c.bottom
    if (!dentro) e.currentTarget.close()
  })
  $('mcBuscarVacio')?.addEventListener('click', (e) => {
    const s = e.target.closest('[data-sugerencia]')
    if (!s) return
    $('mcBuscarTodo').value = s.dataset.sugerencia
    void buscarEnTodo()
  })
  void pintarAntesDeBuscar()
  // Lo que abres desde un resultado entra en «Lo último que buscaste» (1217).
  $('mcBuscarResultados')?.addEventListener('click', (e) => {
    const r = e.target.closest('.mc-resultado[data-carta]')
    const c = r && ultimaBusqueda.find((x) => x.id === r.dataset.carta)
    if (c) import('./mi-coleccion/buscar-recientes.js').then((m) => m.apuntarReciente(c)).catch(() => {})
  })

  const ordenActivo = () => ordenSets !== 'era' || !!$('mcEstanteriaSerie')?.value || queSets !== 'todas'
  // Filtros de la fila (1373): en color y con cuántos hay puestos.
  const marcarFiltrosDeEstanteria = () => {
    const n = (ordenSets !== 'era' ? 1 : 0) + ($('mcEstanteriaSerie')?.value ? 1 : 0) + (queSets !== 'todas' ? 1 : 0)
    const b = $('mcEstanteriaOrdenAbrir')
    b?.classList.toggle('mc-filtros-puestos', n > 0)
    b?.classList.toggle('activo', n > 0)
    const c = $('mcEstanteriaFiltrosCuenta')
    if (c) { c.textContent = n ? String(n) : ''; c.classList.toggle('hidden', !n) }
  }
  const ponerQue = (que) => {
    queSets = que
    marcarFiltrosDeEstanteria()
    soloEmpezadas = que === 'empezadas'
    for (const [id, v] of [['mcEstanteriaEmpezadas', 'empezadas'], ['mcEstanteriaTodas', 'todas'], ['mcEstanteriaCompletas', 'completas']]) {
      $(id)?.classList.toggle('activo', v === que)
      $(id)?.setAttribute('aria-pressed', v === que ? 'true' : 'false')
    }
    void pintarEstanteria()
  }
  ponerQueSets = ponerQue
  $('mcEstanteriaEmpezadas')?.addEventListener('click', () => ponerQue('empezadas'))
  $('mcEstanteriaTodas')?.addEventListener('click', () => ponerQue('todas'))
  $('mcEstanteriaCompletas')?.addEventListener('click', () => ponerQue('completas'))
  // La hoja de «Orden»: cómo se reparte y de qué serie.
  const hojaOrden = $('mcEstanteriaOrden')
  const pintarOrdenes = () => {
    for (const b of document.querySelectorAll('[data-orden-sets]')) b.setAttribute('aria-pressed', b.dataset.ordenSets === ordenSets ? 'true' : 'false')
    marcarFiltrosDeEstanteria()
  }
  pintarOrdenes()
  $('mcEstanteriaOrdenAbrir')?.addEventListener('click', () => { pintarOrdenes(); if (!hojaOrden.open) hojaOrden.showModal() })
  $('mcEstanteriaOrdenCerrar')?.addEventListener('click', () => hojaOrden.close())
  $('mcEstanteriaOrdenVer')?.addEventListener('click', () => hojaOrden.close())
  hojaOrden?.addEventListener('click', (e) => { if (e.target === hojaOrden) hojaOrden.close() })
  $('mcEstanteriaOrdenes')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-orden-sets]')
    if (!b) return
    ordenSets = b.dataset.ordenSets
    try { localStorage.setItem('mc-estanteria-orden', ordenSets) } catch {}
    pintarOrdenes()
    void pintarEstanteria()
  })
  $('mcEstanteriaSerie')?.addEventListener('change', pintarOrdenes)
  $('mcEstanteriaLimpiar')?.addEventListener('click', () => {
    const buscar = $('mcEstanteriaBuscar')
    if (buscar) buscar.value = ''
    const serie = $('mcEstanteriaSerie')
    if (serie) serie.value = ''
    marcarFiltrosDeEstanteria()
    if (ponerQueSets) ponerQueSets('todas')
    else void pintarEstanteria()
  })
  $('mcEstanteriaRejilla').addEventListener('click', (e) => {
    const b = e.target.closest('[data-set]')
    if (b) entrarEnExpansion(b.dataset.set)
  })
  // Adelantarse al dedo (977): la fila tocada, y con ratón la que se mira.
  const setDe = (el) => el?.closest?.('[data-set]')?.dataset.set || el?.closest?.('[data-hermano]')?.dataset.hermano
  for (const caja of [$('mcEstanteriaRejilla'), $('mcAlbumHermanos')]) {
    caja?.addEventListener('pointerdown', (e) => precargarSet(setDe(e.target)))
    let espera = null
    caja?.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return
      const id = setDe(e.target)
      clearTimeout(espera)
      if (id) espera = setTimeout(() => precargarSet(id), 120)
    })
  }
  respaldarNombresDeSet($('mcEstanteriaRejilla'))
  $('mcAlbumFavorito').addEventListener('click', cambiarFavorita)

  for (const menu of document.querySelectorAll('.mc-menu-caja')) {
    menu.addEventListener('click', (e) => {
      if (e.target.closest('.mc-menu-opcion')) menu.open = false
    })
  }
  document.addEventListener('click', (e) => {
    for (const menu of document.querySelectorAll('.mc-menu-caja[open]')) {
      if (!menu.contains(e.target)) menu.open = false
    }
  })
  $('mcArchivadorZona').addEventListener('click', (e) => {
    if (e.target.closest('#mcAlbumVolver, #mcHermanosVolver, #mcAlbumPegadaVolver')) salirDeExpansion()
  })
  vigilarCabeceraDeAlbum()
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    if (document.querySelector('dialog:modal')) return
    const t = e.target
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return
    if (subirNivel()) e.preventDefault()
  })

  for (const id of ['mcAlbumRareza', 'mcAlbumTipo', 'mcAlbumEnergia', 'mcAlbumFase', 'mcAlbumEntrenador', 'mcAlbumOrden', 'mcAlbumIdioma', 'mcAlbumVersion']) {
    $(id)?.addEventListener('change', () => {
      if (FILTROS_DE_EXPANSION.includes(id)) guardarFiltros('expansion', { [id]: elegidosDe($(id)) })
      album.pagina = 0
      pintarAlbum()
    })
  }
  $('mcAlbumSoloFaltan').addEventListener('click', () => {
    album.soloFaltan = !album.soloFaltan
    if (album.soloFaltan) album.soloTengo = album.paraCambio = false
    recordarQueDelAlbum()
    pintarSoloFaltan()
    album.pagina = 0
    pintarAlbum()
  })
  $('mcAlbum')?.addEventListener('click', (e) => {
    e.target.closest('.mc-pie-carta')?.parentElement.querySelector('.mc-bolsillo-enlace')?.click()
  })
  $('mcAlbumTodas')?.addEventListener('click', () => {
    album.soloFaltan = false
    album.soloTengo = false
    album.paraCambio = false
    recordarQueDelAlbum()
    pintarSoloFaltan()
    album.pagina = 0
    pintarAlbum()
  })
  // La otra mitad (714): las dos a la vez no enseñarían nada.
  $('mcAlbumSoloTengo')?.addEventListener('click', () => {
    album.soloTengo = !album.soloTengo
    if (album.soloTengo) album.soloFaltan = album.paraCambio = false
    recordarQueDelAlbum()
    pintarSoloFaltan()
    album.pagina = 0
    pintarAlbum()
  })
  // Las que das para cambio (propuesta de noviembre; antes «Repetidas», 927).
  $('mcAlbumCambio')?.addEventListener('click', () => {
    album.paraCambio = !album.paraCambio
    if (album.paraCambio) album.soloFaltan = album.soloTengo = false
    recordarQueDelAlbum()
    pintarSoloFaltan()
    album.pagina = 0
    pintarAlbum()
  })
  segmentar($('mcFiltroIdioma'), { etiqueta: 'Idioma de tus copias', chips: true })
  const cuantasCon = (saca) => (o) => album.cartas.filter((c) => saca(c).includes(o.value)).length
  segmentar($('mcAlbumRareza'), { etiqueta: 'Rareza', lista: true, dibujo: (o) => marcaDeRarezaHtml(o.value, { familia: true }), cuenta: cuantasCon((c) => [rarezaDeCarta(c)]) })
  segmentar($('mcAlbumTipo'), { etiqueta: 'Tipo de carta', lista: true, dibujo: (o) => dibujoDeCategoria(o.value), cuenta: cuantasCon((c) => [c.category ? categoriaEs(c.category) : null]) })
  segmentar($('mcAlbumIdioma'), { etiqueta: 'Idioma en que cuentan tus copias', chips: true })
  segmentar($('mcAlbumEnergia'), { etiqueta: 'Tipo de energía', chips: true, dibujo: (o) => (o.value ? simboloDeTipoHtml(o.value, { tam: 22 }) : ''), cuenta: cuantasCon((c) => (Array.isArray(c.types) ? c.types.map(tipoEs) : [])) })
  segmentar($('mcAlbumFase'), { etiqueta: 'Fase', chips: true, cuenta: cuantasCon((c) => [c.stage ? faseEs(c.stage) : null]) })
  segmentar($('mcAlbumEntrenador'), { etiqueta: 'Tipo de entrenador', lista: true, dibujo: (o) => dibujoDeEntrenador(o.value), cuenta: cuantasCon((c) => [c.trainer_type ? entrenadorEs(c.trainer_type) : null]) })
  segmentar($('mcAlbumOrden'), { etiqueta: 'Por', lista: true, dibujo: (o) => dibujoDeOrden(o.value) })
  segmentar($('mcAlbumVersion'), { etiqueta: 'Versión', lista: true, dibujo: (o) => chapaDeVersionHtml(o.value, { nombre: false, enLinea: true }), cuenta: (o) => album.cartas.filter((c) => variantesDeCarta(c).some((v) => v.nuestro === o.value)).length })
  // El sentido del orden (1512): sus dos frases cambian con el orden.
  $('mcAlbumSentido')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sentido]')
    if (!b) return
    album.sentido = b.dataset.sentido
    recordarOrden()
    pintarSentidoDelAlbum()
    album.pagina = 0
    pintarAlbum()
  })
  $('mcAlbumOrden')?.addEventListener('change', () => {
    // Un orden nuevo empieza en su sentido útil: Precio, las más caras.
    album.sentido = null
    recordarOrden()
    pintarSentidoDelAlbum()
  })
  filaDelAlbum = montarFilaDeFiltros({
    caja: $('mcAlbumBotones'),
    panel: $('mcAlbumPanelFiltros'),
    botones: ['orden', 'mostrar', 'rareza', 'tipo', 'version', 'precio'],
    limpiar: () => $('mcAlbumQuitar')?.click(),
    buscador: $('mcAlbumBuscar'),
    rotuloDeOrden: () => {
      const id = $('mcAlbumOrden')?.value || 'numero'
      const o = ordenDex(id)
      const sentido = sentidoDe(id, album.sentido)
      return { texto: o.corto[sentido], sentido, frase: o.frases[sentido] }
    },
  })
  const pcAncho = window.matchMedia('(min-width: 901px)')
  const colocarBuscadorDelAlbum = () => {
    const barra = document.querySelector('#mcArchivadorZona .mc-album-barra')
    const fila = document.querySelector('.mc-album-busca')
    const buscador = $('mcAlbumBuscar')?.closest('.mc-buscador')
    const sel = $('mcMarcarAbrir')
    const menu = $('mcAlbumMenu')
    if (!barra || !fila || !buscador || !sel || !menu) return
    if (pcAncho.matches) {
      barra.insertBefore(buscador, menu)
      barra.insertBefore(sel, menu)
    } else {
      fila.prepend(sel)
      fila.prepend(buscador)
    }
  }
  colocarBuscadorDelAlbum()
  pcAncho.addEventListener?.('change', colocarBuscadorDelAlbum)

  $('mcAlbumFiltrosCerrar')?.addEventListener('click', () => $('mcAlbumPanelFiltros').close())
  $('mcAlbumFiltrosVer')?.addEventListener('click', () => $('mcAlbumPanelFiltros').close())
  $('mcAlbumPanelFiltros')?.addEventListener('click', (e) => {
    if (e.target === $('mcAlbumPanelFiltros')) $('mcAlbumPanelFiltros').close()
  })
  $('mcAlbumFiltrosLimpiar')?.addEventListener('click', limpiarFiltrosDeAlbum)
  for (const id of ['mcAlbumPrecioDesde', 'mcAlbumPrecioHasta']) $(id)?.addEventListener('input', cambioDePrecioDelAlbum)
  $('mcAlbumTiradorMin')?.addEventListener('input', () => moverTiradorDelAlbum('min'))
  $('mcAlbumTiradorMax')?.addEventListener('input', () => moverTiradorDelAlbum('max'))
  $('mcAlbumPrecioAtajos')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-precio-atajo]')
    if (!b) return
    // Pulsar el que ya está puesto lo quita, como cualquier chip.
    const puesto = b.getAttribute('aria-pressed') === 'true'
    const [d, h] = b.dataset.precioAtajo.split('-')
    $('mcAlbumPrecioDesde').value = puesto ? '' : d
    $('mcAlbumPrecioHasta').value = puesto ? '' : h
    cambioDePrecioDelAlbum()
  })
  $('mcAlbumQuitar')?.addEventListener('click', () => {
    if ($('mcAlbumBuscar')) $('mcAlbumBuscar').value = ''
    limpiarFiltrosDeAlbum()
  })
  $('mcAlbumBuscar').addEventListener('input', () => pintarAlbum())
  const abreLaPagina = (e) => e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
  const engancharFicha = (zona, selector) => {
    $(zona)?.addEventListener('click', (e) => {
      const enlace = e.target.closest(selector)
      if (!enlace || !enlace.dataset.carta) return
      if (marcadasAhora() && enlace.dataset.marca) {
        e.preventDefault()
        return alternarMarca(enlace)
      }
      if (abreLaPagina(e)) return
      e.preventDefault()
      const variante = enlace.dataset.variante || null
      fijarVecindario(zona, selector, 'carta', enlace.dataset.carta, variante)
      if ($('mcEditor').open) abrirCarta(enlace.dataset.carta, null, variante)
      else crecerDesde(enlace.querySelector('img'), () => abrirCarta(enlace.dataset.carta, null, variante))
    })
  }
  engancharFicha('mcAlbum', '.mc-bolsillo-enlace, .mc-rejilla-celda, .mc-album-fila')
  $('mcAlbumHermanos')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hermano]')
    if (b && b.dataset.hermano !== album.set) void abrirAlbum(b.dataset.hermano)
  })
  // Pellizcar para cambiar de 2 a 4 columnas (731, X3).
  engancharPellizco($('mcAlbum'))
  const pulsarMas = (e) => {
    const b = e.target.closest('[data-anadir]')
    if (!b) return
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return
    e.preventDefault()
    e.stopPropagation()
    abrirAnadir(b.dataset.anadir, b.dataset.variante || null)
  }
  $('mcAlbum')?.addEventListener('click', pulsarMas, true)
  $('mcAlbum')?.addEventListener('keydown', pulsarMas, true)
  // Y en la Pokédex (692), que desde ahora también tiene «+» por casilla.
  $('mcPokedexPanel')?.addEventListener('click', pulsarMas, true)
  $('mcPokedexPanel')?.addEventListener('keydown', pulsarMas, true)
  engancharFicha('mcPanelPokedex', '.pdx-carta')
  engancharFicha('mcPanelResumen', '.mc-vistazo-carta, .mc-fila-carta a, a.mc-movida')
  // Y en Movimientos y Ranking (1171), cada fila abre el pop-up igual.
  engancharFicha('mcPanelMovimientos', 'a.mc-movida')
  engancharFicha('mcPanelRanking', 'a.mc-movida')
  engancharFicha('mcPanelAnadidas', 'a.mc-movida')
  engancharFicha('mcPanelEstadisticas', '.mc-fila-carta a, .app-cifras a[data-carta]')
  engancharFicha('mcPanelColores', 'a.mc-movida')
  for (const id of ['mcPanelQuiero', 'mcPanelCambios', 'mcPanelMercado']) {
    $(id)?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-deseos-vista]')
      if (b) ponerVistaDeseos(b.dataset.deseosVista)
    })
  }
  for (const id of ['mcPanelQuiero', 'mcPanelCambios']) {
    $(id)?.addEventListener('click', (e) => {
      const a = e.target.closest('#mcQuieroPanel .mc-merc-abrir[data-carta], #mcDoyPanel .mc-merc-abrir[data-carta], .mc-cruce-carta[data-carta]')
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return
      e.preventDefault()
      const modo = a.closest('#mcDoyPanel') || a.closest('[data-cruce-lado="busca"]') ? 'busca' : 'da'
      const desde = a.closest('.mc-mercado-rejilla, .mc-quiero-rejilla, .mc-cruce-tira') || a.closest('.tab-panel, section') || null
      void abrirFichaDeCambios(a.dataset.carta, { modo, desde })
    })
  }
  $('mcDoyPanel')?.addEventListener('click', (e) => {
    if (e.target.closest('#mcDoyCompartir')) return void compartirLoQueDoy()
    if (e.target.closest('#mcDoyPoner')) return ponerMasParaCambio()
    const menos = e.target.closest('[data-doy-menos]')
    if (menos) return void cambiarLoQueDoy(menos.dataset.doyMenos, -1)
    const mas = e.target.closest('[data-doy-mas]')
    if (mas) return void cambiarLoQueDoy(mas.dataset.doyMas, 1)
    if (e.target.closest('[data-ir-cartas]')) return cambiarPestania('cartas')
    const avisar = e.target.closest('[data-avisar-doy]')
    if (avisar) {
      const l = loQueDoy().find((x) => x.card_id === avisar.dataset.avisarDoy && (x.idioma || 'es') === avisar.dataset.idioma) || loQueDoy().find((x) => x.card_id === avisar.dataset.avisarDoy)
      if (!l) return
      return abrirAviso({ cardId: l.card_id, market: cartas.get(l.card_id)?.market || mercado, idioma: l.idioma || 'es', precio: valorDeLinea({ ...l, cantidad: 1 }, precioDe(l)) ?? null })
    }
  })
  $('mcBuscarResultados')?.addEventListener('click', (e) => {
    if (!eligiendo?.alElegir) return
    const r = e.target.closest('.mc-resultado[data-carta]')
    if (!r) return
    e.preventDefault()
    e.stopImmediatePropagation()
    const c = ultimaBusqueda.find((x) => x.id === r.dataset.carta)
    const alElegir = eligiendo.alElegir
    dejarDeElegir()
    // Con las versiones separadas, la elegida va de segundo (779).
    if (c) alElegir(c, r.dataset.variante || null)
  }, true)
  engancharFicha('mcBuscarResultados', '.mc-resultado')
  $('mcEligiendoCancelar')?.addEventListener('click', () => {
    const volver = eligiendo?.alCancelar
    dejarDeElegir()
    if (volver) volver()
  })

  try {
    const g = JSON.parse(localStorage.getItem(CLAVE_ARCHIVADOR) || 'null')
    if (BOLSILLOS_DE_ARCHIVADOR.some((b) => b.n === g?.bolsillos)) ajusteDeArchivador.bolsillos = g.bolsillos
    ajusteDeArchivador.saltarPrimera = g?.saltarPrimera === true
  } catch {}
  const guardarAjusteDeArchivador = () => {
    try { localStorage.setItem(CLAVE_ARCHIVADOR, JSON.stringify(ajusteDeArchivador)) } catch {}
    album.pagina = 0
    pintarVistaDeAlbum()
    pintarAlbum()
  }
  const bolsillos = $('mcAlbumBolsillos')
  if (bolsillos) {
    bolsillos.innerHTML = BOLSILLOS_DE_ARCHIVADOR.map((b) => `<button type="button" role="radio" data-bolsillos="${b.n}" aria-checked="false">${b.n}</button>`).join('')
    bolsillos.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bolsillos]')
      if (!b) return
      ajusteDeArchivador.bolsillos = Number(b.dataset.bolsillos)
      guardarAjusteDeArchivador()
    })
  }
  $('mcAlbumPrimera')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-primera]')
    if (!b) return
    ajusteDeArchivador.saltarPrimera = b.dataset.primera === 'saltar'
    guardarAjusteDeArchivador()
  })
  $('mcAlbumArchivadorAplicar')?.addEventListener('click', () => $('mcAlbumVistaHoja')?.close())
  // Pasar hoja: las flechas de debajo y las esquinas dobladas.
  $('mcAlbum')?.addEventListener('click', (e) => {
    const b = e.target.closest('.mc-exp-archivador [data-pasar], .mc-exp-archivador [data-esquina]')
    if (!b || b.disabled) return
    e.preventDefault()
    pasarPaginaDeExpansion(b.dataset.pasar ? Number(b.dataset.pasar) : b.dataset.esquina === 'antes' ? -1 : 1)
  })
  // Al cruzar los 900 px cambia de una hoja a dos: se vuelve a pintar.
  window.matchMedia('(min-width: 900px)').addEventListener?.('change', () => {
    if (album.vista === 'archivador' && album.set) pintarAlbum()
  })
  $('mcAlbumVista')?.addEventListener('click', () => {
    const i = VISTAS_DE_ALBUM.findIndex((v) => v.id === album.vista)
    album.vista = VISTAS_DE_ALBUM[(i + 1) % VISTAS_DE_ALBUM.length].id
    album.pagina = 0
    try { localStorage.setItem(CLAVE_VISTA_ALBUM, album.vista) } catch {}
    pintarVistaDeAlbum()
    pintarAlbum()
  })
  $('mcAlbumPaginas')?.addEventListener('click', () => {
    if ($('mcAlbumPanelFiltros')?.open) $('mcAlbumPanelFiltros').close()
    $('mcAlbumVistaHoja')?.showModal()
  })
  $('mcAlbumVistaCerrar')?.addEventListener('click', () => $('mcAlbumVistaHoja')?.close())
  $('mcAlbumVistaHoja')?.addEventListener('click', (e) => {
    if (e.target === $('mcAlbumVistaHoja')) $('mcAlbumVistaHoja').close()
  })
  try {
    const guardada = localStorage.getItem(CLAVE_VISTA_ALBUM)
    if (VISTAS_DE_ALBUM.some((v) => v.id === guardada)) album.vista = guardada
  } catch {}
  pintarVistaDeAlbum()

  $('mcVistaVariantes')?.addEventListener('click', (e) => {
    if (yaEsta(e)) return
    album.split = !album.split
    album.pagina = 0
    try { localStorage.setItem('mc-split', album.split ? '1' : '0') } catch {}
    pintarVistaVariantes()
    pintarAlbum()
  })
  try { album.split = localStorage.getItem('mc-split') === '1' } catch {}
  pintarVistaVariantes()

  $('mcAnadirResultados').addEventListener('click', (e) => {
    const b = e.target.closest('[data-carta]')
    if (b) elegir(b.dataset.carta)
  })
  $('mcAnadirForm').addEventListener('submit', anadirSeleccion)
  $('mcCopiarEnlace')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/mi-coleccion?u=${encodeURIComponent(dueno.username)}`)
      showToast('Enlace copiado.', 'success')
    } catch {
      showToast('No se ha podido copiar.', 'error')
    }
  })
}

function pintarCabecera(nueva = pestania) {
  const panel = !modoCatalogo && nueva === 'resumen'
  const mini = !modoCatalogo && esMia
  $('mcHero')?.classList.toggle('mc-hero-mini', mini)
  $('mcHero')?.classList.toggle('mc-hero-panel', panel)
  $('mcTitulo')?.classList.toggle('sr-only', mini)
}

function pintarCompartir() {
  pintarCabecera()
  if (!esMia || !$('mcPublicaEstado')) return
  $('mcCompartir')?.classList.remove('hidden')
  $('mcPublicaEstado').textContent = dueno.coleccion_publica ? 'Colección pública' : 'Colección privada'
  $('mcCopiarEnlace')?.classList.toggle('hidden', !dueno.coleccion_publica || !dueno.username)
}

function prepararOpcionesDeFormulario() {
  $('mcFiltroIdioma').innerHTML = '<option value="">Todos los idiomas</option>' + opciones(idiomasDeLaVista(), '')
  $('mcAnadirEstado').innerHTML = opciones(ESTADOS, ESTADO_POR_DEFECTO)
  $('mcAnadirVariante').innerHTML = opciones(VARIANTES, 'normal')
  for (const [id, lista, porDefecto, clave] of [
    ['mcAnadirIdioma', idiomasDeLaVista(), idiomaDeLaVista(), claveDeIdioma('mcAnadirIdioma')],
    ['mcTocarIdioma', idiomasDeLaVista(), idiomaDeLaVista(), claveDeIdioma('mcTocarIdioma')],
    ['mcTocarEstado', ESTADOS, ESTADO_POR_DEFECTO, 'mcTocarEstado'],
  ]) {
    let puesto = porDefecto
    try {
      const guardado = localStorage.getItem(clave)
      if (guardado && lista.some((x) => x.id === guardado)) puesto = guardado
    } catch {}
    $(id).innerHTML = opciones(lista, puesto)
    $(id).onchange = () => {
      try { localStorage.setItem(clave, $(id).value) } catch {}
    }
  }
}

const contexto = {
  get sesion() {
    return sesion
  },
  lineas: () => lineas,
  get cartas() {
    return cartas
  },
  sets: () => cargarSets(),
  get mercado() {
    return mercado
  },
  porNumero,
  logosDeSet: (s) => [s.logo_tcggo, s.logo_scrydex, urlDeLogo(s.logo_path, s.market || mercado), s.symbol_scrydex].filter(Boolean),
  tengoDeSet: (s) => (s.market && s.market !== mercado ? 0 : new Set(lineas.filter((l) => cartas.get(l.card_id)?.set_id === s.id).map((l) => l.card_id)).size),
  todosLosSets: () => cargarSetsDeTodos(),
  irA: (p) => cambiarPestania(p),
  elegirCarta: (o) => elegirCarta(o),
  marcaDeTengo: (n) => marcaDeTengoHtml(n),
  quiero: (id) => quieroHtml(id, 0),
  tengo: (id) => (esMia ? tengoDe(id) : 0),
  masDe: (c, variante = null) => masHtml(c, nombreDe(c), variante),
  anadirCarta: (c, variante = null) => {
    cartasDeFuera.set(c.id, c)
    abrirAnadir(c.id, variante)
  },
  abrirFicha: (c) => abrirCarta(c.id, c),
  completarCartas: (ids, market) => completarCartasDeFuera(ids, market),
  precioDeCarta: (id) => precioDeDeseo({ card_id: id, idioma: null }),
  deseos: () => deseos,
  quererCarta: (c) => quererCarta(c),
  quererVarias: (ids) => quererVarias(ids),
  quitarDeseos: (id) => quitarDeseosDe(id),
  cambiarDeseo: (id, variante) => cambiarDeseoDeBaldosa(id, variante),
  quienBusca: () => pedirQuienBusca(),
  quienTiene: () => pedirQuienTiene(),
  loQueDoy: () => loQueDoy(),
  alContar: (n) => pintarCuentasDeDeseos(n),
  urlDeRegistro: () => `/auth.html?registro=1&volver=${encodeURIComponent(location.pathname + location.search)}`,
  carpetasCambiadas: () => {
    if (!carpetas) return
    carpetasLista = []
    void recargarCarpetas()
  },
}

// /mi-coleccion?album=<id> de OTRA persona: solo ese álbum, para verlo.
async function verAlbumAjeno(fila) {
  let quien = null
  try {
    // sin rango: el nombre va en el título de la página, no es un enlace a un perfil.
    const { data } = await supabase.from('user_profiles').select('username').eq('id', fila.user_id).maybeSingle()
    quien = data?.username || null
  } catch { quien = null }
  $('mcTitulo').textContent = quien ? `El álbum de @${quien}` : 'Álbum'
  document.title = `${fila.nombre}${quien ? ` — @${quien}` : ''} — PokeDoc`
  for (const id of ['mcResumen', 'mcResumenNota', 'mcCargando', 'mcCompartir']) $(id)?.classList.add('hidden')
  document.querySelector('.mc-pestanias').classList.add('hidden')
  cambiarPestania('carpetas')
  await albumes.abrir(fila.id, { soloVer: true })
}

function llenarAnillosAlVerlos() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
  try { if (sessionStorage.getItem('pd-anillos')) return } catch { return }
  const io = new IntersectionObserver((vistas) => vistas.forEach((v) => {
    if (!v.isIntersecting) return
    v.target.classList.add('llenando')
    io.unobserve(v.target)
  }))
  let corte = null
  const marcar = (raiz) => raiz.querySelectorAll?.('.mc-anillo:not(.por-llenar), .mc-set-anillo:not(.por-llenar)').forEach((a) => {
    a.classList.add('por-llenar')
    io.observe(a)
    if (!corte) corte = setTimeout(() => { mo.disconnect(); try { sessionStorage.setItem('pd-anillos', '1') } catch { /* sin memoria */ } }, 4000)
  })
  const mo = new MutationObserver((cambios) => cambios.forEach((c) => c.addedNodes.forEach((n) => n.nodeType === 1 && marcar(n))))
  mo.observe(document.getElementById('contenido') || document.body, { childList: true, subtree: true })
}

async function iniciar() {
  prepararOpcionesDeFormulario()
  enganchar()
  llenarAnillosAlVerlos()
  albumes.iniciarAlbumes(contexto)
  sesion = await getSession().catch(() => null)
  if (!sesion && !modoCatalogo) {
    const yo = sinRed.quienEraSinRed()
    if (yo) sesion = { user: { id: yo }, sinRed: true }
  }
  const temprano = document.documentElement.dataset.uvPanel
  if (temprano && temprano !== sesion?.user?.id) olvidarPanelTemprano()
  if (modoCatalogo) return iniciarCatalogo()
  const idAlbum = params.get('album')
  if (idAlbum) {
    const fila = await albumes.cargarParaVer(idAlbum)
    if (!fila) {
      aviso('<p>Ese álbum no existe o es privado.</p>')
      if (!sesion) {
        $('mcContenido').classList.add('hidden')
        return
      }
    } else if (fila.user_id !== sesion?.user.id) {
      await verAlbumAjeno(fila)
      return
    } else {
      pestania = 'carpetas'
    }
  }
  const usuario = params.get('u')
  try {
    if (usuario) {
      dueno = await datos.perfilPorUsuario(usuario)
      if (!dueno) {
        aviso('<p>No existe nadie con ese nombre de usuario.</p>')
        $('mcContenido').classList.add('hidden')
        return
      }
      esMia = sesion?.user.id === dueno.id
      if (!esMia && !dueno.coleccion_publica) {
        aviso(`<p>La colección de <strong>${escapeHtml(dueno.display_name || dueno.username)}</strong> es privada.</p>`)
        $('mcContenido').classList.add('hidden')
        return
      }
    } else {
      if (!sesion && pestania === 'mercado') return iniciarMercadoSinCuenta()
      if (!sesion) {
        $('mcContenido').classList.add('hidden')
        $('mcEntrar').classList.remove('hidden')
        return
      }
      const data = await getProfile(sesion.user.id).catch(() => null)
      dueno = data || { id: sesion.user.id }
      esMia = true
    }
  } catch (err) {
    aviso(`<p>${escapeHtml(err.message)}</p>`)
    return
  }

  if (!esMia) {
    const quien = dueno.display_name || dueno.username
    $('mcTitulo').textContent = `Colección de ${quien}`
    document.title = `Colección de ${quien} — PokeDoc`
    const caja = $('mcBuscar')
    if (caja) {
      caja.placeholder = `Busca en la colección de ${quien}`
      caja.setAttribute('aria-label', caja.placeholder)
    }
    for (const id of ['mcCatalogo', 'mcBloqueAlbumes', 'mcBloqueCambios']) $(id)?.classList.add('hidden')
    $('mcTocarOpciones').classList.add('hidden')
    $('mcHero')?.querySelector('.mc-hero-quien')?.insertAdjacentHTML('beforeend', `<nav class="seg mc-ajena-vistas" aria-label="Su colección">${[['resumen', 'barChart', 'Su panel'], ['album', 'cards', 'Sus cartas']]
      .map(([v, ico, t]) => `<button type="button" class="seg-btn" data-ajena-pestania="${v}" aria-pressed="false"><span class="seg-ico seg-ico-chico" aria-hidden="true">${icons[ico](16)}</span>${t}</button>`)
      .join('')}</nav>`)
    document.addEventListener('click', (e) => {
      const b = e.target.closest?.('[data-ajena-pestania]')
      if (b) cambiarPestania(b.dataset.ajenaPestania)
    })
  }
  pintarCompartir()
  pintarHojaOrden()
  pintarBandejaCatalogo()
  pintarGruposDelCatalogo()
  cambiarPestania(pestania)
  if (pestania === 'buscar' && params.get('q') && $('mcBuscarTodo')) {
    $('mcBuscarTodo').value = params.get('q')
    void buscarEnTodo()
  }

  if (esMia && !sesion?.local) {
    void panel().catch(() => {})
    if (sesion) void deseosModulo().catch(() => {})
    if (sesion) (window.requestIdleCallback || ((f) => setTimeout(f, 600)))(() => void seleccionModulo().catch(() => {}))
  }
  document.documentElement.classList.toggle('mc-puede-marcar', Boolean(esMia && sesion))
  const yaPintado = document.documentElement.dataset.uvPanel === String(dueno.id)
  if (document.documentElement.dataset.uvPanel && !(esMia && pestania === 'resumen' && yaPintado)) olvidarPanelTemprano()
  if (esMia && pestania === 'resumen' && (yaPintado || pintarUltimaVista(claveDeVista('panel', dueno.id)))) {
    coleccionCargada()
    for (const id of ['mcResumenPanel', 'mcVistazos']) $(id).dataset.ultimaVista = '1'
  }
  await cargarColeccion(dueno.id, { primeraVez: true })
  window.addEventListener('resize', () => album.set && pintarAlbum())
}

let panelFiable = false

let cargandoColeccion = true
function esqueletoDelPanel() {
  document.documentElement.classList.remove('mc-sin-esq-panel', 'mc-ver-album')
  $('mcCargando')?.classList.toggle('hidden', !(cargandoColeccion && pestania === 'resumen'))
}
function coleccionCargada() {
  cargandoColeccion = false
  esqueletoDelPanel()
}
function guardarPanel() {
  if (!panelFiable || !esMia || !dueno?.id || pestania !== 'resumen') return
  vistaAlDia()
  guardarVista(claveDeVista('panel', dueno.id), tomarPartes(['mcResumen', 'mcResumenPanel', 'mcVistazos', 'mcPanelDer', 'mcMovidasSitio']))
}
// Lo que el HTML pintó de lo guardado y no toca (otra sesión, otra pestaña).
function olvidarPanelTemprano() {
  for (const id of ['mcResumen', 'mcResumenPanel', 'mcVistazos', 'mcPanelDer', 'mcMovidasSitio']) {
    const el = $(id)
    if (el) el.innerHTML = ''
  }
  delete document.documentElement.dataset.uvPanel
  vistaAlDia()
}

function prepararModoTienda() {
  datos.usarStockDeTienda()
  document.body.dataset.tienda = ''
  if (!PESTANAS_CATALOGO.includes('pokedex')) PESTANAS_CATALOGO.splice(1, 0, 'pokedex')
  const expansiones = document.querySelector('#mcMenu [data-pestania="album"]')
  if (expansiones && !document.querySelector('#mcMenu [data-pestania="pokedex"]')) {
    expansiones.insertAdjacentHTML('afterend', '<button type="button" role="tab" class="mc-pestania" data-pestania="pokedex" data-icono="pokedex" aria-selected="false" aria-controls="mcPanelPokedex"><span class="mc-menu-texto">Pokédex</span></button>')
  }
  document.getElementById('mcMenu')?.setAttribute('aria-label', 'Vistas de la colección')
  const titulo = document.getElementById('mcTitulo')
  if (titulo) titulo.textContent = 'Colección'
  const lema = document.querySelector('.mc-catalogo-lema')
  if (lema) lema.textContent = 'Todas las cartas, con tu stock. Toca una para añadirla a tu stock.'
  document.title = 'Colección — tu tienda — PokeDoc'
  const rotular = (id, texto) => {
    const nodo = [...(document.getElementById(id)?.closest('label')?.childNodes || [])].find((n) => n.nodeType === 3 && n.textContent.trim())
    if (nodo) nodo.textContent = `${texto} `
  }
  rotular('mcEdValor', 'Tu precio de venta (€)')
  rotular('mcEdCompra', 'Coste por unidad (€)')
  rotular('mcEdCantidad', 'Unidades')
  document.getElementById('mcEdValor')?.setAttribute('placeholder', 'A cuánto la vendes')
  const compra = document.getElementById('mcAdCompra')
  if (compra) {
    compra.placeholder = 'Coste (€)'
    compra.setAttribute('aria-label', 'Lo que te costó cada unidad (€), opcional')
    if (!document.getElementById('mcAdPrecio')) compra.insertAdjacentHTML('afterend', '<input type="text" id="mcAdPrecio" inputmode="decimal" placeholder="Tu precio (€)" aria-label="A cuánto la vendes (€), opcional" />')
  }
  document.getElementById('mcAdCantidad')?.setAttribute('aria-label', 'Unidades')
  // El hueco de «¿Gradeada?», arriba del todo (1234): lo rellena prepararAnadir.
  const cabeza = document.querySelector('#mcAdForm .mc-ad-cabeza')
  if (cabeza && !document.getElementById('mcAdGradeoCaja')) cabeza.insertAdjacentHTML('afterend', '<div class="mc-ad-gradeo" id="mcAdGradeoCaja"></div>')
}

async function iniciarCatalogo() {
  if (sesion) {
    // sin rango: la colección es la de quien mira (tanda 386).
    const { data } = await supabase.from('user_profiles').select('id,username,display_name,avatar_url,coleccion_publica,tipo').eq('id', sesion.user.id).maybeSingle()
    dueno = data || { id: sesion.user.id }
    esMia = true
    const esTienda = data?.tipo === 'tienda'
    if (esTienda && !modoTienda) {
      modoTienda = true
      recordarTienda(data)
      prepararModoTienda()
      pintarIconos()
      if (!PESTANAS_CATALOGO.includes(params.get('ver') || '')) pestania = PESTANA_POR_DEFECTO
      else pestania = params.get('ver')
    } else if (!esTienda && modoTienda) {
      recordarTienda(null)
      location.reload()
      return
    }
  } else if (modoTienda) {
    // Una tienda que ha salido: su marca ya no vale.
    recordarTienda(null)
    location.reload()
    return
  } else if (probarSinCuenta()) {
    datos.usarColeccionLocal()
    sesion = { user: { id: enNavegador.SIN_CUENTA }, local: true }
    dueno = { id: enNavegador.SIN_CUENTA }
    esMia = true
    for (const id of ['mcBloqueAlbumes', 'mcBloqueCambios']) $(id)?.classList.add('hidden')
  } else {
    dueno = null
    esMia = false
    for (const id of ['mcCatalogo', 'mcBloqueAlbumes', 'mcBloqueCambios']) $(id)?.classList.add('hidden')
    document.querySelector('.mc-estanteria-que')?.classList.add('hidden')
    $('mcTocarOpciones')?.classList.add('hidden')
  }
  ponerPuertaDelEscaner()
  pintarHojaOrden()
  pintarBandejaCatalogo()
  pintarGruposDelCatalogo()
  cambiarPestania(pestania)
  if (pestania === 'buscar' && params.get('q') && $('mcBuscarTodo')) {
    $('mcBuscarTodo').value = params.get('q')
    void buscarEnTodo()
  }
  document.documentElement.classList.toggle('mc-puede-marcar', Boolean(esMia && sesion))
  if (sesion) (window.requestIdleCallback || ((f) => setTimeout(f, 600)))(() => void seleccionModulo().catch(() => {}))
  if (sesion) {
    await cargarColeccion(dueno.id, { primeraVez: true })
  } else {
    coleccionCargada()
    if (pestania === 'album') await pintarEstanteria()
    if (pestania === 'album' && params.get('set')) void abrirAlbum(params.get('set'), { push: false })
    void abrirCartaDeDireccion()
  }
  window.addEventListener('resize', () => album.set && pintarAlbum())
}

async function abrirCartaDeDireccion() {
  const id = params.get('carta')
  if (!id) return
  const anadirYa = location.hash === '#anadir'
  const sin = new URL(location.href)
  sin.searchParams.delete('carta')
  history.replaceState(history.state, '', sin.pathname + sin.search + (anadirYa ? '' : sin.hash))
  const fila = cartas.get(id) || (await datos.cartasPorIds([id], mercado).catch(() => new Map())).get(id)
  if (!fila) return
  abrirCarta(id, fila)
  if (anadirYa && sesion && esMia) abrirAnadir(id)
}

window.pokedocAbrirCarta = (carta) => {
  if (!carta?.id || (carta.market || 'WEST') !== mercado) return false
  void (async () => {
    const fila = cartas.get(carta.id) || (await datos.cartasPorIds([carta.id], mercado).catch(() => new Map())).get(carta.id)
    if (fila) abrirCarta(carta.id, fila)
  })()
  return true
}

function probarSinCuenta() {
  if (params.has('sin-local')) return false
  try { localStorage.setItem('pd-prueba', '1'); localStorage.removeItem('pd-prueba'); return true } catch { return false }
}
function pedirCuenta(que) {
  showToast(`Para ${que}, crea tu cuenta: es gratis y te llevas lo que has apuntado.`, 'info', { accion: { texto: 'Crear cuenta', alPulsar: () => { location.href = contexto.urlDeRegistro() } } })
}
function pintarFranjaLocal() {
  const f = enNavegador.franjaDe(lineasTodo.length ? lineasTodo : lineas, datos.valorDeLineas(lineasTodo.length ? lineasTodo : lineas, guardados))
  let a = document.getElementById('mcLocalFranja')
  if (!f) return void a?.remove()
  if (!a) {
    a = document.createElement('div')
    a.id = 'mcLocalFranja'
    a.setAttribute('role', 'status')
    $('mcContenido')?.prepend(a)
  }
  a.className = `mc-local-franja${f.fuerte ? ' fuerte' : ''}`
  a.innerHTML = `<div><strong>${escapeHtml(f.titulo)}</strong><span>${escapeHtml(f.texto)}</span></div><a class="${f.fuerte ? 'btn-primary' : 'btn-secondary'}" href="${escapeHtml(contexto.urlDeRegistro())}">${escapeHtml(f.boton)}</a>`
}

function avisarDeLaCopia(en) {
  let a = document.getElementById('sinRedAviso')
  if (!a) {
    a = document.createElement('div')
    a.id = 'sinRedAviso'
    a.setAttribute('role', 'status')
    a.className = 'mc-sin-red'
    $('mcContenido')?.prepend(a)
  }
  a.textContent = sinRed.textoDeLaCopia(en)
}

let duenoActual = null
async function cargarColeccion(duenoId, { primeraVez = false } = {}) {
  duenoActual = duenoId
  try {
    const copiable = esMia && !modoTienda && !sesion?.local
    const cc = (clave, pedir, opc) => (copiable ? sinRed.conCopia(`${duenoId}:${clave}`, pedir, opc) : pedir())
    if (copiable) sinRed.recordarQuienSoy(duenoId)
    ;[lineas, lineasTodo] = await Promise.all([
      cc(`lineas:${mercado}`, () => datos.lineasDe(duenoId, mercado)),
      cc('lineas:todo', () => datos.lineasDeTodo(duenoId)).catch(() => []),
    ])
    const ids = lineas.map((l) => l.card_id)
    const idsTodo = [...new Set([...ids, ...lineasTodo.map((l) => l.card_id)])]
    ;[cartas, cartasTodo, guardados] = await Promise.all([
      cc(`cartas:${mercado}`, () => datos.cartasPorIds(ids, mercado), { esMapa: true }),
      cc('cartas:todo', () => datos.cartasPorClaves(lineasTodo), { esMapa: true }).catch(() => new Map()),
      cc('precios', () => datos.preciosGuardados(idsTodo), { esMapa: true }),
    ])
    for (const [k, v] of cartasDeFuera) if (!cartas.has(k)) cartas.set(k, v)
    for (const [k, v] of preciosDeFuera) if (!guardados.has(k)) guardados.set(k, v)
    const conVersion = [...new Set(lineas.filter((l) => l.variante && l.variante !== 'normal').map((l) => l.card_id))]
    if (conVersion.length) pegarVersiones([...cartas.values()], await cc(`versiones:${mercado}`, () => datos.versionesDeCartas(conVersion)).catch(() => []))
    if (copiable && sinRed.fechaDeLaCopia()) avisarDeLaCopia(sinRed.fechaDeLaCopia())
    corregirVersionesImposibles(lineas, (l) => cartas.get(l.card_id))
    corregirVersionesImposibles(lineasTodo, (l) => cartasTodo.get(datos.claveDeLineaEnMercado(l)))
    if (esMia && !sesion?.local) favoritos = await datos.favoritosDeSets(duenoId).catch(() => null)
    if (esMia && sesion && !sesion.local && primeraVez && !modoTienda) {
      void cargarDeseos().then(() => {
        if (pestania === 'resumen') void pintarVistazos()
        pintarLoseta()
      }).catch(() => {})
    }
  } catch (err) {
    aviso(`<p>${escapeHtml(err.message)}</p>`)
    return
  }
  coleccionCargada()
  if (esMia && !modoTienda && !sesion?.local) await Promise.all([panel(), sesion ? deseosModulo() : null]).catch(() => {})
  panelFiable = true
  repintar()
  if (pestania === 'album') pintarEstanteria()
  if (primeraVez && pestania === 'album' && params.get('set')) void abrirAlbum(params.get('set'), { push: false })
  if (primeraVez && pestania === 'carpetas' && params.get('album')) albumes.abrir(params.get('album'))
  if (primeraVez && esMia && pestania === 'buscar' && params.get('compartida')) void escanerModulo().then((m) => m.leerCompartida()).catch(() => showToast('No se ha podido cargar el escáner.', 'error'))
  void montarFrenteDeOtro()
  if (primeraVez) ponerPuertaDelEscaner()
  if (primeraVez) void mirarEscanerDelMovil().catch(() => {})
  if (primeraVez) void abrirCartaDeDireccion()
  if (primeraVez) void montarAlbumesLaterales()
  // Lo que se añadió sin red (745): ahora que hay sesión y colección, va.
  if (primeraVez && esMia) {
    void enviarCola()
    window.addEventListener('online', () => void enviarCola())
  }
  // Los precios que falten llegan después y repintan: la lista no espera.
  await completarPrecios()
  repintar()
  // Y la copia para mirarla sin red (745), solo de la tuya.
  if (esMia && !modoTienda) guardarCopia(copiaDeColeccion(lineasTodo, (l) => nombreDe(cartaDeLineaTodo(l)), (l) => nombreDeSet(cartaDeLineaTodo(l)?.tcg_sets) || ''))
}

let enviandoCola = false
async function enviarCola() {
  if (enviandoCola || !sesion || navigator.onLine === false) return
  enviandoCola = true
  try {
    const r = await vaciarCola(sesion.user.id, (e) => datos.anadir(e.userId, e.linea, e.mercado))
    if (r.enviadas) {
      showToast(r.enviadas === 1 ? 'Ya hay red: guardada la carta que añadiste sin conexión.' : `Ya hay red: guardadas las ${r.enviadas} cartas que añadiste sin conexión.`, 'success')
      await cargarColeccion(duenoActual)
    }
    if (r.descartadas.length) showToast(`No se ha podido guardar: ${r.descartadas.map((e) => e.nombre).join(', ')}.`, 'error')
  } finally {
    enviandoCola = false
  }
}

async function cambiarVista(nuevo, { recordar = true } = {}) {
  if (!VISTAS_VISIBLES.some((v) => v.id === nuevo) || nuevo === vista) return
  const antes = mercado
  vista = nuevo
  mercado = laVista().mercado
  if (recordar) try {
    localStorage.setItem(CLAVE_MERCADO, nuevo)
  } catch {
  }
  pintarVistas()
  prepararOpcionesDeFormulario()
  if (mercado === antes) return repintar()
  podarFiltrosDelCatalogo()
  pintarGruposDelCatalogo()
  todosLosSets = null
  erasAMano = null
  album = { set: null, cartas: [], pagina: 0, soloFaltan: false, split: album.split, vista: album.vista, idioma: '', sentido: album.sentido }
  pokedex = null
  pokedexCargada = false
  especieAbierta = null
  historico = null
  lineas = []
  cartas = new Map()
  guardados = new Map()
  cargandoColeccion = true
  esqueletoDelPanel()
  if (pestania === 'album' && !album.set && $('mcEstanteriaRejilla')) $('mcEstanteriaRejilla').innerHTML = esqueletoDeSets(6)
  if (pestania === 'buscar' && $('mcBuscarTodo')?.value.trim()) void buscarEnTodo()
  await cargarColeccion(duenoActual)
}

function pintarVistas() {
  const opciones = VISTAS_VISIBLES
    .map((v) => `<option value="${v.id}" title="${escapeHtml(v.nombre)}">${escapeHtml(v.nombre)}</option>`)
    .join('')
  for (const sel of document.querySelectorAll('.mc-mercado')) {
    if (sel.innerHTML !== opciones) sel.innerHTML = opciones
    sel.value = vista
    sel.setAttribute('aria-label', `Qué catálogo se mira: ${laVista().nombre}`)
    sel.dataset.cat = laVista().mercado === 'JP' ? 'ja' : 'occ'
    let seg = sel.nextElementSibling
    if (!seg?.classList.contains('seg')) {
      seg = document.createElement('span')
      seg.className = 'seg'
      seg.setAttribute('role', 'group')
      seg.setAttribute('aria-label', 'Qué catálogo se mira')
      sel.insertAdjacentElement('afterend', seg)
      seg.addEventListener('click', (e) => {
        const b = e.target.closest('[data-vista]')
        if (!b || sel.value === b.dataset.vista) return
        sel.value = b.dataset.vista
        sel.dispatchEvent(new Event('change', { bubbles: true }))
      })
    }
    const html = VISTAS_VISIBLES.map((v) => `<button type="button" class="seg-btn" data-vista="${v.id}" aria-pressed="${v.id === vista}" title="${escapeHtml(v.nombre)}"><i class="pv-bandera" data-idioma="${v.mercado === 'JP' ? 'ja' : 'occ'}" aria-hidden="true"></i><span>${escapeHtml(v.nombre)}</span></button>`).join('')
    if (seg.innerHTML !== html) seg.innerHTML = html
    else for (const b of seg.querySelectorAll('[data-vista]')) b.setAttribute('aria-pressed', String(b.dataset.vista === vista))
  }
}

iniciar()
