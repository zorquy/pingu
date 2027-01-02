// Tanda 1767 — Parejas: ninguna carta se tapa sin haberse visto. Un jugador veía cartas «en negro»:
// la primera fuente de su foto daba 404, la siguiente tardaba, y a los 0,9 s se tapaba igual.
//   1. La función manda cada carta con la dirección de su foto ya comprobada (y la genérica de Scrydex no vale).
//   2. En PC y móvil, con una foto lenta, la carta está a la vista sus 0,9 s DESDE que se ve.
//   3. La segunda vez que sale no vuelve a la dirección que falló, y las parejas hechas no se repintan.
//   4. La app espera a las dos fotos antes de taparlas.
import { readFileSync } from 'node:fs'
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { instalarRetos } from './retos-falsos.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#c33"/></svg>'
const hoy = new Date().toISOString().slice(0, 10)
const carta = (n, extra = {}) => ({ id: `sv8-${n}`, market: 'WEST', set_id: 'sv8', local_id: String(n), name: `Carta ${n}`, name_es: `Carta ${n}`, name_en: `Carta ${n}`, image_path: `sv/sv8/${n}`, image_scrydex: `https://images.scrydex.com/pokemon/sv8-${n}`, image_tcggo: `https://images.tcggo.com/x/${n}.png`, tcg_sets: { name: 'Uno', tcg_online_code: null, serie_id: 'sv' }, ...extra })

console.log('── 1. La función ──')
const F = await import(`${RAIZ}/netlify/lib/fotos-reto.mjs`)
if (F.fotoQueVale) {
  const de = (si) => F.fotoQueVale(carta(7), { probar: async (u) => si(u) })
  check('la primera que contesta', /tcgdex/.test(await de(() => true)))
  check('  …si TCGdex no la tiene, la ligera antes que la original de TCGGO', /scrydex/.test(await de((u) => !/tcgdex/.test(u))))
  check('  …y TCGGO si es la única', /tcggo/.test(await de((u) => /tcggo/.test(u))))
  check('  …ninguna: null, sin inventar', (await de(() => null)) === null)
}
check('existe fotoQueVale', Boolean(F.fotoQueVale))
{
  const real = globalThis.fetch
  globalThis.fetch = async (u) => new Response(null, { status: 200, headers: { 'content-type': 'image/png', 'content-length': /9999/.test(u) ? '45551' : '41205' } })
  check('la genérica de Scrydex no es una foto', (await F.urlContesta('https://images.scrydex.com/pokemon/xy5-9999/small')) === false)
  check('  …la de verdad, sí', (await F.urlContesta('https://images.scrydex.com/pokemon/xy5-1/small')) === true)
  globalThis.fetch = real
  const P = await import(`${RAIZ}/netlify/functions/parejas.mjs`)
  const filas = [1, 2, 3, 4, 5, 6].map((n) => carta(n))
  const pedir = async (r) => ({ datos: /retos_reto_del_dia/.test(r) ? [{ datos: { card_ids: filas.map((c) => c.id) } }] : /id=in/.test(r) ? filas : [], total: 6 })
  const r = await P.elegirParejas({ dia: hoy, pedir, guardar: async () => {}, probar: async (u) => !/tcgdex/.test(u) })
  check('las seis salen con su foto comprobada, y la app la mira primero', r.cartas?.length === 6 && r.cartas.every((c) => /scrydex/.test(c.foto || '') && c.__imagen === c.foto), JSON.stringify(r.cartas?.[0]?.foto))
  const r2 = await P.elegirParejas({ dia: hoy, pedir, guardar: async () => {}, probar: async () => { throw new Error('red') } })
  check('sin poder comprobar, salen igual que antes', r2.cartas?.length === 6 && !r2.cartas[0].foto)
}

console.log('── 2 y 3. Jugar con una foto lenta ──')
const b = await chromium.launch()
await Promise.all([['PC', { width: 1280, height: 860 }, false], ['móvil', { width: 390, height: 780 }, true]].map(async ([n, viewport, movil]) => {
  const ctx = await b.newContext({ viewport, isMobile: movil, hasTouch: movil, serviceWorkers: 'block' })
  const pedidas = []
  // Ninguna está en TCGdex; la de la carta 1 llega tarde la primera vez Y la segunda (como con poca señal).
  await ctx.route(/assets\.tcgdex\.net|limitlesstcg|pokemontcg|scrydex|tcggo/, async (r) => {
    const u = r.request().url(); pedidas.push(u)
    if (/tcgdex|limitless|pokemontcg/.test(u)) return r.fulfill({ status: 404, body: '' })
    if (/x\/1\.png|sv8-1\//.test(u)) await new Promise((f) => setTimeout(f, 7500))
    return r.fulfill({ contentType: 'image/svg+xml', headers: { 'cache-control': 'public, max-age=31536000' }, body: SVG })
  })
  await instalarRetos(ctx, { parejas: { dia: hoy, numero: 1, cartas: [1, 2, 3, 4, 5, 6].map((x) => carta(x)), mesa: [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0] } })
  await ctx.addInitScript(() => { window.__FAKE_SESSION__ = 'none' })
  const page = await ctx.newPage(); const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/parejas.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#paMesa:not([aria-busy])', { timeout: 20000 })
  const jugar = (a, c) => page.evaluate(async ([a, c]) => {
    const esp = (ms) => new Promise((r) => setTimeout(r, ms)), el = (k) => document.querySelector(`[data-hueco="${k}"]`)
    const seVe = (k) => { const e = el(k), i = e.querySelector('img'); return e.classList.contains('vuelta') && i?.complete && i.naturalWidth > 0 }
    el(a).click(); while (!el(a).classList.contains('vuelta')) await esp(10)
    el(c).click(); while (!el(c).classList.contains('vuelta')) await esp(10)
    const t0 = performance.now(); let ve = null
    while (performance.now() - t0 < 9000) { if (ve == null && seVe(a) && seVe(c)) ve = performance.now() - t0; if (!el(c).classList.contains('vuelta') || el(c).classList.contains('hecha')) break; await esp(10) }
    const fin = performance.now() - t0
    return { ve: ve == null ? null : Math.round(ve), vista: ve == null ? 0 : Math.round(fin - ve), fin: Math.round(fin) }
  }, [a, c])
  const r = await jugar(0, 1)
  check(`${n}: la foto lenta se llega a ver, y a la vista 0,8 s o más`, r.ve != null && r.vista >= 800, JSON.stringify(r))
  await page.evaluate(() => { const e = document.querySelector('[data-hueco="2"]'); e.click() })
  await page.waitForSelector('[data-hueco="2"].vuelta img')
  await page.evaluate(() => document.querySelector('[data-hueco="9"]').click())
  await page.waitForSelector('[data-hueco="9"].hecha img')
  await page.evaluate(() => { document.querySelector('[data-hueco="2"] img').marca = 1 })
  const antes = pedidas.filter((u) => /tcgdex/.test(u)).length
  const r2 = await jugar(1, 3)
  check(`  ${n}: las siguientes, al momento y sus 0,9 s`, r2.ve != null && r2.ve < 150 && r2.vista >= 750, JSON.stringify(r2))
  check(`  ${n}: sin volver a la dirección que falló`, pedidas.filter((u) => /tcgdex/.test(u)).length === antes)
  check(`  ${n}: la pareja hecha no se repinta`, await page.evaluate(() => document.querySelector('[data-hueco="2"] img')?.marca === 1))
  for (const [x, y] of [[0, 11], [1, 10], [3, 8], [4, 7], [5, 6]]) { await page.evaluate((k) => document.querySelector(`[data-hueco="${k}"]`).click(), x); await page.waitForSelector(`[data-hueco="${x}"].vuelta`, { state: 'attached' }); await page.evaluate((k) => document.querySelector(`[data-hueco="${k}"]`).click(), y); await page.waitForTimeout(150) }
  await page.waitForSelector('#paFinal:not(.hidden)', { timeout: 5000 }).catch(() => {})
  check(`  ${n}: se acaba, con sus seis fotos y sin errores`, await page.evaluate(() => document.querySelectorAll('.pa-repaso img').length === 6) && !errores.length, errores.join(' | '))
  await ctx.close()
}))
await b.close()

console.log('── 4. La app ──')
const app = readFileSync(`${RAIZ}/app-movil/src/pantallas/Retos.js`, 'utf8')
check('espera a las dos fotos antes de taparlas', /await Promise\.all\(\[e\.carta, e\.otraCarta\]\.map\(\(i\) => yaBajada/.test(app) && /const yaBajada = .*Image\.prefetch/.test(app))
console.log(fails ? `\n❌ FALLAN ${fails}` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
