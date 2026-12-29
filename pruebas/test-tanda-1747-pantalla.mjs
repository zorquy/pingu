// Tanda 1747 — «Me ha llegado» en la web (móvil y PC) y en el código de las apps: quien compra ve el botón cuando la tienda
// ya la ha mandado y sin confirmar; dice cuántas; lo que manda cada botón; confirmada, no hay nada que pulsar; sin la
// migración no sale; la tienda nunca lo ve. Con FOTOS=carpeta deja capturas.
import { readFileSync } from 'node:fs'
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
const FOTOS = process.env.FOTOS
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }

const T = await import(`${REPO}/js/tiendas-puro.js`)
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
const LINEAS_PEDIDO = FILAS.slice(0, 3).map((f, i) => ({ id: `l${i}`, stock_id: f.id, card_id: f.card_id, market: 'WEST', idioma: f.idioma, estado: f.estado, variante: f.variante, gradeo: null, unidades: 1, precio_tienda: f.precio, precio: null, quitada: false, nombre: f.nombre, quedan: i === 1 ? 0 : 1, coste: null }))
const tareas = []
const tarea = (f) => tareas.push(f)
const ahora = Date.now()
const msg = (id, de, body, evento, min) => ({ id, conversation_id: 'c1', sender_id: de, body, created_at: new Date(ahora - min * 6e4).toISOString(), deleted_at: null, adjuntos: [{ tipo: 'oferta_tienda', oferta: 'of-1', evento }] })
const PEDIDO = { id: 'of-1', tienda_id: 'tienda-1', comprador_id: 'user-1', stock_id: null, card_id: FILAS[0].card_id, market: 'WEST', idioma: 'es', estado_carta: 'NM', variante: 'normal', unidades: 1, cartas: 3, precio_tienda: 27, precio: 27, turno: 'tienda', estado: 'abierta', envio: 'correo', envio_precio: 1.45, pago: 'bizum', caduca_at: new Date(ahora + 46 * 36e5).toISOString(), created_at: new Date().toISOString(), pasos: [{ quien: 'comprador', que: 'pide', precio: 27 }], tienda: { nombre: 'RyuCards', username: 'ryu' }, comprador: { id: 'user-1', nombre: 'Ane', username: 'ane' }, cobro: null, coste: 9, lineas: LINEAS_PEDIDO }

const conv = { conversations: [{ id: 'c1' }], conversation_participants: [{ conversation_id: 'c1', user_id: 'user-1' }, { conversation_id: 'c1', user_id: 'tienda-1' }], private_messages: [msg('m1', 'user-1', 'Te compro 3 cartas.', 'oferta_nueva', 50), msg('m2', 'tienda-1', 'Te lo he mandado. Seguimiento: PK9.', 'oferta_hecha', 5)] }
const HECHA = { ...PEDIDO, soy: 'comprador', coste: null, estado: 'hecha', turno: 'comprador', seguimiento: 'PK9', recibida_at: null }
const UNA = { ...HECHA, cartas: null, lineas: null, precio: 9, envio: 'mano', envio_precio: 0, seguimiento: null }
check('textos: una o varias, por correo o en mano', T.textoDeLlego(HECHA) === 'Me han llegado' && T.textoDeLlego({ ...HECHA, cartas: 1 }) === 'Me ha llegado' && T.textoDeLlego(UNA) === 'Ya la tengo' && T.textoDeLlego({ ...UNA, unidades: 2 }) === 'Ya las tengo')
check('sin la migración (no viene `recibida_at`) no hay nada que confirmar, y se ve como antes', !T.faltaRecibir({ soy: 'comprador', estado: 'hecha' }) && T.puntoDeOferta({ estado: 'hecha', envio: 'correo', seguimiento: 'X' }, 'comprador').chapa === 'Enviada')
check('los pasos', T.textoDePaso({ quien: 'comprador', que: 'recibida' }, { soy: 'comprador', pedido: true }) === 'Lo recibiste' && T.textoDePaso({ quien: 'comprador', que: 'recibida' }, { soy: 'tienda', nombreComprador: 'Ane' }) === 'Ane la recibió')
const MP = await import(`${REPO}/js/mensajes-puro.js`)
check('«Te lo he mandado» de una tienda no se toma por un cambio (escondía la compra); entre personas, sí', MP.propuestaDe(msg('x', 'tienda-1', 'Te lo he mandado. Seguimiento: PK9.', 'oferta_hecha', 1)) === null && MP.propuestaDe({ body: 'Te lo he mandado.', adjuntos: [{ tipo: 'propuesta', oferta: 'z' }] })?.evento === 'cambio_enviado' && MP.propuestaDe({ body: 'Te lo he mandado.' })?.evento === 'cambio_enviado')
for (const movil of [true, false]) tarea(async () => {
  const d = movil ? 'móvil' : 'PC'
  const { p, ctx, errs } = await abrir('/mensajes.html?c=c1', { movil, filas: conv, rpc: { tienda_oferta_ver: HECHA, tienda_oferta_recibida: { id: 'of-1', guardadas: 3 } } })
  const t = await p.textContent('.msg-oft')
  check(`(${d}) mandado: «De camino», el seguimiento y «Me han llegado»`, !errs.length && /De camino/.test(t) && /Seguimiento: PK9\. Cuando las tengas/.test(t) && /Me han llegado/.test(t) && /Ya lo tenía apuntado/.test(t), errs.join('|') + t)
  const b1 = p.locator('[data-oferta-accion="recibida"]')
  await b1.scrollIntoViewIfNeeded(); const c = await b1.boundingBox()
  check('  …se puede tocar (44 px, en pantalla, sin nada encima)', c && c.height >= (movil ? 44 : 36) && await b1.evaluate((x) => { const r = x.getBoundingClientRect(); return x.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }), JSON.stringify(c))
  await foto(p, `${d}-llego`)
  await p.evaluate((o) => { window.__RPC_RESPUESTAS__.tienda_oferta_ver = o }, { ...HECHA, recibida_at: new Date().toISOString(), pasos: [...HECHA.pasos, { quien: 'comprador', que: 'recibida', precio: 27 }] })
  await b1.click(); await p.waitForTimeout(900)
  check('  …lo manda para guardarlas y lo dice', JSON.stringify((await llamadas(p, 'tienda_oferta_recibida'))[0]) === '{"p_oferta":"of-1","p_guardar":true}' && (await p.locator('.toast', { hasText: 'Ya están en tu colección' }).count()) === 1, JSON.stringify(await llamadas(p, 'tienda_oferta_recibida')))
  const z = await p.textContent('.msg-oft')
  check('  …y queda «Recibida», sin botones', /Recibida/.test(z) && /Lo recibiste/.test(z) && (await p.locator('[data-oferta-accion]').count()) === 0, z)
  await foto(p, `${d}-recibida`)
  await ctx.close()
})
tarea(async () => {
  const { p, ctx } = await abrir('/mensajes.html?c=c1', { movil: true, filas: conv, rpc: { tienda_oferta_ver: UNA, tienda_oferta_recibida: { id: 'of-1' } } })
  check('una en mano: «Ya la tengo»', /Ya la tengo/.test(await p.textContent('.msg-oft-acciones')))
  await p.click('[data-oferta-accion="recibida-ya"]'); await p.waitForTimeout(600)
  check('  …«Ya lo tenía apuntado» no la guarda otra vez', JSON.stringify((await llamadas(p, 'tienda_oferta_recibida'))[0]) === '{"p_oferta":"of-1","p_guardar":false}')
  await ctx.close()
})
tarea(async () => {
  const { p, ctx } = await abrir('/mensajes.html?c=c1', { sesion: 'tienda-1', perfil: { tipo: 'tienda', display_name: 'RyuCards', username: 'ryu' }, filas: conv, rpc: { tienda_oferta_ver: { ...HECHA, soy: 'tienda' } } })
  const t = await p.textContent('.msg-oft')
  check('la tienda no ve el botón', /Enviada/.test(t) && !/Me han llegado/.test(t) && (await p.locator('[data-oferta-accion="recibida"]').count()) === 0, t)
  await ctx.close()
})
await Promise.all(Array.from({ length: 4 }, async () => { while (tareas.length) await tareas.shift()() }))
await b.close()
const A = readFileSync(`${REPO}/app-movil/src/piezas/ComprarEnTienda.js`, 'utf8')
check('(apps) los dos botones, con la misma cuenta y función que la web', /faltaRecibir\(o\) \?/.test(A) && /texto=\{textoDeLlego\(o\)\}/.test(A) && /rpc\('tienda_oferta_recibida', \{ p_oferta: id, p_guardar: guardar \}\)/.test(A))
check('(apps) y se relee la colección, lo que busca y el sellado', ['lineas', 'deseos', 'sellado', 'valor-ahora'].every((k) => A.includes(`['${k}']`)))
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
