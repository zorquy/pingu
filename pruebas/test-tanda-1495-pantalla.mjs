// Tanda 1495 — Tratos más sencillos (PINGU: «la interfaz más moderna, los
// pasos a seguir más claros, dependiendo si es una venta, un cambio o una
// compra… más sencillo, más visual»; eligió lo recomendado). Se mira:
//   · los pasos de ESTE trato (`pasosDelTrato`): una compra es Pagar › Te lo
//     envía › Te llega; una venta, Te paga › Enviar › Le llega; un cambio por
//     correo, Os lo enviáis › Os llega; en mano, Os veis y os lo dais; con
//     quién hace cada uno y cuándo;
//   · «En curso»: lo que te toca primero, el chip del tipo en su color, la
//     barra de los pasos y «Te toca: págale 57,06 €»;
//   · el trato abierto: «Ahora te toca» arriba con su botón, lo que os
//     cambiáis (abanico ⇄ ficha), los pasos en vertical, y Cambiarla, Anular
//     y escribirle en «⋯»; la Contraoferta y Rechazar de una recibida, a la
//     vista;
//   · en el PC el pop-up a dos columnas; en el móvil, una;
//   · en Mensajes, la misma tarjeta.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('── 1. Los pasos de cada tipo de trato (puro) ──')
const P = await import(`${RAIZ}/js/cambio-propuesta-puro.js`)
const base = { id: 'x', de: 'yo', para: 'ella', estado: 'aceptada', envio: 'correo', envio_tipo: 'ordinario', dinero: 0, envio_precio: 0, aceptada_at: '2026-11-29T17:40:00Z', recibido_de_at: null, recibido_para_at: null, enviado_de_at: null, enviado_para_at: null, pagado_de_at: null, pagado_para_at: null, direcciones: {}, cobros: {} }
const t = (o, yo) => P.pasosDelTrato(o, yo, 'Lauyks').map((p) => `${p.titulo}:${p.estado}`).join(' › ')
// Compro yo: ella da la carta y yo pago 50 € + 7,06 € de envío.
const compra = { ...base, items: [{ quien: 'ella' }], dinero: 50, dinero_paga: 'de', dinero_como: 'bizum', envio_precio: 7.06, direcciones: { yo: { calle: 'Mayor' } }, cobros: { ella: { como: 'bizum', dato: '600112233' } } }
// Desde la 1496, quien vende manda tras comprobar el pago: «Te lo envía» espera a «Pagar».
check('una compra: Aceptada › Poner tu dirección › Pagar (ahora) › Te lo envía › Te llega › Hecho', t(compra, 'yo') === 'Aceptada:si › Poner tu dirección:si › Pagar:ahora › Te lo envía:no › Te llega:no › Hecho:no', t(compra, 'yo'))
check('  …y desde quien vende: Te paga › Enviar › Le llega', t(compra, 'ella') === 'Aceptada:si › Pone su dirección:si › Te paga:ahora › Enviar:no › Le llega:no › Hecho:no', t(compra, 'ella'))
// «Pagar» se da por hecho cuando lo CONFIRMA quien cobra (1496), con su cuándo.
const pagada = { ...compra, pagado_de_at: '2026-11-30T10:00:00Z', recibido_para_at: '2026-11-30T10:12:00Z', enviado_para_at: '2026-11-30T11:00:00Z' }
const pp = P.pasosDelTrato(pagada, 'yo', 'Lauyks')
check('  …pagada y enviada: «Pagar» y «Te lo envía» hechos con su cuándo; ahora «Te llega»', pp.find((p) => p.id === 'pagar').estado === 'si' && pp.find((p) => p.id === 'pagar').cuando === '2026-11-30T10:12:00Z' && pp.find((p) => p.id === 'llega').estado === 'ahora', JSON.stringify(pp))
check('  …y lo que pide cada uno, corto: «Págale 57,06 €» y, a quien vende, esperar el pago (1496)', P.estadoDe(compra, 'yo', 'Lauyks').corto === 'Págale 57,06 €' && P.estadoDe(compra, 'ella', 'Pingu').corto === 'Esperando a que Pingu te pague', `${P.estadoDe(compra, 'yo', 'Lauyks').corto} | ${P.estadoDe(compra, 'ella', 'Pingu').corto}`)
// Un cambio por correo: lo de los dos va en un paso, «Los dos».
const cambio = { ...base, items: [{ quien: 'yo' }, { quien: 'ella' }], direcciones: { yo: { calle: 'a' }, ella: { calle: 'b' } }, enviado_de_at: '2026-11-30T09:00:00Z' }
check('un cambio por correo: Las direcciones › Os lo enviáis › Os llega', t(cambio, 'yo') === 'Aceptada:si › Las direcciones:si › Os lo enviáis:ahora › Os llega:no › Hecho:no', t(cambio, 'yo'))
check('  …con quién falta: «Tú ya lo has enviado; falta Lauyks»', P.pasosDelTrato(cambio, 'yo', 'Lauyks').find((p) => p.id === 'enviar').quien === 'Tú ya lo has enviado; falta Lauyks')
const mano = { ...cambio, envio: 'mano', envio_tipo: 'mano', enviado_de_at: null }
check('en mano: Aceptada › Os veis y os lo dais (Los dos) › Hecho', t(mano, 'yo') === 'Aceptada:si › Os veis y os lo dais:ahora › Hecho:no' && P.pasosDelTrato(mano, 'yo', 'L')[1].quien === 'Los dos', t(mano, 'yo'))
check('una propuesta sin aceptar: «Aceptar» es tuyo si te la mandan', t({ ...mano, estado: 'enviada', aceptada_at: null }, 'ella').startsWith('Aceptar:ahora') && t({ ...mano, estado: 'enviada', aceptada_at: null }, 'yo').startsWith('La acepta:ahora'))
check('hecha: todo hecho', P.pasosDelTrato({ ...cambio, estado: 'hecha', hecha_at: '2026-11-30T12:00:00Z' }, 'yo', 'L').every((p) => p.estado === 'si'))
const venta = { ...compra, enviado_para_at: '2026-11-30T11:00:00Z', recibido_de_at: '2026-11-30T12:00:00Z', pagado_de_at: '2026-11-30T10:00:00Z' }
// Desde la 1496 lo que falta es «Te paga»: dicho, pero sin confirmar.
check('lo último que falta es el «Dinero recibido» de quien vende: «Te paga», ahora, sin confirmar', P.pasosDelTrato(venta, 'ella', 'Pingu').find((p) => p.id === 'pagar').estado === 'ahora' && P.pasosDelTrato(venta, 'ella', 'Pingu').find((p) => p.id === 'pagar').quien === 'Dice que ya te ha pagado; falta que lo confirmes')
const ahora = new Date('2026-11-30T12:00:00')
check('cuándo, corto: «Hoy, 10:12», «Ayer, 18:40», «El miércoles», «3 nov»', P.cuandoCorto('2026-11-30T10:12:00', ahora) === 'Hoy, 10:12' && P.cuandoCorto('2026-11-29T18:40:00', ahora) === 'Ayer, 18:40' && P.cuandoCorto('2026-11-25T18:40:00', ahora) === 'El miércoles' && /^3 nov/.test(P.cuandoCorto('2026-11-03T18:40:00', ahora)), [P.cuandoCorto('2026-11-25T18:40:00', ahora), P.cuandoCorto('2026-11-03T18:40:00', ahora)].join())

// Las pantallas de la 1495 cambiaron con la 1496 (filas y recibo): las mira
// test-tanda-1496-pantalla.mjs.
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
