// Tanda 1497 — Los tratos en Mensajes, como líneas (PINGU, con una captura de
// su conversación con Lauyks: «buah, esto es una locura… es horrible»; eligió
// lo recomendado). Se mira:
//   · cada paso es una línea contada como una persona («Lauyks ha aceptado la
//     propuesta · ha puesto su Bizum»), sin globo, bandera ni papelera, y sin
//     el bloque rosa que asomaba debajo de lo tuyo;
//   · cada propuesta pasada se queda en UNA línea («Propuesta anulada»);
//   · la tarjeta de arriba, encogida, dice lo que toca; en el móvil el estado
//     ya no se monta encima de la carta;
//   · «Ver en Correos» junto al número de seguimiento.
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

console.log('── 1. Las líneas (puro) ──')
const M = await import(`${RAIZ}/js/mensajes-puro.js`)
{
  const t = (d, h, m) => new Date(2026, 10, d, h, m).toISOString()
  let n = 0
  const m = (q, c, b, of = null, ev = null) => ({ id: `x${++n}`, sender_id: q, body: b, adjuntos: of ? [{ tipo: 'propuesta', oferta: of, evento: ev }] : [], created_at: c })
  const L = [m('yo', t(1, 17, 0), 'Te he mandado una propuesta de cambio: doy 1 carta', 'v1', 'cambio_propuesta'), m('yo', t(5, 12, 44), 'He anulado la propuesta de cambio.', 'v1', 'cambio_anulado'), m('el', t(30, 11, 36), '¿Cómo pago?'), m('yo', t(30, 12, 3), 'Te he mandado una propuesta de cambio: doy 0 cartas', 'o1', 'cambio_propuesta'), m('el', t(30, 12, 11), 'He aceptado tu propuesta.', 'o1', 'cambio_aceptado'), m('el', t(30, 12, 11), 'Ya tienes mi Bizum para pagarme.', 'o1', 'cambio_cobro'), m('yo', t(30, 14, 43), 'Ya te he pagado 57,06 € por Bizum.', 'o1', 'cambio_pagado'), m('el', t(30, 14, 46), 'Ya me ha llegado lo tuyo.', 'o1', 'cambio_recibido')]
  const r = M.lineasDelHilo(L, 'yo', 'Lauyks')
  const v = (id) => r.get(id) || {}
  // Desde la 1551 los avisos seguidos del mismo día van en UNA píldora: cada
  // paso sigue con su frase, dentro de la `pila` de la línea que se ve.
  const pasos = (rr) => [...rr.values()].filter((l) => !l.oculta).flatMap((l) => l.pila || [l])
  const paso = (titulo) => pasos(r).find((p) => p.titulo === titulo)
  check('una propuesta pasada se queda en una línea: «Propuesta anulada»', v('x1').oculta && v('x2').pasada && v('x2').titulo === 'Propuesta anulada')
  check('lo de la misma persona, seguido, en una línea: «Lauyks ha aceptado la propuesta · ha puesto su Bizum»', paso('Lauyks ha aceptado la propuesta')?.extra.join() === 'ha puesto su Bizum' && v('x6').oculta && !r.get(v('x6').en)?.oculta)
  check('cada frase, como una persona: «Has pagado 57,06 €», «Lauyks ya tiene lo tuyo»', Boolean(paso('Has pagado 57,06 €') && paso('Lauyks ya tiene lo tuyo') && paso('Has mandado una propuesta')))
  check('que te ha pagado lo DICE quien paga', M.fraseDeEvento('cambio_pagado', { mia: false, nombre: 'Lauyks', texto: 'Ya te he pagado 57,06 € por Bizum.' })[0] === 'Lauyks dice que te ha pagado 57,06 €')
  check('una contraoferta deja en una línea la propuesta de antes', (() => { const r2 = M.lineasDelHilo([m('el', t(30, 9, 0), 'Te he mandado una propuesta de cambio', 'a', 'cambio_propuesta'), m('yo', t(30, 9, 30), 'He cambiado la propuesta de cambio: doy 1', 'b', 'cambio_propuesta')], 'yo', 'L'); const ps = pasos(r2); return ps.length === 2 && ps[0].pasada && ps[0].titulo === 'Propuesta cambiada por otra' && ps[1].titulo === 'Has cambiado la propuesta' })())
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


console.log('── 2. La conversación con Lauyks ──')
for (const movil of [false, true]) {
  const { ctx, page } = await abrir(movil, movil ? 844 : 900)
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition/.test(String(e))) errores.push(String(e).slice(0, 160)) })
  const q = movil ? '[móvil]' : '[PC]'
  const lineas = await page.$$eval('#threadMessages .msg-trato-linea', (ls) => ls.map((l) => ({ t: l.querySelector('.msg-propuesta-texto').textContent.replace(/\s+/g, ' ').trim(), fondo: getComputedStyle(l).backgroundColor, meta: l.querySelectorAll('.msg-meta, [data-delete-msg], [data-report]').length, pasada: l.classList.contains('pasada') })))
  // Lo de antes de cada píldora (1551), en su «+N».
  const enPila = await page.$$eval('#threadMessages .msg-pila li', (ls) => ls.map((l) => ({ t: l.querySelector('a').textContent.replace(/\s+/g, ' ').trim(), pasada: false })))
  const textos = [...lineas, ...enPila].map((l) => l.t)
  check(`${q} las líneas de hoy, como personas`, textos.includes('Has mandado una propuesta') && textos.includes('Lauyks ha aceptado la propuesta · ha puesto su Bizum') && textos.includes('Has pagado 57,06 €') && textos.includes('Lauyks ya tiene lo tuyo'), JSON.stringify(textos))
  check(`${q} lo pasado, una línea por propuesta («Propuesta anulada» ×3)`, textos.filter((t) => /^Propuesta anulada/.test(t)).length === 3, JSON.stringify(textos))
  check(`${q} sin globo (ni el bloque rosa), sin bandera ni papelera`, lineas.every((l) => l.fondo === 'rgba(0, 0, 0, 0)' && l.meta === 0), JSON.stringify(lineas.map((l) => [l.fondo, l.meta])))
  check(`${q} y sin un día vacío`, await page.$$eval('#threadMessages .msg-dia', (ds) => ds.every((d) => d.nextElementSibling && !d.nextElementSibling.classList.contains('msg-dia'))))
  if (movil) check(`${q} la tarjeta de arriba, sin el estado encima de la carta`, !(await page.locator('.msg-trato .cp-trato-cab .cp-estado').isVisible()))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1497-${movil ? 'movil' : 'pc'}.png` })
  await page.evaluate(() => document.querySelector('.msg-trato')?.classList.add('msg-trato-encogida'))
  await page.waitForTimeout(200)
  const tira = (await page.locator('.msg-trato .cp-trato-pie small').innerText().catch(() => '')).trim()
  check(`${q} encogida, la tira dice lo que toca`, (await page.locator('.msg-trato .cp-trato-pie small').isVisible()) && /Lauyks ya tiene lo tuyo/.test(tira), tira)
  check(`${q} sin errores`, errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. «Ver en Correos» ──')
{
  const { ctx, page } = await abrir(false, 900)
  await page.goto(`${BASE}/mi-coleccion.html?ver=cambios`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  await page.click('[data-cruces-filtro="curso"]')
  await page.waitForTimeout(1200)
  await page.locator('#oferta-o6 > summary').click()
  await page.waitForTimeout(900)
  const a = page.locator('#oferta-o6 dialog [data-cp-correos]')
  check('junto al número, «Ver en Correos» al localizador, en otra pestaña', (await a.count()) === 1 && (await a.getAttribute('data-cp-correos')) === 'PK123456789ES' && /correos\.es\/.*localizador/.test(await a.getAttribute('href')) && (await a.getAttribute('target')) === '_blank')
  check('  …y sigue el Copiar', (await page.locator('#oferta-o6 dialog [data-cp-copiar="PK123456789ES"]').count()) === 1)
  await ctx.close()
}

await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
