import { escapeHtml } from '../app.js'
import { rutaDeCarta } from '../carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../escaneo-carta.js'
import { nombreDeSet } from '../catalogo-series.js'
import { euros, valorDeLinea, idiomaDe } from '../cardmarket.js'
import { banderaHtml } from '../precio-vista.js'
import { tramoDe } from '../avisos-grupos.js'
import { showToast } from '../toast.js'
import { icons } from '../icons.js'
import { abrirAviso } from '../avisos-precio.js'
import * as datos from './datos.js'
import { movidasDe } from './movidas.js'
import { migasHtml } from './migas.js'

const $ = (id) => document.getElementById(id)

export const PERIODOS = [['7D', 7], ['1M', 30], ['6M', 182], ['1A', 365]]
const TOPE_CARTAS = 600
const DE_UNA_VEZ = 50

let ctx = null
const recordar = (clave, valor) => { try { localStorage.setItem(clave, valor) } catch {} }
const recordado = (clave, vale, porDefecto) => { try { const v = localStorage.getItem(clave); return vale.includes(v) ? v : porDefecto } catch { return porDefecto } }
let periodo = recordado('mc-mov-periodo', PERIODOS.map((p) => p[0]), '1M')
let filtro = 'todas'
let orden = 'pct'
let modoRanking = recordado('mc-rank-modo', ['copia', 'linea'], 'copia')
let cuantas = DE_UNA_VEZ
const pedidos = new Map()
let version = 0
// En la app (1651), la misma lista con otra cara: js/app-cifras.js, que solo se baja allí.
const EN_LA_APP = Boolean(globalThis.document?.documentElement?.classList.contains('en-app'))
let app = null

export function lineasConPrecio(lineas, valorDe, tope = TOPE_CARTAS) {
  return (lineas || [])
    .map((l) => ({ l, v: valorDe(l) || 0 }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, tope)
    .map((x) => x.l)
}

export function resumenDeMovidas(movidas, lineas) {
  const copiasDe = (m) => (lineas || []).filter((l) => l.card_id === m.carta?.id && (l.idioma || 'es') === m.idioma).reduce((n, l) => n + (Number(l.cantidad) || 1), 0) || 1
  let suben = 0, bajan = 0, total = 0
  for (const m of movidas || []) {
    if (m.cambio > 0) suben++
    else if (m.cambio < 0) bajan++
    total += m.cambio * copiasDe(m)
  }
  return { suben, bajan, total: Math.round(total * 100) / 100 }
}

// Las movidas filtradas y ordenadas como se piden.
export function ordenarMovidas(movidas, { filtro = 'todas', orden = 'pct' } = {}) {
  const lista = (movidas || []).filter((m) => (filtro === 'suben' ? m.cambio > 0 : filtro === 'bajan' ? m.cambio < 0 : true))
  const peso = orden === 'eur' ? (m) => Math.abs(m.cambio) : (m) => Math.abs(m.pct ?? 0)
  return lista.sort((a, b) => peso(b) - peso(a) || Math.abs(b.cambio) - Math.abs(a.cambio))
}

export function rankingDe(lineas, { clave, valorDe, busca, modo = 'copia' }) {
  const porCarta = new Map()
  let total = 0
  for (const l of lineas || []) {
    const v = valorDe(l)
    if (!(v > 0)) continue
    const copias = Number(l.cantidad) || 1
    const unidad = v / copias
    total += v
    const k = clave(l)
    const fila = porCarta.get(k) || { linea: l, unidad: 0, copias: 0, total: 0, idiomas: new Set() }
    if (unidad > fila.unidad) { fila.unidad = unidad; fila.linea = l }
    fila.copias += copias
    fila.total += v
    fila.idiomas.add(l.idioma || 'es')
    porCarta.set(k, fila)
  }
  const filas = [...porCarta.values()].sort((a, b) => (modo === 'linea' ? b.total - a.total : b.unidad - a.unidad) || b.total - a.total)
  let acumulado = 0
  return {
    total,
    filas: filas.map((f, i) => {
      acumulado += f.total
      return { puesto: i + 1, carta: busca(f.linea), linea: f.linea, unidad: f.unidad, copias: f.copias, total: f.total, idiomas: [...f.idiomas], parte: total ? (f.total / total) * 100 : 0, acumulado: total ? (acumulado / total) * 100 : 0 }
    }),
  }
}

// ── La pantalla ──

export function montar(c) { ctx = c }

export async function abrir(c, vista) {
  ctx = c
  cuantas = DE_UNA_VEZ
  if (vista === 'ranking') return pintarRanking()
  if (vista === 'anadidas') return pintarAnadidas()
  return pintarMovimientos()
}

const setDe = (c) => nombreDeSet(c.tcg_sets?.name ? c.tcg_sets : (ctx.todosLosSets || []).find((x) => x.id === c.set_id) || c.tcg_sets) || c.set_id || ''
const n = (x) => Number(x).toLocaleString('es-ES', { useGrouping: 'always' })
const pctTxt = (p) => `${Math.abs(Math.round(p))} %`

export function filaDeMovidaHtml(m, { nombre, larga = false }) {
  const c = m.carta
  const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
  const signo = m.cambio > 0 ? '+' : '−'
  const pct = m.pct === null ? `${signo}${euros(Math.abs(m.cambio))}` : `${signo}${pctTxt(m.pct)}`
  const detalle = larga ? `${escapeHtml(`${signo}${euros(Math.abs(m.cambio))}${m.pct === null ? '' : ` · ${signo}${pctTxt(m.pct)}`}`)}<span class="mc-movida-antes"> · antes ${escapeHtml(euros(m.antes))}</span>` : escapeHtml(pct)
  const copias = larga && m.copias ? ` · ${m.copias === 1 ? '1 copia' : `${m.copias} copias`}` : ''
  const campana = larga ? `<button type="button" class="mc-movida-campana" data-alerta-de="${escapeHtml(c.id)}" data-market="${escapeHtml(c.market || 'WEST')}" data-idioma="${escapeHtml(m.idioma || 'es')}" data-precio="${m.ahora}" aria-label="${escapeHtml(`Avísame de ${nombre}`)}" title="Avísame">${icons.bell(16)}</button>` : ''
  return `<li${larga ? ' class="mc-anadida"' : ''}><a class="mc-movida ${m.cambio > 0 ? 'sube' : 'baja'}" href="${escapeHtml(rutaDeCarta(c))}" data-carta="${escapeHtml(c.id)}" aria-label="${escapeHtml(`${nombre}: ${pct} en el periodo, de ${euros(m.antes)} a ${euros(m.ahora)}`)}">
    <span class="mc-movida-foto">${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}</span>
    <span class="mc-movida-nombre"><b>${escapeHtml(nombre)}</b><small>${escapeHtml(setDe(c))}${larga ? ` ${banderaHtml(m.idioma || 'es')}` : ''}${escapeHtml(copias)}</small></span>
    <span class="mc-movida-precio"><b>${escapeHtml(euros(m.ahora))}</b><small>${detalle}</small></span>
  </a>${campana}</li>`
}

export const cabeceraDeVistaHtml = (titulo, mandos = '') => `<div class="mc-vista-cab">
    ${migasHtml([{ texto: 'Panel', id: 'mcVistaVolver' }])}
    <h2 class="mc-subtitulo mc-vista-titulo">${escapeHtml(titulo)}</h2>
    ${mandos}
  </div>`
const cabeceraHtml = cabeceraDeVistaHtml

const seg = (grupo, id, texto, activo, cuenta = null) => `<button type="button" data-${grupo}="${id}" aria-pressed="${activo ? 'true' : 'false'}">${escapeHtml(texto)}${cuenta == null ? '' : ` <small>${n(cuenta)}</small>`}</button>`

export function engancharVolver(panel, c = ctx) {
  panel.querySelector('#mcVistaVolver')?.addEventListener('click', () => c.cambiarPestania('resumen'))
}

export function tramosDeAnadidas(lineas, { ahora = Date.now(), sinPagado = false } = {}) {
  const orden = [...(lineas || [])]
    .filter((l) => !sinPagado || !(Number(l.precio_compra) > 0))
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
  const tramos = []
  for (const l of orden) {
    const nombre = l.created_at ? tramoDe(l.created_at, ahora, { meses: true }) : 'Sin fecha'
    let t = tramos[tramos.length - 1]
    if (!t || t.nombre !== nombre) { t = { nombre, lineas: [], copias: 0, pagado: 0, sinApuntar: 0 }; tramos.push(t) }
    const copias = Number(l.cantidad) || 1
    t.lineas.push(l)
    t.copias += copias
    if (Number(l.precio_compra) > 0) t.pagado += Number(l.precio_compra) * copias
    else t.sinApuntar += 1
  }
  return tramos
}

let sinPagado = false
async function pintarAnadidas() {
  const panel = $('mcPanelAnadidas')
  if (!panel || !ctx.esMia) return
  const [ls, , busca] = ctx.pTodo()
  sinPagado = new URLSearchParams(location.search).get('sin') === 'pagado'
  const sinApuntar = ls.filter((l) => !(Number(l.precio_compra) > 0)).length
  const modos = `<div class="mc-seg mc-seg-sueltas mc-vista-modos" role="group" aria-label="Cuáles">${seg('sin', 'todas', 'Todas', !sinPagado, ls.length)}${seg('sin', 'pagado', 'Sin apuntar lo pagado', sinPagado, sinApuntar)}</div>`
  if (!panel.dataset.montado) {
    panel.innerHTML = `${cabeceraHtml('Añadidas', modos)}
      <p class="mc-vista-resumen" id="mcAnadResumen"></p>
      <div id="mcAnadLista"></div>`
    panel.dataset.montado = '1'
    engancharVolver(panel)
    panel.addEventListener('click', (e) => {
      const m = e.target.closest('[data-sin]')
      if (m) {
        const url = new URL(location.href)
        if (m.dataset.sin === 'pagado') url.searchParams.set('sin', 'pagado')
        else url.searchParams.delete('sin')
        history.replaceState(null, '', url)
        cuantas = DE_UNA_VEZ
        void pintarAnadidas()
        return
      }
      if (e.target.closest('[data-mas]')) { cuantas += DE_UNA_VEZ; void pintarAnadidas() }
    })
    panel.addEventListener('change', (e) => {
      const campo = e.target.closest('input[data-pagado-de]')
      if (campo) void guardarPagado(campo)
    })
  } else {
    panel.querySelector('.mc-vista-modos').outerHTML = modos
  }
  const tramos = tramosDeAnadidas(ls, { sinPagado })
  const lista = $('mcAnadLista')
  const total = tramos.reduce((n2, t) => n2 + t.lineas.length, 0)
  $('mcAnadResumen').innerHTML = sinPagado
    ? (total ? `<b>${n(total)}</b> ${total === 1 ? 'línea sin lo que pagaste' : 'líneas sin lo que pagaste'}: apúntalo aquí y entran en «Lo que te costó».` : 'Todas tus cartas tienen apuntado lo que pagaste.')
    : (total ? `<b>${n(total)}</b> ${total === 1 ? 'línea' : 'líneas'}, de la última que añadiste a la primera.` : '')
  if (!total) {
    lista.innerHTML = `<p class="empty-state">${sinPagado ? 'No queda ninguna por apuntar.' : 'Todavía no has añadido ninguna carta.'}</p>`
    return
  }
  let quedan = cuantas
  const trozos = []
  for (const t of tramos) {
    if (quedan <= 0) break
    const filas = t.lineas.slice(0, quedan)
    quedan -= filas.length
    trozos.push(`<h3 class="mc-vista-tramo">${escapeHtml(t.nombre)}<small>${n(t.copias)} ${t.copias === 1 ? 'carta' : 'cartas'}${t.pagado ? ` · ${escapeHtml(euros(t.pagado))}` : ''}${t.sinApuntar && !sinPagado ? ` · ${n(t.sinApuntar)} sin apuntar` : ''}</small></h3>
      <ul class="mc-movidas mc-anadidas">${filas.map((l) => filaDeAnadidaHtml(l, busca(l))).join('')}</ul>`)
  }
  lista.innerHTML = trozos.join('') + (total > cuantas ? `<p class="mc-vista-mas"><button type="button" class="btn-secondary" data-mas>Ver ${n(Math.min(DE_UNA_VEZ, total - cuantas))} más</button></p>` : '')
}

function filaDeAnadidaHtml(l, c) {
  const escaneo = c ? atributosDeEscaneo(cadenaDeEscaneo(c)) : ''
  const nombre = c ? ctx.nombreDe(c) : 'Carta'
  const copias = Number(l.cantidad) || 1
  const pagado = Number(l.precio_compra) > 0 ? Number(l.precio_compra) : null
  const dato = pagado !== null
    ? `<b>+${n(copias)}</b><small>pagaste ${escapeHtml(euros(pagado))}${copias > 1 ? ' por copia' : ''}</small>`
    : `<b>+${n(copias)}</b><label class="mc-anadida-pagado"><span class="sr-only">Lo que pagaste por ${escapeHtml(nombre)} (€)</span><input type="text" inputmode="decimal" placeholder="Pagaste (€)" data-pagado-de="${escapeHtml(l.id)}" /></label>`
  return `<li class="mc-anadida"><a class="mc-movida" href="${escapeHtml(c ? rutaDeCarta(c) : '#')}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} aria-label="${escapeHtml(nombre)}">
    <span class="mc-movida-foto">${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}</span>
    <span class="mc-movida-nombre"><b>${escapeHtml(nombre)}</b><small>${c ? escapeHtml(setDe(c)) : ''} ${banderaHtml(l.idioma || 'es')} ${escapeHtml(idiomaDe(l.idioma || 'es').nombre || '')}</small></span>
  </a><span class="mc-movida-precio mc-anadida-dato">${dato}</span></li>`
}

async function guardarPagado(campo) {
  const id = campo.dataset.pagadoDe
  const valor = Number(String(campo.value).replace(',', '.'))
  if (!(valor > 0)) { campo.value = ''; return }
  campo.disabled = true
  try {
    const nueva = await datos.actualizar(id, { precio_compra: Math.round(valor * 100) / 100 })
    ctx.cambiarLinea(id, nueva)
    showToast('Apuntado')
    // Se repinta entero: cambia la cuenta del tramo y, filtrando, la fila se va.
    void pintarAnadidas()
  } catch (err) {
    campo.disabled = false
    showToast(err?.message || 'No se ha podido guardar', 'error')
  }
}

async function pintarMovimientos() {
  const panel = $('mcPanelMovimientos')
  if (!panel || !ctx.esMia) return
  const v = ++version
  if (EN_LA_APP) app = await import('../app-cifras.js')
  const [ls, , busca] = ctx.pTodo()
  const conPrecio = lineasConPrecio(ls, (l) => valorDeLinea(l, ctx.precioDe(l)))
  const periodos = `<div class="mc-valor-rangos mc-vista-periodos" role="group" aria-label="Periodo">${PERIODOS.map(([id]) => `<button type="button" class="mc-valor-rango${id === periodo ? ' activo' : ''}" data-periodo="${id}" aria-pressed="${id === periodo}">${id}</button>`).join('')}${app ? app.masMandosHtml(filtro !== 'todas' || orden !== 'pct') : ''}</div>`
  if (!panel.dataset.montado) {
    panel.innerHTML = `${app ? '<div id="mcMovPrimera"></div>' : ''}${cabeceraHtml('Movimientos', periodos)}
      <div class="mc-vista-mandos" id="mcMovMandos"></div>
      <p class="mc-vista-resumen" id="mcMovResumen" aria-live="polite"></p>
      <div id="mcMovLista"></div>`
    panel.dataset.montado = '1'
    engancharVolver(panel)
    panel.addEventListener('click', (e) => {
      const p = e.target.closest('[data-periodo]')
      if (p) { periodo = p.dataset.periodo; recordar('mc-mov-periodo', periodo); cuantas = DE_UNA_VEZ; void pintarMovimientos(); return }
      const mas = e.target.closest('[data-mov-mas]')
      if (mas) { mas.setAttribute('aria-expanded', String(panel.classList.toggle('app-mov-mandos'))); return }
      const f = e.target.closest('[data-filtro]')
      if (f) { filtro = f.dataset.filtro; cuantas = DE_UNA_VEZ; pintarListaDeMovidas(); return }
      const o = e.target.closest('[data-orden]')
      if (o) { orden = o.dataset.orden; pintarListaDeMovidas(); return }
      if (e.target.closest('[data-mas]')) { cuantas += DE_UNA_VEZ; pintarListaDeMovidas(); return }
      const campana = e.target.closest('[data-alerta-de]')
      if (campana) abrirAviso({ cardId: campana.dataset.alertaDe, market: campana.dataset.market, idioma: campana.dataset.idioma, precio: Number(campana.dataset.precio) || null })
    })
  } else {
    panel.querySelector('.mc-vista-periodos').outerHTML = periodos
  }
  const lista = $('mcMovLista')
  if (!conPrecio.length) {
    $('mcMovMandos').innerHTML = ''
    $('mcMovResumen').textContent = ''
    lista.innerHTML = '<p class="empty-state">Todavía no sabemos el precio de ninguna de tus cartas, así que no hay movimientos que enseñar.</p>'
    return
  }
  if (!pedidos.has(periodo)) {
    lista.innerHTML = `<ul class="mc-movidas" aria-hidden="true">${'<li class="mc-movida"><span class="skeleton mc-movida-foto"></span><span class="skeleton mc-movida-esq"></span></li>'.repeat(5)}</ul>`
    const dias = PERIODOS.find((p) => p[0] === periodo)[1]
    const desde = new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10)
    try {
      const filas = await datos.historicoDeExtremos(conPrecio.map((l) => l.card_id), desde)
      const movidas = movidasDe(conPrecio, filas, busca)
      for (const m of movidas) m.copias = conPrecio.filter((l) => l.card_id === m.carta.id && (l.idioma || 'es') === m.idioma).reduce((s, l) => s + (Number(l.cantidad) || 1), 0)
      pedidos.set(periodo, { movidas, resumen: resumenDeMovidas(movidas, conPrecio) })
    } catch (err) {
      if (v !== version) return
      lista.innerHTML = `<p class="empty-state">No se ha podido leer el histórico de precios: ${escapeHtml(err?.message || 'inténtalo en un momento')}.</p>`
      return
    }
  }
  if (v !== version || ctx.pestania !== 'movimientos') return
  pintarListaDeMovidas()
}

function pintarListaDeMovidas() {
  const lo = pedidos.get(periodo)
  const lista = $('mcMovLista')
  if (!lo || !lista) return
  const { movidas, resumen } = lo
  const nombreP = { '7D': 'esta semana', '1M': 'este mes', '6M': 'en seis meses', '1A': 'este año' }[periodo]
  $('mcMovMandos').innerHTML = `<div class="mc-seg mc-seg-sueltas" role="group" aria-label="Cuáles">${seg('filtro', 'todas', 'Todas', filtro === 'todas', movidas.length)}${seg('filtro', 'suben', 'Suben', filtro === 'suben', resumen.suben)}${seg('filtro', 'bajan', 'Bajan', filtro === 'bajan', resumen.bajan)}</div>
    <div class="mc-seg mc-seg-sueltas" role="group" aria-label="Orden">${seg('orden', 'pct', 'Por %', orden === 'pct')}${seg('orden', 'eur', 'Por €', orden === 'eur')}</div>`
  const signo = resumen.total > 0 ? '+' : resumen.total < 0 ? '−' : ''
  $('mcMovResumen').innerHTML = movidas.length
    ? `<b class="${resumen.total > 0 ? 'mc-gana' : resumen.total < 0 ? 'mc-pierde' : ''}">${signo}${escapeHtml(euros(Math.abs(resumen.total)))}</b> ${escapeHtml(nombreP)} en lo que tienes · <b>${n(resumen.suben)}</b> ${resumen.suben === 1 ? 'sube' : 'suben'} · <b>${n(resumen.bajan)}</b> ${resumen.bajan === 1 ? 'baja' : 'bajan'}`
    : ''
  const visibles = ordenarMovidas(movidas, { filtro, orden })
  if ($('mcMovPrimera')) $('mcMovPrimera').innerHTML = ''
  if (!visibles.length) {
    lista.innerHTML = `<p class="empty-state">${movidas.length ? `Ninguna de tus cartas ${filtro === 'suben' ? 'sube' : 'baja'} ${nombreP}.` : `Nada se ha movido ${nombreP}, o el histórico de precios no llega tan atrás.`}</p>`
    return
  }
  const tramo = visibles.slice(0, cuantas)
  if (app) {
    const d = (m) => ({ nombre: ctx.nombreDe(m.carta), euros, cuando: nombreP })
    // Los periodos van entre la primera y las demás: por eso se mudan aquí dentro.
    lista.innerHTML = `<ul class="app-movidas">${tramo.slice(1).map((m) => app.filaDeMovidaDeLaApp(m, d(m))).join('')}</ul>
      ${visibles.length > cuantas ? `<p class="mc-vista-mas"><button type="button" class="btn-secondary" data-mas>Ver más</button></p>` : ''}`
    $('mcMovPrimera').innerHTML = app.primeraMovidaHtml(tramo[0], d(tramo[0]))
    return
  }
  lista.innerHTML = `<ul class="mc-movidas">${tramo.map((m) => filaDeMovidaHtml(m, { nombre: ctx.nombreDe(m.carta), larga: true })).join('')}</ul>
    ${visibles.length > cuantas ? `<p class="mc-vista-mas"><button type="button" class="btn-secondary" data-mas>Ver ${n(Math.min(DE_UNA_VEZ, visibles.length - cuantas))} más</button></p>` : ''}`
}

function pintarRanking() {
  const panel = $('mcPanelRanking')
  if (!panel || !ctx.esMia) return
  const [ls, clave, busca] = ctx.pTodo()
  const modos = `<div class="mc-seg mc-seg-sueltas mc-vista-modos" role="group" aria-label="Por qué ordenar">${seg('modo', 'copia', 'Por copia', modoRanking === 'copia')}${seg('modo', 'linea', 'Por línea', modoRanking === 'linea')}</div>`
  if (!panel.dataset.montado) {
    panel.innerHTML = `${cabeceraHtml('Ranking', modos)}
      <p class="mc-vista-resumen" id="mcRankResumen"></p>
      <div id="mcRankLista"></div>`
    panel.dataset.montado = '1'
    engancharVolver(panel)
    panel.addEventListener('click', (e) => {
      const m = e.target.closest('[data-modo]')
      if (m) { modoRanking = m.dataset.modo; recordar('mc-rank-modo', modoRanking); cuantas = DE_UNA_VEZ; pintarRanking(); return }
      if (e.target.closest('[data-mas]')) { cuantas += DE_UNA_VEZ; pintarRanking() }
    })
  } else {
    panel.querySelector('.mc-vista-modos').outerHTML = modos
  }
  const r = rankingDe(ls, { clave, busca, valorDe: (l) => valorDeLinea(l, ctx.precioDe(l)), modo: modoRanking })
  const lista = $('mcRankLista')
  if (!r.filas.length) {
    $('mcRankResumen').textContent = ''
    lista.innerHTML = '<p class="empty-state">Todavía no sabemos el precio de ninguna de tus cartas.</p>'
    return
  }
  const cinco = r.filas[Math.min(4, r.filas.length - 1)]
  $('mcRankResumen').innerHTML = `<b>${n(r.filas.length)}</b> ${r.filas.length === 1 ? 'carta con precio' : 'cartas con precio'}, <b>${escapeHtml(euros(r.total))}</b> en total${r.filas.length > 1 ? ` · ${r.filas.length >= 5 ? 'las cinco primeras' : `las ${r.filas.length} primeras`} son el <b>${escapeHtml(pctTxt(cinco.acumulado))}</b>` : ''}${modoRanking === 'copia' ? ' · por lo que vale UNA copia' : ' · por lo que vale cada línea entera'}`
  const tramo = r.filas.slice(0, cuantas)
  lista.innerHTML = `<ol class="mc-movidas mc-ranking">${tramo.map((f) => {
    const c = f.carta
    if (!c) return ''
    const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
    const nombre = ctx.nombreDe(c)
    const cifra = modoRanking === 'linea' ? f.total : f.unidad
    return `<li><a class="mc-movida" href="${escapeHtml(rutaDeCarta(c))}" data-carta="${escapeHtml(c.id)}" aria-label="${escapeHtml(`${f.puesto}. ${nombre}: ${euros(cifra)}, el ${pctTxt(f.parte)} de tu colección`)}">
      <span class="mc-rank-puesto${f.puesto <= 3 ? ' mc-rank-podio' : ''}">${f.puesto}</span>
      <span class="mc-movida-foto">${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}</span>
      <span class="mc-movida-nombre"><b>${escapeHtml(nombre)}</b><small>${escapeHtml(setDe(c))} ${f.idiomas.slice(0, 2).map(banderaHtml).join('')} · ×${n(f.copias)}</small><span class="mc-rank-acum" aria-hidden="true"><i style="width:${Math.max(1, Math.min(100, f.acumulado)).toFixed(1)}%"></i></span></span>
      <span class="mc-movida-precio"><b>${escapeHtml(euros(cifra))}</b><small>${f.puesto > 1 ? `${escapeHtml(pctTxt(f.parte))} · acum. ${escapeHtml(pctTxt(f.acumulado))}` : `${escapeHtml(pctTxt(f.parte))} de todo`}</small></span>
    </a></li>`
  }).join('')}</ol>
    ${r.filas.length > cuantas ? `<p class="mc-vista-mas"><button type="button" class="btn-secondary" data-mas>Ver ${n(Math.min(DE_UNA_VEZ, r.filas.length - cuantas))} más</button></p>` : ''}`
}
