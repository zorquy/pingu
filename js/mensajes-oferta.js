// UNA COMPRA A UNA TIENDA, EN LA CONVERSACIÓN (tanda 1250, PINGU: «que tú lo
// veas solamente en los mensajes privados… como se hace en Vinted»). Cada paso
// de `tienda_oferta_*` deja un mensaje con el adjunto
// `{ tipo: 'oferta_tienda', oferta, evento }`; el ÚLTIMO de cada oferta se
// pinta como la tarjeta viva (la carta, los pasos, en qué punto está y lo que
// te toca hacer) y los de antes como una línea con lo que pasó.
//
// La oferta se lee con `tienda_oferta_ver`, que ya decide qué ve cada uno: a
// quien compra, el Bizum o el PayPal solo cuando está aceptada; a la tienda,
// su coste para el margen. Entra por `import()` desde mensajes.js solo si hay
// alguna oferta en el hilo.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { showToast } from './toast.js'
import { euros } from './cardmarket.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { nombreDeCarta } from './catalogo-series.js'
import { COLUMNAS_CARTA_DE_SET } from './mi-coleccion/columnas-set.js'
import { nombreDeVariante } from './mi-coleccion/variantes.js'
import { chapaDeEstadoHtml } from './estado-chapa.js'
import { banderaHtml, lengua } from './precio-vista.js'
import { chapaDeVersionHtml } from './mi-coleccion/iconos-version.js'
import { chapaDeGradeoHtml } from './gradeo-elegir.js'
import { hojaInyectada } from './hoja.js'
import { NOMBRE_PAGO, faltaRecibir, textoDeLlego, puntoDeOferta, textoDePaso, totalDeOferta, margenDe } from './tiendas-puro.js'
import { valorarHtml, valoradoHtml, engancharValorar } from './cambios-hechos.js'
import { puedeNoLlega, seValora, textoDeNoLlego, yaValorado } from './valoraciones-puro.js'
import { icons } from './icons.js'

const ofertas = new Map()
const cartas = new Map()
const productos = new Map()

// El título de cada paso, para la línea de los mensajes de antes.
export const TITULO_DE_OFERTA = {
  oferta_nueva: 'Oferta de compra',
  oferta_otra: 'Nueva oferta',
  oferta_contraoferta: 'Contraoferta',
  oferta_aceptada: 'Oferta aceptada',
  oferta_rechazada: 'Oferta rechazada',
  oferta_retirada: 'Oferta retirada',
  oferta_pagada: 'Pago recibido',
  oferta_hecha: 'Venta hecha',
  oferta_recibida: 'Compra recibida',
  oferta_cancelada: 'Venta cancelada',
  oferta_quitada: 'Falta algo del pedido',
  oferta_no_llega: 'No ha llegado',
}

// Lo que lleva cada oferta: ella misma o, en un pedido (1693), sus líneas.
export const piezasDe = (o) => (Array.isArray(o.lineas) ? o.lineas : [o])

export async function cargarOfertas(ids) {
  hojaInyectada('css/mensajes-oferta.css')
  hojaInyectada('css/cambios-hechos.css')
  const unicos = [...new Set(ids)]
  const leidas = await Promise.all(unicos.map((id) => supabase.rpc('tienda_oferta_ver', { p_oferta: id }).then((r) => (r.error ? null : r.data), () => null)))
  unicos.forEach((id, i) => (leidas[i] ? ofertas.set(id, leidas[i]) : ofertas.delete(id)))
  // Las que ya puedes valorar (1750): qué has dicho y si aún se puede cambiar. Sin la migración, nada.
  const porValorar = leidas.filter((o) => o && seValora(o))
  if (porValorar.length) {
    const est = await import('./valoraciones.js').then((m) => m.estadoDeValoraciones(porValorar.map((o) => o.id))).catch(() => null)
    for (const o of porValorar) o.valoracion = est?.[o.id] || null
  }
  // La foto y el nombre, del catálogo (no del adjunto, que lo escribe quien manda).
  const vivas = leidas.filter(Boolean).flatMap(piezasDe)
  for (const market of ['WEST', 'JP']) {
    const faltan = [...new Set(vivas.filter((o) => o.card_id && (o.market || 'WEST') === market && !cartas.has(o.card_id)).map((o) => o.card_id))]
    if (faltan.length) {
      const { data } = await supabase.from('tcg_cards').select(COLUMNAS_CARTA_DE_SET).eq('market', market).in('id', faltan.slice(0, 100))
      for (const c of data || []) cartas.set(c.id, c)
    }
  }
  const prod = [...new Set(vivas.filter((o) => o.product_id && !productos.has(String(o.product_id))).map((o) => o.product_id))]
  if (prod.length) {
    const { data } = await supabase.from('tcg_products').select('id,name,image').in('id', prod.slice(0, 100))
    for (const p of data || []) productos.set(String(p.id), p)
  }
}

// Las líneas de un pedido (1693): cada carta con su foto, sus señas y su precio; lo que la tienda ya no tenía, tachado.
// A la tienda, mientras contesta, si le queda de cada una.
export function lineasDePedidoHtml(o, { deCarta = (l) => cartas.get(l.card_id), deProducto = (l) => productos.get(String(l.product_id)) } = {}) {
  hojaInyectada('css/cardmarket.css')
  const contesta = o.soy === 'tienda' && o.estado === 'abierta'
  return `<ul class="msg-oft-lineas">${o.lineas.map((l) => {
    const c = l.card_id ? deCarta(l) : null
    const p = l.product_id ? deProducto(l) : null
    const nombre = c ? nombreDeCarta(c) : p?.name || l.nombre || 'Carta'
    const foto = c ? atributosDeEscaneo(cadenaDeEscaneo(c)) : p?.image ? `src="${escapeHtml(p.image)}" onerror="this.remove()"` : null
    const falta = contesta && !l.quitada && Number(l.quedan) < Number(l.unidades)
    const marca = l.gradeo ? chapaDeGradeoHtml(l.gradeo) : l.product_id ? '' : chapaDeEstadoHtml(l.estado)
    const version = l.variante && l.variante !== 'normal' ? `<span title="${escapeHtml(nombreDeVariante(l.variante))}">${chapaDeVersionHtml(l.variante, { nombre: false, enLinea: true })}<span class="sr-only">${escapeHtml(nombreDeVariante(l.variante))}</span></span>` : ''
    return `<li data-linea="${escapeHtml(l.id)}"${l.quitada ? ' class="quitada"' : ''}><span class="msg-oft-foto${l.product_id ? ' msg-oft-producto' : ''}">${foto ? `<img ${foto} alt="" width="245" height="342" loading="lazy" />` : ''}</span>
      <span class="msg-oft-que"><b>${escapeHtml(nombre)}</b><span class="msg-oft-chapas">${l.idioma ? lengua(l.idioma) : ''}${marca}${version}${l.unidades > 1 ? `<span>× ${l.unidades}</span>` : ''}${l.quitada ? '<span>Ya no la tenía</span>' : falta ? `<span class="msg-oft-falta">${l.quedan > 0 ? `Solo te ${l.quedan === 1 ? 'queda 1' : `quedan ${l.quedan}`}` : 'Ya no te queda'}</span>` : ''}</span></span>
      <span class="msg-oft-linea-precio">${escapeHtml(euros(Number(l.precio_tienda) * l.unidades))}</span></li>`
  }).join('')}</ul>`
}

const boton = (accion, texto, clase = 'btn-secondary') => `<button type="button" class="${clase} msg-oft-btn" data-oferta-accion="${accion}">${texto}</button>`

// Si de alguna ya no le queda, aceptar no se puede (la base reserva todas o ninguna): lo primero es quitarla.
function botonesDePedido(o, n) {
  const vivas = (o.lineas || []).filter((l) => !l.quitada)
  const faltan = vivas.filter((l) => Number(l.quedan) < Number(l.unidades)).length
  const primero = faltan && vivas.length > 1
    ? boton('faltan', faltan === 1 ? 'Quitar la que falta' : 'Quitar las que faltan', 'btn-primary')
    : `${boton('aceptar', `${n === 1 ? 'Aceptarla' : `Aceptar las ${n}`} · ${escapeHtml(euros(o.precio))}`, 'btn-primary')}${vivas.length > 1 ? boton('faltan', 'No tengo una') : ''}`
  return `${primero}${boton('contra', 'Otro total')}${boton('rechazar', 'Rechazar')}`
}

export function accionesDeOferta(o) {
  const yo = o.soy
  const n = Number(o.cartas) || 0
  if (o.estado === 'abierta' && o.turno === yo) {
    return yo === 'tienda'
      ? n
        ? botonesDePedido(o, n)
        : `${boton('aceptar', `Aceptar ${escapeHtml(euros(o.precio))}`, 'btn-primary')}${boton('contra', 'Contraoferta')}${boton('rechazar', 'Rechazar')}`
      : `${boton('aceptar', `Aceptar ${escapeHtml(euros(o.precio))}`, 'btn-primary')}${boton('contra', 'Ofrecer otro')}${boton('retirar', 'Retirar')}`
  }
  if (o.estado === 'abierta') return yo === 'comprador' ? boton('retirar', n ? 'Retirar mi pedido' : 'Retirar mi oferta') : ''
  // Entre personas se confirma y las cartas se mueven solas; en una compra a una tienda, igual (1747).
  if (faltaRecibir(o)) return `${boton('recibida', textoDeLlego(o), 'btn-primary')}${boton('recibida-ya', 'Ya lo tenía apuntado')}${puedeNoLlega(o) ? boton('no-llega', textoDeNoLlego(o)) : ''}`
  if (yo === 'tienda' && (o.estado === 'aceptada' || o.estado === 'pagada')) {
    return `${o.estado === 'aceptada' ? boton('pagada', 'Ya me ha pagado', 'btn-primary') : ''}${boton('hecha', o.envio === 'correo' ? (n ? 'Lo he enviado' : 'La he enviado') : n ? 'Entregado' : 'Entregada', o.estado === 'pagada' ? 'btn-primary' : 'btn-secondary')}${boton('alargar', '+7 días')}${boton('cancelar', 'Cancelar venta')}`
  }
  return ''
}

// Lo que paga quien compra y cómo, con el Bizum o el PayPal cuando toca.
function cobroHtml(o) {
  if (o.soy !== 'comprador' || !['aceptada', 'pagada'].includes(o.estado)) return ''
  const total = euros(totalDeOferta(o))
  if (o.pago === 'efectivo') return `<p class="msg-oft-cobro">Págale <b>${escapeHtml(total)}</b> en efectivo al ${o.cartas ? 'recogerlo' : 'recogerla'}.</p>`
  if (!o.cobro) return `<p class="msg-oft-cobro">Págale <b>${escapeHtml(total)}</b> por ${escapeHtml(NOMBRE_PAGO[o.pago] || o.pago)}: pídele los datos por aquí.</p>`
  return `<p class="msg-oft-cobro">Págale <b>${escapeHtml(total)}</b> por ${escapeHtml(NOMBRE_PAGO[o.pago])}: <span class="msg-oft-dato">${escapeHtml(o.cobro)}</span> <button type="button" class="link-btn" data-oferta-copiar="${escapeHtml(o.cobro)}">Copiar</button></p>`
}

// «¿Qué tal con Kanto Cards?» cuando ya la tienes (1750), o lo que dijiste.
function valoracionHtml(o) {
  const e = o.valoracion
  if (!e) return ''
  const nombre = o.tienda?.nombre || 'la tienda'
  if (e.mia) return valoradoHtml(o.id, nombre, e, yaValorado(e, nombre), { que: 'oferta' })
  return e.puede ? valorarHtml(o.id, nombre, { que: 'oferta' }) : ''
}

function tarjetaHtml(o) {
  const c = o.card_id ? cartas.get(o.card_id) : null
  const p = o.product_id ? productos.get(String(o.product_id)) : null
  const pedido = Array.isArray(o.lineas)
  const nombre = pedido ? `Pedido de ${o.cartas === 1 ? '1 carta' : `${o.cartas} cartas`}` : c ? nombreDeCarta(c) : p?.name || 'Carta'
  const foto = c ? atributosDeEscaneo(cadenaDeEscaneo(c)) : p?.image ? `src="${escapeHtml(p.image)}" onerror="this.remove()"` : null
  const punto = puntoDeOferta(o, o.soy)
  const nombres = { soy: o.soy, nombreTienda: o.tienda?.nombre || 'La tienda', nombreComprador: o.comprador?.nombre || 'Quien compra', pedido }
  // Bandera y versión con icono (1603); viven en cardmarket.css.
  hojaInyectada('css/cardmarket.css')
  const marca = o.gradeo ? chapaDeGradeoHtml(o.gradeo) : o.product_id ? '' : chapaDeEstadoHtml(o.estado_carta)
  const envio = o.envio === 'correo' ? `${pedido ? 'Un envío' : 'Por correo'} · ${euros(o.envio_precio)}` : 'En mano'
  const margen = o.soy === 'tienda' && o.coste != null ? margenDe(Number(o.precio), Number(o.coste)) : null
  return `<div class="msg-oft" data-oferta="${escapeHtml(o.id)}" data-clase="${punto.clase}">
    <div class="msg-oft-cab${pedido ? ' msg-oft-cab-pedido' : ''}">
      ${pedido ? '' : `<span class="msg-oft-foto${o.product_id ? ' msg-oft-producto' : ''}">${foto ? `<img ${foto} alt="" width="245" height="342" loading="lazy" />` : ''}</span>`}
      <span class="msg-oft-que">
        <small>${o.soy === 'tienda' ? `Te quiere comprar ${escapeHtml(o.comprador?.nombre || '')}` : `Compra en ${escapeHtml(o.tienda?.nombre || 'la tienda')}`}</small>
        <b>${escapeHtml(nombre)}</b>
        ${pedido ? '' : `<span class="msg-oft-chapas">${marca}${o.idioma ? `<span title="${escapeHtml(String(o.idioma).toUpperCase())}">${banderaHtml(o.idioma)}</span>` : ''}${o.variante && o.variante !== 'normal' ? `<span title="${escapeHtml(nombreDeVariante(o.variante))}">${chapaDeVersionHtml(o.variante, { nombre: false, enLinea: true })}<span class="sr-only">${escapeHtml(nombreDeVariante(o.variante))}</span></span>` : ''}${o.unidades > 1 ? `<span>× ${o.unidades}</span>` : ''}</span>`}
      </span>
      <span class="msg-oft-chapa">${escapeHtml(punto.chapa)}</span>
    </div>
    ${pedido ? lineasDePedidoHtml(o) : ''}
    <ol class="msg-oft-pasos">${(o.pasos || []).map((x) => `<li>${escapeHtml(textoDePaso(x, nombres))}</li>`).join('')}</ol>
    <p class="msg-oft-resumen"><b>${escapeHtml(euros(o.precio))}</b>${o.unidades > 1 ? ` × ${o.unidades}` : ''} · ${escapeHtml(envio)} · ${escapeHtml(NOMBRE_PAGO[o.pago] || o.pago)} · Total ${escapeHtml(euros(totalDeOferta(o)))}${margen ? ` <span class="msg-oft-margen">· te deja ${escapeHtml(euros(margen.euros))}</span>` : ''}</p>
    ${punto.frase ? `<p class="msg-oft-frase">${escapeHtml(punto.frase)}</p>` : ''}
    ${cobroHtml(o)}
    <div class="msg-oft-acciones">${accionesDeOferta(o)}</div>
    <div class="msg-oft-mas" hidden></div>
    <p class="msg-oft-error" role="alert"></p>
    ${valoracionHtml(o)}
  </div>`
}

// El panel de la tienda (1250, js/tienda-ofertas.js) trae las suyas de
// `tienda_ofertas_lista` y usa los mismos botones: las deja aquí.
export function ponerOfertas(filas, soy = 'tienda') {
  for (const o of filas) ofertas.set(o.id, { ...o, soy })
}

// «Pedir fotos» (1251): una línea con lo que pasó y, a quien le toca, su botón:
// a la tienda «Subir fotos» (la hoja de frente y dorso de siempre) y a quien
// las pidió «Ver las fotos».
export function fotosTiendaHtml(m, a, { mia }) {
  hojaInyectada('css/mensajes-oferta.css')
  const pedidas = a.evento === 'fotos_pedidas'
  const titulo = pedidas ? (mia ? 'Pediste fotos' : 'Te piden fotos') : mia ? 'Subiste las fotos' : 'Ya están las fotos'
  const boton = mia ? '' : pedidas ? `<button type="button" class="btn-secondary msg-oft-btn" data-fotos-subir="${escapeHtml(a.stock_id)}">${icons.camera(16)}<span>Subir fotos</span></button>` : `<button type="button" class="btn-secondary msg-oft-btn" data-fotos-ver="${escapeHtml(a.stock_id)}">${icons.camera(16)}<span>Ver las fotos</span></button>`
  return `<div class="msg-oft-linea msg-oft-fotos"><b>${escapeHtml(titulo)}</b><small>${escapeHtml(String(m.body || ''))}</small>${boton}</div>`
}

// `ultima`: este mensaje es el último de su oferta (va la tarjeta entera).
export function ofertaHtml(m, ot, { ultima }) {
  const o = ofertas.get(ot.oferta)
  if (ultima && o) return tarjetaHtml(o)
  return `<div class="msg-oft-linea"><b>${escapeHtml(TITULO_DE_OFERTA[ot.evento] || 'Oferta de compra')}</b><small>${escapeHtml(String(m.body || ''))}</small></div>`
}

// Lo que piden dos pasos (contraofertar con un precio, enviar con seguimiento
// o cancelar) se abre debajo de los botones, sin `prompt()`.
function abrirMas(tarjeta, accion, o) {
  const mas = tarjeta.querySelector('.msg-oft-mas')
  const campo = (id, etiqueta, valor, tipo = 'text') => `<label class="msg-oft-campo" for="${id}"><span>${etiqueta}</span><input id="${id}" type="${tipo}" ${tipo === 'text' ? '' : ''}value="${escapeHtml(valor)}" autocomplete="off" /></label>`
  if (accion === 'contra') {
    mas.innerHTML = `${campo(`oftPrecio-${o.id}`, o.cartas ? 'Tu total por todas (€)' : o.soy === 'tienda' ? 'Tu precio (€)' : 'Tu oferta (€)', Number(o.precio).toFixed(2))}${o.soy === 'tienda' && o.coste != null ? `<small class="msg-oft-coste">Te costó ${escapeHtml(euros(o.coste))}</small>` : ''}${boton('contra-ok', 'Enviar', 'btn-primary')}`
  } else if (accion === 'faltan') {
    // Marcadas ya las que no le quedan en el stock: es lo que casi siempre va a quitar.
    const vivas = o.lineas.filter((l) => !l.quitada)
    mas.innerHTML = `<fieldset class="msg-oft-faltan"><legend>¿Cuál no tienes?</legend>${vivas.map((l) => `<label><input type="checkbox" value="${escapeHtml(l.id)}"${Number(l.quedan) < Number(l.unidades) ? ' checked' : ''} /> <span>${escapeHtml(l.card_id && cartas.get(l.card_id) ? nombreDeCarta(cartas.get(l.card_id)) : l.nombre || 'Carta')}</span>${l.gradeo ? chapaDeGradeoHtml(l.gradeo) : l.product_id ? '' : chapaDeEstadoHtml(l.estado)}</label>`).join('')}</fieldset>${boton('faltan-ok', 'Quitar y decírselo', 'btn-primary')}`
  } else if (accion === 'hecha') {
    mas.innerHTML = `${campo(`oftSeg-${o.id}`, 'Número de seguimiento (si lo tiene)', o.seguimiento || '')}${boton('hecha-ok', o.cartas ? 'Hecho: lo he enviado' : 'Hecho: la he enviado', 'btn-primary')}`
  } else if (accion === 'cancelar') {
    mas.innerHTML = `<p class="msg-oft-frase">${o.cartas ? 'Las cartas vuelven' : 'La carta vuelve'} a tu stock y se le avisa.</p>${boton('cancelar-ok', 'Sí, cancelar la venta', 'btn-secondary msg-oft-peligro')}`
  }
  mas.hidden = false
  mas.querySelector('input')?.focus()
}

const RPC = {
  aceptar: (o) => ['tienda_oferta_responder', { p_oferta: o.id, p_accion: 'aceptar' }],
  rechazar: (o) => ['tienda_oferta_responder', { p_oferta: o.id, p_accion: 'rechazar' }],
  retirar: (o) => ['tienda_oferta_responder', { p_oferta: o.id, p_accion: 'retirar' }],
  'contra-ok': (o, t) => ['tienda_oferta_responder', { p_oferta: o.id, p_accion: 'contraoferta', p_precio: Number(String(t.querySelector('.msg-oft-mas input')?.value || '').replace(',', '.')) }],
  pagada: (o) => ['tienda_oferta_paso', { p_oferta: o.id, p_paso: 'pagada' }],
  'hecha-ok': (o, t) => ['tienda_oferta_paso', { p_oferta: o.id, p_paso: 'hecha', p_seguimiento: t.querySelector('.msg-oft-mas input')?.value || null }],
  'faltan-ok': (o, t) => ['tienda_pedido_quitar', { p_oferta: o.id, p_lineas: [...t.querySelectorAll('.msg-oft-mas input:checked')].map((x) => x.value) }],
  recibida: (o) => ['tienda_oferta_recibida', { p_oferta: o.id, p_guardar: true }],
  'recibida-ya': (o) => ['tienda_oferta_recibida', { p_oferta: o.id, p_guardar: false }],
  'no-llega': (o) => ['tienda_oferta_no_llega', { p_oferta: o.id }],
  alargar: (o) => ['tienda_oferta_paso', { p_oferta: o.id, p_paso: 'alargar' }],
  'cancelar-ok': (o) => ['tienda_oferta_paso', { p_oferta: o.id, p_paso: 'cancelar' }],
}
const HECHO = { 'no-llega': 'Se lo hemos dicho a la tienda. Ya puedes valorarla.', recibida: '¡Hecho! Ya está en tu colección.', 'recibida-ya': 'Confirmado. Tu colección se queda como estaba.', aceptar: 'Aceptada: queda reservada 7 días.', rechazar: 'Rechazada.', retirar: 'Oferta retirada.', 'contra-ok': 'Contraoferta enviada.', pagada: 'Apuntado: ya te ha pagado.', 'hecha-ok': '¡Venta hecha!', alargar: 'Reserva alargada 7 días.', 'cancelar-ok': 'Venta cancelada: la carta vuelve a tu stock.', 'faltan-ok': 'Quitado del pedido: se lo hemos dicho.' }
const HECHO_PEDIDO = { recibida: '¡Hecho! Ya están en tu colección.', aceptar: 'Aceptado: queda todo reservado 7 días.', rechazar: 'Rechazado.', retirar: 'Pedido retirado.', 'contra-ok': 'Tu total, enviado.', 'cancelar-ok': 'Venta cancelada: las cartas vuelven a tu stock.' }

// Un oyente para todo el hilo: los botones de las tarjetas. `alCambiar`
// vuelve a pedir el hilo (el paso deja su mensaje y la tarjeta se mueve).
export function engancharOfertas(raiz, { alCambiar, miId = null }) {
  engancharValorar(raiz)
  raiz.addEventListener('click', async (e) => {
    const subir = e.target.closest('[data-fotos-subir]')
    const ver = e.target.closest('[data-fotos-ver]')
    if (subir || ver) {
      // Nunca en silencio (1264, PINGU: «le doy a Ver las fotos y no hace
      // nada»): si el módulo, la consulta o las fotos no llegan, se dice.
      const boton = subir || ver
      const id = boton.dataset.fotosSubir || boton.dataset.fotosVer
      boton.disabled = true
      try {
        const m = await import('./tienda-fotos.js')
        const mapa = await m.fotosDeStock([id]).catch(() => null)
        const fotos = mapa?.get(id) || null
        if (subir) return m.abrirFotosDeStock({ stockId: id, tiendaId: miId, nombre: 'la carta que te piden', fotos, alCambiar: () => alCambiar?.() })
        if (!mapa) return showToast('No se han podido cargar las fotos. Prueba otra vez en un momento.', 'error')
        if (!fotos) return showToast('Esa copia ya no tiene fotos a la vista: puede que la tienda las haya quitado. Pregúntale por aquí.', 'info')
        return m.verFotosDeStock({ nombre: 'La carta', detalle: '', fotos })
      } catch (err) {
        const { recargarSiDesajuste } = await import('./error-log.js')
        if (!recargarSiDesajuste(err)) showToast('No se han podido abrir las fotos. Prueba otra vez.', 'error')
      } finally {
        boton.disabled = false
      }
      return
    }
    const copiar = e.target.closest('[data-oferta-copiar]')
    if (copiar) {
      navigator.clipboard?.writeText(copiar.dataset.ofertaCopiar).then(() => showToast('Copiado.', 'success'), () => {})
      return
    }
    const b = e.target.closest('[data-oferta-accion]')
    if (!b) return
    const tarjeta = b.closest('[data-oferta]')
    const o = ofertas.get(tarjeta?.dataset.oferta)
    if (!o) return
    const accion = b.dataset.ofertaAccion
    if (accion === 'contra' || accion === 'cancelar' || accion === 'faltan' || (accion === 'hecha' && o.envio === 'correo')) return abrirMas(tarjeta, accion, o)
    const [nombre, args] = (RPC[accion] || RPC[`${accion}-ok`])(o, tarjeta)
    const error = tarjeta.querySelector('.msg-oft-error')
    if (accion === 'contra-ok' && !(args.p_precio > 0)) { error.textContent = 'Escribe un precio.'; return }
    if (accion === 'faltan-ok' && !args.p_lineas.length) { error.textContent = 'Marca cuál no tienes.'; return }
    for (const x of tarjeta.querySelectorAll('button')) x.disabled = true
    const { error: e2 } = await supabase.rpc(nombre, args)
    if (e2) {
      if (e2.hint) e2.message = `${e2.message} ${e2.hint}`
      for (const x of tarjeta.querySelectorAll('button')) x.disabled = false
      error.textContent = String(e2.message || 'No se ha podido.').replace(/^.*?ERROR:\s*/, '')
      return
    }
    showToast((o.cartas && (HECHO_PEDIDO[accion] || HECHO_PEDIDO[`${accion}-ok`])) || HECHO[accion] || HECHO[`${accion}-ok`] || 'Hecho.', 'success')
    if (accion === 'recibida' && miId) import('./exito.js').then((m) => m.exitoDeColeccion(supabase, miId)).catch(() => {})
    // Lo pagado se va a preparar, y lo entregado sin pasar por ahí se está cogiendo ahora: dónde está (1745).
    if (accion === 'pagada' || (accion.startsWith('hecha') && o.estado !== 'pagada')) {
      const suyas = o.cartas ? (o.lineas || []).filter((l) => !l.quitada).map((l) => l.stock_id) : [o.stock_id]
      import('./tienda-albumes-sacar.js').then((m) => m.avisarSacar(suyas)).catch(() => {})
    }
    await alCambiar?.()
  })
}
