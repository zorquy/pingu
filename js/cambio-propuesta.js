// LA PROPUESTA DE CAMBIO (tandas 942 y 943; propuesta «Cambios en PokeDoc»).
//
// PINGU: «si yo tengo una carta de 70 € y quiero dos cartas de 3 € de él,
// la diferencia me la tendría que dar por Bizum… que eso ya es algo privado,
// pero si el cambio se hace efectivo, que unas cartas pasen a la colección
// del otro y viceversa». Tres cosas viven aquí:
//   · el editor: lo que das y lo que te da, copia a copia (idioma, estado y
//     versión), con el precio de hoy en su idioma y la diferencia en dinero
//     apuntada (quién paga, cuánto y cómo; PokeDoc no cobra ni comprueba);
//   · la tarjeta de una propuesta, con lo que puede hacer quien mira
//     (aceptar, cambiar algo, rechazar, anular, «Lo tengo», deshacer);
//   · «Tus cambios», la lista para Deseos y cambios.
// Entra por `import()` desde Cruces, el Mercado, el perfil y Mensajes, y
// mete su hoja (css/cambio-propuesta.css). Todo lo que escribe pasa por las
// funciones de supabase-migration-942-propuestas-cambio.sql.
import { supabase } from './supabase.js'
import { escapeHtml, avatarStyle, getInitial, profileUrl } from './app.js'
import { hojaInyectada } from './hoja.js'
import { icons } from './icons.js'
import { showToast } from './toast.js'
import { nombreDeCarta, nombreDeSet } from './catalogo-series.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { IDIOMAS, idiomaDe, precioDeFila, valorDe } from './cardmarket.js'
import { normalizeSearch } from './texto.js'
import { senasDe } from './mi-coleccion/borrador-cruce.js'
import {
  FICHERO_MIGRACION, COMOS, nombreDeComo, euros, balanceDe, dineroQueCuadra, dineroDeOferta, pagaParaRpc,
  estadoDe, estaViva, itemsParaRpc, queRecibe, textoDeRecibido, loQueEs,
  ENVIOS, envioDe, tipoDe, tituloDe, pagaElEnvio, repartirTotal, totalRedondo, enviosDe, ORDINARIO_HASTA, necesitaDireccion, faltaDireccion, vaPorCorreo, direccionCorta, lineasDeDireccion,
  sabeEnvios, enviadoDe, seguimientoDe, COMOS_CON_DATO, quienCobra, datoBonito,
  loQuePaga, sabePagos, pagadoDe, faltaComoCobrar, pasosDelTrato, cambiosDesde, respuestasRapidas, cuandoCorto, faltaPagar, faltaMandar, faltaCobro, esperaPago, fraseDeMercado, puedeAvisarProblema, MOTIVOS_DE_PROBLEMA, sabeToques, puedeRecordar, diasQuieto, miToque, DIA_MS,
} from './cambio-propuesta-puro.js'
import { confirmacionesPorId, miValoracion, valorarHtml, engancharValorar } from './cambios-hechos.js'
import { haceCuanto } from './foro-comun.js'
import { abrirAyuda, abrirDesdeBoton, franjaHtml, pasoDeAyuda, quitarFranjas, tocaPrimeraVez } from './cambio-ayuda.js'
import { senasHtml } from './senas-copia.js'
import {
  miDireccion, guardarMiDireccion, ponerEnTrato, direccionesDe, direccionHtml, elegirHtml, leerElegida, abrirFormulario, faltaLaMigracion,
  miCobro, guardarMiCobro, ponerCobroEnTrato, cobrosDe, cobroElegirHtml, leerCobro,
} from './cambio-direccion.js'

export { FICHERO_MIGRACION, estaViva }

const $ = (id) => document.getElementById(id)
const sinMigracion = (e) => ['PGRST202', 'PGRST205', '42P01', '42883'].includes(e?.code) || /Could not find|does not exist/i.test(e?.message || '')
const mensajeDe = (e) => (sinMigracion(e) ? `Las propuestas de cambio todavía no están puestas en la base (falta ${FICHERO_MIGRACION}).` : String(e?.message || 'No se ha podido.'))
const nombreDePersona = (p) => p?.display_name || p?.username || 'Alguien'
const COLUMNAS_LINEA = 'id,card_id,market,idioma,estado,variante,gradeo,cantidad,cambio'
const COLUMNAS_BUSCAR = 'id,market,set_id,local_id,name,name_es,name_en,image_path,image_scrydex,image_tcggo,tcg_sets(name,name_en,tcg_online_code,serie_id,oculto)'

// ── Los datos ──

// Tu colección entera, a trozos (Supabase corta a 1.000 filas, la 808).
async function misLineas(yo) {
  const todas = []
  for (let desde = 0; desde < 20000; desde += 1000) {
    const { data, error } = await supabase.from('user_collection').select(COLUMNAS_LINEA).eq('user_id', yo).order('created_at').range(desde, desde + 999)
    if (error) throw error
    todas.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return todas
}

async function loQueDa(userId) {
  const { data, error } = await supabase.rpc('cambio_lo_que_da', { p_user: userId })
  if (error) throw error
  return data || []
}

async function fichasDe(filas) {
  const { cartasPorClaves, claveDeCarta } = await import('./mi-coleccion/datos.js')
  const mapa = await cartasPorClaves(filas).catch(() => new Map())
  return (f) => mapa.get(claveDeCarta(f.card_id, f.market || 'WEST')) || null
}

// El precio de una copia es el de la ficha: el mínimo de Cardmarket EN SU
// IDIOMA (900), con los respaldos de siempre (`valorDe`).
async function preciosDe(ids) {
  const mapa = new Map()
  const unicos = [...new Set(ids.filter(Boolean))]
  for (let i = 0; i < unicos.length; i += 150) {
    const { data } = await supabase.from('tcg_card_prices').select('*').in('card_id', unicos.slice(i, i + 150))
    for (const p of data || []) mapa.set(p.card_id, precioDeFila(p))
  }
  return mapa
}
const valorDeCopia = (precios, f) => {
  const v = valorDe(precios.get(f.card_id) || null, f.idioma || null)
  return v == null ? null : Math.round(Number(v) * 100) / 100
}

async function perfilesDe(ids) {
  const unicos = [...new Set(ids.filter(Boolean))]
  if (!unicos.length) return new Map()
  const { data } = await supabase.from('user_profiles').select('id,username,display_name,avatar_url').in('id', unicos)
  return new Map((data || []).map((p) => [p.id, p]))
}

// ── Piezas de pintado ──

function miniHtml(carta, f, titulo = '') {
  const nombre = carta ? nombreDeCarta(carta) : f.card_id
  const escaneo = carta ? atributosDeEscaneo(cadenaDeEscaneo(carta)) : null
  return `<span class="cp-mini" title="${escapeHtml(titulo || nombre)}">${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : `<span>${escapeHtml(nombre)}</span>`}</span>`
}

// La carta con sus señas debajo (1691, Denis: «esos dos Charmander son uno Good y el otro Excellent. No dice cuál es
// cuál»): dos copias de la misma carta se ven iguales en la foto. Una que se pide no tiene copia aún: sin señas.
const conSenas = (carta, it) => `<span class="cp-con-senas">${miniHtml(carta, it)}${it.pedida && !it.linea ? '' : senasHtml(it, { idioma: false })}</span>`

const setDe = (carta) => (carta ? [nombreDeSet(carta.tcg_sets) || carta.set_id, carta.local_id].filter(Boolean).join(' · ') : '')

// El nombre de la otra persona lleva SIEMPRE a su perfil (1559, PINGU: «cuando
// clicas al nombre no te lleva a su usuario»). Dentro de un `summary` el enlace
// navega sin abrir ni cerrar el trato.
function nombreEnlace(p, texto = nombreDePersona(p)) {
  return p?.username || p?.id ? `<a class="cp-nombre" href="${escapeHtml(profileUrl(p))}">${escapeHtml(texto)}</a>` : escapeHtml(texto)
}
// «Cambio con Misty», con «Misty» enlazado.
function tituloHtml(o, yo, p) {
  const n = nombreDePersona(p)
  const t = tituloDe(o, yo, n)
  const i = t.lastIndexOf(n)
  return i < 0 ? escapeHtml(t) : `${escapeHtml(t.slice(0, i))}${nombreEnlace(p, n)}${escapeHtml(t.slice(i + n.length))}`
}

function avatarHtml(p, clase = 'mini-avatar') {
  return `<span class="${clase}" style="${avatarStyle(p)}">${p?.avatar_url ? '' : escapeHtml(getInitial(nombreDePersona(p)))}</span>`
}

// ══════════════════ EL EDITOR ══════════════════

let ed = null

function dialogo() {
  let d = $('cpDialogo')
  if (d) return d
  d = document.createElement('dialog')
  d.id = 'cpDialogo'
  d.className = 'cp-dialogo'
  d.setAttribute('aria-labelledby', 'cpTitulo')
  d.innerHTML = '<div class="cp-cab" id="cpCab"></div><div class="cp-cuerpo" id="cpCuerpo"></div>'
  document.body.appendChild(d)
  d.addEventListener('click', alPulsarEnEditor)
  d.addEventListener('input', alEscribirEnEditor)
  d.addEventListener('change', alEscribirEnEditor)
  d.addEventListener('close', () => { ed = null })
  return d
}

let siguienteClave = 1
const nuevaClave = () => `i${siguienteClave++}`

function itemDeLinea(l, mia, { libres = null } = {}) {
  const max = Math.max(1, Number(libres ?? l.cantidad) || 1)
  return { key: nuevaClave(), mia, linea: l.id, card_id: l.card_id, market: l.market || 'WEST', idioma: l.idioma, estado: l.estado, variante: l.variante, gradeo: l.gradeo || null, cantidad: 1, max, pedida: false }
}
function itemPedido(card_id, market = 'WEST', idioma = 'es', variante = 'normal') {
  return { key: nuevaClave(), mia: false, linea: null, card_id, market, idioma, estado: 'NM', variante: variante || 'normal', gradeo: null, cantidad: 1, max: 9, pedida: true }
}

// Abre el editor. `otro`: el perfil de la otra persona. `prefill`: lo que
// os cruzáis (las cartas suyas que buscas, `suyas`, y las tuyas que busca,
// `mias`: { card_id, idioma }). `anterior`: la propuesta que se cambia (sus
// cartas entran tal cual, desde tu lado). `alEnviar(id)`, al mandarla.
export async function abrirPropuesta({ sesion, otro, prefill = {}, anterior = null, alEnviar = null } = {}) {
  if (!sesion?.user?.id) {
    location.href = `/auth.html?registro=1&volver=${encodeURIComponent(location.pathname + location.search)}`
    return
  }
  hojaInyectada('css/cambio-propuesta.css')
  const d = dialogo()
  const yo = sesion.user.id
  ed = { yo, otro, anterior, alEnviar, items: [], dinero: { cantidad: 0, pagaYo: false, como: null }, nota: '', vista: 'principal', paso: 'cartas', pintado: null, cargando: true, error: null, modo: 'cambio', envio: anterior?.envio || 'correo', pct: null, modoPedido: prefill.modo || null, adjuntar: true, adjuntarCobro: true }
  pintarCabecera()
  $('cpCuerpo').innerHTML = '<div class="skeleton cp-esqueleto"></div>'
  if (!d.open) d.showModal()
  try {
    const [mias, suyas, misDoy, miDir, misCobros] = await Promise.all([misLineas(yo), loQueDa(otro.id), loQueDa(yo), miDireccion(yo), miCobro(yo)])
    ed.miDir = miDir
    ed.misCobros = misCobros
    if (!ed || ed.otro !== otro) return
    const libresMias = new Map(misDoy.map((l) => [l.id, l.libres]))
    ed.mias = mias.map((l) => ({ ...l, libres: libresMias.has(l.id) ? libresMias.get(l.id) : l.cantidad }))
    ed.suyas = suyas
    const deAntes = anterior ? (anterior.items || []) : []
    const cartaDe = await fichasDe([...mias, ...suyas, ...deAntes, ...(prefill.suyas || []), ...(prefill.mias || [])])
    const precios = await preciosDe([...mias, ...suyas, ...deAntes, ...(prefill.suyas || [])].map((f) => f.card_id))
    if (!ed || ed.otro !== otro) return
    ed.cartaDe = cartaDe
    ed.precios = precios
    ed.items = anterior ? itemsDeAnterior(anterior) : itemsDePrefill(prefill)
    if (anterior) ed.dinero = { ...dineroDeOferta(anterior, yo) }
    if (anterior?.nota) ed.nota = anterior.nota
    // El de Cardmarket de hoy, y el que se propone (1099, PINGU: «que te
    // meta los precios de Cardmarket de cada carta, pero que sean
    // editables»): en una contraoferta, el que se acordó.
    for (const it of ed.items) {
      it.precioCm = valorDeCopia(precios, it)
      if (it.precio == null) it.precio = it.precioCm
    }
    // Quien pide una venta o una compra (el Mercado) se queda con ese lado; lo
    // demás lo dicen las cartas (1549: ya no hay pestañas).
    if (ed.modoPedido === 'vendo' && ed.items.some((it) => it.mia)) ed.items = ed.items.filter((it) => it.mia)
    if (ed.modoPedido === 'compro' && ed.items.some((it) => !it.mia)) ed.items = ed.items.filter((it) => !it.mia)
    ed.modo = ed.items.length ? tipoDe(ed.items) : (ed.modoPedido || 'cambio')
  } catch (err) {
    if (ed) ed.error = mensajeDe(err)
  }
  if (!ed) return
  ed.cargando = false
  pintarEditor()
}

function itemsDePrefill(prefill) {
  const items = []
  const usadas = new Set()
  // La copia de la versión que toca primero (1047): en el cruce la Holo es la
  // Holo, y coger su Normal sería proponer otra carta.
  const version = (p, x) => !p.variante || (x.variante || 'normal') === p.variante
  for (const p of prefill.suyas || []) {
    const libre = (x) => x.card_id === p.card_id && !usadas.has(x.id) && Number(x.libres) > 0
    const l = ed.suyas.find((x) => libre(x) && version(p, x) && (!p.idioma || x.idioma === p.idioma)) ||
      ed.suyas.find((x) => libre(x) && version(p, x)) ||
      ed.suyas.find((x) => libre(x) && (!p.idioma || x.idioma === p.idioma)) ||
      ed.suyas.find(libre)
    if (l) { usadas.add(l.id); items.push(itemDeLinea(l, false, { libres: l.libres })) }
    else if (!items.some((it) => !it.mia && it.card_id === p.card_id)) items.push(itemPedido(p.card_id, p.market, p.idioma || 'es', p.variante))
  }
  for (const p of prefill.mias || []) {
    const deEsa = ed.mias.filter((x) => x.card_id === p.card_id && !usadas.has(x.id) && Number(x.libres) > 0)
    const l = deEsa.find((x) => Number(x.cambio) > 0 && version(p, x) && (!p.idioma || x.idioma === p.idioma)) || deEsa.find((x) => Number(x.cambio) > 0 && (!p.idioma || x.idioma === p.idioma)) || deEsa.find((x) => !p.idioma || x.idioma === p.idioma) || deEsa[0]
    if (l) { usadas.add(l.id); items.push(itemDeLinea(l, true, { libres: l.libres })) }
  }
  return items
}

// Una propuesta que se cambia, desde TU lado. Lo que te pedían sin línea y
// tienes, con tu copia; si no la tienes, fuera (y se dice).
function itemsDeAnterior(o) {
  const items = []
  const quitadas = []
  for (const it of o.items || []) {
    const mia = it.quien === ed.yo
    if (mia && !it.linea) {
      const l = ed.mias.find((x) => x.card_id === it.card_id && x.idioma === it.idioma) || ed.mias.find((x) => x.card_id === it.card_id)
      if (l) items.push({ ...itemDeLinea(l, true, { libres: l.libres }), cantidad: it.cantidad })
      else quitadas.push(it.card_id)
      continue
    }
    const linea = mia ? ed.mias.find((x) => x.id === it.linea) : ed.suyas.find((x) => x.id === it.linea)
    items.push({
      key: nuevaClave(), mia, linea: it.linea, card_id: it.card_id, market: it.market, idioma: it.idioma, estado: it.estado, variante: it.variante,
      gradeo: it.gradeo, cantidad: it.cantidad, max: Math.max(it.cantidad, Number(linea?.libres ?? linea?.cantidad) || it.cantidad), pedida: !it.linea,
      precio: it.precio == null ? null : Number(it.precio),
    })
  }
  if (quitadas.length) showToast(`No tienes ${quitadas.length === 1 ? 'una de las que te pedía' : `${quitadas.length} de las que te pedía`}: la he quitado.`, 'info')
  return items
}

function pintarCabecera() {
  const p = ed.otro
  $('cpCab').innerHTML = `<button type="button" class="cp-atras" id="cpAtras" data-cp="atras" aria-label="Paso anterior" hidden>${icons.chevronLeft(20)}</button>${avatarHtml(p, 'mini-avatar cp-cab-avatar')}
    <div class="cp-cab-texto"><h2 id="cpTitulo">${ed.anterior ? 'Cambiar la propuesta' : `Proponer a ${escapeHtml(nombreDePersona(p))}`}</h2>
    <p class="mc-confianza" data-confianza="${escapeHtml(p.id)}"></p></div>
    <button type="button" class="cp-ayuda" data-cp="ayuda" title="Cómo funciona un trato">${icons.helpCircle(16)}<span>Cómo funciona</span></button>
    <button type="button" class="cp-cerrar" data-cp="cerrar" aria-label="Cerrar">✕</button>`
  import('./cambios-hechos.js').then((m) => m.ponerConfianza($('cpCab'))).catch(() => {})
}

// ── Los pasos (1549, PINGU: «mejor ir eligiendo paso a paso en vez de una
// pantalla gigante… con iconos para que sea más visual»): Cartas, Precio, Pago
// (solo si hay dinero), Envío y Repasar. Qué es (cambio, venta, compra) sale de
// las cartas: ya no hay pestañas.
const NOMBRE_DE_PASO = { cartas: 'Cartas', precio: 'Precio', pago: 'Pago', envio: 'Envío', repaso: 'Repasar' }
const pasosDelEditor = () => ['cartas', 'precio', ...(ed.dinero.cantidad > 0 ? ['pago'] : []), 'envio', 'repaso']
const ICONO_DE_COMO = { bizum: 'smartphone', paypal: 'wallet', mano: 'banknote', otro: 'moreHorizontal' }
const LEMA_DE_COMO = { bizum: 'Al momento', paypal: 'Amigos y familia', mano: 'En efectivo', otro: 'Lo habláis' }
const CHAPA_DEL_MODO = { cambio: ['arrowLeftRight', 'Es un cambio'], vendo: ['tag', 'Es una venta'], compro: ['store', 'Es una compra'] }
const laOLas = (n) => (n === 1 ? 'la' : 'las')

function balanceActual() {
  return balanceDe(ed.items, ed.dinero)
}

const sumaDePrecios = (items) => Math.round(items.reduce((n, it) => n + (it.precio == null ? 0 : Number(it.precio) * (it.cantidad || 1)), 0) * 100) / 100

// En una venta o una compra el dinero ES el precio de las cartas (1099): se
// sigue de lo que diga cada una.
function dineroDelModo() {
  if (ed.modo === 'vendo') ed.dinero = { ...ed.dinero, cantidad: sumaDePrecios(ed.items.filter((it) => it.mia)), pagaYo: false }
  if (ed.modo === 'compro') ed.dinero = { ...ed.dinero, cantidad: sumaDePrecios(ed.items.filter((it) => !it.mia)), pagaYo: true }
}

// «Certificado · 7,06 €»: un envío en una línea.
const TIPO_DE_ENVIO = { normal: 'Ordinario', certificado: 'Certificado' }
const envioCorto = (e) => `${TIPO_DE_ENVIO[e.tipo]} · ${euros(e.precio)}`
// Por qué ese (1108): hasta 25 € y 500 g, carta ordinaria; si no, certificado.
const porQue = (e) => (e.tipo === 'normal' ? `vale ${euros(e.valor)}: carta ordinaria` : e.valor > ORDINARIO_HASTA ? `vale ${euros(e.valor)}, más de ${ORDINARIO_HASTA} €: ${e.nombre}` : `pesa más de 500 g: ${e.nombre}`)
// El envío del editor, calculado con lo que lleva (1108).
function enviosDelEditor() {
  return enviosDe(ed.items, { yo: ed.yo, otro: ed.otro.id, dinero: ed.dinero.cantidad })
}

// Tu dirección con la propuesta (1102): si te mandan cartas por correo, la
// guardada va adjunta (la ve solo si acepta); sin guardada, se pide después.
function adjuntarHtml(nombre) {
  if (ed.envio !== 'correo' || !ed.items.some((it) => !it.mia) || ed.miDir === undefined) return ''
  if (!ed.miDir) return `<p class="subtext cp-adjuntar-no">Cuando ${escapeHtml(nombre)} acepte, te pediremos tu dirección para que te lo mande.</p>`
  return `<label class="cp-adjuntar"><input type="checkbox" data-cp-adjuntar${ed.adjuntar ? ' checked' : ''}><span>Adjuntar mi dirección <small>${escapeHtml(direccionCorta(ed.miDir))}. ${escapeHtml(nombre)} la verá solo si acepta.</small></span></label>`
}

// Tu Bizum o PayPal con la propuesta (1107): si cobras tú por ahí, el
// guardado va adjunto (lo ve solo si acepta); sin guardado, se pide después.
function adjuntarCobroHtml(nombre) {
  const c = COMOS_CON_DATO[ed.dinero.como]
  if (!c || !(ed.dinero.cantidad > 0) || ed.dinero.pagaYo || ed.misCobros === undefined) return ''
  const dato = ed.misCobros?.[ed.dinero.como]
  if (!dato) return `<p class="subtext cp-adjuntar-no">Cuando ${escapeHtml(nombre)} acepte, te pediremos tu ${escapeHtml(c.nombre)} para que te pague.</p>`
  return `<label class="cp-adjuntar"><input type="checkbox" data-cp-adjuntar-cobro${ed.adjuntarCobro ? ' checked' : ''}><span>Adjuntar mi ${escapeHtml(c.nombre)} <small>${escapeHtml(datoBonito(ed.dinero.como, dato))}. ${escapeHtml(nombre)} lo verá solo si acepta.</small></span></label>`
}

const notaHtml = (texto) => `<p class="cp-nota-info">${icons.info(15)}<span>${escapeHtml(texto)}</span></p>`

// La barra de pasos: cada uno se toca para volver (o saltar) a él.
function progresoHtml() {
  const pasos = pasosDelEditor().filter((p) => p !== 'repaso')
  const ahora = ed.paso === 'repaso' ? pasos.length : pasos.indexOf(ed.paso)
  return `<nav class="cp-prog" aria-label="Pasos" style="--pasos:${pasos.length}">${pasos.map((p, i) => `<button type="button" data-cp-ir="${p}" class="${i <= ahora ? 'on' : ''}"${p === ed.paso ? ' aria-current="step"' : ''}><i></i><span>${NOMBRE_DE_PASO[p]}</span></button>`).join('')}</nav>`
}

function cartaEnTiraHtml(it) {
  const c = ed.cartaDe?.(it)
  const nombre = c ? nombreDeCarta(c) : it.card_id
  const precio = it.precio == null ? 'sin precio' : euros(it.precio)
  return `<li><button type="button" class="cp-tira-carta${it.pedida ? ' pedida' : ''}" data-cp-carta="${it.key}" aria-label="${escapeHtml(`${nombre}${it.cantidad > 1 ? ` (${it.cantidad})` : ''}${it.pedida ? '' : ` · ${senasDe(it)}`} · ${precio}${it.pedida ? ' · se la pides' : ''}. Tócala para cambiarla`)}">${miniHtml(c, it)}${it.cantidad > 1 ? `<em class="cp-tira-n">×${it.cantidad}</em>` : ''}${it.pedida ? '' : `<span class="cp-tira-senas" aria-hidden="true">${senasHtml(it)}</span>`}<small>${escapeHtml(it.precio == null ? 'Sin precio' : euros(it.precio))}</small></button></li>`
}

function bandejaHtml(mia) {
  const nombre = nombreDePersona(ed.otro)
  const items = ed.items.filter((it) => it.mia === mia)
  const total = sumaDePrecios(items)
  const quien = mia ? '<span class="mini-avatar cp-tu" aria-hidden="true">Tú</span>' : avatarHtml(ed.otro)
  const elegir = mia ? 'doy' : 'suyas'
  return `<section class="cp-bandeja" aria-label="${mia ? 'Le das' : 'Te da'}">
    <div class="cp-bandeja-cab">${quien}<span>${mia ? 'Le das' : 'Te da'}</span>${total ? `<b>${escapeHtml(euros(total))}</b>` : ''}</div>
    ${items.length
      ? `<ul class="cp-tira">${items.map(cartaEnTiraHtml).join('')}<li><button type="button" class="cp-tira-mas" data-cp-elegir="${elegir}" aria-label="${mia ? 'Añadir otra tuya' : `Añadir otra de ${escapeHtml(nombre)}`}">${icons.plus(22)}</button></li></ul>`
      : `<button type="button" class="cp-vacia" data-cp-elegir="${elegir}">${icons.plus(20)}<span>${mia ? 'Nada. Toca para añadir una tuya' : 'Nada. Toca para pedirle una carta'}</span></button>`}
  </section>`
}

function pasoCartas() {
  const [ico, texto] = CHAPA_DEL_MODO[ed.modo]
  return `<p class="cp-preg">¿Qué os dais?</p>
    ${bandejaHtml(false)}
    <div class="cp-cruz" aria-hidden="true"><span>${icons.arrowLeftRight(16)}</span></div>
    ${bandejaHtml(true)}
    ${ed.items.length ? `<p class="cp-es"><span class="cp-es-chapa" data-modo="${ed.modo}">${icons[ico](14)}${texto}</span></p>` : ''}
    ${ed.items.length ? '<p class="subtext cp-centro">Toca una carta para cambiar su precio o quitarla.</p>' : ''}`
}

function pasoPrecio() {
  const nombre = nombreDePersona(ed.otro)
  if (ed.modo !== 'cambio') {
    const vendo = ed.modo === 'vendo'
    const lado = ed.items.filter((it) => it.mia === vendo)
    const n = lado.reduce((a, it) => a + (it.cantidad || 1), 0)
    const cm = sumaDePrecios(lado.map((it) => ({ ...it, precio: it.precioCm })))
    const sinPrecio = lado.filter((it) => it.precio == null).length
    const redondo = totalRedondo(ed.dinero.cantidad)
    return `<p class="cp-preg">¿Por cuánto se ${laOLas(n)} ${vendo ? 'vendes' : 'compras'}?</p>
      <label class="cp-hueco"><span class="sr-only">Precio total</span><input type="number" id="cpTotal" min="0" max="100000" step="0.01" inputmode="decimal" value="${ed.dinero.cantidad ? (Number.isInteger(ed.dinero.cantidad) ? ed.dinero.cantidad : ed.dinero.cantidad.toFixed(2)) : ''}" placeholder="0"${lado.length ? '' : ' disabled'} /><span class="cp-hueco-eur">€</span>${icons.edit(18)}</label>
      <p class="cp-ref"><span>${cm ? `Cardmarket: ${escapeHtml(euros(cm))}` : 'Sin precio en Cardmarket'}</span><span>Escribe el que quieras</span></p>
      ${cm ? `<div class="cp-atajos" role="group" aria-label="Sobre Cardmarket">${[100, 90, 80].map((p) => `<button type="button" data-cp-pct="${p}" aria-pressed="${ed.pct === p}"><b>${escapeHtml(euros(Math.round(cm * p) / 100))}</b><small>${p} %</small></button>`).join('')}</div>` : ''}
      ${lado.length && Math.abs(redondo - ed.dinero.cantidad) >= 0.005 ? `<button type="button" class="cp-chip cp-redondear" data-cp-redondear>Redondear a ${escapeHtml(euros(redondo))}</button>` : ''}
      ${lado.length > 1 ? `<ul class="cp-porcarta">${lado.map((it) => { const c = ed.cartaDe?.(it); return `<li><button type="button" data-cp-carta="${it.key}">${miniHtml(c, it)}<span>${escapeHtml(c ? nombreDeCarta(c) : it.card_id)}${it.cantidad > 1 ? ` ×${it.cantidad}` : ''}</span>${it.pedida ? '' : senasHtml(it)}<em>${escapeHtml(it.precio == null ? 'sin precio' : euros(it.precio))}</em>${icons.edit(15)}</button></li>` }).join('')}</ul>` : ''}
      ${sinPrecio ? notaHtml(`${sinPrecio === 1 ? 'Una carta no tiene precio' : `${sinPrecio} cartas no tienen precio`}: escribe el tuyo.`) : ''}
      ${!ed.items.some((it) => it.mia !== vendo) && vendo && !ed.anterior ? notaHtml(`${nombre} no da nada de tu lista: le ofreces las cartas a cambio de dinero.`) : ''}`
  }
  // Un cambio: ¿cuadra? Con lo que vale cada lado y quién pone la diferencia.
  const solo = balanceDe(ed.items, {})
  const dif = Math.round((solo.das - solo.recibes) * 100) / 100
  const frase = Math.abs(dif) < 0.5 ? 'Valen lo mismo' : dif > 0 ? `Tus cartas valen <b>${escapeHtml(euros(dif))}</b> más` : `Las suyas valen <b>${escapeHtml(euros(-dif))}</b> más`
  const sugerido = dineroQueCuadra(ed.items)
  const paga = ed.dinero.cantidad > 0 ? (ed.dinero.pagaYo ? 'yo' : 'otro') : (ed.pagaElegido || 'nadie')
  const plato = (mia) => {
    const items = ed.items.filter((it) => it.mia === mia)
    return `<div class="cp-plato${(mia ? dif > 0.5 : dif < -0.5) ? ' pesa' : ''}"><small>${mia ? 'Le das' : 'Te da'}</small><span class="cp-plato-cartas">${items.slice(0, 3).map((it) => conSenas(ed.cartaDe?.(it), it)).join('')}${items.length > 3 ? `<em>+${items.length - 3}</em>` : ''}</span><b>${escapeHtml(euros(sumaDePrecios(items)))}</b></div>`
  }
  const opc = (id, ico, titulo, lema) => `<div class="cp-opc${paga === id ? ' on' : ''}"><button type="button" data-cp-paga="${id}" aria-pressed="${paga === id}"><span class="cp-opc-ico">${icons[ico](20)}</span><span class="cp-opc-txt"><b>${escapeHtml(titulo)}</b>${lema ? `<small>${escapeHtml(lema)}</small>` : ''}</span></button>${paga === id && id !== 'nadie' ? `<label class="cp-opc-hueco"><span class="sr-only">Cuánto</span><input type="number" id="cpDinero" min="0" max="100000" step="0.01" inputmode="decimal" value="${ed.dinero.cantidad ? (Number.isInteger(ed.dinero.cantidad) ? ed.dinero.cantidad : ed.dinero.cantidad.toFixed(2)) : ''}" placeholder="0" /> €</label>` : ''}</div>`
  const otro = opc('otro', 'coins', `Que ${nombre} te pague`, sugerido.cantidad > 0 && !sugerido.pagaYo ? `La diferencia: ${euros(sugerido.cantidad)}` : '')
  const yo = opc('yo', 'coins', 'Le pagas tú', sugerido.cantidad > 0 && sugerido.pagaYo ? `La diferencia: ${euros(sugerido.cantidad)}` : '')
  const nadie = opc('nadie', 'checkCircle', 'Así está bien', 'Sin dinero')
  return `<p class="cp-preg">¿Cuadra el cambio?</p>
    <div class="cp-platos">${plato(false)}${plato(true)}</div>
    <p class="cp-frase">${frase}</p>
    <div class="cp-opcs" role="group" aria-label="Quién pone dinero">${dif > 0.5 ? otro + nadie + yo : dif < -0.5 ? yo + nadie + otro : nadie + otro + yo}</div>
    ${solo.sinPrecio ? notaHtml(`${solo.sinPrecio === 1 ? 'Una carta no tiene precio' : `${solo.sinPrecio} cartas no tienen precio`}: no cuentan en la cuenta. Tócala en Cartas para ponérselo.`) : ''}`
}

function pasoPago() {
  const nombre = nombreDePersona(ed.otro)
  const cuanto = euros(ed.dinero.cantidad)
  return `<p class="cp-preg">${ed.dinero.pagaYo ? `¿Cómo le pagas los ${escapeHtml(cuanto)}?` : `¿Cómo te paga los ${escapeHtml(cuanto)}?`}</p>
    <div class="cp-losas" role="group" aria-label="${ed.dinero.pagaYo ? 'Cómo le pagas' : 'Cómo te paga'}">${COMOS.map((c) => `<button type="button" class="cp-losa" data-cp-como="${c.id}" aria-pressed="${ed.dinero.como === c.id}"><span class="cp-losa-ico">${icons[ICONO_DE_COMO[c.id]](26)}</span><b>${escapeHtml(c.nombre)}</b><small>${LEMA_DE_COMO[c.id]}</small></button>`).join('')}</div>
    ${adjuntarCobroHtml(nombre)}
    ${notaHtml('PokeDoc no toca el dinero: os lo pagáis vosotros. Si no lo tienes claro, sáltalo y lo habláis.')}`
}

function pasoEnvio() {
  const nombre = nombreDePersona(ed.otro)
  const envios = enviosDelEditor()
  const mio = envios.find((e) => e.quien === ed.yo)
  const suyo = envios.find((e) => e.quien !== ed.yo)
  const n = ed.items.filter((it) => it.mia === (ed.modo === 'vendo')).reduce((a, it) => a + (it.cantidad || 1), 0)
  const preg = ed.modo === 'vendo' ? `¿Cómo se ${laOLas(n)} das?` : ed.modo === 'compro' ? `¿Cómo te ${laOLas(n)} da?` : '¿Cómo os lo dais?'
  const correo = ed.modo === 'vendo' && mio ? `${envioCorto(mio)} · lo paga ${nombre}`
    : ed.modo === 'compro' && suyo ? `${envioCorto(suyo)} · lo pagas tú`
      : envios.length ? `${mio ? `Tú mandas ${envioCorto(mio).toLowerCase()}` : ''}${mio && suyo ? ' · ' : ''}${suyo ? `${nombre} te manda ${envioCorto(suyo).toLowerCase()}` : ''}` : 'Ordinario o certificado, según lo que vale'
  const elegido = ed.modo === 'vendo' ? mio : ed.modo === 'compro' ? suyo : null
  const losa = (id, ico, titulo, lema) => `<button type="button" class="cp-losa cp-losa-ancha" data-cp-envio="${id}" aria-pressed="${ed.envio === id}"><span class="cp-losa-ico">${icons[ico](24)}</span><span class="cp-losa-txt"><b>${titulo}</b><small>${escapeHtml(lema)}</small></span></button>`
  return `<p class="cp-preg">${preg}</p>
    <div class="cp-losas" role="group" aria-label="Cómo os lo dais">${losa('correo', 'mail', 'Por correo', correo)}${losa('mano', 'mapPin', 'En mano', 'Quedáis en persona')}</div>
    ${ed.envio === 'correo' ? notaHtml(elegido ? `Va ${TIPO_DE_ENVIO[elegido.tipo].toLowerCase()} porque ${porQue(elegido)}. Hasta ${ORDINARIO_HASTA} €, ordinario; si no, certificado.` : envios.length ? `Cada uno paga lo que manda. Hasta ${ORDINARIO_HASTA} €, carta ordinaria; si no, certificado.` : `Hasta ${ORDINARIO_HASTA} €, carta ordinaria; si no, certificado. Sale solo con lo que mandéis.`) : ''}
    ${adjuntarHtml(nombre)}`
}

// Lo que se lleva cada uno, para el repaso: sus cartas y, si paga, el dinero.
function ladoDelRecibo(mia) {
  const items = ed.items.filter((it) => it.mia === mia)
  const dinero = ed.dinero.cantidad > 0 && ed.dinero.pagaYo === mia ? euros(ed.dinero.cantidad) : ''
  return `<div class="cp-recibo-lado"><small>${mia ? 'Le das' : 'Te da'}</small>${items.length ? `<span class="cp-plato-cartas">${items.slice(0, 3).map((it) => conSenas(ed.cartaDe?.(it), it)).join('')}${items.length > 3 ? `<em>+${items.length - 3}</em>` : ''}</span>` : ''}${dinero ? `<b>${items.length ? '+ ' : ''}${escapeHtml(dinero)}</b>` : ''}${!items.length && !dinero ? '<span class="subtext">Nada</span>' : ''}</div>`
}

function pasoRepaso() {
  const env = ed.envio === 'mano' ? null : (ed.modo === 'vendo' ? enviosDelEditor().find((e) => e.quien === ed.yo) : ed.modo === 'compro' ? enviosDelEditor().find((e) => e.quien !== ed.yo) : null)
  const linea = (paso, ico, titulo, valor) => `<li class="cp-recibo-linea">${icons[ico](17)}<span>${titulo}</span><b>${escapeHtml(valor)}</b><button type="button" class="link-btn" data-cp-ir="${paso}">Cambiar</button></li>`
  const n = ed.items.reduce((a, it) => a + (it.cantidad || 1), 0)
  const dinero = ed.modo === 'cambio'
    ? (ed.dinero.cantidad > 0 ? `${ed.dinero.pagaYo ? 'Le pagas' : 'Te paga'} ${euros(ed.dinero.cantidad)}` : 'Sin dinero')
    : euros(ed.dinero.cantidad)
  return `<p class="cp-preg">Repasa y envía</p>
    <div class="cp-recibo">
      <div class="cp-recibo-cartas">${ladoDelRecibo(false)}<span class="cp-recibo-fl" aria-hidden="true">${icons.arrowLeftRight(18)}</span>${ladoDelRecibo(true)}</div>
      <ul class="cp-recibo-lineas">
        ${linea('cartas', 'cards', 'Cartas', `${n} ${n === 1 ? 'carta' : 'cartas'}`)}
        ${linea('precio', 'tag', ed.modo === 'cambio' ? 'Dinero' : 'Precio', dinero)}
        ${ed.dinero.cantidad > 0 ? linea('pago', ICONO_DE_COMO[ed.dinero.como] || 'coins', 'Pago', ed.dinero.como ? nombreDeComo(ed.dinero.como) : 'Lo habláis') : ''}
        ${linea('envio', ed.envio === 'mano' ? 'mapPin' : 'mail', 'Envío', ed.envio === 'mano' ? 'En mano' : env ? envioCorto(env) : 'Por correo')}
      </ul>
    </div>
    <label class="cp-nota-campo"><span class="sr-only">Mensaje (opcional)</span><textarea id="cpNota" maxlength="500" rows="2" placeholder="Añade un mensaje (si quieres)">${escapeHtml(ed.nota || '')}</textarea></label>`
}

// El botón de abajo: «Siguiente» en cada paso y lo que mandas en el último.
function textoDeEnviar() {
  if (ed.modo === 'cambio') return ed.anterior ? 'Mandar la contraoferta' : 'Enviar propuesta'
  const lote = ed.envio === 'correo' ? enviosDelEditor()[0] : null
  const conEnvio = lote ? ` + ${euros(lote.precio)} de envío` : ed.envio === 'correo' ? ' + envío' : ''
  if (ed.anterior) return `Mandar la contraoferta · ${euros(ed.dinero.cantidad)}${conEnvio}`
  return ed.modo === 'vendo' ? `Ofrecer por ${euros(ed.dinero.cantidad)}${conEnvio}` : `Proponer la compra por ${euros(ed.dinero.cantidad)}${conEnvio}`
}

function pintarEditor() {
  if (!ed) return
  clearTimeout(esperaRepintar)
  if (ed.error) {
    $('cpCuerpo').innerHTML = `<p class="empty-state">${escapeHtml(ed.error)}</p>`
    return
  }
  if (ed.vista === 'carta') return pintarCarta()
  if (ed.vista !== 'principal') return pintarSelector()
  const antes = ed.modo
  ed.modo = ed.items.length ? tipoDe(ed.items) : (antes || 'cambio')
  // De venta o compra a cambio, el dinero era el precio de las cartas: fuera.
  if (ed.modo === 'cambio' && antes && antes !== 'cambio') { ed.dinero = { cantidad: 0, pagaYo: false, como: ed.dinero.como }; ed.pagaElegido = null }
  dineroDelModo()
  const pasos = pasosDelEditor()
  if (!pasos.includes(ed.paso)) ed.paso = ed.paso === 'pago' ? 'envio' : 'cartas'
  // El paso cambia dentro de `cpPaso`; el pie es SIEMPRE el mismo botón, para
  // que un campo que se repinta al salir no se coma el toque en «Siguiente».
  if (!$('cpPaso')) $('cpCuerpo').innerHTML = '<div class="cp-paso-caja" id="cpPaso"></div><div class="cp-pie cp-pie-pasos"><p class="cp-error" id="cpError" role="alert"></p><button type="button" class="btn-primary cp-sig"></button></div>'
  const nuevo = ed.pintado !== ed.paso
  ed.pintado = ed.paso
  $('cpPaso').innerHTML = `${progresoHtml()}${{ cartas: pasoCartas, precio: pasoPrecio, pago: pasoPago, envio: pasoEnvio, repaso: pasoRepaso }[ed.paso]()}`
  const boton = $('cpCuerpo').querySelector('.cp-sig')
  const ultimo = ed.paso === 'repaso'
  boton.id = ultimo ? 'cpEnviar' : 'cpSiguiente'
  boton.dataset.cp = ultimo ? 'enviar' : 'siguiente'
  boton.innerHTML = ultimo ? escapeHtml(textoDeEnviar()) : `${ed.paso === 'envio' ? 'Repasar' : 'Siguiente'}${icons.arrowRight(16)}`
  boton.disabled = false
  const atras = $('cpAtras')
  if (atras) atras.hidden = ed.paso === 'cartas'
  if (nuevo) {
    $('cpError').textContent = ''
    $('cpCuerpo').scrollTop = 0
  }
}

function irAlPaso(paso, { comprobar = false } = {}) {
  const pasos = pasosDelEditor()
  const err = $('cpError')
  if (comprobar && ed.paso === 'cartas' && !ed.items.length) { if (err) err.textContent = 'Añade al menos una carta.'; return }
  if (comprobar && ed.paso === 'precio' && ed.modo !== 'cambio' && !(ed.dinero.cantidad > 0)) { if (err) err.textContent = 'Pon un precio.'; return }
  if (pasos.includes(paso)) ed.paso = paso
  pintarEditor()
}
const pasoDeAl = (salto) => { const pasos = pasosDelEditor(); return pasos[Math.max(0, Math.min(pasos.length - 1, pasos.indexOf(ed.paso) + salto))] }

// Una carta del trato, tocada (1549): su precio, cuántas y quitarla.
function pintarCarta() {
  const it = ed.items.find((x) => x.key === ed.cartaKey)
  if (!it) { ed.vista = 'principal'; return pintarEditor() }
  const c = ed.cartaDe?.(it)
  const nombre = c ? nombreDeCarta(c) : it.card_id
  const idiomas = it.pedida
    ? `<label class="cp-carta-idioma"><span>Idioma que le pides</span><select class="cp-idioma" data-cp-idioma="${it.key}">${IDIOMAS.filter((i) => (i.id !== 'ja' || it.market === 'JP') && (i.id !== 'nl' || it.idioma === 'nl')).map((i) => `<option value="${i.id}"${i.id === it.idioma ? ' selected' : ''}>${escapeHtml(i.nombre)}</option>`).join('')}</select></label>`
    : ''
  $('cpCuerpo').innerHTML = `<div class="cp-sel-cab"><button type="button" class="link-btn" data-cp="volver">‹ Volver</button><h3>${it.mia ? 'Le das' : it.pedida ? 'Se la pides' : 'Te da'}</h3></div>
    <div class="cp-carta-hoja" data-cp-item="${it.key}">
      ${miniHtml(c, it)}
      <div class="cp-carta-datos">
        <b>${escapeHtml(nombre)}</b>
        <small>${escapeHtml(setDe(c))}</small>
        ${it.pedida ? idiomas : `<small>${senasHtml(it)}</small>`}
        <label class="cp-hueco cp-hueco-chico"><span class="sr-only">Precio de ${escapeHtml(nombre)}${it.cantidad > 1 ? ' (cada una)' : ''}</span><input type="number" min="0" max="100000" step="0.01" inputmode="decimal" data-cp-precio="${it.key}" value="${it.precio == null ? '' : it.precio}" placeholder="—" /><span class="cp-hueco-eur">€</span>${icons.edit(16)}</label>
        <p class="cp-ref"><span>${it.precioCm == null ? 'Sin precio en Cardmarket' : `Cardmarket hoy: ${escapeHtml(euros(it.precioCm))}`}</span>${it.cantidad > 1 ? '<span>cada una</span>' : ''}</p>
        ${it.max > 1 ? `<span class="cp-paso"><button type="button" data-cp-menos="${it.key}" aria-label="Una menos"${it.cantidad <= 1 ? ' disabled' : ''}>−</button><span>${it.cantidad}</span><button type="button" data-cp-mas="${it.key}" aria-label="Una más"${it.cantidad >= it.max ? ' disabled' : ''}>+</button></span>` : ''}
      </div>
    </div>
    <button type="button" class="cp-quitar-trato" data-cp-quitar="${it.key}">${icons.trash(16)}Quitar del trato</button>
    <div class="cp-pie"><button type="button" class="btn-primary" data-cp="volver">Listo</button></div>`
}

// ── Elegir cartas: una vista dentro de la misma hoja ──

function opcionesDe(vista) {
  const yaEstan = new Set(ed.items.filter((it) => it.linea).map((it) => it.linea))
  if (vista === 'doy') return ed.mias.filter((l) => Number(l.cambio) > 0).map((l) => ({ l, ya: yaEstan.has(l.id), libres: Number(l.libres) }))
  if (vista === 'mias') return ed.mias.map((l) => ({ l, ya: yaEstan.has(l.id), libres: Number(l.libres) }))
  if (vista === 'suyas') return ed.suyas.map((l) => ({ l, ya: yaEstan.has(l.id), libres: Number(l.libres) }))
  return []
}

function pintarSelector() {
  const titulo = { doy: 'De las que das', mias: 'De tu colección', suyas: `De las que da ${nombreDePersona(ed.otro)}`, pedir: 'Pedirle otra carta' }[ed.vista]
  const pedir = ed.vista === 'pedir'
  // Las dos fuentes de cada lado en un interruptor (1549): un solo «+» por lado.
  const pareja = ['doy', 'mias'].includes(ed.vista) ? [['doy', 'Las que doy'], ['mias', 'Toda mi colección']] : [['suyas', 'Las que da'], ['pedir', 'Pedirle otra']]
  $('cpCuerpo').innerHTML = `
    <div class="cp-sel-cab"><button type="button" class="link-btn" data-cp="volver">‹ Volver</button><h3 class="sr-only">${escapeHtml(titulo)}</h3>
      <div class="cp-sel-seg" role="group" aria-label="De dónde">${pareja.map(([v, t]) => `<button type="button" data-cp-elegir="${v}" aria-pressed="${ed.vista === v}">${t}</button>`).join('')}</div></div>
    <label class="sr-only" for="cpBuscar">Buscar</label>
    <input type="search" enterkeyhint="search" id="cpBuscar" class="cp-buscar" placeholder="${pedir ? 'Busca la carta: Charizard, Iono, 151/165…' : 'Busca por nombre o expansión'}" autocomplete="off" value="${escapeHtml(ed.buscar || '')}" />
    ${pedir ? '<p class="subtext">Una que no tiene en «doy»: se la pides y él dice si la tiene.</p>' : ''}
    <ul class="cp-opciones" id="cpOpciones"></ul>
    ${pedir ? '' : '<div class="cp-pie"><button type="button" class="btn-primary" data-cp="anadir" id="cpAnadir" disabled>Añadir</button></div>'}`
  pintarOpciones()
  $('cpBuscar')?.focus()
}

function opcionHtml({ l, ya, libres }, marcada) {
  const c = ed.cartaDe?.(l)
  const nombre = c ? nombreDeCarta(c) : l.card_id
  const precio = valorDeCopia(ed.precios, l)
  const sin = libres <= 0
  return `<li><button type="button" class="cp-opcion${marcada || ya ? ' marcada' : ''}" data-cp-opcion="${escapeHtml(l.id)}"${ya || sin ? ' disabled' : ''} aria-pressed="${Boolean(marcada || ya)}">
      <span class="cp-check" aria-hidden="true">${marcada || ya ? '✓' : ''}</span>
      ${miniHtml(c, l)}
      <span class="cp-item-txt"><b>${escapeHtml(nombre)}</b><small>${escapeHtml(setDe(c))}</small><small>${senasHtml(l)}${ya ? ' · ya está' : sin ? ' · reservada en otro cambio' : libres > 1 ? ` · ${libres} libres` : ''}</small></span>
      <b class="cp-precio">${precio == null ? '' : escapeHtml(euros(precio))}</b>
    </button></li>`
}

let turnoPedir = 0
async function pintarOpciones() {
  const caja = $('cpOpciones')
  if (!caja || !ed) return
  const q = normalizeSearch(ed.buscar || '').trim()
  if (ed.vista === 'pedir') {
    if (q.length < 2) { caja.innerHTML = '<li class="cp-vacio">Escribe al menos dos letras.</li>'; return }
    const mio = ++turnoPedir
    caja.innerHTML = '<li class="skeleton cp-esqueleto-fila"></li>'
    try {
      const { buscarComoEnCartas } = await import('./buscar-cartas.js')
      const { lista } = await buscarComoEnCartas(ed.buscar, 40, { columnas: COLUMNAS_BUSCAR, market: 'WEST', sets: [] })
      if (mio !== turnoPedir || !ed) return
      ed.resultados = lista
      caja.innerHTML = lista.length
        ? lista.map((c) => `<li><button type="button" class="cp-opcion" data-cp-pedir="${escapeHtml(c.id)}">${miniHtml(c, { card_id: c.id })}<span class="cp-item-txt"><b>${escapeHtml(nombreDeCarta(c))}</b><small>${escapeHtml(setDe(c))}</small></span><span class="cp-mas" aria-hidden="true">+</span></button></li>`).join('')
        : '<li class="cp-vacio">No encuentro ninguna carta así.</li>'
    } catch (err) {
      if (mio === turnoPedir) caja.innerHTML = `<li class="cp-vacio">${escapeHtml(mensajeDe(err))}</li>`
    }
    return
  }
  const cartaDe = ed.cartaDe || (() => null)
  const todas = opcionesDe(ed.vista)
  const vistas = todas.filter(({ l }) => {
    if (!q) return true
    const c = cartaDe(l)
    return normalizeSearch([c ? nombreDeCarta(c) : l.card_id, c ? nombreDeSet(c.tcg_sets) || c.set_id : '', c?.local_id || ''].join(' ')).includes(q)
  })
  caja.innerHTML = vistas.slice(0, 200).map((o) => opcionHtml(o, ed.marcadas?.has(o.l.id))).join('') ||
    `<li class="cp-vacio">${todas.length ? 'Ninguna con eso.' : ed.vista === 'suyas' ? `${escapeHtml(nombreDePersona(ed.otro))} no da ninguna ahora mismo. Puedes pedirle una.` : ed.vista === 'doy' ? 'No das ninguna. Elige de tu colección.' : 'Tu colección está vacía.'}</li>`
  const boton = $('cpAnadir')
  if (boton) {
    const n = ed.marcadas?.size || 0
    boton.disabled = !n
    boton.textContent = n ? `Añadir ${n}` : 'Añadir'
  }
}

function abrirSelector(vista) {
  ed.vista = vista
  ed.buscar = ''
  ed.marcadas = new Set()
  pintarEditor()
}

function anadirMarcadas() {
  const mia = ed.vista !== 'suyas'
  const lista = mia ? ed.mias : ed.suyas
  for (const id of ed.marcadas || []) {
    const l = lista.find((x) => x.id === id)
    if (!l) continue
    const it = itemDeLinea(l, mia, { libres: l.libres })
    it.precio = it.precioCm = valorDeCopia(ed.precios, it)
    ed.items.push(it)
  }
  ed.vista = 'principal'
  pintarEditor()
}

async function anadirPedida(cardId) {
  const c = (ed.resultados || []).find((x) => x.id === cardId)
  if (!c) return
  const it = itemPedido(c.id, c.market || 'WEST', 'es')
  // Su ficha y su precio, que no estaban en memoria.
  const antes = ed.cartaDe
  ed.cartaDe = (f) => (f.card_id === c.id && (f.market || 'WEST') === (c.market || 'WEST') ? c : antes(f))
  const precios = await preciosDe([c.id]).catch(() => new Map())
  for (const [k, v] of precios) ed.precios.set(k, v)
  it.precio = it.precioCm = valorDeCopia(ed.precios, it)
  ed.items.push(it)
  ed.vista = 'principal'
  pintarEditor()
}

async function enviar() {
  const err = $('cpError')
  if (!ed.items.length) { err.textContent = 'Añade al menos una carta.'; return }
  if (ed.dinero.cantidad > 0 && !(ed.dinero.cantidad <= 100000)) { err.textContent = 'Esa cantidad no puede ser.'; return }
  if (ed.modo !== 'cambio' && !(ed.dinero.cantidad > 0)) { err.textContent = 'Pon un precio.'; return }
  const boton = $('cpEnviar')
  const textoAntes = boton.textContent
  boton.disabled = true
  boton.textContent = 'Enviando…'
  const { data, error } = await supabase.rpc('cambio_proponer', {
    p_para: ed.otro.id,
    p_items: itemsParaRpc(ed.items),
    p_dinero: Number(ed.dinero.cantidad) || 0,
    p_paga: pagaParaRpc(ed.dinero),
    p_como: Number(ed.dinero.cantidad) > 0 ? ed.dinero.como || null : null,
    p_nota: (ed.nota || '').trim() || null,
    p_anterior: ed.anterior?.id || null,
  })
  if (error) {
    boton.disabled = false
    boton.textContent = textoAntes
    err.textContent = mensajeDe(error)
    return
  }
  // El envío va aparte (1099): sin la migración, la propuesta sale igual
  // (en mano a efectos de la base) y se dice.
  const env = await supabase.rpc('cambio_envio_poner', { p_oferta: data, p_envio: ed.envio })
  if (env.error) {
    console.warn('cambio_envio_poner', env.error.message || env.error)
    if (ed.envio === 'correo') showToast(sinMigracion(env.error) ? 'El envío no se ha podido apuntar todavía (falta la migración 1099): decidlo por mensaje.' : `El envío no se ha apuntado: ${env.error.message || ''}`, 'info')
  } else if (ed.envio === 'correo' && ed.adjuntar && ed.miDir && ed.items.some((it) => !it.mia)) {
    const errDir = await ponerEnTrato(data, ed.miDir)
    if (errDir && !faltaLaMigracion(errDir)) console.warn('cambio_direccion_poner', errDir.message || errDir)
  }
  // Tu Bizum o PayPal, si cobras tú (1107).
  const como = ed.dinero.como
  if (COMOS_CON_DATO[como] && ed.dinero.cantidad > 0 && !ed.dinero.pagaYo && ed.adjuntarCobro && ed.misCobros?.[como]) {
    const errCobro = await ponerCobroEnTrato(data, ed.misCobros[como])
    if (errCobro && !faltaLaMigracion(errCobro)) console.warn('cambio_cobro_poner', errCobro.message || errCobro)
  }
  const otro = ed.otro
  const alEnviar = ed.alEnviar
  $('cpDialogo').close()
  showToast(`Propuesta enviada a ${nombreDePersona(otro)}. La tenéis en vuestra conversación.`, 'success', {
    accion: alEnviar ? null : { texto: 'Ver', alPulsar: () => { location.href = `/mensajes.html?with=${encodeURIComponent(otro.id)}` } },
  })
  alEnviar?.(data)
}

function alPulsarEnEditor(e) {
  const d = $('cpDialogo')
  if (e.target === d) return d.close()
  if (!ed) return
  const t = e.target.closest('[data-cp], [data-cp-elegir], [data-cp-quitar], [data-cp-menos], [data-cp-mas], [data-cp-paga], [data-cp-como], [data-cp-opcion], [data-cp-pedir], [data-cp-pct], [data-cp-envio], [data-cp-adjuntar], [data-cp-adjuntar-cobro], [data-cp-redondear], [data-cp-ir], [data-cp-carta]')
  if (!t) return
  const ds = t.dataset
  if (ds.cp === 'cerrar') return d.close()
  // «Cómo funciona» (1238): los pasos de lo que estás preparando.
  if (ds.cp === 'ayuda') return void abrirAyuda({ tipo: ed.modo || tipoDe(ed.items), correo: ed.envio === 'correo' ? null : false, propones: true, nombre: nombreDePersona(ed.otro) })
  if (ds.cp === 'enviar') return void enviar()
  if (ds.cp === 'volver') { ed.vista = 'principal'; return pintarEditor() }
  if (ds.cp === 'siguiente') return irAlPaso(pasoDeAl(1), { comprobar: true })
  if (ds.cp === 'atras') { if (ed.vista !== 'principal') { ed.vista = 'principal'; return pintarEditor() } return irAlPaso(pasoDeAl(-1)) }
  if (ds.cpIr) { ed.vista = 'principal'; return irAlPaso(ds.cpIr) }
  if (ds.cpCarta) { ed.vista = 'carta'; ed.cartaKey = ds.cpCarta; return pintarEditor() }
  if (ds.cp === 'anadir') return anadirMarcadas()
  if (ds.cp === 'sugerir') {
    const s = dineroQueCuadra(ed.items)
    ed.dinero = { ...ed.dinero, cantidad: s.cantidad, pagaYo: s.pagaYo }
    return pintarEditor()
  }
  if (ds.cpElegir) return abrirSelector(ds.cpElegir)
  if (ds.cpQuitar) { ed.items = ed.items.filter((it) => it.key !== ds.cpQuitar); ed.vista = 'principal'; return pintarEditor() }
  const paso = ds.cpMenos || ds.cpMas
  if (paso) {
    const it = ed.items.find((x) => x.key === paso)
    if (it) it.cantidad = Math.max(1, Math.min(it.max, it.cantidad + (ds.cpMas ? 1 : -1)))
    return pintarEditor()
  }
  if (ds.cpPaga) {
    ed.pagaElegido = ds.cpPaga
    if (ds.cpPaga === 'nadie') ed.dinero = { cantidad: 0, pagaYo: false, como: null }
    else {
      const s = dineroQueCuadra(ed.items)
      const pagaYo = ds.cpPaga === 'yo'
      ed.dinero = { ...ed.dinero, pagaYo, cantidad: ed.dinero.cantidad || (s.pagaYo === pagaYo ? s.cantidad : 0) }
    }
    return pintarEditor()
  }
  if (ds.cpComo) { ed.dinero.como = ed.dinero.como === ds.cpComo ? null : ds.cpComo; return pintarEditor() }
  if (ds.cpPct) {
    ed.pct = Number(ds.cpPct)
    for (const it of ed.items) if (it.mia === (ed.modo === 'vendo') && it.precioCm != null) it.precio = Math.round(it.precioCm * ed.pct) / 100
    return pintarEditor()
  }
  if (ds.cpEnvio) { ed.envio = ds.cpEnvio; return pintarEditor() }
  if ('cpRedondear' in ds) return ponerTotal(totalRedondo(ed.dinero.cantidad))
  if ('cpAdjuntar' in ds) { ed.adjuntar = t.checked; return }
  if ('cpAdjuntarCobro' in ds) { ed.adjuntarCobro = t.checked; return }
  if (ds.cpOpcion) {
    if (!ed.marcadas) ed.marcadas = new Set()
    if (ed.marcadas.has(ds.cpOpcion)) ed.marcadas.delete(ds.cpOpcion)
    else ed.marcadas.add(ds.cpOpcion)
    return void pintarOpciones()
  }
  if (ds.cpPedir) return void anadirPedida(ds.cpPedir)
}

// Repartir un total entre las cartas del lado que se vende o se compra.
function ponerTotal(total, { pintar = true } = {}) {
  clearTimeout(esperaRepintar)
  const lado = ed.items.filter((it) => it.mia === (ed.modo === 'vendo'))
  repartirTotal(lado, total).forEach((p, i) => { lado[i].precio = p })
  ed.pct = null
  if (pintar) pintarEditor()
  else dineroDelModo()
}

let esperaBuscar = null
// Un campo de precio se apunta a cada tecla y se repinta un rato DESPUÉS de
// salir (1549): repintar al salir cambiaba el botón que se estaba tocando
// («Listo», «Siguiente», un atajo) y el toque se perdía. Si ya escribes en
// otro campo, no se repinta: le quitaría el foco.
let esperaRepintar = null
function repintarLuego() {
  clearTimeout(esperaRepintar)
  esperaRepintar = setTimeout(() => {
    const foco = document.activeElement
    if (!ed || (foco?.closest?.('#cpDialogo') && /^(INPUT|TEXTAREA|SELECT)$/.test(foco.tagName))) return
    pintarEditor()
  }, 350)
}
function alEscribirEnEditor(e) {
  if (!ed) return
  const t = e.target
  if (t.id === 'cpNota') { ed.nota = t.value; return }
  if (t.id === 'cpDinero') {
    ed.dinero.cantidad = Math.max(0, Math.round((Number(String(t.value).replace(',', '.')) || 0) * 100) / 100)
    if (e.type === 'change') repintarLuego()
    return
  }
  if (t.id === 'cpBuscar') {
    ed.buscar = t.value
    clearTimeout(esperaBuscar)
    esperaBuscar = setTimeout(() => void pintarOpciones(), ed.vista === 'pedir' ? 300 : 120)
    return
  }
  // El total de una venta o compra (1106): se reparte entre sus cartas.
  if (t.id === 'cpTotal') {
    // A cada tecla se apunta (un «Siguiente» sin salir del campo lo lleva); al salir, se repinta.
    ponerTotal(Number(String(t.value).replace(',', '.')) || 0, { pintar: false })
    if (e.type === 'change') repintarLuego()
    return
  }
  if (t.dataset.cpPrecio) {
    const it = ed.items.find((x) => x.key === t.dataset.cpPrecio)
    if (it) {
      const v = String(t.value).replace(',', '.').trim()
      it.precio = v === '' ? null : Math.max(0, Math.round(Number(v) * 100) / 100)
      ed.pct = null
    }
    if (e.type === 'change') repintarLuego()
    return
  }
  if (t.dataset.cpIdioma) {
    const it = ed.items.find((x) => x.key === t.dataset.cpIdioma)
    if (it) { it.idioma = t.value; it.precio = it.precioCm = valorDeCopia(ed.precios, it) }
    if (e.type === 'change') pintarEditor()
  }
}

// ══════════════════ LAS PROPUESTAS GUARDADAS ══════════════════

// Tus propuestas (las dos direcciones), con sus cartas. `con`: solo las de
// esa persona. Lanza si falla; `sinMigracion` dice si es porque no está.
export async function cargarOfertas(yo, { con = null, limite = 60 } = {}) {
  const { data, error } = await supabase.from('trade_offers').select('*').or(`de.eq.${yo},para.eq.${yo}`).order('created_at', { ascending: false }).limit(limite)
  if (error) { error.sinMigracion = sinMigracion(error); throw error }
  const ofertas = (data || []).filter((o) => !con || o.de === con || o.para === con)
  if (!ofertas.length) return []
  const { data: items, error: e2 } = await supabase.from('trade_offer_items').select('*').in('oferta', ofertas.map((o) => o.id))
  if (e2) throw e2
  const porOferta = new Map()
  for (const it of items || []) {
    if (!porOferta.has(it.oferta)) porOferta.set(it.oferta, [])
    porOferta.get(it.oferta).push(it)
  }
  // Las direcciones de los que van por correo (1102); null si no se sabe.
  // Y el Bizum o PayPal de los que se pagan así (1107); null si no se sabe.
  const [dirs, cobros] = await Promise.all([
    direccionesDe(ofertas.filter((o) => o.envio === 'correo').map((o) => o.id)),
    // Todos los que llevan dinero: desde la 1494, quien cobra puede elegir Bizum o PayPal ya aceptado.
    cobrosDe(ofertas.filter((o) => Number(o.dinero) > 0).map((o) => o.id)),
  ])
  return ofertas.map((o) => ({ ...o, items: porOferta.get(o.id) || [], direcciones: dirs ? dirs[o.id] || {} : null, cobros: cobros ? cobros[o.id] || {} : null }))
}

// El dinero va DENTRO del lado de quien lo recibe (1098): con una franja
// aparte, una venta decía «Recibes · 0,00 € — Nada» encima de «te paga 20 €».
const dineroEnLado = ({ cantidad, como, envio = 0 }) => `<p class="cp-t-dinero">${icons.zap ? icons.zap(14) : ''}<span>${escapeHtml(euros(cantidad))}${envio ? ` + ${escapeHtml(euros(envio))} de envío` : ''}${como ? ` · ${escapeHtml(nombreDeComo(como))}` : ''}</span></p>`

function ladoHtml(titulo, items, cartaDe, vacio, dinero = null, cmDe = null) {
  return `<div class="cp-t-lado"><h4>${escapeHtml(titulo)}</h4>
    ${dinero && !items.length ? '' : items.length
      // Con su nombre y su precio (1100): «ver qué cartas son sin abrir nada».
      ? `<ul class="cp-minis cp-t-cartas">${items.map((it) => {
          const c = cartaDe(it)
          const nombre = c ? nombreDeCarta(c) : it.card_id
          return `<li>${miniHtml(c, it, `${nombre} · ${senasDe(it)}${it.cantidad > 1 ? ` · ×${it.cantidad}` : ''}${it.pedida && !it.linea ? ' · se la pides' : ''}`)}<span class="cp-t-carta"><b>${escapeHtml(nombre)}${it.cantidad > 1 ? ` ×${it.cantidad}` : ''}</b><small>${senasHtml(it)}${it.pedida && !it.linea ? ' · se la pides' : ''}${cmDe && cmDe(it) != null ? ` · Cardmarket hoy ${escapeHtml(euros(cmDe(it)))}` : ''}</small></span>${it.precio != null ? `<span class="cp-t-precio">${escapeHtml(euros(Number(it.precio) * (it.cantidad || 1)))}</span>` : ''}</li>`
        }).join('')}</ul>`
      : `<p class="subtext">${vacio}</p>`}
    ${dinero ? dineroEnLado(dinero) : ''}
  </div>`
}

const sumaDe = (items) => items.reduce((n, it) => n + (it.precio == null ? 0 : Number(it.precio) * (it.cantidad || 1)), 0)

// LA DIRECCIÓN EN LA TARJETA (1102). Antes de aceptar, quien recibe cartas
// la elige; ya aceptado, quien la manda la ve para copiarla y quien no la
// puso la pone. Sin la migración (`o.direcciones` null), nada.
function direccionEnTarjetaHtml(o, { yo, nombre, miDir }) {
  if (!o.direcciones || !vaPorCorreo(o)) return ''
  const id = escapeHtml(o.id)
  const otroId = o.de === yo ? o.para : o.de
  const recibo = necesitaDireccion(o, yo)
  const mando = o.items.some((it) => it.quien === yo)
  const mia = o.direcciones[yo]
  const suya = o.direcciones[otroId]
  const candado = `<p class="cp-t-privado">${icons.lock(13)}<span>Solo la ve ${escapeHtml(nombre)}, y solo para este ${o.items.some((it) => it.quien === otroId) && mando ? 'cambio' : 'trato'}.</span></p>`
  if (o.estado === 'enviada') {
    if (o.para === yo && recibo) return `<section class="cp-t-dir" data-cp-dir-aceptar><h4>¿A dónde te lo manda?</h4>${elegirHtml(mia || miDir)}${candado}</section>`
    if (o.de === yo && mia) return `<p class="cp-t-envio-info cp-a-detalles" data-det="dirección">Tu dirección va con la propuesta (${escapeHtml(direccionCorta(mia))}). ${escapeHtml(nombre)} la verá si acepta.</p>`
    return ''
  }
  if (o.estado !== 'aceptada') return ''
  const partes = []
  if (recibo && !mia && !(o.de === yo ? o.recibido_de_at : o.recibido_para_at)) {
    partes.push(`<section class="cp-t-dir cp-t-dir-falta" data-cp-dir-poner><h4>Pon tu dirección para que ${escapeHtml(nombre)} te lo mande</h4>${elegirHtml(miDir)}${candado}
      <button type="button" class="btn-primary" data-cp-accion="direccion" data-oferta="${id}">Poner mi dirección</button></section>`)
  }
  if (mando) {
    partes.push(suya
      ? `<section class="cp-t-dir cp-t-envia"><h4>Envía a ${escapeHtml(nombre)}${miEnvio(o, yo) ? ` · ${escapeHtml(envioCorto(miEnvio(o, yo)).toLowerCase())}` : ''}</h4><div class="cp-t-envia-fila">${direccionHtml(suya)}<span class="cp-t-envia-botones"><button type="button" class="btn-secondary cp-copiar" data-cp-copiar="${escapeHtml(lineasDeDireccion(suya).join('\n'))}" data-cp-copiado="Dirección copiada.">Copiar</button><button type="button" class="btn-secondary cp-copiar" data-cp-etiqueta="${id}">${icons.package(14)}Etiqueta</button></span></div>${enviadoHtml(o, { yo })}</section>`
      : necesitaDireccion(o, otroId) ? `<p class="cp-t-envio-info">${escapeHtml(nombre)} todavía no ha puesto su dirección: en cuanto la ponga, te sale aquí.</p>` : '')
  }
  if (recibo && mia) {
    // Lo que te ha dicho que mandó, con su número para seguirlo (1103).
    // Enviado (1534): el número, en su pastilla a mano (copiar y Correos); a
    // dónde, en «Detalles».
    const seg = seguimientoDe(o, otroId)
    const suEnvio = miEnvio(o, otroId)
    if (enviadoDe(o, otroId) && seg) partes.push(`<div class="cp-t-seg">${icons.send(16)}<span class="cp-t-seg-txt"><small>Correos${suEnvio ? ` · ${escapeHtml(envioCorto(suEnvio).toLowerCase())}` : ''}</small><b>${escapeHtml(seg)}</b></span><span class="cp-t-enviado-botones"><button type="button" class="link-btn" data-cp-copiar="${escapeHtml(seg)}" data-cp-copiado="Número copiado.">Copiar</button>${correosHtml(seg)}</span></div>`)
    partes.push(enviadoDe(o, otroId)
      ? `<p class="cp-t-envio-info cp-a-detalles" data-det="dirección">${escapeHtml(nombre)} te lo ha enviado a ${escapeHtml(direccionCorta(mia))}.</p>`
      : `<p class="cp-t-envio-info cp-a-detalles" data-det="dirección">Te lo manda a: ${escapeHtml(direccionCorta(mia))}.</p>`)
  }
  return partes.join('')
}

// Lo que mandas tú en ese trato (1108): en un cambio cada uno manda lo suyo y
// puede ir de forma distinta. Sin la 1108 en la base, lo que guardó.
function miEnvio(o, yo) {
  const e = enviosDe(o.items, { dinero: o.dinero }).find((x) => x.quien === yo)
  if (!e) return null
  return enviosDe(o.items, { dinero: o.dinero }).length === 1 && o.envio_tipo && o.envio_tipo !== 'mano' && Number(o.envio_precio) > 0
    ? { ...e, tipo: o.envio_tipo, precio: Number(o.envio_precio) }
    : e
}

// «Ver en Correos» (1497): abre su localizador y copia el número a la vez,
// para pegarlo allí. No se le pasa el número en la dirección: no está
// comprobado cómo lo lee su web, y un enlace roto es peor que pegarlo.
const LOCALIZADOR_CORREOS = 'https://www.correos.es/es/es/herramientas/localizador/envios'
const correosHtml = (seg) => `<a class="link-btn cp-correos" href="${LOCALIZADOR_CORREOS}" target="_blank" rel="noopener" data-cp-correos="${escapeHtml(seg)}">Ver en Correos</a>`

// «Ya lo he enviado» con el número de seguimiento si es certificado (1103);
// dicho, lo que dijiste. Sin la migración, nada.
function enviadoHtml(o, { yo }) {
  if (!sabeEnvios(o) || o.estado !== 'aceptada') return ''
  if (enviadoDe(o, yo)) {
    const seg = seguimientoDe(o, yo)
    return `<p class="cp-t-envio-info cp-t-enviado">${icons.checkCircle(13)}<span>Enviado${seg ? ` · seguimiento <b>${escapeHtml(seg)}</b>` : ''}</span>${seg ? correosHtml(seg) : ''}</p>`
  }
  if ((o.de === yo ? o.recibido_para_at : o.recibido_de_at)) return ''
  // En una venta, primero se comprueba el pago (1496).
  if (esperaPago(o, yo)) return ''
  return `<div class="cp-t-enviar">${miEnvio(o, yo)?.tipo === 'certificado' ? `<label class="cp-campo cp-campo-seg"><span>Número de seguimiento <small>(opcional)</small></span><input type="text" data-cp-seguimiento maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Por ejemplo, PK123456789ES"></label>` : ''}
    <button type="button" class="btn-primary" data-cp-accion="enviado" data-oferta="${escapeHtml(o.id)}">Ya lo he enviado</button></div>`
}

// EL COBRO EN LA TARJETA (1107): antes de aceptar, quien cobra pone su Bizum
// o PayPal; ya aceptado, quien paga lo ve para copiarlo, con lo que paga.
function cobroEnTarjetaHtml(o, { yo, nombre, misCobros }) {
  const c = COMOS_CON_DATO[o.dinero_como]
  if (!o.cobros || !(Number(o.dinero) > 0)) return ''
  const id = escapeHtml(o.id)
  const otroId = o.de === yo ? o.para : o.de
  const cobra = quienCobra(o)
  const mio = o.cobros[yo]
  const suyo = o.cobros[otroId]
  if (o.estado === 'enviada') {
    if (!c) return ''
    if (o.para === yo && cobra === yo) return `<section class="cp-t-dir" data-cp-cobro-aceptar><h4>¿A qué ${o.dinero_como === 'bizum' ? 'número te hace el Bizum' : 'PayPal te paga'}?</h4>${cobroElegirHtml(o.dinero_como, mio?.dato || misCobros?.[o.dinero_como])}</section>`
    if (o.de === yo && cobra === yo && mio) return `<p class="cp-t-envio-info cp-a-detalles" data-det="pago">Tu ${escapeHtml(c.nombre)} va con la propuesta (${escapeHtml(datoBonito(mio.como, mio.dato))}). ${escapeHtml(nombre)} lo verá si acepta.</p>`
    return ''
  }
  if (o.estado !== 'aceptada') return ''
  if (cobra === yo) {
    const pagado = sabePagos(o) && pagadoDe(o, otroId) ? ` ${escapeHtml(nombre)} dice que ya te ha pagado: cuando lo veas, pulsa «Dinero recibido».` : ''
    if (mio) return `<p class="cp-t-envio-info">${escapeHtml(nombre)} te paga por ${escapeHtml(COMOS_CON_DATO[mio.como]?.nombre || '')}: ${escapeHtml(datoBonito(mio.como, mio.dato))}.${pagado}</p>`
    if (c) {
      return `<section class="cp-t-dir cp-t-dir-falta" data-cp-cobro-poner><h4>Pon tu ${escapeHtml(c.nombre)} para que ${escapeHtml(nombre)} te pague</h4>${cobroElegirHtml(o.dinero_como, misCobros?.[o.dinero_como])}
        <button type="button" class="btn-primary" data-cp-accion="cobro" data-oferta="${id}">Poner mi ${escapeHtml(c.nombre)}</button></section>`
    }
    // Aceptado por correo sin Bizum ni PayPal (1494): lo eliges ahora.
    if (!faltaComoCobrar(o, yo)) return pagado ? `<p class="cp-t-envio-info">${pagado.trim()}</p>` : ''
    return `<section class="cp-t-dir cp-t-dir-falta" data-cp-cobro-poner><h4>¿Cómo te paga ${escapeHtml(nombre)}?</h4>
        <div class="cp-chips" role="radiogroup" aria-label="Cómo te paga">${['bizum', 'paypal'].map((k, n) => `<button type="button" class="cp-chip" role="radio" data-cp-cobro-como="${k}" aria-checked="${n === 0}">${escapeHtml(COMOS_CON_DATO[k].nombre)}</button>`).join('')}</div>
        ${['bizum', 'paypal'].map((k, n) => cobroElegirHtml(k, misCobros?.[k]).replace('<div class="cp-dir"', `<div class="cp-dir"${n ? ' hidden' : ''}`)).join('')}
        <button type="button" class="btn-primary" data-cp-accion="cobro" data-oferta="${id}">Poner cómo te paga</button>${pagado ? `<p class="subtext">${pagado.trim()}</p>` : ''}</section>`
  }
  // Quien PAGA (1494): cuánto, a dónde y «Ya te he pagado». En mano se paga al quedar.
  // En mano el Bizum o PayPal también se enseña; «Ya te he pagado» es del correo.
  const paga = loQuePaga(o, yo)
  if (!(paga > 0)) return ''
  const porCorreo = vaPorCorreo(o)
  if (porCorreo && sabePagos(o) && pagadoDe(o, yo)) return `<p class="cp-t-envio-info cp-t-enviado cp-a-detalles" data-det="pago">${icons.checkCircle(13)}<span>Pagado · ${escapeHtml(euros(paga))}. Cuando le llegue, ${escapeHtml(nombre)} lo confirmará.</span></p>`
  const yaLoTiene = o.de === yo ? o.recibido_para_at : o.recibido_de_at
  const boton = porCorreo && sabePagos(o) && !yaLoTiene ? `<button type="button" class="btn-primary" data-cp-accion="pagado" data-oferta="${id}">Ya te he pagado</button>` : ''
  const como = suyo ? COMOS_CON_DATO[suyo.como] : null
  if (como) {
    return `<section class="cp-t-dir cp-t-envia cp-t-paga"><h4>Págale ${escapeHtml(euros(paga))} por ${escapeHtml(como.nombre)}</h4><div class="cp-t-envia-fila"><span class="cp-dir-texto"><b>${escapeHtml(datoBonito(suyo.como, suyo.dato))}</b></span><button type="button" class="btn-secondary cp-copiar" data-cp-copiar="${escapeHtml(suyo.dato)}" data-cp-copiado="${suyo.como === 'bizum' ? 'Número copiado.' : 'PayPal copiado.'}">Copiar</button></div>${boton}</section>`
  }
  if (c) return `<p class="cp-t-envio-info">${escapeHtml(nombre)} todavía no ha puesto su ${escapeHtml(c.nombre)}: en cuanto lo ponga, te sale aquí con lo que le pagas (${escapeHtml(euros(paga))}).</p>`
  if (!porCorreo) return ''
  return `<section class="cp-t-dir cp-t-paga"><h4>Págale ${escapeHtml(euros(paga))}</h4><p class="cp-t-envio-info">${escapeHtml(nombre)} todavía no ha dicho cómo cobrar: en cuanto ponga su Bizum o PayPal, te sale aquí. Si ya lo habéis hablado por mensaje, págale como hayáis quedado.</p>${boton}</section>`
}

// EL TRATO POR DENTRO, COMO UN RECIBO (1495 y 1496, «Tratos más sencillos»;
// PINGU eligió lo recomendado las dos veces). De arriba abajo: lo que os
// cambiáis, con las cartas en grande (`reciboHtml`); una barra con el paso de
// ahora que se abre a los pasos de ESTE trato, con quién y cuándo
// (`pasosHtml`, `pasosDelTrato`); «Ahora te toca» con lo único que tienes que
// hacer (`.cp-t-ahora`: el envío, la dirección, el pago, valorar); el detalle
// carta a carta (`.cp-t-lados`); y abajo, fija, la barra con EL botón
// (`.cp-t-pie`). Cambiarla y Anular no compiten con lo importante: van en «⋯»
// (`masHtml`), en la cabecera del pop-up (`masFuera`) o junto a las acciones.
// El color dice el tipo: compra azul, venta verde, cambio oro (`cp-tipo-*`).
const ICONO_DE_PASO = { aceptar: 'checkCircle', direccion: 'mapPin', pagar: 'coins', enviar: 'package', llega: 'home', mano: 'users', hecho: 'star' }
const ROTULO_DE_TONO = { toca: 'Ahora te toca', espera: 'Esperando', hecho: 'Hecho', fin: '' }
// «Te toca: págale 57,06 €…» → «Págale 57,06 €…»: el rótulo ya dice que te toca.
const fraseSuelta = (f) => { const t = String(f || '').replace(/^(Te toca|Hecho): /, ''); return t ? t[0].toUpperCase() + t.slice(1) : '' }
const cartasDe = (n) => `${n} ${n === 1 ? 'carta' : 'cartas'}`
const nCartas = (items) => items.reduce((n, it) => n + (Number(it.cantidad) || 1), 0)
// Las acciones que van en «⋯»: cambiar la TUYA (a la suya se le hace una
// contraoferta, que se queda a la vista) y anular.
const vaEnMas = (o, yo, a) => a === 'anular' || (a === 'editar' && o.de === yo)
export function masHtml(o, yo, nombre) {
  const est = estadoDe(o, yo, nombre)
  const id = escapeHtml(o.id)
  const items = [
    o.conversacion ? `<a role="menuitem" href="/mensajes.html?c=${escapeHtml(o.conversacion)}">${icons.mail(16)}<span>Escribir a ${escapeHtml(nombre)}</span></a>` : '',
    ...est.acciones.filter((a) => vaEnMas(o, yo, a)).map((a) => (a === 'editar'
      ? `<button type="button" role="menuitem" data-cp-accion="editar" data-oferta="${id}">${icons.edit(16)}<span>Cambiarla</span></button>`
      : `<button type="button" role="menuitem" class="cp-t-mas-peligro" data-cp-accion="anular" data-oferta="${id}">${icons.xCircle(16)}<span>Anular</span></button>`)),
    // «Algo va mal» (1500): a moderación, con el trato entero.
    puedeAvisarProblema(o) ? `<button type="button" role="menuitem" data-cp-problema="${id}">${icons.triangleAlert(16)}<span>Algo va mal</span></button>` : '',
  ].filter(Boolean)
  if (!items.length) return ''
  // Un botón y su menú, no un `details`: el trato ya es un `details` y su
  // `summary` es lo que se pulsa para abrirlo.
  return `<div class="cp-t-mas"><button type="button" class="cp-dlg-ico" data-cp-mas aria-haspopup="menu" aria-expanded="false" aria-label="Más opciones" title="Más opciones">${icons.moreHorizontal(18)}</button><div class="cp-t-mas-menu" role="menu" hidden>${items.join('')}</div></div>`
}
function abanicoHtml(items, cartaDe, max = 3) {
  if (!items.length) return ''
  const minis = items.slice(0, max).map((it) => miniHtml(cartaDe(it), it)).join('')
  return `<span class="cp-t-abanico">${minis}${items.length > max ? `<span class="cp-t-abanico-mas">+${items.length - max}</span>` : ''}</span>`
}
// LA MESA (1534, «Tratos más visuales»): arriba, en grande, el lado con
// cartas (lo que te llega; si no te llega ninguna, lo que das); el otro lado,
// pequeño al lado, y debajo UNA línea con todo («Te llegan 2 cartas · pagas
// 57,06 €»). El dinero va en esa línea; solo si no hay cartas, en ficha.
function reciboHtml({ das, recibes, dasDinero, recibesDinero, cartaDe }) {
  const recibesGrande = recibes.length || !das.length
  const [grande, otro] = recibesGrande ? [recibes, das] : [das, recibes]
  const partes = []
  if (recibes.length) partes.push(`te ${nCartas(recibes) === 1 ? 'llega' : 'llegan'} <b>${cartasDe(nCartas(recibes))}</b>`)
  if (das.length) partes.push(`das <b>${cartasDe(nCartas(das))}</b>`)
  if (dasDinero > 0) partes.push(`pagas <b>${escapeHtml(euros(dasDinero))}</b>`)
  if (recibesDinero > 0) partes.push(`cobras <b>${escapeHtml(euros(recibesDinero))}</b>`)
  const linea = partes.join(' · ')
  const dinero = recibesDinero > 0 ? recibesDinero : dasDinero
  return `<div class="cp-t-cambian cp-t-mesa" aria-label="Lo que os cambiáis">
      <div class="cp-t-cambia cp-t-grande">${grande.length ? abanicoHtml(grande, cartaDe) : dinero > 0 ? `<b class="cp-t-ficha">${escapeHtml(euros(dinero))}</b>` : ''}</div>
      ${otro.length ? `<div class="cp-t-cambia cp-t-otro"><small>${recibesGrande ? 'Das' : 'Recibes'}</small>${abanicoHtml(otro, cartaDe, 4)}</div>` : ''}
      ${linea ? `<p class="cp-t-mesa-tot">${linea[0].toUpperCase()}${linea.slice(1)}</p>` : ''}
    </div>`
}
// «Recuérdaselo» (1498): solo cuando esperas y lleva dos días quieto; hecho,
// «Se lo has recordado». Va en pequeño: no es lo que te toca, es esperar.
function toqueHtml(o, yo, nombre) {
  if (!sabeToques(o)) return ''
  if (puedeRecordar(o, yo)) return `<div class="cp-t-toque"><span>Lleva ${diasQuieto(o)} días sin moverse.</span><button type="button" class="btn-secondary" data-cp-accion="toque" data-oferta="${escapeHtml(o.id)}">${icons.bell(14)} Recuérdaselo</button></div>`
  const t = miToque(o, yo)
  return t && Date.now() - new Date(t).getTime() < DIA_MS ? `<p class="cp-t-envio-info cp-t-toque-hecho">${icons.bell(13)} Se lo has recordado a ${escapeHtml(nombre)}. Mañana se lo puedes volver a recordar.</p>` : ''
}

// LOS PASOS COMO UN CAMINO (1534): de su cara a la tuya, un punto por paso
// con su icono, en verde lo hecho y grande el de ahora; debajo, el de ahora
// («Enviado · paso 4 de 6») y, al tocarlo, la lista entera con quién y cuándo
// (1495). Es la ruta de las cartas, no una barra que hay que descifrar.
function pasosHtml(o, yo, nombre, otro = null) {
  const pasos = pasosDelTrato(o, yo, nombre)
  const ahora = pasos.findIndex((p) => p.estado === 'ahora')
  const hechos = pasos.filter((p) => p.estado === 'si').length
  const cab = ahora >= 0 ? [pasos[ahora].titulo, `Paso ${ahora + 1} de ${pasos.length}`] : hechos === pasos.length ? ['Hecho', `${pasos.length} de ${pasos.length}`] : ['Los pasos', `${hechos} de ${pasos.length}`]
  const lista = `<ol class="cp-pasos" hidden aria-label="${ahora >= 0 ? `Paso ${ahora + 1} de ${pasos.length}: ${escapeHtml(pasos[ahora].titulo)}` : `${pasos.length} pasos`}">${pasos.map((p) => {
    const nota = p.estado === 'si' ? cuandoCorto(p.cuando) : p.quien
    return `<li class="${p.estado === 'si' ? 'hecho' : p.estado === 'ahora' ? 'ahora' : ''}" data-paso="${p.id}"><span class="cp-paso-bola" aria-hidden="true">${icons[ICONO_DE_PASO[p.id]](14)}</span><span class="cp-paso-txt"><b>${escapeHtml(p.titulo)}</b> ${nota ? `<small>${escapeHtml(nota)}</small>` : ''}</span></li>`
  }).join('')}</ol>`
  const ruta = rutaHtml(pasos, otro || { id: o.de === yo ? o.para : o.de })
  return `<div class="cp-t-pasos"><button type="button" class="cp-t-pasos-cab" data-cp-pasos aria-expanded="false">${ruta}<span class="cp-t-pasos-txt"><b>${escapeHtml(cab[0])}</b><span>${escapeHtml(cab[1])}</span><span class="cp-t-pasos-ver">Ver los pasos</span></span></button>${lista}</div>`
}
// El camino de su cara a la tuya (1534), grande en el trato y pequeño en la
// fila de «En curso» (1535). El verde llega hasta el punto de ahora.
function rutaHtml(pasos, otro, { clase = 'cp-t-ruta', atributos = 'aria-hidden="true"' } = {}) {
  const ahora = pasos.findIndex((p) => p.estado === 'ahora')
  const hechos = pasos.filter((p) => p.estado === 'si').length
  const hasta = pasos.length > 1 ? Math.max(0, ahora >= 0 ? ahora : hechos - 1) / (pasos.length - 1) : 1
  return `<span class="${clase}" ${atributos}>${avatarHtml(otro)}<span class="cp-t-ruta-via" style="--hecho:${(hasta * 100).toFixed(1)}%">${pasos.map((p) => `<i class="${p.estado === 'si' ? 'si' : p.estado === 'ahora' ? 'ahora' : ''}">${icons[ICONO_DE_PASO[p.id]](p.estado === 'ahora' ? 15 : 11)}</i>`).join('')}</span><span class="cp-t-ruta-tu">Tú</span></span>`
}
// EN MENSAJES, LA RUTA CON NOMBRES (1551, «Repaso de la web», B): la franja
// fina de arriba de la conversación dice cada paso con su icono Y su nombre
// corto («Aceptado · Pago · Envío · Llega»): los puntos solos no decían nada.
const NOMBRE_CORTO = { aceptar: ['Aceptado', 'Aceptar'], direccion: ['Dirección'], pagar: ['Pagado', 'Pago'], enviar: ['Enviado', 'Envío'], llega: ['Llegó', 'Llega'], mano: ['En mano'], hecho: ['Hecho'] }
function rutaConNombresHtml(pasos, atributos) {
  return `<span class="cp-t-ruta cp-trato-pasos cp-ruta-nombres" ${atributos}>${pasos.map((p) => {
    const [si, no = si] = NOMBRE_CORTO[p.id] || [p.titulo]
    return `<span class="cp-rn${p.estado === 'si' ? ' si' : p.estado === 'ahora' ? ' ahora' : ''}"><i>${icons[ICONO_DE_PASO[p.id]](p.estado === 'ahora' ? 14 : 12)}</i><small>${escapeHtml(p.estado === 'si' ? si : no)}</small></span>`
  }).join('')}</span>`
}
export function tarjetaHtml(o, { yo, otro, cartaDe, miDir = null, misCobros = null, masFuera = false, precios = null, anterior = null }) {
  const nombre = nombreDePersona(otro)
  const das = o.items.filter((it) => it.quien === yo)
  const recibes = o.items.filter((it) => it.quien !== yo)
  const dinero = dineroDeOferta(o, yo)
  const est = estadoDe(o, yo, nombre)
  const tipo = tipoDe(o.items, yo)
  const boton = (accion, texto, primario = false) => `<button type="button" class="${primario ? 'btn-primary' : 'btn-secondary'}" data-cp-accion="${accion}" data-oferta="${escapeHtml(o.id)}">${texto}</button>`
  // Cada uno confirma lo que LE llega, con sus palabras (1098). Sin nada que
  // te llegue (regalas), la base te da por confirmado; sin la migración, el
  // botón dice que ya lo mandaste.
  const otroId = o.de === yo ? o.para : o.de
  const recibo = queRecibe(o, yo)
  const recibeEl = queRecibe(o, otroId)
  // EL ENVÍO (1099; automático desde la 1108): por correo, lo dice lo que se
  // manda (`enviosDe`); quien la recibe elige entre eso y en mano. En una
  // venta lo paga quien compra y va con lo que paga.
  const envioP = Number(o.envio_precio) || 0
  const pagaEnvio = pagaElEnvio(o)
  const eligeEnvio = o.estado === 'enviada' && o.para === yo && o.envio === 'correo'
  const pagoYo = pagaEnvio === yo
  const envios = enviosDe(o.items, { dinero: o.dinero })
  const envioVenta = envios.length === 1 ? envios[0] : null
  const aceptarTexto = (conEnvio) => (pagoYo && dinero.pagaYo ? `Aceptar · ${euros(dinero.cantidad + (conEnvio && envioVenta ? envioVenta.precio : 0))}` : 'Aceptar')
  const cadaUno = () => envios.map((e) => `${e.quien === yo ? 'Tú mandas' : `${nombre} te manda`} ${envioCorto(e).toLowerCase()}`).join(' · ')
  const otraCosaPrimero = o.estado === 'aceptada' && !esperaPago(o, yo) && (faltaPagar(o, yo) || faltaMandar(o, yo) || faltaDireccion(o, yo) || faltaCobro(o, yo) || faltaComoCobrar(o, yo))
  const acciones = est.acciones.filter((a) => !vaEnMas(o, yo, a)).map((a) => ({
    aceptar: `<button type="button" class="btn-primary" data-cp-accion="aceptar" data-oferta="${escapeHtml(o.id)}"${pagoYo && dinero.pagaYo ? ` data-base="${dinero.cantidad}"` : ''}>${escapeHtml(aceptarTexto(eligeEnvio))}</button>`,
    // A la suya le haces una contraoferta (la tuya se cambia desde «⋯»).
    editar: boton('editar', 'Contraoferta'),
    rechazar: boton('rechazar', 'Rechazar'),
    // Un solo botón grande (1495): si lo que te toca es pagar, mandarlo o
    // poner un dato, ese manda y «Recibido» se queda en pequeño.
    'lo-tengo': boton('lo-tengo', escapeHtml(textoDeRecibido(recibo) || 'Ya lo he mandado'), !otraCosaPrimero),
    deshacer: boton('deshacer', 'Deshacer'),
  })[a]).join('')
  const mas = masFuera ? '' : masHtml(o, yo, nombre)
  const yaYo = o.de === yo ? o.recibido_de_at : o.recibido_para_at
  const yaEl = o.de === yo ? o.recibido_para_at : o.recibido_de_at
  const filaQuien = (quien, que, ya) => `<li><span>${quien} · ${escapeHtml(loQueEs(que))}</span><span class="${ya ? 'cp-ya' : ''}">${que.cartas || que.dinero ? (ya ? `${escapeHtml(textoDeRecibido(que))} ✓` : 'Pendiente') : 'Nada que confirmar'}</span></li>`
  const conPasos = o.estado === 'enviada' || o.estado === 'aceptada' || o.estado === 'hecha'
  // Lo que vale hoy en Cardmarket (1499): cada carta y, debajo, el total.
  const cmDe = precios ? (it) => valorDeCopia(precios, it) : null
  const mercado = cmDe ? fraseDeMercado({ tipo, das, recibes, dinero: dinero.cantidad || 0, cmDe }) : null
  // El número de seguimiento ya va en su pastilla (1534): fuera de la frase.
  const frase = fraseSuelta(est.frase).replace(/\s*\(seguimiento [^)]*\)/, '')
  const rotulo = est.tono === 'toca' && o.estado === 'aceptada' && !vaPorCorreo(o) && !yaYo && !yaEl ? 'Ahora os toca' : ROTULO_DE_TONO[est.tono] || ''
  const titulo = est.corto || est.texto
  // El envío: elegirlo (quien la recibe) o lo que se eligió.
  const envioHtml = eligeEnvio ? `<div class="cp-t-envio"><p>${envioVenta ? `${o.items.some((it) => it.quien !== yo) ? 'Te lo manda' : 'Se lo mandas'} ${escapeHtml(envioCorto(envioVenta).toLowerCase())} (${escapeHtml(porQue(envioVenta))}).${pagaEnvio ? ` Lo ${pagoYo ? 'pagas tú' : `paga ${escapeHtml(nombre)}`}.` : ''}` : `${escapeHtml(cadaUno())}. Cada uno paga lo que manda.`}</p><div class="cp-chips" role="radiogroup" aria-label="Envío"><button type="button" class="cp-chip" role="radio" data-cp-envio-elegir="${envioVenta ? envioVenta.tipo : envios.some((e) => e.tipo === 'certificado') ? 'certificado' : 'normal'}" data-precio="${envioVenta ? envioVenta.precio : 0}" data-oferta="${escapeHtml(o.id)}" aria-checked="true">${envioVenta ? escapeHtml(`Por correo · ${envioCorto(envioVenta)}`) : 'Por correo'}</button><button type="button" class="cp-chip" role="radio" data-cp-envio-elegir="mano" data-precio="0" data-oferta="${escapeHtml(o.id)}" aria-checked="false">En mano</button></div></div>`
      : o.envio_tipo === 'mano' ? '<p class="cp-t-envio-info">En mano.</p>'
        : o.envio_tipo ? `<p class="cp-t-envio-info">${envioVenta ? `Envío: ${escapeHtml(TIPO_DE_ENVIO[o.envio_tipo] || o.envio_tipo)}${envioP ? ` · ${escapeHtml(euros(envioP))}` : ''}${pagaEnvio ? `, lo paga ${pagoYo ? 'quien compra (tú)' : escapeHtml(nombre)}` : ''}` : `${escapeHtml(cadaUno())}. Cada uno paga lo que manda.`}</p>`
          : o.envio === 'correo' ? `<p class="cp-t-envio-info">Por correo: ${envioVenta ? escapeHtml(envioCorto(envioVenta).toLowerCase()) : escapeHtml(cadaUno())}, según lo que vale (hasta 25 €, ordinario; si no, certificado).</p>`
            : o.envio === 'mano' ? '<p class="cp-t-envio-info">En mano.</p>' : ''
  // Lo de «Ahora te toca»; su PRIMER botón grande baja a la barra fija de
  // abajo (1496), al alcance del pulgar. Sigue dentro de `.cp-tarjeta`, que es
  // donde los oyentes buscan la dirección, el seguimiento o el Bizum.
  let ahoraHtml = `${rotulo ? `<p class="cp-t-ahora-rot">${escapeHtml(rotulo)}</p>` : ''}
    <h3 class="cp-t-ahora-tit">${escapeHtml(titulo)}</h3>
    ${frase && frase !== titulo ? `<p class="cp-t-ayuda">${escapeHtml(frase)}</p>` : ''}
    ${est.tono === 'espera' ? toqueHtml(o, yo, nombre) : ''}
    ${eligeEnvio ? envioHtml : envioHtml.replace('class="cp-t-envio-info"', 'class="cp-t-envio-info cp-a-detalles" data-det="envío"')}
    ${direccionEnTarjetaHtml(o, { yo, nombre, miDir })}
    ${cobroEnTarjetaHtml(o, { yo, nombre, misCobros })}
    ${o.estado === 'hecha' && o.porValorar ? valorarHtml(o.confirmacion, nombre) : ''}
    ${acciones || mas ? `<div class="cp-t-acciones">${acciones}${mas}</div>` : ''}`
  let principal = ''
  ahoraHtml = ahoraHtml.replace(/<button type="button" class="btn-primary"[^>]*>[\s\S]*?<\/button>/, (m) => { principal = m; return '' })
  // «DETALLES DEL TRATO» (1534): lo que solo informa (a dónde va, cómo se
  // pagó, el envío), el detalle carta a carta, Cardmarket y quién ha
  // confirmado, plegado. A la vista se queda lo que hay que HACER.
  const aDetalles = []
  ahoraHtml = ahoraHtml.replace(/<p class="[^"]*cp-a-detalles[^"]*"[^>]*>[\s\S]*?<\/p>/g, (m) => { aDetalles.push(m); return '' })
  const deQue = [...new Set([...aDetalles.map((m) => /data-det="([^"]+)"/.exec(m)?.[1]).filter(Boolean), 'precios', ...(mercado ? ['Cardmarket'] : [])])].slice(0, 3)
  const detalles = `<div class="cp-t-detalles">
      <button type="button" class="cp-t-detalles-cab" data-cp-detalles aria-expanded="false"><span>Detalles del trato</span><span class="cp-t-detalles-que">${deQue.map((x) => `<i>${escapeHtml(x)}</i>`).join('')}</span>${icons.chevronRight(16)}</button>
      <div class="cp-t-detalles-cuerpo" hidden>
        ${aDetalles.join('')}
        <div class="cp-t-lados">
          ${ladoHtml(`Das · ${euros(sumaDe(das) + (dinero.pagaYo ? dinero.cantidad : 0) + (pagoYo ? envioP : 0))}`, das, cartaDe, 'Nada', dinero.cantidad && dinero.pagaYo ? { ...dinero, envio: pagoYo ? envioP : 0 } : null, cmDe)}
          ${ladoHtml(`Recibes · ${euros(sumaDe(recibes) + (dinero.cantidad && !dinero.pagaYo ? dinero.cantidad : 0) + (pagaEnvio && !pagoYo ? envioP : 0))}`, recibes, cartaDe, 'Nada', dinero.cantidad && !dinero.pagaYo ? { ...dinero, envio: pagaEnvio && !pagoYo ? envioP : 0 } : null, cmDe)}
        </div>
        ${mercado ? `<p class="cp-t-mercado">${icons.trendingUp(14)}<span>${escapeHtml(mercado)}</span></p>` : ''}
        ${o.estado === 'aceptada' ? `<ul class="cp-quien" aria-label="Quién confirma qué">${filaQuien(escapeHtml(nombre), recibeEl, yaEl)}${filaQuien('Tú', recibo, yaYo)}</ul>` : ''}
      </div>
    </div>`
  const cab = `<header class="cp-t-cab"><b>${tituloHtml(o, yo, otro)}${o.version > 1 ? ` · ${o.version}.ª versión` : ''}</b><span class="cp-estado">${escapeHtml(est.texto)}</span></header>`
  if (o.estado === 'enviada' && o.para === yo) {
    return recibidaHtml(o, { yo, nombre, das, recibes, dinero, cartaDe, eligeEnvio, envioVenta, cadaUno, pagaEnvio, pagoYo, envioP, anterior, cab, detalles, est, tipo,
      aceptar: acciones.match(/<button[^>]*data-cp-accion="aceptar"[\s\S]*?<\/button>/)?.[0] || '',
      resto: `${direccionEnTarjetaHtml(o, { yo, nombre, miDir })}${cobroEnTarjetaHtml(o, { yo, nombre, misCobros })}` })
  }
  return `<article class="cp-tarjeta tono-${est.tono} cp-tipo-${tipo}" data-oferta="${escapeHtml(o.id)}">
    <header class="cp-t-cab"><b>${tituloHtml(o, yo, otro)}${o.version > 1 ? ` · ${o.version}.ª versión` : ''}</b><span class="cp-estado">${escapeHtml(est.texto)}</span></header>
    ${reciboHtml({ das, recibes, dasDinero: recibeEl.dinero, recibesDinero: recibo.dinero, cartaDe })}
    ${conPasos ? pasosHtml(o, yo, nombre, otro) : ''}
    <div class="cp-t-ahora tono-${est.tono}">
    ${ahoraHtml}
    </div>
    ${detalles}
    ${o.nota ? `<p class="cp-t-nota">«${escapeHtml(o.nota)}»</p>` : ''}
    ${principal ? `<div class="cp-t-pie">${principal}</div>` : ''}
  </article>`
}

// LA PROPUESTA QUE TE LLEGA (1550, PINGU eligió la A de «Repaso de la
// web»): la misma tarjeta del repaso de proponer (lo que os dais con la flecha
// y una línea con icono por cosa), arriba lo que ha cambiado si es otra
// versión, y abajo tres botones: Aceptar, Cambiar algo y No, gracias. Sin el
// camino de pasos ni frases: aún no hay trato, solo una pregunta.
const mayuscula = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t)
function recibidaHtml(o, { yo, nombre, das, recibes, dinero, cartaDe, eligeEnvio, envioVenta, cadaUno, pagaEnvio, pagoYo, envioP, anterior, cab, detalles, est, tipo, aceptar, resto }) {
  const lado = (mia) => {
    const items = mia ? das : recibes
    const pone = dinero.cantidad > 0 && dinero.pagaYo === mia ? euros(dinero.cantidad) : ''
    return `<div class="cp-recibo-lado"><small>${mia ? 'Le das' : 'Te da'}</small>${items.length ? `<span class="cp-plato-cartas">${items.slice(0, 3).map((it) => conSenas(cartaDe(it), it)).join('')}${items.length > 3 ? `<em>+${items.length - 3}</em>` : ''}</span>` : ''}${pone ? `<b>${items.length ? '+ ' : ''}${escapeHtml(pone)}</b>` : ''}${!items.length && !pone ? '<span class="subtext">Nada</span>' : ''}</div>`
  }
  const linea = (ico, titulo, valor, clase = '') => `<li class="cp-recibo-linea${clase}">${icons[ico](17)}<span>${titulo}</span>${valor ? `<b>${valor}</b>` : ''}</li>`
  const lineas = []
  if (dinero.cantidad > 0) lineas.push(linea(ICONO_DE_COMO[dinero.como] || 'coins', 'Pago', escapeHtml(dinero.como ? nombreDeComo(dinero.como) : 'Lo elegís al aceptar')))
  if (eligeEnvio) {
    const tipoCorreo = envioVenta ? envioVenta.tipo : enviosDe(o.items, { dinero: o.dinero }).some((e) => e.tipo === 'certificado') ? 'certificado' : 'normal'
    const chip = (id, ico, texto, precio, si) => `<button type="button" class="cp-chip cp-chip-ico" role="radio" data-cp-envio-elegir="${id}" data-precio="${precio}" data-oferta="${escapeHtml(o.id)}" aria-checked="${si}">${icons[ico](16)}<span>${texto}</span></button>`
    const quienPaga = envioVenta && pagaEnvio ? ` · lo ${pagoYo ? 'pagas tú' : `paga ${escapeHtml(nombre)}`}` : ''
    lineas.push(`<li class="cp-recibo-linea cp-recibo-envio">${icons.mail(17)}<span>Envío</span><div class="cp-chips" role="radiogroup" aria-label="Envío">${chip(tipoCorreo, 'mail', envioVenta ? escapeHtml(`Por correo · ${envioCorto(envioVenta)}`) : 'Por correo', envioVenta ? envioVenta.precio : 0, true)}${chip('mano', 'mapPin', 'En mano', 0, false)}</div><small class="cp-recibo-porque">${envioVenta ? `${escapeHtml(mayuscula(porQue(envioVenta)))}${quienPaga}` : `${escapeHtml(cadaUno())} · cada uno paga lo que manda`}</small></li>`)
  } else {
    const mano = o.envio_tipo === 'mano' || o.envio === 'mano'
    lineas.push(linea(mano ? 'mapPin' : 'mail', 'Envío', mano ? 'En mano' : envioVenta ? escapeHtml(envioCorto(envioVenta)) : 'Por correo'))
  }
  if (o.nota) lineas.push(`<li class="cp-recibo-linea cp-recibo-msj">${icons.quote(17)}<span>«${escapeHtml(o.nota)}»</span></li>`)
  const cambios = cambiosDesde(anterior, o, yo)
  const franja = cambios.length ? `<p class="cp-cambiado">${icons.refreshCw(15)}<span><b>Ha cambiado:</b> ${cambios.map((c) => (c.texto ? escapeHtml(c.texto) : `${c.que} <s>${escapeHtml(c.antes)}</s> ${escapeHtml(c.ahora)}`)).join(' · ')}</span></p>` : ''
  const boton = (accion, texto) => `<button type="button" class="btn-secondary" data-cp-accion="${accion}" data-oferta="${escapeHtml(o.id)}">${texto}</button>`
  return `<article class="cp-tarjeta cp-recibida tono-${est.tono} cp-tipo-${tipo}" data-oferta="${escapeHtml(o.id)}">
    ${cab}
    ${franja}
    <div class="cp-recibo">
      <div class="cp-recibo-cartas">${lado(false)}<span class="cp-recibo-fl" aria-hidden="true">${icons.arrowLeftRight(18)}</span>${lado(true)}</div>
      <ul class="cp-recibo-lineas">${lineas.join('')}</ul>
    </div>
    ${resto}
    ${detalles}
    <div class="cp-t-pie cp-t-pie-tres">${aceptar}<span class="cp-t-pie-dos">${boton('editar', 'Cambiar algo')}${boton('rechazar', 'No, gracias')}</span></div>
  </article>`
}

// La hoja de «Algo va mal» (1500): qué pasa, una línea y «Avisar». Va en un
// `dialog` del documento (no dentro del pop-up del trato, que se cerraría).
function abrirProblema(o, nombre, recargar) {
  hojaInyectada('css/cambio-propuesta.css')
  let d = $('cpProblema')
  if (!d) {
    d = document.createElement('dialog')
    d.id = 'cpProblema'
    d.className = 'cp-confirmar cp-problema'
    document.body.appendChild(d)
  }
  d.innerHTML = `<h2>Algo va mal con ${escapeHtml(nombre)}</h2>
    <p class="subtext">Nos llega a moderación con el trato entero.${o.estado === 'aceptada' ? ' Mientras lo miramos, nadie lo puede cerrar.' : ''} A ${escapeHtml(nombre)} le decimos que nos has avisado.</p>
    <div class="cp-problema-motivos" role="radiogroup" aria-label="Qué pasa">${MOTIVOS_DE_PROBLEMA.map(([k, t], n) => `<label class="cp-problema-motivo"><input type="radio" name="cpMotivo" value="${k}"${n ? '' : ' checked'}><span>${escapeHtml(t)}</span></label>`).join('')}</div>
    <label class="cp-campo"><span>Cuéntanos qué ha pasado <small>(opcional)</small></span><textarea data-cp-problema-texto maxlength="500" rows="3"></textarea></label>
    <div class="cp-pie"><button type="button" class="btn-secondary" data-r="no">Cancelar</button><button type="button" class="btn-primary" data-r="si">Avisar</button></div>`
  d.onclick = async (e) => {
    const r = e.target.closest('[data-r]')?.dataset.r || (e.target === d ? 'no' : null)
    if (!r) return
    if (r === 'no') return d.close()
    const b = e.target.closest('[data-r]')
    b.disabled = true
    const { error } = await supabase.rpc('cambio_problema', { p_oferta: o.id, p_motivo: d.querySelector('input[name="cpMotivo"]:checked')?.value || 'otro', p_texto: d.querySelector('[data-cp-problema-texto]').value.trim() || null })
    b.disabled = false
    if (error) return showToast(mensajeDe(error), 'error')
    d.close()
    showToast('Avisado. Lo miramos y os escribimos por la conversación.', 'success')
    recargar()
  }
  d.showModal()
}

// CERRAR UN TRATO ES UN MOMENTO (1534, «Tratos más visuales»; PINGU eligió
// lo recomendado). Antes: una lista que contaba lo que iba a pasar. Ahora,
// tres tiempos en la misma hoja (`#cpCerrar`):
//   1. la pregunta: lo que te llega, en grande, y «¿Te han llegado?»;
//   2. el vuelo: lo que te llega baja de su cara a tu álbum y lo que das sube
//      del álbum a su cara (con «reducir movimiento», no vuela);
//   3. «¡Trato hecho!»: lo nuevo en su hueco, lo tachado de «La quiero» (lo
//      dice `movimientos`), lo que vale en Cardmarket, «¿Qué tal fue?» y
//      Deshacer con su hora. Lo que antes se avisaba antes, se dice después.
function hojaDeCierre() {
  hojaInyectada('css/cambio-propuesta.css')
  let d = $('cpCerrar')
  if (!d) {
    d = document.createElement('dialog')
    d.id = 'cpCerrar'
    d.className = 'cp-confirmar cp-cierre'
    document.body.appendChild(d)
  }
  return d
}
const nombresDe = (items, cartaDe) => {
  const n = items.map((it) => { const c = cartaDe(it); return c ? nombreDeCarta(c) : it.card_id })
  return n.length > 3 ? `${n.slice(0, 2).join(', ')} y ${n.length - 2} más` : n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n.at(-1)}` : n[0] || ''
}
function confirmarCierre(o, { yo, otro, cartaDe }) {
  return new Promise((resolver) => {
    const d = hojaDeCierre()
    const entran = o.items.filter((it) => it.quien !== yo)
    const dinero = queRecibe(o, yo).dinero
    const nombre = nombreDePersona(otro)
    const una = nCartas(entran) === 1
    d.innerHTML = `<div class="cp-cierre-pregunta">
      ${entran.length ? `<span class="cp-cierre-cartas">${entran.slice(0, 3).map((it) => miniHtml(cartaDe(it), it)).join('')}</span>` : `<b class="cp-t-ficha cp-cierre-ficha">${escapeHtml(euros(dinero))}</b>`}
      <h2>${entran.length ? (una ? '¿Te ha llegado?' : '¿Te han llegado?') : '¿Te ha llegado el pago?'}</h2>
      <p class="subtext">${entran.length ? `${escapeHtml(nombresDe(entran, cartaDe))}, de ${escapeHtml(nombre)}.` : `${escapeHtml(euros(dinero))} de ${escapeHtml(nombre)}.`}</p>
      <div class="cp-cierre-botones"><button type="button" class="btn-primary" data-r="si">${entran.length ? (una ? 'Sí, ya la tengo' : 'Sí, ya las tengo') : 'Sí, ya lo tengo'}</button><button type="button" class="btn-secondary" data-r="no">Todavía no</button></div>
    </div>`
    d.onclick = (e) => {
      const r = e.target.closest('[data-r]')?.dataset.r || (e.target === d ? 'no' : null)
      if (!r) return
      // Con «sí» la hoja se queda abierta: en ella vuelan las cartas.
      if (r === 'si') { d.onclick = null; e.target.closest('[data-r]').disabled = true; return resolver(true) }
      d.close()
      resolver(false)
    }
    d.onclose = () => resolver(false)
    if (!d.open) d.showModal()
  })
}
const HUECOS = 6
function albumHtml(items, cartaDe, { llenos = true, clase = '' } = {}) {
  const huecos = Array.from({ length: Math.max(HUECOS, Math.ceil(items.length / 3) * 3) }, (_, n) => n)
  return `<span class="cp-cierre-album ${clase}">${huecos.map((n) => `<span class="cp-cierre-hueco" data-hueco="${n}">${llenos && items[n] ? miniHtml(cartaDe(items[n]), items[n]) : ''}</span>`).join('')}</span>`
}
async function celebrarCierre(o, fila, { yo, otro, cartaDe, precios = null, recargar }) {
  const d = hojaDeCierre()
  const nombre = nombreDePersona(otro)
  const entran = o.items.filter((it) => it.quien !== yo).slice(0, 9)
  const salen = o.items.filter((it) => it.quien === yo).slice(0, 9)
  d.onclick = null
  d.onclose = () => recargar()
  // 2. El vuelo.
  d.innerHTML = `<div class="cp-cierre-escena">
      <span class="cp-cierre-de">${avatarHtml(otro, 'mini-avatar cp-cierre-cara')}<span>${escapeHtml(nombre)}</span></span>
      <span class="cp-cierre-mio">${albumHtml(salen, cartaDe)}<span>Tu colección</span></span>
    </div>`
  if (!d.open) d.showModal()
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!quieto && (entran.length || salen.length)) {
    const caja = d.getBoundingClientRect()
    const centro = (el) => { const r = el.getBoundingClientRect(); return [r.left - caja.left + r.width / 2, r.top - caja.top + r.height / 2, r.width] }
    const [cx, cy] = centro(d.querySelector('.cp-cierre-cara'))
    const vuelos = []
    const volar = (it, n, desde, hasta, ancho, sube) => {
      const v = document.createElement('span')
      v.className = 'cp-cierre-vuela'
      v.innerHTML = miniHtml(cartaDe(it), it)
      v.style.width = `${ancho}px`
      d.appendChild(v)
      const giro = n % 2 ? 14 : -14
      const [x0, y0] = desde
      const [x1, y1] = hasta
      const medio = [(x0 + x1) / 2 + giro * 4, (y0 + y1) / 2]
      const en = ([x, y], esc, rot) => `translate(${x - ancho / 2}px, ${y - (ancho * 342) / 245 / 2}px) scale(${esc}) rotate(${rot}deg)`
      vuelos.push(v.animate([
        { transform: en(desde, sube ? 1 : 0.35, 0), opacity: sube ? 1 : 0 },
        { transform: en(medio, 1.3, giro), opacity: 1, offset: 0.45 },
        { transform: en(hasta, sube ? 0.35 : 1, 0), opacity: sube ? 0 : 1 },
      ], { duration: 1100, delay: n * 220, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'forwards' }).finished)
    }
    const huecos = [...d.querySelectorAll('.cp-cierre-hueco')]
    salen.forEach((it, n) => {
      const h = huecos[n]
      const [x, y, w] = centro(h)
      h.innerHTML = ''
      volar(it, n, [x, y], [cx, cy], w, true)
    })
    entran.forEach((it, n) => {
      const h = huecos[n]
      const [x, y, w] = centro(h)
      volar(it, n + salen.length, [cx, cy], [x, y], w, false)
    })
    await Promise.all(vuelos).catch(() => {})
    await new Promise((r) => setTimeout(r, 250))
  }
  // 3. Hecho.
  const fuera = new Set((fila?.movimientos || []).filter((m) => m.op === 'deseo' && m.fila?.user_id === yo).map((m) => m.fila.card_id))
  const valor = precios ? entran.reduce((n, it) => n + (valorDeCopia(precios, it) || 0) * (it.cantidad || 1), 0) : 0
  const hasta = fila?.deshacer_hasta ? new Date(fila.deshacer_hasta) : null
  const cuando = hasta ? `${hasta.toDateString() === new Date().toDateString() ? 'hoy' : 'mañana'} a las ${hasta.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : ''
  const conf = fila?.confirmacion || o.confirmacion
  const pildoras = [
    fuera.size ? `<span>${icons.heart(13)}<b>${fuera.size}</b> fuera de «La quiero»</span>` : '',
    valor > 0 ? `<span>En Cardmarket, <b>+${escapeHtml(euros(valor))}</b></span>` : '',
    salen.length ? `<span>${icons.send(13)}<b>${nCartas(salen)}</b> para ${escapeHtml(nombre)}</span>` : '',
  ].filter(Boolean)
  d.innerHTML = `<div class="cp-cierre-hecho">
      <span class="cp-cierre-sello" aria-hidden="true">${icons.checkCircle(30)}</span>
      <h2>¡Trato hecho!</h2>
      ${entran.length ? `<span class="cp-cierre-mio">${albumHtml(entran, cartaDe, { clase: 'cp-cierre-nuevas' })}<b class="cp-cierre-cuenta">+${nCartas(entran)}</b></span>` : ''}
      ${pildoras.length ? `<span class="cp-cierre-pildoras">${pildoras.join('')}</span>` : ''}
      ${conf ? valorarHtml(conf, nombre) : ''}
      ${cuando ? `<p class="cp-cierre-deshacer">¿Te has equivocado? <button type="button" class="link-btn" data-cp-cierre-deshacer>Deshacer</button> · hasta ${escapeHtml(cuando)}</p>` : ''}
      <button type="button" class="btn-primary" data-r="listo">Listo</button>
    </div>`
  engancharValorar(d)
  d.onclick = async (e) => {
    if (e.target.closest('[data-r="listo"]') || e.target === d) return d.close()
    const b = e.target.closest('[data-cp-cierre-deshacer]')
    if (!b) return
    b.disabled = true
    const r = await supabase.rpc('cambio_deshacer', { p_oferta: o.id })
    showToast(r.error ? mensajeDe(r.error) : 'Deshecho: las cartas vuelven a donde estaban.', r.error ? 'error' : 'success')
    d.close()
  }
}

// Las acciones de las tarjetas de una caja. `contexto()`: { yo, ofertas,
// perfiles, cartaDe, sesion }; `recargar()`: vuelve a pintar.
// El contexto y el repintado se guardan en la caja: la caja se repinta
// entera y el oyente es UNO, así que tiene que leer el de la última pintada.
const contextosDeCaja = new WeakMap()
function engancharAcciones(caja, contexto, recargar) {
  contextosDeCaja.set(caja, { contexto, recargar })
  if (caja.dataset.cpEnganchado) return
  caja.dataset.cpEnganchado = '1'
  caja.addEventListener('click', async (e) => {
    // El «⋯» (1495): se abre con su botón y se cierra al tocar fuera o al
    // elegir algo (Anular no: pide una segunda pulsación).
    for (const m of caja.querySelectorAll('.cp-t-mas-menu:not([hidden])')) {
      if (!m.parentElement.contains(e.target) || (m.contains(e.target) && !e.target.closest('[data-cp-accion="anular"]'))) {
        m.hidden = true
        m.parentElement.querySelector('[data-cp-mas]')?.setAttribute('aria-expanded', 'false')
      }
    }
    // «Algo va mal» (1500): su hoja, fuera de la caja.
    const problema = e.target.closest('[data-cp-problema]')
    if (problema && caja.contains(problema)) {
      const { contexto, recargar } = contextosDeCaja.get(caja)
      const ctx = contexto()
      const o = ctx.ofertas.find((x) => x.id === problema.dataset.cpProblema)
      const otro = o && (ctx.perfiles.get(o.de === ctx.yo ? o.para : o.de) || { id: o.de === ctx.yo ? o.para : o.de })
      if (o) abrirProblema(o, nombreDePersona(otro), recargar)
      return
    }
    // La barra de los pasos se abre a la lista entera (1496).
    const verPasos = e.target.closest('[data-cp-pasos]')
    if (verPasos && caja.contains(verPasos)) {
      const lista = verPasos.nextElementSibling
      lista.hidden = !lista.hidden
      verPasos.setAttribute('aria-expanded', String(!lista.hidden))
      return
    }
    const det = e.target.closest('[data-cp-detalles]')
    if (det && caja.contains(det)) {
      const cuerpo = det.nextElementSibling
      cuerpo.hidden = !cuerpo.hidden
      det.setAttribute('aria-expanded', String(!cuerpo.hidden))
      return
    }
    const mas = e.target.closest('[data-cp-mas]')
    if (mas && caja.contains(mas)) {
      const menu = mas.nextElementSibling
      menu.hidden = !menu.hidden
      mas.setAttribute('aria-expanded', String(!menu.hidden))
      return
    }
    const chip = e.target.closest('[data-cp-envio-elegir]')
    if (chip && caja.contains(chip)) {
      const t = chip.closest('.cp-tarjeta')
      for (const x of t.querySelectorAll('[data-cp-envio-elegir]')) x.setAttribute('aria-checked', String(x === chip))
      const ac = t.querySelector('[data-cp-accion="aceptar"][data-base]')
      if (ac) ac.textContent = `Aceptar · ${euros(Number(ac.dataset.base) + (Number(chip.dataset.precio) || 0))}`
      // En mano no hace falta la dirección.
      t.querySelector('[data-cp-dir-aceptar]')?.toggleAttribute('hidden', chip.dataset.cpEnvioElegir === 'mano')
      return
    }
    // Bizum o PayPal, ya aceptado (1494): se ve el campo del elegido.
    const como = e.target.closest('[data-cp-cobro-como]')
    if (como && caja.contains(como)) {
      const sec = como.closest('[data-cp-cobro-poner]')
      for (const x of sec.querySelectorAll('[data-cp-cobro-como]')) x.setAttribute('aria-checked', String(x === como))
      for (const d of sec.querySelectorAll('[data-cp-cobro]')) d.hidden = d.dataset.cpCobro !== como.dataset.cpCobroComo
      return
    }
    const cambiar = e.target.closest('[data-cp-dir-cambiar]')
    if (cambiar && caja.contains(cambiar)) return abrirFormulario(cambiar)
    // «Ver en Correos»: el enlace se abre solo; aquí se copia el número.
    const correos = e.target.closest('[data-cp-correos]')
    if (correos && caja.contains(correos)) {
      navigator.clipboard?.writeText(correos.dataset.cpCorreos).then(() => showToast('Número copiado: pégalo en Correos.', 'success')).catch(() => {})
      return
    }
    const copiar = e.target.closest('[data-cp-copiar]')
    if (copiar && caja.contains(copiar)) {
      try {
        await navigator.clipboard.writeText(copiar.dataset.cpCopiar)
        showToast(copiar.dataset.cpCopiado || 'Copiado.', 'success')
      } catch {
        // Sin portapapeles: se selecciona para copiarlo a mano.
        const aMano = copiar.closest('.cp-t-envia-fila')?.querySelector('address, .cp-dir-texto') || copiar.previousElementSibling
        if (aMano) getSelection().selectAllChildren(aMano)
      }
      return
    }
    // La etiqueta del envío (1110): su dirección, la tuya de remitente (la del
    // trato o la guardada; sin ninguna, hueco para escribirla) y cómo va.
    const etiqueta = e.target.closest('[data-cp-etiqueta]')
    if (etiqueta && caja.contains(etiqueta)) {
      const ctx = contextosDeCaja.get(caja).contexto()
      const o = ctx.ofertas.find((x) => x.id === etiqueta.dataset.cpEtiqueta)
      const otroId = o && (o.de === ctx.yo ? o.para : o.de)
      const para = o?.direcciones?.[otroId]
      if (!para || etiqueta.disabled) return
      etiqueta.disabled = true
      try {
        const de = o.direcciones[ctx.yo] || (await miDireccion(ctx.yo)) || null
        const cartas = o.items.filter((it) => it.quien === ctx.yo).reduce((n, it) => n + (it.cantidad || 1), 0)
        const { descargarEtiqueta } = await import('./cambio-etiqueta.js')
        const nombre = (para.nombre || 'envio').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()
        await descargarEtiqueta({ para, de, envio: miEnvio(o, ctx.yo), cartas, seguimiento: seguimientoDe(o, ctx.yo) }, `etiqueta-envio-${nombre || 'envio'}`)
        showToast(de ? 'Etiqueta descargada: imprímela y recórtala.' : 'Etiqueta descargada. Tu dirección no está guardada: escríbela a mano en «Remitente».', 'success')
      } catch {
        showToast('No se ha podido hacer la etiqueta. Prueba otra vez.', 'error')
      } finally {
        etiqueta.disabled = false
      }
      return
    }
    // El botón de la fila de «En curso» (1535) hace lo mismo que el del trato.
    const b = e.target.closest('[data-cp-accion], [data-cp-hacer]')
    if (b && caja.contains(b)) {
      const { contexto, recargar } = contextosDeCaja.get(caja)
      const ctx = contexto()
      const o = ctx.ofertas.find((x) => x.id === b.dataset.oferta)
      if (!o) return
      const otro = ctx.perfiles.get(o.de === ctx.yo ? o.para : o.de) || { id: o.de === ctx.yo ? o.para : o.de }
      const accion = b.dataset.cpAccion || b.dataset.cpHacer
      if (accion === 'editar') return void abrirPropuesta({ sesion: ctx.sesion, otro, anterior: o, alEnviar: recargar })
      // Anular pide una segunda pulsación: no hay vuelta atrás.
      if (accion === 'anular' && !b.dataset.seguro) {
        b.dataset.seguro = '1'
        b.textContent = 'Pulsa otra vez para anular'
        return
      }
      if (accion === 'lo-tengo') {
        const otroYa = o.de === ctx.yo ? o.recibido_para_at : o.recibido_de_at
        if (otroYa && !(await confirmarCierre(o, { yo: ctx.yo, otro, cartaDe: ctx.cartaDe }))) return
      }
      // La dirección (1102): al aceptar por correo, o después si falta.
      const cajaDir = accion === 'aceptar' ? b.closest('.cp-tarjeta')?.querySelector('[data-cp-dir-aceptar]:not([hidden])')
        : accion === 'direccion' ? b.closest('.cp-tarjeta')?.querySelector('[data-cp-dir-poner]') : null
      if (cajaDir) {
        const elegida = leerElegida(cajaDir)
        if (elegida.error) return
        b.disabled = true
        const errDir = await ponerEnTrato(o.id, elegida.dir)
        if (errDir && !(accion === 'aceptar' && faltaLaMigracion(errDir))) {
          b.disabled = false
          showToast(faltaLaMigracion(errDir) ? 'La dirección todavía no se puede guardar (falta la migración 1102).' : `No se ha guardado la dirección: ${errDir.message || ''}`, 'error')
          return
        }
        if (elegida.guardar) await guardarMiDireccion(ctx.yo, elegida.dir)
        if (accion === 'direccion') {
          showToast(`Dirección puesta: ${nombreDePersona(otro)} ya puede mandártelo.`, 'success')
          return recargar()
        }
      }
      // El Bizum o PayPal (1107): al aceptar si cobras tú, o después.
      const cajaCobro = accion === 'aceptar' ? b.closest('.cp-tarjeta')?.querySelector('[data-cp-cobro-aceptar]')
        : accion === 'cobro' ? b.closest('.cp-tarjeta')?.querySelector('[data-cp-cobro-poner]') : null
      if (cajaCobro) {
        const elegido = leerCobro(cajaCobro.querySelector('[data-cp-cobro]:not([hidden])') || cajaCobro)
        if (elegido.error) { b.disabled = false; return }
        b.disabled = true
        const errCobro = await ponerCobroEnTrato(o.id, elegido.dato, COMOS_CON_DATO[o.dinero_como] ? null : elegido.como)
        if (errCobro && !(accion === 'aceptar' && faltaLaMigracion(errCobro))) {
          b.disabled = false
          showToast(faltaLaMigracion(errCobro) ? `El Bizum y el PayPal todavía no se pueden guardar (falta la migración ${COMOS_CON_DATO[o.dinero_como] ? '1107' : '1494'}).` : `No se ha guardado: ${errCobro.message || ''}`, 'error')
          return
        }
        if (elegido.guardar) await guardarMiCobro(ctx.yo, { [elegido.como]: elegido.dato })
        if (accion === 'cobro') {
          showToast(`Listo: ${nombreDePersona(otro)} ya puede pagarte.`, 'success')
          return recargar()
        }
      }
      b.disabled = true
      // Aceptar con el envío elegido (1099); las de antes, como siempre.
      const envioElegido = b.closest('.cp-tarjeta')?.querySelector('[data-cp-envio-elegir][aria-checked="true"]')?.dataset.cpEnvioElegir || null
      const rpc = accion === 'lo-tengo' ? ['cambio_lo_tengo', { p_oferta: o.id }]
        : accion === 'pagado' ? ['cambio_pagado', { p_oferta: o.id }]
        : accion === 'toque' ? ['cambio_toque', { p_oferta: o.id }]
        : accion === 'enviado' ? ['cambio_enviado', { p_oferta: o.id, p_seguimiento: b.closest('.cp-tarjeta')?.querySelector('[data-cp-seguimiento]')?.value.trim() || null }]
        : accion === 'deshacer' ? ['cambio_deshacer', { p_oferta: o.id }]
          : accion === 'aceptar' && o.envio ? ['cambio_aceptar', { p_oferta: o.id, p_envio: envioElegido }]
            : ['cambio_contestar', { p_oferta: o.id, p_accion: accion }]
      const { data, error } = await supabase.rpc(rpc[0], rpc[1])
      if (error) {
        if ($('cpCerrar')?.open) $('cpCerrar').close()
        b.disabled = false
        showToast(mensajeDe(error), 'error')
        return
      }
      const fila = Array.isArray(data) ? data[0] : data
      if (fila?.estado === 'hecha') {
        // El momento (1534): vuelan las cartas y sale «¡Trato hecho!»; al
        // cerrarlo se repinta.
        return void celebrarCierre(o, fila, { yo: ctx.yo, otro, cartaDe: ctx.cartaDe, precios: ctx.precios, recargar })
      } else {
        showToast({ aceptar: 'Aceptada. Ahora os mandáis las cartas.', rechazar: 'Rechazada.', anular: 'Anulada.', 'lo-tengo': 'Apuntado. Cuando lo confirme la otra persona, se mueven las cartas.', enviado: `Apuntado: a ${nombreDePersona(otro)} le llega el aviso de que va en camino.`, pagado: `Apuntado: a ${nombreDePersona(otro)} le llega el aviso de que ya le has pagado.`, toque: `Hecho: a ${nombreDePersona(otro)} le llega que se lo recuerdas.`, deshacer: 'Deshecho: las cartas vuelven a donde estaban.' }[accion] || 'Hecho.', 'success')
      }
      recargar()
    }
  })
}

// Las propuestas con UNA persona, para Mensajes: las vivas arriba y
// «Proponer un cambio» si no hay ninguna. `cruce`: lo que os cruzáis, para
// rellenar la propuesta nueva.
export async function pintarPropuestasCon(caja, { sesion, otro } = {}) {
  if (!caja || !sesion?.user?.id || !otro?.id) return
  hojaInyectada('css/cambio-propuesta.css')
  caja.classList.add('cp-caja')
  const yo = sesion.user.id
  const estado = { yo, sesion, ofertas: [], perfiles: new Map([[otro.id, otro]]), cartaDe: () => null }
  const recargar = () => pintarPropuestasCon(caja, { sesion, otro })
  let ofertas
  try {
    ofertas = await cargarOfertas(yo, { con: otro.id })
  } catch (err) {
    caja.innerHTML = ''
    caja.hidden = true
    return
  }
  const vivas = ofertas.filter(estaViva)
  estado.ofertas = vivas
  estado.todas = ofertas
  caja.dataset.vivas = String(vivas.length)
  // EN MENSAJES, LA TARJETA DEL TRATO (1269, PINGU eligió la recomendada:
  // «Responder» sin salir de la conversación). Es la MISMA tarjeta de Cruces →
  // «En curso» (1217) con el mismo pop-up y los mismos botones, así que lo que
  // se hace aquí y allí no puede salir distinto. Hasta la 1268 era una tira que
  // llevaba a Cruces (1100). Sin trato vivo no hay nada: «Proponer cambio» va
  // en la cabecera (1221) y lo pasado está en el historial de Cruces.
  // Las respuestas rápidas del trato de arriba (1551): las pinta Mensajes.
  const avisarRapidas = (lista) => { caja.dataset.rapidas = JSON.stringify(lista); caja.dispatchEvent(new CustomEvent('pd-rapidas', { detail: lista })) }
  if (!vivas.length) {
    caja.innerHTML = ''
    caja.hidden = true
    caja.classList.remove('cp-caja-tira')
    avisarRapidas([])
    return
  }
  ;[estado.cartaDe, estado.miDir, estado.misCobros, estado.precios] = await Promise.all([
    fichasDe(vivas.flatMap((o) => o.items)),
    vivas.some((o) => o.direcciones && vaPorCorreo(o)) ? miDireccion(yo) : null,
    vivas.some((o) => o.cobros && quienCobra(o) === yo) ? miCobro(yo) : null,
    preciosDe(vivas.flatMap((o) => o.items.map((it) => it.card_id))).catch(() => null),
  ])
  const abiertos = new Set([...caja.querySelectorAll('details.cp-trato[open]')].map((d) => d.id))
  const avisos = caja.querySelector('.toast-container')
  if (avisos) document.body.appendChild(avisos)
  const toca = (o) => estadoDe(o, yo).tono === 'toca'
  // Lo que te toca, primero (1495), como en «En curso».
  vivas.sort((x, y) => Number(!toca(x)) - Number(!toca(y)))
  caja.hidden = false
  caja.classList.add('cp-caja-tira')
  // En Mensajes la cara y el nombre sobran (ya se sabe con quién) y en su
  // sitio va en qué está, «Te toca» (`conEstado`).
  caja.innerHTML = tratosEnTarjetasHtml(vivas, [], { yo, estado, otroDe: () => otro, toca, conEstado: true })
  avisarRapidas(respuestasRapidas(vivas[0], yo))
  for (const id of abiertos) { const d = id && caja.querySelector(`details.cp-trato[id="${CSS.escape(id)}"]`); if (d) d.open = true }
  engancharAcciones(caja, () => estado, recargar)
  engancharDialogos(caja)
}

// «Das 2 cartas · recibes 20,00 €»: lo que sale y lo que entra, con el dinero.
const resumenDe = (o, yo) => `Das ${loQueEs(queRecibe(o, o.de === yo ? o.para : o.de))} · recibes ${loQueEs(queRecibe(o, yo))}`

// ── LOS TRATOS EN TARJETAS (1217, Cruces → «En curso») ──
// PINGU: los tratos en curso no van en otra pestaña ni encima de los
// cruces; van en el chip «En curso», en tarjetas como las de los cruces: con
// quién, qué es, lo que das y lo que recibes, la barra de pasos y su frase.
// Cada tarjeta es el MISMO `details.cp-linea` de siempre (con su
// `#oferta-<id>` y sus botones): abierta ocupa la fila entera y enseña el
// trato completo.
const TIPO_CORTO = { vendo: 'Venta', compro: 'Compra', cambio: 'Cambio' }
// La versión de antes de una contraoferta (1550), si vino en la misma carga.
const anteriorDe = (estado, o) => (o.anterior && estado.todas?.find((x) => x.id === o.anterior)) || null
function sinTratosHtml() {
  return `<div class="cp-sin-tratos"><span class="cp-sin-tratos-ico" aria-hidden="true">${icons.refreshCw(16)}</span><p><b>No tienes ningún trato en curso.</b><br>Cuando propongas un cambio, una venta o una compra, o te propongan uno, lo sigues aquí paso a paso.</p></div>`
}
function ladoDeTratoHtml(titulo, items, dinero, cartaDe) {
  const minis = items.slice(0, 3).map((it) => miniHtml(cartaDe(it), it)).join('')
  const mas = items.length > 3 ? `<span class="cp-trato-mas">+${items.length - 3}</span>` : ''
  const plata = dinero > 0 ? `<b class="cp-trato-dinero">${escapeHtml(euros(dinero))}</b>` : ''
  // Las cartas en abanico (1238): montadas, hasta tres y «+N», en una fila
  // siempre, para que todas las tarjetas tengan la caja del mismo alto.
  const abanico = minis ? `<span class="cp-trato-abanico">${minis}${mas}</span>` : ''
  return `<span class="cp-trato-lado"><small>${titulo}</small><span class="cp-trato-cosas">${abanico}${plata || (minis ? '' : '<span class="cp-trato-nada">Nada</span>')}</span></span>`
}
// El «?» de la cabecera de un trato (1238): lleva lo que la hoja necesita
// para contar ESE trato, y lo abre el oyente de `engancharDialogos`.
function botonAyudaHtml(o, yo, nombre) {
  const correo = o.estado === 'enviada' ? (o.envio === 'correo' ? '' : 'no') : vaPorCorreo(o) ? 'si' : 'no'
  return `<button type="button" class="cp-dlg-ico cp-dlg-ayuda" data-cp-ayuda data-cay-tipo-trato="${escapeHtml(tipoDe(o.items || [], yo))}" data-cay-correo="${correo}" data-cay-propones="${o.de === yo ? 'si' : 'no'}" data-cay-nombre="${escapeHtml(nombre)}" data-cay-paso="${pasoDeAyuda(o, yo) ?? ''}" aria-label="Cómo funciona un trato" title="Cómo funciona">${icons.helpCircle(18)}</button>`
}
function tratosEnTarjetasHtml(vivas, pasadas, { yo, estado, otroDe, toca, primeraVez = false, conEstado = false }) {
  // El pop-up de un trato (1223): el mismo para los vivos y para los del
  // historial (estos, sin botones: ya no les queda nada por hacer).
  const dialogo = (o, p, est) => `
      <dialog class="cp-trato-dialogo cp-tipo-${tipoDe(o.items || [], yo)}" aria-labelledby="ofertaT-${escapeHtml(o.id)}">
        <header class="cp-dlg-cab">
          <a class="cp-dlg-quien" href="${escapeHtml(profileUrl(p))}">${avatarHtml(p)}</a>
          <span class="cp-dlg-texto"><b id="ofertaT-${escapeHtml(o.id)}">${tituloHtml(o, yo, p)}${o.version > 1 ? ` · ${o.version}.ª versión` : ''}</b><small>${escapeHtml(haceCuanto(o.updated_at || o.created_at))}<span class="cp-dlg-conf" data-confianza="${escapeHtml(p.id)}"></span></small></span>
          <span class="cp-estado tono-${est.tono}">${escapeHtml(est.texto)}</span>
          ${estaViva(o) ? botonAyudaHtml(o, yo, nombreDePersona(p)) : ''}
          ${masHtml(o, yo, nombreDePersona(p))}
          <button type="button" class="cp-dlg-ico" data-cp-cerrar aria-label="Cerrar">${icons.x(18)}</button>
        </header>
        ${primeraVez && estaViva(o) ? franjaHtml({ recibida: o.estado === 'enviada' && o.de !== yo, frase: 'Arriba, lo que os cambiáis; debajo, en qué paso vais (tócalo para verlos todos) y lo que te toca, con su botón abajo. El «?» te lo cuenta entero.', paso: pasoDeAyuda(o, yo) }) : ''}
        ${tarjetaHtml(o, { yo, otro: p, cartaDe: estado.cartaDe, miDir: estado.miDir, misCobros: estado.misCobros, masFuera: true, precios: estado.precios, anterior: anteriorDe(estado, o) })}
      </dialog>`
  const tarjeta = (o) => {
    const p = otroDe(o)
    const est = estadoDe(o, yo, nombreDePersona(p))
    const das = (o.items || []).filter((it) => it.quien === yo)
    const recibes = (o.items || []).filter((it) => it.quien !== yo)
    // La barra, de los pasos de ESTE trato (1495): hechos en verde y lo que
    // toca ahora en el color del tipo.
    const pasosT = pasosDelTrato(o, yo, nombreDePersona(p))
    const ahora = pasosT.find((x) => x.estado === 'ahora')
    const tipo = tipoDe(o.items || [], yo)
    const como = o.envio_tipo === 'mano' || o.envio === 'mano' ? 'En mano' : o.envio === 'correo' ? 'Por correo' : ''
    // «Te toca: págale 57,06 €», corto; esperando, la frase entera.
    const pie = toca(o) && est.corto ? `<b>Te toca:</b> ${escapeHtml(est.corto[0].toLowerCase() + est.corto.slice(1))}` : escapeHtml(est.frase || est.texto)
    // Una FILA por trato con SU CAMINO (1535, «Tratos más visuales»): quién y
    // el tipo, a la derecha lo que te llega (o lo que das) en abanico, debajo
    // el camino en pequeño y «Te toca» con su botón. «Recibido» se hace desde
    // la fila; lo que necesita ver el trato (pagar con su Bizum, poner el
    // número del envío, elegir cómo aceptar) abre el trato con su verbo.
    const verRecibes = recibes.length || queRecibe(o, yo).dinero > 0 || !das.length
    const pop = dialogo(o, p, est)
    const [, accion = '', texto = ''] = /<div class="cp-t-pie[^"]*"><button[^>]*data-cp-accion="([^"]+)"[^>]*>([\s\S]*?)<\/button>/.exec(pop) || []
    const VERBO = { pagado: 'Pagar', enviado: 'Enviarlo', aceptar: 'Verla', direccion: 'Poner tu dirección', cobro: 'Decir cómo cobras' }
    const hacer = !toca(o) ? `<span class="cp-linea-ver">Ver</span>`
      : accion === 'lo-tengo' ? `<button type="button" class="btn-primary cp-trato-hacer" data-cp-hacer="lo-tengo" data-oferta="${escapeHtml(o.id)}">${texto}</button>`
        : `<span class="cp-linea-ver cp-trato-verbo">${escapeHtml(VERBO[accion] || 'Verlo')}</span>`
    return `<details class="cp-linea cp-trato cp-tipo-${tipo}${toca(o) ? ' cp-toca' : ''}" id="oferta-${escapeHtml(o.id)}">
      <summary>
        <span class="cp-trato-cab"><span class="cp-trato-quien"><b>${nombreEnlace(p)}</b><small>${escapeHtml([como, haceCuanto(o.updated_at || o.created_at)].filter(Boolean).join(' · '))}</small></span><span class="cp-trato-tipo">${TIPO_CORTO[tipo]}</span>${conEstado ? `<span class="cp-estado tono-${est.tono}">${escapeHtml(est.texto)}</span>` : ''}</span>
        <span class="cp-trato-lados">${verRecibes ? ladoDeTratoHtml('Recibes', recibes, queRecibe(o, yo).dinero, estado.cartaDe) : ladoDeTratoHtml('Das', das, queRecibe(o, p.id).dinero, estado.cartaDe)}</span>
        ${(conEstado ? rutaConNombresHtml : (ps, at) => rutaHtml(ps, p, { clase: 'cp-t-ruta cp-trato-pasos', atributos: at }))(pasosT, `role="img" aria-label="${ahora ? `Paso ${pasosT.indexOf(ahora) + 1} de ${pasosT.length}: ${escapeHtml(ahora.titulo)}` : `${pasosT.filter((x) => x.estado === 'si').length} de ${pasosT.length} pasos hechos`}"`)}
        <span class="cp-trato-pie"><small>${pie}</small>${hacer}</span>
      </summary>
      ${pop}
    </details>`
  }
  const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '')
  // EL HISTORIAL (1223, en vez de «Los anteriores»): lo que tienes por
  // valorar delante; luego por meses, cada uno con las miniaturas de lo que
  // diste y lo que recibiste y su estado en color. De serie, solo los hechos
  // (PINGU eligió la recomendada); «Todos» enseña también los que no salieron.
  // Cada fila abre su trato en el pop-up, para leerlo.
  const hechos = pasadas.filter((o) => o.estado === 'hecha')
  const deSerie = hechos.length ? 'hechos' : 'todos'
  const mesDe = (iso) => {
    const d = new Date(iso || Date.now())
    const m = d.toLocaleDateString('es-ES', { month: 'long' })
    return `${m[0].toUpperCase()}${m.slice(1)}${d.getFullYear() !== new Date().getFullYear() ? ` de ${d.getFullYear()}` : ''}`
  }
  const como = (o) => [TIPO_CORTO[tipoDe(o.items || [], yo)], o.envio === 'mano' || o.envio_tipo === 'mano' ? 'en mano' : o.envio === 'correo' ? 'por correo' : ''].filter(Boolean).join(' · ')
  const lado = (items, dinero) => [...items.slice(0, 2).map((it) => miniHtml(estado.cartaDe(it), it)), items.length > 2 ? `<span class="cp-trato-mas">+${items.length - 2}</span>` : '', dinero > 0 ? `<b class="cp-hist-dinero">${escapeHtml(euros(dinero))}</b>` : ''].join('')
  const fila = (o) => {
    const p = otroDe(o)
    const est = estadoDe(o, yo, nombreDePersona(p))
    const das = (o.items || []).filter((it) => it.quien === yo)
    const recibes = (o.items || []).filter((it) => it.quien !== yo)
    return `<details class="cp-hist${o.estado === 'hecha' ? ' cp-hist-hecho' : ''}" id="oferta-${escapeHtml(o.id)}">
      <summary>${avatarHtml(p)}<span class="cp-hist-quien"><b>${nombreEnlace(p)}</b><small>${escapeHtml(como(o))}</small></span><span class="cp-hist-cosas" aria-hidden="true">${lado(das, queRecibe(o, p.id).dinero)}<span class="cp-hist-flecha">⇄</span>${lado(recibes, queRecibe(o, yo).dinero)}</span><span class="cp-estado tono-${est.tono}">${escapeHtml(est.texto)}</span><small class="cp-hist-dia">${escapeHtml(fecha(o.updated_at || o.created_at))}</small></summary>
      ${dialogo(o, p, est)}
    </details>`
  }
  const porValorar = pasadas.filter((o) => o.porValorar)
  const grupos = []
  for (const o of pasadas) {
    const m = mesDe(o.updated_at || o.created_at)
    if (grupos.at(-1)?.mes !== m) grupos.push({ mes: m, ofertas: [] })
    grupos.at(-1).ofertas.push(o)
  }
  const chip = (v, texto, n) => `<button type="button" class="cp-hist-chip" data-cp-hist="${v}" aria-pressed="${v === deSerie}">${texto} <small>${n}</small></button>`
  const historial = pasadas.length ? `<section class="cp-historial" data-hist="${deSerie}" aria-label="Historial de tratos">
      <header class="cp-hist-cab"><h3>Historial</h3>${hechos.length && hechos.length < pasadas.length ? `<span class="cp-hist-chips" role="group" aria-label="Qué tratos">${chip('hechos', 'Hechos', hechos.length)}${chip('todos', 'Todos', pasadas.length)}</span>` : ''}<a class="cp-hist-rep" href="/perfil?ver=cambios" data-confianza="${escapeHtml(yo)}"></a></header>
      ${porValorar.map((o) => `<div class="cp-hist-valorar">${valorarHtml(o.confirmacion, nombreDePersona(otroDe(o)))}</div>`).join('')}
      ${grupos.map((g) => `<div class="cp-hist-mes${g.ofertas.some((o) => o.estado === 'hecha') ? ' con-hechos' : ''}"><p class="cp-hist-mes-t">${escapeHtml(g.mes)}</p>${g.ofertas.map(fila).join('')}</div>`).join('')}
    </section>` : ''
  // En Cruces, «Te toca» arriba y «Esperando» debajo (1496); en Mensajes, sin rótulos.
  const tocan = vivas.filter(toca)
  const esperan = vivas.filter((o) => !toca(o))
  const rotulo = (t, n) => (conEstado ? '' : `<p class="cp-tratos-rot">${t} · ${n}</p>`)
  const filas = `${tocan.length ? rotulo('Te toca', tocan.length) + tocan.map(tarjeta).join('') : ''}${esperan.length ? rotulo('Esperando', esperan.length) + esperan.map(tarjeta).join('') : ''}`
  return `${vivas.length ? `<div class="cp-tratos">${filas}</div>` : sinTratosHtml()}${historial}`
}

// «Tus cambios», para Deseos y cambios: los vivos en tarjeta y los demás
// en una lista corta.
// EL TRATO EN SU POP-UP (1223, PINGU eligió la A): la tarjeta de «En curso»
// sigue siendo el `details.cp-linea` de siempre (con su `#oferta-<id>`, y
// abierto se vuelve a abrir al repintar), pero lo de dentro es un `dialog`
// centrado (hoja desde abajo en el móvil) que se abre y se cierra con él. Va
// DENTRO de la caja para que los botones sigan pasando por su oyente.
function engancharDialogos(caja) {
  if (caja.dataset.cpDialogos) return
  caja.dataset.cpDialogos = '1'
  caja.addEventListener('toggle', (e) => {
    const d = e.target
    if (!(d instanceof HTMLDetailsElement) || !d.matches('details.cp-trato, details.cp-hist')) return
    const dlg = d.querySelector(':scope > dialog.cp-trato-dialogo')
    if (!dlg) return
    if (d.open && !dlg.open) {
      dlg.showModal()
      // Si había un aviso a la vista (un «Deshacer»), que siga pulsable.
      const avisos = document.querySelector('body > .toast-container')
      if (avisos?.childElementCount) dlg.appendChild(avisos)
      import('./cambios-hechos.js').then((m) => m.ponerConfianza(dlg)).catch(() => {})
    } else if (!d.open && dlg.open) dlg.close()
  }, true)
  // Cerrar el pop-up (Esc, la X o el fondo) cierra su tarjeta.
  caja.addEventListener('close', (e) => {
    const dlg = e.target
    if (dlg instanceof HTMLDialogElement && dlg.matches('.cp-trato-dialogo')) {
      const d = dlg.closest('details.cp-trato, details.cp-hist')
      if (d?.open) d.open = false
    }
  }, true)
  caja.addEventListener('click', (e) => {
    // Hechos / Todos del historial: lo esconde la hoja, sin repintar.
    const h = e.target.closest?.('[data-cp-hist]')
    if (h) {
      const sec = h.closest('.cp-historial')
      if (sec) sec.dataset.hist = h.dataset.cpHist
      for (const x of sec?.querySelectorAll('[data-cp-hist]') || []) x.setAttribute('aria-pressed', String(x === h))
      return
    }
    const ayuda = e.target.closest?.('[data-cp-ayuda]')
    if (ayuda) return void abrirDesdeBoton(ayuda)
    if (e.target.closest?.('[data-cay-entendido]')) return quitarFranjas(caja)
    const dlg = e.target.closest?.('dialog.cp-trato-dialogo')
    if (!dlg) return
    if (e.target === dlg || e.target.closest('[data-cp-cerrar]')) dlg.close()
  })
}

export async function pintarMisCambios(caja, { sesion, tarjetas = false } = {}) {
  if (!caja || !sesion?.user?.id) return
  hojaInyectada('css/cambio-propuesta.css')
  caja.classList.add('cp-mis')
  caja.classList.toggle('cp-mis-tarjetas', tarjetas)
  const yo = sesion.user.id
  const estado = { yo, sesion, ofertas: [], perfiles: new Map(), cartaDe: () => null }
  const recargar = () => pintarMisCambios(caja, { sesion, tarjetas })
  let ofertas
  try {
    ofertas = await cargarOfertas(yo)
  } catch (err) {
    caja.innerHTML = err.sinMigracion ? '' : `<p class="subtext">${escapeHtml(mensajeDe(err))}</p>`
    caja.hidden = !caja.innerHTML
    return
  }
  // En tarjetas (Cruces → «En curso», 1217) la caja la enseña el chip: sin
  // tratos dice que no hay, no desaparece.
  if (!ofertas.length) { caja.innerHTML = tarjetas ? sinTratosHtml() : ''; caja.hidden = !tarjetas; caja.dataset.vivas = '0'; return }
  // «¿Qué tal fue?» en los hechos que no has valorado (1105): la valoración
  // vive en su cambio hecho (`trade_confirmations`, 795).
  const confs = await confirmacionesPorId(ofertas.filter((o) => o.estado === 'hecha' && o.confirmacion).map((o) => o.confirmacion))
  for (const o of ofertas) {
    const c = confs.get(o.confirmacion)
    o.porValorar = Boolean(c && c.hecho_a_at && c.hecho_b_at && !miValoracion(c, yo))
  }
  estado.ofertas = ofertas
  estado.todas = ofertas
  estado.perfiles = await perfilesDe(ofertas.map((o) => (o.de === yo ? o.para : o.de)))
  const vivas = ofertas.filter(estaViva)
  const pasadas = ofertas.filter((o) => !estaViva(o))
  // Cuántos tratos siguen vivos, para la banda de Cruces (1213).
  caja.dataset.vivas = String(vivas.length)
  ;[estado.cartaDe, estado.miDir, estado.misCobros, estado.precios] = await Promise.all([
    // Las del historial también llevan sus miniaturas (1223): las 40 últimas.
    fichasDe([...vivas, ...(tarjetas ? pasadas.slice(0, 40) : [])].flatMap((o) => o.items)),
    vivas.some((o) => o.direcciones && vaPorCorreo(o)) ? miDireccion(yo) : null,
    vivas.some((o) => o.cobros && quienCobra(o) === yo) ? miCobro(yo) : null,
    // Lo que vale hoy en Cardmarket (1499), solo de los vivos.
    preciosDe(vivas.flatMap((o) => o.items.map((it) => it.card_id))).catch(() => null),
  ])
  const otroDe = (o) => estado.perfiles.get(o.de === yo ? o.para : o.de) || { id: o.de === yo ? o.para : o.de }
  caja.hidden = false
  // «EN CURSO» (1100): lo que espera algo de ti, primero; cada trato con lo
  // que es, en qué está y sus botones. Se llega desde la tira de Mensajes
  // y desde los avisos con `#oferta-<id>`, que lo abre.
  const toca = (o) => estadoDe(o, yo).tono === 'toca' || o.porValorar
  const pide = (o) => (toca(o) ? 0 : 1)
  vivas.sort((a, b) => pide(a) - pide(b))
  // Lo que estaba abierto sigue abierto al repintar (tras aceptar, enviar…):
  // si no, el trato en el que estás se pliega debajo del dedo.
  const abiertos = new Set([...caja.querySelectorAll('details.cp-linea[open]')].map((d) => d.id))
  // Un aviso pintado dentro del pop-up (toast.js) no se va con el repintado.
  const avisos = caja.querySelector('.toast-container')
  if (avisos) document.body.appendChild(avisos)
  // La franja de la primera vez (1238): a quien no ha cerrado ningún trato.
  const primeraVez = tarjetas && vivas.length > 0 && tocaPrimeraVez(ofertas)
  if (primeraVez) hojaInyectada('css/cambio-ayuda.css')
  if (tarjetas) caja.innerHTML = tratosEnTarjetasHtml(vivas, pasadas, { yo, estado, otroDe, toca, primeraVez })
  else caja.innerHTML = `<h2 class="section-title cp-mis-titulo">${vivas.length ? `En curso · ${vivas.length}` : 'Tus cambios'}</h2>
    ${vivas.map((o) => {
      const p = otroDe(o)
      const est = estadoDe(o, yo, nombreDePersona(p))
      return `<details class="cp-linea${toca(o) ? ' cp-toca' : ''}" id="oferta-${escapeHtml(o.id)}"${toca(o) ? ' open' : ''}>
        <summary>${avatarHtml(p)}<span class="cp-linea-texto"><b>${tituloHtml(o, yo, p)}</b><small>${escapeHtml(resumenDe(o, yo))}</small>${est.frase ? `<small class="cp-linea-frase">${escapeHtml(est.frase)}</small>` : ''}</span><span class="cp-estado tono-${est.tono}">${escapeHtml(est.texto)}</span><span class="cp-linea-ver" aria-hidden="true">Ver</span></summary>
        <div class="cp-con"><a class="cp-con-quien" href="${escapeHtml(profileUrl(p))}">${avatarHtml(p)}<span>${escapeHtml(nombreDePersona(p))}</span></a>${o.conversacion ? `<a class="link-btn" href="/mensajes.html?c=${escapeHtml(o.conversacion)}">Escribirle</a>` : ''}</div>${tarjetaHtml(o, { yo, otro: p, cartaDe: estado.cartaDe, miDir: estado.miDir, misCobros: estado.misCobros, precios: estado.precios, anterior: anteriorDe(estado, o) })}
      </details>`
    }).join('')}
    ${pasadas.length ? `<details class="cp-pasadas"${pasadas.some((o) => o.porValorar) ? ' open' : ''}><summary>Los anteriores · ${pasadas.length}</summary><ul>${pasadas.map((o) => {
      const p = otroDe(o)
      const est = estadoDe(o, yo, nombreDePersona(p))
      return `<li class="cp-pasada"><span>${avatarHtml(p)} <b>${escapeHtml(nombreDePersona(p))}</b> · ${escapeHtml(resumenDe(o, yo).toLowerCase())}</span><span class="cp-estado tono-${est.tono}">${escapeHtml(est.texto)}</span>${o.porValorar ? valorarHtml(o.confirmacion, nombreDePersona(p)) : ''}</li>`
    }).join('')}</ul></details>` : ''}`
  // Solo los vivos: uno que se acaba de cerrar pasa al historial y no se
  // vuelve a abrir solo (1223).
  if (tarjetas) for (const id of abiertos) { const d = id && caja.querySelector(`details.cp-trato[id="${CSS.escape(id)}"]`); if (d) d.open = true }
  engancharAcciones(caja, () => estado, recargar)
  engancharValorar(caja)
  if (tarjetas) {
    engancharDialogos(caja)
    // La reputación de la cabecera del historial (la tuya).
    import('./cambios-hechos.js').then((m) => m.ponerConfianza(caja.querySelector('.cp-hist-cab'))).catch(() => {})
  }
  // Llegar con `#oferta-<id>` (la tira de Mensajes, un aviso) lo abre; y
  // también si cambia con la página ya abierta (no se recarga).
  const abrirPedida = () => {
    const pedida = location.hash.startsWith('#oferta-') ? caja.querySelector(`[id="${CSS.escape(location.hash.slice(1))}"]`) : null
    if (!pedida) return
    pedida.open = true
    pedida.scrollIntoView({ block: 'start' })
  }
  // Cada repintado vuelve a abrir el pedido (1217: Cruces repinta «En curso»
  // al llegar el `#`, y un repintado lo cerraba); el oyente, una vez.
  if (tarjetas || !caja.dataset.cpSaltado) abrirPedida()
  if (!caja.dataset.cpSaltado) {
    caja.dataset.cpSaltado = '1'
    window.addEventListener('hashchange', abrirPedida)
  }
}

// Cuántas copias de cada carta tiene reservadas cada persona (en un cambio
// aceptado): `user_id|card_id` → n. Null si no se sabe.
export async function reservadasDe(cardIds) {
  const { data, error } = await supabase.rpc('cambios_reservadas', { p_cards: cardIds })
  if (error) return null
  return new Map((data || []).map((r) => [`${r.user_id}|${r.card_id}`, Number(r.cantidad) || 0]))
}
