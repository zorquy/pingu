import { supabase } from './supabase.js'
import { escapeHtml, getSession } from './app.js'
import {
  cabeceraDeColeccion,
  filtroDeColeccion,
  idDeRutaDeColeccion,
  rejillaDeCartas,
  rutaDeColeccion,
  TIPOS_ES,
} from './carta-nucleo.js'
import { normalizeSearch } from './tcgdex.js'
import { esDelTCG, padreDeColeccion, prefijoDeColeccion, idsDeColeccion, registrarEpisodios, nombreDeSet, variacionSemanal } from './catalogo-series.js'
import { opcionesDeFiltros, cumpleFiltros, ordenarCartas, ORDENES } from './coleccion-filtros.js'
import { preciosGuardados } from './mi-coleccion/datos.js'
import { precioDeFila, valorDe, euros, IDIOMA_POR_DEFECTO } from './cardmarket.js'

const MERCADO = 'WEST'

const POR_PAGINA = 500

const $ = (id) => document.getElementById(id)

let setId = null
let codigoDeSet = null
let desde = 0

let todas = []
const precioPorCarta = new Map()
let tengo = new Set()
let haySesion = false
const fmtEnteroEuros = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' })

async function cargar() {
  const clave = idDeRutaDeColeccion(location.pathname) || new URLSearchParams(location.search).get('set')
  if (!clave) return fallo()

  const { data, error } = await supabase
    .from('tcg_sets')
    .select('id,name,name_en,serie_id,serie_name,serie_name_en,logo_path,logo_scrydex,logo_tcggo,symbol_scrydex,release_date,card_count_official,card_count_total,tcg_online_code,tcggo_id')
    .eq('market', MERCADO)
    .or(filtroDeColeccion(clave))
    .limit(1)
  let set = data?.[0] || null
  // Una colección que no es del TCG de mesa no tiene página aquí.
  if (error || !set || !esDelTCG(set)) return fallo()

  if (set.tcggo_id) {
    const { data: hermanos } = await supabase
      .from('tcg_sets')
      .select('id,card_count_official,card_count_total,tcggo_id')
      .eq('market', MERCADO)
      .eq('tcggo_id', set.tcggo_id)
      .limit(20)
    registrarEpisodios(hermanos || [])
  }

  const padre = padreDeColeccion(set.id)
  if (padre) {
    const { data: suyo } = await supabase
      .from('tcg_sets')
      .select('id,name,name_en,serie_id,serie_name,serie_name_en,logo_path,logo_scrydex,logo_tcggo,symbol_scrydex,release_date,card_count_official,card_count_total,tcg_online_code,tcggo_id')
      .eq('market', MERCADO)
      .eq('id', padre)
      .limit(1)
    if (suyo?.[0]) set = suyo[0]
  }
  setId = set.id
  codigoDeSet = set.tcg_online_code || null

  const buena = rutaDeColeccion(set)
  if (location.pathname !== buena) history.replaceState(null, '', buena + location.search)

  document.title = `${nombreDeSet(set)} — Cartas de Pokémon TCG — PokeDoc`
  const miga = $('migaColeccion')
  if (miga) miga.textContent = nombreDeSet(set)

  const caja = $('coleccionCabecera')
  if (caja && caja.dataset.servidor !== '1') caja.innerHTML = cabeceraDeColeccion(set)

  desde = 0
  todas = []
  await todasLasCartas()
  montarFiltros()
  void cargarPrecios()
  void cargarLoQueTienes()
  void pintarCifras(set)

  if ((prefijoDeColeccion(setId) || idsDeColeccion(setId).length > 1) && caja) {
    caja.innerHTML = cabeceraDeColeccion(
      { ...set, card_count_official: null, card_count_total: null },
      todas.length
    )
  }
}

async function masCartas(cuantas) {
  const prefijo = prefijoDeColeccion(setId)
  const ids = prefijo ? [] : idsDeColeccion(setId)
  let consulta = supabase
    .from('tcg_cards')
    .select('id,set_id,name,name_es,name_en,local_id,image_path,image_scrydex,image_tcggo,types,category,rarity,rarity_en,illustrator,variants')
    .eq('market', MERCADO)
  if (prefijo) consulta = consulta.like('set_id', `${prefijo}%`)
  else if (ids.length) consulta = consulta.in('set_id', ids)
  else consulta = consulta.eq('set_id', setId)
  if (prefijo || ids.length) consulta = consulta.order('set_id')
  const { data, error } = await consulta
    .order('local_id')
    .range(desde, desde + cuantas - 1)
  if (error) return 0
  const lista = data || []
  todas = todas.concat(lista)
  desde += lista.length
  if (lista.length) pintar()
  return lista.length
}

const PAGINAS_MAXIMO = 10

async function todasLasCartas() {
  for (let i = 0; i < PAGINAS_MAXIMO; i++) {
    const traidas = await masCartas(POR_PAGINA)
    if (traidas < POR_PAGINA) return
  }
}

async function cargarPrecios() {
  try {
    const filas = await preciosGuardados(todas.map((c) => c.id))
    for (const [id, fila] of filas) {
      const v = valorDe(precioDeFila(fila), IDIOMA_POR_DEFECTO)
      if (v) precioPorCarta.set(id, v)
    }
  } catch {
    return
  }
  if (precioPorCarta.size) {
    montarFiltros()
    pintar()
  }
}

async function cargarLoQueTienes() {
  let sesion = null
  try {
    sesion = await getSession()
  } catch {
    return
  }
  if (!sesion?.user?.id) return
  haySesion = true
  const ids = todas.map((c) => c.id)
  const mias = new Set()
  try {
    for (let i = 0; i < ids.length; i += 150) {
      const { data } = await supabase.from('user_collection').select('card_id').eq('user_id', sesion.user.id).in('card_id', ids.slice(i, i + 150))
      for (const f of data || []) mias.add(f.card_id)
    }
  } catch {
    return
  }
  tengo = mias
  $('filtroFaltan')?.classList.remove('hidden')
  pintarTienes()
  pintar()
}

async function pintarCifras(set) {
  const cabecera = $('coleccionCabecera')?.querySelector('.coleccion-cabecera')
  if (!cabecera) return
  let v = null
  let filas = []
  try {
    const desde = new Date(Date.now() - 366 * 86_400_000).toISOString().slice(0, 10)
    const pedir = (columnas) => supabase.from('tcg_set_valor').select(columnas).eq('market', MERCADO).eq('set_id', set.id).gte('dia', desde).order('dia').limit(400)
    let { data, error } = await pedir('set_id,dia,valor_cm,valor_sellado')
    if (error) ({ data } = await pedir('set_id,dia,valor_cm'))
    filas = data || []
    const hace8 = new Date(Date.now() - 8 * 86_400_000).toISOString().slice(0, 10)
    v = variacionSemanal(filas.filter((f) => String(f.dia) >= hace8 && Number(f.valor_cm) > 0)).get(set.id) || null
  } catch {
    v = null
  }
  const hace14 = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10)
  const sellado = [...filas].reverse().find((f) => String(f.dia) >= hace14 && Number(f.valor_sellado) > 0)?.valor_sellado
  let caja = cabecera.querySelector('.coleccion-cifras')
  if (!caja) {
    caja = document.createElement('div')
    caja.className = 'coleccion-cifras'
    cabecera.appendChild(caja)
  }
  const cifras = []
  if (v?.ahora) cifras.push(`<span><small>Valor del set</small><b>${escapeHtml(fmtEnteroEuros.format(v.ahora))} €</b></span>`)
  if (v?.pct !== null && v?.pct !== undefined) cifras.push(`<span><small>Semanal</small><b class="${v.pct > 0 ? 'sube' : v.pct < 0 ? 'baja' : ''}">${v.pct > 0 ? '+' : ''}${v.pct} %</b></span>`)
  if (Number(sellado) > 0) cifras.push(`<span><small>Valor del sellado</small><b>${escapeHtml(fmtEnteroEuros.format(Number(sellado)))} €</b></span>`)
  caja.dataset.valor = cifras.join('')
  caja.innerHTML = cifras.join('') + (caja.dataset.tienes || '')
  caja.classList.toggle('hidden', !caja.innerHTML)
  // La gráfica del valor (1365), con dos días de algo que pintar.
  if (filas.filter((f) => Number(f.valor_cm) > 0 || Number(f.valor_sellado) > 0).length >= 2) {
    let grafica = cabecera.querySelector('.coleccion-valor')
    if (!grafica) {
      grafica = document.createElement('section')
      grafica.className = 'coleccion-valor'
      grafica.setAttribute('aria-label', 'Lo que vale la expansión')
      caja.after(grafica)
    }
    import('./valor-set.js').then((m) => m.montarValorSet(grafica, filas)).catch(() => grafica.remove())
  }
}

function pintarTienes() {
  const caja = $('coleccionCabecera')?.querySelector('.coleccion-cifras')
  if (!caja || !haySesion) return
  const n = todas.filter((c) => tengo.has(c.id)).length
  caja.dataset.tienes = `<span><small>Tienes</small><b>${n} / ${todas.length}</b></span>`
  caja.innerHTML = (caja.dataset.valor || '') + caja.dataset.tienes
  caja.classList.remove('hidden')
}

function montarFiltros() {
  const caja = $('coleccionFiltros')
  if (!caja) return
  const op = opcionesDeFiltros(todas, precioPorCarta)
  const llenar = (id, todasTexto, opciones, texto = (x) => x, valor = (x) => x) => {
    const sel = $(id)
    if (!sel) return
    const antes = sel.value
    sel.innerHTML = `<option value="">${escapeHtml(todasTexto)}</option>` + opciones.map((o) => `<option value="${escapeHtml(valor(o))}">${escapeHtml(texto(o))}</option>`).join('')
    if ([...sel.options].some((o) => o.value === antes)) sel.value = antes
    sel.closest('.coleccion-filtro-campo')?.classList.toggle('hidden', opciones.length < (id === 'filtroPrecio' || id === 'filtroOrden' ? 1 : 2))
  }
  llenar('filtroRareza', 'Todas las rarezas', op.rarezas)
  llenar('filtroTipo', 'Todos los tipos', op.tipos.filter((t) => TIPOS_ES[t]), (t) => TIPOS_ES[t])
  llenar('filtroImpresion', 'Todas las impresiones', op.impresiones, (i) => i.nombre, (i) => i.id)
  llenar('filtroIlustrador', 'Todos los ilustradores', op.ilustradores)
  llenar('filtroPrecio', 'Cualquier precio', op.precios, (p) => p.nombre, (p) => p.id)
  llenar('filtroOrden', 'Ordenar: número', ORDENES.filter((o) => o.id !== 'numero' && (o.id !== 'precio' || precioPorCarta.size)), (o) => `Ordenar: ${o.nombre.toLowerCase()}`, (o) => o.id)
  caja.classList.remove('hidden')
}

function filtrosElegidos() {
  return {
    texto: normalizeSearch($('filtroNombre')?.value || '').trim(),
    rareza: $('filtroRareza')?.value || '',
    tipo: $('filtroTipo')?.value || '',
    impresion: $('filtroImpresion')?.value || '',
    ilustrador: $('filtroIlustrador')?.value || '',
    precio: $('filtroPrecio')?.value || '',
    soloFaltan: $('filtroFaltan')?.getAttribute('aria-pressed') === 'true',
  }
}

function pintar() {
  const rejilla = $('coleccionRejilla')
  if (!rejilla) return
  const f = filtrosElegidos()
  const ctx = { precios: precioPorCarta, tengo }
  const vistas = ordenarCartas(todas.filter((c) => cumpleFiltros(c, f, ctx)), $('filtroOrden')?.value || 'numero', ctx)
  rejilla.innerHTML = rejillaDeCartas(vistas, codigoDeSet, (c) => ({ precio: precioPorCarta.has(c.id) ? euros(precioPorCarta.get(c.id)) : '', tengo: tengo.has(c.id) }))
  const vacio = $('coleccionVacia')
  if (vacio) vacio.classList.toggle('hidden', vistas.length > 0 || !todas.length)
  const hayFiltro = Object.entries(f).some(([k, v]) => k !== 'texto' ? Boolean(v) : Boolean(v))
  const cuenta = $('coleccionCuenta')
  if (cuenta) cuenta.textContent = hayFiltro ? `${vistas.length} de ${todas.length} cartas` : ''
}

$('filtroNombre')?.addEventListener('input', () => pintar())
for (const id of ['filtroRareza', 'filtroTipo', 'filtroImpresion', 'filtroIlustrador', 'filtroPrecio', 'filtroOrden']) $(id)?.addEventListener('change', () => pintar())
$('filtroFaltan')?.addEventListener('click', () => {
  const b = $('filtroFaltan')
  b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true')
  pintar()
})

function fallo() {
  const caja = $('coleccionCabecera')
  if (caja?.dataset.servidor === '1') return
  if (caja) caja.innerHTML = '<div class="coleccion-cabecera"><h1>Colección no encontrada</h1></div>'
  $('coleccionRejilla')?.classList.add('hidden')
  $('coleccionError')?.classList.remove('hidden')
}

cargar().catch(fallo)
