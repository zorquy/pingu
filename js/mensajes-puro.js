// Lo puro de los mensajes privados (tanda 891): sin DOM y sin Supabase,
// para que se pruebe en Node. Lo que pinta vive en js/mensajes.js.

export const MAX_FOTOS = 4
export const MAX_MB_POR_FOTO = 10
// Dos mensajes seguidos de la misma persona dentro de este margen van
// pegados (sin repetir avatar ni separación): es un «grupo».
export const MS_DE_GRUPO = 5 * 60 * 1000

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const mismoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

// «Hoy», «Ayer», «12 oct» o «12 oct 2025» si es de otro año.
export function etiquetaDeDia(iso, ahora = new Date()) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  if (mismoDia(d, ahora)) return 'Hoy'
  const ayer = new Date(ahora)
  ayer.setDate(ahora.getDate() - 1)
  if (mismoDia(d, ayer)) return 'Ayer'
  const base = `${d.getDate()} ${MESES[d.getMonth()]}`
  return d.getFullYear() === ahora.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

export function horaDe(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// Los mensajes en bloques por día, y dentro cada uno sabe si sigue al
// anterior (misma persona, menos de cinco minutos): así el que pinta no
// tiene que mirar al vecino.
export function agruparPorDia(mensajes, ahora = new Date()) {
  const dias = []
  let anterior = null
  for (const m of mensajes || []) {
    const etiqueta = etiquetaDeDia(m.created_at, ahora)
    let dia = dias[dias.length - 1]
    if (!dia || dia.etiqueta !== etiqueta || !mismoDia(new Date(dia.fecha), new Date(m.created_at))) {
      dia = { etiqueta, fecha: m.created_at, mensajes: [] }
      dias.push(dia)
      anterior = null
    }
    const seguido =
      !!anterior && anterior.sender_id === m.sender_id && !anterior.deleted_at && new Date(m.created_at) - new Date(anterior.created_at) < MS_DE_GRUPO
    dia.mensajes.push({ ...m, seguido })
    anterior = m
  }
  return dias
}

// El id del último mensaje MÍO que la otra persona ya ha leído, o null.
// «Visto» va debajo de ese y de ningún otro: un «visto» en cada burbuja
// es ruido, y uno solo dice lo mismo.
export function ultimoVisto(mensajes, myId, otroLeyoHasta) {
  if (!otroLeyoHasta) return null
  const limite = new Date(otroLeyoHasta).getTime()
  let visto = null
  for (const m of mensajes || []) {
    if (m.sender_id !== myId || m.deleted_at) continue
    if (new Date(m.created_at).getTime() <= limite) visto = m.id
  }
  return visto
}

// Cuántos mensajes de la otra persona hay después de la última vez que
// yo leí. Lo eliminado no cuenta: un hueco gris no es nada que leer.
export function cuentaNoLeidos(mensajes, myId, leiHasta) {
  const limite = leiHasta ? new Date(leiHasta).getTime() : 0
  return (mensajes || []).filter((m) => m.sender_id !== myId && !m.deleted_at && new Date(m.created_at).getTime() > limite).length
}

export function adjuntosDe(mensaje) {
  const a = mensaje?.adjuntos
  if (!Array.isArray(a)) return []
  return a.filter((x) => x && typeof x.ruta === 'string' && x.ruta.length)
}

// Las cartas de un mensaje (1080, «Me interesa»): lo que alguien preguntó
// del escaparate de una tienda, con lo que era cuando escribió. Van en la
// misma lista que las fotos, pero sin `ruta`: las fotos no las ven.
export function cartasDe(mensaje) {
  const a = mensaje?.adjuntos
  if (!Array.isArray(a)) return []
  // Las de una tienda llevan `stock_id`; las del clip (1140), `de`.
  return a.filter((x) => x && x.tipo === 'carta' && (typeof x.stock_id === 'string' || x.de === 'coleccion' || x.de === 'catalogo') && (x.card_id || x.product_id))
}

// EL MENSAJE DE UN CAMBIO (1101, PINGU: «en vez de texto plano, algo más
// interactivo, con un botón de propuesta»). Desde la migración 1101 lleva un
// adjunto `{ tipo: 'propuesta', oferta, evento }`; los de antes se
// reconocen por su texto (los escribe `cambio_avisar`, siempre igual) y van
// sin oferta: el botón lleva a «En curso» a secas.
const EVENTOS_POR_TEXTO = [
  [/^Te he mandado una propuesta de cambio/, 'cambio_propuesta'],
  [/^He cambiado la propuesta de cambio/, 'cambio_contraoferta'],
  [/^He aceptado tu propuesta/, 'cambio_aceptado'],
  [/^No me cuadra esta propuesta/, 'cambio_rechazado'],
  [/^He anulado la propuesta/, 'cambio_anulado'],
  [/^Ya me ha llegado lo tuyo/, 'cambio_recibido'],
  [/^Cambio hecho/, 'cambio_hecho'],
  [/^He deshecho el cambio/, 'cambio_deshecho'],
  [/^Ya tienes mi dirección/, 'cambio_direccion'],
  [/^Te lo he mandado/, 'cambio_enviado'],
  [/^Ya tienes mi (Bizum|PayPal)/, 'cambio_cobro'],
  [/^Ya te he pagado/, 'cambio_pagado'],
  [/^Te recuerdo nuestro trato/, 'cambio_toque'],
  [/^He avisado a PokeDoc de un problema/, 'cambio_problema'],
]
export const TITULO_DE_EVENTO = {
  cambio_propuesta: 'Propuesta de cambio',
  cambio_contraoferta: 'Contraoferta',
  cambio_aceptado: 'Propuesta aceptada',
  cambio_rechazado: 'Propuesta rechazada',
  cambio_anulado: 'Propuesta anulada',
  cambio_recibido: 'Le ha llegado lo tuyo',
  cambio_hecho: 'Cambio hecho',
  cambio_deshecho: 'Cambio deshecho',
  cambio_direccion: 'Dirección lista',
  cambio_enviado: 'Enviado',
  cambio_cobro: 'Datos de pago',
  cambio_pagado: 'Pagado',
  cambio_toque: 'Recordatorio',
  cambio_problema: 'Problema avisado',
}
export function propuestaDe(mensaje) {
  const texto = String(mensaje?.body || '').trim()
  const a = Array.isArray(mensaje?.adjuntos) ? mensaje.adjuntos.find((x) => x && x.tipo === 'propuesta' && x.oferta) : null
  const porTexto = EVENTOS_POR_TEXTO.find(([re]) => re.test(texto))?.[1] || null
  if (!a && !porTexto) return null
  // Una contraoferta se escribe con el mismo tipo que una propuesta: la
  // distingue el texto.
  const evento = porTexto === 'cambio_contraoferta' ? porTexto : (a?.evento || porTexto)
  return {
    oferta: a?.oferta || null,
    evento,
    titulo: TITULO_DE_EVENTO[evento] || 'Propuesta de cambio',
    texto: texto.replace(/\s*La tienes arriba de la conversación\.$/, ''),
    enlace: `/mi-coleccion?ver=cambios${a?.oferta ? `#oferta-${a.oferta}` : ''}`,
  }
}

// LOS PASOS DE UN TRATO EN LA CONVERSACIÓN, COMO LÍNEAS (1497, PINGU: «buah,
// esto es una locura… es horrible»; eligió lo recomendado). Cada paso es una
// línea gris contada como lo diría una persona («Lauyks ha aceptado la
// propuesta»), no un globo con «Propuesta aceptada · He aceptado tu propuesta.
// Cuando te llegue lo mío…». `fraseDeEvento` da la frase con quién la hace y la
// misma sin él, para juntar lo que una persona hace seguido.
const DINERO = /(\d+(?:[.,]\d+)? €)/
export function fraseDeEvento(evento, { mia = false, nombre = 'La otra persona', texto = '' } = {}) {
  const n = nombre
  const euros = (DINERO.exec(texto) || [])[1] || ''
  const como = /PayPal/.test(texto) ? 'PayPal' : 'Bizum'
  const por = /certificado/.test(texto) ? ' por certificado' : ''
  const tabla = {
    cambio_propuesta: mia ? ['Has mandado una propuesta', 'has mandado una propuesta'] : [`${n} te ha mandado una propuesta`, 'te ha mandado una propuesta'],
    cambio_contraoferta: mia ? ['Has cambiado la propuesta', 'has cambiado la propuesta'] : [`${n} ha cambiado la propuesta`, 'ha cambiado la propuesta'],
    cambio_aceptado: mia ? ['Has aceptado la propuesta', 'has aceptado la propuesta'] : [`${n} ha aceptado la propuesta`, 'ha aceptado la propuesta'],
    cambio_rechazado: mia ? ['Has rechazado la propuesta', 'has rechazado la propuesta'] : [`${n} ha rechazado la propuesta`, 'ha rechazado la propuesta'],
    cambio_anulado: mia ? ['Has anulado la propuesta', 'has anulado la propuesta'] : [`${n} ha anulado la propuesta`, 'ha anulado la propuesta'],
    cambio_direccion: mia ? ['Has puesto tu dirección', 'has puesto tu dirección'] : [`${n} ha puesto su dirección`, 'ha puesto su dirección'],
    cambio_cobro: mia ? [`Has puesto tu ${como}`, `has puesto tu ${como}`] : [`${n} ha puesto su ${como}`, `ha puesto su ${como}`],
    // Que ha pagado lo DICE quien paga: lo confirma quien cobra (1496).
    cambio_pagado: mia ? [`Has pagado ${euros}`.trim(), `has pagado ${euros}`.trim()] : [`${n} dice que te ha pagado ${euros}`.trim(), `dice que te ha pagado ${euros}`.trim()],
    cambio_enviado: mia ? [`Lo has enviado${por}`, `lo has enviado${por}`] : [`${n} te lo ha enviado${por}`, `te lo ha enviado${por}`],
    cambio_recibido: mia ? ['Has confirmado que te ha llegado', 'has confirmado que te ha llegado'] : [`${n} ya tiene lo tuyo`, 'ya tiene lo tuyo'],
    cambio_hecho: ['Trato hecho', 'trato hecho'],
    cambio_problema: mia ? ['Has avisado a PokeDoc de un problema', 'has avisado a PokeDoc de un problema'] : [`${n} ha avisado a PokeDoc de un problema`, 'ha avisado a PokeDoc de un problema'],
    cambio_toque: mia ? ['Le has recordado el trato', 'le has recordado el trato'] : [`${n} te recuerda el trato`, 'te recuerda el trato'],
    cambio_deshecho: mia ? ['Has deshecho el trato', 'has deshecho el trato'] : [`${n} ha deshecho el trato`, 'ha deshecho el trato'],
  }
  return tabla[evento] || [TITULO_DE_EVENTO[evento] || 'Propuesta de cambio', '']
}

// Lo que cierra una propuesta: de ella queda UNA línea.
const CIERRAN = new Set(['cambio_anulado', 'cambio_rechazado', 'cambio_hecho', 'cambio_deshecho'])
const TITULO_DE_PASADA = { cambio_anulado: 'Propuesta anulada', cambio_rechazado: 'Propuesta rechazada', cambio_hecho: 'Trato hecho', cambio_deshecho: 'Trato deshecho' }
const JUNTAR_MS = 10 * 60 * 1000

// Cómo se pinta cada mensaje de un trato del hilo: `Map(id → { titulo,
// extra: [...], pasada, oculta })`. Una propuesta pasada (anulada, rechazada,
// hecha, deshecha o cambiada por una contraoferta posterior) se queda en su
// última línea («Propuesta anulada»); lo que una misma persona hace seguido de
// un mismo trato (en diez minutos, sin nada en medio) va en una línea:
// «Lauyks ha aceptado la propuesta · ha puesto su Bizum».
export function lineasDelHilo(mensajes = [], miId = null, nombre = 'La otra persona') {
  const lista = mensajes.filter((m) => !m?.deleted_at)
  const evs = lista.map((m, i) => ({ m, i, p: propuestaDe(m) })).filter((x) => x.p)
  const clave = (x) => x.p.oferta || `sin-${x.m.id}`
  const ultimo = new Map()
  for (const x of evs) ultimo.set(clave(x), x)
  const pasada = (k) => {
    const u = ultimo.get(k)
    if (CIERRAN.has(u.p.evento)) return true
    // Una contraoferta posterior de otra propuesta la sustituye.
    return evs.some((y) => y.i > u.i && y.p.evento === 'cambio_contraoferta' && clave(y) !== k)
  }
  const out = new Map()
  let previa = null
  for (const x of evs) {
    const k = clave(x)
    const mia = x.m.sender_id === miId
    if (pasada(k)) {
      const u = ultimo.get(k)
      if (u !== x) out.set(x.m.id, { oculta: true })
      else out.set(x.m.id, { titulo: TITULO_DE_PASADA[x.p.evento] || 'Propuesta cambiada por otra', extra: [], pasada: true })
      previa = null
      continue
    }
    const [con, sin] = fraseDeEvento(x.p.evento, { mia, nombre, texto: x.p.texto })
    const pegada = previa && previa.i === x.i - 1 && clave(previa) === k && previa.m.sender_id === x.m.sender_id && new Date(x.m.created_at) - new Date(previa.m.created_at) <= JUNTAR_MS
    if (pegada && sin) {
      out.get(previa.m.id).extra.push(sin)
      out.set(x.m.id, { oculta: true, en: previa.m.id })
      previa = { ...x, m: previa.m, i: x.i }
      continue
    }
    out.set(x.m.id, { titulo: con, extra: [], pasada: false })
    previa = x
  }
  return out
}

// El adjunto de una línea del escaparate: solo lo que hace falta para
// pintarla y para que la tienda la encuentre (`stock_id`), nada del coste.
export function adjuntoDeCarta(linea, tiendaId) {
  if (!linea?.id) return null
  const precio = linea.precio == null ? null : Number(linea.precio)
  return {
    tipo: 'carta', stock_id: String(linea.id), tienda: tiendaId,
    card_id: linea.card_id || null, market: linea.market || 'WEST', product_id: linea.product_id ?? null,
    nombre: String(linea.nombre || '').slice(0, 120), idioma: linea.idioma || null, estado: linea.estado || null,
    variante: linea.variante || null, precio: Number.isFinite(precio) ? precio : null,
  }
}

// La línea de la bandeja: «Tú: …», «Foto», «2 fotos · texto», «Mensaje
// eliminado». `foto` dice si lleva icono delante.
export function resumenDeUltimo(mensaje, mio) {
  if (!mensaje) return { texto: '', foto: false }
  if (mensaje.deleted_at) return { texto: 'Mensaje eliminado', foto: false }
  const n = adjuntosDe(mensaje).length
  const texto = String(mensaje.body || '').trim()
  const fotos = n === 0 ? '' : n === 1 ? 'Foto' : `${n} fotos`
  const carta = cartasDe(mensaje)[0]
  const cuerpo = [carta ? `Carta: ${carta.nombre || 'una carta'}` : '', fotos, texto].filter(Boolean).join(' · ')
  return { texto: `${mio ? 'Tú: ' : ''}${cuerpo}`, foto: n > 0 }
}

// Qué cabe de lo que alguien quiere adjuntar: lo que pase de MAX_FOTOS
// contando lo que ya hay se queda fuera, y lo que pese más del tope
// también. Devuelve las dos listas para poder avisar de lo que no entra.
export function cabenAdjuntos(actuales, nuevos, { max = MAX_FOTOS, maxMB = MAX_MB_POR_FOTO } = {}) {
  const aceptados = []
  const rechazados = []
  let hueco = Math.max(0, max - (actuales || []).length)
  for (const f of nuevos || []) {
    const esImagen = /^image\//.test(String(f?.type || ''))
    if (!esImagen) rechazados.push({ fichero: f, motivo: 'no es una imagen' })
    else if (f.size > maxMB * 1024 * 1024) rechazados.push({ fichero: f, motivo: `pesa más de ${maxMB} MB` })
    else if (hueco <= 0) rechazados.push({ fichero: f, motivo: `como mucho ${max} fotos por mensaje` })
    else {
      aceptados.push(f)
      hueco--
    }
  }
  return { aceptados, rechazados }
}

// La medida a la que se reduce una foto: el lado mayor a `ladoMax`, y
// nunca se agranda.
export function medidaReducida(ancho, alto, ladoMax = 1600) {
  const mayor = Math.max(ancho, alto)
  if (!mayor || mayor <= ladoMax) return { ancho, alto }
  const f = ladoMax / mayor
  return { ancho: Math.max(1, Math.round(ancho * f)), alto: Math.max(1, Math.round(alto * f)) }
}

// Enter envía solo con teclado de verdad: en el móvil Enter es «línea
// nueva», como en cualquier app de mensajes.
export function enterEnvia(evento, conRaton) {
  return !!conRaton && evento.key === 'Enter' && !evento.shiftKey && !evento.isComposing
}

// FIJAR Y ARCHIVAR (1141). Archivada lo es hasta que llega un mensaje
// posterior: entonces vuelve sola a la lista (PINGU eligió que sí).
export function estaArchivada(c) {
  if (!c?.archivadaAt) return false
  return !c.lastMessage || new Date(c.lastMessage.created_at) <= new Date(c.archivadaAt)
}

// Las fijadas arriba (la última fijada primero) y después por el último
// mensaje, como siempre. Las archivadas van aparte (`estaArchivada`).
export function ordenarConversaciones(lista) {
  const fecha = (c) => new Date(c.lastMessage?.created_at || 0).getTime()
  return [...lista].sort((a, b) => {
    if (!!a.fijadaAt !== !!b.fijadaAt) return a.fijadaAt ? -1 : 1
    if (a.fijadaAt && b.fijadaAt) return new Date(b.fijadaAt) - new Date(a.fijadaAt)
    return fecha(b) - fecha(a)
  })
}

// LAS REACCIONES (1141): las cuatro del foro, en el mismo orden y con sus
// iconos (tema.js, `REACCIONES`). Las de un mensaje, contadas y con la tuya.
export const REACCIONES_MENSAJE = [
  ['like', 'thumbsUp', 'me gusta'],
  ['love', 'heart', 'me encanta'],
  ['laugh', 'smile', 'me hace gracia'],
  ['wow', 'zap', 'me sorprende'],
]
export function reaccionesDeMensaje(todas, messageId, miId) {
  const suyas = (todas || []).filter((r) => r.message_id === messageId)
  const cuentas = REACCIONES_MENSAJE.map(([kind]) => ({ kind, n: suyas.filter((r) => r.kind === kind).length })).filter((x) => x.n)
  return { cuentas, mia: suyas.find((r) => r.user_id === miId)?.kind || null }
}

// La cita de una respuesta: quién y un trozo del texto (o qué llevaba).
export function citaDe(original, nombreDe) {
  if (!original) return null
  const texto = String(original.body || '').trim().replace(/\s+/g, ' ')
  const que = original.deleted_at ? 'Mensaje eliminado' : texto ? (texto.length > 90 ? `${texto.slice(0, 90)}…` : texto) : (Array.isArray(original.adjuntos) && original.adjuntos.some((a) => a?.tipo === 'carta') ? 'Una carta' : 'Una foto')
  return { id: original.id, quien: nombreDe(original.sender_id), que }
}

// UNA COMPRA A UNA TIENDA (1250): el adjunto `{ tipo: 'oferta_tienda', oferta,
// evento }` que deja cada paso de `tienda_oferta_*`. Y de cada oferta, cuál es
// su ÚLTIMO mensaje (el que lleva la tarjeta viva; los de antes, una línea).
export function ofertaTiendaDe(mensaje) {
  const a = Array.isArray(mensaje?.adjuntos) ? mensaje.adjuntos.find((x) => x && x.tipo === 'oferta_tienda' && x.oferta) : null
  return a ? { oferta: String(a.oferta), evento: String(a.evento || '') } : null
}
export function ultimosDeOfertas(mensajes = []) {
  const ultimo = new Map()
  for (const m of mensajes) {
    const o = ofertaTiendaDe(m)
    if (o) ultimo.set(o.oferta, m.id)
  }
  return new Set(ultimo.values())
}

// «Pedir fotos» (1251): el adjunto `{ tipo: 'fotos_tienda', stock_id, evento }`
// de cuando se piden (`fotos_pedidas`) y de cuando se suben (`fotos_subidas`).
export function fotosTiendaDe(mensaje) {
  const a = Array.isArray(mensaje?.adjuntos) ? mensaje.adjuntos.find((x) => x && x.tipo === 'fotos_tienda' && x.stock_id) : null
  return a ? { stock_id: String(a.stock_id), evento: String(a.evento || '') } : null
}

// ¿Lleva este enlace a OTRA vista de Mensajes (1267)? Una conversación, la
// bandeja o «Nueva» se abren sin recargar; un ancla de la misma vista
// (`#msg-…`, las citas) no es otra vista, y lo de fuera tampoco.
export function esOtraVistaDeMensajes(href, actual) {
  try {
    const a = new URL(actual)
    const u = new URL(href, a)
    if (u.origin !== a.origin || !/^\/mensajes(\.html)?$/.test(u.pathname)) return false
    return !(u.search === a.search && /^\/mensajes(\.html)?$/.test(a.pathname) && u.hash)
  } catch {
    return false
  }
}
