// Tanda 1753 — /admin → Productos, tocándolo: la lista de colecciones, añadir (escribiendo, los de siempre, pegando), fotos, lo de dentro,
// corregir uno de TCGGO, borrar el que tiene alguien, deshacer, guardar y que la web lo enseñe.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 400) : ''}`) }
const SETS = [
  { id: 'sv08', name: 'Surging Sparks', name_en: 'Surging Sparks', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', tcggo_id: 172, card_count_official: 191, card_count_total: 252 },
  { id: 'mfb', name: 'My First Battle: Charmander Deck', name_en: 'My First Battle: Charmander Deck', serie_id: 'sv', market: 'WEST', release_date: '2026-10-01', origen: 'mano', card_count_official: 17, card_count_total: 17 },
  { id: 'dp1_ja', name: '時空の創造', name_en: 'Space-Time Creation', serie_id: 'dp', market: 'JP', release_date: '2006-11-30', tcggo_id: 500 },
]
const PROD = [
  { id: 1, episode_id: 172, name: 'Surging Sparks Booster', tipo: 'sobre', cm_lowest: 6, image: 'https://images.tcggo.com/a.png' }, { id: 2, episode_id: 172, name: 'Surging Sparks Booster Box', tipo: 'otro', cm_lowest: 240 },
  { id: 3, episode_id: 172, name: 'Surging Sparks Tin', tipo: 'lata', cm_lowest: 20 }, { id: 4, episode_id: 226, name: 'Groudon Box', tipo: 'coleccion' },
]
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
const b = await chromium.launch(), errores = []
async function abrir(ancho, sin = false) {
  const ctx = await b.newContext({ viewport: { width: ancho, height: 860 }, locale: 'es-ES', hasTouch: ancho < 600 })
  await ctx.addInitScript((d) => { window.__FAKE_SESSION__ = 'admin-1'; try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}
    Object.assign(window, { __FAKE_SETS__: d.SETS, __FAKE_PRODUCTOS__: d.PROD, __FAKE_CARTAS__: [], __FAKE_ERAS__: [], __FAKE_MIS_PRODUCTOS__: [{ product_id: 3, cantidad: 2 }], __SIN_1753__: d.sin }) }, { SETS, PROD, sin })
  await ctx.route(/images\.tcggo\.com|assets\.tcgdex\.net|ejemplo\.supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }))
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }))
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await p.goto(`${BASE}/admin/`, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => { document.querySelector('[data-section="productos"]')?.click(); return document.querySelector('.mp-set') }, null, { polling: 300 })
  return p
}
const nombres = (p) => p.evaluate(() => [...document.querySelectorAll('.mp-lista [data-en="name"]')].map((x) => x.value))
const guardado = (p) => p.evaluate(() => window.__RPCS__.filter((r) => r.nombre === 'catalogo_guardar_productos').at(-1)?.args)
const guardar = async (p) => { await p.locator('[data-guardar]').click(); await p.waitForFunction(() => document.querySelector('[data-guardar]')?.disabled && !document.querySelector('#pCab [role="status"]')) }

console.log('── Uno nuevo, en PC ──')
let p = await abrir(1366)
check('cada colección con cuántos tiene', /31|3 productos/.test(await p.locator('[data-set="sv08"]').innerText()) && /Sin productos/.test(await p.locator('[data-set="mfb"]').innerText()))
await p.locator('[data-ver="sin"]').click()
check('«Sin ninguno» deja solo las que faltan', await p.locator('.mp-set').count() === 1)
await p.locator('[data-set="mfb"]').click()
await p.waitForSelector('#pNombre')
await p.locator('[data-siempre="Deck"]').click()
await p.locator('#pNombre').fill('Lata de Charmander'); await p.keyboard.press('Enter')
check('los de siempre y el escrito, con su tipo', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.mp-lista li')].map((l) => [l.querySelector('input').value, l.querySelector('select').value]))) === JSON.stringify([['Lata de Charmander', 'lata'], ['My First Battle: Charmander Deck', 'mazo']]), await nombres(p))
await p.locator('.mp-lista li').first().locator('.mp-foto').click()
await p.locator('[data-en="cm"]').fill('https://www.cardmarket.com/es/Pokemon/Products/x'); await p.keyboard.press('Tab')
check('una dirección sin número lo dice y no se queda', /Ahí no viene el número/.test(await p.locator('body').innerText()) && await p.locator('[data-en="cm"]').inputValue() === '')
await p.locator('[data-en="cm"]').fill('https://www.cardmarket.com/es/Pokemon/Products?idProduct=271913'); await p.keyboard.press('Tab')
await p.locator('.m-panel [data-en="precio"]').fill('12,50'); await p.keyboard.press('Tab')
await p.locator('[data-busca="dentro"]').fill('booster'); await p.locator('[data-hallo]').first().click(); await p.locator('[data-mas="0"]').click()
await guardar(p)
let g = await guardado(p)
check('se guarda de una vez, en su colección', g.p_set === 'mfb' && g.p_market === 'WEST' && g.p_datos.length === 2 && g.p_datos[0].nueva && g.p_datos[0].campos.cardmarket_id === 271913 && g.p_datos[0].campos.cm_lowest === 12.5 && g.p_datos[0].contenido[0].cantidad === 2 && g.p_datos[0].campos.release_date === '2026-10-01', g)
check('y sigue ahí al volver a leer', (await nombres(p)).length === 2)
await p.locator('[data-salir]').click()
check('la colección ya los cuenta', /2 productos/.test(await p.locator('[data-ver="todas"]').click().then(() => p.locator('[data-set="mfb"]').innerText())))

console.log('── Corregir, pegar, fotos, borrar ──')
await p.locator('[data-set="sv08"]').click(); await p.waitForSelector('.mp-lista')
await p.locator('[data-en="tipo"][data-k="p2"]').selectOption('caja')
await p.locator('[data-en="pvp"][data-k="p2"]').fill('179,99'); await p.keyboard.press('Tab')
await p.locator('[data-pegar]').click(); await p.locator('#pTexto').fill('Surging Sparks Booster Bundle\t29,99 €\nSurging Sparks Tin'); await p.locator('[data-leer]').click()
check('el que ya está, se avisa', await p.locator('[data-quitar-repetidos]').count() === 1)
await p.locator('[data-quitar-repetidos]').click()
check('y se quita', (await nombres(p)).filter((n) => n === 'Surging Sparks Tin').length === 1)
await p.locator('#pFotos').setInputFiles([{ name: 'surging-sparks-booster-bundle.png', mimeType: 'image/png', buffer: PNG }, { name: 'IMG_22.png', mimeType: 'image/png', buffer: PNG }])
check('la foto va a su producto por el nombre; la otra se dice', await p.locator('.mp-lista li').first().locator('img[src^="blob:"]').count() === 1 && /IMG_22/.test(await p.locator('body').innerText()))
await p.locator('[data-abrir="p3"]').first().click()
check('en uno de TCGGO no se puede poner el precio', await p.locator('.m-panel [data-en="precio"]').count() === 0)
await p.locator('.m-panel [data-borrar]').click()
await p.locator('[data-guardar]').click()
check('el que tiene alguien no se borra sin decir a cuál pasa', /Elige a qué producto pasa/.test(await p.locator('.m-panel').innerText()) && !(await guardado(p)).p_datos.some((x) => x.borrar))
await p.locator('[data-busca="destino"]').fill('booster'); await p.locator('[data-hallo]').first().click()
await p.locator('[data-deshacer]').click(); check('deshacer quita lo último', await p.locator('[data-busca="destino"]').count() === 1)
await p.locator('[data-busca="destino"]').fill('booster box'); await p.locator('[data-hallo]').first().click()
await guardar(p)
g = await guardado(p)
check('solo lo cambiado', JSON.stringify(g.p_datos.map((x) => [x.id || 'nuevo', x.borrar ? x.pasa_a : Object.keys(x.campos).sort().join()])) === JSON.stringify([['nuevo', 'image,name,pvp_eur,release_date,tipo'], [2, 'pvp_eur,tipo'], [3, 2]]), g.p_datos)
check('la foto se ha subido antes', /^https:/.test(g.p_datos[0].campos.image), g.p_datos[0].campos.image)
check('«Corregido a mano» en el de TCGGO', /Corregido a mano/.test(await p.locator('[data-suelta="p2"]').innerText()))
await p.locator('[data-en="name"][data-k="p1"]').fill('Otro'); await p.keyboard.press('Tab'); await p.locator('[data-salir]').click()
check('con cambios sin guardar, pregunta', await p.locator('[data-salir-ya]').isVisible())
await p.locator('[data-salir-ya]').click()

console.log('── Buscar y llegar desde Colecciones ──')
await p.locator('#productosFiltro').fill('groudon'); await p.waitForSelector('[data-producto]')
await p.locator('[data-producto="4"]').click(); await p.waitForSelector('.m-panel')
check('un producto especial se abre en los suyos', /Productos especiales/.test(await p.locator('.m-tit').first().innerText()) && await p.locator('.m-panel [data-en="cm"]').isVisible())
await p.evaluate(() => document.dispatchEvent(new CustomEvent('pd:productos', { detail: { set: 'dp1_ja', mercado: 'JP' } })))
await p.waitForFunction(() => /japonés/.test(document.querySelector('.mesa-productos .m-tit')?.innerText || ''))
check('desde la mesa de cartas se llega a los de esa colección', await p.locator('#section-productos').isVisible())
await p.context().close()

console.log('── Móvil y sin la migración ──')
p = await abrir(390, true)
await p.locator('[data-set="sv08"]').click(); await p.waitForSelector('.mp-lista')
check('sin la SQL se mira y se dice, pero no se guarda', /1753/.test(await p.locator('#pAvisos').innerText()) && await p.locator('[data-guardar]').isDisabled())
await p.locator('[data-abrir="p1"]').first().click()
check('no se desborda', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0)
const chicos = await p.evaluate(() => [...document.querySelectorAll('.mesa-productos button, .mesa-productos select')].filter((x) => x.offsetParent && x.getBoundingClientRect().height < 40).map((x) => x.outerHTML.slice(0, 80)))
check('todo se toca bien (40 px)', !chicos.length, chicos)
check('sin errores de JavaScript', !errores.length, errores)
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
