// ── Lo puro de las propuestas de cambio (tandas 942 y 943) ──
//
// Sin DOM ni Supabase: lo importan js/cambio-propuesta.js y las pruebas en
// Node. Todo se cuenta desde quien MIRA: «das» y «recibes» son suyos, y el
// dinero se dice como «te paga» o «le pagas», nunca «de» y «para».

export const FICHERO_MIGRACION = 'supabase-migration-942-propuestas-cambio.sql'

export const COMOS = [
  { id: 'bizum', nombre: 'Bizum' },
  { id: 'mano', nombre: 'En mano' },
  { id: 'paypal', nombre: 'PayPal' },
  { id: 'otro', nombre: 'Otro' },
]
export const nombreDeComo = (id) => COMOS.find((c) => c.id === id)?.nombre || ''

export const euros = (n) => `${Number(n || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
const centimos = (n) => Math.round((Number(n) || 0) * 100)

// Lo que suma cada lado y el dinero, desde quien mira. `items`: con `mia`
// (true si la da quien mira), `precio` (por copia, o null) y `cantidad`.
// `dinero`: { cantidad, pagaYo } — pagaYo true si paga quien mira.
export function balanceDe(items = [], dinero = {}) {
  let doy = 0
  let recibo = 0
  let sinPrecio = 0
  for (const it of items) {
    const n = Number(it.cantidad) || 1
    if (it.precio == null) { sinPrecio++; continue }
    if (it.mia) doy += centimos(it.precio) * n
    else recibo += centimos(it.precio) * n
  }
  const d = centimos(dinero.cantidad)
  // Lo que se lleva cada uno: el que paga «da» además el dinero.
  const misLados = dinero.pagaYo ? { das: doy + d, recibes: recibo } : { das: doy, recibes: recibo + d }
  const diferencia = misLados.recibes - misLados.das
  // Cuadra si la diferencia no pasa de un euro o del 5 % de lo que se mueve.
  const tolerancia = Math.max(100, Math.round(Math.max(misLados.das, misLados.recibes) * 0.05))
  return {
    doy: doy / 100,
    recibo: recibo / 100,
    dinero: d / 100,
    das: misLados.das / 100,
    recibes: misLados.recibes / 100,
    diferencia: diferencia / 100,
    cuadra: Math.abs(diferencia) <= tolerancia,
    sinPrecio,
  }
}

// La diferencia que se propone en dinero, con los precios de hoy: quién
// paga y cuánto. Nada si ya cuadra.
export function dineroQueCuadra(items = []) {
  const b = balanceDe(items, {})
  const falta = Math.round((b.doy - b.recibo) * 100) / 100
  if (Math.abs(falta) < 0.5) return { cantidad: 0, pagaYo: false }
  return falta > 0 ? { cantidad: falta, pagaYo: false } : { cantidad: -falta, pagaYo: true }
}

// El dinero de una propuesta GUARDADA, desde quien mira.
export function dineroDeOferta(oferta, yo) {
  const cantidad = Number(oferta?.dinero) || 0
  if (!cantidad || !oferta?.dinero_paga) return { cantidad: 0, pagaYo: false }
  const paga = oferta.dinero_paga === 'de' ? oferta.de : oferta.para
  return { cantidad, pagaYo: paga === yo, como: oferta.dinero_como || null }
}

export function textoDeDinero({ cantidad, pagaYo, como } = {}, nombreOtro = 'Te') {
  if (!cantidad) return ''
  const quien = pagaYo ? `Le pagas ${euros(cantidad)}` : `${nombreOtro === 'Te' ? 'Te paga' : `${nombreOtro} te paga`} ${euros(cantidad)}`
  return `${quien}${como ? ` · ${nombreDeComo(como)}` : ''}`
}

// Para la RPC: el dinero va como «quién paga», 'de' (quien propone) o 'para'.
export const pagaParaRpc = ({ cantidad, pagaYo }) => (Number(cantidad) > 0 ? (pagaYo ? 'de' : 'para') : null)

// EL TOTAL A MANO (1106, PINGU: «que sea editable… si estoy vendiendo un lote,
// abaratarlo un poco, o redondear: sale 4,99 y digo 5 euros»). Se escribe el
// total y se reparte entre las cartas en proporción a lo que valía cada una
// (su precio, o el de Cardmarket, o a partes iguales si no hay ninguno), para
// que la tarjeta siga sumando lo mismo. Devuelve el precio por copia de cada
// una, en céntimos exactos: lo que sobra del redondeo va a la línea de una
// copia que más pesa.
export function repartirTotal(items = [], total = 0) {
  const objetivo = Math.max(0, Math.round((Number(total) || 0) * 100))
  if (!items.length) return []
  const n = (it) => Math.max(1, Number(it.cantidad) || 1)
  const valor = (it) => Number(it.precio ?? it.precioCm) || 0
  let pesos = items.map((it) => valor(it) * n(it))
  if (!pesos.some((x) => x > 0)) pesos = items.map(n)
  const suma = pesos.reduce((a, b) => a + b, 0)
  const precios = items.map((it, i) => Math.floor(((objetivo * pesos[i]) / suma) / n(it)))
  let resto = objetivo - precios.reduce((a, c, i) => a + c * n(items[i]), 0)
  // El resto, primero a las líneas de una copia (cuadra al céntimo); si no
  // hay, a la que más pesa, de copia en copia mientras quepa.
  const orden = items.map((_, i) => i).sort((a, b) => (n(items[a]) === 1) - (n(items[b]) === 1) || pesos[a] - pesos[b]).reverse()
  for (const i of orden) {
    if (resto <= 0) break
    const m = Math.floor(resto / n(items[i]))
    if (m > 0) { precios[i] += m; resto -= m * n(items[i]) }
  }
  return precios.map((c) => c / 100)
}

// «Redondear»: el total al euro más cercano (y nunca a cero si había algo).
export const totalRedondo = (total) => (Number(total) > 0 ? Math.max(1, Math.round(Number(total))) : 0)

// EL ENVÍO (1099, PINGU: «normal son 2 € y el certificado son 7 €»). Los
// precios están también en `cambio_envio_precio` de la migración 1099: si
// cambian, en los dos.
export const ENVIOS = [
  { id: 'normal', nombre: 'Ordinario', precio: 2 },
  { id: 'certificado', nombre: 'Certificado', precio: 7 },
  { id: 'mano', nombre: 'En mano', precio: 0 },
]

// EL ENVÍO AUTOMÁTICO (1108, PINGU con la tabla de Cardmarket: «lo normal es
// ordinario, con un valor máximo de 25; más de 25, certificado y ya está…
// que te diga automáticamente qué tipo de envío escoger»). Los precios son la
// columna «Price» de su tabla para España → España (sello y sobre), y el peso
// sale de su «¿cuántas cartas caben?»: 4 en 20 g, 17 en 50 g, 40 en 100 g y,
// de ahí, 40 más cada 100 g. La misma tabla está en `cambio_envio_tarifa`
// (migración 1108): si cambia, en los dos.
export const ORDINARIO_HASTA = 25
const SOBRES = [[4, 20], [17, 50], [40, 100]]
export function pesoDeCartas(cartas) {
  const n = Math.max(1, Math.floor(Number(cartas) || 1))
  for (const [caben, gramos] of SOBRES) if (n <= caben) return gramos
  return 100 + Math.ceil((n - 40) / 40) * 100
}
const ORDINARIA = [[50, 1.45], [100, 2.25], [500, 4.2]]
const CERTIFICADO = [
  { hasta: 150, nombre: 'Paq Ligero', pesos: [[250, 7.06], [500, 8.56], [1000, 11.61], [2000, 13.64]] },
  { hasta: 200, nombre: 'paquete con valor declarado de 200 €', pesos: [[1000, 26.65], [2000, 30.1], [5000, 35.95]] },
  { hasta: 500, nombre: 'paquete con valor declarado de 500 €', pesos: [[1000, 60.1], [2000, 65.95], [5000, 70.81]] },
  { hasta: 1000, nombre: 'paquete con valor declarado de 1.000 €', pesos: [[1000, 125.95], [2000, 130.81], [5000, 136.65]] },
  { hasta: Infinity, nombre: 'mensajería con seguro', pesos: [[20000, 150]] },
]
const porPeso = (tramos, g) => (tramos.find(([max]) => g <= max) || tramos[tramos.length - 1])[1]
// Cómo va un envío de `cartas` cartas que valen `valor` €: { tipo ('normal' es
// ordinario, como en la base), nombre, precio, gramos }.
export function envioAutomatico(valor, cartas) {
  const v = Math.max(0, Number(valor) || 0)
  const gramos = pesoDeCartas(cartas)
  if (v <= ORDINARIO_HASTA && gramos <= 500) return { tipo: 'normal', nombre: 'Carta ordinaria', precio: porPeso(ORDINARIA, gramos), gramos }
  const t = CERTIFICADO.find((x) => v <= x.hasta)
  return { tipo: 'certificado', nombre: t.nombre, precio: porPeso(t.pesos, gramos), gramos }
}
// Los envíos de un trato, uno por quien manda cartas: lo que vale lo suyo (sus
// precios; en una venta sin precios, el dinero) y cuántas son. `items` con
// `quien` (guardados) o `mia` (el editor, con `yo` y `otro`).
export function enviosDe(items = [], { yo = null, otro = null, dinero = 0 } = {}) {
  const de = (it) => it.quien ?? (it.mia ? yo : otro)
  const quienes = [...new Set(items.map(de))]
  return quienes.map((quien) => {
    const suyas = items.filter((it) => de(it) === quien)
    const cartas = suyas.reduce((n, it) => n + (Number(it.cantidad) || 1), 0)
    let valor = suyas.reduce((n, it) => n + (Number(it.precio) || 0) * (Number(it.cantidad) || 1), 0)
    if (!valor && quienes.length === 1) valor = Number(dinero) || 0
    return { quien, cartas, valor: Math.round(valor * 100) / 100, ...envioAutomatico(valor, cartas) }
  })
}
// Los de un trato ya guardado: si solo manda uno y ya se eligió cómo, manda lo elegido (1715, web y app).
export function enviosDelTrato(o) {
  const E = enviosDe(o?.items, { dinero: o?.dinero })
  return E.length === 1 && o.envio_tipo && o.envio_tipo !== 'mano' && Number(o.envio_precio) > 0 ? [{ ...E[0], tipo: o.envio_tipo, precio: Number(o.envio_precio) }] : E
}
// El localizador de Correos con el número ya puesto (1715). Su formato no está documentado, así que quien lo abre
// también copia el número: si algún día deja de leerlo, se pega y listo.
export const enCorreos = (n) => `https://www.correos.es/es/es/herramientas/localizador/envios/detalle?tracking-number=${encodeURIComponent(String(n || '').replace(/\s+/g, ''))}`
export const envioDe = (id) => ENVIOS.find((e) => e.id === id) || null

// Qué es un trato desde quien mira (1099): si solo das cartas, «vendo»; si
// solo te las dan, «compro»; si las dos cosas, «cambio».
export function tipoDe(items = [], yo = null) {
  const mias = items.filter((it) => (yo == null ? it.mia : it.quien === yo)).length
  const suyas = items.length - mias
  if (mias && !suyas) return 'vendo'
  if (suyas && !mias) return 'compro'
  return 'cambio'
}

// El título de una propuesta guardada, desde quien mira.
export function tituloDe(oferta, yo, nombreOtro) {
  const tipo = tipoDe(oferta?.items || [], yo)
  if (tipo === 'vendo') return oferta?.de === yo ? `Venta a ${nombreOtro}` : `Le vendes a ${nombreOtro}`
  if (tipo === 'compro') return oferta?.de === yo ? `Compra a ${nombreOtro}` : `${nombreOtro} te vende`
  return `Cambio con ${nombreOtro}`
}

// Quién paga el envío (1099, lo recomendado): en una venta, quien compra (el
// lado que no da cartas), y se le suma a lo que paga; en un cambio cada uno
// paga lo que manda, así que nadie le paga el envío al otro.
export function pagaElEnvio(oferta) {
  const items = oferta?.items || []
  const daDe = items.some((it) => it.quien === oferta?.de)
  const daPara = items.some((it) => it.quien === oferta?.para)
  if (daDe && !daPara) return oferta?.para || null
  if (daPara && !daDe) return oferta?.de || null
  return null
}

// Lo que le llega a una persona en un cambio (1098): las copias del otro y
// el dinero que paga el otro, con el envío si se lo paga a ella (1099).
// `quien` es su id.
export function queRecibe(oferta, quien) {
  const cartas = (oferta?.items || []).filter((it) => it.quien !== quien).reduce((n, it) => n + (Number(it.cantidad) || 1), 0)
  const cantidad = Number(oferta?.dinero) || 0
  const paga = oferta?.dinero_paga === 'de' ? oferta?.de : oferta?.dinero_paga === 'para' ? oferta?.para : null
  const envio = Number(oferta?.envio_precio) || 0
  const pagaEnvio = envio > 0 ? pagaElEnvio(oferta) : null
  const dinero = (cantidad > 0 && paga && paga !== quien ? cantidad : 0) + (pagaEnvio && pagaEnvio !== quien ? envio : 0)
  return { cartas, dinero: Math.round(dinero * 100) / 100 }
}

// El botón de confirmar dice lo que te llega (1098, PINGU: «si son cartas,
// cartas recibidas; en el caso de ser una, recibido; si tengo que recibir
// dinero, dinero recibido»). Null si no te llega nada: no hay nada que
// confirmar (la 1098 te da por confirmado al aceptar).
export function textoDeRecibido({ cartas, dinero } = {}) {
  if (cartas && dinero) return 'Recibido'
  if (cartas === 1) return 'Carta recibida'
  if (cartas > 1) return 'Cartas recibidas'
  if (dinero) return 'Dinero recibido'
  return null
}

// «2 cartas y 30,00 €», para decir qué confirma cada uno.
export function loQueEs({ cartas, dinero } = {}) {
  const c = cartas ? `${cartas} ${cartas === 1 ? 'carta' : 'cartas'}` : ''
  const d = dinero ? euros(dinero) : ''
  return [c, d].filter(Boolean).join(' y ') || 'nada'
}

// LA DIRECCIÓN (1102, PINGU: «que alguien cuando acepta el envío también
// pueda meter su dirección… en el caso de cambio, que los dos»). La pone
// quien RECIBE cartas en un trato por correo; el dinero no la necesita. Los
// tamaños son los de `trade_offer_direcciones` (migración 1102).
export const CAMPOS_DIRECCION = [
  { id: 'nombre', nombre: 'Nombre y apellidos', min: 2, max: 120, auto: 'name' },
  { id: 'calle', nombre: 'Calle, número, piso', min: 3, max: 200, auto: 'street-address' },
  { id: 'cp', nombre: 'Código postal', min: 3, max: 12, auto: 'postal-code' },
  { id: 'ciudad', nombre: 'Ciudad', min: 2, max: 80, auto: 'address-level2' },
  { id: 'provincia', nombre: 'Provincia', min: 0, max: 80, auto: 'address-level1', opcional: true },
  { id: 'telefono', nombre: 'Teléfono', min: 0, max: 30, auto: 'tel', opcional: true },
]

// Lo escrito, limpio, y lo que falta. `error` null si vale.
export function validarDireccion(d = {}) {
  const dir = {}
  const faltan = []
  for (const c of CAMPOS_DIRECCION) {
    const v = String(d?.[c.id] ?? '').trim().slice(0, c.max)
    dir[c.id] = v || (c.opcional ? null : '')
    if (!c.opcional && v.length < c.min) faltan.push(c.nombre.toLowerCase())
  }
  return { dir, error: faltan.length ? `Falta ${faltan.join(', ')}.` : null }
}

// Las líneas de una dirección, como en un sobre.
export const lineasDeDireccion = (d) => (d ? [d.nombre, d.calle, [d.cp, d.ciudad].filter(Boolean).join(' ') + (d.provincia ? ` (${d.provincia})` : ''), d.telefono ? `Tel. ${d.telefono}` : ''].filter(Boolean) : [])
// «C/ Mayor 12, 3.º B · 28013 Madrid»: para una línea.
export const direccionCorta = (d) => (d ? [d.calle, [d.cp, d.ciudad].filter(Boolean).join(' ')].filter(Boolean).join(' · ') : '')

// Si va por correo (y no se cambió a en mano al aceptar).
export const vaPorCorreo = (o) => o?.envio === 'correo' && o?.envio_tipo !== 'mano'
// Si a esa persona le mandan cartas por correo: entonces pone su dirección.
export const necesitaDireccion = (o, quien) => vaPorCorreo(o) && (o?.items || []).some((it) => it.quien !== quien)
// `o.direcciones`: { [quien]: dirección } o null si no se sabe (sin la
// migración). Lo que no se sabe no falta.
export const faltaDireccion = (o, quien) => Boolean(o?.direcciones) && necesitaDireccion(o, quien) && !o.direcciones[quien]

// EL COBRO (1107, PINGU: «si elijo Bizum, que yo también tenga el número
// metido, y si es PayPal, el email o el arroba de PayPal»). Lo pone quien
// cobra el dinero del trato; las mismas reglas que `cambio_cobro_poner`.
export const COMOS_CON_DATO = {
  bizum: { nombre: 'Bizum', campo: 'Número de Bizum', ejemplo: '600 11 22 33', tipo: 'tel', auto: 'tel' },
  paypal: { nombre: 'PayPal', campo: 'Email o usuario de PayPal', ejemplo: 'tu@email.com o @usuario', tipo: 'text', auto: 'email' },
}
export function validarCobro(como, texto) {
  const crudo = String(texto ?? '').trim()
  if (como === 'bizum') {
    const dato = crudo.replace(/[^0-9+]/g, '')
    return /^\+?[0-9]{9,15}$/.test(dato) ? { dato, error: null } : { dato, error: 'Ese no parece un número de teléfono para Bizum.' }
  }
  if (como === 'paypal') {
    const ok = crudo.length >= 3 && crudo.length <= 120 && /^(@?[A-Za-z0-9._-]+|[^@ ]+@[^@ ]+\.[^@ ]+|(https?:\/\/)?(www\.)?paypal\.me\/[A-Za-z0-9._-]+)$/.test(crudo)
    return { dato: crudo, error: ok ? null : 'Pon el email o el usuario de PayPal.' }
  }
  return { dato: crudo, error: 'Ese pago no lleva datos.' }
}
// «600 11 22 33» para leerlo; el PayPal, tal cual.
export function datoBonito(como, dato) {
  if (como !== 'bizum' || !dato) return dato || ''
  const m = /^(\+34)?(\d{3})(\d{2})(\d{2})(\d{2})$/.exec(dato)
  return m ? `${m[1] ? '+34 ' : ''}${m[2]} ${m[3]} ${m[4]} ${m[5]}` : dato
}
// Quién cobra: el lado que no paga el dinero apuntado.
export const quienCobra = (o) => (Number(o?.dinero) > 0 ? (o.dinero_paga === 'de' ? o.para : o.dinero_paga === 'para' ? o.de : null) : null)
export const necesitaCobro = (o, quien) => Boolean(COMOS_CON_DATO[o?.dinero_como]) && quienCobra(o) === quien
// `o.cobros`: { [quien]: { como, dato } } o null si no se sabe (sin la migración).
export const faltaCobro = (o, quien) => Boolean(o?.cobros) && necesitaCobro(o, quien) && !o.cobros[quien]

// LO ENVIADO (1103, PINGU: «si es un envío certificado, deberíamos poder poner
// el número de seguimiento»). Solo si la fila trae las columnas (sin la
// migración no se sabe y no se pide).
export const sabeEnvios = (o) => Boolean(o) && 'enviado_de_at' in o
export const mandaPorCorreo = (o, quien) => vaPorCorreo(o) && (o?.items || []).some((it) => it.quien === quien)
export const enviadoDe = (o, quien) => (quien === o?.de ? o?.enviado_de_at : o?.enviado_para_at) || null
export const seguimientoDe = (o, quien) => (quien === o?.de ? o?.seguimiento_de : o?.seguimiento_para) || null
// Le falta mandar lo suyo: ni lo ha dicho ni el otro ha confirmado que le llegó.
export function faltaMandar(o, quien) {
  if (!sabeEnvios(o) || !mandaPorCorreo(o, quien) || enviadoDe(o, quien)) return false
  return !(quien === o.de ? o.recibido_para_at : o.recibido_de_at)
}

// EL PAGO (1494, PINGU comprando por correo: «a mí solo me sale el botón de
// cartas recibidas, no me sale el de he pagado, ni a dónde puedo pagar»).
// Quien paga el dinero apuntado, y lo que paga cada uno: el dinero si es
// suyo y el envío si lo paga él (una venta). Lo dice con «Ya te he pagado»
// (`cambio_pagado`), como las cartas con «Ya lo he enviado»; confirma quien
// lo recibe, con «Dinero recibido».
export const quienPaga = (o) => (Number(o?.dinero) > 0 ? (o.dinero_paga === 'de' ? o.de : o.dinero_paga === 'para' ? o.para : null) : null)
export function loQuePaga(o, quien) {
  const dinero = quienPaga(o) === quien ? Number(o.dinero) || 0 : 0
  const envio = Number(o?.envio_precio) > 0 && pagaElEnvio(o) === quien ? Number(o.envio_precio) : 0
  return Math.round((dinero + envio) * 100) / 100
}
export const sabePagos = (o) => Boolean(o) && 'pagado_de_at' in o
export const pagadoDe = (o, quien) => (quien === o?.de ? o?.pagado_de_at : o?.pagado_para_at) || null
// Le falta pagar (por correo: en mano se paga al quedar): ni lo ha dicho ni
// el otro ha confirmado lo suyo.
export function faltaPagar(o, quien) {
  if (!sabePagos(o) || !vaPorCorreo(o) || pagadoDe(o, quien) || !(loQuePaga(o, quien) > 0)) return false
  return !(quien === o.de ? o.recibido_para_at : o.recibido_de_at)
}
// Por correo y aceptado sin Bizum ni PayPal (sin elegir, En mano u Otro): quien
// cobra elige uno y pone su dato (1494), o el comprador no sabe a dónde pagar.
// Quien vende comprueba el pago ANTES de mandar (1496, PINGU: «si yo le doy
// ya he pagado y pasa al siguiente paso sin confirmar que el pago está hecho,
// ¿qué?»). En una venta por correo, a quien cobra le falta decir «Dinero
// recibido»: hasta entonces, lo suyo es comprobarlo, no mandarlo.
export function esperaPago(o, quien) {
  const otro = quien === o?.de ? o?.para : o?.de
  return sabePagos(o) && vaPorCorreo(o) && o?.estado === 'aceptada' && loQuePaga(o, otro) > 0 && !mandaPorCorreo(o, otro) && !(quien === o.de ? o.recibido_de_at : o.recibido_para_at)
}
export const faltaComoCobrar = (o, quien) => o?.estado === 'aceptada' && Boolean(o?.cobros) && vaPorCorreo(o) && !COMOS_CON_DATO[o?.dinero_como] && quienCobra(o) === quien && !o.cobros[quien]

// Lo que dice una propuesta de su estado, a quien mira, y qué puede hacer.
export function estadoDe(oferta, yo, nombreOtro = 'la otra persona') {
  const mia = oferta?.de === yo
  const otro = mia ? oferta?.para : oferta?.de
  const yaLoTengo = mia ? oferta?.recibido_de_at : oferta?.recibido_para_at
  const loTieneEl = mia ? oferta?.recibido_para_at : oferta?.recibido_de_at
  // En revisión (1500): lo de cada paso espera a que lo mire moderación.
  if (oferta?.estado === 'aceptada' && oferta?.problema_at) {
    const lo = oferta.problema_de === yo ? 'Nos has avisado de un problema' : `${nombreOtro} nos ha avisado de un problema`
    return { texto: 'En revisión', tono: 'espera', acciones: ['anular'], corto: 'En revisión', frase: `${lo} con este trato y lo estamos mirando. Mientras, no se puede cerrar; os escribimos por aquí.` }
  }
  switch (oferta?.estado) {
    case 'enviada':
      return mia
        ? { texto: `Esperando a ${nombreOtro}`, tono: 'espera', acciones: ['editar', 'anular'], corto: `Esperando a que ${nombreOtro} acepte`, frase: oferta?.envio === 'correo' ? `Esperando a que ${nombreOtro} elija el envío y acepte.` : `Esperando a que ${nombreOtro} acepte.` }
        : { texto: 'Te toca', tono: 'toca', acciones: ['aceptar', 'editar', 'rechazar'], corto: oferta?.envio === 'correo' ? 'Elige el envío y acepta' : 'Acepta o haz una contraoferta', frase: oferta?.envio === 'correo' ? (oferta?.direcciones && necesitaDireccion(oferta, yo) ? 'Te toca: elige el envío, pon tu dirección y acepta, o haz una contraoferta.' : 'Te toca: elige el envío y acepta, o haz una contraoferta.') : 'Te toca: acepta o haz una contraoferta.' }
    case 'aceptada':
      // Por correo, sin tu dirección no te lo pueden mandar (1102).
      if (!yaLoTengo && faltaDireccion(oferta, yo)) return { texto: 'Te toca', tono: 'toca', acciones: ['anular'], corto: 'Pon tu dirección', frase: `Te toca: pon tu dirección para que ${nombreOtro} te lo envíe.` }
      // Por Bizum o PayPal, sin tu dato no te pueden pagar (1107).
      if (faltaCobro(oferta, yo)) return { texto: 'Te toca', tono: 'toca', acciones: yaLoTengo ? ['anular'] : ['lo-tengo', 'anular'], corto: `Pon tu ${COMOS_CON_DATO[oferta.dinero_como].nombre}`, frase: `Te toca: pon tu ${COMOS_CON_DATO[oferta.dinero_como].nombre} para que ${nombreOtro} te pague.` }
      if (!loTieneEl && faltaComoCobrar(oferta, yo) && !pagadoDe(oferta, otro)) return { texto: 'Te toca', tono: 'toca', acciones: yaLoTengo ? ['anular'] : ['lo-tengo', 'anular'], corto: 'Dile cómo te paga', frase: `Te toca: dile a ${nombreOtro} cómo te paga (Bizum o PayPal).` }
      if (!loTieneEl && faltaCobro(oferta, otro)) return { texto: `Falta su ${COMOS_CON_DATO[oferta.dinero_como].nombre}`, tono: 'espera', acciones: yaLoTengo ? ['anular'] : ['lo-tengo', 'anular'], corto: `Falta su ${COMOS_CON_DATO[oferta.dinero_como].nombre}`, frase: `Esperando a que ${nombreOtro} ponga su ${COMOS_CON_DATO[oferta.dinero_como].nombre} para pagarle.` }
      if (!loTieneEl && faltaDireccion(oferta, otro)) return { texto: 'Falta su dirección', tono: 'espera', acciones: yaLoTengo ? ['anular'] : ['lo-tengo', 'anular'], corto: 'Falta su dirección', frase: `Esperando a que ${nombreOtro} ponga su dirección para mandárselo.` }
      // En una venta, primero el pago: «Dinero recibido» y luego mandarlo (1496).
      if (faltaMandar(oferta, yo) && esperaPago(oferta, yo)) {
        const cuanto = euros(loQuePaga(oferta, otro))
        const donde = COMOS_CON_DATO[oferta.dinero_como]?.nombre
        return pagadoDe(oferta, otro)
          ? { texto: 'Te toca', tono: 'toca', acciones: ['lo-tengo', 'anular'], corto: 'Comprueba el pago', frase: `${nombreOtro} dice que ya te ha pagado ${cuanto}. Míralo${donde ? ` en tu ${donde}` : ''} y, cuando lo veas, pulsa «Dinero recibido»; luego se lo mandas.` }
          : { texto: 'Esperando el pago', tono: 'espera', acciones: ['lo-tengo', 'anular'], corto: `Esperando a que ${nombreOtro} te pague`, frase: `${nombreOtro} tiene que pagarte ${cuanto}. Cuando te diga que ya lo ha hecho, te llega un aviso: lo compruebas y se lo mandas.` }
      }
      // Con su dirección, te toca mandarlo y decirlo (1103).
      if (faltaMandar(oferta, yo)) return { texto: 'Te toca', tono: 'toca', acciones: yaLoTengo ? ['anular'] : ['lo-tengo', 'anular'], corto: 'Mándaselo', frase: yaLoTengo && loQuePaga(oferta, otro) > 0 ? `Ya tienes el dinero: mándaselo a ${nombreOtro} y pulsa «Ya lo he enviado».` : pagadoDe(oferta, otro) ? `${nombreOtro} dice que ya te ha pagado: compruébalo, mándaselo y pulsa «Ya lo he enviado».` : `Te toca: mándaselo a ${nombreOtro} y pulsa «Ya lo he enviado».` }
      // Y quien paga, que pague y lo diga (1494).
      if (faltaPagar(oferta, yo)) return { texto: 'Te toca', tono: 'toca', acciones: yaLoTengo ? ['anular'] : ['lo-tengo', 'anular'], corto: `Págale ${euros(loQuePaga(oferta, yo))}`, frase: `Te toca: págale ${euros(loQuePaga(oferta, yo))} a ${nombreOtro} y pulsa «Ya te he pagado».` }
      if (!yaLoTengo && enviadoDe(oferta, otro)) {
        const seg = seguimientoDe(oferta, otro)
        return { texto: 'En camino', tono: 'toca', acciones: ['lo-tengo', 'anular'], corto: 'Ya te lo ha enviado', frase: `${nombreOtro} ya te lo ha enviado${seg ? ` (seguimiento ${seg})` : ''}. Cuando te llegue, confírmalo.` }
      }
      // Has pagado y aún no lo ha comprobado (1496): a esperar, no a confirmar.
      if (!yaLoTengo && pagadoDe(oferta, yo) && esperaPago(oferta, otro)) return { texto: 'Pagado', tono: 'espera', acciones: ['lo-tengo', 'anular'], corto: `Esperando a que ${nombreOtro} confirme tu pago`, frase: `Le has dicho que ya le has pagado. Cuando ${nombreOtro} lo vea, lo confirma y te lo manda.` }
      // Ya ha confirmado tu pago y falta que te lo mande (1496).
      if (!yaLoTengo && loTieneEl && sabeEnvios(oferta) && mandaPorCorreo(oferta, otro) && !enviadoDe(oferta, otro)) return { texto: 'Pago confirmado', tono: 'espera', acciones: ['lo-tengo', 'anular'], corto: `Esperando a que ${nombreOtro} te lo envíe`, frase: `${nombreOtro} ya tiene lo tuyo. Cuando te lo mande, te llega un aviso.` }
      if (!yaLoTengo) return { texto: loTieneEl ? `${nombreOtro} ya tiene lo tuyo` : 'Aceptado', tono: 'toca', acciones: ['lo-tengo', 'anular'], corto: !vaPorCorreo(oferta) && !loTieneEl ? 'Quedad y dáoslo' : 'Cuando te llegue, confírmalo', frase: loTieneEl ? `${nombreOtro} ya tiene lo tuyo. Cuando te llegue lo suyo, confírmalo.` : vaPorCorreo(oferta) ? 'Aceptado: mandaos lo vuestro y confírmalo cuando te llegue.' : 'Quedad y cambiaos las cartas; cuando tengas lo suyo, púlsalo. Cuando lo pulséis los dos, las cartas cambian de colección solas.' }
      return { texto: `Esperando a que ${nombreOtro} lo confirme`, tono: 'espera', acciones: ['anular'], corto: `Esperando a que ${nombreOtro} lo confirme`, frase: `Esperando a que a ${nombreOtro} le llegue lo tuyo y lo confirme.` }
    case 'hecha':
      // Lo hecho se dice como lo que fue (1225): una venta no es un cambio.
      return { texto: { vendo: 'Venta hecha', compro: 'Compra hecha' }[tipoDe(oferta?.items || [], yo)] || 'Cambio hecho', tono: 'hecho', acciones: oferta?.deshacer_hasta && new Date(oferta.deshacer_hasta) > new Date() ? ['deshacer'] : [], corto: 'Hecho', frase: 'Hecho: las cartas ya están en la colección de cada uno.' }
    case 'rechazada':
      return { texto: 'Rechazada', tono: 'fin', acciones: [] }
    case 'anulada':
      return { texto: 'Anulada', tono: 'fin', acciones: [] }
    case 'cambiada':
      return { texto: 'Cambiada por otra', tono: 'fin', acciones: [] }
    default:
      return { texto: '', tono: 'fin', acciones: [] }
  }
}

// Los cuatro pasos y cuál toca.
export function pasoDe(oferta) {
  if (oferta?.estado === 'hecha') return 4
  if (oferta?.estado === 'aceptada') return oferta.recibido_de_at || oferta.recibido_para_at ? 3 : 2
  return 1
}

// Los pasos que se pintan y el que está ahora (desde 1, como `pasoDe`). Por
// correo, con las direcciones sabidas, uno más: «Dirección» (1102).
export function pasosDe(o) {
  const conDireccion = Boolean(o?.direcciones) && vaPorCorreo(o)
  if (!conDireccion) return { nombres: ['Propuesta', 'Aceptada', 'Recibido', 'Hecho'], paso: pasoDe(o) }
  // Y con lo enviado sabido, «Enviado» (1103).
  const conEnvio = sabeEnvios(o)
  const nombres = conEnvio ? ['Propuesta', 'Aceptada', 'Dirección', 'Enviado', 'Recibido', 'Hecho'] : ['Propuesta', 'Aceptada', 'Dirección', 'Recibido', 'Hecho']
  if (o.estado === 'hecha') return { nombres, paso: nombres.length }
  if (o.estado !== 'aceptada') return { nombres, paso: 1 }
  if (o.recibido_de_at || o.recibido_para_at) return { nombres, paso: nombres.length - 1 }
  if (faltaDireccion(o, o.de) || faltaDireccion(o, o.para)) return { nombres, paso: 2 }
  if (conEnvio && !faltaMandar(o, o.de) && !faltaMandar(o, o.para)) return { nombres, paso: 4 }
  return { nombres, paso: 3 }
}

// LOS PASOS DE TU TRATO (1495, PINGU: «los pasos a seguir más claros,
// dependiendo si es una venta, un cambio o una compra»; eligió lo
// recomendado). En vertical, desde quien mira, con quién hace cada uno y
// cuándo lo hizo: una compra es Pagar › Te lo envía › Te llega; una venta,
// Te paga › Enviar › Le llega; un cambio, Os lo enviáis › Os llega; en mano,
// Os veis y os lo dais. Lo que hacen los dos va en un paso («Los dos»).
// Cada paso: { id, titulo, quien, estado ('si' | 'ahora' | 'no'), cuando
// (ISO, si está hecho) }. «Ahora» es lo que ya se puede hacer: lo que hace
// cada uno no espera a lo del otro si no le hace falta (quien vende puede
// mandarlo antes de que le paguen), así que puede haber dos a la vez.
export function pasosDelTrato(o, yo, nombre = 'la otra persona') {
  if (!o) return []
  const otro = o.de === yo ? o.para : o.de
  const recibido = (q) => (q === o.de ? o.recibido_de_at : o.recibido_para_at) || null
  const hecha = o.estado === 'hecha'
  const viva = o.estado === 'enviada' || o.estado === 'aceptada'
  const aceptada = hecha || o.estado === 'aceptada' || Boolean(o.aceptada_at)
  const quienEs = (q) => (q === yo ? 'Tú' : nombre)
  const items = o.items || []
  const manda = (q) => items.some((it) => it.quien === q)
  const pasos = []
  // Cada paso por persona; si los dos hacen lo mismo, uno solo de «Los dos».
  const unoODos = (id, gente, { titulo, ya, hecho, cuando, tras = [] }) => {
    if (!gente.length) return
    if (gente.length === 2) {
      const [a, b] = gente
      const si = gente.filter(hecho)
      pasos.push({ id, titulo: titulo.dos, quien: si.length === 1 ? `${ya(si[0])}; ${si[0] === yo ? `falta ${nombre}` : 'faltas tú'}` : 'Los dos', hecho: hecho(a) && hecho(b), cuando: [cuando(a), cuando(b)].filter(Boolean).sort().at(-1) || null, tras })
      return
    }
    const q = gente[0]
    pasos.push({ id, titulo: q === yo ? titulo.yo : titulo.otro, quien: quienEs(q), hecho: hecho(q), cuando: cuando(q), tras })
  }
  const yoAcepto = o.para === yo
  pasos.push({ id: 'aceptar', titulo: aceptada ? 'Aceptada' : yoAcepto ? 'Aceptar' : 'La acepta', quien: aceptada ? '' : quienEs(o.para), hecho: aceptada, cuando: o.aceptada_at || null, tras: [] })
  const porCorreo = vaPorCorreo(o)
  let pagadores = []
  if (!porCorreo) {
    // En mano: quedáis y cada uno confirma lo suyo.
    pasos.push({ id: 'mano', titulo: 'Os veis y os lo dais', quien: recibido(yo) && !recibido(otro) ? `Tú ya lo tienes; falta ${nombre}` : recibido(otro) && !recibido(yo) ? `${nombre} ya lo tiene; faltas tú` : 'Los dos', hecho: hecha, cuando: o.hecha_at || null, tras: ['aceptar'] })
  } else {
    const gente = [o.de, o.para]
    // Quien recibe cartas pone su dirección (1102), si se sabe de direcciones.
    if (o.direcciones) {
      unoODos('direccion', gente.filter((q) => necesitaDireccion(o, q)), {
        titulo: { yo: 'Poner tu dirección', otro: 'Pone su dirección', dos: 'Las direcciones' },
        ya: (q) => (q === yo ? 'Tú ya la has puesto' : `${nombre} ya la ha puesto`),
        hecho: (q) => hecha || Boolean(o.direcciones[q]) || Boolean(recibido(q)) || Boolean(enviadoDe(o, q === o.de ? o.para : o.de)),
        cuando: () => null,
        tras: ['aceptar'],
      })
    }
    // Quien paga (1494): el dinero suyo y el envío si es una venta.
    pagadores = gente.filter((q) => loQuePaga(o, q) > 0)
    unoODos('pagar', pagadores, {
      titulo: { yo: 'Pagar', otro: 'Te paga', dos: 'Os pagáis' },
      ya: (q) => (q === yo ? 'Tú ya has pagado' : `${nombre} ya ha pagado`),
      // Hecho cuando lo CONFIRMA quien cobra (1496), no cuando quien paga lo dice.
      hecho: (q) => hecha || Boolean(recibido(q === o.de ? o.para : o.de)),
      cuando: (q) => recibido(q === o.de ? o.para : o.de),
      tras: ['aceptar'],
    })
    // Quien manda cartas y lo dice (1103), si se sabe de envíos.
    const mandan = gente.filter(manda)
    if (sabeEnvios(o)) {
      unoODos('enviar', mandan, {
        titulo: { yo: 'Enviar', otro: 'Te lo envía', dos: 'Os lo enviáis' },
        ya: (q) => (q === yo ? 'Tú ya lo has enviado' : `${nombre} ya lo ha enviado`),
        hecho: (q) => hecha || Boolean(enviadoDe(o, q)) || Boolean(recibido(q === o.de ? o.para : o.de)),
        cuando: (q) => enviadoDe(o, q),
        // En una venta, quien vende manda tras comprobar el pago (1496).
        tras: pagadores.length === 1 && mandan.length === 1 && pagadores[0] !== mandan[0] ? ['aceptar', 'direccion', 'pagar'] : ['aceptar', 'direccion'],
      })
    }
    // Y quien recibe cartas lo confirma al llegarle.
    unoODos('llega', gente.filter((q) => mandan.some((m) => m !== q)), {
      titulo: { yo: 'Te llega', otro: 'Le llega', dos: 'Os llega' },
      ya: (q) => (q === yo ? 'A ti ya te ha llegado' : `A ${nombre} ya le ha llegado`),
      hecho: (q) => hecha || Boolean(recibido(q)),
      cuando: (q) => recibido(q),
      tras: sabeEnvios(o) ? ['enviar'] : ['aceptar', 'direccion'],
    })
  }
  // Dicho «Ya te he pagado» y sin confirmar: el paso lo cuenta.
  const pagar = pasos.find((p) => p.id === 'pagar')
  if (pagar && !pagar.hecho && pagadores.length === 1 && pagadoDe(o, pagadores[0])) pagar.quien = pagadores[0] === yo ? `Ya lo has dicho; falta que ${nombre} lo confirme` : 'Dice que ya te ha pagado; falta que lo confirmes'
  // Lo último es confirmar: quien solo recibe dinero lo hace con «Dinero recibido».
  const faltan = o.estado === 'aceptada' ? [yo, otro].filter((q) => !recibido(q)) : []
  const queFalta = faltan.length === 1 ? (faltan[0] === yo ? 'Falta que lo confirmes tú' : `Falta que lo confirme ${nombre}`) : 'Las cartas cambian de colección solas'
  pasos.push({ id: 'hecho', titulo: 'Hecho', quien: hecha ? '' : queFalta, hecho: hecha, cuando: o.hecha_at || null, tras: pasos.map((p) => p.id) })
  const hechoId = new Set(pasos.filter((p) => p.hecho).map((p) => p.id))
  return pasos.map(({ hecho, tras, ...p }) => ({
    ...p,
    estado: hecho ? 'si' : viva && tras.every((t) => hechoId.has(t) || !pasos.some((x) => x.id === t)) ? 'ahora' : 'no',
    cuando: hecho ? p.cuando : null,
  }))
}

// «Hoy, 10:12», «Ayer, 18:40», «El lunes» o «3 nov.»: cuándo se hizo un paso.
export function cuandoCorto(iso, ahora = new Date()) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const dia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const dias = Math.round((dia(ahora) - dia(d)) / 86400000)
  const hora = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  if (dias <= 0) return `Hoy, ${hora}`
  if (dias === 1) return `Ayer, ${hora}`
  if (dias < 7) return `El ${d.toLocaleDateString('es-ES', { weekday: 'long' })}`
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', ...(d.getFullYear() !== ahora.getFullYear() ? { year: 'numeric' } : {}) })
}

// DALE UN TOQUE (1498, PINGU eligió lo recomendado): si la otra persona lleva
// dos días sin mover el trato, quien espera se lo puede recordar, una vez al
// día (`cambio_toque`; el toque no cuenta como movimiento). Una propuesta sin
// contestar solo la recuerda quien la mandó.
export const DIA_MS = 86400000
export const sabeToques = (o) => Boolean(o) && 'toque_de_at' in o
export const diasQuieto = (o, ahora = Date.now()) => Math.max(0, Math.floor((ahora - new Date(o?.updated_at || o?.created_at).getTime()) / DIA_MS))
export const miToque = (o, yo) => (yo === o?.de ? o?.toque_de_at : o?.toque_para_at) || null
export function puedeRecordar(o, yo, ahora = Date.now()) {
  if (!sabeToques(o) || !(o.estado === 'enviada' || o.estado === 'aceptada')) return false
  if (o.estado === 'enviada' && o.de !== yo) return false
  if (diasQuieto(o, ahora) < 2) return false
  const t = miToque(o, yo)
  return !(t && ahora - new Date(t).getTime() < DIA_MS)
}

// EL PRECIO DE MERCADO, A LA VISTA (1499, PINGU eligió lo recomendado): lo
// que vale hoy en Cardmarket lo que os cambiáis, al lado de lo que pagáis.
// Sin juicios: solo el dato. `cmDe(item)` da el precio de UNA copia (o null).
export function mercadoDe(items = [], cmDe = () => null) {
  let total = 0
  let faltan = 0
  for (const it of items) {
    const v = Number(cmDe(it))
    if (Number.isFinite(v) && v > 0) total += v * (Number(it.cantidad) || 1)
    else faltan += 1
  }
  return { total: Math.round(total * 100) / 100, faltan }
}
// «un 8 % más», «un 5 % menos» o «casi lo mismo» (a 2 puntos o menos).
export function diferencia(precio, mercado) {
  if (!(precio > 0) || !(mercado > 0)) return ''
  const pct = Math.round(((precio - mercado) / mercado) * 100)
  if (Math.abs(pct) <= 2) return 'casi lo mismo'
  return `un ${Math.abs(pct)} % ${pct > 0 ? 'más' : 'menos'}`
}
// La frase de debajo del detalle, desde quien mira. `dinero`: lo que paga o
// cobra por las cartas (sin el envío). Null si no hay precios que comparar.
export function fraseDeMercado({ tipo, das = [], recibes = [], dinero = 0, cmDe }) {
  const sin = (m) => (m.faltan ? ` (sin precio para ${m.faltan} ${m.faltan === 1 ? 'carta' : 'cartas'})` : '')
  if (tipo === 'compro' || tipo === 'vendo') {
    const m = mercadoDe(tipo === 'compro' ? recibes : das, cmDe)
    if (!(m.total > 0)) return null
    // Con alguna sin precio, el porcentaje engañaría: solo el total.
    const d = m.faltan ? '' : diferencia(Number(dinero) || 0, m.total)
    return `${tipo === 'compro' ? 'Pagas' : 'Te pagan'} ${euros(dinero)} · en Cardmarket, ${euros(m.total)}${sin(m)}${d ? `: ${d}` : ''}.`
  }
  const md = mercadoDe(das, cmDe)
  const mr = mercadoDe(recibes, cmDe)
  if (!(md.total > 0) && !(mr.total > 0)) return null
  return `En Cardmarket, lo que das vale ${euros(md.total)}${sin(md)} y lo que recibes, ${euros(mr.total)}${sin(mr)}.`
}

// ALGO VA MAL (1500, PINGU eligió lo recomendado): desde el «⋯» de un trato
// aceptado, o hecho hace menos de dos semanas, se avisa a moderación
// (`cambio_problema`). Aceptado, queda en revisión (`problema_at`) y la base
// no lo deja cerrar hasta que lo mire un admin.
export const MOTIVOS_DE_PROBLEMA = [
  ['no_llega', 'No me ha llegado'],
  ['no_es', 'No es la carta que era'],
  ['estado', 'Está peor de lo que se dijo'],
  ['no_paga', 'No me ha pagado'],
  ['otro', 'Otra cosa'],
]
export const sabeProblemas = (o) => Boolean(o) && 'problema_at' in o
export function puedeAvisarProblema(o, ahora = Date.now()) {
  if (!sabeProblemas(o)) return false
  if (o.estado === 'aceptada') return !o.problema_at
  return o.estado === 'hecha' && Boolean(o.hecha_at) && ahora - new Date(o.hecha_at).getTime() < 14 * 86400000
}

// Viva = lo que todavía pide algo a alguien (o se puede deshacer).
// Un trato HECHO ya no está en curso aunque aún se pueda deshacer (1225,
// PINGU: «ya lo he recibido… debería ponerse en acabados»): pasa al Historial
// al momento y su «Deshacer» va en su pop-up mientras dure el plazo.
export const estaViva = (o) => o?.estado === 'enviada' || o?.estado === 'aceptada'

// Lo que va a pasar al cerrar el cambio, para enseñarlo antes: lo que sale
// de tu colección y lo que entra, y el dinero. `items` desde quien mira.
export function loQueSeMueve(items = [], dinero = {}) {
  return {
    salen: items.filter((it) => it.mia),
    entran: items.filter((it) => !it.mia),
    dinero: Number(dinero.cantidad) > 0 ? dinero : null,
  }
}

// La lista para la RPC: lo mío con su línea; lo suyo con línea o pedido.
export function itemsParaRpc(items = []) {
  return items.map((it) => (it.mia
    ? { de: 'yo', linea: it.linea, cantidad: it.cantidad || 1, precio: it.precio ?? null }
    : it.linea
      ? { de: 'otro', linea: it.linea, cantidad: it.cantidad || 1, precio: it.precio ?? null }
      : { de: 'otro', card_id: it.card_id, market: it.market || 'WEST', idioma: it.idioma || 'es', estado: it.estado || 'NM', variante: it.variante || 'normal', cantidad: it.cantidad || 1, precio: it.precio ?? null }))
}

// QUÉ HA CAMBIADO desde la versión anterior (1550, «La propuesta que te
// llega»): la franja de arriba de una contraoferta dice lo que cambió y nada
// más, desde quien mira. Cada cosa es { que, antes, ahora } (el precio, el
// pago, el envío) o { que, texto } (las cartas: «te pide 1 carta más»). Sin
// la anterior, o si no cambió nada que se vea, una lista vacía.
export function cambiosDesde(anterior, actual, yo) {
  if (!anterior || !actual) return []
  const fuera = []
  const firmado = (o) => { const d = dineroDeOferta(o, yo); return d.pagaYo ? -d.cantidad : d.cantidad }
  const [dA, dN] = [firmado(anterior), firmado(actual)]
  if (centimos(dA) !== centimos(dN)) {
    const tipo = tipoDe(actual.items || [], yo)
    if (tipo !== 'cambio' && Math.sign(dA) === Math.sign(dN)) fuera.push({ que: 'precio', antes: euros(Math.abs(dA)), ahora: euros(Math.abs(dN)) })
    else {
      const frase = (x) => (!x ? 'sin dinero' : x > 0 ? `te paga ${euros(x)}` : `le pagas ${euros(-x)}`)
      fuera.push({ que: 'dinero', antes: frase(dA), ahora: frase(dN) })
    }
  }
  const cuenta = (o, mias) => (o.items || []).filter((it) => (it.quien === yo) === mias).reduce((a, it) => a + (Number(it.cantidad) || 1), 0)
  const clave = (it) => `${it.card_id}|${it.idioma || ''}|${it.variante || ''}|${it.quien === yo ? 'y' : 'o'}`
  const juego = (o) => (o.items || []).map(clave).sort().join(',')
  for (const mias of [true, false]) {
    const n = cuenta(actual, mias) - cuenta(anterior, mias)
    const c = (k) => `${k} ${k === 1 ? 'carta' : 'cartas'}`
    if (n) fuera.push({ que: 'cartas', texto: mias ? `te pide ${c(Math.abs(n))} ${n > 0 ? 'más' : 'menos'}` : `te da ${c(Math.abs(n))} ${n > 0 ? 'más' : 'menos'}` })
  }
  if (!fuera.some((x) => x.que === 'cartas') && juego(anterior) !== juego(actual)) fuera.push({ que: 'cartas', texto: 'otras cartas' })
  const envio = (o) => (o.envio === 'mano' ? 'en mano' : o.envio === 'correo' ? 'por correo' : '')
  if (envio(anterior) && envio(actual) && envio(anterior) !== envio(actual)) fuera.push({ que: 'envío', antes: envio(anterior), ahora: envio(actual) })
  const como = (o) => nombreDeComo(o.dinero_como)
  if (dN && como(anterior) && como(actual) && como(anterior) !== como(actual)) fuera.push({ que: 'pago', antes: como(anterior), ahora: como(actual) })
  return fuera
}

// RESPUESTAS RÁPIDAS (1551, «Repaso de la web», B): lo que se suele escribir
// en cada momento de un trato, para tocarlo y mandarlo (se queda en la caja,
// se puede cambiar). Sale de lo mismo que «Te toca» (`estadoDe`), desde quien
// mira; con nada que decir, solo «¡Gracias!».
export function respuestasRapidas(o, yo) {
  if (!o || !yo) return []
  const otro = o.de === yo ? o.para : o.de
  const mias = []
  if (o.estado === 'enviada') {
    if (o.para === yo) mias.push('Lo miro y te digo', '¿Podemos quedar en mano?')
    else mias.push('¿Has podido mirarla?', 'Sin prisa')
  } else if (o.estado === 'aceptada') {
    const yaTengo = yo === o.de ? o.recibido_de_at : o.recibido_para_at
    if (!vaPorCorreo(o)) mias.push('¿Dónde quedamos?', '¿Te va bien mañana?')
    else {
      const loTieneEl = yo === o.de ? o.recibido_para_at : o.recibido_de_at
      const pago = sabePagos(o) && loQuePaga(o, yo) > 0 && !loTieneEl
      if (pago) mias.push(pagadoDe(o, yo) ? '¿Te ha llegado el pago?' : 'Ahora te pago')
      if (esperaPago(o, yo) && !pagadoDe(o, otro)) mias.push('Avísame cuando lo pagues')
      else if (faltaMandar(o, yo)) mias.push('Te lo mando hoy')
      else if (enviadoDe(o, yo) && !loTieneEl) mias.push('Ya te lo he mandado')
      const meMandan = (o.items || []).some((it) => it.quien === otro)
      if (meMandan && !yaTengo && !(pago && !pagadoDe(o, yo))) mias.push(enviadoDe(o, otro) ? '¡Me ha llegado!' : '¿Me lo mandas hoy?')
    }
  }
  mias.push('¡Gracias!')
  return [...new Set(mias)].slice(0, 3)
}
