import { supabase } from './supabase.js'
import { claveDeVista, pintarUltimaVista, guardarVista, tomarPartes, visiblesDe, vistaAlDia } from './ultima-vista.js'
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { urlDeLogo, urlDeLogoPorPartes } from './carta-ruta.js'
import { nombreDeSet, plegarHermanos, esDelTCG, logosDePago, padreDeColeccion } from './catalogo-series.js'
import { sinMigracion } from './sin-migracion.js'
import { MERCADOS_VISIBLES, MERCADO_POR_DEFECTO } from './mercados.js'
import { normalizeSearch } from './texto.js'

export function diasHasta(fecha, hoy = new Date().toISOString().slice(0, 10)) {
  const ms = Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)
  return Math.round(ms / 86400_000)
}

export function cuentaAtras(dias) {
  if (dias === 0) return '¡Sale hoy!'
  if (dias === 1) return 'Sale mañana'
  return `Faltan ${dias} días`
}

export function relojHasta(fecha, ahora = Date.now()) {
  const sale = new Date(`${fecha}T00:00:00`).getTime()
  const ms = sale - ahora
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const dias = Math.floor(ms / 864e5)
  const horas = Math.floor((ms % 864e5) / 36e5)
  const minutos = Math.floor((ms % 36e5) / 6e4)
  if (dias >= 1) return `faltan ${dias} ${dias === 1 ? 'día' : 'días'} y ${horas} h`
  return `faltan ${horas} h y ${minutos} min`
}

export function digitosHasta(fecha, ahora = Date.now()) {
  const ms = new Date(`${fecha}T00:00:00`).getTime() - ahora
  if (!Number.isFinite(ms) || ms <= 0) return null
  return { dias: Math.floor(ms / 864e5), horas: Math.floor((ms % 864e5) / 36e5), minutos: Math.floor((ms % 36e5) / 6e4) }
}

function relojHtml(fecha, ahora = Date.now()) {
  const d = digitosHasta(fecha, ahora)
  const frase = cuentaDelDestacado(fecha, ahora)
  if (!d) return escapeHtml(frase)
  const caja = (n, uno, varios) => `<span class="lanz-digito"><b>${String(n).padStart(2, '0')}</b><small>${n === 1 ? uno : varios}</small></span>`
  return `<span class="lanz-digitos" aria-hidden="true">${caja(d.dias, 'día', 'días')}${caja(d.horas, 'hora', 'horas')}${caja(d.minutos, 'min', 'min')}</span><span class="sr-only">${escapeHtml(frase)}</span>`
}

export function cuentaDelDestacado(fecha, ahora = Date.now()) {
  const dias = diasHasta(fecha, new Date(ahora).toISOString().slice(0, 10))
  if (dias > 3) return cuentaAtras(dias)
  const reloj = relojHasta(fecha, ahora)
  return reloj ? `Faltan ${reloj.slice('faltan '.length)}` : cuentaAtras(dias)
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function fechaBonita(fecha) {
  const [a, m, d] = String(fecha).split('-').map(Number)
  if (!a || !m || !d) return fecha
  return `${d} de ${MESES[m - 1]} de ${a}`
}

export const CATALOGOS = [
  { mercado: 'WEST', nombre: 'Occidental', bandera: '' },
  { mercado: 'JP', nombre: 'Japonés', bandera: '🇯🇵' },
].filter((c) => MERCADOS_VISIBLES.includes(c.mercado))

const CLAVE_CATALOGO = 'lanz-catalogo'
const FECHA = /^\d{4}-\d{2}-\d{2}$/

export function eventoDeSet(s, mercado = MERCADO_POR_DEFECTO) {
  return {
    id: String(s.id),
    mercado,
    nombre: nombreDeSet(s),
    fecha: String(s.release_date || '').slice(0, 10),
    imagen: logosDePago({ market: mercado, ...s })[0] || urlDeLogo(s.logo_path, mercado) || urlDeLogoPorPartes(s.serie_id, s.id, mercado) || null,
    codigo: s.tcg_online_code || null,
    cartas: s.card_count_official || s.card_count_total || null,
    total: s.card_count_total || s.card_count_official || null,
    // Su expansión en TCGGO, para pedir sus productos (762, Z1).
    tcggo: s.tcggo_id ?? null,
    // Escondida (una próxima sin cartas todavía) no tiene página a la que ir.
    href: s.oculto ? null : `/cartas.html?ver=album&set=${encodeURIComponent(String(s.id))}&catalogo=${encodeURIComponent(mercado)}`,
  }
}

export function eventosDelCatalogo(filas, mercado = MERCADO_POR_DEFECTO) {
  const sets = (filas || []).filter((s) => s && s.id && (!s.oculto || s.tcggo_id != null) && FECHA.test(String(s.release_date || '').slice(0, 10)) && esDelTCG(s))
  return plegarHermanos(sets.map((s) => ({ ...s }))).map((s) => eventoDeSet(s, mercado))
}

export function fundirConManuales(eventos, manuales) {
  const nombres = new Set(eventos.map((e) => normalizeSearch(e.nombre)))
  const preventas = new Map((manuales || []).filter((m) => m?.nombre && FECHA.test(m.preventa || '')).map((m) => [normalizeSearch(m.nombre), m.preventa]))
  for (const e of eventos) if (preventas.has(normalizeSearch(e.nombre))) e.preventa = preventas.get(normalizeSearch(e.nombre))
  const extra = (manuales || [])
    .filter((m) => m && m.nombre && FECHA.test(m.fecha || '') && !nombres.has(normalizeSearch(m.nombre)))
    .map((m) => ({ id: null, mercado: null, nombre: m.nombre, fecha: m.fecha, imagen: m.imagen || null, codigo: null, cartas: null, href: null, notas: m.notas || '', manual: true, preventa: FECHA.test(m.preventa || '') ? m.preventa : null }))
  return [...eventos, ...extra]
}

export function partir(eventos, hoy = new Date().toISOString().slice(0, 10)) {
  const todos = [...eventos].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.nombre.localeCompare(b.nombre)))
  const proximos = todos.filter((e) => e.fecha >= hoy)
  const pasados = todos.filter((e) => e.fecha < hoy).reverse()
  return { siguiente: proximos[0] || null, proximos: proximos.slice(1), pasados }
}

export function porAnno(eventos) {
  const grupos = []
  for (const e of eventos) {
    const anno = e.fecha.slice(0, 4)
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.anno === anno) ultimo.eventos.push(e)
    else grupos.push({ anno, eventos: [e] })
  }
  return grupos
}

export function catalogoElegido(search = '', guardado = null) {
  const pedido = new URLSearchParams(search).get('catalogo')
  if (CATALOGOS.some((c) => c.mercado === pedido)) return pedido
  if (CATALOGOS.some((c) => c.mercado === guardado)) return guardado
  return CATALOGOS[0]?.mercado || MERCADO_POR_DEFECTO
}

// ── Las consultas ──
async function filasDelCatalogo(mercado) {
  const { data, error } = await supabase
    .from('tcg_sets')
    .select('id,market,name,name_en,serie_id,serie_name,serie_name_en,logo_path,logo_scrydex,logo_tcggo,release_date,card_count_official,card_count_total,tcg_online_code,oculto,tcggo_id')
    .eq('market', mercado)
    .limit(2000)
  if (error) throw error
  return data || []
}

async function manuales() {
  try {
    const { data } = await supabase.from('site_settings').select('value').eq('key', 'lanzamientos').maybeSingle()
    return data?.value?.sets || []
  } catch {
    return []
  }
}

export async function cargarCalendario(mercado) {
  const [filas, aMano] = await Promise.all([filasDelCatalogo(mercado), mercado === 'WEST' ? manuales() : []])
  return partir(fundirConManuales(eventosDelCatalogo(filas, mercado), aMano))
}

// ── Pintar ──
const MESES_CORTOS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']

const logoHtml = (e, clase) => (e.imagen
  ? `<img class="${clase}" src="${escapeHtml(e.imagen)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.hidden=true" />`
  : `<span class="${clase} lanzamiento-logo-hueco">${icons.cards(22)}</span>`)

const detalleHtml = (e) => [
  fechaBonita(e.fecha),
  e.cartas ? `${e.cartas} cartas` : '',
  e.notas ? escapeHtml(e.notas) : '',
  e.manual ? 'anunciado' : '',
].filter(Boolean).join(' · ')

function eventoHtml(e, futuro) {
  const [a, m, d] = String(e.fecha).split('-').map(Number)
  const etiqueta = e.href ? 'a' : 'div'
  const sub = [e.cartas ? `${e.cartas} cartas` : e.manual ? 'Sin nombre aún' : '', futuro ? cuentaAtras(diasHasta(e.fecha)).toLowerCase() : ''].filter(Boolean).join(' · ')
  return `
    <div class="lanz-evento ${futuro ? '' : 'lanzamiento-pasado'}">
      <div class="lanz-dia">
        <strong>${d}</strong>
        <span>${MESES_CORTOS[m - 1]}</span>
        <span class="lanz-anno">${a}</span>
      </div>
      <${etiqueta} class="lanzamiento-tarjeta"${e.href ? ` href="${escapeHtml(e.href)}"` : ''}>
        <div class="lanzamiento-texto">
          <strong>${escapeHtml(e.nombre)}</strong>
          <span class="subtext">${escapeHtml(sub)}</span>
        </div>
        ${logoHtml(e, 'lanzamiento-logo')}
        <span class="lanzamiento-cuenta sr-only">${cuentaAtras(diasHasta(e.fecha))}</span>
      </${etiqueta}>
    </div>`
}

function filaHtml(e) {
  const [a, m, d] = String(e.fecha).split('-').map(Number)
  const etiqueta = e.href ? 'a' : 'div'
  return `<${etiqueta} class="lanz-fila"${e.href ? ` href="${escapeHtml(e.href)}"` : ''}${e.id ? ` data-set="${escapeHtml(e.id)}"` : ''}${e.total ? ` data-total="${e.total}"` : ''}>
    <span class="lanz-fila-dia"><b>${d}</b><span>${MESES_CORTOS[m - 1]}</span></span>
    ${logoHtml(e, 'lanz-fila-logo')}
    <span class="lanz-fila-texto">
      <strong>${escapeHtml(e.nombre)}${e.codigo ? ` <span class="lanz-chapa">${escapeHtml(e.codigo)}</span>` : ''}</strong>
      <span class="lanz-fila-sub">${e.cartas ? `${e.cartas} cartas` : e.manual ? 'anunciado' : ''}</span>
      <span class="lanz-fila-fecha">${d} ${MESES_CORTOS[m - 1].toLowerCase()} ${a}</span>
    </span>
    <span class="lanz-fila-prog" hidden></span>
  </${etiqueta}>`
}

export function progresoPorSet(filas) {
  const m = new Map()
  for (const f of filas || []) {
    if (!f?.set_id) continue
    const suyo = padreDeColeccion(f.set_id) || f.set_id
    m.set(suyo, (m.get(suyo) || 0) + (Number(f.distintas) || 0))
  }
  return m
}

async function pintarProgreso(mercado) {
  const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }))
  if (!session) return
  const { data, error } = await supabase.rpc('coleccion_por_set', { p_market: mercado })
  if (error) {
    if (!sinMigracion(error)) console.warn('[lanzamientos] progreso:', error.message)
    return
  }
  const tengo = progresoPorSet(data)
  for (const fila of document.querySelectorAll('#listaPasados .lanz-fila[data-set]')) {
    const n = tengo.get(fila.dataset.set) || 0
    const total = Number(fila.dataset.total) || 0
    const prog = fila.querySelector('.lanz-fila-prog')
    prog.textContent = total ? `${n}/${total}` : String(n)
    prog.hidden = false
    prog.classList.toggle('lanz-fila-prog-cero', n === 0)
    const sub = fila.querySelector('.lanz-fila-sub')
    if (sub && total) sub.hidden = true
    if (total) {
      const pct = Math.min(100, Math.round((n / total) * 100))
      prog.classList.add('lanz-anillo')
      prog.style.setProperty('--pct', String(pct))
      prog.dataset.pct = `${pct} %`
    }
  }
}

function destacadoHtml(e) {
  return `
    <div class="lanzamiento-destacado lanz-cartel">
      <span class="eyebrow lanz-cartel-ceja">El siguiente set · ${escapeHtml(fechaBonita(e.fecha))}</span>
      <h2 class="lanz-cartel-titulo">${e.href ? `<a href="${escapeHtml(e.href)}">` : ''}${logoHtml(e, 'lanzamiento-logo-grande')}<span class="lanz-cartel-nombre">${escapeHtml(e.nombre)}</span>${e.href ? '</a>' : ''}</h2>
      <span class="lanzamiento-cuenta lanzamiento-cuenta-grande lanz-reloj" data-fecha="${escapeHtml(e.fecha)}">${relojHtml(e.fecha)}</span>
      <p class="subtext lanz-cartel-pie">${[e.cartas ? `${e.cartas} cartas` : '', e.codigo].filter(Boolean).map(escapeHtml).join(' · ')}</p>
      <button type="button" class="btn-secondary lanz-compartir" data-lanz-compartir>${icons.share(16)} Compartir</button>
    </div>`
}

const $ = (id) => document.getElementById(id)

async function pintar(mercado) {
  const destacadoEl = $('proximoDestacado')
  for (const id of ['proximoDestacado', 'seccionProximos', 'seccionPasados', 'lanzamientosVacio', 'lanzamientosError']) $(id)?.classList.add('hidden')
  $('lanzamientosCargando')?.classList.remove('hidden')
  // El calendario de la última vez de este catálogo, ya (894).
  const clave = claveDeVista(`lanzamientos:${mercado}`)
  if (pintarUltimaVista(clave)) $('lanzamientosCargando')?.classList.add('hidden')
  const guardar = () => {
    vistaAlDia()
    guardarVista(clave, tomarPartes(['proximoDestacado', 'listaProximos', 'listaPasados', 'cuantosPasados']), { visibles: visiblesDe(['proximoDestacado', 'seccionProximos', 'seccionPasados', 'lanzamientosVacio']) })
  }
  let cal
  try {
    cal = await cargarCalendario(mercado)
  } catch {
    vistaAlDia()
    $('lanzamientosCargando')?.classList.add('hidden')
    $('lanzamientosError')?.classList.remove('hidden')
    return
  }
  $('lanzamientosCargando')?.classList.add('hidden')
  for (const id of ['proximoDestacado', 'seccionProximos', 'seccionPasados']) $(id)?.classList.add('hidden')
  const { siguiente, proximos, pasados } = cal
  if ($('lanzNProximos')) $('lanzNProximos').textContent = String((siguiente ? 1 : 0) + proximos.length)
  if ($('lanzNPasados')) $('lanzNPasados').textContent = String(pasados.length)
  if (!siguiente && !pasados.length) {
    for (const id of ['proximoDestacado', 'listaProximos', 'listaPasados']) $(id).innerHTML = ''
    $('lanzamientosVacio').classList.remove('hidden')
    guardar()
    return
  }
  if (siguiente) {
    pintar.siguiente = siguiente
    destacadoEl.innerHTML = destacadoHtml(siguiente)
    destacadoEl.classList.remove('hidden')
    // El reloj corre solo, minuto a minuto, mientras la página está abierta.
    clearInterval(pintar.reloj)
    pintar.reloj = setInterval(() => {
      const r = destacadoEl.querySelector('.lanz-reloj')
      if (r) r.innerHTML = relojHtml(r.dataset.fecha)
    }, 60_000)
  }
  if (proximos.length) {
    $('listaProximos').innerHTML = proximos.map((e) => eventoHtml(e, true)).join('')
    $('seccionProximos').classList.remove('hidden')
  }
  if (pasados.length) {
    $('listaPasados').innerHTML = porAnno(pasados).flatMap((g) => g.eventos).map(filaHtml).join('')
    $('cuantosPasados').textContent = `${pasados.length} ${pasados.length === 1 ? 'expansión' : 'expansiones'}`
    $('seccionPasados').classList.remove('hidden')
  }
  guardar()
  if (pasados.length) void pintarProgreso(mercado).catch(() => {})
  // «Avísame» en lo que viene (753): llega después, por su cuenta.
  if (siguiente) import('./lanzamientos-avisos.js').then((m) => m.montarAvisos(cal, mercado)).catch(() => {})
  // Y sus productos (762, Z1), si TCGGO los tiene.
  if (siguiente?.tcggo) import('./lanzamientos-productos.js').then((m) => m.montarProductos(siguiente)).catch(() => {})
}

function init() {
  $('proximoDestacado')?.addEventListener('click', async (ev) => {
    if (!ev.target.closest('[data-lanz-compartir]') || !pintar.siguiente) return
    const [{ piezaDeLanzamiento }, { compartirPieza }] = await Promise.all([import('./redes-textos.js'), import('./redes-compartir.js')])
    compartirPieza(piezaDeLanzamiento(pintar.siguiente, { todos: true }), { titulo: 'Compartir el lanzamiento' })
  })
  // Los iconos de color de las cabeceras de bloque (1214).
  for (const el of document.querySelectorAll('.cab-bloque-ico[data-icono]')) el.innerHTML = icons[el.dataset.icono]?.(16) || ''
  const sel = $('lanzCatalogo')
  if (!sel) return
  let guardado = null
  try { guardado = localStorage.getItem(CLAVE_CATALOGO) } catch { guardado = null }
  let mercado = catalogoElegido(location.search, guardado)
  sel.innerHTML = CATALOGOS.map((c) => `<option value="${c.mercado}">${escapeHtml(c.nombre)}</option>`).join('')
  sel.value = mercado
  const seg = $('lanzVistaSeg')
  const pintarSeg = () => {
    if (!seg) return
    seg.innerHTML = CATALOGOS.map((c) => `<button type="button" class="seg-btn" data-mercado="${c.mercado}" aria-pressed="${c.mercado === sel.value}" title="${escapeHtml(c.nombre)}"><i class="lanz-bandera" data-idioma="${c.mercado === 'JP' ? 'ja' : 'occ'}" aria-hidden="true"></i><span>${escapeHtml(c.nombre)}</span></button>`).join('')
  }
  pintarSeg()
  seg?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mercado]')
    if (!b || sel.value === b.dataset.mercado) return
    sel.value = b.dataset.mercado
    sel.dispatchEvent(new Event('change', { bubbles: true }))
  })
  sel.addEventListener('change', () => {
    mercado = sel.value
    pintarSeg()
    try { localStorage.setItem(CLAVE_CATALOGO, mercado) } catch {}
    const u = new URL(location.href)
    u.searchParams.set('catalogo', mercado)
    history.replaceState(null, '', u)
    void pintar(mercado)
  })
  void pintar(mercado)
}

if (typeof document !== 'undefined') init()
