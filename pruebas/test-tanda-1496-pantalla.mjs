// Tanda 1496 — Tratos: filas, recibo y el pago comprobado (PINGU, de la
// propuesta «Tratos: otras formas», «dale con lo recomendado»; y «si yo le doy
// ya he pagado y pasa al siguiente paso sin confirmar que el pago está hecho,
// ¿qué?»). Se mira:
//   · «En curso» en FILAS: «Te toca · N», una fila por trato con el anillo
//     (cuánto va, en el color del tipo), el tipo y «Te toca: …»;
//   · el trato como un RECIBO: las cartas en grande arriba, la barra del paso
//     de ahora que se abre a los pasos, «Ahora te toca» y EL botón en la barra
//     fija de abajo;
//   · el pago: «Ya te he pagado» no da el paso por hecho; quien vende ve
//     «Comprueba el pago» con «Dinero recibido» y, confirmado, «Mándaselo»;
//   · el móvil (el botón a la vista sin bajar) y Mensajes.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('── 1. El pago, comprobado (puro) ──')
const P = await import(`${RAIZ}/js/cambio-propuesta-puro.js`)
const base = { id: 'x', de: 'yo', para: 'ella', estado: 'aceptada', envio: 'correo', envio_tipo: 'normal', dinero: 50, dinero_paga: 'de', dinero_como: 'bizum', envio_precio: 7.06, aceptada_at: '2026-11-29T17:40:00Z', recibido_de_at: null, recibido_para_at: null, enviado_de_at: null, enviado_para_at: null, pagado_de_at: null, pagado_para_at: null, direcciones: { yo: { calle: 'Mayor' } }, cobros: { ella: { como: 'bizum', dato: '600112233' } }, items: [{ quien: 'ella' }] }
const e = (o, q) => P.estadoDe(o, q, q === 'yo' ? 'Lauyks' : 'Pingu')
check('sin pagar: quien vende espera el pago (no «Mándaselo»)', e(base, 'ella').corto === 'Esperando a que Pingu te pague' && e(base, 'ella').tono === 'espera' && P.esperaPago(base, 'ella'), e(base, 'ella').corto)
const dicho = { ...base, pagado_de_at: '2026-11-30T10:00:00Z' }
check('«Ya te he pagado»: quien compra espera a que lo confirme', e(dicho, 'yo').corto === 'Esperando a que Lauyks confirme tu pago' && e(dicho, 'yo').tono === 'espera', e(dicho, 'yo').corto)
check('  …y quien vende: «Comprueba el pago», con «Dinero recibido»', e(dicho, 'ella').corto === 'Comprueba el pago' && e(dicho, 'ella').acciones.includes('lo-tengo') && /Dinero recibido/.test(e(dicho, 'ella').frase), e(dicho, 'ella').frase)
check('  …y el paso «Pagar» NO está hecho: «falta que lo confirme»', P.pasosDelTrato(dicho, 'yo', 'Lauyks').find((p) => p.id === 'pagar').estado === 'ahora' && P.pasosDelTrato(dicho, 'yo', 'Lauyks').find((p) => p.id === 'pagar').quien === 'Ya lo has dicho; falta que Lauyks lo confirme')
const confirmado = { ...dicho, recibido_para_at: '2026-11-30T10:30:00Z' }
check('confirmado: quien vende, «Mándaselo» («Ya tienes el dinero»)', e(confirmado, 'ella').corto === 'Mándaselo' && /Ya tienes el dinero/.test(e(confirmado, 'ella').frase) && !P.esperaPago(confirmado, 'ella'))
check('  …quien compra espera el envío, y «Pagar» está hecho con su cuándo', e(confirmado, 'yo').corto === 'Esperando a que Lauyks te lo envíe' && P.pasosDelTrato(confirmado, 'yo', 'Lauyks').find((p) => p.id === 'pagar').cuando === '2026-11-30T10:30:00Z')
check('un cambio con dinero no espera el pago para mandar (cada uno manda lo suyo)', !P.esperaPago({ ...base, items: [{ quien: 'ella' }, { quien: 'yo' }] }, 'ella'))
check('en mano no hay que esperar el pago', !P.esperaPago({ ...base, envio_tipo: 'mano' }, 'ella'))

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

console.log('── 2. «En curso» en filas ──')
{
  const { ctx, page, errores } = await abrir({ ancho: 1440 })
  await enCurso(page)
  const filas = await page.$$eval('#mcMisCambios details.cp-trato', (ts) => ts.map((x) => ({ quien: x.querySelector('.cp-trato-quien b')?.textContent, tipo: x.querySelector('.cp-trato-tipo')?.textContent, color: getComputedStyle(x.querySelector('.cp-trato-tipo')).color, toca: x.classList.contains('cp-toca'), pie: x.querySelector('.cp-trato-pie small')?.textContent, p: parseFloat(x.querySelector('.cp-trato-pasos .cp-t-ruta-via')?.style.getPropertyValue('--hecho')), alto: Math.round(x.getBoundingClientRect().height), ancho: Math.round(x.getBoundingClientRect().width) })))
  const de = (q) => filas.find((f) => f.quien === q) || {}
  check('«Te toca · 4» arriba', (await letras(page.locator('#mcMisCambios .cp-tratos-rot').first())) === 'Te toca · 4')
  // Desde la 1535 la fila lleva su camino en pequeño: baja, pero ya no de 100.
  check('una fila por trato: bajas (menos de 140 px) y en una columna', filas.length === 4 && filas.every((f) => f.alto < 140) && new Set(filas.map((f) => f.ancho)).size === 1 && filas[0].ancho <= 820, JSON.stringify(filas.map((f) => [f.alto, f.ancho])))
  check('el tipo en su color: Compra, Venta y Cambio', de('Lauyks').tipo === 'Compra' && de('David').tipo === 'Venta' && de('KaruMi TCG').tipo === 'Cambio' && new Set([de('Lauyks').color, de('David').color, de('KaruMi TCG').color]).size === 3)
  check('«Te toca: págale 57,06 €» y, en la venta pagada, «Te toca: comprueba el pago»', de('Lauyks').pie === 'Te toca: págale 57,06 €' && de('David').pie === 'Te toca: comprueba el pago', `${de('Lauyks').pie} | ${de('David').pie}`)
  // La venta pagada sin comprobar va igual que la compra sin pagar: el pago no cuenta hasta confirmarlo.
check('el camino dice cuánto va (la venta sin comprobar, como la compra; la recibida, al principio)', de('David').p === de('Lauyks').p && de('Íker').p < de('Lauyks').p && de('Íker').p >= 0, JSON.stringify(filas.map((f) => [f.quien, f.p])))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1496-lista-pc.png` })

  console.log('── 3. La compra, como un recibo ──')
  await page.locator('#oferta-o1 > summary').click()
  await page.waitForTimeout(900)
  const dlg = page.locator('#oferta-o1 dialog.cp-trato-dialogo')
  // Desde la 1534, la mesa: lo que te llega en grande y una línea con todo.
  check('arriba, lo que recibes en grande (2 cartas) y la línea «Te llegan 2 cartas · pagas 57,06 €»', (await dlg.locator('.cp-t-grande .cp-mini').count()) === 2 && (await letras(dlg.locator('.cp-t-mesa-tot'))) === 'Te llegan 2 cartas · pagas 57,06 €', await letras(dlg.locator('.cp-t-mesa-tot')))
  const cab = dlg.locator('[data-cp-pasos]')
  check('la barra: «Pagar · Paso 3 de 6», y los pasos cerrados', /Pagar/.test(await letras(cab.locator('b'))) && /Paso 3 de 6/.test(await letras(cab)) && !(await dlg.locator('.cp-pasos').isVisible()))
  await cab.click()
  await page.waitForTimeout(200)
  const pasos = await dlg.locator('.cp-pasos li').evaluateAll((ls) => ls.map((l) => `${l.querySelector('b').textContent}:${l.className || '-'}`))
  check('  …al tocarla, los pasos: «Te lo envía» espera al pago', (await dlg.locator('.cp-pasos').isVisible()) && pasos.join(' › ') === 'Aceptada:hecho › Poner tu dirección:hecho › Pagar:ahora › Te lo envía:- › Te llega:- › Hecho:-', pasos.join(' › '))
  check('«Ahora te toca · Págale 57,06 €» con el Bizum y Copiar', (await letras(dlg.locator('.cp-t-ahora-tit'))) === 'Págale 57,06 €' && /600 11 22 33/.test(await letras(dlg.locator('.cp-t-ahora'))))
  const pie = dlg.locator('.cp-t-pie [data-cp-accion="pagado"]')
  check('EL botón, «Ya te he pagado», abajo en la barra fija (y no repetido en la caja)', (await pie.isVisible()) && (await dlg.locator('.cp-t-ahora [data-cp-accion="pagado"]').count()) === 0)
  const fija = await dlg.evaluate((d) => { d.scrollTop = 0; const b = d.querySelector('.cp-t-pie').getBoundingClientRect(); const r = d.getBoundingClientRect(); return Math.abs(b.bottom - r.bottom) < 3 })
  check('  …pegada al borde de abajo del pop-up aunque no hayas bajado', fija)
  check('Anular y escribirle, en «⋯»', !(await dlg.locator('[data-cp-accion="anular"]').isVisible()) && (await dlg.locator('.cp-dlg-cab [data-cp-mas]').count()) === 1)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1496-compra-pc.png` })
  await pie.click()
  await page.waitForTimeout(1500)
  const d1 = page.locator('#oferta-o1 dialog.cp-trato-dialogo')
  check('«Ya te he pagado»: a esperar que Lauyks lo confirme, sin dar el pago por hecho', (await letras(d1.locator('.cp-t-ahora-tit'))) === 'Esperando a que Lauyks confirme tu pago' && /Ya lo has dicho; falta que Lauyks lo confirme/.test(await letras(d1.locator('.cp-pasos li[data-paso="pagar"]'))), await letras(d1.locator('.cp-t-ahora')))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)

  console.log('── 4. La venta: comprobar el pago antes de mandarlo ──')
  await page.locator('#oferta-o2 > summary').click()
  await page.waitForTimeout(900)
  const d2 = page.locator('#oferta-o2 dialog.cp-trato-dialogo')
  check('«Comprueba el pago», con «Dinero recibido» abajo y sin «Ya lo he enviado» todavía', (await letras(d2.locator('.cp-t-ahora-tit'))) === 'Comprueba el pago' && (await letras(d2.locator('.cp-t-pie .btn-primary'))) === 'Dinero recibido' && (await d2.locator('[data-cp-accion="enviado"]').count()) === 0, await letras(d2.locator('.cp-t-ahora')))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1496-venta-pc.png` })
  await d2.locator('.cp-t-pie .btn-primary').click()
  await page.waitForTimeout(1500)
  const d2b = page.locator('#oferta-o2 dialog.cp-trato-dialogo')
  check('  …confirmado: «Mándaselo», con su dirección y «Ya lo he enviado» abajo', (await letras(d2b.locator('.cp-t-ahora-tit'))) === 'Mándaselo' && /Av\. Libertad 3/.test(await letras(d2b.locator('.cp-t-ahora'))) && (await letras(d2b.locator('.cp-t-pie .btn-primary'))) === 'Ya lo he enviado', await letras(d2b))
  check('  …y «Te paga», hecho', (await d2b.locator('.cp-pasos li.hecho[data-paso="pagar"]').count()) === 1)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)

  console.log('── 5. La recibida ──')
  await page.locator('#oferta-o4 > summary').click()
  await page.waitForTimeout(900)
  const d4 = page.locator('#oferta-o4 dialog.cp-trato-dialogo')
  // Desde la 1550 la recibida es la tarjeta del repaso con sus tres botones abajo.
  check('la recibida: Aceptar, Cambiar algo y No, gracias, abajo', (await d4.locator('.cp-recibida').count()) === 1 && (await d4.locator('.cp-t-pie [data-cp-accion="aceptar"]').isVisible()) && (await d4.locator('.cp-t-pie [data-cp-accion]').evaluateAll((bs) => bs.map((b) => b.textContent).join())) === 'Aceptar,Cambiar algo,No, gracias')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 6. En el móvil ──')
{
  const { ctx, page, errores } = await abrir({ movil: true })
  await enCurso(page)
  check('las filas, sin scroll de lado', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1496-lista-movil.png` })
  for (const [id, nombre] of [['o1', 'compra'], ['o2', 'venta'], ['o3', 'mano']]) {
    await page.locator(`#oferta-${id} > summary`).click()
    await page.waitForTimeout(900)
    const dlg = page.locator(`#oferta-${id} dialog.cp-trato-dialogo`)
    const r = await dlg.evaluate((d) => ({ pie: Math.round(d.querySelector('.cp-t-pie')?.getBoundingClientRect().bottom || 0), alto: innerHeight, orden: ['.cp-t-cambian', '.cp-t-pasos', '.cp-t-ahora', '.cp-t-detalles'].map((s) => Math.round(d.querySelector(s).getBoundingClientRect().top)) }))
    check(`[${nombre}] el botón a la vista sin bajar, y de arriba abajo: cartas, pasos, lo que te toca y el detalle`, r.pie > 0 && r.pie <= r.alto && r.orden.every((y, i) => !i || y > r.orden[i - 1]), JSON.stringify(r))
    if (id === 'o3') check('[mano] «Ahora os toca · Quedad y dáoslo», con su botón abajo', (await letras(dlg.locator('.cp-t-ahora-rot'))) === 'Ahora os toca' && (await letras(dlg.locator('.cp-t-ahora-tit'))) === 'Quedad y dáoslo' && (await dlg.locator('.cp-t-pie [data-cp-accion="lo-tengo"]').isVisible()))
    if (CAPS) await page.screenshot({ path: `${CAPS}/1496-${nombre}-movil.png` })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 7. En Mensajes, la misma fila ──')
{
  const { ctx, page, errores } = await abrir({ ancho: 1280 })
  await page.goto(`${BASE}/mensajes.html?c=conv-o1`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const t = page.locator('details.cp-trato').first()
  check('la fila del trato con Lauyks: Compra, su camino y «Te toca: págale 57,06 €»', (await t.count()) === 1 && (await letras(t.locator('.cp-trato-tipo'))) === 'Compra' && (await letras(t.locator('.cp-trato-pie small'))) === 'Te toca: págale 57,06 €' && (await t.locator('.cp-trato-pasos').count()) === 1 && (await page.locator('.cp-tratos-rot').count()) === 0)
  await t.locator(':scope > summary').click()
  await page.waitForTimeout(900)
  check('  …y abierta, el recibo: «Págale 57,06 €» y su botón abajo', (await letras(t.locator('dialog .cp-t-ahora-tit'))) === 'Págale 57,06 €' && (await t.locator('dialog .cp-t-pie [data-cp-accion="pagado"]').isVisible()))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1496-mensajes-pc.png` })
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
