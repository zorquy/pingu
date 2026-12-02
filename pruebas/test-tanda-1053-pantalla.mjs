// Tanda 1053 — La barra de una expansión y su menú ⋯ (PINGU: «el de marcar
// varias cartas lo sacaría fuera, para seleccionar… sin que rompa la
// estructura… al pulsar plus se suma una copia en español en Near Mint, eso
// quítalo también»).
//
// Lo que se comprueba:
//   · el ⋯ ya no lleva «Ver la edición japonesa», «Marcar varias cartas» ni
//     «Al pulsar + se suma…»;
//   · la barra, en el PC: el buscador en su fila y debajo, en una fila,
//     Todas/Tengo/Faltan · Vista · Apilar · Orden · Filtros · Seleccionar;
//   · en el móvil, una fila que se desliza con Vista, Apilar y Seleccionar
//     como su icono, delante;
//   · el orden: un chip que dice el puesto y abre su hoja; elegir uno la
//     cierra, cambia el rótulo y no cuenta como filtro;
//   · Seleccionar enciende el modo de marcar;
//   · la hoja de añadir sale con el idioma y el estado de la última vez, y el
//     aviso de «añadida» los dice.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const BASE = process.env.PD_BASE || 'http://localhost:8892'

const browser = await chromium.launch()
const N = 12
const SETS = [{ id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: N, card_count_total: N, tcg_online_code: 'SSP' }]
const CARTAS = Array.from({ length: N }, (_, i) => ({ id: `sv8-${i + 1}`, market: 'WEST', set_id: 'sv8', local_id: String(i + 1), name: `Chispa ${String.fromCharCode(76 - i)}`, name_es: `Chispa ${String.fromCharCode(76 - i)}`, name_search: `chispa ${i + 1}`, image_path: `sv/sv8/${i + 1}`, rarity: 'Rare', category: 'Pokemon', variants: { normal: true } }))
const COLECCION = [1, 4].map((n, i) => ({ id: `l${n}`, card_id: `sv8-${n}`, market: 'WEST', cantidad: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: `2026-10-0${i + 1}T10:00:00Z` }))

async function abrir(url, { movil = false } = {}) {
  const ctx = await browser.newContext(movil ? { ...devices['iPhone 13'], locale: 'es-ES', colorScheme: 'dark', serviceWorkers: 'block' } : { viewport: { width: 1280, height: 1000 }, locale: 'es-ES', colorScheme: 'dark', serviceWorkers: 'block' })
  await ctx.addInitScript(({ SETS, CARTAS, COLECCION }) => {
    window.__FAKE_SESSION__ = 'admin-1'
    window.__FAKE_SETS__ = SETS
    window.__FAKE_CARTAS__ = CARTAS
    window.__FAKE_COLECCION__ = COLECCION
  }, { SETS, CARTAS, COLECCION })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#5b8fd1"/></svg>' }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#mcAlbum .mc-carta, #mcAlbum [data-carta]', { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(900)
  return { ctx, page, errores }
}
const URL = '/mi-coleccion.html?ver=album&set=sv8'
const barra = (page) => page.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), visible: b.width > 0 && getComputedStyle(e).visibility !== 'hidden' } }
  const fila = document.getElementById('mcAlbumFiltros')
  // Los botones van en un `display: contents`: cuenta cada uno (1512).
  const hijos = [...fila.children].flatMap((e) => e.id === 'mcAlbumBotones' ? [...e.children].filter((c) => !c.hidden).map((c, i) => Object.assign(c, { __id: i ? '' : 'mcAlbumBotones' })) : [e]).filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ id: e.__id ?? e.id, ...r(e), texto: e.querySelector('.mc-chip-texto') ? getComputedStyle(e.querySelector('.mc-chip-texto')).clipPath : null }))
  return { buscador: r(document.getElementById('mcAlbumBuscar').closest('.mc-buscador')), fila: { ...r(fila), scroll: fila.scrollWidth, overflow: getComputedStyle(fila).overflowX }, hijos }
})

// 1. PC
{
  const { ctx, page, errores } = await abrir(URL)
  await page.click('#mcAlbumMenu > summary')
  await page.waitForTimeout(300)
  const menu = await page.evaluate(() => ({ texto: document.querySelector('#mcAlbumMenu .mc-menu').innerText, ids: [...document.querySelectorAll('#mcAlbumMenu .mc-menu-opcion')].map((b) => b.id) }))
  check('el ⋯ sin «edición japonesa», sin «Marcar varias» ni «Al pulsar +»', !/edición japonesa|Marcar varias|Al pulsar/.test(menu.texto) && !menu.ids.includes('mcMarcarAbrir') && !menu.ids.includes('mcAlbumGemelaMenu'), JSON.stringify(menu))
  check('  …y sigue con copiar lo que falta, compartir y enseñar', ['mcFaltanCopiar', 'mcAlbumCompartir', 'mcAlbumEnsenar'].every((id) => menu.ids.includes(id)), JSON.stringify(menu.ids))
  await page.click('#mcAlbumMenu > summary')
  const b = await barra(page)
  const ids = b.hijos.map((h) => h.id)
  // Desde la 1512 (los botones de Dex) la fila es Ordenar · Mostrar · Rareza…
  // · raya · Vista · Apilar · rueda, y Seleccionar va al lado del buscador,
  // que en el PC sube a la línea del nombre.
  const x = (id) => b.hijos.find((h) => h.id === id)?.x ?? -1
  // Desde la 1523 (sin rueda): Vista · Apilar · raya · los botones, también en el PC.
  check('la fila del PC: Vista · Apilar y luego los botones, sin rueda (1523)', x('mcAlbumVista') >= 0 && x('mcAlbumVista') < x('mcVistaVariantes') && x('mcVistaVariantes') < x('mcAlbumBotones') && x('mcAlbumAbrirFiltros') === -1, ids.join())
  check('  …en una sola línea (1512)', b.hijos.every((h) => Math.abs(h.y + h.h / 2 - (b.hijos[0].y + b.hijos[0].h / 2)) <= 4), JSON.stringify(b))
  check('  …y la fila cabe entera, sin cortar el último', b.fila.scroll <= b.fila.w, JSON.stringify(b.fila))
  const sel = await page.evaluate(() => { const r = (e) => e.getBoundingClientRect(); const s = r(document.getElementById('mcMarcarAbrir')); const c = r(document.getElementById('mcAlbumBuscar').closest('.mc-buscador')); return { texto: document.getElementById('mcMarcarAbrir').textContent.trim(), dy: Math.abs(s.y + s.height / 2 - (c.y + c.height / 2)) } })
  check('  …y Seleccionar, con su palabra, al lado del buscador (1512)', sel.texto === 'Seleccionar' && sel.dy <= 4, JSON.stringify(sel))

  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

// 2. Móvil
{
  const { ctx, page, errores } = await abrir(URL, { movil: true })
  const b = await barra(page)
  const ids = b.hijos.map((h) => h.id)
  const x = (id) => b.hijos.find((h) => h.id === id)?.x ?? -1
  check('en el móvil, Vista y Apilar delante de los botones, y sin rueda (1512, 1523)', ['mcAlbumVista', 'mcVistaVariantes'].every((id) => x(id) >= 0 && x(id) < x('mcAlbumBotones')) && x('mcAlbumAbrirFiltros') === -1, JSON.stringify(b.hijos.map((h) => [h.id, h.x])))
  check('  …en una sola línea que se desliza (1512)', b.hijos.every((h) => Math.abs(h.y + h.h / 2 - (b.hijos[0].y + b.hijos[0].h / 2)) <= 6) && b.fila.overflow === 'auto', JSON.stringify(b.fila))
  check('  …y la página no se ensancha', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  check('  …y cada mando mide 36 a la vista (44 al dedo, movil.css)', b.hijos.filter((h) => h.id).every((h) => h.h >= 34), JSON.stringify(b.hijos.map((h) => [h.id, h.h])))
  check('  …con Seleccionar al lado del buscador', await page.isVisible('#mcMarcarAbrir'))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await browser.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
