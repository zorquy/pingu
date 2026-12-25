// Las cuentas de un pedido a una tienda (1693): varias cartas, un total y un envío. Sin DOM ni red: las usan la web
// (js/tienda-pedido.js) y las apps. Lo que cuenta de verdad lo vuelve a calcular la base (`tienda_pedido_enviar`).
import { envioAutomatico } from './cambio-propuesta-puro.js'
import { minimoDeOferta, queEsLaOferta } from './tiendas-puro.js'

export const MAX_LINEAS = 60
const dos = (n) => Math.round(n * 100) / 100
// Lo que se escribe en un campo de dinero: «12,5», « 12.50 € ».
export const dinero = (t) => {
  const limpio = String(t ?? '').replace(/[^\d.,]/g, '').replace(',', '.')
  return limpio === '' ? null : dos(Number(limpio))
}

// Solo entra lo que tiene precio a la vista: lo demás se le pregunta a la tienda.
export const sePuedePedir = (f, sinPrecios = false) => Boolean(f) && !sinPrecios && Number(f.precio) > 0 && Number(f.unidades) > 0

export function poner(lineas, f, n = 1) {
  const ya = lineas.find((l) => l.id === f.id)
  if (ya) return cuantas(lineas, f.id, ya.n + n)
  if (lineas.length >= MAX_LINEAS) return lineas
  return [...lineas, { ...f, n: Math.min(Math.max(1, n), Number(f.unidades) || 1) }]
}
export const quitar = (lineas, id) => lineas.filter((l) => l.id !== id)
export const cuantas = (lineas, id, n) => (n < 1 ? quitar(lineas, id) : lineas.map((l) => (l.id === id ? { ...l, n: Math.min(n, Number(l.unidades) || 1, 99) } : l)))

// Al volver, lo que hay AHORA en la tienda manda: el precio de hoy, no más de las que quedan, y fuera lo que ya no está.
// `frescas`: Map id → fila (o null si ya no está). Lo que no venga en el mapa se queda como estaba.
export function alDia(lineas, frescas) {
  const fuera = []
  const quedan = []
  for (const l of lineas) {
    if (!frescas.has(l.id)) { quedan.push(l); continue }
    const f = frescas.get(l.id)
    if (!sePuedePedir(f)) fuera.push(l)
    else quedan.push({ ...l, ...f, n: Math.min(l.n, Number(f.unidades)) })
  }
  return { lineas: quedan, fuera }
}

// `total`: lo que ofrece por todas (null = al precio de la tienda).
export function cuentaDelPedido(lineas, { envio = 'correo', total = null, minimo = null } = {}) {
  const cartas = lineas.reduce((n, l) => n + l.n, 0)
  const suma = dos(lineas.reduce((n, l) => n + Number(l.precio) * l.n, 0))
  const ofrece = total == null ? suma : Math.min(dos(Number(total)), suma)
  const bajoDe = minimoDeOferta(suma, minimo)
  const porCorreo = envio === 'correo' && cartas > 0
  const unEnvio = porCorreo ? envioAutomatico(ofrece, cartas).precio : 0
  // Lo que costaría comprarlas de una en una, cada una con su envío.
  const sueltos = porCorreo ? lineas.reduce((n, l) => n + envioAutomatico(Number(l.precio) * l.n, l.n).precio, 0) : 0
  return {
    cartas, suma, ofrece, envio: unEnvio, aPagar: dos(ofrece + unEnvio),
    ahorra: lineas.length > 1 ? Math.max(0, dos(sueltos - unEnvio)) : 0,
    que: queEsLaOferta(ofrece, suma),
    minimo: bajoDe,
    vale: ofrece > 0 && !(bajoDe != null && ofrece < bajoDe),
  }
}

export const nCartas = (n) => (n === 1 ? '1 carta' : `${n} cartas`)
