// Tanda 1546 — Ninguna fila que se desliza de lado es más alta por dentro que
// por fuera. PINGU, con captura: la fila «Más recientes · Mostrar ·
// Seleccionar» del Mercado salía cortada por la mitad. La franja de toque de
// cada botón (::after, 4 px arriba y abajo, 1038) se salía porque una regla
// del Mercado le quitaba el hueco a la fila, y el iPhone deja arrastrar en
// vertical una fila con `overflow-x: auto` aunque lleve `overflow-y: hidden`
// si lo de dentro es más alto. Se mira, en el móvil, cada vista de Mi
// colección y /cartas: toda caja que se desliza de lado tiene el alto justo.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { sembrar, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()
for (const r of ['/mi-coleccion.html?ver=mercado', '/mi-coleccion.html?ver=quiero', '/mi-coleccion.html?ver=doy', '/mi-coleccion.html?ver=cambios', '/mi-coleccion.html?ver=cartas', '/mi-coleccion.html?ver=buscar', '/mi-coleccion.html?ver=expansiones', '/cartas']) {
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  const p = await ctx.newPage()
  await p.goto(BASE + r, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(3200)
  const x = await p.evaluate(() => ({
    filas: [...document.querySelectorAll('main *')].filter((e) => {
      const c = getComputedStyle(e)
      return /auto|scroll/.test(c.overflowX) && e.scrollWidth > e.clientWidth && e.clientHeight > 0 && e.scrollHeight > e.clientHeight
    }).map((e) => `${e.id || ''}.${[...e.classList].join('.')} ${e.scrollHeight}/${e.clientHeight}`),
    mercado: document.querySelector('#mcPanelMercado .mc-mercado-mandos:not(.hidden)') ? 1 : 0,
  }))
  check(`${r}: las filas que se deslizan de lado no se mueven en vertical`, x.filas.length === 0, x.filas.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n❌ ${fails} fallo(s)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
