// Tanda 1582 — El botón «La doy» de la ficha de una carta.
//
// De la gente: marcar que das una carta eran tres pasos (abrir, Editar,
// «la doy»). Ahora es un botón redondo junto al corazón. Lo que se mira:
//   · sin sesión no sale; con sesión sale vacío si no la das;
//   · con UNA copia, un toque la da (cambio 1) y «Deshacer» la devuelve a 0;
//   · si no la tienes, la hoja de añadir dice «Añadir y darla» y guarda
//     cambio = cantidad;
//   · con varias copias, «¿Cuáles das?» con − / +, y «Ya no la doy»;
//   · el botón se pinta verde (aria-pressed) con el número que das;
//   · y el menú de mantener pulsada una carta trae «La doy».
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 280) : ''}`)
}
const BASE = process.env.PD_BASE || 'http://localhost:8892'

const SETS = [{ id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 }]
const carta = (id, n, nombre) => ({ id, market: 'WEST', set_id: 'sv8', local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${id}`, rarity: 'Common', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv' } })
const CARTAS = [carta('sv8-1', 1, 'Volbeat'), carta('sv8-2', 2, 'Illumise'), carta('sv8-3', 3, 'Pikachu')]
const linea = (id, card, cantidad, cambio, idioma = 'es') => ({ id, user_id: 'admin-1', card_id: card, market: 'WEST', cantidad, cambio, idioma, estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-20T10:00:00Z' })
// Volbeat: una copia que no doy. Illumise: dos líneas (ES ×2, EN ×1). Pikachu: no la tengo.
const COLECCION = [linea('v1', 'sv8-1', 1, 0), linea('i1', 'sv8-2', 2, 0), linea('i2', 'sv8-2', 1, 0, 'en')]

const browser = await chromium.launch()
async function abrir({ movil = false, sesion = true } = {}) {
  const ctx = await browser.newContext({ ...(movil ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } }), locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    if (d.sesion) window.__FAKE_SESSION__ = 'admin-1'
    window.__FAKE_SETS__ = d.SETS
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_COLECCION__ = d.COLECCION
    window.__FAKE_PERFILES__ = [{ id: 'admin-1', username: 'pingu' }]
  }, { SETS, CARTAS, COLECCION, sesion })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#5a8"/></svg>' }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  return { ctx, page, errores }
}
const ir = async (page, ruta) => {
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
}
const cambios = (page, card) => page.evaluate((c) => window.__TABLAS__.user_collection.filter((l) => l.card_id === c).map((l) => `${l.idioma}:${l.cantidad}/${l.cambio}`).sort().join(), card)
const boton = (page) => page.evaluate(() => {
  const b = document.getElementById('cmDoy')
  if (!b) return null
  const n = b.querySelector('.mc-doy-cuenta')
  return { oculto: b.classList.contains('hidden') || b.offsetParent === null, pulsado: b.getAttribute('aria-pressed'), cuenta: n && !n.hidden ? n.textContent : '' }
})

console.log('── 1. Sin sesión no sale ──')
{
  // El doble de Supabase siempre tiene sesión, así que se mira en el código:
  // el botón va dentro del mismo «sesion ?» que el corazón.
  const fuente = await (await fetch(`${BASE}/js/carta-mercado.js`)).text()
  check('el botón solo se escribe con sesión, como el corazón', /\$\{sesion \? `<button[^`]*id="cmDoy"/.test(fuente))
}

console.log('── 2. Una copia: un toque la da, y «Deshacer» ──')
for (const movil of [false, true]) {
  const { ctx, page, errores } = await abrir({ movil })
  await ir(page, '/carta.html?id=sv8-1')
  const b0 = await boton(page)
  check(`${movil ? 'móvil' : 'PC'}: sale junto al corazón, vacío`, b0 && !b0.oculto && b0.pulsado === 'false' && !b0.cuenta, JSON.stringify(b0))
  const juntos = await page.evaluate(() => document.getElementById('cmDoy')?.parentElement === document.getElementById('cmQuiero')?.parentElement)
  check('  …en la misma fila que el corazón', juntos)
  await page.click('#cmDoy')
  await page.waitForTimeout(900)
  check('  …un toque: das 1 copia', (await cambios(page, 'sv8-1')) === 'es:1/1', await cambios(page, 'sv8-1'))
  const b1 = await boton(page)
  check('  …y se pinta verde con su 1', b1.pulsado === 'true' && b1.cuenta === '1', JSON.stringify(b1))
  const aviso = await page.evaluate(() => [...document.querySelectorAll('.toast, [role="status"], .aviso-deshacer, .toast-container *')].map((e) => e.textContent).join(' | '))
  check('  …con el aviso «La das · 1 copia (ES · NM)»', /La das/.test(aviso) && /ES · NM/.test(aviso), aviso.slice(0, 200))
  const deshacer = page.getByRole('button', { name: /Deshacer/ }).first()
  if (await deshacer.count()) { await deshacer.click(); await page.waitForTimeout(900) }
  check('  …«Deshacer» la devuelve a 0', (await cambios(page, 'sv8-1')) === 'es:1/0', await cambios(page, 'sv8-1'))
  const b2 = await boton(page)
  check('  …y el botón vuelve a vacío', b2.pulsado === 'false' && !b2.cuenta, JSON.stringify(b2))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. No la tienes: «Añadir y darla» ──')
{
  const { ctx, page, errores } = await abrir({ movil: true })
  await ir(page, '/carta.html?id=sv8-3')
  await page.click('#cmDoy')
  await page.waitForTimeout(900)
  const txt = await page.evaluate(() => [...document.querySelectorAll('dialog[open] button[type="submit"], dialog[open] .btn-primary')].map((b) => b.textContent.trim()).join(' | '))
  check('se abre la hoja de añadir con «Añadir y darla»', /Añadir y darla/.test(txt), txt)
  const enviar = page.locator('dialog[open] button[type="submit"]').first()
  await enviar.click()
  await page.waitForTimeout(1200)
  const c = await cambios(page, 'sv8-3')
  check('  …entra en tu colección ya dándola (cambio = cantidad)', /^[a-z]+:1\/1$/.test(c), c)
  const b = await boton(page)
  check('  …y el botón queda verde', b.pulsado === 'true' && b.cuenta === '1', JSON.stringify(b))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 4. Varias copias: «¿Cuáles das?» ──')
{
  const { ctx, page, errores } = await abrir({ movil: true })
  await ir(page, '/carta.html?id=sv8-2')
  await page.click('#cmDoy')
  await page.waitForTimeout(800)
  const abierta = await page.evaluate(() => document.getElementById('cmDoyDialogo')?.open === true)
  check('sale la hoja «¿Cuáles das?»', abierta && /Cuáles das/.test(await page.textContent('#cmDoyDialogo')))
  const filas = await page.$$eval('#cmDoyDialogo [data-linea]', (fs) => fs.map((f) => f.textContent.replace(/\s+/g, ' ').trim()))
  check('  …una fila por copia (ES ×2, EN ×1)', filas.length === 2, filas.join(' | '))
  // + dos veces en la de español, + una en la de inglés.
  const mas = (id) => page.locator(`#cmDoyDialogo [data-linea="${id}"] [data-doy="+"], #cmDoyDialogo [data-linea="${id}"] [data-doy="1"]`).first()
  await mas('i1').click(); await mas('i1').click(); await mas('i1').click()
  await mas('i2').click()
  const nums = await page.$$eval('#cmDoyDialogo .mc-doy-n', (ns) => ns.map((n) => n.textContent.trim()).join())
  check('  …el + no pasa de las copias que tienes', nums === '2,1', nums)
  await page.locator('#cmDoyDialogo button[type="submit"]').click()
  await page.waitForTimeout(1000)
  check('  …«Listo» guarda: das 2 ES y 1 EN', (await cambios(page, 'sv8-2')) === 'en:1/1,es:2/2', await cambios(page, 'sv8-2'))
  const b = await boton(page)
  check('  …y el botón dice 3', b.pulsado === 'true' && b.cuenta === '3', JSON.stringify(b))
  if (process.env.PD_CAPS) {
    await page.click('#cmDoy'); await page.waitForTimeout(600)
    await page.screenshot({ path: `${process.env.PD_CAPS}/1582-cuales.png` })
  } else { await page.click('#cmDoy'); await page.waitForTimeout(600) }
  await page.click('#cmDoyNinguna')
  await page.waitForTimeout(1000)
  check('«Ya no la doy» pone las dos a 0', (await cambios(page, 'sv8-2')) === 'en:1/0,es:2/0', await cambios(page, 'sv8-2'))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 6. También en la ficha de Mi colección (1583) ──')
for (const movil of [false, true]) {
  const { ctx, page, errores } = await abrir({ movil })
  const abrirFicha = async (id) => {
    await ir(page, '/mi-coleccion.html?ver=album&set=sv8')
    await page.locator(`#mcAlbum [data-carta="${id}"]`).first().click()
    await page.waitForTimeout(900)
  }
  const b2 = () => page.evaluate(() => { const b = document.getElementById('mcEdDoy'); const n = b?.querySelector('.mc-doy-cuenta'); return b && { visible: b.offsetParent !== null && !b.classList.contains('hidden'), pulsado: b.getAttribute('aria-pressed'), cuenta: n && !n.hidden ? n.textContent : '' } })
  await abrirFicha('sv8-1')
  const v0 = await b2()
  check(`${movil ? 'móvil' : 'PC'}: la ficha de Mi colección tiene «La doy» junto al corazón`, v0?.visible && v0.pulsado === 'false', JSON.stringify(v0))
  const juntos = await page.evaluate(() => document.getElementById('mcEdDoy')?.parentElement === document.getElementById('mcEdQuiero')?.parentElement)
  check('  …en la misma fila que el corazón', juntos)
  await page.click('#mcEdDoy')
  await page.waitForTimeout(900)
  check('  …una copia: un toque y la das', (await cambios(page, 'sv8-1')) === 'es:1/1', await cambios(page, 'sv8-1'))
  const v1 = await b2()
  check('  …verde con su 1', v1.pulsado === 'true' && v1.cuenta === '1', JSON.stringify(v1))
  check('  …y «Editar» dice lo mismo (1 que das)', (await page.inputValue('#mcEdCambio')) === '1', await page.inputValue('#mcEdCambio'))
  if (process.env.PD_CAPS) await page.screenshot({ path: `${process.env.PD_CAPS}/1583-ficha-${movil ? 'movil' : 'pc'}.png` })
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  await abrirFicha('sv8-2')
  await page.click('#mcEdDoy')
  await page.waitForTimeout(700)
  check('  …varias copias: «¿Cuáles das?»', await page.evaluate(() => document.getElementById('cmDoyDialogo')?.open === true))
  await page.locator('#cmDoyDialogo [data-linea="i2"] [data-doy="1"]').click()
  await page.locator('#cmDoyDialogo button[type="submit"]').click()
  await page.waitForTimeout(900)
  check('  …y guarda la de inglés', (await cambios(page, 'sv8-2')) === 'en:1/1,es:2/0', await cambios(page, 'sv8-2'))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir({ movil: true })
  await ir(page, '/mi-coleccion.html?ver=album&set=sv8')
  await page.locator('#mcAlbum [data-carta="sv8-3"]').first().click()
  await page.waitForTimeout(900)
  await page.click('#mcEdDoy')
  await page.waitForTimeout(800)
  const txt = await page.textContent('#mcAdGuardar').catch(() => '')
  check('Mi colección sin tenerla: «Añadir y darla»', /Añadir y darla/.test(txt), txt)
  await page.click('#mcAdGuardar')
  await page.waitForTimeout(1200)
  check('  …entra ya dándola', /^[a-z]+:1\/1$/.test(await cambios(page, 'sv8-3')), await cambios(page, 'sv8-3'))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 5. El menú de mantener pulsada una carta ──')
{
  const fuente = await (await fetch(`${BASE}/js/carta-menu.js`)).text()
  check('trae «La doy»', /fila\('doy', 'La doy'/.test(fuente))
}

await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
