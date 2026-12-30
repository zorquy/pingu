import { escapeHtml } from '../app.js'
import { normalizeSearch } from '../texto.js'
import { esDelTCG, nombreDeSet, nombresDeCartaParaBuscar } from '../catalogo-series.js'
import * as datos from './datos.js'
import { FILTROS_CATALOGO, filtrosCatalogoVacios, valoresDeCartas, pasaFiltrosDeCarta } from './filtros.js'
import { variantesDeCarta, pegarVersiones } from './variantes.js'
import { porNumero } from './orden.js'
import { ordenGuardado, guardarOrden, ordenYSentido, guardarOrdenYSentido, filtrosDeLaVisita, guardarFiltros } from '../recordar.js'
import { ORDENES_LISTA, ordenarLista, rotuloDeOrden } from './orden-hoja.js'
import { hojaInyectada } from '../hoja.js'
import { meterEnLaHoja } from './hoja-filtros.js'
import { mitadTocada, montarFilaDeFiltros } from './fila-filtros.js'
import { ponerHtml } from '../pintar-sin-tirar.js'
import { cuentaDeMecanicas, mecanicaPorId, mecanicasDe } from '../mecanicas.js'

const $ = (id) => document.getElementById(id)

// Lo compartido con mi-coleccion.js llega aquí (ver `ctxPokedex` allí).
let ctx = null
let hojaLista = Promise.resolve()
export function montar(c) {
  ctx = c
  hojaLista = hojaInyectada('css/mc-pokedex.css')
  enganchar()
}

export const cartasDeLaEspecieAhora = () => [...cartasDeLaEspecie, ...cameos]

export async function abrirPokedex() {
  const caja = $('mcPokedexPanel')
  if (!caja) return
  await hojaLista
  if (!ctx.pokedexCargada) {
    caja.innerHTML = '<div class="skeleton" style="height:240px"></div>'
    try {
      const [modulo, totales] = await Promise.all([
        import('./pokedex.js'),
        datos.pokedexResumen(ctx.mercado).catch(() => []),
      ])
      ctx.pokedex = modulo
      ctx.totalesPokedex = new Map((totales || []).map((f) => [Number(f.dex), Number(f.cartas)]))
      ctx.pokedexCargada = true
    } catch (err) {
      caja.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`
      return
    }
  }
  const pedida = Number(ctx.params.get('dex')), mec = ctx.params.get('mec')
  if (!ctx.especieAbierta && mecanicaPorId(mec)) ctx.especieAbierta = mec
  else if (!ctx.especieAbierta && pedida >= 1 && pedida <= 1025) ctx.especieAbierta = pedida
  if (ctx.especieAbierta) return pintarEspecie(ctx.especieAbierta)
  pintarPokedex()
}

// La región que se mira en la Pokédex (748): la primera, al entrar.
let pdxRegion = 0
// Lo de la hoja de Filtros de la lista (1370): Mostrar, Ordenar y Tipo.
let pdxMostrar = 'todos'
let pdxOrden = ordenGuardado('pokedex', 'dex', ['dex', 'cerca', 'mas', 'az'])
const pdxTipos = new Set()

// Por región o por mecánica (1759): va en la dirección, así que atrás y un enlace lo respetan.
const porMecanica = () => new URLSearchParams(location.search).get('por') === 'mecanica'
const totalesMec = new Map()
async function pintarMecanicas(caja) {
  const m = ctx.mercado
  const pinta = () => ponerHtml(caja, ctx.pokedex.mecanicasHtml({ totales: totalesMec.get(m), mias: new Map(cuentaDeMecanicas(cartasMias()).map((x) => [x.id, x.n])), tuya: Boolean(ctx.sesion || !ctx.esMia) }))
  pinta()
  if (totalesMec.has(m)) return
  totalesMec.set(m, await datos.mecanicasResumen(m).catch(() => null))
  if (!totalesMec.get(m)) totalesMec.delete(m)
  else if (m === ctx.mercado && ctx.especieAbierta == null && porMecanica()) pinta()
}
// Cada carta tuya una vez, tengas las copias que tengas.
const cartasMias = () => [...new Set(ctx.lineas.map((l) => l.card_id))].map((id) => ctx.cartas.get(id)).filter(Boolean)

export function pintarPokedex() {
  const caja = $('mcPokedexPanel')
  $('mcPdxMandos').classList.remove('hidden')
  $('mcPdxModo').classList.remove('hidden')
  const mec = porMecanica()
  for (const b of $('mcPdxModo').children) b.setAttribute('aria-pressed', String((b.dataset.pdxPor === 'mecanica') === mec))
  $('mcPdxMandos').classList.toggle('pdx-solo-catalogo', mec)
  $('mcPdxEncabezado')?.classList.toggle('hidden', mec)
  if (mec) return void pintarMecanicas(caja)
  const mio = ctx.pokedex.loMioPorEspecie(ctx.lineas, ctx.cartas)
  const tipos = ctx.pokedex.tiposPorEspecie(ctx.lineas, ctx.cartas)
  // Sin tu colección no hay «los que tengo»: Mostrar no sale y no filtra.
  const tuya = Boolean(ctx.esMia && ctx.sesion)
  const mostrar = tuya ? pdxMostrar : 'todos'
  const filas = ctx.pokedex.filasDePokedex({
    mio,
    totales: ctx.totalesPokedex,
    mostrar,
    texto: $('mcPdxBuscar').value,
    tipos,
    tiposPuestos: pdxTipos,
  })
  const resumen = ctx.pokedex.resumenDePokedex({ mio, totales: ctx.totalesPokedex })
  const orden = !tuya && (pdxOrden === 'cerca' || pdxOrden === 'mas') ? 'dex' : pdxOrden
  const buscando = Boolean(String($('mcPdxBuscar').value || '').trim())
  const todas = ctx.pokedex.filasDePokedex({ mio, totales: ctx.totalesPokedex, tipos })
  const encabezado = $('mcPdxEncabezado')
  // La banda del PC (1217) lleva la hoja de las bandas.
  if (encabezado) import('../hoja.js').then((m) => m.hojaInyectada('css/seccion.css')).catch(() => {})
  if (encabezado) encabezado.innerHTML = ctx.pokedex.encabezadoHtml(todas, { region: pdxRegion, registrados: resumen.registrados })
  const porRegiones = !buscando && orden === 'dex'
  ponerHtml(caja, porRegiones ? ctx.pokedex.rejillaDeRegionHtml(filas, pdxRegion) : ctx.pokedex.rejillaHtml(filas, orden))
  const region = ctx.pokedex.regionDe(pdxRegion, todas)
  const boton = $('mcPdxRegionAbrir')
  if (boton) {
    boton.classList.toggle('hidden', !porRegiones)
    boton.setAttribute('aria-label', `Región: ${region.nombre}, llevas ${region.tengo} de ${region.total}`)
    $('mcPdxRegionRotulo').textContent = region.nombre
    if ($('mcPdxRegionDibujo')) $('mcPdxRegionDibujo').src = ctx.pokedex.inicialesDe(region.nombre)
    $('mcPdxRegionCuenta').textContent = region.total ? `${region.tengo}/${region.total}` : ''
  }
  if ($('mcPdxRegionLista')) ponerHtml($('mcPdxRegionLista'), ctx.pokedex.regionesHtml(pdxRegion, todas))
  meterEnLaHoja($('mcPdxGrupos'), ctx.pokedex.gruposDeListaHtml({ mostrar, orden, tipos: pdxTipos, conMostrar: tuya }))
  if ($('mcPdxFiltrosVer')) $('mcPdxFiltrosVer').textContent = filas.length ? `Ver ${filas.length.toLocaleString('es-ES', { useGrouping: 'always' })} Pokémon` : 'Ningún Pokémon: afloja algún filtro'
  // Los botones de Dex (1513): Ordenar, Mostrar y Tipo, cada uno con lo suyo.
  montarFilaDeFiltros({
    caja: $('mcPdxBotones'),
    panel: $('mcPdxPanelFiltros'),
    botones: ['orden', 'mostrar', 'tipo'],
    rotuloDeOrden: () => {
      const o = ctx.pokedex.ORDENES_DE_POKEDEX.find(([v]) => v === pdxOrden) || ctx.pokedex.ORDENES_DE_POKEDEX[0]
      return { texto: o[1], sentido: pdxOrden === 'mas' || pdxOrden === 'cerca' ? 'desc' : 'asc' }
    },
  }).actualizar()
  $('mcPdxCuenta').textContent = `${resumen.registrados} de 1.025 Pokémon`
  $('mcPdxCuenta').classList.add('sr-only')
}

let cartasDeLaEspecie = []
// La mecánica que se filtra dentro de un Pokémon (1759), y cuántas cartas van pintadas: una
// mecánica pasa de ochocientas y pintarlas todas de golpe atasca un móvil.
let mecEspecie = ''
// Las cartas de otros en las que sale (1760), y si es lo que se está mirando.
let cameos = []
let viendoCameos = false
const TANDA = 150
let tope = TANDA
let vigia = null
const filtrosEspecie = filtrosCatalogoVacios()
let textoEspecie = ''
let { orden: ordenEspecie, sentido: sentidoEspecie } = ordenYSentido('especie', 'salida', ORDENES_LISTA.map((o) => o.id))
function ordenarEspecie(lista) {
  return ordenarLista(lista, ordenEspecie, sentidoEspecie, { tengo: (id) => ctx.tengoDe(id), nombre: (c) => ctx.nombreDe(c), precio: (c) => ctx.precioDeCarta(c) })
}

let soloTengo = false
function pintarEspecieFiltrada() {
  // Si se cambió de catálogo mientras llegaban los precios, el módulo de la Pokédex ya no
  // está (vuelve a null): no hay nada que pintar (1580, «reading 'gruposDeEspecieHtml'»).
  if (!ctx.pokedex) return
  const caja = $('mcPokedexPanel')
  if (!caja || ctx.especieAbierta == null) return
  const mias = ctx.lineas.filter((l) => !ctx.pdxIdioma || l.idioma === ctx.pdxIdioma)
  const tuyas = new Set(mias.map((l) => l.card_id))
  const tuyasPorVersion = new Map()
  for (const l of mias) tuyasPorVersion.set(l.card_id, (tuyasPorVersion.get(l.card_id) || new Map()).set(l.variante || 'normal', (tuyasPorVersion.get(l.card_id)?.get(l.variante || 'normal') || 0) + (Number(l.cantidad) || 1)))
  const versionesDe = (c) => variantesDeCarta(c).map((v) => ({ id: v.nuestro, nombre: v.nombre, corto: v.corto }))
  const tengoVersion = (c, id) => tuyasPorVersion.get(c.id)?.get(id) || 0
  const deDonde = viendoCameos ? cameos : cartasDeLaEspecie
  const grupos = valoresDeCartas(deDonde, ctx.AYUDAS)
  const texto = normalizeSearch(textoEspecie).trim()
  const lista = deDonde.filter((c) => {
    const laTengo = ctx.album.split ? versionesDe(c).some((v) => tengoVersion(c, v.id) > 0) : tuyas.has(c.id)
    if (ctx.pdxSoloFaltan && (ctx.album.split ? versionesDe(c).every((v) => tengoVersion(c, v.id) > 0) : tuyas.has(c.id))) return false
    if (soloTengo && !laTengo) return false
    if (mecEspecie && !viendoCameos && !mecanicasDe(c).includes(mecEspecie)) return false
    if (!pasaFiltrosDeCarta(c, filtrosEspecie, ctx.AYUDAS)) return false
    if (!texto) return true
    return normalizeSearch(`${nombresDeCartaParaBuscar(c)} ${c.local_id || ''} ${c.illustrator || ''} ${nombreDeSet(c.tcg_sets)}`).includes(texto)
  })
  const hueco = $('mcPdxGrupos')
  const tuya = ctx.esMia && ctx.sesion
  meterEnLaHoja(hueco, ctx.pokedex.gruposDeEspecieHtml(grupos, filtrosEspecie, { idioma: ctx.pdxIdioma, idiomas: tuya ? ctx.idiomasDeLaVista() : [], que: ctx.pdxSoloFaltan ? 'faltan' : soloTengo ? 'tengo' : 'todas', conMostrar: tuya, orden: ordenEspecie, sentido: sentidoEspecie }))
  ctx.rotularVer('mcPdxFiltrosVer', lista.length)
  requestAnimationFrame(() => montarFilaDeFiltros({
    caja: $('pdxEspecieBotones'),
    panel: $('mcPdxPanelFiltros'),
    botones: ['orden', 'mostrar', 'rareza', 'tipo', 'version'],
    rotuloDeOrden: () => {
      return rotuloDeOrden(ordenEspecie, sentidoEspecie)
    },
  }).actualizar())
  const mecanica = mecanicaPorId(ctx.especieAbierta)
  caja.innerHTML = ctx.pokedex.especieHtml({
    dex: ctx.especieAbierta,
    mecanica,
    mecanicas: mecanica || viendoCameos ? [] : cuentaDeMecanicas(cartasDeLaEspecie),
    cameos: cameos.length,
    suyas: cartasDeLaEspecie.length,
    viendoCameos,
    mecanicaPuesta: mecEspecie,
    cartas: ordenarEspecie(lista),
    tope,
    tuyas,
    sinCatalogo: deDonde.length === 0,
    grupos,
    puestos: filtrosEspecie,
    deCuantas: deDonde.length,
    texto: textoEspecie,
    que: ctx.pdxSoloFaltan ? 'faltan' : soloTengo ? 'tengo' : 'todas',
    puedeMarcar: Boolean(ctx.esMia && ctx.sesion),
    idioma: ctx.pdxIdioma,
    idiomas: ctx.esMia && ctx.sesion ? ctx.idiomasDeLaVista() : [],
    separadas: ctx.album.split,
    versionesDe,
    tengoVersion,
    masDe: (c, variante) => ctx.masHtml(c, ctx.nombreDe(c), variante),
    marcasDe: (c, variante) => {
      const enIdioma = (id, v = null) => ctx.tengoDe(id, v, ctx.pdxIdioma || null)
      const n = variante ? tengoVersion(c, variante) : enIdioma(c.id)
      const vs = n && !variante ? ctx.versionesQueTienes(c, enIdioma) : []
      return ctx.marcaDeTengoHtml(n, vs) + ctx.quieroHtml(c.id, n)
    },
    quiereDe: (c) => ctx.laQuieres(c.id),
  })
  ctx.pintarVistas()
  ctx.pintarIconos()
  // Las que quedan, al acercarse al final (y con el botón, si no hay vigía).
  vigia?.disconnect()
  const mas = $('pdxMas')
  if (mas && 'IntersectionObserver' in window) {
    vigia = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) mas.click() }, { rootMargin: '900px' })
    vigia.observe(mas)
  }
}

// `dex` es el número de un Pokémon o el id de una mecánica.
export async function pintarEspecie(dex, { push = true } = {}) {
  const caja = $('mcPokedexPanel')
  await hojaLista
  const mecanica = mecanicaPorId(dex)
  // Al recargar se vuelve a pintar el mismo: la pestaña de cameos de la dirección se respeta.
  if (push && ctx.especieAbierta === dex) push = false
  if (push) ctx.irA(mecanica ? { ver: 'pokedex', por: 'mecanica', mec: dex, dex: null, cameos: null } : { ver: 'pokedex', dex, mec: null, cameos: null })
  ctx.especieAbierta = dex
  $('mcPdxMandos').classList.add('hidden')
  $('mcPdxModo').classList.add('hidden')
  // El título de la Pokédex es de la rejilla, no de una especie (748).
  if ($('mcPdxEncabezado')) $('mcPdxEncabezado').innerHTML = ''
  caja.innerHTML = '<div class="skeleton" style="height:240px"></div>'
  let delCatalogo = []
  const pideCameos = new URLSearchParams(location.search).get('cameos') === '1'
  // Las cartas de otros en las que sale (1760): si no llegan, el Pokémon se ve como siempre.
  const deOtros = mecanica ? Promise.resolve([]) : datos.cameosDeEspecie(dex, ctx.mercado).catch(() => [])
  try {
    delCatalogo = mecanica ? await datos.cartasDeMecanica(dex, ctx.mercado) : await datos.cartasDeEspecie(dex, 300, ctx.mercado)
  } catch {
  }
  const tuyas = new Set(ctx.lineas.map((l) => l.card_id))
  const porId = new Map(delCatalogo.filter((c) => esDelTCG(c.tcg_sets || { id: c.set_id })).map((c) => [c.id, c]))
  for (const id of tuyas) {
    const c = ctx.cartas.get(id)
    if (c && !porId.has(id) && (mecanica ? mecanicasDe(c).includes(dex) : ctx.pokedex.esDeLaEspecie(c, dex))) porId.set(id, c)
  }
  const lista = [...porId.values()].sort(porSetYNumero)
  const otras = (await deOtros).filter((c) => esDelTCG(c.tcg_sets || { id: c.set_id }) && !porId.has(c.id)).sort((a, b) => a.cameo - b.cameo || porSetYNumero(a, b))
  const todas = [...lista, ...otras]
  pegarVersiones(todas, await datos.versionesDeCartas(todas.map((c) => c.id)).catch(() => []))
  ctx.corregirConVersiones(todas)
  // Otra especie abierta mientras llegaban: esta ya no se pinta.
  if (ctx.especieAbierta !== dex) return
  cartasDeLaEspecie = lista
  cameos = otras
  viendoCameos = pideCameos && otras.length > 0
  // Lo que filtras en un Pokémon sigue en el siguiente (1756; hasta entonces no se heredaba). Solo lo que este tiene:
  // una rareza que no existe aquí lo dejaría vacío.
  const de = filtrosDeLaVisita('especie')
  const hay = valoresDeCartas(viendoCameos ? otras : lista, ctx.AYUDAS)
  for (const g of FILTROS_CATALOGO) {
    filtrosEspecie[g.id].clear()
    for (const v of de[g.id] || []) if (hay.find((x) => x.id === g.id)?.valores.some((x) => x.crudos.includes(v) || x.rotulo === v)) filtrosEspecie[g.id].add(v)
  }
  mecEspecie = !mecanica && lista.some((c) => mecanicasDe(c).includes(de.mecanica)) ? de.mecanica : ''
  tope = TANDA
  textoEspecie = ''
  ctx.pdxSoloFaltan = Boolean(ctx.sesion) && de.que === 'faltan'
  soloTengo = Boolean(ctx.sesion) && de.que === 'tengo'
  ctx.pdxIdioma = ''
  pintarEspecieFiltrada()
  if (ordenEspecie === 'precio') void ctx.cargarPreciosDe(todas.map((c) => c.id)).then(() => { if (ctx.especieAbierta === dex) pintarEspecieFiltrada() })
}

function porSetYNumero(a, b) {
  const fa = a.tcg_sets?.release_date || ''
  const fb = b.tcg_sets?.release_date || ''
  return String(fb).localeCompare(String(fa)) || porNumero(a, b)
}

function enganchar() {
  $('mcPdxModo').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pdx-por]')
    if (!b || b.getAttribute('aria-pressed') === 'true') return
    ctx.irA({ por: b.dataset.pdxPor === 'mecanica' ? 'mecanica' : null })
    if (ctx.pokedexCargada) pintarPokedex()
  })
  $('mcPdxBuscar').addEventListener('input', () => {
    ctx.especieAbierta = null
    if (ctx.pokedexCargada) pintarPokedex()
  })
  $('mcPdxRegionAbrir')?.addEventListener('click', () => {
    const hoja = $('mcPdxRegionHoja')
    hoja.showModal()
    // En el PC cuelga de su botón, como los filtros (1711); en el móvil sube desde abajo.
    const cuelga = window.matchMedia?.('(min-width: 901px)').matches
    hoja.classList.toggle('pdx-region-pop', Boolean(cuelga))
    if (cuelga) {
      const r = $('mcPdxRegionAbrir').getBoundingClientRect()
      hoja.style.setProperty('--x', `${Math.round(Math.max(16, Math.min(r.left, window.innerWidth - hoja.offsetWidth - 16)))}px`)
      hoja.style.setProperty('--y', `${Math.round(Math.max(16, Math.min(r.bottom + 8, window.innerHeight - hoja.offsetHeight - 16)))}px`)
    }
    $('mcPdxRegionLista')?.querySelector('.activa')?.focus()
  })
  $('mcPdxRegionCerrar')?.addEventListener('click', () => $('mcPdxRegionHoja').close())
  $('mcPdxRegionHoja')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close() })
  $('mcPanelPokedex').addEventListener('click', (e) => {
    const region = e.target.closest('[data-pdx-region]')
    if (region) {
      pdxRegion = Number(region.dataset.pdxRegion) || 0
      $('mcPdxRegionHoja')?.close()
      pintarPokedex()
      $('mcPokedexPanel')?.querySelector('.pdx-regiones .activa')?.scrollIntoView({ block: 'nearest', inline: 'center' })
      return
    }
    const mec = e.target.closest('[data-mec]')
    if (mec) return void pintarEspecie(mec.dataset.mec)
    const especie = e.target.closest('[data-dex]')
    if (especie) return pintarEspecie(Number(especie.dataset.dex))
    if (e.target.closest('#pdxVolver')) ctx.subirNivel()
  })
  $('mcPokedexPanel')?.addEventListener('click', (e) => {
    const ver = e.target.closest('[data-pdx-cameos]')
    if (ver) {
      viendoCameos = ver.dataset.pdxCameos === '1'
      ctx.irA({ cameos: viendoCameos ? 1 : null }, { push: false })
      tope = TANDA
      textoEspecie = ''
      // Una rareza que aquí no hay la dejaría vacía sin que se viera por qué.
      for (const g of FILTROS_CATALOGO) filtrosEspecie[g.id].clear()
      pintarEspecieFiltrada()
      return void document.querySelector(`[data-pdx-cameos="${viendoCameos ? 1 : 0}"]`)?.focus({ preventScroll: true })
    }
    const suMec = e.target.closest('[data-pdx-mec]')
    if (suMec) {
      mecEspecie = suMec.dataset.pdxMec
      tope = TANDA
      guardarFiltros('especie', { mecanica: mecEspecie })
      const fila = suMec.parentElement.scrollLeft
      pintarEspecieFiltrada()
      const nueva = $('mcPokedexPanel').querySelector('.pdx-mecs')
      if (nueva) nueva.scrollLeft = fila
      return void nueva?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
    }
    if (e.target.closest('#pdxMas')) {
      tope += TANDA
      return void pintarEspecieFiltrada()
    }
    if (e.target.closest('#pdxVariantes')) {
      const m = mitadTocada(e)
      if (m && (m === 'separar') === Boolean(ctx.album.split)) return
      ctx.album.split = !ctx.album.split
      try { localStorage.setItem('mc-split', ctx.album.split ? '1' : '0') } catch {}
      ctx.pintarVistaVariantes()
      pintarEspecieFiltrada()
    }
  })
  $('mcPokedexPanel')?.addEventListener('input', (e) => {
    if (e.target.id !== 'pdxEspecieBuscar') return
    const donde = e.target.selectionStart
    textoEspecie = e.target.value
    pintarEspecieFiltrada()
    const campo = $('pdxEspecieBuscar')
    if (campo) {
      campo.focus()
      campo.setSelectionRange(donde, donde)
    }
  })
  $('mcPdxGrupos')?.addEventListener('click', (e) => {
    // La lista (1370): Mostrar, Ordenar y Tipo.
    const lista = e.target.closest('[data-pdxl-mostrar], [data-pdxl-orden], [data-pdxl-tipo]')
    if (lista) {
      if (lista.dataset.pdxlMostrar) {
        pdxMostrar = lista.dataset.pdxlMostrar
        ctx.pdxSoloMios = pdxMostrar === 'tengo'
      } else if (lista.dataset.pdxlOrden) { pdxOrden = lista.dataset.pdxlOrden; guardarOrden('pokedex', pdxOrden) }
      else if (pdxTipos.has(lista.dataset.pdxlTipo)) pdxTipos.delete(lista.dataset.pdxlTipo)
      else pdxTipos.add(lista.dataset.pdxlTipo)
      ctx.especieAbierta = null
      return pintarPokedex()
    }
    // El orden de una especie (1370).
    const ordenE = e.target.closest('[data-pdx-orden]')
    const sentidoE = e.target.closest('[data-pdx-sentido]')
    if (ordenE || sentidoE) {
      if (sentidoE) sentidoEspecie = sentidoE.dataset.pdxSentido
      else if (ordenE.dataset.pdxOrden !== ordenEspecie) { ordenEspecie = ordenE.dataset.pdxOrden; sentidoEspecie = null }
      guardarOrdenYSentido('especie', ordenEspecie, sentidoEspecie)
      // Por precio, los precios de sus cartas primero (1521).
      if (ordenEspecie === 'precio') return void ctx.cargarPreciosDe(cartasDeLaEspecieAhora().map((c) => c.id)).then(() => pintarEspecieFiltrada())
      return pintarEspecieFiltrada()
    }
    const que = e.target.closest('[data-pdx-que]')
    if (que) {
      ctx.pdxSoloFaltan = que.dataset.pdxQue === 'faltan'
      soloTengo = que.dataset.pdxQue === 'tengo'
      guardarFiltros('especie', { que: soloTengo ? 'tengo' : ctx.pdxSoloFaltan ? 'faltan' : '' })
      return pintarEspecieFiltrada()
    }
    // El idioma de tus copias (577), en la hoja desde la 1055.
    const idioma = e.target.closest('[data-pdx-idioma]')
    if (idioma) {
      ctx.pdxIdioma = idioma.dataset.pdxIdioma
      return pintarEspecieFiltrada()
    }
    const chip = e.target.closest('[data-egrupo]')
    if (!chip) return
    const conjunto = filtrosEspecie[chip.dataset.egrupo]
    if (conjunto.has(chip.dataset.evalor)) conjunto.delete(chip.dataset.evalor)
    else conjunto.add(chip.dataset.evalor)
    guardarFiltros('especie', { [chip.dataset.egrupo]: [...conjunto] })
    pintarEspecieFiltrada()
  })
  $('mcPdxFiltrosCerrar')?.addEventListener('click', () => $('mcPdxPanelFiltros').close())
  $('mcPdxFiltrosVer')?.addEventListener('click', () => $('mcPdxPanelFiltros').close())
  $('mcPdxFiltrosLimpiar')?.addEventListener('click', () => {
    // En la lista, Mostrar y Tipo (el orden no es un filtro y se queda).
    if (!ctx.especieAbierta) {
      pdxMostrar = 'todos'
      ctx.pdxSoloMios = false
      pdxTipos.clear()
      return pintarPokedex()
    }
    for (const g of FILTROS_CATALOGO) filtrosEspecie[g.id].clear()
    mecEspecie = ''
    guardarFiltros('especie', null)
    ctx.pdxIdioma = ''
    ctx.pdxSoloFaltan = false
    soloTengo = false
    pintarEspecieFiltrada()
  })
  $('mcPdxPanelFiltros')?.addEventListener('click', (e) => {
    const c = e.currentTarget.getBoundingClientRect()
    const dentro = e.clientX >= c.left && e.clientX <= c.right && e.clientY >= c.top && e.clientY <= c.bottom
    if (!dentro) e.currentTarget.close()
  })
}
