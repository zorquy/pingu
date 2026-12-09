// Tanda 1550 — La propuesta que te llega (PINGU eligió la A de «Repaso de la
// web»: «todas menos E y F»). Se mira:
//   · lo que cambió desde la versión anterior (puro, `cambiosDesde`);
//   · la recibida es la tarjeta del repaso: «Te da ⇄ Le das», una línea con
//     icono por cosa (pago, envío para elegir, mensaje), sin el camino de pasos;
//   · la franja «Ha cambiado: precio 24,50 € → 22,00 €» en una contraoferta;
//   · abajo tres botones: Aceptar, Cambiar algo y No, gracias; «Cambiar algo»
//     abre los pasos de proponer con la propuesta dentro;
//   · en el móvil, los tres a la vista sin bajar y sin scroll de lado.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}


console.log('── 1. Lo que ha cambiado (puro) ──')
const P = await import(`${RAIZ}/js/cambio-propuesta-puro.js`)
{
  const ant = { de: 'b', para: 'a', dinero: 24.5, dinero_paga: 'para', dinero_como: 'bizum', envio: 'correo', items: [{ quien: 'b', card_id: 'x', cantidad: 1 }] }
  const act = { ...ant, dinero: 22, dinero_como: 'paypal', items: [{ quien: 'b', card_id: 'x', cantidad: 1 }, { quien: 'b', card_id: 'y', cantidad: 1 }] }
  const c = P.cambiosDesde(ant, act, 'a')
  check('precio, cartas y pago, desde quien mira', JSON.stringify(c) === JSON.stringify([{ que: 'precio', antes: '24,50 €', ahora: '22,00 €' }, { que: 'cartas', texto: 'te da 1 carta más' }, { que: 'pago', antes: 'Bizum', ahora: 'PayPal' }]), JSON.stringify(c))
  check('sin anterior o sin cambios, nada', P.cambiosDesde(null, act, 'a').length === 0 && P.cambiosDesde(act, act, 'a').length === 0)
  const cambio = P.cambiosDesde({ ...ant, items: [{ quien: 'a', card_id: 'z' }, { quien: 'b', card_id: 'x' }], dinero: 0, dinero_paga: null }, { ...ant, items: [{ quien: 'a', card_id: 'z' }, { quien: 'b', card_id: 'x' }], dinero: 5, dinero_paga: 'para' }, 'a')
  check('en un cambio, el dinero dicho con quién paga', JSON.stringify(cambio) === JSON.stringify([{ que: 'dinero', antes: 'sin dinero', ahora: 'le pagas 5,00 €' }]), JSON.stringify(cambio))
  const otras = P.cambiosDesde({ ...ant, items: [{ quien: 'b', card_id: 'x' }] }, { ...ant, items: [{ quien: 'b', card_id: 'w' }] }, 'a')
  check('las mismas cuentas con otras cartas: «otras cartas»', otras.length === 1 && otras[0].texto === 'otras cartas', JSON.stringify(otras))
  check('el envío cambiado', P.cambiosDesde(ant, { ...ant, envio: 'mano' }, 'a').some((x) => x.que === 'envío' && x.antes === 'por correo' && x.ahora === 'en mano'))
}
const SETS = [{ id: 'swsh7', name: 'Cielos Evolutivos', serie_id: 'swsh', market: 'WEST', release_date: '2021-08-27', card_count_official: 203 }, { id: 'sv3pt5', name: '151', serie_id: 'sv', market: 'WEST', release_date: '2023-09-22', card_count_official: 165 }, { id: 'sv2', name: 'Evoluciones en Paldea', serie_id: 'sv', market: 'WEST', release_date: '2023-06-09', card_count_official: 193 }, { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 }]
const carta = (id, set, n, nombre) => ({ id, market: 'WEST', set_id: set, local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${id}`, rarity: 'Rare', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: set, name: SETS.find((s) => s.id === set).name, serie_id: 'sv', market: 'WEST' } })
const CARTAS = [carta('swsh7-215', 'swsh7', 215, 'Umbreon VMAX'), carta('sv3pt5-151', 'sv3pt5', 151, 'Mew ex'), carta('sv2-269', 'sv2', 269, 'Iono'), carta('sv8-238', 'sv8', 238, 'Pikachu ex'), carta('sv3pt5-199', 'sv3pt5', 199, 'Charizard ex')]
const PERFILES = [{ id: 'admin-1', username: 'pingu' }, { id: 'user-1', username: 'lauyks', display_name: 'Lauyks' }, { id: 'user-2', username: 'david', display_name: 'David' }, { id: 'user-3', username: 'karumi', display_name: 'KaruMi TCG' }, { id: 'user-4', username: 'iker', display_name: 'Íker' }]
const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const oferta = (id, o) => ({ id, version: 1, anterior: null, dinero: 0, dinero_paga: null, dinero_como: null, nota: null, conversacion: `conv-${id}`, aceptada_at: null, recibido_de_at: null, recibido_para_at: null, hecha_at: null, deshacer_hasta: null, movimientos: null, confirmacion: null, envio: 'correo', envio_tipo: null, envio_precio: 0, enviado_de_at: null, enviado_para_at: null, seguimiento_de: null, seguimiento_para: null, pagado_de_at: null, pagado_para_at: null, created_at: hace(30), updated_at: hace(1), ...o })
const item = (n, of, quien, card_id, precio) => ({ id: `i${n}`, oferta: of, quien, card_id, linea: quien === 'admin-1' ? `m${n}` : null, market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1, precio })
const OFERTAS = [
  // Un cambio que me manda Íker, sin contestar.
  oferta('o4', { de: 'user-4', para: 'admin-1', estado: 'enviada', created_at: hace(3), nota: '¿Te va? Lo mando mañana' }),
  // David me compra el Mew: me lo cambió de 24,50 € a 22 € (2.ª versión).
  oferta('o5a', { de: 'admin-1', para: 'user-2', estado: 'cambiada', dinero: 24.5, dinero_paga: 'para', dinero_como: 'bizum', created_at: hace(20), updated_at: hace(5) }),
  oferta('o5', { de: 'user-2', para: 'admin-1', estado: 'enviada', version: 2, anterior: 'o5a', dinero: 22, dinero_paga: 'de', dinero_como: 'paypal', created_at: hace(2) }),
]
const ITEMS = [item(7, 'o4', 'user-4', 'sv8-238', 30), item(8, 'o4', 'admin-1', 'sv3pt5-151', 32), item(9, 'o5a', 'admin-1', 'sv3pt5-151', 24.5), item(10, 'o5', 'admin-1', 'sv3pt5-151', 22)]
const DIRS = []
const COBROS = []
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

console.log('── 2. La recibida, en el PC ──')
{
  const { ctx, page, errores } = await abrir({ ancho: 1440 })
  await enCurso(page)
  const fila = page.locator('#oferta-o5')
  check('la fila dice «Verla»', (await letras(fila.locator(':scope > summary .cp-trato-verbo'))) === 'Verla', await letras(fila.locator(':scope > summary')))
  await fila.locator(':scope > summary').click()
  await page.waitForTimeout(900)
  const d = page.locator('#oferta-o5 dialog.cp-trato-dialogo')
  check('es la tarjeta del repaso, sin el camino de pasos', (await d.locator('.cp-recibida .cp-recibo').count()) === 1 && (await d.locator('.cp-t-pasos').count()) === 0)
  check('«Ha cambiado: precio 24,50 € 22,00 € · pago Bizum PayPal»', /Ha cambiado: precio 24,50 € 22,00 € · pago Bizum PayPal/.test(await letras(d.locator('.cp-cambiado'))) && (await d.locator('.cp-cambiado s').count()) === 2, await letras(d.locator('.cp-cambiado')))
  check('«Te da 22,00 €» ⇄ «Le das» el Mew', /Te da\s*22,00 €/.test(await letras(d.locator('.cp-recibo-lado').first())) && (await d.locator('.cp-recibo-lado').nth(1).locator('.cp-mini').count()) === 1, await letras(d.locator('.cp-recibo-cartas')))
  const lineas = await d.locator('.cp-recibo-linea').evaluateAll((ls) => ls.map((l) => l.querySelector('span').textContent + (l.querySelector('svg') ? '+ico' : '')))
  check('una línea con icono: Pago y Envío', lineas.join('|') === 'Pago+ico|Envío+ico', lineas.join('|'))
  check('  …Pago: PayPal', /PayPal/.test(await letras(d.locator('.cp-recibo-linea').first())))
  const chips = await d.locator('[data-cp-envio-elegir]').evaluateAll((bs) => bs.map((b) => `${b.textContent.trim()}:${b.getAttribute('aria-checked')}:${b.querySelector('svg') ? 'ico' : '-'}`))
  check('el envío se elige con dos botones con icono (por correo, marcado)', chips.length === 2 && /^Por correo · Ordinario.*:true:ico$/.test(chips[0]) && chips[1] === 'En mano:false:ico', chips.join(' | '))
  check('  …y su porqué, con quién lo paga', /Vale 22,00 €: carta ordinaria · lo paga David/.test(await letras(d.locator('.cp-recibo-porque'))), await letras(d.locator('.cp-recibo-porque')))
  const pie = await d.locator('.cp-t-pie [data-cp-accion]').evaluateAll((bs) => bs.map((b) => `${b.dataset.cpAccion}:${b.textContent.trim()}`))
  check('abajo: Aceptar, Cambiar algo y No, gracias', pie.join(' | ') === 'aceptar:Aceptar | editar:Cambiar algo | rechazar:No, gracias', pie.join(' | '))
  check('  …y ningún otro botón de acción en la tarjeta', (await d.locator('.cp-tarjeta [data-cp-accion]').count()) === 3)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1550-recibida-pc.png` })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  console.log('── 3. Un cambio recibido, con su mensaje ──')
  await page.locator('#oferta-o4 > summary').click()
  await page.waitForTimeout(900)
  const d4 = page.locator('#oferta-o4 dialog.cp-trato-dialogo')
  check('sin franja (no hay versión anterior)', (await d4.locator('.cp-cambiado').count()) === 0)
  check('el mensaje, en su línea', /«¿Te va\? Lo mando mañana»/.test(await letras(d4.locator('.cp-recibo-msj'))))
  check('un lado y otro con una carta cada uno', (await d4.locator('.cp-recibo-lado').nth(0).locator('.cp-mini').count()) === 1 && (await d4.locator('.cp-recibo-lado').nth(1).locator('.cp-mini').count()) === 1)
  await d4.locator('[data-cp-envio-elegir="mano"]').click()
  check('«En mano» se marca', (await d4.locator('[data-cp-envio-elegir="mano"]').getAttribute('aria-checked')) === 'true')
  await d4.locator('.cp-t-pie [data-cp-accion="editar"]').click()
  await page.waitForTimeout(1500)
  check('«Cambiar algo» abre los pasos de proponer, con la propuesta dentro', /Cambiar la propuesta/.test(await letras(page.locator('#cpTitulo'))) && (await page.locator('.cp-dialogo .cp-mini').count()) >= 2, await letras(page.locator('#cpTitulo')))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 4. En el móvil ──')
{
  const { ctx, page, errores } = await abrir({ movil: true })
  await enCurso(page)
  await page.locator('#oferta-o5 > summary').click()
  await page.waitForTimeout(900)
  const d = page.locator('#oferta-o5 dialog.cp-trato-dialogo')
  const r = await d.evaluate((x) => { x.scrollTop = 0; const pie = x.querySelector('.cp-t-pie').getBoundingClientRect(); return { pie: Math.round(pie.bottom), arriba: Math.round(pie.top), alto: innerHeight, ancho: x.scrollWidth <= x.clientWidth + 1, rec: Math.round(x.querySelector('.cp-recibo').getBoundingClientRect().top) } })
  check('los tres botones a la vista sin bajar', r.pie > 0 && r.pie <= r.alto && r.arriba > r.rec, JSON.stringify(r))
  check('sin scroll de lado', r.ancho && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const anchos = await d.locator('.cp-t-pie-dos .btn-secondary').evaluateAll((bs) => bs.map((b) => b.scrollWidth <= b.clientWidth + 1))
  check('«Cambiar algo» y «No, gracias» caben en una fila', anchos.length === 2 && anchos.every(Boolean))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1550-recibida-movil.png` })
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
