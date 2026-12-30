// Tanda 1756 — Lo que ordenas y filtras en una expansión o un Pokémon sigue puesto en el siguiente (web y app).
import { chromium, sembrar, BASE } from './fixtures-app.mjs'
import { readFileSync } from 'node:fs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + JSON.stringify(extra).slice(0, 500) : ''}`) }
// La app: la misma regla, sin React Native.
const src = readFileSync(`${RAIZ}/app-movil/src/base/recordado.js`, 'utf8').replace(/^import .*react.*$/m, '').replace(/^import .*preferencias.*$/m, '').replace(/'\.\.\/\.\.\/\.\.\/js\//g, `'file://${RAIZ}/js/`).replace(/export function usar[\s\S]*?\n}\n/g, '')
const { losQueHay, trasTocar } = await import('data:text/javascript,' + encodeURIComponent(src))
{
  const de = (id, set, rarity, types) => ({ id, set_id: set, local_id: '1', name: id, rarity, types, variants: { normal: true } })
  const A = [de('a1', 'A', 'Common', ['Fire']), de('a2', 'A', 'Special illustration rare', ['Water'])], B = [de('b1', 'B', 'Common', ['Water'])], P = new Map([['a1', 3]])
  const rara = (await import(`file://${RAIZ}/js/rarezas-nombres.js`)).rarezaDeCarta(A[1])
  let todo = {}, f = losQueHay(todo, A, P)
  todo = trasTocar(todo, f, { ...f, rareza: rara }); f = losQueHay(todo, A, P)
  check('[app] la rareza elegida filtra', f.rareza === rara, { todo, f })
  let g = losQueHay(todo, B, P)
  check('[app] si el siguiente set no la tiene, no lo deja vacío', g.rareza === null, g)
  todo = trasTocar(todo, g, { ...g, ver: 'faltan', tipo: 'Water' })
  check('[app] y se queda esperando aunque toques otra cosa', losQueHay(todo, A, P).rareza === rara && losQueHay(todo, A, P).tipo === 'Water' && todo.ver === 'faltan', todo)
  g = losQueHay(todo, B, P)
  check('[app] «Quitar todos» lo olvida todo menos Faltan', !losQueHay(trasTocar(todo, g, { orden: 'precio', ver: 'faltan' }), A, P).rareza && trasTocar(todo, g, { orden: 'precio', ver: 'faltan' }).ver === 'faltan')
  check('[app] el precio solo cuenta cuando ya hay precios', losQueHay({ precio: '1a5' }, A, new Map()).precio === null && losQueHay({ precio: '1a5' }, A, P).precio === '1a5')
}
const b = await chromium.launch()
const una = async (ancho) => {
  const movil = ancho < 600, ctx = await b.newContext({ viewport: { width: ancho, height: 844 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block' }), n = `[${ancho}]`
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.addInitScript(() => { const C = window.__FAKE_CARTAS__; window.__FAKE_CARTAS__ = C.concat(C.filter((c, i) => i < 24 && !/ultra/i.test(c.rarity || '')).map((c, i) => ({ ...c, id: `sv07-${i + 1}`, set_id: 'sv07', local_id: String(i + 1), tcg_sets: { ...c.tcg_sets, id: 'sv07', name: 'Corona Estelar' } }))) })
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  await ctx.route(/limitlesstcg|assets\.tcgdex|images\.tcggo|images\.scrydex/, (r) => r.abort())
  const p = await ctx.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message))
  const lee = () => p.evaluate(() => ({ celdas: document.querySelectorAll('#mcAlbum .mc-celda').length, orden: document.getElementById('mcAlbumOrden').value, sel: Object.fromEntries(['mcAlbumRareza', 'mcAlbumEnergia'].map((i) => [i, [...document.getElementById(i).selectedOptions].map((o) => o.value).filter(Boolean).join()])), que: [...document.querySelectorAll('#mcAlbumVer [aria-pressed=true]')].map((x) => x.id).join(), rar: [...document.getElementById('mcAlbumRareza').options].map((o) => o.value) }))
  const ir = async (s) => { await p.goto(`${BASE}/mi-coleccion?ver=album&set=${s}`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.mc-pie-carta', { timeout: 15000 }); await p.waitForTimeout(700) }
  const elegir = (id, v) => p.evaluate(([i, x]) => document.getElementById(i).parentElement.querySelector(`[data-valor="${x}"]`).click(), [id, v])
  await ir('sv08'); const antes = await lee(); const comun = 'Común', ultra = antes.rar.find((x) => /Ultra/.test(x))
  await elegir('mcAlbumRareza', comun); await p.evaluate(() => { const o = document.getElementById('mcAlbumOrden'); o.value = 'precio'; o.dispatchEvent(new Event('change', { bubbles: true })) }); await p.click('#mcAlbumSoloFaltan'); await p.waitForTimeout(300)
  const a = await lee(); await ir('sv07'); const s = await lee()
  check(`${n} al pasar a otra expansión siguen la rareza, el orden y Faltan`, s.sel.mcAlbumRareza === comun && s.orden === 'precio' && s.que === 'mcAlbumSoloFaltan' && s.celdas > 0, { a, s })
  await p.click('#mcAlbumTodas'); await elegir('mcAlbumRareza', comun); await ir('sv08'); await elegir('mcAlbumRareza', ultra); await p.waitForTimeout(200); const u = await lee(); await ir('sv07'); const w = await lee()
  check(`${n} una rareza que ese set no tiene no lo deja vacío`, u.sel.mcAlbumRareza === ultra && !w.rar.includes(ultra) && !w.sel.mcAlbumRareza && w.celdas > 10, { u, w })
  await ir('sv08'); check(`${n} y vuelve donde sí la hay`, (await lee()).sel.mcAlbumRareza === ultra)
  await p.evaluate(() => document.getElementById('mcAlbumFiltrosLimpiar').click()); await ir('sv07'); await ir('sv08'); const z = await lee()
  check(`${n} «Limpiar» lo quita para todas, y el orden se queda`, !z.sel.mcAlbumRareza && z.celdas === antes.celdas && z.orden === 'precio', z)
  // Un Pokémon y el siguiente.
  await p.goto(`${BASE}/mi-coleccion?ver=pokedex&dex=6`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('[data-pdx-orden]', { state: 'attached', timeout: 15000 }); await p.waitForTimeout(500)
  const chip = await p.evaluate(() => { const c = document.querySelector('[data-egrupo]'); document.querySelector('[data-pdx-orden=precio]').click(); document.querySelector('[data-pdx-que=tengo]')?.click(); return c && [c.dataset.egrupo, c.dataset.evalor] }); await p.waitForTimeout(500)
  await p.goto(`${BASE}/mi-coleccion?ver=pokedex&dex=25`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('[data-pdx-orden]', { state: 'attached', timeout: 15000 }); await p.waitForTimeout(500)
  const e = await p.evaluate(() => [document.querySelector('[data-pdx-orden=precio]')?.getAttribute('aria-checked'), document.querySelector('[data-pdx-que=tengo]')?.outerHTML.match(/activa|aria-(checked|pressed)="true"/)?.[0]])
  check(`${n} en la Pokédex, el orden y «Tengo» pasan de un Pokémon a otro`, e[0] === 'true' && Boolean(e[1]), { e, chip })
  // Cartas, Guías.
  await p.goto(`${BASE}/mi-coleccion?ver=cartas`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#mcAbrirOrden', { state: 'attached' }); await p.waitForTimeout(1500)
  await p.evaluate(() => { document.getElementById('mcAbrirOrden').click(); document.querySelector('#mcHojaOrden [data-orden=nombre]').click() }); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2000)
  const c = await p.evaluate(() => { document.getElementById('mcAbrirOrden').click(); return document.querySelector('#mcHojaOrden [data-orden=nombre]').outerHTML })
  check(`${n} Cartas recuerda el orden al volver`, /aria-(checked|pressed|selected)="true"|elegid|activ/.test(c), c)
  // En el móvil las guías no llevan ese botón.
  if (!movil) {
  await p.goto(`${BASE}/aprender`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('[data-ap-orden=cortas]', { timeout: 15000 }); await p.click('[data-ap-orden=cortas]'); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForSelector('[data-ap-orden=cortas]')
  check(`${n} Guías también`, await p.getAttribute('[data-ap-orden=cortas]', 'aria-pressed') === 'true')
  }
  check(`${n} sin errores`, !err.length, err); await ctx.close()
}
await Promise.all([una(390), una(1280)]); await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
