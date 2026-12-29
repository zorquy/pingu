import { supabase } from './supabase.js'
import { getSession, getProfile, profileUrl, getInitial, avatarStyle, signOut, uploadProfileImage } from './app.js'
import { urlParaCss, escapeHtml } from './html.js'
import { icons } from './icons.js'
import { showToast } from './toast.js'
import { caraDelPanel, instagramDe } from './tiendas-puro.js'

const $ = (id) => document.getElementById(id)
const CARAS = ['tdCargando', 'tdCerrado', 'tdEntrar', 'tdEquipo', 'tdPanel']
const PESTANAS = ['hoy', 'stock', 'ofertas', 'ventas', 'torneos', 'escaparate', 'datos']

for (const el of document.querySelectorAll('[data-icono-parte]')) el.innerHTML = icons[el.dataset.iconoParte]?.(18) || ''
for (const el of document.querySelectorAll('[data-icono]')) el.innerHTML = icons[el.dataset.icono]?.(28) || ''

function cara(id) {
  for (const c of CARAS) $(c)?.classList.toggle('hidden', c !== id)
}

// El stock (1068) entra por `import()` la primera vez que se abre.
let stockMontado = null
function montarStockSiToca(v) {
  if (v !== 'stock' || stockMontado) return stockMontado
  stockMontado = import('./tienda-stock.js')
    .then((m) => { m.montarStock($('tdStock'), { perfil }); return m })
    .catch(() => { stockMontado = null; $('tdStock').innerHTML = '<p class="subtext">No se ha podido abrir el stock. Recarga la página.</p>' })
  return stockMontado
}

// Las dos partes del Stock (1745): la lista y los álbumes, que entran por `import()` al abrirlos.
function parteDelStock(cual, album = null) {
  const albumes = cual === 'albumes'
  $('tdAlbumes').classList.toggle('hidden', !albumes)
  $('tdStock').classList.toggle('hidden', albumes)
  for (const a of document.querySelectorAll('[data-stock-parte]')) a.toggleAttribute('aria-current', false)
  document.querySelector(`[data-stock-parte="${albumes ? 'albumes' : 'lista'}"]`)?.setAttribute('aria-current', 'page')
  if (!albumes) {
    const u = new URL(location.href)
    u.searchParams.delete('parte')
    u.searchParams.delete('album')
    return history.replaceState(history.state, '', u)
  }
  import('./tienda-albumes.js')
    .then((m) => m.montarAlbumes($('tdAlbumes'), { perfil, album }))
    .catch(() => { $('tdAlbumes').innerHTML = '<p class="subtext">No se han podido abrir tus álbumes. Recarga la página.</p>' })
}
for (const a of document.querySelectorAll('[data-stock-parte]')) {
  a.addEventListener('click', (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    parteDelStock(a.dataset.stockParte)
  })
}
// «Verlo», después de meter cartas desde la lista.
document.addEventListener('pokedoc:tienda-album', (e) => parteDelStock('albumes', e.detail))

// El Panel (1073; «Hoy» hasta la 1074), igual: sus cifras.
let hoyMontado = false
function montarHoySiToca(v) {
  if (v !== 'hoy' || hoyMontado) return
  hoyMontado = true
  import('./tienda-hoy.js')
    .then(({ montarHoy }) => montarHoy($('tdHoy')))
    .catch(() => { hoyMontado = false; $('tdHoy').innerHTML = '<p class="subtext">No se han podido traer tus cifras. Recarga la página.</p>' })
}

// Un aviso del Panel lleva al Stock con su filtro puesto.
function stockFiltrado(clave) {
  pestana('stock')
  Promise.all([stockMontado, import('./tienda-hoy.js')]).then(([m, h]) => m?.filtrarStock(h.FILTROS_DE_AVISO[clave] || {}))
}

const planDeLaTienda = () => import('./tienda-plan.js').catch(() => null)
let planMontado = false
function montarPlanSiToca(v) {
  if (v !== 'datos' || planMontado) return
  planMontado = true
  planDeLaTienda().then((m) => m?.montarTuPlan($('plan')))
}

// Las ofertas (1250) y, en Datos, cómo cobras: igual, la primera vez.
let ofertasMontadas = false
let cobrosMontados = false
function montarOfertasSiToca(v) {
  if (v === 'datos' && !cobrosMontados) {
    cobrosMontados = true
    import('./tienda-ofertas.js').then(({ montarCobros }) => montarCobros($('tdCobros'))).catch(() => { cobrosMontados = false })
  }
  if (v !== 'ofertas' || ofertasMontadas) return
  ofertasMontadas = true
  import('./tienda-ofertas.js')
    .then(({ montarOfertas }) => montarOfertas($('tdOfertas')))
    .catch(() => { ofertasMontadas = false; $('tdOfertas').innerHTML = '<p class="subtext">No se han podido abrir tus ofertas. Recarga la página.</p>' })
}

// Las ventas (1072), igual: por `import()` la primera vez.
let ventasMontadas = false
function montarVentasSiToca(v) {
  if (v !== 'ventas' || ventasMontadas) return
  ventasMontadas = true
  // Sin Puesto, Ventas es la pantalla de «es de…» (1429); lo vendido sigue ahí.
  planDeLaTienda().then(async (m) => {
    if (!m || await m.abre('ventas')) return montarVentas()
    m.candadoEnSitio($('tdVentas'), 'ventas', await m.cargarPlan())
  })
}
function montarVentas() {
  import('./tienda-ventas.js')
    .then(({ montarVentas }) => montarVentas($('tdVentas'), { perfil }))
    .catch(() => { ventasMontadas = false; $('tdVentas').innerHTML = '<p class="subtext">No se han podido abrir tus ventas. Recarga la página.</p>' })
}

// Los torneos (1331, G11), igual: por `import()` la primera vez.
let torneosMontados = false
function montarTorneosSiToca(v) {
  if (v !== 'torneos' || torneosMontados) return
  torneosMontados = true
  import('./tienda-torneos.js')
    .then(({ montarTorneos }) => montarTorneos($('tdTorneos'), { perfil }))
    .catch(() => { torneosMontados = false; $('tdTorneos').innerHTML = '<p class="subtext">No se han podido abrir tus torneos. Recarga la página.</p>' })
}

const mostrador = () => import('./tienda-mostrador.js')
function abrirVender(filas = []) {
  mostrador().then((m) => m.abrirVenderRapido({ filas })).catch(() => showToast('No se ha podido abrir Vender. Recarga la página.', 'error'))
}
document.addEventListener('pokedoc:tienda-vender', (e) => abrirVender(e.detail || []))
function abrirComprar() {
  mostrador().then((m) => m.abrirComprarRapido()).catch(() => showToast('No se ha podido abrir Comprar. Recarga la página.', 'error'))
}
document.addEventListener('pokedoc:tienda-comprar', () => abrirComprar())
function abrirCambio() {
  mostrador().then((m) => m.abrirCambioRapido()).catch(() => showToast('No se ha podido abrir Cambio. Recarga la página.', 'error'))
}

// La lupa de arriba (1071): al Stock, con el cursor en su buscador.
function buscarEnStock() {
  pestana('stock')
  Promise.resolve(stockMontado).then(() => document.querySelector('[data-tds-q]')?.focus())
}

let qrMontado = false
async function montarEscaparateSiToca(v) {
  if (v !== 'escaparate' || qrMontado || !perfil?.username) return
  qrMontado = true
  const url = `https://pokedoc.es/tiendas/${encodeURIComponent(perfil.username)}`
  const { svgQR } = await import('./qr.js')
  // El QR lleva `utm_source=qr`: el Panel cuenta aparte las visitas que llegan de él (1073).
  $('tdQr').innerHTML = svgQR(`${url}?utm_source=qr`, { tam: 220 })
  $('tdEnlace').innerHTML = escapeHtml(url.replace('https://', '')).replace(/\//g, '/<wbr>')
  for (const b of document.querySelectorAll('[data-icono-esc]')) if (!b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', icons[b.dataset.iconoEsc]?.(20) || '')
  $('tdCartelNombre').textContent = perfil.display_name || perfil.username
  // Y debajo, el escaparate de verdad (1078): lo mismo que ve la gente.
  const sesion = await getSession()
  const previa = () => import('./perfil-tienda.js')
    .then((m) => m.montarPerfilTienda($('tdEscaparatePrevia'), perfil, sesion, { previa: true }))
    .catch(() => { $('tdEscaparatePrevia').innerHTML = '<p class="subtext">No se ha podido enseñar tu escaparate. Ábrelo con «Abrirlo como lo ve la gente».</p>' })
  previa()
  import('./tienda-novedades.js')
    .then((m) => { m.oyentesDeNovedades($('tdNovedades')); return m.montarNovedades($('tdNovedades'), { tiendaId: perfil.id, alCambiar: previa }) })
    .catch(() => {})
}

// «Cómo cobras» y «Tu plan» (1712) están dentro de Datos y llegan por
// `import()`: se baja hasta ellos cuando ya miden algo.
function bajarA(id, veces = 20) {
  const el = $(id)
  if (el && !el.hidden && el.offsetHeight > 40) return el.scrollIntoView({ block: 'start' })
  if (veces > 0) setTimeout(() => bajarA(id, veces - 1), 150)
}

// Los mensajes sin leer, en la pestaña de Pedidos: lo que dice el sobre de arriba.
function pintarSinLeer() {
  const chapa = $('navMsgBadge')
  const n = chapa && !chapa.classList.contains('hidden') ? chapa.textContent.trim() : ''
  for (const b of document.querySelectorAll('[data-td-mensajes]')) { if (b.textContent !== n) b.textContent = n; b.hidden = !n }
}
const arriba = document.querySelector('.nav-right')
if (arriba) new MutationObserver(pintarSinLeer).observe(arriba, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] })

function pestana(cual) {
  const v = PESTANAS.includes(cual) ? cual : 'hoy'
  montarStockSiToca(v)
  if (v === 'stock' && !$('tdAlbumes').classList.contains('hidden')) parteDelStock('lista')
  montarVentasSiToca(v)
  montarTorneosSiToca(v)
  montarOfertasSiToca(v)
  montarPlanSiToca(v)
  montarHoySiToca(v)
  montarEscaparateSiToca(v).catch(() => {})
  for (const b of document.querySelectorAll('[data-td]')) {
    b.setAttribute('aria-selected', String(b.dataset.td === v))
    b.classList.toggle('activa', b.dataset.td === v)
  }
  for (const h of document.querySelectorAll('[data-td-hoja]')) h.classList.toggle('hidden', h.dataset.tdHoja !== v)
  // La cabecera solo en el Panel (1078): la pinta el CSS con esto.
  $('tdPanel').dataset.tab = v
  // Y en <html>, para lo de fuera del panel (la lupa de arriba, 1086).
  document.documentElement.dataset.tdVer = v
  const url = new URL(location.href)
  if (v === 'hoy') url.searchParams.delete('ver')
  else url.searchParams.set('ver', v)
  url.searchParams.delete('buscar')
  url.searchParams.delete('vender')
  url.searchParams.delete('comprar')
  url.searchParams.delete('cambio')
  url.searchParams.delete('mostrador')
  url.searchParams.delete('caja')
  url.searchParams.delete('lotes')
  url.searchParams.delete('porponer')
  url.searchParams.delete('filtro')
  url.searchParams.delete('parte')
  url.searchParams.delete('album')
  history.replaceState(null, '', url)
  // Las barras de la tienda (js/tienda-marco.js) marcan la misma.
  document.dispatchEvent(new CustomEvent('pokedoc:tienda-ver', { detail: v }))
}

let tienda = null
let perfil = null

function pintarCabecera() {
  $('tdNombre').textContent = perfil.display_name || perfil.username || 'Tu tienda'
  const hora = new Date().getHours()
  $('tdSaludo').textContent = hora < 6 ? 'Buenas noches' : hora < 13 ? 'Buenos días' : hora < 21 ? 'Buenas tardes' : 'Buenas noches'
  $('tdDonde').textContent = [tienda?.ciudad, tienda?.direccion].filter(Boolean).join(' · ') || (perfil.username ? `@${perfil.username}` : '')
  for (const logo of [$('tdLogo'), $('tdLogoDatos')]) {
    if (!logo) continue
    logo.textContent = perfil.avatar_url ? '' : getInitial(perfil.display_name || perfil.username || 'T')
    logo.setAttribute('style', avatarStyle(perfil))
  }
  pintarPortada()
  const ojo = document.querySelector('[data-icono-eye]')
  if (ojo && !ojo.innerHTML) ojo.innerHTML = icons.eye(18)
  if ($('tdVerPerfil2')) $('tdVerPerfil2').href = profileUrl(perfil)
}

function pintarPortada() {
  const caja = $('tdPortada')
  if (!caja) return
  const url = urlParaCss(perfil.banner_url)
  caja.style.backgroundImage = url ? `url('${url}')` : ''
  caja.classList.toggle('td-portada-vacia', !url)
  $('tdCambiarPortada').textContent = url ? 'Cambiar la portada' : 'Poner una portada'
  $('tdQuitarPortada').classList.toggle('hidden', !url)
}

function pintarDatos() {
  $('tdDatoNombre').value = perfil.display_name || ''
  $('tdDatoCiudad').value = tienda?.ciudad || ''
  $('tdDatoDireccion').value = tienda?.direccion || ''
  $('tdDatoHorario').value = tienda?.horario || ''
  const conIg = Boolean(tienda) && 'instagram' in tienda
  const ig = conIg ? tienda.instagram || instagramDe(tienda.web) : null
  $('tdDatoWeb').value = conIg && instagramDe(tienda.web) ? '' : tienda?.web || ''
  $('tdDatoInstagram').value = ig ? `@${ig}` : ''
  $('tdDatoInstagram').closest('label').classList.toggle('hidden', Boolean(tienda) && !conIg)
  $('tdDatoPrecio').checked = tienda?.precio_visible !== false
  $('tdCuentaEmail').textContent = correo || ''
}

let correo = ''

async function arrancar() {
  const sesion = await getSession()
  perfil = sesion ? await getProfile(sesion.user.id) : null
  correo = sesion?.user?.email || ''
  const toca = caraDelPanel({ sesion, perfil })
  if (toca !== 'tdPanel') return cara(toca)

  const { data } = await supabase.from('tiendas').select('*').eq('user_id', sesion.user.id).maybeSingle()
  tienda = data || null
  pintarCabecera()
  pintarDatos()
  cara('tdPanel')
  planDeLaTienda().then((m) => m?.pintarCabecera({ chapa: $('tdChapa'), banda: $('tdBanda') }))
  const params = new URLSearchParams(location.search)
  if (params.has('buscar')) buscarEnStock()
  else if (params.get('ver') === 'stock' && params.get('filtro')) stockFiltrado(params.get('filtro'))
  else pestana(params.get('ver'))
  if (params.get('ver') === 'stock' && params.get('parte') === 'albumes') parteDelStock('albumes', params.get('album'))
  // Una etiqueta tuya escaneada (1253, /s/<tú>/<SKU>): esa línea del stock.
  if (params.get('sku')) {
    pestana('stock')
    montarStockSiToca('stock')?.then((m) => m?.abrirPorSku(params.get('sku').toUpperCase()))
  }
  // Lo comprado por poner a la venta (1255), desde la pastilla del Panel.
  if (params.has('porponer')) {
    pestana('stock')
    montarStockSiToca('stock')?.then((m) => m?.abrirPorPoner())
  }
  if (params.has('vender')) abrirVender()
  if (params.has('comprar')) abrirComprar()
  if (params.has('cambio')) abrirCambio()
  if (params.has('mostrador')) mostrador().then((m) => m.abrirMostrador()).catch(() => {})
  if (params.has('caja')) mostrador().then((m) => m.abrirCajaDeHoy()).catch(() => {})
  if (params.has('lotes')) mostrador().then((m) => m.abrirLotesPorDesglosar()).catch(() => {})
}

document.addEventListener('pokedoc:tienda-ir', (e) => pestana(e.detail))

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-ver]')
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return
  if ($('tdPanel')?.classList.contains('hidden')) return
  if (new URL(a.href, location.href).pathname.replace(/\.html$/, '') !== '/tienda') return
  if (['mostrador', 'comprar', 'cambio', 'vender', 'caja', 'lotes'].includes(a.dataset.ver)) return
  e.preventDefault()
  $('navUserDropdown')?.classList.add('hidden')
  if (a.dataset.filtro) stockFiltrado(a.dataset.filtro)
  else if (a.hasAttribute('data-buscar')) buscarEnStock()
  else pestana(a.dataset.ver)
  // La pastilla del Panel (1255): el Stock con «Por poner a la venta» abierto.
  if (a.hasAttribute('data-porponer')) montarStockSiToca('stock')?.then((m) => m?.abrirPorPoner())
  window.scrollTo({ top: 0 })
  if (a.hash) bajarA(a.hash.slice(1))
})

$('tdPestanas')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-td]')
  if (b) pestana(b.dataset.td)
})

// Compartir el enlace (1088): la hoja del sistema; sin ella, se copia.
$('tdCompartir')?.addEventListener('click', async () => {
  const url = `https://${$('tdEnlace').textContent}`
  if (navigator.share) {
    try { await navigator.share({ title: perfil?.display_name || 'Mi tienda en PokeDoc', url }) } catch {}
    return
  }
  navigator.clipboard?.writeText(url).then(() => showToast('Enlace copiado.', 'success'), () => showToast(url))
})
$('tdCopiar')?.addEventListener('click', () => {
  const url = `https://${$('tdEnlace').textContent}`
  navigator.clipboard?.writeText(url).then(() => showToast('Enlace copiado.', 'success'), () => showToast(url))
})
// Imprimir solo el cartel: la clase la lee la hoja de impresión de tienda.css.
$('tdImprimir')?.addEventListener('click', () => {
  document.documentElement.classList.add('td-imprimiendo')
  window.print()
  setTimeout(() => document.documentElement.classList.remove('td-imprimiendo'), 500)
})
$('tdBajarQr')?.addEventListener('click', () => {
  const svg = $('tdQr').innerHTML
  if (!svg) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  a.download = `qr-${perfil.username}.svg`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
})

// Guardar los datos: cambia ya, confirma después y deshace si falla (896).
$('tdDatos')?.addEventListener('submit', async (e) => {
  e.preventDefault()
  const error = $('tdDatosError')
  error.textContent = ''
  const nombre = $('tdDatoNombre').value.trim()
  if (nombre.length < 2) {
    error.textContent = 'Escribe el nombre de la tienda.'
    return
  }
  const antes = { tienda: { ...tienda }, nombre: perfil.display_name }
  const nuevos = {
    ciudad: $('tdDatoCiudad').value.trim() || null,
    direccion: $('tdDatoDireccion').value.trim() || null,
    horario: $('tdDatoHorario').value.trim() || null,
    web: $('tdDatoWeb').value.trim() || null,
    precio_visible: $('tdDatoPrecio').checked,
    updated_at: new Date().toISOString(),
  }
  if (tienda && 'instagram' in tienda) {
    const escrito = $('tdDatoInstagram').value.trim()
    const ig = instagramDe(/^@|instagram\.com/i.test(escrito) ? escrito : `@${escrito}`)
    if (escrito && !ig) {
      error.textContent = 'Ese Instagram no parece un usuario: escribe solo tu @.'
      return
    }
    nuevos.instagram = ig
    // Lo que era Instagram en «Web» (antes de la 1074) ya no va ahí.
    if (instagramDe(nuevos.web)) nuevos.web = null
  }
  tienda = { ...tienda, ...nuevos }
  perfil.display_name = nombre
  pintarCabecera()
  const boton = $('tdDatosGuardar')
  boton.disabled = true
  const [r1, r2] = await Promise.all([
    supabase.from('tiendas').update(nuevos).eq('user_id', perfil.id).select('user_id'),
    antes.nombre === nombre ? { error: null } : supabase.from('user_profiles').update({ display_name: nombre }).eq('id', perfil.id),
  ])
  boton.disabled = false
  // Un update que la política no deja pasar no da error: vuelve vacío (510).
  const fallo = r1.error || r2.error || !(r1.data && r1.data.length)
  if (fallo) {
    tienda = antes.tienda
    perfil.display_name = antes.nombre
    pintarCabecera()
    pintarDatos()
    error.textContent = 'No se ha podido guardar. Inténtalo de nuevo.'
    return
  }
  getProfile(perfil.id, { fresco: true }).catch(() => {})
  showToast('Guardado.', 'success')
})

async function subirImagen(fichero, tipo) {
  if (!fichero) return
  const campo = tipo === 'avatar' ? 'avatar_url' : 'banner_url'
  const antes = perfil[campo]
  const local = URL.createObjectURL(fichero)
  perfil[campo] = local
  pintarCabecera()
  try {
    const { comprimirImagen, extensionDe } = await import('./imagen-comprimir.js')
    const { blob, tipo: mime } = await comprimirImagen(fichero, { ladoMax: tipo === 'avatar' ? 512 : 1600 })
    const archivo = new File([blob], `${tipo}.${extensionDe(mime)}`, { type: mime })
    const url = await uploadProfileImage(perfil.id, archivo, tipo)
    const { data, error } = await supabase.from('user_profiles').update({ [campo]: url }).eq('id', perfil.id).select(campo)
    if (error || !data?.length) throw error || new Error('sin fila')
    perfil[campo] = data[0][campo]
    pintarCabecera()
    getProfile(perfil.id, { fresco: true }).catch(() => {})
    showToast(tipo === 'avatar' ? 'Logo cambiado.' : 'Portada puesta.', 'success')
  } catch (e) {
    perfil[campo] = antes
    pintarCabecera()
    showToast(e?.message?.includes('imagen') ? e.message : 'No se ha podido subir. Prueba con otra imagen.', 'error')
  } finally {
    URL.revokeObjectURL(local)
  }
}
$('tdCambiarLogo')?.addEventListener('click', () => $('tdLogoFichero').click())
$('tdCambiarPortada')?.addEventListener('click', () => $('tdPortadaFichero').click())
$('tdLogoFichero')?.addEventListener('change', (e) => { subirImagen(e.target.files?.[0], 'avatar'); e.target.value = '' })
$('tdPortadaFichero')?.addEventListener('change', (e) => { subirImagen(e.target.files?.[0], 'banner'); e.target.value = '' })
$('tdQuitarPortada')?.addEventListener('click', async () => {
  const antes = perfil.banner_url
  perfil.banner_url = null
  pintarCabecera()
  const { data, error } = await supabase.from('user_profiles').update({ banner_url: null }).eq('id', perfil.id).select('id')
  if (error || !data?.length) {
    perfil.banner_url = antes
    pintarCabecera()
    return showToast('No se ha podido quitar.', 'error')
  }
  getProfile(perfil.id, { fresco: true }).catch(() => {})
})

$('tdCuentaClave')?.addEventListener('click', async (e) => {
  const boton = e.currentTarget
  boton.disabled = true
  const { error } = await supabase.auth.resetPasswordForEmail(correo, { redirectTo: `${location.origin}/reset-password.html` })
  boton.disabled = false
  showToast(error ? 'No se ha podido mandar el correo. Inténtalo en unos minutos.' : `Te hemos mandado un enlace a ${correo} para cambiarla.`, error ? 'error' : 'success')
})
$('tdCuentaSalir')?.addEventListener('click', () => signOut())

arrancar().catch(() => cara('tdCerrado'))
