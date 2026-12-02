// Tanda 1515 — Desde la colección de OTRA persona, el menú de Mi colección
// lleva a la TUYA (PINGU: «entro al perfil de PokeGordons, veo su colección,
// vuelvo a mi panel y me sale la suya… debería reiniciarse»). El menú
// (`#mcMenu`, que la lateral lleva debajo de «Colección») cambiaba de pestaña
// sin recargar y se quedaba el `?u=`:
//   · en `?u=danipoke`, Panel no sale encendido (no estás en el tuyo);
//   · tocar Panel o Cartas del menú abre TU colección, sin `?u=`;
//   · las pestañas de SU colección (Expansiones, Pokédex…) siguen en la suya.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

const SETS = [{ id: 'xy5', name: 'Duelos Primigenios', serie_id: 'xy', market: 'WEST', release_date: '2015-02-04', card_count_official: 160 }]
const carta = (n, nombre) => ({ id: `xy5-${n}`, market: 'WEST', set_id: 'xy5', local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${n}`, rarity: 'Common', category: 'Pokemon', dex_ids: [n], variants: { normal: true }, tcg_sets: { id: 'xy5', name: 'Duelos Primigenios', serie_id: 'xy' } })
const CARTAS = [carta(1, 'Weedle'), carta(2, 'Kakuna'), carta(3, 'Beedrill')]
const linea = (id, user, card) => ({ id, user_id: user, card_id: card, market: 'WEST', cantidad: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-01T10:00:00Z' })
const COLECCION = [linea('d1', 'user-2', 'xy5-1'), linea('d2', 'user-2', 'xy5-2'), linea('y1', 'admin-1', 'xy5-3')]
const PERFILES = [
  { id: 'admin-1', username: 'pingu', display_name: 'PINGU', coleccion_publica: true },
  { id: 'user-2', username: 'danipoke', display_name: 'Dani', coleccion_publica: true },
]

const browser = await chromium.launch()
async function abrir(ruta) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    window.__FAKE_SETS__ = d.SETS
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_COLECCION__ = d.COLECCION
    window.__FAKE_DESEOS__ = []
    window.__FAKE_PERFILES__ = d.PERFILES
    window.__FAKE_VITRINA__ = []
    window.__FAKE_PRECIOS__ = []
  }, { SETS, CARTAS, COLECCION, PERFILES })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"/>' }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  // Al navegar de verdad, Chromium sin pantalla corta la transición entre
  // páginas (`@view-transition` de style.css) y lo cuenta como error: no es
  // de la página.
  page.on('pageerror', (e) => { if (!/Transition was aborted/.test(e.message)) errores.push(e.message) })
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  return { ctx, page, errores }
}

console.log('── La colección de Dani y el menú de Mi colección ──')
{
  const { ctx, page, errores } = await abrir('/mi-coleccion?u=danipoke&ver=resumen')
  check('es la colección de Dani', /Colección de Dani/.test(await page.textContent('#mcTitulo')))
  check('el Panel del menú NO sale encendido (no es el tuyo)', await page.$eval('#mcMenu [data-pestania="resumen"]', (b) => !b.classList.contains('activa') && b.getAttribute('aria-selected') === 'false'))
  await Promise.all([page.waitForNavigation({ timeout: 8000 }).catch(() => {}), page.click('#mcMenu [data-pestania="album"]')])
  await page.waitForTimeout(2000)
  const u = new URL(page.url())
  check('Cartas del menú abre TU colección, sin «?u=»', u.pathname === '/mi-coleccion' && !u.searchParams.get('u') && u.searchParams.get('ver') === 'album', page.url())
  check('  …y es la tuya', !/Dani/.test(await page.textContent('#mcTitulo')), await page.textContent('#mcTitulo'))
  check('  …con Cartas encendido', await page.$eval('#mcMenu [data-pestania="album"]', (b) => b.classList.contains('activa')))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── Las pestañas de SU colección siguen en la suya ──')
{
  const { ctx, page, errores } = await abrir('/mi-coleccion?u=danipoke&ver=album')
  await page.click('#mcCartasPestanas [data-pestania="pokedex"]')
  await page.waitForTimeout(1200)
  const u = new URL(page.url())
  check('Pokédex de su colección: sigue el «?u=danipoke»', u.searchParams.get('u') === 'danipoke' && u.searchParams.get('ver') === 'pokedex', page.url())
  check('  …y sigue siendo la de Dani', /Colección de Dani/.test(await page.textContent('#mcTitulo')))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 1516: «Su panel · Sus cartas» en su cabecera ──')
for (const movil of [false, true]) {
  const { ctx, page, errores } = await abrir('/mi-coleccion?u=danipoke&ver=album')
  if (movil) await page.setViewportSize({ width: 360, height: 760 })
  check(`${movil ? 'móvil' : 'PC'}: en su cabecera, «Su panel» y «Sus cartas» (encendida)`, await page.$eval('[data-ajena-pestania="album"]', (b) => b.getAttribute('aria-pressed') === 'true' && !!b.querySelector('svg')))
  await page.click('[data-ajena-pestania="resumen"]')
  await page.waitForTimeout(1000)
  const u = new URL(page.url())
  check(`${movil ? 'móvil' : 'PC'}:   …«Su panel» abre SU panel, sin salir de su colección`, u.searchParams.get('u') === 'danipoke' && !u.searchParams.get('ver') && /Colección de Dani/.test(await page.textContent('#mcTitulo')) && (await page.$eval('[data-ajena-pestania="resumen"]', (b) => b.getAttribute('aria-pressed'))) === 'true', page.url())
  check(`${movil ? 'móvil' : 'PC'}:   …y la página no se ensancha`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page } = await abrir('/mi-coleccion?ver=resumen')
  check('en tu colección no salen', (await page.$$('[data-ajena-pestania]')).length === 0)
  await ctx.close()
}

console.log('── En tu colección, el menú cambia de pestaña como siempre ──')
{
  const { ctx, page, errores } = await abrir('/mi-coleccion?ver=resumen')
  await page.click('#mcMenu [data-pestania="album"]')
  await page.waitForTimeout(800)
  check('Cartas, sin recargar y encendido', new URL(page.url()).searchParams.get('ver') === 'album' && (await page.$eval('#mcMenu [data-pestania="album"]', (b) => b.classList.contains('activa'))))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
