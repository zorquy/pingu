// Tanda 1511 — Los «⋯» de las filas de /torneos se ven (PINGU, con captura:
// «cuando le doy a los 3 puntitos se abre como un desplegable hacia arriba,
// pero no se ve, se queda por debajo»):
//   · la tarjeta `.tf` recortaba (overflow: hidden) y el menú salía cortado;
//   · el menú va hacia abajo, y solo sube si abajo no cabe;
//   · se ve ENTERO: ni la tarjeta, ni la de al lado, ni la barra de filtros
//     lo tapan (se mira qué hay encima de cada esquina);
//   · abrir uno cierra el otro, tocar fuera lo cierra, Borrar (dos toques)
//     no lo cierra al primero, Duplicar sí, y Esc también (el foco vuelve);
//   · en claro y en oscuro.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

const t = (i, dia) => ({ id: `t-${i}`, slug: `copa-${i}`, name: `Copa RyuCards x PokeDoc ${i}`, status: 'finished', format: 'standard', admin_id: 'user-1', start_at: `2026-09-${String(dia).padStart(2, '0')}T16:00:00Z`, max_players: 32, swiss_rounds: 3, top_cut_size: 0, swiss_bo: 1, top_cut_bo: 3, round_time_minutes: 25, checkin_minutes: 10, decklist_visibility: 'nunca', modalidad: 'online' })
const TORNEOS = [30, 26, 23, 19, 16, 12, 9, 5, 2].map((d, i) => t(i + 1, d))

// ¿Se ve el menú abierto entero? Mira qué elemento hay encima de sus cuatro
// esquinas (un poco hacia dentro) y de su centro.
const comoSeVe = (page) => page.evaluate(() => {
  const d = document.querySelector('details.torneo-tarjeta-mas[open]')
  const m = d?.querySelector('.torneo-mas-menu')
  if (!m) return null
  const r = m.getBoundingClientRect()
  const p = [[r.left + 6, r.top + 6], [r.right - 6, r.top + 6], [r.left + 6, r.bottom - 6], [r.right - 6, r.bottom - 6], [r.left + r.width / 2, r.top + r.height / 2]]
  const tapan = p.map(([x, y]) => document.elementFromPoint(x, y)).filter((e) => !e || !m.contains(e)).map((e) => e ? `${e.tagName}.${[...e.classList].join('.')}` : 'fuera')
  const s = d.querySelector('summary').getBoundingClientRect()
  return { tapan, abajo: r.top >= s.bottom, arriba: d.classList.contains('arriba'), dentro: r.top >= 0 && r.bottom <= innerHeight }
})

const browser = await chromium.launch()
for (const tema of ['dark', 'light']) {
  console.log(`\n── PC, tema ${tema} ──`)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'es-ES', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.addInitScript((s) => {
    window.__FAKE_SESSION__ = 'user-1'
    window.__FAKE_TORNEOS__ = s.torneos
    try { localStorage.setItem('pokedoc-theme', s.tema) } catch {}
  }, { torneos: TORNEOS, tema })
  await page.goto(`${BASE}/torneos#terminados`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('details.torneo-tarjeta-mas summary', { timeout: 8000 })
  await page.waitForTimeout(600)
  check('las filas de los terminados llevan «⋯»', (await page.locator('details.torneo-tarjeta-mas').count()) === TORNEOS.length)

  // La primera fila, arriba del todo, bajo la barra de filtros.
  await page.evaluate(() => window.scrollTo(0, 0))
  const primero = page.locator('details.torneo-tarjeta-mas summary').first()
  await primero.click()
  await page.waitForTimeout(200)
  let v = await comoSeVe(page)
  check('la primera: el menú se abre hacia abajo', v?.abajo && !v.arriba, JSON.stringify(v))
  check('…y se ve entero (nada lo tapa: ni su tarjeta ni la de debajo)', v && !v.tapan.length, JSON.stringify(v?.tapan))
  check('…con Duplicar y Borrar a la vista', await page.locator('details.torneo-tarjeta-mas[open] [data-duplicar]').isVisible() && await page.locator('details.torneo-tarjeta-mas[open] [data-borrar]').isVisible())
  if (tema === 'dark') await page.screenshot({ path: '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/caps-tandas/1511-primera.png' }).catch(() => {})

  // Borrar: el primer toque pide confirmar y el menú sigue abierto.
  await page.locator('details.torneo-tarjeta-mas[open] [data-borrar]').click()
  await page.waitForTimeout(200)
  check('Borrar, primer toque: el menú sigue abierto para confirmar', (await page.locator('details.torneo-tarjeta-mas[open]').count()) === 1)

  // Tocar fuera lo cierra.
  await page.mouse.click(640, 140)
  await page.waitForTimeout(150)
  check('tocar fuera lo cierra', (await page.locator('details.torneo-tarjeta-mas[open]').count()) === 0)

  // Abrir dos: queda uno.
  await page.locator('details.torneo-tarjeta-mas summary').nth(0).click()
  await page.locator('details.torneo-tarjeta-mas summary').nth(3).click()
  await page.waitForTimeout(150)
  check('abrir otro cierra el primero', (await page.locator('details.torneo-tarjeta-mas[open]').count()) === 1)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(100)
  check('Esc lo cierra y el foco vuelve al «⋯»', (await page.locator('details.torneo-tarjeta-mas[open]').count()) === 0 && await page.evaluate(() => document.activeElement?.matches('details.torneo-tarjeta-mas > summary')))
  await page.mouse.click(640, 140)

  // Una fila pegada al borde de abajo de la pantalla: sube.
  const n = await page.locator('details.torneo-tarjeta-mas').count()
  const abajo = page.locator('details.torneo-tarjeta-mas summary').nth(n - 1)
  await page.evaluate(() => {
    const ul = [...document.querySelectorAll('details.torneo-tarjeta-mas summary')].at(-1)
    const r = ul.getBoundingClientRect()
    window.scrollBy(0, r.bottom - innerHeight + 30)
  })
  await page.waitForTimeout(200)
  await abajo.click()
  await page.waitForTimeout(200)
  v = await comoSeVe(page)
  check('pegada abajo: el menú sube', v?.arriba && !v.abajo, JSON.stringify(v))
  check('…y se ve entero, dentro de la pantalla', v && !v.tapan.length && v.dentro, JSON.stringify(v))
  if (tema === 'light') await page.screenshot({ path: '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/caps-tandas/1511-abajo-claro.png' }).catch(() => {})

  // Duplicar lo cierra (y abre el creador).
  await page.locator('details.torneo-tarjeta-mas[open] [data-duplicar]').click()
  await page.waitForTimeout(600)
  check('Duplicar cierra el menú', (await page.locator('details.torneo-tarjeta-mas[open]').count()) === 0)
  check('sin errores', !errores.length, errores[0])
  await ctx.close()
}
await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
