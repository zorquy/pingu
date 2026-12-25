// Tanda 1693 — Tu pedido a una tienda, en el navegador (móvil y PC). El «+» de cada carta (no en las que no tienen
// precio, ni sin la migración, ni en tu propia tienda), la barra con lo que llevas, que sigue al volver; la hoja con
// cuántas, un solo envío, lo que te ahorras, el pago y «Ofrecer otro total» con el mínimo de la tienda; lo que manda;
// juntarlo con uno sin contestar; lo que ya no está, fuera y dicho. En Mensajes y en Ofertas, las líneas con sus señas,
// «Aceptar las 3» y «No tengo una». Con FOTOS=carpeta deja capturas con las cartas de verdad.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
const FOTOS = process.env.FOTOS
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }

console.log('── Las cuentas ──')
const P = await import(`${REPO}/js/tienda-pedido-puro.js`)
const T = await import(`${REPO}/js/tiendas-puro.js`)
{
  const f = (id, precio, unidades = 1) => ({ id, precio, unidades })
  let l = P.poner(P.poner(P.poner([], f('a', 7)), f('b', 6, 3), 2), f('c', 8))
  const c = P.cuentaDelPedido(l)
  check('7 + 2×6 + 8 = 27 € y 4 cartas; pasa de 25 €, así que va certificado', c.suma === 27 && c.cartas === 4 && c.que === 'pide' && c.envio === 7.06 && c.aPagar === Math.round((27 + c.envio) * 100) / 100, JSON.stringify(c))
  const barato = P.cuentaDelPedido([{ ...f('a', 7), n: 1 }, { ...f('b', 6), n: 1 }, { ...f('c', 8), n: 1 }])
  check('  …tres de 21 € en total: una carta ordinaria, y ahorra dos', barato.envio === 1.45 && barato.ahorra === 2.9, JSON.stringify(barato))
  check('en mano no hay envío ni ahorro', P.cuentaDelPedido(l, { envio: 'mano' }).envio === 0 && P.cuentaDelPedido(l, { envio: 'mano' }).ahorra === 0)
  check('bajo el mínimo no vale; por encima del total se queda en el total', !P.cuentaDelPedido(l, { total: 20, minimo: 80 }).vale && P.cuentaDelPedido(l, { total: 22, minimo: 80 }).vale && P.cuentaDelPedido(l, { total: 99 }).ofrece === 27)
  check('no más de las que quedan, y a cero se va', P.cuantas(l, 'b', 9)[1].n === 3 && P.cuantas(l, 'b', 0).length === 2 && P.poner(l, f('a', 7))[0].n === 1)
  const r = P.alDia(l, new Map([['a', f('a', 5)], ['b', null]]))
  check('al volver: el precio de hoy, fuera lo que ya no está, y lo que no se sabe se queda', r.lineas.map((x) => `${x.id}${x.precio}`).join() === 'a5,c8' && r.fuera.length === 1)
  check('«12,5 €» es 12.5 y vacío es nada', P.dinero(' 12,5 €') === 12.5 && P.dinero('') === null)
  check('los pasos hablan de «lo» en un pedido', T.textoDePaso({ quien: 'tienda', que: 'enviada' }, { soy: 'comprador', nombreTienda: 'Ryu', pedido: true }) === 'Ryu lo envió' && T.textoDePaso({ quien: 'tienda', que: 'enviada' }, { soy: 'comprador', nombreTienda: 'Ryu' }) === 'Ryu la envió' && /no tenía una · 12,50 €/.test(T.textoDePaso({ quien: 'tienda', que: 'quita', precio: 12.5 }, { soy: 'comprador', nombreTienda: 'Ryu', pedido: true })))
}

const TIENDA = { id: 'tienda-1', username: 'ryu', display_name: 'RyuCards', tipo: 'tienda', avatar_url: null }
const CARTAS = [['1', 'Oddish'], ['3', 'Vileplume'], ['7', 'Scyther'], ['26', 'Charmander'], ['30', 'Vulpix']].map(([n, name]) => ({ id: `sv03-${n.padStart(3, '0')}`, set_id: 'sv03', market: 'WEST', local_id: n.padStart(3, '0'), name, image_path: `sv/sv03/${n.padStart(3, '0')}` }))
const FILAS = CARTAS.map((c, i) => ({ id: `e${i + 1}`, card_id: c.id, market: 'WEST', product_id: null, nombre: c.name, set_id: 'sv03', numero: c.local_id, idioma: ['es', 'en', 'ja', 'es', 'fr'][i], estado: ['NM', 'EX', 'NM', 'GD', 'NM'][i], variante: i === 1 ? 'reverse' : 'normal', gradeo: null, unidades: i === 0 ? 3 : 1, precio: [6, 9, 12, 7, null][i], de_tu_lista: i === 1 }))
const SETS = [{ id: 'sv03', name: 'Obsidian Flames', market: 'WEST', tcg_online_code: 'OBF' }]
const b = await chromium.launch()
async function abrir(ruta, { sesion = 'user-1', rpc = {}, sinMig = false, filas = {}, perfil = null, movil = false, FILAS: ff = FILAS, local = null } = {}) {
  const ctx = await b.newContext({ viewport: movil ? { width: 390, height: 844 } : { width: 1360, height: 900 }, ...(movil ? { isMobile: true, hasTouch: true } : {}), deviceScaleFactor: FOTOS ? 2 : 1, colorScheme: 'dark', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = d.sesion
    if (d.perfil) { window.__FAKE_PERFIL__ = d.perfil; localStorage.setItem('pd-tienda', '{"u":"ryu","id":"tienda-1"}') }
    if (d.local && !localStorage.getItem('puesto')) { localStorage.setItem('puesto', '1'); for (const [k, v] of Object.entries(d.local)) localStorage.setItem(k, v) }
    window.__FAKE_PERFILES__ = [d.TIENDA, { id: 'user-1', username: 'ane', display_name: 'Ane', tipo: 'persona' }]
    window.__FAKE_FILAS__ = { tiendas: [{ user_id: 'tienda-1', precio_visible: true }], tienda_stock: [], ...d.filas }
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_SETS__ = d.SETS
    window.__RPC_RESPUESTAS__ = {
      tienda_escaparate: (a) => {
        const f = a.p_filtros || {}
        const sale = d.ff.filter((x) => (!f.carta || x.card_id === f.carta) && (!f.id || x.id === f.id) && !(window.__YANO__ || []).includes(x.id))
        return { total: sale.length, en_escaparate: d.ff.length, de_tu_lista: 0, precios: true, facetas: {}, filas: sale }
      },
      tienda_condiciones: { pagos: ['bizum', 'paypal', 'efectivo'], minimo: 80, ...(d.sinMig ? {} : { pedidos: true }) },
      tienda_pedido_enviar: (a) => ({ id: 'of-9', precio: a.p_total, cartas: 3, que: a.p_total == null ? 'pide' : 'ofrece', envio_precio: 0 }),
      ...d.rpc,
    }
  }, { sesion, rpc, sinMig, filas, perfil, TIENDA, ff, CARTAS, SETS, local })
  if (!FOTOS) await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"/>' }))
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(FOTOS ? 4500 : 2600)
  return { p, ctx, errs }
}
const llamadas = (p, n) => p.evaluate((nombre) => (window.__RPCS__ || []).filter((r) => r.nombre === nombre).map((r) => r.args), n)
const foto = async (p, n) => { if (FOTOS) { await p.waitForTimeout(700); await p.screenshot({ path: `${FOTOS}/${n}.png` }) } }
const mas = (p, id) => p.locator(`[data-tpd-mas="${id}"]`).first()
const tareas = []
const tarea = (f) => tareas.push(f)

for (const movil of [true, false]) tarea(async () => {
  const d = movil ? 'móvil' : 'PC'
  const { p, ctx, errs } = await abrir('/usuario.html?u=ryu', { movil })
  check(`(${d}) un «+» en cada carta con precio, y en la que no lo tiene no`, !errs.length && (await p.locator('[data-tpd-mas]').count()) === 4 && (await p.locator('[data-tpd-mas="e5"]').count()) === 0, errs.join(' | ') + await p.locator('[data-tpd-mas]').count())
  check('sin nada, no hay barra', (await p.locator('.tpd-barra').count()) === 0)
  await foto(p, `${d}-0`)
  await mas(p, 'e1').click(); await mas(p, 'e2').click(); await mas(p, 'e4').click()
  await p.waitForTimeout(400)
  check('tres: la barra dice 3 cartas, 22 € y un solo envío; el «+» pasa a ✓ y no abre la carta', /3 cartas · 22,00\s€/.test(await p.textContent('.tpd-barra')) && /Un solo envío/.test(await p.textContent('.tpd-barra')) && (await mas(p, 'e1').getAttribute('aria-pressed')) === 'true' && (await p.locator('dialog.ptc[open]').count()) === 0)
  const caja = await p.locator('.tpd-barra').boundingBox()
  const tapa = await p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.tpd-barra') != null, { x: caja.x + caja.width - 40, y: caja.y + caja.height / 2 })
  check('  …la barra se ve entera y nada la tapa', tapa && caja.x >= 0 && caja.y + caja.height <= (movil ? 844 : 900), JSON.stringify(caja))
  await foto(p, `${d}-1-tienda`)
  await p.reload(); await p.waitForTimeout(FOTOS ? 4500 : 2600)
  check('al volver a entrar, ahí sigue', /3 cartas/.test(await p.textContent('.tpd-barra')) && (await mas(p, 'e2').getAttribute('aria-pressed')) === 'true')
  await p.click('.tpd-barra'); await p.waitForTimeout(700)
  const env = P.cuentaDelPedido([{ precio: 6, n: 1 }, { precio: 9, n: 1 }, { precio: 7, n: 1 }])
  const eu = (n) => n.toFixed(2).replace('.', ',')
  check('la hoja: tres líneas con bandera y estado, un envío, lo que ahorra y el total', (await p.locator('.tpd-linea').count()) === 3 && (await p.locator('.tpd-linea .pv-bandera').count()) === 3 && (await p.locator('.tpd-linea .chapa-estado').count()) === 3 && (await p.textContent('.tpd-a-pagar')).includes(eu(env.aPagar)) && (await p.textContent('.tpd-ahorra')).includes(eu(env.ahorra)) && /Pedir las 3/.test(await p.textContent('.tpd-enviar')), await p.textContent('.tpd-pie'))
  const h = await p.evaluate(() => { const r = document.querySelector('.tpd').getBoundingClientRect(); const e = document.querySelector('.tpd-enviar').getBoundingClientRect(); return { x: r.x, w: r.width, b: r.bottom, alto: innerHeight, ancho: innerWidth, sobra: document.querySelector('.tpd').scrollWidth - r.width, boton: e.bottom } })
  check(movil ? '  …desde abajo y a lo ancho, con el botón a la vista' : '  …panel pegado a la derecha, con el botón a la vista', (movil ? h.x === 0 && Math.abs(h.b - h.alto) < 2 : Math.abs(h.x + h.w - h.ancho) < 2 && h.w === 460) && h.sobra <= 0 && h.boton <= h.alto, JSON.stringify(h))
  await foto(p, `${d}-2-hoja`)
  await p.click('[data-tpd-linea="e1"] [data-tpd-n="1"]')
  check('dos Oddish: 4 cartas y 28 €', /Pedir las 4/.test(await p.textContent('.tpd-enviar')) && /28,00\s€/.test(await p.textContent('.tpd-cuenta')))
  await p.click('[data-tpd-envio="mano"]'); await p.click('[data-tpd-pago="efectivo"]')
  check('en mano y en efectivo: sin envío', (await p.locator('.tpd-ahorra').count()) === 0 && /Pedir las 4 · 28,00\s€/.test(await p.textContent('.tpd-enviar')))
  await p.click('[data-tpd-envio="correo"]')
  check('  …de vuelta a correo, el efectivo se apaga y pasa a Bizum', (await p.isDisabled('[data-tpd-pago="efectivo"]')) && (await p.getAttribute('[data-tpd-pago="bizum"]', 'aria-pressed')) === 'true')
  await p.click('[data-tpd="otro"]')
  await p.fill('#tpdTotal', '20')
  check('ofrecer 20 (el mínimo es 22,40): lo dice y no deja', /por debajo de 22,40\s€/.test(await p.textContent('.tpd-aviso')) && (await p.isDisabled('.tpd-enviar')))
  await p.fill('#tpdTotal', '25,5')
  check('  …25,50 sí, sin perder el foco', /Ofrecer 25,50\s€/.test(await p.textContent('.tpd-enviar')) && !(await p.isDisabled('.tpd-enviar')) && (await p.evaluate(() => document.activeElement.id)) === 'tpdTotal')
  await foto(p, `${d}-3-ofrecer`)
  await p.click('.tpd-enviar'); await p.waitForTimeout(700)
  const m = (await llamadas(p, 'tienda_pedido_enviar'))[0]
  check('manda la tienda, las líneas con cuántas, el total, correo y Bizum (y no los precios)', m?.p_tienda === 'tienda-1' && JSON.stringify(m.p_lineas) === '[{"stock":"e1","unidades":2},{"stock":"e2","unidades":1},{"stock":"e4","unidades":1}]' && m.p_total === 25.5 && m.p_envio === 'correo' && m.p_pago === 'bizum' && m.p_oferta === null, JSON.stringify(m))
  check('  …se cierra, se vacía y dice «Ver en Mensajes»', (await p.locator('.tpd[open]').count()) === 0 && (await p.locator('.tpd-barra').count()) === 0 && (await p.locator('.toast', { hasText: 'Oferta enviada a RyuCards' }).count()) === 1 && !errs.length, errs.join('|'))
  await p.locator('.pt-foto').nth(1).click(); await p.waitForTimeout(900)
  check('en el pop-up de una carta, «Añadir al pedido» junto a comprarla', /Añadir al pedido/.test(await p.textContent('[data-ptc="al-pedido"]')) && (await p.locator('[data-ptc="enviar"]').count()) === 1)
  await foto(p, `${d}-4-carta`)
  await p.click('[data-ptc="al-pedido"]'); await p.waitForTimeout(400)
  check('  …la mete y vuelve a la tienda', (await p.locator('dialog.ptc[open]').count()) === 0 && /1 carta · 9,00\s€/.test(await p.textContent('.tpd-barra')))
  await ctx.close()
})
tarea(async () => {
  const { p, ctx } = await abrir('/usuario.html?u=ryu', { sinMig: true })
  check('sin la migración: ni «+» ni «Añadir al pedido»', (await p.locator('[data-tpd-mas]').count()) === 0)
  await ctx.close()
})
tarea(async () => {
  const { p, ctx } = await abrir('/usuario.html?u=ryu', { sesion: 'none', movil: true })
  await mas(p, 'e1').click(); await p.click('.tpd-barra'); await p.waitForTimeout(500)
  check('sin cuenta se llena, y al pedir invita a crearla y a volver aquí', /^\/auth\.html\?registro=1&volver=%2F/.test(await p.getAttribute('a.tpd-enviar', 'href')))
  await ctx.close()
})
const LINEAS_PEDIDO = FILAS.slice(0, 3).map((f, i) => ({ id: `l${i}`, stock_id: f.id, card_id: f.card_id, market: 'WEST', idioma: f.idioma, estado: f.estado, variante: f.variante, gradeo: null, unidades: 1, precio_tienda: f.precio, precio: null, quitada: false, nombre: f.nombre, quedan: i === 1 ? 0 : 1, coste: null }))
tarea(async () => {
  const { p, ctx } = await abrir('/usuario.html?u=ryu', { filas: { tienda_ofertas: [{ id: 'of-7', comprador_id: 'user-1', tienda_id: 'tienda-1', estado: 'abierta', turno: 'tienda', cartas: 1, precio: 12, created_at: new Date().toISOString() }] }, rpc: { tienda_oferta_ver: { id: 'of-7', lineas: [LINEAS_PEDIDO[2]] } } })
  await mas(p, 'e1').click(); await p.click('.tpd-barra'); await p.waitForTimeout(700)
  check('con uno sin contestar, ofrece juntarlo', /una carta pedida/.test(await p.textContent('.tpd-anterior')))
  await p.click('[data-tpd="juntar"]'); await p.waitForTimeout(700)
  check('  …juntos: dos líneas', (await p.locator('.tpd-linea').count()) === 2 && (await p.locator('.tpd-anterior').count()) === 0)
  await p.click('.tpd-enviar'); await p.waitForTimeout(600)
  const m = (await llamadas(p, 'tienda_pedido_enviar'))[0]
  check('  …y cambia ese pedido en vez de mandar otro', m?.p_oferta === 'of-7' && m.p_lineas.length === 2 && m.p_total === null, JSON.stringify(m))
  await ctx.close()
})
tarea(async () => {
  const { p, ctx } = await abrir('/usuario.html?u=ryu')
  await mas(p, 'e1').click(); await mas(p, 'e3').click()
  await p.evaluate(() => { window.__YANO__ = ['e3'] })
  await p.click('.tpd-barra'); await p.waitForTimeout(900)
  check('lo que ya se ha vendido sale del pedido y se dice cuál', (await p.locator('.tpd-linea').count()) === 1 && (await p.locator('.toast', { hasText: 'Scyther: ya no está en la tienda' }).count()) === 1, await p.locator('.tpd-linea').count() + ' ' + await p.locator('.toast').allTextContents())
  await ctx.close()
})
const ahora = Date.now()
const msg = (id, de, body, evento, min) => ({ id, conversation_id: 'c1', sender_id: de, body, created_at: new Date(ahora - min * 6e4).toISOString(), deleted_at: null, adjuntos: [{ tipo: 'oferta_tienda', oferta: 'of-1', evento }] })
const PEDIDO = { id: 'of-1', tienda_id: 'tienda-1', comprador_id: 'user-1', stock_id: null, card_id: FILAS[0].card_id, market: 'WEST', idioma: 'es', estado_carta: 'NM', variante: 'normal', unidades: 1, cartas: 3, precio_tienda: 27, precio: 27, turno: 'tienda', estado: 'abierta', envio: 'correo', envio_precio: 1.45, pago: 'bizum', caduca_at: new Date(ahora + 46 * 36e5).toISOString(), created_at: new Date().toISOString(), pasos: [{ quien: 'comprador', que: 'pide', precio: 27 }], tienda: { nombre: 'RyuCards', username: 'ryu' }, comprador: { id: 'user-1', nombre: 'Ane', username: 'ane' }, cobro: null, coste: 9, lineas: LINEAS_PEDIDO }
const conv = { conversations: [{ id: 'c1' }], conversation_participants: [{ conversation_id: 'c1', user_id: 'user-1' }, { conversation_id: 'c1', user_id: 'tienda-1' }], private_messages: [msg('m1', 'user-1', 'Te compro 3 cartas a tu precio: 27.00 €.', 'oferta_nueva', 5)] }
const DE_TIENDA = { sesion: 'tienda-1', perfil: { tipo: 'tienda', display_name: 'RyuCards', username: 'ryu' } }
for (const movil of [true, false]) tarea(async () => {
  const d = movil ? 'móvil' : 'PC'
  const { p, ctx, errs } = await abrir('/mensajes.html?c=c1', { ...DE_TIENDA, movil, filas: conv, rpc: { tienda_oferta_ver: { ...PEDIDO, soy: 'tienda' }, tienda_pedido_quitar: { id: 'of-1' } } })
  const t = await p.textContent('.msg-oft')
  check(`(${d}) la tienda ve «Pedido de 3 cartas» con sus tres líneas, señas y precios`, !errs.length && /Pedido de 3 cartas/.test(t) && (await p.locator('.msg-oft-lineas li').count()) === 3 && (await p.locator('.msg-oft-lineas .chapa-estado').count()) === 3 && /9,00\s€/.test(t) && /te deja 18,00\s€/.test(t), errs.join('|') + t)
  check('  …avisa de la que ya no le queda, y entonces lo primero es quitarla (aceptar no se podría)', /Ya no te queda/.test(await p.textContent('[data-linea="l1"]')) && /Quitar la que falta/.test(t) && !/Aceptar las/.test(t) && /Otro total/.test(t) && /Rechazar/.test(t))
  await foto(p, `${d}-5-mensajes`)
  await p.click('[data-oferta-accion="faltan"]'); await p.waitForTimeout(200)
  check('  …«No tengo una» viene con esa marcada', (await p.locator('.msg-oft-faltan input').count()) === 3 && (await p.isChecked('.msg-oft-faltan input[value="l1"]')) && !(await p.isChecked('.msg-oft-faltan input[value="l0"]')))
  await foto(p, `${d}-6-falta`)
  await p.click('[data-oferta-accion="faltan-ok"]'); await p.waitForTimeout(500)
  check('  …y la quita', JSON.stringify((await llamadas(p, 'tienda_pedido_quitar'))[0]) === '{"p_oferta":"of-1","p_lineas":["l1"]}')
  await ctx.close()
})
tarea(async () => {
  const { p, ctx } = await abrir('/mensajes.html?c=c1', { movil: true, filas: conv, rpc: { tienda_oferta_ver: { ...PEDIDO, soy: 'comprador', coste: null, estado: 'aceptada', cartas: 2, precio: 18, precio_tienda: 18, cobro: '600 11 22 33', pasos: [...PEDIDO.pasos, { quien: 'tienda', que: 'quita', precio: 18 }, { quien: 'comprador', que: 'acepta', precio: 18 }], lineas: LINEAS_PEDIDO.map((l) => ({ ...l, quitada: l.id === 'l1' })) } } })
  const t = await p.textContent('.msg-oft')
  check('quien compra, aceptado: la quitada tachada, lo que paga con el envío y el Bizum', (await p.locator('.msg-oft-lineas .quitada').count()) === 1 && /Ya no la tenía/.test(t) && /RyuCards no tenía una · 18,00 €/.test(t) && /Págale\s*19,45\s€/.test(t) && /600 11 22 33/.test(t) && /Está todo reservado para ti/.test(t), t)
  await foto(p, 'móvil-7-aceptado')
  await ctx.close()
})
for (const movil of [true, false]) tarea(async () => {
  const { p, ctx, errs } = await abrir('/tienda.html?ver=ofertas', { ...DE_TIENDA, movil, rpc: { tienda_ofertas_lista: { cuentas: { responder: 1 }, filas: [{ ...PEDIDO, nombre: 'Oddish', lineas: LINEAS_PEDIDO.map((l) => ({ ...l, quedan: 1 })) }] }, tienda_fotos_pedidas_lista: [] } })
  const t = await p.textContent('.tof-fila')
  check(`(${movil ? 'móvil' : 'PC'}) el pedido en una fila con sus tres cartas y sus botones`, !errs.length && /Pedido de 3 cartas/.test(t) && (await p.locator('.tof-fila .msg-oft-lineas li').count()) === 3 && /@ane las pide a tu precio 27,00\s€/.test(t) && /Aceptar las 3 · 27,00\s€/.test(t) && /No tengo una/.test(t), errs.join('|') + t)
  check('  …sin desbordar a lo ancho', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map((e) => e.className + ' ' + Math.round(e.getBoundingClientRect().right)).join(' | ')))
  await foto(p, `${movil ? 'móvil' : 'PC'}-8-ofertas`)
  await ctx.close()
})
// A la vez, de cuatro en cuatro.
await Promise.all(Array.from({ length: 4 }, async () => { while (tareas.length) await tareas.shift()() }))
// El menú de arriba, en portátiles (1240–1399): la foto de tu cuenta quedaba cortada.
await Promise.all([1240, 1280, 1366].flatMap((w) => [null, DE_TIENDA].map(async (t) => {
  const { p, ctx } = await abrir('/novedades.html', { ...(t || {}) })
  await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(300)
  check(`el menú cabe a ${w} px (${t ? 'tienda' : 'persona'})`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.nav-right').getBoundingClientRect().right <= innerWidth))
  await ctx.close()
})))
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
