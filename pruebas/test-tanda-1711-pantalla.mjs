// Tanda 1711 — Web: el nombre bajo la carta, Todas · Tengo · Faltan a la vista, Apilar | Separar y las regiones con sus iniciales.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + JSON.stringify(extra).slice(0, 400) : ''}`) }
const b = await chromium.launch()
const una = async (ancho) => {
  const movil = ancho < 600, ctx = await b.newContext({ viewport: { width: ancho, height: 844 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1'); await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const p = await ctx.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message)); const n = `[${ancho}]`
  await p.goto(`${BASE}/mi-coleccion?ver=album&set=sv08`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.mc-pie-carta', { timeout: 15000 }); await p.waitForTimeout(800)
  const lee = () => p.evaluate(() => ({ celdas: document.querySelectorAll('#mcAlbum .mc-celda').length, trio: [...document.querySelectorAll('#mcAlbumVer button')].map((x) => x.textContent.trim().replace(/\s+/g, ' ') + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|'), linea: document.querySelector('.mc-avance-linea b').textContent, pie: document.querySelector('.mc-pie-carta').textContent.trim().replace(/\s+/g, ' '), rareza: Boolean(document.querySelector('.mc-pie-carta .rareza-marca svg')), sobra: document.documentElement.scrollWidth > innerWidth + 1 }))
  const a = await lee(); const [todas, tengo, faltan] = a.trio.match(/\d+/g).map(Number)
  check(`${n} el trío a la vista, con sus cuentas, y Todas puesta`, /^Todas \d+\*\|Tengo \d+\|Faltan \d+$/.test(a.trio) && tengo + faltan === todas && todas === a.celdas, a)
  check(`${n} debajo de la carta, su nombre y su número con la rareza`, /^\S.*1$/.test(a.pie) && a.rareza && !a.sobra, a)
  await p.click('#mcAlbumSoloFaltan'); await p.waitForTimeout(400); const f = await lee()
  check(`${n} Faltan deja solo esas`, f.celdas === faltan && /Faltan \d+\*/.test(f.trio), f)
  await p.click('#mcAlbumTodas'); await p.click('#mcVistaVariantes [data-mitad=separar]'); await p.waitForTimeout(500); const s = await lee()
  check(`${n} Separar: más casillas, y la barra cuenta versiones`, s.celdas > a.celdas && / versiones$/.test(s.linea) && Number(s.trio.match(/\d+/)[0]) === s.celdas, s)
  await p.click('#mcVistaVariantes [data-mitad=separar]'); await p.waitForTimeout(300)
  check(`${n} tocar la mitad que ya está no hace nada`, (await lee()).celdas === s.celdas)
  await p.focus('#mcVistaVariantes'); await p.keyboard.press('Enter'); await p.waitForTimeout(400)
  check(`${n} con el teclado, alterna`, (await lee()).celdas === a.celdas)
  await p.click('.mc-pie-carta b'); await p.waitForTimeout(1200)
  check(`${n} tocar el nombre abre la carta`, await p.evaluate(() => Boolean(document.querySelector('dialog[open], .mc-editor.abierto, .mc-al-lado:not(.hidden)'))))
  await p.goto(`${BASE}/mi-coleccion?ver=pokedex`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.pdx-especie', { timeout: 15000 }); await p.waitForTimeout(600)
  await p.click('#mcPdxRegionAbrir'); await p.waitForFunction(() => [...document.querySelectorAll('#mcPdxRegionLista .pdx-iniciales')].every((i) => i.naturalWidth > 0), null, { timeout: 6000 }).catch(() => {})
  const r = await p.evaluate(() => { const h = document.getElementById('mcPdxRegionHoja').getBoundingClientRect(), bt = document.getElementById('mcPdxRegionAbrir').getBoundingClientRect(), I = [...document.querySelectorAll('#mcPdxRegionLista .pdx-iniciales')]; return { n: I.filter((i) => i.naturalWidth > 0).length, dentro: h.left >= 0 && h.right <= innerWidth + 1 && h.bottom <= innerHeight + 1, debajo: h.top >= bt.bottom } })
  check(`${n} las nueve regiones con sus iniciales, dentro de la pantalla${movil ? '' : ' y debajo del botón'}`, r.n === 9 && r.dentro && (movil || r.debajo), r)
  await p.click('[data-pdx-region="4"]'); await p.waitForTimeout(500)
  check(`${n} al elegir Teselia, el botón lleva los suyos`, await p.evaluate(() => /teselia\.webp$/.test(document.getElementById('mcPdxRegionDibujo').src) && document.getElementById('mcPdxRegionRotulo').textContent === 'Teselia'))
  check(`${n} sin errores`, !err.length, err); await ctx.close()
}
await Promise.all([una(390), una(1280)]); await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
