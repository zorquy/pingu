// Tanda 1760 — Los cameos en la web: «También salen» en la carta (página, pop-up y Mi colección) y la pestaña de un Pokémon.
import { readFileSync } from 'node:fs'
import { chromium, sembrar, BASE } from './fixtures-app.mjs'
let fails = 0
const FOTOS = process.env.FOTOS || ''
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + JSON.stringify(extra).slice(0, 500) : ''}`) }
const D = JSON.parse(readFileSync(new URL('./datos/cameos-1760.json', import.meta.url)))
const meter = (D) => {
  const hay = new Set(window.__FAKE_CARTAS__.map((c) => c.id)), sets = new Set(window.__FAKE_SETS__.map((s) => s.id))
  for (const c of D.cartas) { if (!hay.has(c.id)) window.__FAKE_CARTAS__.push(c); if (!sets.has(c.set_id)) { sets.add(c.set_id); window.__FAKE_SETS__.push({ id: c.set_id, market: 'WEST', name: c.set_id, name_en: c.set_id, serie_id: 'sv', serie_name_en: 'Scarlet & Violet', release_date: '2024-05-24' }) } }
  window.__FAKE_CAMEOS__ = D.cameos
  window.__FAKE_COLECCION__.push({ id: 'col-cam', user_id: 'user-1', card_id: 'sv04.5-007', market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1, cambio: 0 })
}
const b = await chromium.launch()
const una = async (ancho, tema) => {
  const movil = ancho < 600, ctx = await b.newContext({ viewport: { width: ancho, height: 844 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block', deviceScaleFactor: FOTOS ? 2 : 1 })
  await ctx.addInitScript((t) => { window.__TEMA__ = t }, tema); await ctx.addInitScript(sembrar, 'user-1'); await ctx.addInitScript(meter, D)
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const p = await ctx.newPage(), err = []; p.on('pageerror', (e) => { if (!/Transition was aborted/.test(e.message)) err.push(e.message) }); const n = `[${ancho}]`
  const foto = async (k, sel) => { if (!FOTOS) return; if (sel) await p.locator(sel).scrollIntoViewIfNeeded(); await p.waitForTimeout(1500); await p.screenshot({ path: `${FOTOS}/${ancho}-${k}.png` }) }
  const espera = (f, a) => p.waitForFunction(f, a, { timeout: 8000 }).then(() => true, () => false)
  const salen = (caja) => p.evaluate((c) => [...document.querySelectorAll(`${c} .cameo`)].map((x) => x.textContent.trim()).join('|'), caja)
  const BUENOS = 'Psyduck|Bellsprout|Ditto|Snorlax|Blissey'
  await p.goto(`${BASE}/carta?id=sv06-187`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#cartaCameos .cameo', { timeout: 15000 }).catch(() => {})
  check(`${n} /carta: «También salen», por orden`, (await salen('#cartaCameos')) === BUENOS, await salen('#cartaCameos'))
  check(`${n} se tocan bien (44 px) y no se salen`, await p.evaluate(() => [...document.querySelectorAll('.cameo')].every((x) => x.getBoundingClientRect().height >= 44) && document.documentElement.scrollWidth <= innerWidth))
  await foto('carta', '#cartaCameos')
  const ir = await p.getAttribute('#cartaCameos .cameo', 'href')
  check(`${n} llevan a los cameos de ese Pokémon`, ir === '/mi-coleccion?ver=pokedex&dex=54&cameos=1', ir)
  // Tocarlo, y no solo leer su dirección: en /cartas no hay Pokédex y el enlace se quedaba en las expansiones (1761).
  await p.locator('#cartaCameos .cameo', { hasText: 'Snorlax' }).click()
  check(`${n} y al tocarlo salen sus cameos`, await espera(() => /Snorlax/.test(document.querySelector('.pdx-cabecera h3')?.textContent || '') && document.querySelector('[data-pdx-cameos="1"]')?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('.pdx-carta').length > 0), p.url())
  await p.goto(`${BASE}/foro`, { waitUntil: 'load' }); await p.waitForTimeout(600)
  await p.evaluate(() => import('/js/ficha-rapida.js').then((m) => m.abrirCartaDeEnlace('/carta?id=sv06-187')))
  check(`${n} en el pop-up de toda la web, también`, await espera((x) => [...document.querySelectorAll('#fichaRapida #cmCameos .cameo')].map((y) => y.textContent.trim()).join('|') === x, BUENOS)); await foto('rapida', '#cmCameos')
  await p.goto(`${BASE}/mi-coleccion?ver=pokedex&dex=6`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('[data-pdx-cameos]', { timeout: 15000 })
  const a = await p.evaluate(() => ({ t: document.querySelector('.pdx-cameos').textContent.replace(/\s+/g, ' ').trim(), n: document.querySelectorAll('.pdx-carta').length, c: document.querySelector('.pdx-cabecera').textContent }))
  check(`${n} Charizard: sus cartas de entrada, y los cameos sin contar`, /Sus cartas \d+ ?Cameos 16/.test(a.t) && !/de 1[6-9]/.test(a.c), a); await foto('charizard')
  await p.click('[data-pdx-cameos="1"]')
  const c = await p.evaluate(() => ({ n: document.querySelectorAll('.pdx-carta').length, ruta: location.search, mecs: !!document.querySelector('.pdx-mecs'), cab: document.querySelector('.pdx-cabecera').textContent.replace(/\s+/g, ' '), ancho: document.documentElement.scrollWidth <= innerWidth, foco: document.activeElement.dataset.pdxCameos }))
  check(`${n} Cameos: las 16 de otros, con la que tienes`, c.n === 16 && /cameos=1/.test(c.ruta) && !c.mecs && /tienes 1 de 16/.test(c.cab) && c.ancho && c.foco === '1', c); await foto('cameos')
  await p.reload({ waitUntil: 'domcontentloaded' })
  check(`${n} el enlace abre directamente los cameos`, await espera(() => document.querySelector('[data-pdx-cameos="1"]')?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('.pdx-carta').length === 16))
  await p.click('.pdx-carta')
  check(`${n} una carta de los cameos se abre, y dice quién sale`, await espera(() => /Charizard/.test(document.querySelector('#mcEdCameos:not(.hidden)')?.textContent || '')), await p.evaluate(() => document.querySelector('#mcEdCameos')?.outerHTML)); await foto('popup', '#mcEdCameos')
  await p.goto(`${BASE}/mi-coleccion?ver=pokedex&dex=150&cameos=1`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.pdx-cabecera', { timeout: 15000 })
  check(`${n} un Pokémon sin cameos no enseña la pestaña`, await p.evaluate(() => !document.querySelector('[data-pdx-cameos]')))
  check(`${n} sin errores`, !err.length, err); await ctx.close()
}
await Promise.all([una(390, 'dark'), una(1280, 'light')]); await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
