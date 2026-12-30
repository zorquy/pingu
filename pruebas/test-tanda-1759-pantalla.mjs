// Tanda 1759 — La Pokédex por mecánica en la web: el botón, los cuadros, una mecánica entera y la fila de un Pokémon.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'
let fails = 0
const FOTOS = process.env.FOTOS || ''
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + JSON.stringify(extra).slice(0, 500) : ''}`) }
const masCartas = () => {
  const una = (id, name, dex, foto, rel = '2021-08-27', serie = 'swsh') => ({ id, set_id: id.split('-')[0], market: 'WEST', local_id: id.split('-')[1], name, name_en: name, name_es: name, image_path: foto, rarity: 'Ultra Rare', rarity_en: 'Ultra Rare', category: 'Pokemon', dex_ids: dex, types: ['Fire'], illustrator: '5ban Graphics', variants: { holo: true }, tcg_sets: { id: id.split('-')[0], name: id.split('-')[0], serie_id: serie, release_date: rel } })
  window.__FAKE_CARTAS__.push(una('swsh3-20', 'Charizard VMAX', [6], 'swsh/swsh3/20'), una('swsh45-74', 'Charizard VMAX', [6], 'swsh/swsh4.5/74'), una('sm3-20', 'Charizard-GX', [6], 'sm/sm3/20', '2017-08-04', 'sm'), una('base1-4', 'Charizard', [6], 'base/base1/4', '1999-01-09', 'base'))
  for (let i = 1; i <= 200; i++) window.__FAKE_CARTAS__.push(una(`swsh7-${300 + i}`, 'Rayquaza VMAX', [384], 'swsh/swsh7/111'))
  window.__FAKE_COLECCION__.push({ id: 'col-vm', user_id: 'user-1', card_id: 'swsh3-20', market: 'WEST', idioma: 'es', estado: 'NM', variante: 'holo', cantidad: 2, cambio: 0 })
}
const b = await chromium.launch()
const una = async (ancho, tema) => {
  const movil = ancho < 600, ctx = await b.newContext({ viewport: { width: ancho, height: 844 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block', deviceScaleFactor: FOTOS ? 2 : 1 })
  await ctx.addInitScript((t) => { window.__TEMA__ = t }, tema); await ctx.addInitScript(sembrar, 'user-1'); await ctx.addInitScript(masCartas)
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const p = await ctx.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message)); const n = `[${ancho}]`
  const foto = async (k) => { if (!FOTOS) return; await p.waitForTimeout(1500); await p.screenshot({ path: `${FOTOS}/${ancho}-${k}.png` }) }
  const espera = (f, a) => p.waitForFunction(f, a, { timeout: 8000 }).then(() => true, () => false)
  await p.goto(`${BASE}/mi-coleccion?ver=pokedex`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.pdx-especie', { timeout: 15000 }); await foto('region')
  check(`${n} de entrada, por región, como siempre`, await p.evaluate(() => document.querySelector('[data-pdx-por=region]').getAttribute('aria-pressed') === 'true' && document.querySelectorAll('.pdx-especie').length === 151))
  await p.click('[data-pdx-por=mecanica]')
  check(`${n} por mecánica: los cuadros con lo que llevas`, await espera(() => document.querySelector('[data-mec=vmax] small')?.textContent === '1 de 202'), await p.evaluate(() => [...document.querySelectorAll('.pdx-mec')].map((x) => x.textContent.trim().replace(/\s+/g, ' '))))
  const m = await p.evaluate(() => ({ ids: [...document.querySelectorAll('.pdx-mec')].map((x) => x.dataset.mec), ruta: location.search, ancho: document.documentElement.scrollWidth <= innerWidth, buscar: document.querySelector('#mcPdxBuscar').offsetHeight, region: document.querySelector('#mcPdxRegionAbrir').offsetHeight, eras: [...document.querySelectorAll('.pdx-generacion')].map((x) => x.textContent.trim()) }))
  check(`${n} solo las mecánicas que hay, por épocas, sin región ni buscador de Pokémon`, m.ids.join() === 'ex,v,vmax,vstar,gx' && m.eras.length === 3 && !m.buscar && !m.region && m.ancho && /por=mecanica/.test(m.ruta), m)
  await foto('mecanicas')
  await p.click('[data-mec=vmax]'); await p.waitForSelector('.pdx-carta')
  const v = await p.evaluate(() => ({ n: document.querySelectorAll('.pdx-carta').length, t: document.querySelector('.pdx-cabecera').textContent.replace(/\s+/g, ' '), miga: document.querySelector('#pdxVolver').textContent, ruta: location.search, mas: document.querySelector('#pdxMas')?.textContent, modo: document.querySelector('#mcPdxModo').offsetHeight }))
  check(`${n} VMAX: las de todos los Pokémon, de 150 en 150`, v.n === 150 && /VMAX/.test(v.t) && /tienes 1 de 202/.test(v.t) && v.miga === 'Mecánicas' && /mec=vmax/.test(v.ruta) && /quedan 52/.test(v.mas) && !v.modo, v)
  await foto('vmax')
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight))
  check(`${n} al bajar, salen las que quedan solas`, await espera(() => document.querySelectorAll('.pdx-carta').length === 202 && !document.querySelector('#pdxMas')))
  await p.evaluate(() => scrollTo(0, 0)); await p.goBack()
  check(`${n} atrás vuelve a las mecánicas`, await espera(() => document.querySelectorAll('.pdx-mec').length === 5))
  await p.goBack()
  check(`${n} y otra vez atrás, a las regiones`, await espera(() => document.querySelectorAll('.pdx-especie').length === 151 && document.querySelector('[data-pdx-por=region]').getAttribute('aria-pressed') === 'true'))
  await p.click('[data-dex="6"]'); await p.waitForSelector('.pdx-mecs')
  const c = await p.evaluate(() => ({ fila: [...document.querySelectorAll('.pdx-mecs button')].map((x) => x.textContent.trim()).join('|'), n: document.querySelectorAll('.pdx-carta').length }))
  check(`${n} Charizard: su fila, solo con las que tiene`, c.fila === 'Todas|ex 1|VMAX 2|GX 1' && c.n === 5, c); await foto('charizard')
  await p.click('[data-pdx-mec=vmax]')
  check(`${n} tocar VMAX deja solo sus VMAX`, await espera(() => document.querySelectorAll('.pdx-carta').length === 2 && /tienes 1 de 2 · 2 de 5 con los filtros/.test(document.querySelector('.pdx-cabecera').textContent.replace(/\s+/g, ' '))), await p.evaluate(() => document.querySelector('.pdx-cabecera').textContent)); await foto('charizard-vmax')
  await p.click('#pdxVolver'); await p.waitForSelector('.pdx-especie'); await p.click('[data-dex="25"]').catch(() => {}); await p.waitForTimeout(500)
  check(`${n} en un Pokémon sin VMAX, el filtro no lo deja vacío`, await p.evaluate(() => !document.querySelector('.pdx-mecs [aria-pressed=true]') || document.querySelector('.pdx-mecs [aria-pressed=true]').dataset.pdxMec === ''))
  await p.goto(`${BASE}/mi-coleccion?ver=pokedex&por=mecanica&mec=gx`, { waitUntil: 'domcontentloaded' })
  check(`${n} un enlace abre su mecánica`, await espera(() => document.querySelectorAll('.pdx-carta').length === 1 && /GX/.test(document.querySelector('.pdx-cabecera h3').textContent)))
  await p.goto(`${BASE}/mi-coleccion?ver=pokedex&por=mecanica`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.pdx-mec')
  check(`${n} sin errores`, !err.length, err); await ctx.close()
}
await Promise.all([una(390, 'dark'), una(1280, 'light')]); await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
