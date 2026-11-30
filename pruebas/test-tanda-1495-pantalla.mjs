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
check('una compra: Aceptada › Poner tu dirección › Pagar (ahora) › Te lo envía › Te llega › Hecho', t(compra, 'yo') === 'Aceptada:si › Poner tu dirección:si › Pagar:ahora › Te lo envía:ahora › Te llega:no › Hecho:no', t(compra, 'yo'))
check('  …y desde quien vende: Te paga › Enviar › Le llega', t(compra, 'ella') === 'Aceptada:si › Pone su dirección:si › Te paga:ahora › Enviar:ahora › Le llega:no › Hecho:no', t(compra, 'ella'))
const pagada = { ...compra, pagado_de_at: '2026-11-30T10:12:00Z', enviado_para_at: '2026-11-30T11:00:00Z' }
const pp = P.pasosDelTrato(pagada, 'yo', 'Lauyks')
check('  …pagada y enviada: «Pagar» y «Te lo envía» hechos con su cuándo; ahora «Te llega»', pp.find((p) => p.id === 'pagar').estado === 'si' && pp.find((p) => p.id === 'pagar').cuando === '2026-11-30T10:12:00Z' && pp.find((p) => p.id === 'llega').estado === 'ahora', JSON.stringify(pp))
check('  …y lo que pide cada uno, corto: «Págale 57,06 €» y «Mándaselo»', P.estadoDe(compra, 'yo', 'Lauyks').corto === 'Págale 57,06 €' && P.estadoDe(compra, 'ella', 'Pingu').corto === 'Mándaselo', `${P.estadoDe(compra, 'yo', 'Lauyks').corto} | ${P.estadoDe(compra, 'ella', 'Pingu').corto}`)
// Un cambio por correo: lo de los dos va en un paso, «Los dos».
const cambio = { ...base, items: [{ quien: 'yo' }, { quien: 'ella' }], direcciones: { yo: { calle: 'a' }, ella: { calle: 'b' } }, enviado_de_at: '2026-11-30T09:00:00Z' }
check('un cambio por correo: Las direcciones › Os lo enviáis › Os llega', t(cambio, 'yo') === 'Aceptada:si › Las direcciones:si › Os lo enviáis:ahora › Os llega:no › Hecho:no', t(cambio, 'yo'))
check('  …con quién falta: «Tú ya lo has enviado; falta Lauyks»', P.pasosDelTrato(cambio, 'yo', 'Lauyks').find((p) => p.id === 'enviar').quien === 'Tú ya lo has enviado; falta Lauyks')
const mano = { ...cambio, envio: 'mano', envio_tipo: 'mano', enviado_de_at: null }
check('en mano: Aceptada › Os veis y os lo dais (Los dos) › Hecho', t(mano, 'yo') === 'Aceptada:si › Os veis y os lo dais:ahora › Hecho:no' && P.pasosDelTrato(mano, 'yo', 'L')[1].quien === 'Los dos', t(mano, 'yo'))
check('una propuesta sin aceptar: «Aceptar» es tuyo si te la mandan', t({ ...mano, estado: 'enviada', aceptada_at: null }, 'ella').startsWith('Aceptar:ahora') && t({ ...mano, estado: 'enviada', aceptada_at: null }, 'yo').startsWith('La acepta:ahora'))
check('hecha: todo hecho', P.pasosDelTrato({ ...cambio, estado: 'hecha', hecha_at: '2026-11-30T12:00:00Z' }, 'yo', 'L').every((p) => p.estado === 'si'))
const venta = { ...compra, enviado_para_at: '2026-11-30T11:00:00Z', recibido_de_at: '2026-11-30T12:00:00Z', pagado_de_at: '2026-11-30T10:00:00Z' }
check('lo último que falta es el «Dinero recibido» de quien vende: «Hecho», ahora, y quién falta', P.pasosDelTrato(venta, 'ella', 'Pingu').at(-1).estado === 'ahora' && P.pasosDelTrato(venta, 'ella', 'Pingu').at(-1).quien === 'Falta que lo confirmes tú')
const ahora = new Date('2026-11-30T12:00:00')
check('cuándo, corto: «Hoy, 10:12», «Ayer, 18:40», «El miércoles», «3 nov»', P.cuandoCorto('2026-11-30T10:12:00', ahora) === 'Hoy, 10:12' && P.cuandoCorto('2026-11-29T18:40:00', ahora) === 'Ayer, 18:40' && P.cuandoCorto('2026-11-25T18:40:00', ahora) === 'El miércoles' && /^3 nov/.test(P.cuandoCorto('2026-11-03T18:40:00', ahora)), [P.cuandoCorto('2026-11-25T18:40:00', ahora), P.cuandoCorto('2026-11-03T18:40:00', ahora)].join())

// ── Las pantallas ──
const SETS = [{ id: 'swsh7', name: 'Cielos Evolutivos', serie_id: 'swsh', market: 'WEST', release_date: '2021-08-27', card_count_official: 203 }, { id: 'sv3pt5', name: '151', serie_id: 'sv', market: 'WEST', release_date: '2023-09-22', card_count_official: 165 }, { id: 'sv2', name: 'Evoluciones en Paldea', serie_id: 'sv', market: 'WEST', release_date: '2023-06-09', card_count_official: 193 }, { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 }]
const carta = (id, set, n, nombre) => ({ id, market: 'WEST', set_id: set, local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${id}`, rarity: 'Rare', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: set, name: SETS.find((s) => s.id === set).name, serie_id: 'sv', market: 'WEST' } })
const CARTAS = [carta('swsh7-215', 'swsh7', 215, 'Umbreon VMAX'), carta('sv3pt5-151', 'sv3pt5', 151, 'Mew ex'), carta('sv2-269', 'sv2', 269, 'Iono'), carta('sv8-238', 'sv8', 238, 'Pikachu ex'), carta('sv3pt5-199', 'sv3pt5', 199, 'Charizard ex')]
const PERFILES = [{ id: 'admin-1', username: 'pingu' }, { id: 'user-1', username: 'lauyks', display_name: 'Lauyks' }, { id: 'user-2', username: 'david', display_name: 'David' }, { id: 'user-3', username: 'karumi', display_name: 'KaruMi TCG' }, { id: 'user-4', username: 'iker', display_name: 'Íker' }]
const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const oferta = (id, o) => ({ id, version: 1, anterior: null, dinero: 0, dinero_paga: null, dinero_como: null, nota: null, conversacion: `conv-${id}`, aceptada_at: null, recibido_de_at: null, recibido_para_at: null, hecha_at: null, deshacer_hasta: null, movimientos: null, confirmacion: null, envio: 'correo', envio_tipo: null, envio_precio: 0, enviado_de_at: null, enviado_para_at: null, seguimiento_de: null, seguimiento_para: null, pagado_de_at: null, pagado_para_at: null, created_at: hace(30), updated_at: hace(1), ...o })
const item = (n, of, quien, card_id, precio) => ({ id: `i${n}`, oferta: of, quien, card_id, linea: quien === 'admin-1' ? `m${n}` : null, market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1, precio })
const OFERTAS = [
  // Le compro a Lauyks dos cartas: me toca pagar.
  oferta('o1', { de: 'admin-1', para: 'user-1', estado: 'aceptada', aceptada_at: hace(18), dinero: 50, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06 }),
  // Le vendo a David: me ha pagado, me toca mandarlo.
  oferta('o2', { de: 'user-2', para: 'admin-1', estado: 'aceptada', aceptada_at: hace(50), dinero: 24, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06, pagado_de_at: hace(2) }),
  // Un cambio en mano con KaruMi.
  oferta('o3', { de: 'admin-1', para: 'user-3', estado: 'aceptada', aceptada_at: hace(40), envio: 'mano', envio_tipo: 'mano' }),
  // Una que me manda Íker, sin contestar.
  oferta('o4', { de: 'user-4', para: 'admin-1', estado: 'enviada', created_at: hace(3) }),
]
const ITEMS = [item(1, 'o1', 'user-1', 'swsh7-215', 35), item(2, 'o1', 'user-1', 'sv2-269', 15), item(3, 'o2', 'admin-1', 'sv3pt5-151', 24), item(4, 'o3', 'admin-1', 'sv3pt5-199', 40), item(5, 'o3', 'user-3', 'sv8-238', 30), item(6, 'o3', 'user-3', 'sv2-269', 12), item(7, 'o4', 'user-4', 'sv8-238', 30), item(8, 'o4', 'admin-1', 'sv3pt5-151', 32)]
const DIRS = [{ oferta: 'o1', quien: 'admin-1', nombre: 'Pingu', calle: 'C/ Mayor 12, 3.º B', cp: '28013', ciudad: 'Madrid', provincia: 'Madrid', telefono: '' }, { oferta: 'o2', quien: 'user-2', nombre: 'David García', calle: 'Av. Libertad 3', cp: '41002', ciudad: 'Sevilla', provincia: 'Sevilla', telefono: '' }]
const COBROS = [{ oferta: 'o1', quien: 'user-1', como: 'bizum', dato: '600112233' }, { oferta: 'o2', quien: 'admin-1', como: 'bizum', dato: '600998877' }]
const CONVS = OFERTAS.map((o) => ({ id: o.conversacion, created_at: hace(30), updated_at: hace(1), last_message_at: hace(1) }))
const PARTS = OFERTAS.flatMap((o) => [{ conversation_id: o.conversacion, user_id: o.de, last_read_at: hace(1) }, { conversation_id: o.conversacion, user_id: o.para, last_read_at: hace(1) }])
const COLECCION = [{ id: 'm3', user_id: 'admin-1', card_id: 'sv3pt5-151', market: 'WEST', cantidad: 2, cambio: 2, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }, { id: 'm4', user_id: 'admin-1', card_id: 'sv3pt5-199', market: 'WEST', cantidad: 1, cambio: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }]

const browser = await chromium.launch()
async function abrir({ movil = false, ancho = 1440 } = {}) {
  const ctx = await browser.newContext({ ...(movil ? { ...devices['iPhone 13'] } : { viewport: { width: ancho, height: 900 } }), locale: 'es-ES', serviceWorkers: 'block', colorScheme: process.env.PD_OSCURO ? 'dark' : 'light' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    window.__FAKE_SETS__ = d.SETS
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_COLECCION__ = d.COLECCION
    window.__FAKE_DESEOS__ = []
    window.__FAKE_PERFILES__ = d.PERFILES
    window.__FAKE_FILAS__ = d.FILAS
  }, { SETS, CARTAS, COLECCION, PERFILES, FILAS: { trade_offers: OFERTAS, trade_offer_items: ITEMS, trade_offer_direcciones: DIRS, trade_offer_cobros: COBROS, conversations: CONVS, conversation_participants: PARTS, private_messages: [] } })
  // Las cartas, de colores, para ver el abanico.
  const colores = ['#c084fc', '#34d399', '#f0c048', '#63a8d6', '#f87171']
  let n = 0
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex|pokemontcg/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" rx="12" fill="${colores[n++ % colores.length]}"/></svg>` }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => {
    // Importar un módulo sin el `?v=` de la página carga otro app.js: su
    // ViewTransition del tema solo falla en la prueba.
    if (!/ViewTransition|startViewTransition/.test(String(e))) errores.push(String(e).slice(0, 180))
  })
  return { ctx, page, errores }
}
const texto = (loc) => loc.innerText().then((x) => x.replace(/\s+/g, ' ')).catch(() => '')
// Los rótulos van en versalitas (`text-transform`): su texto, sin ellas.
const letras = (loc) => loc.textContent().then((x) => x.replace(/\s+/g, ' ').trim()).catch(() => '')
async function enCurso(page) {
  await page.goto(`${BASE}/mi-coleccion.html?ver=cambios`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  await page.click('[data-cruces-filtro="curso"]')
  await page.waitForTimeout(1200)
}

console.log('── 2. «En curso»: lo que te toca primero, el tipo en su color y la barra ──')
{
  const { ctx, page, errores } = await abrir({ ancho: 1440 })
  await enCurso(page)
  const fichas = await page.$$eval('#mcMisCambios details.cp-trato', (ts) => ts.map((x) => ({ quien: x.querySelector('.cp-trato-quien b')?.textContent, tipo: x.querySelector('.cp-trato-tipo')?.textContent, color: getComputedStyle(x.querySelector('.cp-trato-tipo')).color, toca: x.classList.contains('cp-toca'), pie: x.querySelector('.cp-trato-pie small')?.textContent, barra: [...x.querySelectorAll('.cp-trato-pasos i')].map((i) => i.className || '-').join(' ') })))
  const toca = fichas.filter((f) => f.toca).map((f) => f.quien)
  check('primero las que te tocan (Lauyks, David, KaruMi, Íker), luego ninguna esperando', fichas.length === 4 && fichas.every((f, i) => !f.toca || fichas.slice(0, i).every((g) => g.toca)) && toca.length === 4, JSON.stringify(fichas.map((f) => [f.quien, f.toca])))
  const de = (q) => fichas.find((f) => f.quien === q) || {}
  check('el tipo, cada uno en su color: Compra, Venta, Cambio', de('Lauyks').tipo === 'Compra' && de('David').tipo === 'Venta' && de('KaruMi TCG').tipo === 'Cambio' && new Set([de('Lauyks').color, de('David').color, de('KaruMi TCG').color]).size === 3, JSON.stringify(fichas.map((f) => [f.tipo, f.color])))
  check('«Te toca: págale 57,06 €» y «Te toca: mándaselo»', de('Lauyks').pie === 'Te toca: págale 57,06 €' && de('David').pie === 'Te toca: mándaselo', `${de('Lauyks').pie} | ${de('David').pie}`)
  check('la barra, de los pasos de ESE trato: hechos y lo de ahora', /^hecho hecho ahora/.test(de('Lauyks').barra) && de('KaruMi TCG').barra === 'hecho ahora -', JSON.stringify(fichas.map((f) => f.barra)))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1495-lista-pc.png` })
  console.log('── 3. Una compra abierta: «Ahora te toca» con el pago, lo que os cambiáis y los pasos ──')
  await page.locator('#oferta-o1 > summary').click()
  await page.waitForTimeout(900)
  const dlg = page.locator('#oferta-o1 dialog.cp-trato-dialogo')
  const caja = dlg.locator('.cp-t-ahora')
  check('arriba, «Ahora te toca · Págale 57,06 €» con el Bizum, Copiar y «Ya te he pagado»', (await letras(caja.locator('.cp-t-ahora-rot'))) === 'Ahora te toca' && (await texto(caja.locator('.cp-t-ahora-tit'))) === 'Págale 57,06 €' && /600 11 22 33/.test(await texto(caja)) && (await caja.locator('[data-cp-accion="pagado"]').isVisible()), await texto(caja))
  const cambian = await dlg.locator('.cp-t-cambia').evaluateAll((cs) => cs.map((c) => [...c.children].map((x) => x.textContent).filter(Boolean).join(' ')).join(' ⇄ '))
  check('lo que os cambiáis: das 57,06 € ⇄ recibes 2 cartas, en abanico', cambian === 'Das 57,06 € ⇄ Recibes 2 cartas · 50,00 €' && (await dlg.locator('.cp-t-cambian .cp-t-abanico .cp-mini').count()) === 2, cambian)
  const pasos = await dlg.locator('.cp-pasos li').evaluateAll((ls) => ls.map((l) => `${l.querySelector('b').textContent}:${l.className || '-'}`))
  check('los pasos de una compra: Aceptada (con cuándo) › Poner tu dirección › Pagar (ahora, tú) › Te lo envía › Te llega › Hecho', pasos.join(' › ') === 'Aceptada:hecho › Poner tu dirección:hecho › Pagar:ahora › Te lo envía:ahora › Te llega:- › Hecho:-' && /Ayer|Hoy/.test(await texto(dlg.locator('.cp-pasos li').first())) && (await texto(dlg.locator('.cp-pasos li[data-paso="pagar"] small'))) === 'Tú', pasos.join(' › '))
  const lados = await dlg.evaluate((d) => { const a = d.querySelector('.cp-t-col-a').getBoundingClientRect(); const b = d.querySelector('.cp-t-col-b').getBoundingClientRect(); return { a: Math.round(a.left), b: Math.round(b.left), arriba: Math.abs(a.top - b.top) < 4, ancho: Math.round(d.getBoundingClientRect().width) } })
  check('en el PC, a dos columnas: lo que te toca y los pasos a la izquierda, lo que os cambiáis a la derecha', lados.b > lados.a + 200 && lados.arriba && lados.ancho > 800, JSON.stringify(lados))
  check('Anular, Cambiarla y escribirle no están a la vista: van en «⋯»', (await dlg.locator('[data-cp-accion="anular"]').isVisible()) === false && (await dlg.locator('.cp-dlg-cab .cp-t-mas').count()) === 1)
  await dlg.locator('.cp-dlg-cab [data-cp-mas]').click()
  await page.waitForTimeout(200)
  const menu = await texto(dlg.locator('.cp-t-mas-menu'))
  check('  …y «⋯» las enseña: Escribir a Lauyks y Anular (es tuya pero aceptada: no se cambia)', /Escribir a Lauyks/.test(menu) && /Anular/.test(menu) && !/Cambiarla/.test(menu), menu)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1495-compra-pc.png` })
  await dlg.locator('[data-cp-accion="anular"]').click()
  await page.waitForTimeout(200)
  check('  …Anular sigue pidiendo una segunda pulsación, y el menú no se cierra entre las dos', (await texto(dlg.locator('[data-cp-accion="anular"]'))) === 'Pulsa otra vez para anular' && (await dlg.locator('.cp-t-mas-menu').isVisible()) && (await dlg.locator('[data-cp-mas]').getAttribute('aria-expanded')) === 'true')
  await dlg.locator('.cp-t-ahora-tit').click()
  await page.waitForTimeout(200)
  check('  …y tocar fuera lo cierra', !(await dlg.locator('.cp-t-mas-menu').isVisible()) && (await dlg.locator('[data-cp-mas]').getAttribute('aria-expanded')) === 'false')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  console.log('── 4. La recibida: Contraoferta y Rechazar, a la vista ──')
  await page.locator('#oferta-o4 > summary').click()
  await page.waitForTimeout(900)
  const d4 = page.locator('#oferta-o4 dialog.cp-trato-dialogo')
  check('«Elige el envío y acepta», con Aceptar, Contraoferta y Rechazar en la caja', (await texto(d4.locator('.cp-t-ahora-tit'))) === 'Elige el envío y acepta' && (await d4.locator('.cp-t-ahora [data-cp-accion]').evaluateAll((bs) => bs.map((b) => b.textContent).join())) === 'Aceptar,Contraoferta,Rechazar', await texto(d4.locator('.cp-t-ahora')))
  check('  …y su primer paso, «Aceptar», es tuyo', /^Aceptar Tú/.test(await texto(d4.locator('.cp-pasos li.ahora').first())))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 5. En el móvil: una columna, lo que te toca lo primero ──')
{
  const { ctx, page, errores } = await abrir({ movil: true })
  await enCurso(page)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1495-lista-movil.png` })
  for (const [id, nombre] of [['o2', 'venta'], ['o3', 'mano'], ['o1', 'compra']]) {
    await page.locator(`#oferta-${id} > summary`).click()
    await page.waitForTimeout(900)
    const dlg = page.locator(`#oferta-${id} dialog.cp-trato-dialogo`)
    const orden = await dlg.evaluate((d) => ['.cp-t-ahora', '.cp-t-cambian', '.cp-pasos', '.cp-t-lados'].map((s) => Math.round(d.querySelector(s).getBoundingClientRect().top)))
    if (id === 'o2') {
      check('una venta: «Mándaselo», que David ya te ha pagado, y su dirección', (await texto(dlg.locator('.cp-t-ahora-tit'))) === 'Mándaselo' && /David dice que ya te ha pagado/.test(await texto(dlg.locator('.cp-t-ahora'))) && /Av\. Libertad 3/.test(await texto(dlg.locator('.cp-t-ahora'))))
      const p2 = await dlg.locator('.cp-pasos li').evaluateAll((ls) => ls.map((l) => `${l.querySelector('b').textContent}:${l.className || '-'}`))
      check('  …y sus pasos: Te paga (hecho) › Enviar (ahora) › Le llega', p2.join(' › ') === 'Aceptada:hecho › Pone su dirección:hecho › Te paga:hecho › Enviar:ahora › Le llega:- › Hecho:-', p2.join(' › '))
    }
    if (id === 'o3') {
      check('un cambio en mano: «Ahora os toca · Quedad y dáoslo», y «Os veis y os lo dais» de los dos', (await letras(dlg.locator('.cp-t-ahora-rot'))) === 'Ahora os toca' && (await texto(dlg.locator('.cp-t-ahora-tit'))) === 'Quedad y dáoslo' && /Os veis y os lo dais Los dos/.test(await texto(dlg.locator('.cp-pasos li.ahora'))))
    }
    check(`[${nombre}] en una columna: lo que te toca, lo que os cambiáis, los pasos y el detalle`, orden.every((y, i) => !i || y > orden[i - 1]), JSON.stringify(orden))
    if (CAPS) await dlg.screenshot({ path: `${CAPS}/1495-${nombre}-movil.png` })
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    check(`[${nombre}] sin scroll de lado`, ancho)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 6. En Mensajes, la misma tarjeta ──')
{
  const { ctx, page, errores } = await abrir({ ancho: 1280 })
  await page.goto(`${BASE}/mensajes.html?c=conv-o1`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const t = page.locator('details.cp-trato').first()
  check('la tarjeta del trato con Lauyks: Compra, la barra y «Te toca: págale 57,06 €»', (await t.count()) === 1 && (await letras(t.locator('.cp-trato-tipo'))) === 'Compra' && (await texto(t.locator('.cp-trato-pie small'))) === 'Te toca: págale 57,06 €' && (await t.locator('.cp-trato-pasos i.ahora').count()) >= 1, await texto(t))
  await t.locator(':scope > summary').click()
  await page.waitForTimeout(900)
  check('  …y abierta, lo mismo: «Págale 57,06 €» arriba', (await texto(t.locator('dialog .cp-t-ahora-tit'))) === 'Págale 57,06 €')
  if (CAPS) await page.screenshot({ path: `${CAPS}/1495-mensajes-pc.png` })
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
