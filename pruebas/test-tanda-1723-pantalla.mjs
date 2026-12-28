// Tanda 1723 — marcar varias cartas arrastrando: con el dedo en el móvil, con un rectángulo en el PC y con Mayúsculas + clic.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const BASE = process.env.PD_BASE || 'http://localhost:8892', FOTOS = process.env.FOTOS
const browser = await chromium.launch()
const semilla = () => {
  const N = Array.from({ length: 60 }, (_, i) => i + 1)
  window.__FAKE_SESSION__ = 'admin-1'
  window.__FAKE_SETS__ = [{ id: 'xy5', name: 'Duelos Primigenios', serie_id: 'xy', market: 'WEST', release_date: '2015-02-04', card_count_official: 60, card_count_total: 60, tcg_online_code: 'PRC' }]
  window.__FAKE_CARTAS__ = N.map((n) => ({ id: `xy5-${n}`, market: 'WEST', set_id: 'xy5', local_id: String(n).padStart(3, '0'), name: `Carta ${n}`, name_es: `Carta ${n}`, image_path: `x/${n}`, rarity: 'Common', category: 'Pokemon', variants: { normal: true } }))
  window.__FAKE_COLECCION__ = N.slice(0, 24).map((n) => ({ id: `l${n}`, card_id: `xy5-${n}`, market: 'WEST', cantidad: 1, cambio: n < 7 ? 1 : 0, idioma: 'es', estado: 'NM', variante: 'normal', created_at: `2026-10-${String(n).padStart(2, '0')}T10:00:00Z` }))
  window.__FAKE_ALBUMES__ = [{ id: 'alb-bin', user_id: 'admin-1', nombre: 'Mi álbum', tipo: 'binder', rejilla: '3x3', paginas: 6, tapa: 'azul', is_public: false, cartas: N.slice(0, 18).map((n) => ({ id: `xy5-${n}` })), updated_at: '2026-10-05T10:00:00Z' }]
  window.__FAKE_DESEOS__ = N.slice(30, 48).map((n) => ({ id: `d${n}`, user_id: 'admin-1', card_id: `xy5-${n}`, idioma: null, prioridad: 1, notas: null, created_at: `2026-11-${String(n - 29).padStart(2, '0')}T10:00:00Z` }))
}
async function abrir(ver, movil) {
  const ctx = await browser.newContext({ ...(movil ? devices['iPhone 13'] : { viewport: { width: 1280, height: 800 } }), locale: 'es-ES' })
  await ctx.addInitScript(semilla)
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#c9a227"/></svg>' }))
  await ctx.route(/api\.tcgdex\.net|limitlesstcg|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage(), errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/mi-coleccion.html?ver=${ver}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  return { page, ctx, errores, cdp: movil ? await ctx.newCDPSession(page) : null }
}
const ALB = '#mcAlbum .mc-bolsillo-enlace[data-carta]', CAR = '#mcCartas .mc-carta[data-linea]', DES = '#mcQuieroRejilla .mc-deseo-baldosa'
const centro = (page, sel, i) => page.locator(sel).nth(i).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
const puestas = (page, sel) => page.$$eval(sel, (L) => L.map((e, i) => (e.classList.contains('marcada') || e.closest('.mc-bolsillo')?.classList.contains('marcada') ? i : -1)).filter((i) => i >= 0).join())
const subir = (page, sel) => page.locator(sel).first().evaluate((e) => { e.scrollIntoView({ block: 'start', behavior: 'instant' }); scrollBy({ top: -150, behavior: 'instant' }) }).then(() => page.waitForTimeout(300))
const dedo = async (page, cdp, puntos, { espera = 0, deja } = {}) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [puntos[0]] }); if (espera) await page.waitForTimeout(espera)
  for (let k = 1; k < puntos.length; k++) for (let j = 1; j <= 8; j++) { const a = puntos[k - 1], b = puntos[k]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * j / 8, y: a.y + (b.y - a.y) * j / 8 }] }); await page.waitForTimeout(12) }
  if (deja) await page.waitForTimeout(deja)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(350)
}
const raton = async (page, a, b, tecla) => { if (tecla) await page.keyboard.down(tecla); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 10 }); await page.mouse.up(); if (tecla) await page.keyboard.up(tecla); await page.waitForTimeout(200) }
const cuenta = (page) => page.locator('#mcMarcarCuenta').innerText()
const foto = (page, n) => FOTOS && page.screenshot({ path: `${FOTOS}/${n}.png` })

await Promise.all([
  (async () => {
    const { page, ctx, errores, cdp } = await abrir('album&set=xy5', true); await subir(page, ALB)
    const p = await Promise.all([0, 1, 2, 4].map((i) => centro(page, ALB, i)))
    await dedo(page, cdp, [p[0], p[2]], { espera: 650 }); await foto(page, 'm-album')
    check('móvil, expansión: mantener y arrastrar enciende el modo y marca de la primera a la última', (await puestas(page, ALB)) === '0,1,2' && (await cuenta(page)) === '3 seleccionadas', await puestas(page, ALB))
    await dedo(page, cdp, [p[2], p[1]]); check('ya marcando, de lado sobre las marcadas las quita', (await puestas(page, ALB)) === '0', await puestas(page, ALB))
    const y0 = await page.evaluate(() => scrollY); await dedo(page, cdp, [{ x: p[1].x, y: 500 }, { x: p[1].x, y: 250 }])
    check('hacia arriba, la página se desliza y no marca nada', (await page.evaluate(() => scrollY)) > y0 + 60 && (await puestas(page, ALB)) === '0', `${y0} → ${await page.evaluate(() => scrollY)} · ${await puestas(page, ALB)}`)
    await subir(page, ALB); const q = await centro(page, ALB, 1); await page.touchscreen.tap(q.x, q.y); await page.waitForTimeout(200)
    check('y un toque sigue marcando una', (await puestas(page, ALB)) === '0,1', await puestas(page, ALB))
    const y1 = await page.evaluate(() => scrollY), r = await centro(page, ALB, 0); await dedo(page, cdp, [r, { x: r.x + 80, y: r.y }, { x: r.x + 80, y: 640 }], { deja: 900 })
    check('en el borde de abajo la página sigue sola', (await page.evaluate(() => scrollY)) > y1 + 100, await page.evaluate(() => scrollY) - y1)
    check('sin errores (móvil, expansión)', !errores.length, errores.join(' | ')); await ctx.close()
  })(),
  (async () => {
    const { page, ctx, errores, cdp } = await abrir('cartas', true); await subir(page, CAR)
    const p = await Promise.all([0, 1].map((i) => centro(page, CAR, i)))
    await dedo(page, cdp, [p[0], p[1]], { espera: 650 })
    check('móvil, tus cartas: mantener y arrastrar', (await puestas(page, CAR)) === '0,1', await puestas(page, CAR))
    check('sin errores (móvil, cartas)', !errores.length, errores.join(' | ')); await ctx.close()
  })(),
  (async () => {
    const { page, ctx, errores } = await abrir('album&set=xy5'); await page.locator('#mcPanelAlbum [data-seleccionar], [data-seleccionar]:visible').first().click(); await page.waitForTimeout(500); await subir(page, ALB)
    const fila = await page.$$eval(ALB, (L) => { const y = L[0].getBoundingClientRect().y; return L.findIndex((e) => e.getBoundingClientRect().y > y + 20) }), p = await Promise.all([0, 1, 2, fila, fila + 1].map((i) => centro(page, ALB, i)))
    await page.mouse.move(p[0].x, p[0].y); await page.mouse.down(); await page.mouse.move(p[4].x, p[4].y, { steps: 12 }); await page.waitForTimeout(80); await foto(page, 'pc-rect')
    check('PC: mientras arrastras se ve el rectángulo', await page.locator('.mc-rectangulo').isVisible())
    const cuatro = [0, 1, fila, fila + 1].join(); check('…y marca las que toca, por columnas y no en fila', (await puestas(page, ALB)) === cuatro, `${await puestas(page, ALB)} · ${cuatro}`)
    await page.mouse.move(p[1].x, p[1].y, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(200)
    check('al encogerlo se sueltan, y soltar no toca la de debajo', (await puestas(page, ALB)) === '0,1' && !(await page.locator('.mc-rectangulo').count()), await puestas(page, ALB))
    await page.mouse.click(p[2].x, p[2].y); await page.keyboard.down('Shift'); await page.mouse.click(p[4].x, p[4].y); await page.keyboard.up('Shift'); await page.waitForTimeout(200)
    check('Mayúsculas + clic coge el tramo entero', (await puestas(page, ALB)) === Array.from({ length: fila + 2 }, (_, i) => i).join() && ctx.pages().length === 1, await puestas(page, ALB))
    check('la barra lo cuenta', (await cuenta(page)) === `${fila + 2} seleccionadas`, await cuenta(page))
    await page.click('#mcMarcarCancelar'); await page.waitForTimeout(400); const w = await centro(page, ALB, 0), z = await centro(page, ALB, 1); await raton(page, w, z)
    check('sin Seleccionar puesto, arrastrar el ratón no hace nada', !(await page.locator('.mc-rectangulo').count()) && (await puestas(page, ALB)) === '')
    check('sin errores (PC)', !errores.length, errores.join(' | ')); await ctx.close()
  })(),
  (async () => {
    const { page, ctx, errores } = await abrir('quiero'); await page.locator('#mcQuieroSeleccionar').click(); await page.waitForTimeout(300); await subir(page, DES)
    const p = await Promise.all([0, 2].map((i) => centro(page, DES, i))); await raton(page, p[0], p[1])
    check('PC, La quiero: el rectángulo también', (await puestas(page, DES)) === '0,1,2', await puestas(page, DES))
    check('sin errores (La quiero)', !errores.length, errores.join(' | ')); await ctx.close()
  })(),
  (async () => {
    const { page, ctx, errores, cdp } = await abrir('carpetas&album=alb-bin', true); const B = '#mcAlbArchivador .mc-bolsillo[data-indice]:not(.mc-bolsillo-vacio)'
    if (!(await page.locator('#mcAlbSeleccionar').isVisible())) { await page.locator('[data-album="alb-bin"], [data-carpeta="alb-bin"]').first().click().catch(() => {}); await page.waitForTimeout(1200) }
    await page.locator('#mcAlbSeleccionar').evaluate((b) => b.click()); await page.waitForTimeout(400); await subir(page, B)
    const pag = () => page.locator('#mcAlbPaginas').innerText(), antes = await pag(), p = await Promise.all([0, 2].map((i) => centro(page, B, i))); await dedo(page, cdp, [p[0], p[1]])
    check('móvil, un álbum: de lado marca y no pasa la página', (await puestas(page, B)) === '0,1,2' && (await pag()) === antes, `${await puestas(page, B)} · ${antes} → ${await pag()}`)
    check('sin errores (álbum)', !errores.length, errores.join(' | ')); await ctx.close()
  })(),
  (async () => {
    const { page, ctx, errores, cdp } = await abrir('quiero', true); const D = '#mcDoyRejilla .mc-doy-baldosa'
    await page.click('#mcPanelQuiero [data-deseos-vista="doy"]'); await page.waitForTimeout(1000); await page.locator('#mcDoySeleccionar').click(); await page.waitForTimeout(300); await subir(page, D)
    const p = await Promise.all([0, 1].map((i) => centro(page, D, i))); await dedo(page, cdp, [p[0], p[1]])
    check('móvil, Las que doy: de lado marca', (await puestas(page, D)) === '0,1', await puestas(page, D))
    check('sin errores (Las que doy)', !errores.length, errores.join(' | ')); await ctx.close()
  })(),
])
await browser.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
