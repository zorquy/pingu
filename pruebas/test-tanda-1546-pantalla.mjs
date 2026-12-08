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
// 1547: con el Mercado en cuatro cifras, las cuatro pestañas caben enteras
// (sin iconos ni la cuenta del Mercado en el móvil): Cruces no queda fuera.
for (const ancho of [390, 375]) {
  for (const vista of ['mercado', 'cambios']) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: ancho, height: 844 }, locale: 'es-ES', serviceWorkers: 'block' })
    await ctx.addInitScript(sembrar, 'user-1')
    const p = await ctx.newPage()
    await p.goto(`${BASE}/mi-coleccion.html?ver=${vista}`, { waitUntil: 'domcontentloaded' })
    await p.waitForTimeout(3200)
    const x = await p.evaluate(() => {
      const v = { mercado: '1.116', quiero: '231', doy: '26', cruces: '11' }
      document.querySelectorAll('[data-deseos-n]').forEach((n) => { n.textContent = v[n.dataset.deseosN] ?? n.textContent; n.classList.remove('cero') })
      const s = [...document.querySelectorAll('.mc-deseos-cabeza .mc-deseos-seg')].find((e) => e.offsetWidth)
      s.scrollLeft = 0
      const rs = s.getBoundingClientRect()
      return { cabe: s.scrollWidth <= s.clientWidth + 1, fuera: [...s.querySelectorAll('[data-deseos-vista]')].filter((b) => { const r = b.getBoundingClientRect(); return r.right > rs.right + 1 || r.left < rs.left - 1 }).map((b) => b.dataset.deseosVista) }
    })
    check(`${ancho} px, ${vista}: Mercado, Quiero, Doy y Cruces se ven enteras`, x.cabe && x.fuera.length === 0, JSON.stringify(x))
    await ctx.close()
  }
}
await b.close()
console.log(fails ? `\n❌ ${fails} fallo(s)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
