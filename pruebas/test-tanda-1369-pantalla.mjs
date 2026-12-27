// Tanda 1369 — Una fila, como Dex (PINGU: «lo hace todo en una fila…
// nosotros usamos demasiadas filas… una barra de búsqueda más pequeñita y que
// no se expanda»). En una expansión, en un Pokémon y en Buscar:
//   · buscador y mandos en UNA fila, que cabe entera en un iPhone (nada se
//     sale por la derecha) y en el PC;
//   · el catálogo, una bandera con flecha (el select a la vista, `data-cat`);
//   · Todas/Tengo/Faltan y el orden ya no están en la barra: son Mostrar y
//     Ordenar, los dos primeros grupos de la hoja de Filtros, y funcionan;
//   · Filtros se pinta en color (`.mc-filtros-puestos`) con algo puesto.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()
async function abrir(movil, ruta) {
  const ctx = await b.newContext({ viewport: movil ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|r2\.limitlesstcg|raw\.githubusercontent|cdn\.jsdelivr|\/sprite\//, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#5b8fd1"/></svg>' }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  return { ctx, page, errores }
}
// Lo visible de la fila: todo a la misma altura y dentro de la pantalla.
const medirFila = (page, sel) => page.evaluate((sel) => {
  const fila = document.querySelector(sel)
  if (!fila) return null
  const vis = [...fila.querySelectorAll('.mc-buscador, .mc-mandos > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden' })
  const rs = vis.map((e) => e.getBoundingClientRect())
  const busc = fila.querySelector('.mc-buscador').getBoundingClientRect()
  return {
    n: vis.length,
    centros: rs.map((r) => Math.round(r.top + r.height / 2)),
    derecha: Math.max(...rs.map((r) => r.right)),
    ancho: document.documentElement.clientWidth,
    buscador: Math.round(busc.width),
    ids: vis.map((e) => e.id || String(e.className).split(' ')[0]),
  }
}, sel)
const unaFila = (m) => m && Math.max(...m.centros) - Math.min(...m.centros) <= 4
// Con los botones de Dex (1513) el buscador va en su fila, encima, y los
// mandos en la de debajo: una fila es la de los mandos.
// Desde la 1523 cada mando lleva su palabra y en el móvil la fila SE DESLIZA
// (como en Dex): pasarse del ancho vale si se desliza y la página no crece.
const desliza = (page) => page.evaluate(() => [...document.querySelectorAll('.mc-mandos')].filter((f) => f.offsetParent && f.scrollWidth > f.clientWidth + 1).every((f) => /auto|scroll/.test(getComputedStyle(f).overflowX)))
const filaDeMandos = (m) => m && m.ids[0] === 'mc-buscador' && m.centros[0] < m.centros[1] && unaFila({ centros: m.centros.slice(1) })

for (const movil of [true, false]) {
  const quien = movil ? 'móvil' : 'PC'
  // ── Una expansión ──
  {
    const { ctx, page, errores } = await abrir(movil, '/mi-coleccion?ver=album&set=sv08&catalogo=WEST')
    await page.waitForSelector('#mcAlbumBuscar', { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(1500)
    // Desde la 1512 (los botones de Dex) el buscador va en su fila con
    // Seleccionar (en el PC, en la línea del nombre) y los mandos en la fila de
    // abajo, que se desliza: lo que mide aquí es que esa fila sea UNA línea y
    // que la página no se ensanche.
    const m = await page.evaluate(() => {
      const fila = document.getElementById('mcAlbumFiltros')
      const vis = [...fila.querySelectorAll(':scope > *, :scope > .mc-botones-filtro > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 })
      const rs = vis.map((e) => e.getBoundingClientRect())
      const busc = document.getElementById('mcAlbumBuscar').closest('.mc-buscador').getBoundingClientRect()
      const sel = document.getElementById('mcMarcarAbrir').getBoundingClientRect()
      return { centros: rs.map((r) => Math.round(r.top + r.height / 2)), ancho: document.documentElement.clientWidth, pagina: document.documentElement.scrollWidth, buscador: Math.round(busc.width), selDy: Math.abs(sel.top + sel.height / 2 - (busc.top + busc.height / 2)), ids: vis.map((e) => e.id || e.dataset.boton || '') }
    })
    check(`${quien} · expansión: los mandos en una fila (1512)`, unaFila(m), JSON.stringify(m))
    check(`${quien} · expansión: la página no se ensancha`, m.pagina <= m.ancho + 1, JSON.stringify(m))
    check(`${quien} · expansión: el buscador se puede usar (≥ 96) y Seleccionar va a su lado (1512)`, m.buscador >= 96 && m.selDy <= 4, JSON.stringify(m))
    check(`${quien} · expansión: Ordenar a la vista, y sin rueda (1523)`, !m.ids.includes('mcAlbumAbrirFiltros') && m.ids.includes('orden'), m.ids)
    check(`${quien} · expansión: ni Todas/Tengo/Faltan ni el orden en la barra`, (await page.$$('#mcAlbumQue, #mcAlbumAbrirOrden, #mcAlbumHojaOrden')).length === 0)
    await page.evaluate(() => { const d = document.getElementById('mcAlbumPanelFiltros'); if (!d.open) d.showModal() })
    await page.waitForTimeout(600)
    const titulos = await page.$$eval('#mcAlbumPanelFiltros .mc-panel-cuerpo > .mc-grupo-filtro:not(.hidden) > h3', (hs) => hs.slice(0, 2).map((h) => h.textContent.trim()))
    check(`${quien} · expansión: la hoja empieza por Mostrar y Ordenar`, titulos[0] === 'Mostrar' && titulos[1] === 'Ordenar', titulos)
    const contar = () => page.$$eval('#mcAlbum a[data-carta]', (a) => a.length).catch(() => -1)
    const antes = await contar()
    await page.evaluate(() => document.getElementById('mcAlbumSoloFaltan').click())
    await page.waitForTimeout(500)
    const despues = await contar()
    check(`${quien} · expansión: «Las que me faltan» filtra`, despues >= 0 && despues < antes, `${antes} → ${despues}`)
    // Tengo y Faltan están a la vista desde la 1711: en Mostrar queda «Para cambio», que es lo que cuenta.
    await page.evaluate(() => document.getElementById('mcAlbumCambio').click()); await page.waitForTimeout(400)
    check(`${quien} · expansión: Mostrar se pinta en color y cuenta 1 (sin rueda desde la 1523)`, await page.$eval('#mcAlbumBotones [data-boton="mostrar"]', (e) => e.classList.contains('mc-boton-puesto') && e.querySelector('.mc-boton-cuenta').textContent.trim() === '1'))
    await page.click('#mcAlbumGrupoOrden [data-valor="nombre"]')
    await page.waitForTimeout(300)
    check(`${quien} · expansión: Ordenar se elige en la hoja`, (await page.$eval('#mcAlbumOrden', (s) => s.value)) === 'nombre')
    check(`${quien} · expansión: sin errores`, errores.length === 0, errores.join(' | '))
    await ctx.close()
  }
  // ── Un Pokémon ──
  {
    const { ctx, page, errores } = await abrir(movil, '/mi-coleccion?ver=pokedex&dex=6')
    await page.waitForSelector('#pdxEspecieBuscar', { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(1500)
    const m = await medirFila(page, '#mcPokedexPanel .mc-una-fila')
    check(`${quien} · un Pokémon: el buscador encima y los mandos en una fila que cabe o se desliza (1513, 1523)`, filaDeMandos(m) && (m.derecha <= m.ancho + 1 || (await desliza(page))) && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)), JSON.stringify(m))
    const cat = await page.$eval('#mcPokedexPanel .mc-una-fila select.mc-mercado', (s) => ({ cat: s.dataset.cat, ancho: s.nextElementSibling?.classList.contains('seg') ? s.nextElementSibling.getBoundingClientRect().width : 0 })).catch(() => null)
    check(`${quien} · un Pokémon: el catálogo a la vista (el slide de banderas desde la 1381)`, cat && cat.cat === 'occ' && cat.ancho > 40, JSON.stringify(cat))
    check(`${quien} · un Pokémon: Todas/Tengo/Faltan fuera de la barra`, (await page.$$('#pdxQue')).length === 0)
    await page.evaluate(() => { const d = document.getElementById('mcPdxPanelFiltros'); if (!d.open) d.showModal() })
    await page.waitForTimeout(600)
    const primero = await page.$eval('#mcPdxGrupos > .mc-grupo-filtro > h3', (h) => h.textContent.trim()).catch(() => '')
    check(`${quien} · un Pokémon: la hoja empieza por Mostrar`, primero === 'Mostrar', primero)
    await page.click('#mcPdxGrupos [data-pdx-que="tengo"]')
    await page.waitForTimeout(500)
    check(`${quien} · un Pokémon: «Las que tengo» se queda puesto y Mostrar en color`, (await page.$eval('#mcPdxGrupos [data-pdx-que="tengo"]', (e) => e.getAttribute('aria-checked'))) === 'true' && (await page.$eval('#pdxEspecieBotones [data-boton="mostrar"]', (e) => e.classList.contains('mc-boton-puesto'))))
    check(`${quien} · un Pokémon: sin errores`, errores.length === 0, errores.join(' | '))
    await ctx.close()
  }
  // ── Buscar ──
  {
    const { ctx, page, errores } = await abrir(movil, '/mi-coleccion?ver=buscar&q=charizard')
    await page.waitForSelector('#mcBuscarTodo', { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(2000)
    const m = await medirFila(page, '#mcBuscarBarra')
    check(`${quien} · Buscar: el buscador encima y los mandos en una fila que cabe o se desliza (1513, 1523)`, filaDeMandos(m) && (m.derecha <= m.ancho + 1 || (await desliza(page))) && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)), JSON.stringify(m))
    check(`${quien} · Buscar: el orden ya no está en la barra`, (await page.$$('#mcBuscarAbrirOrden, #mcBuscarHojaOrden')).length === 0)
    await page.evaluate(() => { const d = document.getElementById('mcBuscarPanelFiltros'); if (!d.open) d.showModal() })
    await page.waitForTimeout(600)
    // Desde la 1521, el Ordenar de Buscar es el de Dex: el orden puesto y el
    // sentido en palabras, que se cambia aparte.
    const chips = await page.$$eval('#mcBuscarOrdenChips [data-bus-orden]', (bs) => bs.map((x) => ({ id: x.dataset.busOrden, puesto: x.getAttribute('aria-checked') })))
    const sentidos = await page.$$eval('#mcBuscarOrdenChips [data-bus-sentido]', (bs) => bs.map((x) => ({ id: x.dataset.busSentido, puesto: x.getAttribute('aria-checked') })))
    check(`${quien} · Buscar: Ordenar en la hoja, con el puesto y su sentido`, chips.length >= 3 && chips.some((c) => c.puesto === 'true') && sentidos.length === 2 && sentidos[0].puesto === 'true', JSON.stringify({ chips, sentidos }))
    if (sentidos.length === 2) {
      await page.click(`#mcBuscarOrdenChips [data-bus-sentido="${sentidos[1].id}"]`)
      await page.waitForTimeout(400)
      check(`${quien} · Buscar: el otro sentido se queda puesto`, (await page.getAttribute(`#mcBuscarOrdenChips [data-bus-sentido="${sentidos[1].id}"]`, 'aria-checked')) === 'true')
    }
    check(`${quien} · Buscar: sin errores`, errores.length === 0, errores.join(' | '))
    await ctx.close()
  }
}
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(N)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
