// El stock de una tienda, en /tienda → Stock (tanda 1068). Entra por
// `import()` al abrir la pestaña: quien no es tienda no lo baja.
//
// Lo que se filtra, ordena, suma y cuenta lo hace la base
// (`tienda_stock_lista`): una tienda puede tener 20.000 líneas y Supabase
// corta cada respuesta a 1.000 (la 808). Aquí se pinta una página y se
// piden las fotos de esas cartas, con las mismas columnas y la misma cadena
// de escaneos que el resto de la web.
import { ordenGuardado, guardarOrden } from './recordar.js'
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { showToast } from './toast.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { nombreDeCarta, nombreDeSet } from './catalogo-series.js'
import { chapaDeEstadoHtml } from './estado-chapa.js'
import { IDIOMAS, ESTADOS, euros, valorDe, precioDeFila, valorGradeado, idiomasParaAnadirEn, versionesDelIdioma, enlaceCardmarket } from './cardmarket.js'
import { enlaceCardmarketDeProducto, idiomaParaApuntar, idiomasDeProducto, nombreDeIdioma, precioDeProductoEnIdioma, recordarIdiomaDeProducto } from './productos.js'
import { idiomasDeSetSinEsperar, reglasDeVersiones, sinReglas } from './idiomas-de-set.js'
import { variantesDeCarta, nombreDeVariante } from './mi-coleccion/variantes.js'
import { rarezaDeCarta } from './rarezas-nombres.js'
import { buscarComoEnCartas } from './buscar-cartas.js'
import { buscarProductos, ultimosProductos } from './productos-valor.js'
import { COLUMNAS_CARTA_DE_SET } from './mi-coleccion/columnas-set.js'
import { margenDe, precioSugerido, alternarFiltro, chapasDeFiltros, quitarChapa, csvDeStock, ofertaDe, precioRebajado, skuDe, enlaceDeSku, pareceSku } from './tiendas-puro.js'
import { hojaInyectada } from './hoja.js'
import { icons } from './icons.js'
import { ICONOS_COLECCION } from './mi-coleccion/iconos.js'
import { banderaHtml } from './precio-vista.js'
import { marcaDeRarezaHtml } from './rarezas.js'
import { iconoDeVersion } from './mi-coleccion/iconos-version.js'
import { gradeoHtml, engancharGradeo, chapaDeGradeoHtml } from './gradeo-elegir.js'
import { fotosDeStock, botonFotosHtml, abrirFotosDeStock, urlDeFotoDeTienda, cuantasFotos } from './tienda-fotos.js'

const POR_PAGINA = 50
const COLUMNAS = COLUMNAS_CARTA_DE_SET.replace('tcg_sets(tcg_online_code,serie_id,release_date)', 'tcg_sets(name,name_en,tcg_online_code,serie_id,release_date,oculto)')
const OCCIDENTALES = ['es', 'en', 'fr', 'de', 'it', 'pt'].map((id) => IDIOMAS.find((i) => i.id === id))
const NOMBRE_IDIOMA = Object.fromEntries(IDIOMAS.map((i) => [i.id, i.nombre]))
const ORDENES = [
  ['recientes', 'Lo último que entró'],
  ['antiguas', 'Lo que más lleva'],
  ['nombre', 'Nombre'],
  ['precio_desc', 'Tu precio, de más a menos'],
  ['precio_asc', 'Tu precio, de menos a más'],
  ['cm_desc', 'Cardmarket, de más a menos'],
  ['margen_desc', 'Más margen'],
  ['margen_asc', 'Menos margen'],
  ['unidades', 'Más unidades'],
]
const ETIQUETAS = {
  catalogo: { WEST: 'Occidental', JP: 'Japonés', sellado: 'Sellado' },
  margen: { pierdes: 'Pierdes', '0-20': '0–20 %', '20-50': '20–50 %', '50+': '+50 %', sin_coste: 'Sin coste' },
  contra: { debajo: 'Por debajo', igual: 'Igual (±5 %)', encima: 'Por encima' },
  dias: { 30: 'Menos de 30 días', '30-90': '30–90 días', '90+': 'Más de 90 días' },
  unidades: { agotadas: 'Agotadas', una: 'Una', varias: 'Varias' },
  gradeadas: { si: 'Gradeadas', no: 'Sin gradear' },
  visible: { si: 'Se ve', no: 'Oculta' },
}

const est = {
  filtros: {},
  orden: ordenGuardado('stock', 'recientes', ORDENES.map(([v]) => v)),
  filas: [],
  total: 0,
  enStock: 0,
  sumas: null,
  facetas: {},
  marcadas: new Set(),
  seleccionando: false,
  vistas: [],
  cartas: new Map(),
  productos: new Map(),
  sets: new Map(),
  apartadas: new Map(),
  // Las fotos de cada copia (1235): un Map, o null sin la migración (y
  // entonces no hay columna ni botón).
  fotos: new Map(),
  pedido: 0,
  masAbierto: false,
  vista: leerVista(),
}

// Tabla o rejilla (1081): la elige cada tienda y se recuerda en su navegador.
function leerVista() {
  try {
    return localStorage.getItem('pd-tienda-stock-vista') === 'rejilla' ? 'rejilla' : 'tabla'
  } catch {
    return 'tabla'
  }
}
let caja = null
let perfil = null

const $ = (sel) => caja.querySelector(sel)
const num = (v) => (v == null || v === '' ? null : Number(String(v).replace(',', '.')))

function nombreDe(grupo, valor) {
  if (grupo === 'sets') return est.sets.get(valor) || valor
  if (grupo === 'idioma') return NOMBRE_IDIOMA[valor] || valor
  if (grupo === 'estado') return valor === 'sellado' ? 'Sellado' : valor
  if (grupo === 'variante') return nombreDeVariante(valor)
  if (grupo === 'rareza') return rarezaDeCarta({ rarity_en: valor }) || valor
  return ETIQUETAS[grupo]?.[valor] || valor
}

// ── La base ──

async function pedir({ mas = false } = {}) {
  const n = ++est.pedido
  const desde = mas ? est.filas.length : 0
  $('.tds-tabla-caja').classList.add('cargando')
  const { data, error } = await supabase.rpc('tienda_stock_lista', { p_filtros: est.filtros, p_orden: est.orden, p_desde: desde, p_cuantas: POR_PAGINA })
  if (n !== est.pedido) return
  $('.tds-tabla-caja').classList.remove('cargando')
  // Sin respuesta (o sin la función) no es «no hay stock»: es que falta algo.
  if (error || !data) {
    $('.tds-tabla-caja').innerHTML = `<p class="tds-vacio">${!error || /tienda_stock_lista|schema cache|does not exist/i.test(error.message || '')
      ? 'El stock todavía no está listo: falta un paso en la base. Vuelve en un rato.'
      : `No se ha podido cargar el stock: ${escapeHtml(error.message || 'sin motivo')}.`}</p>`
    return
  }
  est.filas = mas ? est.filas.concat(data.filas || []) : data.filas || []
  est.total = data.total || 0
  est.enStock = data.en_stock || 0
  est.sumas = data.sumas || null
  est.facetas = data.facetas || {}
  // Sin la migración 1079 no hay estrella (ni la cuenta de las ocho). Y sin
  // Tienda (1429) tampoco: las destacadas y las ofertas son de ese plan, y se
  // esconden igual que sin la migración (lo ya puesto se queda en la base).
  est.destacadas = data.destacadas ?? null
  if (est.destacadas != null && !(await planAbre('destacadas'))) est.destacadas = null
  await Promise.all([completarCartas(est.filas), completarProductos(est.filas), completarSets(Object.keys(est.facetas.sets || {})), completarApartadas(est.filas), completarFotos(est.filas)])
  if (n !== est.pedido) return
  pintarTodo()
}

// Lo apartado de las líneas que hay en pantalla (1092), para su chapa. Sin
// la migración no hay tabla y no se pinta nada (no es «nada apartado»).
async function completarApartadas(filas) {
  const ids = filas.map((f) => f.id)
  if (!ids.length) return
  const { data, error } = await supabase.from('tienda_reservas').select('id,stock_id,unidades,para,hasta').in('stock_id', ids.slice(0, 300))
  if (error) return
  for (const id of ids) est.apartadas.delete(id)
  for (const r of data || []) {
    if (!est.apartadas.has(r.stock_id)) est.apartadas.set(r.stock_id, [])
    est.apartadas.get(r.stock_id).push(r)
  }
}

// Las fotos de las cartas que hay en pantalla (1235). Sin la tabla, null.
async function completarFotos(filas) {
  if (est.fotos === null) return
  const ids = filas.filter((f) => f.card_id).map((f) => f.id)
  if (!ids.length) return
  const m = await fotosDeStock(ids)
  if (m === null) {
    est.fotos = null
    return
  }
  for (const id of ids) est.fotos.delete(id)
  for (const [id, f] of m) est.fotos.set(id, f)
}

const conFotos = () => est.fotos instanceof Map
const fotosCeldaHtml = (f) => (f.card_id ? botonFotosHtml(f.id, est.fotos.get(f.id), nombreFila(f)) : '')

// El pop-up de las fotos; al cambiar, se repinta lo que las enseña.
function abrirFotos(id, alCambiar = () => {}) {
  const f = est.filas.find((x) => x.id === id)
  if (!f || !f.card_id || !conFotos()) return
  const detalle = [String(f.idioma || '').toUpperCase(), f.gradeo || f.estado, f.variante && f.variante !== 'normal' ? nombreDeVariante(f.variante) : null].filter(Boolean).join(' · ')
  abrirFotosDeStock({
    stockId: f.id,
    tiendaId: perfil.id,
    nombre: nombreFila(f),
    detalle,
    fotos: est.fotos.get(f.id) || null,
    alCambiar: (fotos) => {
      if (fotos) est.fotos.set(f.id, fotos)
      else est.fotos.delete(f.id)
      document.querySelectorAll(`.tds-tabla-caja [data-fotos="${CSS.escape(f.id)}"]`).forEach((b) => { b.outerHTML = fotosCeldaHtml(f) })
      alCambiar(fotos)
    },
  })
}

// En la ficha de la línea (la que se abre en el móvil, donde la columna no
// cabe): las dos miniaturas y el botón.
function fotosDeFichaHtml(f) {
  const fotos = est.fotos.get(f.id)
  const n = cuantasFotos(fotos)
  return `<div class="tdf-en-ficha" data-fotos-ficha>
    ${n ? `<span class="tdf-miniaturas">${['frente', 'dorso'].filter((l) => fotos[l]).map((l) => `<img src="${escapeHtml(urlDeFotoDeTienda(fotos[l]))}" alt="" width="32" height="45" loading="lazy" onerror="this.remove()" />`).join('')}</span>` : ''}
    <span><strong>Fotos de tu copia</strong><small>${n ? `${n} de 2 · se ven en tu escaparate` : 'Opcional: frontal y trasera, para que se vea la copia de verdad'}</small></span>
    <button type="button" class="btn-secondary" data-fotos-abrir>${icons.camera(16)} ${n ? 'Cambiar' : 'Añadir'}</button>
  </div>`
}

function apartadaHtml(f) {
  const rs = est.apartadas.get(f.id)
  if (!rs?.length) return ''
  const n = rs.reduce((s, r) => s + r.unidades, 0)
  return `<span class="tds-apartada" title="${escapeHtml(rs.map((r) => `${r.unidades} para ${r.para}`).join(' · '))}">${icons.clock(12)}${n} ${n === 1 ? 'reservada' : 'reservadas'}</span>`
}

async function completarCartas(filas) {
  const porMercado = { WEST: [], JP: [] }
  for (const f of filas) if (f.card_id && !est.cartas.has(f.card_id)) porMercado[f.market === 'JP' ? 'JP' : 'WEST'].push(f.card_id)
  for (const [market, ids] of Object.entries(porMercado)) {
    for (let i = 0; i < ids.length; i += 150) {
      const { data } = await supabase.from('tcg_cards').select(COLUMNAS).eq('market', market).in('id', ids.slice(i, i + 150))
      for (const c of data || []) est.cartas.set(c.id, c)
    }
  }
}

async function completarProductos(filas) {
  const ids = [...new Set(filas.filter((f) => f.product_id && !est.productos.has(String(f.product_id))).map((f) => f.product_id))]
  if (!ids.length) return
  const { data } = await supabase.from('tcg_products').select('id,name,image,tipo,lang,market,cardmarket_id,cm_lowest,cm_lowest_es,cm_lowest_eu,cm_lowest_de,cm_lowest_fr,cm_lowest_it').in('id', ids)
  for (const p of data || []) est.productos.set(String(p.id), p)
}

async function completarSets(ids) {
  const faltan = ids.filter((id) => !est.sets.has(id))
  if (!faltan.length) return
  const { data } = await supabase.from('tcg_sets').select('id,name,name_en,market').in('id', faltan)
  for (const s of data || []) est.sets.set(s.id, nombreDeSet(s) || s.id)
}

async function cargarVistas() {
  const { data } = await supabase.from('tienda_vistas').select('id,nombre,filtros,orden').order('orden').order('created_at')
  est.vistas = data || []
  pintarVistas()
}

// ── Pintar ──

function fotoHtml(f) {
  if (f.product_id) {
    const p = est.productos.get(String(f.product_id))
    return `<span class="tds-foto-caja tds-foto-caja-producto">${p?.image ? `<img src="${escapeHtml(p.image)}" alt="" width="40" height="40" loading="lazy" class="tds-foto" onerror="this.remove()" />` : ''}</span>`
  }
  const c = est.cartas.get(f.card_id)
  const attrs = c ? atributosDeEscaneo(cadenaDeEscaneo(c)) : null
  // En su caja: si ninguna foto de la cadena contesta, la imagen se quita y
  // queda el hueco con su forma, no una fila sin carta (la 441).
  return `<span class="tds-foto-caja">${attrs ? `<img ${attrs} alt="" width="245" height="342" loading="lazy" class="tds-foto" />` : ''}</span>`
}

function nombreFila(f) {
  if (f.product_id) return est.productos.get(String(f.product_id))?.name || f.nombre || 'Producto'
  const c = est.cartas.get(f.card_id)
  return (c && nombreDeCarta(c)) || f.nombre || f.card_id
}

function detalleFila(f) {
  if (f.product_id) return 'Sellado'
  const c = est.cartas.get(f.card_id)
  const set = c?.tcg_sets ? nombreDeSet(c.tcg_sets) : est.sets.get(f.set_id) || f.set_id || ''
  return [set, f.numero].filter(Boolean).join(' · ')
}

// La estrella (1079): lo que sale arriba en tu escaparate, ocho como mucho.
function estrellaHtml(f) {
  if (est.destacadas == null) return ''
  return `<button type="button" class="tds-estrella${f.destacada ? ' activa' : ''}" data-estrella="${escapeHtml(f.id)}" aria-pressed="${f.destacada ? 'true' : 'false'}" aria-label="${f.destacada ? 'Quitar de destacadas' : 'Destacar en tu escaparate'}" title="${f.destacada ? 'Destacada en tu escaparate' : 'Destacar en tu escaparate'}">${icons.star(18)}</button>`
}

const MAS_DE_OCHO = 'Como mucho 8 destacadas: quita la estrella a otra antes.'

// Cambia ya, confirma después y deshace si falla (la 896).
async function alternarEstrella(id) {
  const f = est.filas.find((x) => x.id === id)
  if (!f) return
  const antes = Boolean(f.destacada)
  if (!antes && est.destacadas >= 8) return showToast(MAS_DE_OCHO, 'error')
  const poner = (v) => {
    f.destacada = v
    est.destacadas += v ? 1 : -1
    pintarTabla()
  }
  poner(!antes)
  const { data, error } = await supabase.from('tienda_stock').update({ destacada: !antes }).eq('id', id).select('id')
  if (error || !data?.length) {
    poner(antes)
    return showToast(/Como mucho/.test(error?.message || '') ? MAS_DE_OCHO : 'No se ha podido guardar.', 'error')
  }
  showToast(antes ? 'Ya no sale destacada.' : `Destacada en tu escaparate (${est.destacadas} de 8).`, 'success')
}

// Una oferta (1082): el precio rebajado en rojo, el de siempre tachado y
// hasta cuándo. Una que ya acabó no se ve en el escaparate: se dice.
const fechaCorta = (iso) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
function precioCeldaHtml(f) {
  const o = ofertaDe(f)
  if (o) {
    return `<span class="tds-oferta">${o.antes != null ? `<s>${euros(o.antes)}</s>` : ''}<strong>${euros(o.precio)}</strong></span><small class="tds-oferta-chapa">${o.pct ? `−${o.pct} %` : 'Oferta'}${o.hasta ? ` · hasta el ${fechaCorta(o.hasta)}` : ''}</small>`
  }
  const acabada = f.oferta_precio != null ? '<small class="tds-falta">Oferta acabada</small>' : ''
  return `<strong>${f.precio != null ? euros(f.precio) : '<span class="tds-falta">Sin precio</span>'}</strong>${acabada}`
}

// El estado de una copia o, si va en cápsula, su etiqueta (1234).
function estadoOGradeoHtml(f) {
  if (f.gradeo && !f.product_id) return chapaDeGradeoHtml(f.gradeo)
  // El estado con su color de Cardmarket (1249); lo sellado, su chapa de siempre.
  if (f.estado !== 'sellado' && !f.product_id) return chapaDeEstadoHtml(f.estado)
  return `<span class="tds-chapa">${dibujoDe('estado', f.estado)}${escapeHtml(f.estado === 'sellado' ? 'Sellado' : f.estado)}</span>`
}

function filaHtml(f) {
  const m = margenDe(f.precio, f.coste)
  const debajo = f.precio != null && f.cm > 0 && f.precio < f.cm * 0.95
  const pierde = m && m.euros < 0
  const dias = Math.max(0, Math.floor((Date.now() - new Date(f.entro_el).getTime()) / 864e5))
  const marcada = est.marcadas.has(f.id)
  return `<tr class="${pierde || dias > 90 ? 'tds-mal' : debajo ? 'tds-alerta' : ''}${marcada ? ' tds-marcada' : ''}" data-fila="${escapeHtml(f.id)}">
    ${est.seleccionando ? `<td class="tds-check"><input type="checkbox" aria-label="Marcar" data-marcar="${escapeHtml(f.id)}" ${marcada ? 'checked' : ''} /></td>` : ''}
    <td class="tds-c-nombre"><div class="tds-nombre">${fotoHtml(f)}<span><strong>${escapeHtml(nombreFila(f))}</strong><small>${escapeHtml(detalleFila(f))}${f.variante && f.variante !== 'normal' && !f.product_id ? ` · ${escapeHtml(nombreDeVariante(f.variante))}` : ''}</small><span class="tds-meta">${f.idioma ? banderaHtml(f.idioma) : ''}${escapeHtml(String(f.idioma || '').toUpperCase())}${estadoOGradeoHtml(f)}</span></span>${estrellaHtml(f)}</div></td>
    ${conFotos() ? `<td class="tds-c-fotos">${fotosCeldaHtml(f)}</td>` : ''}
    <td class="tds-c-idioma">${f.idioma ? banderaHtml(f.idioma) : ''}<span>${escapeHtml(String(f.idioma || '').toUpperCase())}</span></td>
    <td class="tds-c-estado">${estadoOGradeoHtml(f)}</td>
    <td class="tds-num tds-c-uds">${f.unidades}</td>
    <td class="tds-num tds-c-coste">${f.coste != null ? euros(f.coste) : '<span class="tds-falta">—</span>'}</td>
    <td class="tds-num tds-c-precio">${precioCeldaHtml(f)}</td>
    <td class="tds-num tds-c-cm${debajo ? ' tds-ambar' : ''}">${f.cm > 0 ? euros(f.cm) : '<span class="tds-falta">—</span>'}</td>
    <td class="tds-num tds-c-margen">${m ? `<span class="${m.euros < 0 ? 'tds-rojo' : 'tds-verde'}">${m.euros > 0 ? '+' : ''}${euros(m.euros)}</span> <small>${m.pct} %</small>` : '<span class="tds-falta">—</span>'}</td>
    <td class="tds-c-marcas"><span class="tds-dias${dias > 90 ? ' tds-rojo' : ''}" title="Lleva ${dias} ${dias === 1 ? 'día' : 'días'} en tu stock">${dias > 90 ? icons.clock(14) : ''}${dias} d</span>${f.visible ? '' : '<span class="tds-chapa">Oculta</span>'}${apartadaHtml(f)}${f.ubicacion ? `<small class="tds-ubi">${escapeHtml(f.ubicacion)}</small>` : ''}</td>
  </tr>`
}

function pintarTabla() {
  const tabla = $('.tds-tabla-caja')
  if (!est.enStock && !Object.keys(est.filtros).length) {
    tabla.innerHTML = `<div class="tds-vacio"><h3>Tu stock está vacío</h3><p>Añade tus cartas una a una con el buscador o importa tu Excel de golpe.</p>
      <div class="tds-vacio-botones"><button type="button" class="btn-primary" data-tds="anadir">+ Añadir</button><button type="button" class="btn-secondary" data-tds="importar">Importar CSV</button></div></div>`
    return
  }
  if (!est.filas.length) {
    tabla.innerHTML = '<p class="tds-vacio">Nada de tu stock cumple estos filtros. <button type="button" class="link-btn" data-tds="limpiar">Quitar los filtros</button></p>'
    return
  }
  if (est.vista === 'rejilla') {
    tabla.innerHTML = `<div class="tds-rejilla">${est.filas.map(baldosaHtml).join('')}</div>
    ${est.filas.length < est.total ? `<button type="button" class="btn-secondary tds-mas" data-tds="mas">Ver ${Math.min(POR_PAGINA, est.total - est.filas.length)} más</button>` : ''}`
    return
  }
  tabla.innerHTML = `<table class="tds-tabla">
    <thead><tr>${est.seleccionando ? '<th class="tds-check"><input type="checkbox" aria-label="Marcar todas las de esta lista" data-tds="todas" /></th>' : ''}<th>Carta</th>${conFotos() ? '<th class="tds-c-fotos">Fotos</th>' : ''}<th class="tds-c-idioma">Idioma</th><th class="tds-c-estado">Estado</th><th class="tds-num">Uds.</th><th class="tds-num">Coste</th><th class="tds-num">Tu precio</th><th class="tds-num">Cardmarket</th><th class="tds-num">Margen</th><th class="tds-c-marcas"><span class="sr-only">En stock y escaparate</span></th></tr></thead>
    <tbody>${est.filas.map(filaHtml).join('')}</tbody>
  </table>
  ${est.filas.length < est.total ? `<button type="button" class="btn-secondary tds-mas" data-tds="mas">Ver ${Math.min(POR_PAGINA, est.total - est.filas.length)} más</button>` : ''}`
}

// Una línea en la rejilla (1081): la carta grande y lo que más se toca —las
// unidades y tu precio— para cambiarlo ahí mismo. Lo demás, en su ficha.
function lineaCmHtml(f) {
  const m = margenDe(f.precio, f.coste)
  const o = ofertaDe(f)
  return `${o ? `<span class="tds-baldosa-of">Oferta ${euros(o.precio)}</span> · ` : ''}${f.cm > 0 ? `CM ${euros(f.cm)}` : 'Sin CM'}${m ? ` · <span class="${m.euros < 0 ? 'tds-rojo' : 'tds-verde'}">${m.euros > 0 ? '+' : ''}${m.pct} %</span>` : ''}`
}

function baldosaHtml(f) {
  const marcada = est.marcadas.has(f.id)
  const o = ofertaDe(f)
  const id = escapeHtml(f.id)
  const detalle = f.product_id ? 'Sellado' : [String(f.idioma || '').toUpperCase(), f.variante && f.variante !== 'normal' ? nombreDeVariante(f.variante) : null].filter(Boolean).join(' · ')
  return `<article class="tds-baldosa${marcada ? ' tds-marcada' : ''}${f.visible ? '' : ' tds-baldosa-oculta'}" data-fila="${id}">
    <div class="tds-baldosa-foto">${fotoHtml(f)}
      ${est.seleccionando ? `<input type="checkbox" class="tds-baldosa-check" aria-label="Marcar" data-marcar="${id}" ${marcada ? 'checked' : ''} />` : ''}
      ${estrellaHtml(f)}
      <span class="tds-baldosa-chapas">${f.gradeo ? chapaDeGradeoHtml(f.gradeo) : ''}${o ? `<span class="tds-baldosa-chapa tds-baldosa-oferta">${o.pct ? `−${o.pct} %` : 'Oferta'}</span>` : ''}${f.visible ? '' : '<span class="tds-baldosa-chapa">Oculta</span>'}${apartadaHtml(f)}</span>
      ${conFotos() ? fotosCeldaHtml(f) : ''}
    </div>
    <strong class="tds-baldosa-nombre">${escapeHtml(nombreFila(f))}</strong>
    <small class="tds-baldosa-detalle">${f.idioma && !f.product_id ? banderaHtml(f.idioma) : ''}${escapeHtml(detalle)}${f.product_id || f.gradeo ? '' : chapaDeEstadoHtml(f.estado)}</small>
    <div class="tds-baldosa-edita">
      <label><span>Uds.</span><input type="number" inputmode="numeric" min="0" max="99999" step="1" value="${f.unidades}" data-en-linea="unidades" data-id="${id}" aria-label="Unidades de ${escapeHtml(nombreFila(f))}" /></label>
      <label><span>Precio</span><input type="number" inputmode="decimal" min="0" step="0.01" value="${f.precio ?? ''}" placeholder="—" data-en-linea="precio" data-id="${id}" aria-label="Tu precio de ${escapeHtml(nombreFila(f))}" /></label>
    </div>
    <small class="tds-baldosa-cm" data-cm-de="${id}">${lineaCmHtml(f)}</small>
  </article>`
}

// Cambiar unidades o precio desde la rejilla: cambia ya, confirma después y
// vuelve si la base dice que no (la 896). Las sumas de abajo se ajustan sin
// volver a pedir la lista (repintar quitaría el cursor del siguiente campo).
async function guardarEnLinea(input) {
  const f = est.filas.find((x) => x.id === input.dataset.id)
  if (!f) return
  const campo = input.dataset.enLinea
  const escrito = input.value.trim() === '' ? null : num(input.value)
  const valido = campo === 'unidades' ? Number.isInteger(escrito) && escrito >= 0 && escrito <= 99999 : escrito == null || (Number.isFinite(escrito) && escrito >= 0)
  const antes = f[campo] == null ? null : Number(f[campo])
  if (!valido) {
    input.value = antes ?? ''
    return showToast(campo === 'unidades' ? 'Las unidades van de 0 a 99.999.' : 'Revisa el precio.', 'error')
  }
  const nuevo = campo === 'precio' && escrito != null ? Math.round(escrito * 100) / 100 : escrito
  if (nuevo === antes) return
  const poner = (v) => {
    const s = est.sumas
    if (s) {
      const u0 = Number(f.unidades) || 0
      const p0 = Number(f.precio) || 0
      f[campo] = v
      s.unidades = Number(s.unidades || 0) + (Number(f.unidades) || 0) - u0
      s.precio = Number(s.precio || 0) + (Number(f.precio) || 0) * (Number(f.unidades) || 0) - p0 * u0
      s.coste = Number(s.coste || 0) + (Number(f.coste) || 0) * ((Number(f.unidades) || 0) - u0)
      s.cm = Number(s.cm || 0) + (Number(f.cm) || 0) * ((Number(f.unidades) || 0) - u0)
    } else f[campo] = v
    input.value = v ?? ''
    const cm = caja.querySelector(`[data-cm-de="${CSS.escape(f.id)}"]`)
    if (cm) cm.innerHTML = lineaCmHtml(f)
    pintarPie()
  }
  poner(nuevo)
  input.classList.add('tds-guardando')
  const { data, error } = await supabase.from('tienda_stock').update({ [campo]: nuevo, updated_at: new Date().toISOString() }).eq('id', f.id).select('id')
  input.classList.remove('tds-guardando')
  if (error || !data?.length) {
    poner(antes)
    return showToast('No se ha podido guardar.', 'error')
  }
  if (campo === 'precio' && nuevo != null && await ponerALaVenta([f.id], nuevo)) {
    f.visible = true
    showToast('A la venta.', 'success')
    pintarPorPoner()
  }
  input.classList.add('tds-guardado')
  setTimeout(() => input.classList.remove('tds-guardado'), 1200)
}

function pintarVistaBotones() {
  for (const b of caja.querySelectorAll('[data-tds-vista]')) {
    const si = b.dataset.tdsVista === est.vista
    b.classList.toggle('activa', si)
    b.setAttribute('aria-pressed', String(si))
  }
}

function pintarPie() {
  const s = est.sumas || {}
  const parte = est.total !== est.enStock
  $('.tds-pie').innerHTML = `<span><strong>${est.total.toLocaleString('es-ES')}</strong>${parte ? ` de ${est.enStock.toLocaleString('es-ES')}` : ''} ${est.total === 1 ? 'línea' : 'líneas'} · ${Number(s.unidades || 0).toLocaleString('es-ES')} unidades</span>
    <span>Te costaron <strong>${euros(s.coste || 0)}</strong>${s.sin_coste ? ` <small>(${s.sin_coste} sin coste)</small>` : ''}</span>
    <span>A tu precio <strong>${euros(s.precio || 0)}</strong>${s.sin_precio ? ` <small>(${s.sin_precio} sin precio)</small>` : ''}</span>
    <span>En Cardmarket <strong>${euros(s.cm || 0)}</strong></span>`
}

// El dibujo de cada opción (1077, PINGU: «los idiomas con las banderas, las
// rarezas con su icono de rareza»): los de toda la web — la bandera de
// precio-vista, la marca de rareza de rarezas.js y el icono de versión.
function dibujoDe(grupo, v) {
  if (grupo === 'idioma') return banderaHtml(v)
  if (grupo === 'catalogo') return v === 'sellado' ? icons.package(14) : banderaHtml(v === 'JP' ? 'ja' : 'en')
  if (grupo === 'rareza') return marcaDeRarezaHtml(v, { familia: true })
  if (grupo === 'variante') return `<span class="tds-pill-icono">${iconoDeVersion(v, 14)}</span>`
  if (grupo === 'estado') return `<i class="tds-estado" data-estado="${escapeHtml(v)}" aria-hidden="true"></i>`
  return ''
}

function opcionesHtml(grupo, valores, { contar = true } = {}) {
  const puestas = new Set(est.filtros[grupo] || [])
  const cuentas = est.facetas[grupo] || {}
  return `<div class="tds-pills">${valores.map((v) => {
    const n = cuentas[v]
    return `<button type="button" class="tds-pill${puestas.has(v) ? ' activa' : ''}" aria-pressed="${puestas.has(v)}" data-filtro="${grupo}" data-valor="${escapeHtml(v)}">${dibujoDe(grupo, v)}<span>${escapeHtml(nombreDe(grupo, v))}</span>${contar ? `<small>${n || 0}</small>` : ''}</button>`
  }).join('')}</div>`
}

// Las expansiones, en un DESPLEGABLE con su buscador (1077, PINGU: «cuantas
// más haya irás poniéndolas hacia abajo, que sea un desplegable, pero que se
// mantenga la búsqueda»): cerrado dice cuáles hay puestas; abierto, todas.
function desplegableDeSets(sets, buscaSet) {
  const puestas = est.filtros.sets || []
  const vistos = buscaSet ? sets.filter((s) => nombreDe('sets', s).toLowerCase().includes(buscaSet)) : sets
  const resumen = !puestas.length ? `Todas (${sets.length})` : puestas.length === 1 ? nombreDe('sets', puestas[0]) : `${puestas.length} expansiones`
  return `<details class="tds-desplegable" data-tds-sets ${est.setsAbierto ? 'open' : ''}>
    <summary><span>${escapeHtml(resumen)}</span>${icons.chevronRight?.(16) || ''}</summary>
    <div class="tds-desplegable-caja">
      <input type="search" class="tds-busca" data-tds-buscaset placeholder="Busca una expansión" value="${escapeHtml(buscaSet)}" aria-label="Buscar expansión" />
      <div class="tds-checks">${vistos.map((s) => `<label><input type="checkbox" data-filtro="sets" data-valor="${escapeHtml(s)}" ${puestas.includes(s) ? 'checked' : ''} /><span>${escapeHtml(nombreDe('sets', s))}</span><small>${est.facetas.sets?.[s] || 0}</small></label>`).join('') || '<p class="tds-nada">Ninguna con ese nombre.</p>'}</div>
    </div>
  </details>`
}

function rangoHtml(min, max, texto) {
  return `<div class="tds-rango"><label>Desde<input type="number" inputmode="decimal" min="0" step="0.01" data-rango="${min}" value="${est.filtros[min] ?? ''}" placeholder="0" /></label><label>Hasta<input type="number" inputmode="decimal" min="0" step="0.01" data-rango="${max}" value="${est.filtros[max] ?? ''}" placeholder="—" /></label><span class="sr-only">${texto} en euros</span></div>`
}

function valoresDe(grupo) {
  const presentes = Object.keys(est.facetas[grupo] || {})
  const puestas = est.filtros[grupo] || []
  return [...new Set([...presentes, ...puestas])]
}

function pintarFiltros() {
  const sets = valoresDe('sets').sort((a, b) => (est.facetas.sets?.[b] || 0) - (est.facetas.sets?.[a] || 0))
  const buscaSet = ($('[data-tds-buscaset]')?.value || '').toLowerCase()
  const puestos = Object.keys(est.filtros).length
  const ordenIdiomas = IDIOMAS.map((i) => i.id)
  const ordenEstados = [...ESTADOS.map((e) => e.id), 'sellado']
  // Abiertos, los cuatro de siempre (1087); lo demás en «Más filtros», que se
  // abre solo si alguno de los suyos está puesto (y dice cuántos).
  const masPuestos = Object.keys(est.filtros).filter((k) => !['q', 'catalogo', 'sets', 'idioma', 'estado'].includes(k)).map((k) => k.replace(/_(min|max)$/, '')).filter((k, i, a) => a.indexOf(k) === i).length
  const grupo = (titulo, cuerpo, n = 0) => `<div class="tds-grupo"><h3>${titulo}${n ? ` <em>${n}</em>` : ''}</h3>${cuerpo}</div>`
  $('.tds-filtros').innerHTML = `
    <div class="tds-filtros-cab"><h2>Filtros</h2>${puestos ? `<button type="button" class="link-btn" data-tds="limpiar">Limpiar (${puestos})</button>` : ''}<button type="button" class="tds-cerrar" data-tds="cerrar-filtros" aria-label="Cerrar los filtros">×</button></div>
    ${grupo('Catálogo', opcionesHtml('catalogo', ['WEST', 'JP', 'sellado'].filter((v) => valoresDe('catalogo').includes(v))))}
    ${sets.length ? grupo('Expansión', desplegableDeSets(sets, buscaSet), (est.filtros.sets || []).length) : ''}
    ${grupo('Idioma', opcionesHtml('idioma', valoresDe('idioma').sort((a, b) => ordenIdiomas.indexOf(a) - ordenIdiomas.indexOf(b))))}
    ${grupo('Estado', opcionesHtml('estado', valoresDe('estado').sort((a, b) => ordenEstados.indexOf(a) - ordenEstados.indexOf(b))))}
    <details class="tds-grupo tds-mas-filtros" ${est.masAbierto || masPuestos ? 'open' : ''}><summary>Más filtros${masPuestos ? ` <em>${masPuestos}</em>` : ''}</summary>
      ${grupo('Tu precio (€)', rangoHtml('precio_min', 'precio_max', 'Tu precio'))}
      ${grupo('Margen sobre lo pagado', opcionesHtml('margen', ['pierdes', '0-20', '20-50', '50+', 'sin_coste'], { contar: false }))}
      ${grupo('Contra Cardmarket', opcionesHtml('contra', ['debajo', 'igual', 'encima'], { contar: false }))}
      ${valoresDe('variante').length > 1 ? grupo('Versión', opcionesHtml('variante', valoresDe('variante'))) : ''}
      ${valoresDe('rareza').length ? grupo('Rareza', opcionesHtml('rareza', valoresDe('rareza').sort((a, b) => (est.facetas.rareza?.[b] || 0) - (est.facetas.rareza?.[a] || 0)))) : ''}
      ${grupo('Cardmarket (€)', rangoHtml('cm_min', 'cm_max', 'Cardmarket'))}
      ${grupo('Lo que pagaste (€)', rangoHtml('coste_min', 'coste_max', 'Coste'))}
      ${grupo('Días en stock', opcionesHtml('dias', ['30', '30-90', '90+'], { contar: false }))}
      ${grupo('Unidades', opcionesHtml('unidades', ['agotadas', 'una', 'varias'], { contar: false }))}
      ${grupo('Gradeadas', opcionesHtml('gradeadas', ['si', 'no'], { contar: false }))}
      ${valoresDe('ubicacion').length ? grupo('Dónde está', opcionesHtml('ubicacion', valoresDe('ubicacion'))) : ''}
      ${grupo('Escaparate', opcionesHtml('visible', ['si', 'no'], { contar: false }))}
    </details>
    <div class="tds-filtros-pie"><button type="button" class="btn-secondary" data-tds="limpiar">Limpiar</button><button type="button" class="btn-primary" data-tds="cerrar-filtros">Ver ${est.total.toLocaleString('es-ES')}</button></div>`
}

function pintarAplicados() {
  const chapas = chapasDeFiltros(est.filtros, nombreDe)
  $('.tds-aplicados').innerHTML = chapas.length
    ? `${chapas.map((c, i) => `<button type="button" class="tds-aplicado" data-quitar="${i}" aria-label="Quitar ${escapeHtml(c.texto)}">${escapeHtml(c.texto)} <span aria-hidden="true">×</span></button>`).join('')}<button type="button" class="link-btn" data-tds="limpiar">Limpiar todo</button>`
    : ''
  est.chapas = chapas
  // Cuántos filtros hay puestos, en el botón del móvil.
  const n = $('[data-tds-n-filtros]')
  if (n) n.textContent = chapas.length ? ` · ${chapas.length}` : ''
}

// Las vistas guardadas (1068): «Todo» y las suyas, solo si tiene alguna o hay
// un filtro que guardar (1086: un «Todo» solo era un botón que no hacía nada).
function pintarVistas() {
  const actual = JSON.stringify(est.filtros)
  if (!est.vistas.length && actual === '{}') {
    $('.tds-vistas').innerHTML = ''
    return
  }
  $('.tds-vistas').innerHTML = `<button type="button" class="tds-vista${actual === '{}' ? ' activa' : ''}" data-vista="">Todo</button>
    ${est.vistas.map((v) => `<span class="tds-vista-caja"><button type="button" class="tds-vista${JSON.stringify(v.filtros) === actual ? ' activa' : ''}" data-vista="${escapeHtml(v.id)}">${escapeHtml(v.nombre)}</button><button type="button" class="tds-vista-quitar" data-quitar-vista="${escapeHtml(v.id)}" aria-label="Borrar la vista ${escapeHtml(v.nombre)}">×</button></span>`).join('')}
    ${actual !== '{}' && !est.vistas.some((v) => JSON.stringify(v.filtros) === actual) ? '<button type="button" class="tds-vista tds-vista-nueva" data-tds="guardar-vista">+ Guardar esta vista</button>' : ''}`
}

function pintarSeleccion() {
  const barra = $('.tds-sel')
  barra.hidden = !est.seleccionando
  const sel = $('.tds-menu [data-tds="seleccionar"]')
  sel.setAttribute('aria-pressed', String(est.seleccionando))
  sel.querySelector('b').textContent = est.seleccionando ? 'Dejar de seleccionar' : 'Seleccionar'
  const n = est.marcadas.size
  barra.querySelector('.tds-sel-n').textContent = n ? `${n} ${n === 1 ? 'marcada' : 'marcadas'}` : 'Marca las que quieras'
  for (const b of barra.querySelectorAll('button[data-bloque]')) b.disabled = !n
  barra.querySelector('[data-bloque="destacar"]').hidden = est.destacadas == null
  barra.querySelector('[data-bloque="oferta"]').hidden = est.destacadas == null
}

function pintarTodo() {
  pintarTabla()
  pintarPie()
  pintarFiltros()
  pintarAplicados()
  pintarVistas()
  pintarSeleccion()
}

// ── Cambiar filtros ──

let espera = null
function cambiar(filtros, { ya = true } = {}) {
  est.filtros = filtros
  est.marcadas.clear()
  clearTimeout(espera)
  if (ya) pedir()
  else espera = setTimeout(pedir, 350)
}

function rango(campo, valor) {
  const f = { ...est.filtros }
  const v = num(valor)
  if (v == null || !Number.isFinite(v)) delete f[campo]
  else f[campo] = v
  cambiar(f, { ya: false })
}

// ── Añadir ──

function dialogo(id, clase, html) {
  let d = document.getElementById(id)
  if (!d) {
    d = document.createElement('dialog')
    d.id = id
    d.className = `tds-dialogo ${clase}`
    document.body.append(d)
    d.addEventListener('click', (e) => { if (e.target === d) d.close() })
  }
  d.innerHTML = html
  return d
}

// En qué idioma está un sellado (1731): el catálogo solo sabe el de su nombre, y
// una caja en español entraba siempre como inglesa.
function idiomasDeSelladoHtml(producto, elegido) {
  const suyos = idiomasDeProducto(producto)
  const lista = elegido && !suyos.includes(elegido) ? [...suyos, elegido] : suyos
  return `<fieldset class="tds-idiomas"${lista.length < 2 ? ' hidden' : ''}><legend>Idioma</legend>${lista.map((i) => `<label title="${escapeHtml(nombreDeIdioma(i))}"><input type="radio" name="idioma" value="${escapeHtml(i)}"${i === elegido ? ' checked' : ''} />${banderaHtml(i)}<span>${escapeHtml(i.toUpperCase())}</span></label>`).join('')}</fieldset>`
}

// Ponerle precio a algo que esperaba en «Por poner» ES ponerlo a la venta
// (1731): si no, se guardaba el precio y seguía oculto y sin poder venderse.
// La base solo toca las que esperaban. Devuelve cuántas han salido.
async function ponerALaVenta(ids, precio = null) {
  const { data } = await supabase.rpc('tienda_poner_a_la_venta', { p_ids: ids, p_precio: precio })
  return data?.puestas || 0
}

async function abrirAnadir() {
  const d = dialogo('tdsAnadir', 'tds-anadir', `
    <div class="tds-dialogo-cuerpo">
      <div class="tds-dialogo-cab"><h2>Añadir al stock</h2><button type="button" class="tds-cerrar" data-cerrar aria-label="Cerrar">×</button></div>
      <div class="seg" role="group" aria-label="Qué añadir">
        <button type="button" class="seg-btn activa" aria-pressed="true" data-que="WEST">Cartas</button>
        <button type="button" class="seg-btn" aria-pressed="false" data-que="JP">Japonés</button>
        <button type="button" class="seg-btn" aria-pressed="false" data-que="sellado">Sellado</button>
      </div>
      <input type="search" class="tds-busca tds-busca-grande" id="tdsAnadirQ" placeholder="Nombre, número (Pikachu 25) o expansión…" autocomplete="off" />
      <div class="tds-resultados" id="tdsAnadirLista" aria-live="polite"></div>
      <form class="tds-form hidden" id="tdsAnadirForm" novalidate></form>
    </div>`)
  let que = 'WEST'
  let n = 0
  const lista = d.querySelector('#tdsAnadirLista')
  const buscar = async () => {
    const q = d.querySelector('#tdsAnadirQ').value.trim()
    const mio = ++n
    // El sellado enseña lo último que ha salido antes de escribir: es lo que más entra en una tienda.
    const loUltimo = que === 'sellado' && q.length < 2
    if (q.length < 2 && !loUltimo) {
      lista.innerHTML = '<p class="tds-nota">Escribe al menos dos letras.</p>'
      return
    }
    lista.innerHTML = '<p class="tds-nota">Buscando…</p>'
    try {
      if (que === 'sellado') {
        const r = loUltimo ? await ultimosProductos() : await buscarProductos(q, { limite: 30 })
        if (mio !== n) return
        if (r.error) throw r.error
        const productos = r.data || []
        lista.innerHTML = productos.length ? (loUltimo ? '<h3>Lo último</h3>' : '') + productos.map((p) => `<button type="button" class="tds-resultado" data-producto="${escapeHtml(String(p.id))}"><span class="tds-foto-caja tds-foto-caja-producto">${p.image ? `<img src="${escapeHtml(p.image)}" alt="" width="40" height="40" loading="lazy" class="tds-foto" onerror="this.remove()" />` : ''}</span><span><strong>${escapeHtml(p.name)}</strong><small>Sellado${p.lang ? ` · ${escapeHtml(String(p.lang).toUpperCase())}` : ''}</small></span></button>`).join('') : loUltimo ? '<p class="tds-nota">Escribe al menos dos letras.</p>' : '<p class="tds-nota">No sale ningún producto con eso.</p>'
        for (const p of productos) est.productos.set(String(p.id), p)
        return
      }
      const { lista: cartas } = await buscarComoEnCartas(q, 40, { columnas: COLUMNAS, market: que })
      if (mio !== n) return
      for (const c of cartas) est.cartas.set(c.id, c)
      lista.innerHTML = cartas.length ? cartas.map((c) => {
        const attrs = atributosDeEscaneo(cadenaDeEscaneo(c))
        return `<button type="button" class="tds-resultado" data-carta="${escapeHtml(c.id)}"><span class="tds-foto-caja">${attrs ? `<img ${attrs} alt="" width="245" height="342" loading="lazy" class="tds-foto" />` : ''}</span><span><strong>${escapeHtml(nombreDeCarta(c))}</strong><small>${escapeHtml(nombreDeSet(c.tcg_sets) || c.set_id)} · ${escapeHtml(c.local_id || '')}</small></span></button>`
      }).join('') : '<p class="tds-nota">No sale ninguna carta con eso.</p>'
    } catch (e) {
      if (mio === n) lista.innerHTML = `<p class="tds-nota">No se ha podido buscar: ${escapeHtml(e?.message || 'sin motivo')}.</p>`
    }
  }
  let t = null
  d.querySelector('#tdsAnadirQ').addEventListener('input', () => { clearTimeout(t); t = setTimeout(buscar, 300) })
  d.addEventListener('click', (e) => {
    if (e.target.closest('[data-cerrar]')) return d.close()
    const b = e.target.closest('[data-que]')
    if (b) {
      que = b.dataset.que
      for (const x of d.querySelectorAll('[data-que]')) { x.classList.toggle('activa', x === b); x.setAttribute('aria-pressed', String(x === b)) }
      d.querySelector('#tdsAnadirForm').classList.add('hidden')
      lista.classList.remove('hidden')
      buscar()
      return
    }
    const carta = e.target.closest('[data-carta]')
    if (carta) return montarForm(d, { carta: est.cartas.get(carta.dataset.carta) })
    const producto = e.target.closest('[data-producto]')
    if (producto) return montarForm(d, { producto: est.productos.get(producto.dataset.producto) })
  })
  d.showModal()
  d.querySelector('#tdsAnadirQ').focus()
}

// El formulario de una línea: para añadir (carta o producto) o para editar
// (`fila`). Los idiomas son los del SET (911) y las versiones, las que
// existen en ese idioma (922, 956): lo mismo que la hoja de Mi colección.
// La carta o el producto debajo de su nombre (1090): al abrir una línea se
// ve QUÉ es, no solo cómo se llama.
function fotoDeFichaHtml(carta, producto) {
  if (producto) return producto.image ? `<span class="tds-form-foto tds-form-foto-producto"><img src="${escapeHtml(producto.image)}" alt="" width="160" height="160" onerror="this.remove()" /></span>` : ''
  const attrs = carta ? atributosDeEscaneo(cadenaDeEscaneo(carta)) : null
  return attrs ? `<span class="tds-form-foto"><img ${attrs} alt="" width="245" height="342" /></span>` : ''
}

// `base` (1240): una línea de la que se copia todo menos la nota, las unidades y
// los precios, para añadir APARTE otra copia de la misma carta (una PSA 9 y una
// PSA 10). Sin `fila`, así que se inserta.
async function montarForm(d, { carta = null, producto = null, fila = null, base = null }) {
  const form = d.querySelector('form')
  const lista = d.querySelector('.tds-resultados')
  lista?.classList.add('hidden')
  form.classList.remove('hidden')
  const market = carta?.market || fila?.market || 'WEST'
  const esProducto = !!(producto || fila?.product_id)
  let idiomas = market === 'JP' ? idiomasParaAnadirEn('JP', [], null) : OCCIDENTALES
  let reglas = sinReglas()
  let versiones = []
  if (carta) {
    const [delSet, rs] = await Promise.all([idiomasDeSetSinEsperar(carta.set_id, market), reglasDeVersiones(carta.set_id, market).catch(() => sinReglas())])
    idiomas = idiomasParaAnadirEn(market, OCCIDENTALES, delSet)
    reglas = rs
    versiones = variantesDeCarta(carta).map((v) => ({ id: v.nuestro, nombre: v.nombre }))
  }
  const v = fila || base || {}
  const idioma = v.idioma || (market === 'JP' ? 'ja' : idiomas.some((i) => i.id === 'es') ? 'es' : idiomas[0]?.id)
  if (fila && !idiomas.some((i) => i.id === fila.idioma)) idiomas = [...idiomas, IDIOMAS.find((i) => i.id === fila.idioma) || { id: fila.idioma, nombre: fila.idioma }]
  const versionesDe = (id) => (versiones.length ? versionesDelIdioma(versiones, reglas, id, carta?.id).versiones : [])
  const titulo = esProducto ? producto?.name || nombreFila(fila) : carta ? nombreDeCarta(carta) : nombreFila(fila)
  const elProducto = esProducto ? producto || est.productos.get(String(fila?.product_id)) || null : null
  form.innerHTML = `
    <p class="tds-form-titulo"><strong>${escapeHtml(titulo)}</strong>${carta ? `<small>${escapeHtml(nombreDeSet(carta.tcg_sets) || carta.set_id)} · ${escapeHtml(carta.local_id || '')}</small>` : ''}${fila ? `<small class="tds-sku">SKU <span>${escapeHtml(skuDe({ ...fila, numero: carta?.local_id || fila.numero }, carta?.tcg_sets?.tcg_online_code))}</span></small>` : ''}</p>
    ${fotoDeFichaHtml(carta, elProducto)}
    ${fila && !esProducto && conFotos() ? fotosDeFichaHtml(fila) : ''}
    ${esProducto ? idiomasDeSelladoHtml(elProducto || { market }, v.idioma || idiomaParaApuntar(elProducto)) : `${gradeoHtml(v.gradeo || '')}
    ${fila && carta ? `<p class="tds-nota tds-otra-copia">${fila.gradeo ? '¿Tienes otra con otra nota?' : '¿Tienes otra en otro estado o idioma?'} <button type="button" class="link-btn" data-otra-copia>Añádela aparte</button>${fila.unidades > 1 ? ` Lo que cambies aquí cambia las ${fila.unidades}.` : ''}</p>` : ''}
    <label class="tds-version${versionesDe(idioma).length > 1 ? '' : ' hidden'}">Versión<select name="variante"></select></label>
    <div class="tds-form-fila">
      <label>Idioma<select name="idioma">${idiomas.map((i) => `<option value="${i.id}" ${i.id === idioma ? 'selected' : ''}>${escapeHtml(i.nombre)}</option>`).join('')}</select></label>
      <label class="tds-estado-campo"${v.gradeo ? ' hidden' : ''}>Estado<select name="estado">${ESTADOS.map((e) => `<option value="${e.id}" ${(v.estado || 'NM') === e.id ? 'selected' : ''}>${e.id} · ${escapeHtml(e.nombre)} (${escapeHtml(e.que)})</option>`).join('')}</select></label>
    </div>`}
    <div class="tds-form-fila">
      <label>Unidades<input name="unidades" type="number" inputmode="numeric" min="0" max="99999" value="${v.unidades ?? 1}" /></label>
      <label>Lo que pagaste (€/u)<input name="coste" type="number" inputmode="decimal" min="0" step="0.01" value="${v.coste ?? ''}" /></label>
      <label>Tu precio (€/u)<input name="precio" type="number" inputmode="decimal" min="0" step="0.01" value="${v.precio ?? ''}" /></label>
    </div>
    <p class="tds-cm" data-cm></p>
    ${est.destacadas != null ? `<details class="tds-oferta-form"${ofertaDe(v) ? ' open' : ''}>
      <summary>Oferta${ofertaDe(v) ? ` · ${euros(ofertaDe(v).precio)}` : ''}</summary>
      <div class="tds-form-fila">
        <label>Precio de oferta (€/u)<input name="oferta_precio" type="number" inputmode="decimal" min="0" step="0.01" value="${v.oferta_precio ?? ''}" /></label>
        <label>Hasta (opcional)<input name="oferta_hasta" type="date" value="${v.oferta_hasta ? new Date(v.oferta_hasta).toLocaleDateString('sv') : ''}" /></label>
      </div>
      <p class="tds-nota">En el escaparate sale este precio, con el tuyo tachado. Sin fecha, dura hasta que la quites (deja el precio vacío).</p>
    </details>
    <label class="tds-check-label"><input type="checkbox" name="destacada" ${v.destacada ? 'checked' : ''} /> Destacada en tu escaparate (${est.destacadas} de 8)</label>` : ''}
    <div class="tds-form-fila">
      <label>Dónde está (opcional)<input name="ubicacion" maxlength="60" list="tdsUbicaciones" placeholder="Vitrina, carpeta 3…" value="${escapeHtml(v.ubicacion || '')}" /></label>
      <label class="tds-check-label"><input type="checkbox" name="visible" ${v.visible === false ? '' : 'checked'} /> Se ve en el escaparate</label>
    </div>
    ${fila && !esProducto ? '<p class="tds-nota" data-en-album hidden></p>' : ''}
    <datalist id="tdsUbicaciones">${Object.keys(est.facetas.ubicacion || {}).map((u) => `<option value="${escapeHtml(u)}"></option>`).join('')}</datalist>
    <label>Notas (opcional)<input name="notas" maxlength="300" value="${escapeHtml(v.notas || '')}" /></label>
    ${fila && est.apartadas.get(fila.id)?.length ? `<div class="tds-apartadas"><b>${icons.clock(16)} Reservadas</b>${est.apartadas.get(fila.id).map((r) => `<span>${r.unidades} para ${escapeHtml(r.para)} · hasta ${escapeHtml(new Date(r.hasta).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }))} <button type="button" class="link-btn" data-quitar-apartada="${escapeHtml(r.id)}">Quitar</button></span>`).join('')}<small>Están fuera de las unidades de arriba hasta que se recojan o caduquen.</small></div>` : ''}
    <p class="tds-error" role="alert"></p>
    <div class="tds-form-pie">
      ${fila ? `<button type="button" class="btn-secondary tds-borrar" data-borrar="${escapeHtml(fila.id)}">Borrar</button>` : lista ? '<button type="button" class="btn-secondary" data-volver>← Otra</button>' : '<button type="button" class="btn-secondary" data-cerrar-form>Cancelar</button>'}
      ${fila && fila.unidades > 0 ? '<button type="button" class="btn-secondary" data-apartar-esta>Reservar</button><button type="button" class="btn-secondary" data-vender-esta>Vender</button>' : ''}
      ${fila || !lista ? '' : '<button type="submit" class="btn-secondary" data-seguir>Añadir y seguir</button>'}
      <button type="submit" class="btn-primary">${fila ? 'Guardar' : 'Añadir'}</button>
    </div>`
  const sel = form.querySelector('[name="variante"]')
  const ponerVersiones = () => {
    if (!sel) return
    const id = form.querySelector('[name="idioma"]').value
    const vs = versionesDe(id)
    const antes = sel.value || v.variante || vs[0]?.id || 'normal'
    // Un <select> con un valor que no está entre sus opciones se queda con la
    // primera y la escribe al guardar (la 472): el de la fila va siempre.
    const conLaSuya = fila?.variante && !vs.some((x) => x.id === fila.variante) ? [...vs, { id: fila.variante, nombre: nombreDeVariante(fila.variante) }] : vs
    sel.innerHTML = conLaSuya.map((x) => `<option value="${escapeHtml(x.id)}" ${x.id === antes ? 'selected' : ''}>${escapeHtml(x.nombre)}</option>`).join('')
    form.querySelector('.tds-version').classList.toggle('hidden', conLaSuya.length < 2)
  }
  ponerVersiones()
  // Las fotos de la copia (1235): se guardan solas al subir, aparte de «Guardar».
  const engancharFotos = () => form.querySelector('[data-fotos-abrir]')?.addEventListener('click', () => abrirFotos(fila.id, () => {
    const caja = form.querySelector('[data-fotos-ficha]')
    if (!caja) return
    caja.outerHTML = fotosDeFichaHtml(fila)
    engancharFotos()
  }))
  if (fila) engancharFotos()
  // En qué álbum está (1745), con su página y su hueco.
  const enAlbum = form.querySelector('[data-en-album]')
  if (enAlbum) {
    Promise.all([import('./tienda-albumes-sacar.js').then((m) => m.sitiosDe([fila.id])), import('./tienda-albumes-puro.js')]).then(([[s], puro]) => {
      if (!s) return
      enAlbum.innerHTML = `En el álbum <button type="button" class="link-btn">${escapeHtml(s.album)}</button> · ${escapeHtml(puro.textoDeLugar(s.posicion, s.rejilla).toLowerCase())}`
      enAlbum.hidden = false
      enAlbum.querySelector('button').onclick = () => { d.close(); document.dispatchEvent(new CustomEvent('pokedoc:tienda-album', { detail: s.album_id })) }
    }).catch(() => {})
  }
  // Lo que vale en Cardmarket, como en la ficha (la 900): el mínimo de SU
  // idioma y su versión, con un «poner» rápido.
  let filaPrecio = null
  if (carta) filaPrecio = (await supabase.from('tcg_card_prices').select('*').eq('card_id', carta.id).maybeSingle()).data
  const pintarCm = () => {
    const caja = form.querySelector('[data-cm]')
    let cm = null
    // Una gradeada vale lo de SU casa y nota (1234), no lo de la carta suelta.
    const gradeo = form.querySelector('[name="gradeo"]')?.value || ''
    let deLaCasa = false
    if (esProducto) {
      cm = precioDeProductoEnIdioma(elProducto, form.querySelector('[name="idioma"]:checked')?.value)?.valor ?? fila?.cm ?? null
    } else if (filaPrecio) {
      const pr = precioDeFila(filaPrecio, { variante: sel?.value || 'normal' })
      const g = gradeo ? valorGradeado(pr, gradeo) : null
      deLaCasa = g != null
      cm = g ?? valorDe(pr, form.querySelector('[name="idioma"]').value)
    } else if (fila) cm = fila.cm
    // Para mirarlo allí (1090): el precio es orientativo y a veces falla en
    // un idioma, así que la tienda lo comprueba con los filtros de la ficha.
    let enlace = null
    if (esProducto) enlace = enlaceCardmarketDeProducto(elProducto)
    else {
      const pr = filaPrecio ? precioDeFila(filaPrecio, { variante: sel?.value || 'normal' }) : null
      enlace = enlaceCardmarket({ idProduct: pr?.idProduct, url: pr?.url, dudoso: pr?.dudoso, idioma: form.querySelector('[name="idioma"]').value, estado: form.querySelector('[name="estado"]').value, variante: sel?.value || 'normal', nombre: carta?.name || titulo })
    }
    const ver = enlace ? ` · <a class="link-btn tds-cm-ver" href="${escapeHtml(enlace)}" target="_blank" rel="noopener">Ver en Cardmarket</a>` : ''
    const deQue = gradeo ? (deLaCasa ? ` ${escapeHtml(gradeo)}` : ' (sin gradear: no hay precio de esta nota)') : ''
    caja.innerHTML = cm > 0
      ? `Cardmarket${deQue} (orientativo): <strong>${euros(cm)}</strong> · <button type="button" class="link-btn" data-poner="${cm}">Poner ese</button> · <button type="button" class="link-btn" data-poner="${precioSugerido(cm, 10, '95')}">+10 % (${euros(precioSugerido(cm, 10, '95'))})</button>${ver}`
      : `Sin precio de Cardmarket para este idioma.${ver}`
  }
  pintarCm()
  for (const x of form.querySelectorAll('[name="idioma"]')) x.addEventListener('change', () => { ponerVersiones(); pintarCm() })
  form.querySelector('[name="estado"]')?.addEventListener('change', pintarCm)
  // Con cápsula, el estado no aplica: se esconde (se guarda NM).
  engancharGradeo(form, (g) => {
    form.querySelector('.tds-estado-campo')?.toggleAttribute('hidden', !!g)
    pintarCm()
  })
  sel?.addEventListener('change', pintarCm)
  form.onclick = async (e) => {
    const poner = e.target.closest('[data-poner]')
    if (poner) form.querySelector('[name="precio"]').value = Number(poner.dataset.poner).toFixed(2)
    // Otra copia aparte (1240): la misma carta, idioma y versión, sin la nota.
    if (e.target.closest('[data-otra-copia]')) {
      const cab = d.querySelector('.tds-dialogo-cab h2')
      if (cab) cab.textContent = 'Añadir otra'
      return montarForm(d, { carta, base: { idioma: fila.idioma, variante: fila.variante, estado: fila.estado, gradeo: fila.gradeo, ubicacion: fila.ubicacion, visible: fila.visible } })
    }
    if (e.target.closest('[data-cerrar-form]')) return d.close()
    if (e.target.closest('[data-volver]')) {
      form.classList.add('hidden')
      lista?.classList.remove('hidden')
    }
    // Apartarla para alguien (1092): saca las unidades mientras dure.
    if (e.target.closest('[data-apartar-esta]')) {
      d.close()
      const m = await import('./tienda-apartar.js')
      return m.abrirApartar({ fila: { ...fila, nombre: titulo, set_id: carta?.set_id || fila.set_id, numero: carta?.local_id || fila.numero }, nombreSet: (id) => est.sets.get(id) || id, alTerminar: () => pedir() })
    }
    const quitarAp = e.target.closest('[data-quitar-apartada]')
    if (quitarAp) {
      quitarAp.disabled = true
      const m = await import('./tienda-apartar.js')
      try {
        await m.quitar(quitarAp.dataset.quitarApartada)
        d.close()
        pedir()
      } catch {
        quitarAp.disabled = false
      }
      return
    }
    // Vender esta línea (1072): la hoja de Vender, con ella ya puesta.
    if (e.target.closest('[data-vender-esta]')) {
      d.close()
      return document.dispatchEvent(new CustomEvent('pokedoc:tienda-vender', { detail: [fila] }))
    }
    const borrar = e.target.closest('[data-borrar]')
    if (borrar) {
      if (borrar.dataset.seguro !== 'si') {
        borrar.dataset.seguro = 'si'
        borrar.textContent = '¿Seguro? Tócalo otra vez'
        return
      }
      const { error } = await supabase.from('tienda_stock').delete().eq('id', borrar.dataset.borrar)
      if (error) return (form.querySelector('.tds-error').textContent = 'No se ha podido borrar.')
      d.close()
      showToast('Borrada del stock.', 'success')
      pedir()
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const seguir = e.submitter?.hasAttribute('data-seguir')
    const datos = Object.fromEntries(new FormData(form))
    const unidades = Math.round(num(datos.unidades) ?? 1)
    const coste = num(datos.coste)
    const precio = num(datos.precio)
    const error = form.querySelector('.tds-error')
    if (!Number.isFinite(unidades) || unidades < 0) return (error.textContent = 'Revisa las unidades.')
    if ((coste != null && !(coste >= 0)) || (precio != null && !(precio >= 0))) return (error.textContent = 'Revisa los precios.')
    const linea = {
      unidades,
      coste,
      precio,
      ubicacion: (datos.ubicacion || '').trim() || null,
      visible: form.querySelector('[name="visible"]').checked,
      notas: (datos.notas || '').trim() || null,
      updated_at: new Date().toISOString(),
    }
    if (esProducto) {
      if (datos.idioma) linea.idioma = datos.idioma
      if (!fila && datos.idioma) recordarIdiomaDeProducto(datos.idioma)
    } else {
      const gradeo = (datos.gradeo || '').trim() || null
      Object.assign(linea, { idioma: datos.idioma, estado: gradeo ? 'NM' : datos.estado, variante: sel?.value || 'normal', gradeo })
    }
    // La oferta y la estrella (1079, 1082): solo con la migración.
    if (est.destacadas != null) {
      const oferta = num(datos.oferta_precio)
      if (oferta != null && !(oferta >= 0)) return (error.textContent = 'Revisa el precio de oferta.')
      linea.oferta_precio = oferta
      // El día que se pone es el último de la oferta: hasta el final de ese día.
      linea.oferta_hasta = oferta != null && datos.oferta_hasta ? new Date(`${datos.oferta_hasta}T23:59:59`).toISOString() : null
      const destacada = form.querySelector('[name="destacada"]').checked
      if (destacada && !v.destacada && est.destacadas >= 8) return (error.textContent = 'Como mucho 8 destacadas: quita la estrella a otra antes.')
      linea.destacada = destacada
    }
    const boton = e.submitter
    if (boton) boton.disabled = true
    const r = fila
      ? await supabase.from('tienda_stock').update(linea).eq('id', fila.id).select('id')
      : await supabase.from('tienda_stock').insert({
          ...linea,
          tienda_id: perfil.id,
          ...(esProducto ? { product_id: Number(producto.id), estado: 'sellado', variante: 'normal', market: producto.market === 'JP' ? 'JP' : 'WEST' } : { card_id: carta.id, market }),
        }).select('id')
    if (boton) boton.disabled = false
    // Una escritura que la política no deja pasar vuelve vacía (la 510).
    if (r.error || !(r.data && r.data.length)) return (error.textContent = `No se ha podido guardar${r.error?.message ? `: ${r.error.message}` : ''}.`)
    const sale = fila && precio != null && await ponerALaVenta([fila.id], precio)
    showToast(sale ? 'A la venta.' : fila ? 'Guardado.' : `Añadid${esProducto ? 'o' : 'a'}: ${titulo}.`, 'success')
    pedir()
    if (seguir) {
      form.classList.add('hidden')
      lista?.classList.remove('hidden')
      d.querySelector('#tdsAnadirQ')?.select()
    } else d.close()
  }
}

function abrirEditar(id) {
  const fila = est.filas.find((f) => f.id === id)
  if (!fila) return
  const d = dialogo('tdsEditar', 'tds-editar', `<div class="tds-dialogo-cuerpo"><div class="tds-dialogo-cab"><h2>Editar</h2><button type="button" class="tds-cerrar" data-cerrar aria-label="Cerrar">×</button></div><form class="tds-form" novalidate></form></div>`)
  d.querySelector('[data-cerrar]').addEventListener('click', () => d.close())
  d.showModal()
  montarForm(d, { carta: fila.card_id ? est.cartas.get(fila.card_id) || null : null, fila })
}

// ── En bloque ──

function abrirPrecioBloque() {
  const ids = [...est.marcadas]
  const d = dialogo('tdsPrecio', 'tds-precio', `
    <form class="tds-dialogo-cuerpo tds-form" novalidate>
      <div class="tds-dialogo-cab"><h2>Poner precio a ${ids.length}</h2><button type="button" class="tds-cerrar" data-cerrar aria-label="Cerrar">×</button></div>
      <p class="tds-nota">Tu precio será lo que vale en Cardmarket (el mínimo de su idioma) más lo que digas, redondeado.</p>
      <div class="tds-form-fila">
        <label>Cardmarket +<span class="tds-pct"><input name="pct" type="number" inputmode="decimal" step="1" min="-90" max="1000" value="10" /> %</span></label>
        <label>Redondeo<select name="redondeo"><option value="95">A ,95</option><option value="99">A ,99</option><option value="entero">Al euro de arriba</option><option value="centimo">Tal cual</option></select></label>
      </div>
      <p class="tds-nota" data-ejemplo></p>
      <p class="tds-error" role="alert"></p>
      <div class="tds-form-pie"><button type="button" class="btn-secondary" data-cerrar>Cancelar</button><button type="submit" class="btn-primary">Poner precio</button></div>
    </form>`)
  const form = d.querySelector('form')
  const ejemplo = () => {
    const pct = num(form.pct.value) || 0
    form.querySelector('[data-ejemplo]').textContent = `Por ejemplo, una de 12,40 € en Cardmarket quedaría a ${euros(precioSugerido(12.4, pct, form.redondeo.value))}.`
  }
  form.addEventListener('input', ejemplo)
  ejemplo()
  d.addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]')) d.close() })
  form.onsubmit = async (e) => {
    e.preventDefault()
    const { data, error } = await supabase.rpc('tienda_stock_precio_bloque', { p_ids: ids, p_pct: num(form.pct.value) || 0, p_redondeo: form.redondeo.value })
    if (error) return (form.querySelector('.tds-error').textContent = error.message || 'No se ha podido.')
    await ponerALaVenta(ids)
    d.close()
    showToast(`Precio puesto a ${data?.cambiadas ?? 0}${data?.sin_cardmarket ? `; ${data.sin_cardmarket} sin precio de Cardmarket se quedan como estaban` : ''}.`, 'success')
    est.marcadas.clear()
    pedir()
  }
  d.showModal()
}

// La oferta en bloque (1082): un tanto por ciento sobre el precio de cada
// una (o un precio fijo para todas), con fecha de fin opcional; o quitarla.
function abrirOfertaBloque() {
  const marcadas = est.filas.filter((f) => est.marcadas.has(f.id))
  const d = dialogo('tdsOferta', 'tds-precio', `
    <form class="tds-dialogo-cuerpo tds-form" novalidate>
      <div class="tds-dialogo-cab"><h2>Oferta en ${marcadas.length}</h2><button type="button" class="tds-cerrar" data-cerrar aria-label="Cerrar">×</button></div>
      <div class="seg" role="radiogroup" aria-label="Cómo">
        <label class="seg-btn activa"><input type="radio" name="modo" value="pct" checked class="sr-only" /> Rebaja en %</label>
        <label class="seg-btn"><input type="radio" name="modo" value="fijo" class="sr-only" /> Un precio</label>
      </div>
      <div class="tds-form-fila">
        <label data-modo="pct">Rebaja<span class="tds-pct"><input name="pct" type="number" inputmode="decimal" step="1" min="1" max="90" value="10" /> %</span></label>
        <label data-modo="fijo" hidden>Precio de oferta (€/u)<input name="fijo" type="number" inputmode="decimal" min="0" step="0.01" /></label>
        <label>Hasta (opcional)<input name="hasta" type="date" min="${new Date().toLocaleDateString('sv')}" /></label>
      </div>
      <p class="tds-nota" data-ejemplo></p>
      <p class="tds-error" role="alert"></p>
      <div class="tds-form-pie"><button type="button" class="btn-secondary" data-quitar-oferta>Quitar la oferta</button><button type="submit" class="btn-primary">Poner la oferta</button></div>
    </form>`)
  const form = d.querySelector('form')
  const modo = () => form.querySelector('[name="modo"]:checked').value
  const sinPrecio = marcadas.filter((f) => f.precio == null).length
  const ejemplo = () => {
    for (const l of form.querySelectorAll('[data-modo]')) l.hidden = l.dataset.modo !== modo()
    for (const r of form.querySelectorAll('[name="modo"]')) r.closest('.seg-btn').classList.toggle('activa', r.checked)
    const una = marcadas.find((f) => f.precio != null)
    form.querySelector('[data-ejemplo]').textContent = modo() === 'pct'
      ? `${una ? `Por ejemplo, ${nombreFila(una)} pasa de ${euros(una.precio)} a ${euros(precioRebajado(una.precio, num(form.pct.value) || 0))}.` : ''}${sinPrecio ? ` ${sinPrecio === 1 ? 'Una no tiene precio: se queda' : `${sinPrecio} no tienen precio: se quedan`} sin oferta.` : ''}`
      : 'Todas a ese precio, sea cual sea el suyo.'
  }
  form.addEventListener('input', ejemplo)
  form.addEventListener('change', ejemplo)
  ejemplo()
  const escribir = async (cambios) => {
    const resultados = await Promise.all(cambios.map(([ids, valores]) => supabase.from('tienda_stock').update({ ...valores, updated_at: new Date().toISOString() }).in('id', ids).select('id')))
    const hechas = resultados.reduce((n, r) => n + (r.data?.length || 0), 0)
    if (resultados.some((r) => r.error) || !hechas) return (form.querySelector('.tds-error').textContent = 'No se ha podido.'), null
    return hechas
  }
  d.addEventListener('click', async (e) => {
    if (e.target.closest('[data-cerrar]')) return d.close()
    if (!e.target.closest('[data-quitar-oferta]')) return
    const hechas = await escribir([[marcadas.map((f) => f.id), { oferta_precio: null, oferta_hasta: null }]])
    if (hechas == null) return
    d.close()
    showToast(`Sin oferta: ${hechas}.`, 'success')
    est.marcadas.clear()
    pedir()
  })
  form.onsubmit = async (e) => {
    e.preventDefault()
    const hasta = form.hasta.value ? new Date(`${form.hasta.value}T23:59:59`).toISOString() : null
    let cambios
    if (modo() === 'fijo') {
      const fijo = num(form.fijo.value)
      if (fijo == null || !(fijo >= 0)) return (form.querySelector('.tds-error').textContent = 'Pon el precio de oferta.')
      cambios = [[marcadas.map((f) => f.id), { oferta_precio: fijo, oferta_hasta: hasta }]]
    } else {
      const pct = num(form.pct.value)
      if (!(pct > 0 && pct < 100)) return (form.querySelector('.tds-error').textContent = 'La rebaja va del 1 al 90 %.')
      // Cada una con SU precio: una escritura por precio distinto.
      const porPrecio = new Map()
      for (const f of marcadas) {
        const o = precioRebajado(f.precio, pct)
        if (o == null) continue
        porPrecio.set(o, [...(porPrecio.get(o) || []), f.id])
      }
      cambios = [...porPrecio].map(([o, ids]) => [ids, { oferta_precio: o, oferta_hasta: hasta }])
      if (!cambios.length) return (form.querySelector('.tds-error').textContent = 'Ninguna de las marcadas tiene precio.')
    }
    const hechas = await escribir(cambios)
    if (hechas == null) return
    d.close()
    showToast(`Oferta puesta en ${hechas}${hechas < marcadas.length ? ` (${marcadas.length - hechas} sin precio, sin oferta)` : ''}.`, 'success')
    est.marcadas.clear()
    pedir()
  }
  d.showModal()
}

async function enBloque(accion) {
  const ids = [...est.marcadas]
  if (!ids.length) return
  if (accion === 'precio') return abrirPrecioBloque()
  if (accion === 'etiquetas') return abrirEtiquetas()
  if (accion === 'album') return import('./tienda-albumes.js').then((m) => m.meterEnAlbum(est.filas.filter((f) => est.marcadas.has(f.id)), { perfil, alTerminar: () => { est.marcadas.clear(); est.seleccionando = false; pintarTabla(); pintarSeleccion() } }), () => showToast('No se han podido abrir tus álbumes. Recarga la página.', 'error'))
  if (accion === 'oferta') return abrirOfertaBloque()
  if (accion === 'destacar') {
    const nuevas = est.filas.filter((f) => est.marcadas.has(f.id) && !f.destacada).length
    if (est.destacadas + nuevas > 8) return showToast(`Como mucho 8 destacadas: te quedan ${Math.max(0, 8 - est.destacadas)}.`, 'error')
    const { data, error } = await supabase.from('tienda_stock').update({ destacada: true }).in('id', ids).select('id')
    if (error || !data?.length) return showToast(/Como mucho/.test(error?.message || '') ? MAS_DE_OCHO : 'No se ha podido.', 'error')
    showToast(`Destacadas en tu escaparate: ${est.destacadas + nuevas} de 8.`, 'success')
    est.marcadas.clear()
    return pedir()
  }
  if (accion === 'vender') return document.dispatchEvent(new CustomEvent('pokedoc:tienda-vender', { detail: est.filas.filter((f) => est.marcadas.has(f.id) && f.unidades > 0) }))
  if (accion === 'borrar') {
    const b = $('[data-bloque="borrar"]')
    if (b.dataset.seguro !== 'si') {
      b.dataset.seguro = 'si'
      b.textContent = `¿Borrar ${ids.length}? Toca otra vez`
      return
    }
    b.dataset.seguro = ''
    b.textContent = 'Borrar'
  }
  const consulta = accion === 'borrar'
    ? supabase.from('tienda_stock').delete().in('id', ids).select('id')
    : supabase.from('tienda_stock').update({ visible: accion === 'ensenar', updated_at: new Date().toISOString() }).in('id', ids).select('id')
  const { data, error } = await consulta
  if (error || !(data && data.length)) return showToast('No se ha podido.', 'error')
  showToast(accion === 'borrar' ? `Borradas ${data.length}.` : accion === 'ensenar' ? `Ahora se ven ${data.length}.` : `Ocultas ${data.length}.`, 'success')
  est.marcadas.clear()
  pedir()
}

// Las etiquetas de lo marcado (1093): el nombre, el detalle con el código
// de la colección y el QR a esa carta en el escaparate (pokedoc.es, que es lo
// que se imprime y se escanea fuera).
// ¿Lo abre el plan de la tienda? Sin el módulo, sí (como antes de los planes).
async function planAbre(funcion) {
  try {
    return await (await import('./tienda-plan.js')).abre(funcion)
  } catch {
    return true
  }
}

async function abrirEtiquetas() {
  // De Puesto (1429): sin él, la pantalla de «es de…».
  const plan = await import('./tienda-plan.js').catch(() => null)
  if (plan && !(await plan.permitido('etiquetas'))) return
  const filas = est.filas.filter((f) => est.marcadas.has(f.id)).map((f) => {
    const c = f.card_id ? est.cartas.get(f.card_id) : null
    const numero = c?.local_id || f.numero
    const codigo = c?.tcg_sets?.tcg_online_code || ''
    return { ...f, nombre: nombreFila(f), numero, detalle: '', sku: skuDe({ ...f, numero }, codigo), _codigo: codigo, _set: c?.tcg_sets ? nombreDeSet(c.tcg_sets) : est.sets.get(f.set_id) || '' }
  })
  if (!filas.length) return
  const m = await import('./tienda-etiquetas.js')
  for (const f of filas) f.detalle = m.detalleDeEtiqueta(f, { codigo: f._codigo, nombreSet: f._set })
  // El QR (1253): /s/<tienda>/<SKU>, que abre la línea en tu panel si lo
  // escaneas tú y la carta en tu escaparate si es otra persona (js/perfil-tienda.js).
  m.abrirEtiquetas({ filas, enlaceDe: (f) => enlaceDeSku(perfil?.username, f.sku), nombreFichero: `etiquetas-${perfil?.username || 'tienda'}-${new Date().toISOString().slice(0, 10)}` })
}

// ── Vistas ──

async function guardarVista() {
  const caja = $('.tds-vistas')
  if (caja.querySelector('.tds-vista-form')) return
  caja.insertAdjacentHTML('beforeend', '<form class="tds-vista-form"><input name="nombre" maxlength="40" placeholder="Nombre de la vista" aria-label="Nombre de la vista" required /><button type="submit" class="btn-secondary">Guardar</button></form>')
  const form = caja.querySelector('.tds-vista-form')
  form.nombre.focus()
  form.onsubmit = async (e) => {
    e.preventDefault()
    const nombre = form.nombre.value.trim()
    if (!nombre) return
    const { error } = await supabase.from('tienda_vistas').insert({ tienda_id: perfil.id, nombre, filtros: est.filtros, orden: est.vistas.length })
    if (error) return showToast('No se ha podido guardar la vista.', 'error')
    cargarVistas()
  }
}

// ── CSV ──

async function exportar() {
  const boton = $('[data-tds="exportar"]')
  boton.disabled = true
  const todas = []
  for (let desde = 0; ; desde += 5000) {
    const { data, error } = await supabase.rpc('tienda_stock_lista', { p_filtros: est.filtros, p_orden: 'nombre', p_desde: desde, p_cuantas: 5000 })
    if (error) { boton.disabled = false; return showToast('No se ha podido exportar.', 'error') }
    todas.push(...(data.filas || []))
    if (todas.length >= (data.total || 0) || !(data.filas || []).length) break
  }
  await completarSets([...new Set(todas.map((f) => f.set_id).filter(Boolean))])
  const blob = new Blob(['﻿' + csvDeStock(todas, (id) => est.sets.get(id) || id)], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `stock-${(perfil.username || 'tienda')}-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  boton.disabled = false
}

async function abrirImportar() {
  const { abrirImportarStock } = await import('./tienda-importar.js')
  abrirImportarStock({ perfil, alTerminar: () => pedir() })
}

// Abrir una línea por su SKU (1253): lo escribe un lector de códigos en la
// lupa (y un Intro), o llega por /s/<tienda>/<SKU> al escanear tú una etiqueta
// tuya. Se busca en la base (`tienda_sku_buscar`, la misma regla que `skuDe`),
// la lista se queda con esa carta y se abre la línea para editarla.
export async function abrirPorSku(sku) {
  if (!caja) return
  clearTimeout(espera)
  const { data, error } = await supabase.rpc('tienda_sku_buscar', { p_tienda: null, p_sku: sku })
  if (error) return showToast(/tienda_sku_buscar|schema cache|does not exist/i.test(error.message || '') ? 'Para buscar por SKU falta un paso en la base (la migración 1253).' : 'No se ha podido buscar ese SKU.', 'error')
  const ls = Array.isArray(data) ? data : []
  if (!ls.length) return showToast(`Ninguna línea de tu stock con el SKU ${sku}.`, 'info')
  const texto = ls[0].nombre || ''
  const q = $('[data-tds-q]')
  if (q) q.value = texto
  est.filtros = texto ? { q: texto } : {}
  est.marcadas.clear()
  await pedir()
  if (ls.length > 1) showToast(`${ls.length} líneas con ese SKU: te abro la primera.`, 'info')
  if (est.filas.some((f) => f.id === ls[0].id)) abrirEditar(ls[0].id)
}

// Poner unos filtros desde fuera (los avisos de Hoy, 1073).
// «Por poner a la venta · N» (1255): lo comprado en el Mostrador que aún no se
// ve. Sin la migración, ninguna y la franja no sale.
async function pintarPorPoner() {
  const franja = $('.tdpp-caja')
  if (!franja) return
  const m = await import('./tienda-por-poner.js').catch(() => null)
  const n = m ? await m.cuantasPorPoner().catch(() => 0) : 0
  franja.hidden = !n
  franja.innerHTML = n ? `<button type="button" class="tdpp-franja" data-tdpp-abrir><b>${n}</b><span>${n === 1 ? 'comprada por poner a la venta' : 'compradas por poner a la venta'}</span>${icons.chevronRight(16)}</button>` : ''
}

export function abrirPorPoner() {
  return import('./tienda-por-poner.js')
    .then((m) => m.abrirPorPoner({ alTerminar: () => { pedir(); pintarPorPoner() } }))
    .catch(() => showToast('No se ha podido abrir. Recarga la página.', 'error'))
}

export function filtrarStock(filtros) {
  if (!caja) return
  const q = $('[data-tds-q]')
  if (q) q.value = filtros?.q || ''
  cambiar({ ...(filtros || {}) })
}

// ── Montar ──

export function montarStock(destino, { perfil: p }) {
  caja = destino
  perfil = p
  // Las banderas y las marcas de rareza de los filtros (1077) viven en las
  // hojas de toda la web: se piden aquí, que solo lo abre una tienda.
  hojaInyectada('css/cardmarket.css')
  hojaInyectada('css/carta-holo.css')
  // El botón de las fotos (1235) sale en la tabla antes de abrir nada.
  hojaInyectada('css/tienda-fotos.css')
  // La franja de «Por poner a la venta» (1255).
  hojaInyectada('css/tienda-mostrador.css')
  caja.innerHTML = `
    <div class="tds">
      <aside class="tds-filtros" aria-label="Filtros del stock"></aside>
      <div class="tds-cuerpo">
        <div class="tds-arriba">
          <input type="search" class="tds-busca" data-tds-q placeholder="Busca por nombre, número o SKU" aria-label="Buscar en tu stock" />
          <div class="tds-barra">
          <!-- Una fila (1086, PINGU: «demasiados botones»): Añadir con su menú,
               Filtros (en el móvil), el orden y «⋯» con lo demás. -->
          <span class="tds-menu-caja">
            <button type="button" class="btn-primary tds-boton tds-anadir" data-tds-menu="anadir" aria-haspopup="menu" aria-expanded="false"><span aria-hidden="true">+</span><span>Añadir</span></button>
            <span class="tds-menu" role="menu" data-menu="anadir" hidden>
              <button type="button" role="menuitem" data-tds="anadir">${icons.search(18)}<span><b>Una carta o un sellado</b><small>Lo buscas y le pones tu precio</small></span></button>
              <a role="menuitem" href="/cartas">${icons.layers(18)}<span><b>Desde la Colección</b><small>Por expansión, Pokédex o producto, de golpe</small></span></a>
              <button type="button" role="menuitem" data-tds="importar">${icons.upload(18)}<span><b>Importar un CSV</b><small>De tu Excel</small></span></button>
              <button type="button" role="menuitem" data-tds="comprar">${icons.coins(18)}<span><b>Comprar a un cliente</b><small>Tasa sus cartas y entran con su coste</small></span></button>
            </span>
          </span>
          <button type="button" class="btn-secondary tds-boton tds-ver-filtros" data-tds="abrir-filtros">${ICONOS_COLECCION.sliders(18)}<span>Filtros</span><span class="tds-n-filtros" data-tds-n-filtros></span></button>
          <label class="tds-orden-caja" title="Ordenar"><span class="tds-orden-icono" aria-hidden="true">${icons.listOrdered(18)}</span><select class="tds-orden" data-tds-orden aria-label="Orden">${ORDENES.map(([v, t]) => `<option value="${v}"${v === est.orden ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
          <span class="tds-menu-caja">
            <button type="button" class="btn-secondary tds-boton tds-boton-icono" data-tds-menu="mas" aria-haspopup="menu" aria-expanded="false" aria-label="Más" title="Seleccionar, vista y exportar">${icons.moreHorizontal(18)}</button>
            <span class="tds-menu tds-menu-derecha" role="menu" data-menu="mas" hidden>
              <button type="button" role="menuitem" data-tds="seleccionar" aria-pressed="false">${icons.checkSquare(18)}<span><b>Seleccionar</b><small>Marcar varias para vender, poner precio…</small></span></button>
              <button type="button" role="menuitemradio" data-tds-vista="tabla" aria-pressed="false">${icons.alignLeft(18)}<span><b>Ver en tabla</b></span></button>
              <button type="button" role="menuitemradio" data-tds-vista="rejilla" aria-pressed="false">${icons.image(18)}<span><b>Ver en rejilla</b><small>Cambia unidades y precio ahí mismo</small></span></button>
              <button type="button" role="menuitem" data-tds="etiquetas">${icons.receipt(18)}<span><b>Etiquetas para imprimir</b><small>Con precio y QR, de las que marques</small></span></button>
              <button type="button" role="menuitem" data-tds="exportar">${icons.arrowDown(18)}<span><b>Exportar a CSV</b><small>Lo que se ve, con los filtros puestos</small></span></button>
            </span>
          </span>
          </div>
        </div>
        <div class="tdpp-caja" hidden></div>
        <div class="tds-vistas"></div>
        <div class="tds-aplicados"></div>
        <div class="tds-tabla-caja"><p class="tds-vacio">Cargando tu stock…</p></div>
        <div class="tds-pie"></div>
        <div class="tds-sel" hidden>
          <span class="tds-sel-n"></span>
          <button type="button" class="btn-secondary tds-sel-fin" data-tds="seleccionar">Hecho</button>
          <button type="button" class="btn-primary" data-bloque="vender">Vender</button>
          <button type="button" class="btn-secondary" data-bloque="precio">Poner precio</button>
          <button type="button" class="btn-secondary" data-bloque="album">${icons.bookOpen(16)}<span>A un álbum</span></button>
          <button type="button" class="btn-secondary" data-bloque="etiquetas">${icons.receipt(16)}<span>Etiquetas</span></button>
          <button type="button" class="btn-secondary" data-bloque="oferta" hidden>Oferta</button>
          <button type="button" class="btn-secondary" data-bloque="destacar" hidden>${icons.star(16)}<span>Destacar</span></button>
          <button type="button" class="btn-secondary" data-bloque="ocultar">Ocultar</button>
          <button type="button" class="btn-secondary" data-bloque="ensenar">Enseñar</button>
          <button type="button" class="btn-secondary tds-borrar" data-bloque="borrar">Borrar</button>
        </div>
      </div>
    </div>`

  // Los menús de la barra (1086): uno abierto a la vez; se cierran al elegir,
  // al tocar fuera o con Escape.
  const cerrarMenus = (salvo = null) => {
    for (const m of caja.querySelectorAll('.tds-menu')) {
      if (m === salvo) continue
      m.hidden = true
      caja.querySelector(`[data-tds-menu="${m.dataset.menu}"]`)?.setAttribute('aria-expanded', 'false')
    }
  }
  document.addEventListener('click', (e) => { if (!e.target.closest?.('.tds-menu-caja')) cerrarMenus() })
  caja.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenus() })
  caja.addEventListener('click', (e) => {
    const abre = e.target.closest('[data-tds-menu]')
    if (abre) {
      const menu = caja.querySelector(`.tds-menu[data-menu="${abre.dataset.tdsMenu}"]`)
      cerrarMenus(menu)
      menu.hidden = !menu.hidden
      abre.setAttribute('aria-expanded', String(!menu.hidden))
      if (!menu.hidden) menu.querySelector('[role^="menuitem"]')?.focus()
      return
    }
    if (e.target.closest('.tds-menu [role^="menuitem"]')) cerrarMenus()
    const accion = e.target.closest('[data-tds]')?.dataset.tds
    if (accion === 'anadir') return abrirAnadir()
    if (accion === 'importar') return abrirImportar()
    if (accion === 'comprar') return document.dispatchEvent(new CustomEvent('pokedoc:tienda-comprar'))
    if (accion === 'exportar') return exportar()
    if (accion === 'limpiar') { $('[data-tds-q]').value = ''; return cambiar({}) }
    if (accion === 'mas') return pedir({ mas: true })
    if (accion === 'abrir-filtros') return $('.tds-filtros').classList.add('abierta')
    if (accion === 'cerrar-filtros') return $('.tds-filtros').classList.remove('abierta')
    if (accion === 'guardar-vista') return guardarVista()
    const vistaBoton = e.target.closest('[data-tds-vista]')
    if (vistaBoton) {
      est.vista = vistaBoton.dataset.tdsVista
      try { localStorage.setItem('pd-tienda-stock-vista', est.vista) } catch {}
      pintarVistaBotones()
      return pintarTabla()
    }
    // Etiquetas (1093): de lo marcado; sin nada marcado, a marcar.
    if (accion === 'etiquetas') {
      if (est.marcadas.size) return abrirEtiquetas()
      est.seleccionando = true
      pintarTabla()
      pintarSeleccion()
      return showToast('Marca las cartas y toca «Etiquetas» abajo.', 'info')
    }
    if (accion === 'seleccionar') {
      est.seleccionando = !est.seleccionando
      if (!est.seleccionando) est.marcadas.clear()
      pintarTabla()
      return pintarSeleccion()
    }
    if (accion === 'todas') {
      const todas = e.target.checked
      for (const f of est.filas) todas ? est.marcadas.add(f.id) : est.marcadas.delete(f.id)
      pintarTabla()
      return pintarSeleccion()
    }
    const filtro = e.target.closest('[data-filtro]')
    if (filtro) return cambiar(alternarFiltro(est.filtros, filtro.dataset.filtro, filtro.dataset.valor))
    const quitar = e.target.closest('[data-quitar]')
    if (quitar) return cambiar(quitarChapa(est.filtros, est.chapas[Number(quitar.dataset.quitar)]))
    const vista = e.target.closest('[data-vista]')
    if (vista) {
      const v = est.vistas.find((x) => x.id === vista.dataset.vista)
      $('[data-tds-q]').value = v?.filtros?.q || ''
      return cambiar(v ? { ...v.filtros } : {})
    }
    const quitarVista = e.target.closest('[data-quitar-vista]')
    if (quitarVista) {
      supabase.from('tienda_vistas').delete().eq('id', quitarVista.dataset.quitarVista).then(() => cargarVistas())
      return
    }
    if (e.target.closest('[data-tdpp-abrir]')) return abrirPorPoner()
    const estrella = e.target.closest('[data-estrella]')
    if (estrella) return alternarEstrella(estrella.dataset.estrella)
    const fotos = e.target.closest('[data-fotos]')
    if (fotos) return abrirFotos(fotos.dataset.fotos)
    const bloque = e.target.closest('[data-bloque]')
    if (bloque) return enBloque(bloque.dataset.bloque)
    const marcar = e.target.closest('[data-marcar]')
    if (marcar) {
      marcar.checked ? est.marcadas.add(marcar.dataset.marcar) : est.marcadas.delete(marcar.dataset.marcar)
      marcar.closest('[data-fila]').classList.toggle('tds-marcada', marcar.checked)
      return pintarSeleccion()
    }
    const fila = e.target.closest('[data-fila]')
    if (fila && !e.target.closest('a, button, input, label')) {
      if (est.seleccionando) {
        const id = fila.dataset.fila
        est.marcadas.has(id) ? est.marcadas.delete(id) : est.marcadas.add(id)
        pintarTabla()
        return pintarSeleccion()
      }
      return abrirEditar(fila.dataset.fila)
    }
  })
  caja.addEventListener('toggle', (e) => {
    if (e.target.classList?.contains('tds-mas-filtros')) est.masAbierto = e.target.open
    if (e.target.matches?.('[data-tds-sets]')) est.setsAbierto = e.target.open
  }, true)
  caja.addEventListener('input', (e) => {
    if (e.target.matches('[data-tds-q]')) {
      const f = { ...est.filtros }
      const q = e.target.value.trim()
      if (q) f.q = q
      else delete f.q
      return cambiar(f, { ya: false })
    }
    if (e.target.matches('[data-tds-buscaset]')) {
      const pos = e.target.selectionStart
      pintarFiltros()
      const nuevo = $('[data-tds-buscaset]')
      nuevo.focus()
      nuevo.setSelectionRange(pos, pos)
      return
    }
    if (e.target.matches('[data-rango]')) return rango(e.target.dataset.rango, e.target.value)
  })
  // Intro en un campo de la rejilla lo guarda (el `change` llega al salir).
  caja.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-en-linea]')) e.target.blur()
    // Un SKU y un Intro (lo que manda un lector de códigos): esa línea.
    if (e.key === 'Enter' && e.target.matches('[data-tds-q]') && pareceSku(e.target.value)) {
      e.preventDefault()
      abrirPorSku(e.target.value.trim().toUpperCase())
    }
  })
  caja.addEventListener('change', (e) => {
    if (e.target.matches('[data-en-linea]')) return guardarEnLinea(e.target)
    if (e.target.matches('[data-tds-orden]')) {
      est.orden = e.target.value
      guardarOrden('stock', est.orden)
      pedir()
    }
  })

  // Lo vendido (1072) cambia las unidades: la tabla se vuelve a pedir. Y lo
  // comprado (1255) entra por poner a la venta: la franja se vuelve a contar.
  document.addEventListener('pokedoc:tienda-vendida', () => {
    pedir()
    pintarPorPoner()
  })
  pintarPorPoner()
  pintarVistaBotones()
  pedir()
  cargarVistas()
  // Lo apartado que caducó vuelve a su línea (1092): si vuelve algo, se repinta.
  supabase.rpc('tienda_reservas_al_dia', {}).then(({ data }) => { if (data > 0) pedir() }, () => {})
}
