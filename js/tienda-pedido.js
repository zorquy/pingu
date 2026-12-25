// TU PEDIDO A UNA TIENDA (1693): el «+» de cada carta del escaparate, la barra con lo que llevas y la hoja donde se
// repasa y se manda, todo con un solo envío. Lo monta js/perfil-tienda.js si la base sabe de pedidos
// (`tienda_condiciones.pedidos`); sin eso, el escaparate se queda como estaba. Lo que llevas vive en este dispositivo,
// una lista por tienda; quien manda en precios y existencias es la base al enviarlo.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { hojaInyectada } from './hoja.js'
import { showToast } from './toast.js'
import { euros } from './cardmarket.js'
import { icons } from './icons.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { nombreDeCarta } from './catalogo-series.js'
import { chapaDeEstadoHtml } from './estado-chapa.js'
import { chapaDeGradeoHtml } from './gradeo-elegir.js'
import { lengua } from './precio-vista.js'
import { chapaDeVersionHtml } from './mi-coleccion/iconos-version.js'
import { nombreDeVariante } from './mi-coleccion/variantes.js'
import { PAGOS_TIENDA, NOMBRE_PAGO } from './tiendas-puro.js'
import { MAX_LINEAS, alDia, cuantas, cuentaDelPedido, dinero, nCartas, poner, quitar, sePuedePedir } from './tienda-pedido-puro.js'

const clave = (tienda) => `pd-pedido:${tienda}`
const ICONO_PAGO = { bizum: icons.smartphone(22), paypal: icons.send(22), efectivo: icons.banknote(22) }
let est = null
let dlg = null
let barra = null

function leer(tienda) {
  try { const v = JSON.parse(localStorage.getItem(clave(tienda)) || 'null'); return Array.isArray(v?.lineas) ? v : null } catch { return null }
}
function guardar() {
  try {
    if (est.lineas.length) localStorage.setItem(clave(est.tienda.id), JSON.stringify({ lineas: est.lineas, oferta: est.oferta, envio: est.envio, pago: est.pago }))
    else localStorage.removeItem(clave(est.tienda.id))
  } catch {}
}

const pagos = () => (est.condiciones?.pagos?.length ? est.condiciones.pagos : PAGOS_TIENDA.map(([p]) => p))
const cuenta = () => cuentaDelPedido(est.lineas, { envio: est.envio, total: est.total, minimo: est.condiciones?.minimo })
const nombreDe = (l) => { const c = l.card_id ? est.cartas.get(l.card_id) : null; return c ? nombreDeCarta(c) : est.productos.get(String(l.product_id))?.name || l.nombre || 'Carta' }
function fotoDe(l) {
  const c = l.card_id ? est.cartas.get(l.card_id) : null
  if (c) return `<img ${atributosDeEscaneo(cadenaDeEscaneo(c))} alt="" width="245" height="342" loading="lazy" />`
  const p = l.product_id ? est.productos.get(String(l.product_id)) : null
  return p?.image ? `<img src="${escapeHtml(p.image)}" alt="" onerror="this.remove()" loading="lazy" />` : ''
}

// Las señas de una línea, con iconos: bandera, estado (o la nota) y versión.
export const senasDeLinea = (l) => `${l.idioma && !l.product_id ? lengua(l.idioma) : ''}${l.gradeo ? chapaDeGradeoHtml(l.gradeo) : l.product_id ? '<span>Sellado</span>' : chapaDeEstadoHtml(l.estado)}${l.variante && l.variante !== 'normal' ? `<span title="${escapeHtml(nombreDeVariante(l.variante))}">${chapaDeVersionHtml(l.variante, { nombre: false, enLinea: true })}<span class="sr-only">${escapeHtml(nombreDeVariante(l.variante))}</span></span>` : ''}`

// ── El «+» ──
export function botonMasHtml(f) {
  if (!est?.activo || !sePuedePedir(f, est.sinPrecios())) return ''
  const si = est.lineas.some((l) => l.id === f.id)
  return `<button type="button" class="tpd-mas" data-tpd-mas="${escapeHtml(f.id)}" aria-pressed="${si}" aria-label="${si ? 'Quitar del pedido' : 'Añadir al pedido'}" title="${si ? 'En tu pedido' : 'Añadir al pedido'}">${si ? icons.check(20) : icons.plus(20)}</button>`
}
function repasarBotones() {
  for (const b of document.querySelectorAll('[data-tpd-mas]')) {
    const si = est.lineas.some((l) => l.id === b.dataset.tpdMas)
    if (b.getAttribute('aria-pressed') === String(si)) continue
    b.setAttribute('aria-pressed', String(si))
    b.setAttribute('aria-label', si ? 'Quitar del pedido' : 'Añadir al pedido')
    b.innerHTML = si ? icons.check(20) : icons.plus(20)
  }
}

export const enElPedido = (id) => Boolean(est?.lineas.some((l) => l.id === id))
export const hayPedidos = () => Boolean(est?.activo)

export function alternarEnPedido(f, n = 1) {
  if (enElPedido(f.id)) est.lineas = quitar(est.lineas, f.id)
  else if (est.lineas.length >= MAX_LINEAS) return showToast(`Como mucho, ${MAX_LINEAS} cartas distintas en un pedido.`, 'info')
  else est.lineas = poner(est.lineas, f, n)
  est.total = null
  cambio()
}
function cambio() {
  guardar()
  repasarBotones()
  pintarBarra()
  if (dlg?.open) pintarHoja()
}

// ── La barra ──
function pintarBarra() {
  const n = est.lineas.length
  document.documentElement.classList.toggle('con-pedido', n > 0)
  if (!n) { barra?.remove(); barra = null; return }
  if (!barra) {
    barra = document.createElement('button')
    barra.type = 'button'
    barra.className = 'tpd-barra'
    barra.addEventListener('click', () => abrirPedido())
    document.body.appendChild(barra)
  }
  const c = cuentaDelPedido(est.lineas, { envio: 'correo' })
  barra.innerHTML = `<span class="tpd-abanico" aria-hidden="true">${est.lineas.slice(-3).map((l) => `<span>${fotoDe(l)}</span>`).join('')}</span><span class="tpd-barra-texto"><b>${nCartas(c.cartas)} · ${escapeHtml(euros(c.suma))}</b><small>${c.cartas > 1 ? 'Un solo envío' : 'Añade más: un solo envío'}</small></span><span class="tpd-barra-ver">Ver</span>`
}

// ── La hoja ──
function dialogo() {
  if (dlg) return dlg
  dlg = document.createElement('dialog')
  dlg.className = 'tpd'
  dlg.setAttribute('aria-labelledby', 'tpdTitulo')
  // Se repinta lo de dentro, no el diálogo: con él abierto, los avisos (toast.js) cuelgan de él.
  dlg.innerHTML = '<div class="tpd-dentro"></div>'
  document.body.appendChild(dlg)
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-tpd="cerrar"]')) return dlg.close()
    const paso = e.target.closest('[data-tpd-n]')
    if (paso) {
      const l = est.lineas.find((x) => x.id === paso.closest('[data-tpd-linea]').dataset.tpdLinea)
      est.lineas = cuantas(est.lineas, l.id, l.n + Number(paso.dataset.tpdN))
      est.total = null
      cambio()
      if (!est.lineas.length) dlg.close()
      return
    }
    const elige = e.target.closest('[data-tpd-envio], [data-tpd-pago]')
    if (elige && !elige.disabled) {
      if (elige.dataset.tpdEnvio) est.envio = elige.dataset.tpdEnvio
      if (elige.dataset.tpdPago) est.pago = elige.dataset.tpdPago
      if (est.envio === 'correo' && est.pago === 'efectivo') est.pago = pagos().find((p) => p !== 'efectivo') || null
      guardar()
      return pintarHoja()
    }
    if (e.target.closest('[data-tpd="otro"]')) { est.ofreciendo = true; pintarHoja(); return dlg.querySelector('#tpdTotal')?.select() }
    if (e.target.closest('[data-tpd="su-precio"]')) { est.ofreciendo = false; est.total = null; return pintarHoja() }
    if (e.target.closest('[data-tpd="juntar"]')) return juntar()
    if (e.target.closest('[data-tpd="enviar"]')) return enviar()
  })
  // Se repinta la cuenta sin tocar el campo: no se pierde ni el foco ni lo escrito.
  dlg.addEventListener('input', (e) => {
    if (e.target.id !== 'tpdTotal') return
    est.total = dinero(e.target.value) ?? 0
    pintarCuenta()
  })
  return dlg
}

const eligeHtml = (dato, valor, icono, titulo, sub, si, no = false) => `<button type="button" class="tpd-elige" data-tpd-${dato}="${valor}" aria-pressed="${si}"${no ? ' disabled' : ''}>${icono}<b>${escapeHtml(titulo)}</b>${sub ? `<small>${escapeHtml(sub)}</small>` : ''}</button>`

function lineaHtml(l) {
  const tope = Number(l.unidades) || 1
  return `<li class="tpd-linea" data-tpd-linea="${escapeHtml(l.id)}">
    <span class="tpd-foto${l.product_id ? ' tpd-foto-producto' : ''}">${fotoDe(l)}</span>
    <span class="tpd-que"><b>${escapeHtml(nombreDe(l))}</b><span class="tpd-senas">${senasDeLinea(l)}</span></span>
    <span class="tpd-precio">${escapeHtml(euros(Number(l.precio) * l.n))}</span>
    <span class="tpd-n">${tope > 1 || l.n > 1
      ? `<button type="button" data-tpd-n="-1" aria-label="Una menos">${l.n === 1 ? icons.x(16) : '−'}</button><b>${l.n}</b><button type="button" data-tpd-n="1" aria-label="Una más"${l.n >= tope ? ' disabled' : ''}>+</button>`
      : `<button type="button" data-tpd-n="-1" aria-label="Quitar ${escapeHtml(nombreDe(l))}">${icons.x(18)}</button>`}</span>
  </li>`
}

function pintarHoja() {
  const c = cuenta()
  const nombre = est.nombreTienda
  const sube = dlg.querySelector('.tpd-cuerpo')?.scrollTop || 0
  const a = est.anterior
  dlg.firstElementChild.innerHTML = `
    <header class="tpd-cab"><h2 id="tpdTitulo">Tu pedido a ${escapeHtml(nombre)}</h2><button type="button" class="tpd-cerrar" data-tpd="cerrar" aria-label="Cerrar">${icons.x(20)}</button></header>
    <div class="tpd-cuerpo">
      ${a ? `<div class="tpd-anterior">${icons.package(20)}<span>Ya tienes ${a.cartas === 1 ? 'una carta pedida' : `${a.cartas} cartas pedidas`} sin contestar (${escapeHtml(euros(a.precio))}).</span><button type="button" class="btn-secondary" data-tpd="juntar">Juntarlo</button></div>` : ''}
      <ul class="tpd-lineas">${est.lineas.map(lineaHtml).join('')}</ul>
      <div class="tpd-eliges" role="group" aria-label="Entrega">
        ${eligeHtml('envio', 'correo', icons.package(22), 'Por correo', `Un envío · ${euros(cuentaDelPedido(est.lineas, { envio: 'correo', total: est.total }).envio)}`, est.envio === 'correo')}
        ${eligeHtml('envio', 'mano', icons.mapPin(22), 'En mano', 'Quedáis y listo', est.envio === 'mano')}
      </div>
      <div class="tpd-eliges" role="group" aria-label="Pago">${pagos().map((p) => eligeHtml('pago', p, ICONO_PAGO[p] || icons.coins(22), NOMBRE_PAGO[p] || p, p === 'efectivo' ? 'Al recogerlo' : 'Cuando acepte', est.pago === p, p === 'efectivo' && est.envio === 'correo')).join('')}</div>
      ${est.ofreciendo ? `<label class="tpd-total-campo" for="tpdTotal"><span>Tu total por ${c.cartas === 1 ? 'la carta' : `las ${c.cartas} cartas`}</span><span class="tpd-total-caja"><input id="tpdTotal" type="text" inputmode="decimal" autocomplete="off" value="${escapeHtml(Number(est.total ?? c.suma).toFixed(2).replace('.', ','))}" aria-describedby="tpdAviso" /><i aria-hidden="true">€</i></span><button type="button" class="link-btn" data-tpd="su-precio">A su precio</button></label>` : ''}
    </div>
    <footer class="tpd-pie"></footer>`
  const cuerpo = dlg.querySelector('.tpd-cuerpo')
  cuerpo.scrollTop = sube
  pintarCuenta()
}

function pintarCuenta() {
  const c = cuenta()
  const aviso = !c.vale ? (c.ofrece > 0 ? `Esta tienda no mira ofertas por debajo de ${euros(c.minimo)}.` : 'Escribe cuánto ofreces.') : ''
  const entra = `/auth.html?registro=1&volver=${encodeURIComponent(location.pathname + location.search)}`
  const texto = est.enviando ? 'Enviando…' : c.que === 'pide' ? `${c.cartas === 1 ? 'Pedirla' : `Pedir las ${c.cartas}`} · ${euros(c.aPagar)}` : `Ofrecer ${euros(c.ofrece)}`
  dlg.querySelector('.tpd-pie').innerHTML = `
    <dl class="tpd-cuenta"><div><dt>${nCartas(c.cartas)}</dt><dd>${c.que === 'ofrece' ? `<s>${escapeHtml(euros(c.suma))}</s> ` : ''}${escapeHtml(euros(c.ofrece))}</dd></div>
      ${est.envio === 'correo' ? `<div><dt>Un solo envío</dt><dd>${escapeHtml(euros(c.envio))}</dd></div>` : ''}
      <div class="tpd-a-pagar"><dt>Total</dt><dd>${escapeHtml(euros(c.aPagar))}</dd></div></dl>
    ${c.ahorra > 0 ? `<p class="tpd-ahorra">${icons.check(16)} Te ahorras ${escapeHtml(euros(c.ahorra))} de envío</p>` : ''}
    <p class="tpd-aviso" id="tpdAviso" role="alert">${escapeHtml(est.error || aviso)}</p>
    ${est.sesion ? `<button type="button" class="btn-primary tpd-enviar" data-tpd="enviar"${c.vale && est.pago && !est.enviando ? '' : ' disabled'}>${escapeHtml(texto)}</button>` : `<a class="btn-primary tpd-enviar" href="${escapeHtml(entra)}">Crea tu cuenta para pedirlo</a>`}
    ${est.ofreciendo ? '' : `<button type="button" class="tpd-otro" data-tpd="otro">${icons.edit(16)} Ofrecer otro total</button>`}`
}

// Las filas de ahora de la tienda, y fuera del pedido lo que ya no esté (se dice cuál).
async function refrescar() {
  const pedidas = await Promise.all(est.lineas.map((l) => supabase.rpc('tienda_escaparate', { p_tienda: est.tienda.id, p_filtros: { id: l.id }, p_orden: 'recientes', p_desde: 0, p_cuantas: 1 }).then((r) => [l.id, r.error || !r.data ? undefined : r.data.filas?.[0] || null], () => [l.id, undefined])))
  const r = alDia(est.lineas, new Map(pedidas.filter(([, f]) => f !== undefined)))
  if (r.fuera.length) showToast(`${r.fuera.map(nombreDe).join(', ')}: ya no ${r.fuera.length === 1 ? 'está' : 'están'} en la tienda.`, 'info')
  est.lineas = r.lineas
}

// Uno tuyo que la tienda no ha contestado: se puede juntar con lo que llevas y va en un solo envío.
async function buscarAnterior() {
  if (!est.sesion || est.oferta) return
  const { data } = await supabase.from('tienda_ofertas').select('id,cartas,precio').eq('comprador_id', est.sesion.user.id).eq('tienda_id', est.tienda.id).eq('estado', 'abierta').eq('turno', 'tienda').not('cartas', 'is', null).order('created_at', { ascending: false }).limit(1).then((r) => r, () => ({ data: null }))
  est.anterior = data?.[0] || null
}
async function juntar() {
  const a = est.anterior
  const { data } = await supabase.rpc('tienda_oferta_ver', { p_oferta: a.id }).then((r) => r, () => ({ data: null }))
  if (!data?.lineas) return showToast('No se ha podido juntar. Prueba otra vez.', 'error')
  for (const l of data.lineas) if (l.stock_id && !l.quitada) est.lineas = poner(est.lineas, { id: l.stock_id, card_id: l.card_id, market: l.market, product_id: l.product_id, nombre: l.nombre, idioma: l.idioma, estado: l.estado, variante: l.variante, gradeo: l.gradeo, unidades: l.quedan, precio: l.precio_tienda }, l.unidades)
  est.oferta = a.id
  est.anterior = null
  est.total = null
  await refrescar()
  await est.completar(est.lineas)
  cambio()
}

export async function abrirPedido() {
  if (!est?.lineas.length) return
  dialogo()
  est.error = ''
  est.ofreciendo = est.total != null
  pintarHoja()
  if (!dlg.open) dlg.showModal()
  await Promise.all([refrescar(), buscarAnterior()])
  cambio()
  if (!est.lineas.length) dlg.close()
}

async function enviar() {
  const c = cuenta()
  if (!c.vale || est.enviando) return
  est.enviando = true
  est.error = ''
  pintarCuenta()
  const mandar = (oferta) => supabase.rpc('tienda_pedido_enviar', { p_tienda: est.tienda.id, p_lineas: est.lineas.map((l) => ({ stock: l.id, unidades: l.n })), p_envio: est.envio, p_pago: est.pago, p_total: c.que === 'pide' ? null : c.ofrece, p_oferta: oferta })
  let { data, error } = await mandar(est.oferta)
  // El de antes ya lo ha contestado la tienda: este va aparte.
  if (error && est.oferta && /ya no se puede cambiar/.test(error.message || '')) { est.oferta = null; ({ data, error } = await mandar(null)) }
  est.enviando = false
  if (error) {
    await refrescar()
    est.error = String(error.message || 'No se ha podido enviar.').replace(/^.*?ERROR:\s*/, '')
    cambio()
    est.error = ''
    if (!est.lineas.length) dlg.close()
    return
  }
  est.lineas = []
  est.oferta = null
  est.total = null
  dlg.close()
  cambio()
  showToast(data?.que === 'ofrece' ? `Oferta enviada a ${est.nombreTienda}.` : `Pedido enviado a ${est.nombreTienda}.`, 'success', { accion: { texto: 'Ver en Mensajes', alPulsar: () => { location.href = `/mensajes.html?with=${encodeURIComponent(est.tienda.id)}` } } })
}

// `completar(filas)`: trae las cartas y productos que falten a `cartas` y `productos` (los del escaparate).
export async function montarPedido({ caja, tienda, nombreTienda, sesion, cartas, productos, completar, filaDe, sinPrecios, alActivar }) {
  const { data: condiciones } = await supabase.rpc('tienda_condiciones', { p_tienda: tienda.id }).then((r) => r, () => ({ data: null }))
  if (!condiciones?.pedidos) return
  const antes = leer(tienda.id)
  est = { activo: true, tienda, nombreTienda, sesion, cartas, productos, completar, sinPrecios, condiciones, lineas: antes?.lineas || [], oferta: antes?.oferta || null, envio: antes?.envio || 'correo', pago: null, total: null, ofreciendo: false, anterior: null, error: '', enviando: false }
  est.pago = pagos().includes(antes?.pago) ? antes.pago : pagos().find((p) => p !== 'efectivo') || pagos()[0]
  if (est.pago === 'efectivo') est.envio = 'mano'
  await hojaInyectada('css/tienda-pedido.css')
  caja.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tpd-mas]')
    const f = b && filaDe(b.dataset.tpdMas)
    if (f) alternarEnPedido(f)
  })
  alActivar()
  if (est.lineas.length) {
    await completar(est.lineas).catch(() => {})
    pintarBarra()
  }
}
