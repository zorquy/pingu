// Tanda 1551 — Mensajes: la charla delante (PINGU eligió la B de «Repaso de
// la web»: «todas menos E y F»). Se mira:
//   · en el móvil, UNA cabecera (la de la conversación): sin la barra de arriba
//     ni la de abajo, y la caja de escribir pegada al borde de abajo;
//   · el trato arriba, una FRANJA fina con el nombre de cada paso;
//   · los avisos del trato seguidos en UNA píldora con el último y «+N»;
//   · respuestas rápidas según el paso, que se quedan en la caja al tocarlas;
//   · en el PC, la barra de arriba sigue y la ruta no se estira.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import fs from 'fs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
const OSCURO = Boolean(process.env.PD_OSCURO)
const IMG = null
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}


console.log('── 1. Lo puro ──')
const M = await import(`${RAIZ}/js/mensajes-puro.js`)
const P = await import(`${RAIZ}/js/cambio-propuesta-puro.js`)
{
  const t = (d, h, m) => new Date(2026, 10, d, h, m).toISOString()
  let n = 0
  const m = (q, c, b, of = null, ev = null) => ({ id: `y${++n}`, sender_id: q, body: b, adjuntos: of ? [{ tipo: 'propuesta', oferta: of, evento: ev }] : [], created_at: c })
  const L = [
    m('yo', t(30, 12, 3), 'Te he mandado una propuesta de cambio: doy 0 cartas', 'o', 'cambio_propuesta'),
    m('el', t(30, 12, 11), 'He aceptado tu propuesta.', 'o', 'cambio_aceptado'),
    m('yo', t(30, 14, 43), 'Ya te he pagado 57,06 € por Bizum.', 'o', 'cambio_pagado'),
    m('el', t(30, 15, 0), '¡Gracias!'),
    m('el', t(30, 16, 0), 'Ya me ha llegado lo tuyo.', 'o', 'cambio_recibido'),
    m('el', t(31, 9, 0), 'Te lo he enviado.', 'o', 'cambio_enviado'),
  ]
  const r = M.lineasDelHilo(L, 'yo', 'Lauyks')
  const vis = [...r.entries()].filter(([, l]) => !l.oculta)
  check('tres avisos seguidos van en UNA píldora con los tres pasos', vis[0][0] === 'y1' && vis[0][1].pila.length === 3 && r.get('y2').oculta && r.get('y3').oculta, JSON.stringify(vis.map(([id, l]) => [id, l.pila?.length])))
  check('  …un mensaje entre medias corta la píldora, y otro día va aparte', vis.length === 3 && vis[1][0] === 'y5' && vis[2][0] === 'y6')
  check('  …y el último de la píldora es el de después', vis[0][1].pila.at(-1).titulo === 'Has pagado 57,06 €' && vis[0][1].pila.at(-1).enlace === '/mi-coleccion?ver=cambios#oferta-o')
  const b = { id: 'x', de: 'yo', para: 'ella', estado: 'aceptada', envio: 'correo', envio_tipo: 'normal', dinero: 50, dinero_paga: 'de', dinero_como: 'bizum', envio_precio: 7, recibido_de_at: null, recibido_para_at: null, enviado_de_at: null, enviado_para_at: null, pagado_de_at: null, pagado_para_at: null, items: [{ quien: 'ella' }] }
  const R = (o, q) => P.respuestasRapidas(o, q).join(' | ')
  check('rápidas: quien compra sin pagar, «Ahora te pago»', R(b, 'yo') === 'Ahora te pago | ¡Gracias!', R(b, 'yo'))
  check('  …quien vende sin cobrar, «Avísame cuando lo pagues»', R(b, 'ella') === 'Avísame cuando lo pagues | ¡Gracias!', R(b, 'ella'))
  const conf = { ...b, pagado_de_at: 'x', recibido_para_at: 'x' }
  check('  …pagado y confirmado: «¿Me lo mandas hoy?» y «Te lo mando hoy»', R(conf, 'yo') === '¿Me lo mandas hoy? | ¡Gracias!' && R(conf, 'ella') === 'Te lo mando hoy | ¡Gracias!', `${R(conf, 'yo')} / ${R(conf, 'ella')}`)
  const env = { ...conf, enviado_para_at: 'x' }
  check('  …enviado: «¡Me ha llegado!» y «Ya te lo he mandado»', R(env, 'yo') === '¡Me ha llegado! | ¡Gracias!' && R(env, 'ella') === 'Ya te lo he mandado | ¡Gracias!')
  check('  …una propuesta: la recibe «Lo miro y te digo», la manda «¿Has podido mirarla?»', /^Lo miro y te digo/.test(R({ ...b, estado: 'enviada' }, 'ella')) && /^¿Has podido mirarla\?/.test(R({ ...b, estado: 'enviada' }, 'yo')))
  check('  …en mano, «¿Dónde quedamos?»; nunca más de tres', /^¿Dónde quedamos\?/.test(R({ ...b, envio: 'mano', envio_tipo: 'mano' }, 'yo')) && P.respuestasRapidas({ ...b, estado: 'enviada' }, 'ella').length <= 3)
}
const SETS = [{ id: 'swsh7', name: 'Cielos Evolutivos', serie_id: 'swsh', market: 'WEST', release_date: '2021-08-27', card_count_official: 203 }, { id: 'sv3pt5', name: '151', serie_id: 'sv', market: 'WEST', release_date: '2023-09-22', card_count_official: 165 }, { id: 'sv2', name: 'Evoluciones en Paldea', serie_id: 'sv', market: 'WEST', release_date: '2023-06-09', card_count_official: 193 }, { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 }]
const carta = (id, set, n, nombre) => ({ id, market: 'WEST', set_id: set, local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${id}`, rarity: 'Rare', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: set, name: SETS.find((s) => s.id === set).name, serie_id: 'sv', market: 'WEST' } })
const CARTAS = [carta('swsh7-215', 'swsh7', 215, 'Dragapult ex'), carta('sv3pt5-151', 'sv3pt5', 151, 'Garchomp ex de Cynthia'), carta('sv2-269', 'sv2', 269, 'Mega Lucario ex'), carta('sv8-238', 'sv8', 238, 'Dragapult ex'), carta('sv3pt5-199', 'sv3pt5', 199, 'Mega Absol ex')]
const FOTO = { 'swsh7-215': 'c1', 'sv8-238': 'c1', 'sv2-269': 'c2', 'sv3pt5-151': 'c3', 'sv3pt5-199': 'c4' }
const PERFILES = [{ id: 'admin-1', username: 'pingu' }, { id: 'user-1', username: 'lauyks', display_name: 'Lauyks' }, { id: 'user-2', username: 'david', display_name: 'David' }, { id: 'user-3', username: 'karumi', display_name: 'KaruMi TCG' }, { id: 'user-4', username: 'iker', display_name: 'Íker' }, { id: 'user-5', username: 'dani', display_name: 'Dani' }]
const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const oferta = (id, o) => ({ id, version: 1, anterior: null, dinero: 0, dinero_paga: null, dinero_como: null, nota: null, conversacion: `conv-${id}`, aceptada_at: null, recibido_de_at: null, recibido_para_at: null, hecha_at: null, deshacer_hasta: null, movimientos: null, confirmacion: null, envio: 'correo', envio_tipo: null, envio_precio: 0, enviado_de_at: null, enviado_para_at: null, seguimiento_de: null, seguimiento_para: null, pagado_de_at: null, pagado_para_at: null, created_at: hace(30), updated_at: hace(1), ...o })
const item = (n, of, quien, card_id, precio) => ({ id: `i${n}`, oferta: of, quien, card_id, linea: quien === 'admin-1' ? `m${n}` : null, market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1, precio })
const OFERTAS = [
  oferta('o1', { de: 'admin-1', para: 'user-1', estado: 'aceptada', aceptada_at: hace(4), dinero: 50, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06, pagado_de_at: hace(1.1), recibido_para_at: hace(1) }),
  oferta('o2', { de: 'user-2', para: 'admin-1', estado: 'aceptada', aceptada_at: hace(50), dinero: 24, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06, pagado_de_at: hace(2) }),
  oferta('o3', { de: 'admin-1', para: 'user-3', estado: 'aceptada', aceptada_at: hace(40), envio: 'mano', envio_tipo: 'mano' }),
  oferta('o4', { de: 'user-4', para: 'admin-1', estado: 'enviada', created_at: hace(3) }),
  oferta('o5', { de: 'admin-1', para: 'user-5', estado: 'enviada', created_at: hace(26), updated_at: hace(26) }),
  oferta('o6', { de: 'admin-1', para: 'user-4', estado: 'aceptada', aceptada_at: hace(120), dinero: 18, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 1.45, pagado_de_at: hace(100), recibido_para_at: hace(90), enviado_para_at: hace(70), seguimiento_para: 'PK123456789ES', envio_tipo: 'certificado', updated_at: hace(5) }),
]
const ITEMS = [item(1, 'o1', 'user-1', 'swsh7-215', 35), item(2, 'o1', 'user-1', 'sv2-269', 15), item(3, 'o2', 'admin-1', 'sv3pt5-151', 24), item(4, 'o3', 'admin-1', 'sv3pt5-199', 40), item(5, 'o3', 'user-3', 'sv8-238', 30), item(6, 'o3', 'user-3', 'sv2-269', 12), item(7, 'o4', 'user-4', 'sv8-238', 30), item(8, 'o4', 'admin-1', 'sv3pt5-151', 32), item(9, 'o5', 'admin-1', 'sv3pt5-199', 40), item(10, 'o5', 'user-5', 'sv2-269', 38), item(11, 'o6', 'user-4', 'sv2-269', 18)]
const DIRS = [{ oferta: 'o1', quien: 'admin-1', nombre: 'Pingu', calle: 'C/ Mayor 12, 3.º B', cp: '28013', ciudad: 'Madrid', provincia: 'Madrid', telefono: '' }, { oferta: 'o2', quien: 'user-2', nombre: 'David García', calle: 'Av. Libertad 3', cp: '41002', ciudad: 'Sevilla', provincia: 'Sevilla', telefono: '' }, { oferta: 'o6', quien: 'admin-1', nombre: 'Pingu', calle: 'C/ Mayor 12, 3.º B', cp: '28013', ciudad: 'Madrid', provincia: 'Madrid', telefono: '' }]
const COBROS = [{ oferta: 'o1', quien: 'user-1', como: 'bizum', dato: '600112233' }, { oferta: 'o2', quien: 'admin-1', como: 'bizum', dato: '600998877' }, { oferta: 'o6', quien: 'user-4', como: 'bizum', dato: '611223344' }]
const CONVS = OFERTAS.map((o) => ({ id: o.conversacion, created_at: hace(30), updated_at: hace(1), last_message_at: hace(1) }))
const PARTS = OFERTAS.flatMap((o) => [{ conversation_id: o.conversacion, user_id: o.de, last_read_at: hace(1) }, { conversation_id: o.conversacion, user_id: o.para, last_read_at: hace(1) }])
const COLECCION = [{ id: 'm3', user_id: 'admin-1', card_id: 'sv3pt5-151', market: 'WEST', cantidad: 2, cambio: 2, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }, { id: 'm4', user_id: 'admin-1', card_id: 'sv3pt5-199', market: 'WEST', cantidad: 1, cambio: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }]


const H = (dias, h, m) => { const d = new Date(); d.setDate(d.getDate() - dias); d.setHours(h, m, 0, 0); return d.toISOString() }
let nm = 0
const msg = (quien, cuando, body, oferta = null, evento = null) => ({ id: `m${++nm}`, conversation_id: 'conv-o1', sender_id: quien, body, adjuntos: oferta ? [{ tipo: 'propuesta', oferta, evento }] : [], deleted_at: null, created_at: cuando })
const YO = 'admin-1', EL = 'user-1'
const MENSAJES = [
  msg(YO, H(32, 13, 18), 'He anulado la propuesta de cambio.', 'v1', 'cambio_anulado'),
  msg(YO, H(32, 17, 0), 'Te he mandado una propuesta de cambio: doy 1 carta y recibo 0 cartas y me pagas 38,00 €.', 'v2', 'cambio_propuesta'),
  msg(YO, H(32, 17, 1), '¡Hola! He visto que buscas esta carta, te la dejo propuesta por si te interesa :P'),
  msg(EL, H(32, 19, 42), 'Me mola, pero ahora no puedo. Si de aquí a un tiempo aún la tienes, te la pillo'),
  msg(YO, H(32, 20, 54), 'Nada, sin prisa. ¡Avísame!'),
  msg(YO, H(25, 12, 44), 'He anulado la propuesta de cambio.', 'v2', 'cambio_anulado'),
  msg(EL, H(0, 9, 15), 'Te he mandado una propuesta de cambio: doy 2 cartas y recibo 0 cartas y me pagas 50,00 €.', 'v3', 'cambio_propuesta'),
  msg(EL, H(0, 10, 27), 'He cambiado la propuesta de cambio: doy 2 cartas y recibo 0 cartas y me pagas 50,00 €.', 'v3', 'cambio_propuesta'),
  msg(YO, H(0, 11, 6), 'He aceptado tu propuesta. Cuando te llegue lo mío, confírmalo en la propuesta y las cartas se mueven solas.', 'v3', 'cambio_aceptado'),
  msg(EL, H(0, 11, 36), 'Buenas, ¿cómo hacemos para el método de pago?'),
  msg(EL, H(0, 12, 2), 'He anulado la propuesta de cambio.', 'v3', 'cambio_anulado'),
  msg(YO, H(0, 12, 3), 'Te he mandado una propuesta de cambio: doy 0 cartas y recibo 2 cartas y te pago 50,00 €.', 'o1', 'cambio_propuesta'),
  msg(EL, H(0, 12, 11), 'He aceptado tu propuesta. Cuando te llegue lo mío, confírmalo en la propuesta y las cartas se mueven solas.', 'o1', 'cambio_aceptado'),
  msg(EL, H(0, 12, 11), 'Ya tienes mi Bizum para pagarme.', 'o1', 'cambio_cobro'),
  msg(YO, H(0, 14, 43), 'Ya te he pagado 57,06 € por Bizum. Cuando te llegue, confírmalo.', 'o1', 'cambio_pagado'),
  msg(EL, H(0, 14, 46), 'Ya me ha llegado lo tuyo. Cuando te llegue lo mío, confírmalo en la propuesta y las cartas se mueven solas.', 'o1', 'cambio_recibido'),
]

const browser = await chromium.launch()
async function abrir(movil, alto = 900) {
  const vista = movil ? { ...devices['iPhone 13'], viewport: { width: 390, height: alto }, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: alto }, deviceScaleFactor: 1 }
  const ctx = await browser.newContext({ ...vista, locale: 'es-ES', serviceWorkers: 'block', colorScheme: OSCURO ? 'dark' : 'light' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    window.__FAKE_SETS__ = d.SETS
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_COLECCION__ = d.COLECCION
    window.__FAKE_DESEOS__ = []
    window.__FAKE_PERFILES__ = d.PERFILES
    window.__FAKE_FILAS__ = d.FILAS
    // Ya ha visto la franja de la primera vez.
    try { localStorage.setItem('pd-trato-ayuda-vista', '1') } catch {}
  }, { SETS, CARTAS, COLECCION, PERFILES, FILAS: { trade_offers: OFERTAS, trade_offer_items: ITEMS, trade_offer_direcciones: DIRS, trade_offer_cobros: COBROS, conversations: CONVS, conversation_participants: PARTS, private_messages: MENSAJES, trade_confirmations: [{ id: 'tc1', a: 'admin-1', b: 'user-4', hecho_a_at: hace(500), hecho_b_at: hace(500) }] } })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex|pokemontcg/, (r) => {
    const id = Object.keys(FOTO).find((k) => r.request().url().includes(k))
    return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" rx="12" fill="#63a8d6"/></svg>' })
  })
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  await page.goto(`${BASE}/mensajes.html?c=conv-o1`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  await page.evaluate(() => document.querySelectorAll('.cp-mini img').forEach((i) => { i.loading = 'eager' }))
  await page.waitForTimeout(600)
  return { ctx, page }
}



console.log('── 2. En el móvil: la charla delante ──')
{
  const { ctx, page } = await abrir(true, 844)
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition/.test(String(e))) errores.push(String(e).slice(0, 160)) })
  const r = await page.evaluate(() => {
    const ve = (el) => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0
    const comp = document.getElementById('msgCompositor').getBoundingClientRect()
    return { navbar: ve(document.querySelector('.navbar')), bm: ve(document.querySelector('body > .bm')), volver: [...document.querySelectorAll('.msg-atras, .bm-cab-volver')].filter(ve).length, abajo: Math.round(innerHeight - comp.bottom), ancho: document.documentElement.scrollWidth <= innerWidth, cab: Math.round(document.querySelector('.msg-cabecera').getBoundingClientRect().top) }
  })
  check('sin la barra de arriba ni la de abajo: una sola flecha de volver', !r.navbar && !r.bm && r.volver === 1, JSON.stringify(r))
  check('  …la cabecera arriba del todo y la caja de escribir pegada abajo', r.cab < 24 && r.abajo >= 0 && r.abajo <= 10, JSON.stringify(r))
  check('  …sin scroll de lado', r.ancho)
  const franja = page.locator('#msgPropuestas details.cp-trato').first()
  const alto = await franja.evaluate((d) => Math.round(d.getBoundingClientRect().height))
  check('el trato es una franja fina (menos de 100 px)', alto > 0 && alto < 100, alto)
  const nombres = await franja.locator('.cp-rn small').allTextContents()
  check('  …con el nombre de cada paso', nombres.join(' · ') === 'Aceptado · Dirección · Pagado · Envío · Llega · Hecho', nombres.join(' · '))
  const choca = await franja.evaluate((d) => { const ss = [...d.querySelectorAll('.cp-rn small')].map((s) => s.getBoundingClientRect()); return ss.some((a, i) => i && a.left < ss[i - 1].right - 0.5) })
  check('  …y los nombres no se pisan', !choca)
  const pild = page.locator('#threadMessages .msg-trato-linea.con-pila').last()
  check('los avisos seguidos, en una píldora con el último y «+4»', (await pild.count()) === 1 && /Lauyks ya tiene lo tuyo/.test(await pild.locator('.msg-propuesta-texto').textContent()) && (await pild.locator('[data-pila]').textContent()).trim() === '+4' && !(await pild.locator('.msg-pila').isVisible()))
  await pild.locator('[data-pila]').click()
  check('  …«+4» abre los de antes ahí mismo', (await pild.locator('.msg-pila').isVisible()) && (await pild.locator('.msg-pila li').count()) === 4)
  const chips = await page.locator('#msgRapidas [data-rapida]').allTextContents()
  check('respuestas rápidas del paso: «¿Me lo mandas hoy?» y «¡Gracias!»', chips.join(' | ') === '¿Me lo mandas hoy? | ¡Gracias!', chips.join(' | '))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1551-movil.png` })
  await page.locator('#msgRapidas [data-rapida]').first().click()
  check('  …tocar una la deja en la caja (sin mandarla) y las demás se van', (await page.locator('#msgBody').inputValue()) === '¿Me lo mandas hoy?' && !(await page.locator('#msgRapidas').isVisible()))
  await page.locator('#msgBody').fill('')
  check('  …y vuelven con la caja vacía', await page.locator('#msgRapidas').isVisible())
  await page.setViewportSize({ width: 360, height: 740 })
  await page.waitForTimeout(400)
  const choca360 = await franja.evaluate((d) => { const ss = [...d.querySelectorAll('.cp-rn small')].map((s) => s.getBoundingClientRect()); return ss.some((a, i) => i && a.left < ss[i - 1].right - 0.5) })
  check('  …a 360 px tampoco se pisan los nombres, y sin scroll de lado', !choca360 && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. En el PC ──')
{
  const { ctx, page } = await abrir(false, 900)
  const r = await page.evaluate(() => ({ navbar: getComputedStyle(document.querySelector('.navbar')).display !== 'none', ruta: Math.round(document.querySelector('#msgPropuestas .cp-ruta-nombres').getBoundingClientRect().width) }))
  check('la barra de arriba sigue y la ruta no se estira (≤ 480 px)', r.navbar && r.ruta > 200 && r.ruta <= 480, JSON.stringify(r))
  check('las respuestas rápidas, también', (await page.locator('#msgRapidas [data-rapida]').count()) === 2)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1551-pc.png` })
  await ctx.close()
}
await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
