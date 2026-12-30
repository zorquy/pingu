import { chromium, sembrar, BASE } from './fixtures-app.mjs'
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }); await ctx.addInitScript(sembrar, 'user-1'); await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto(BASE + '/mi-coleccion?ver=album'); await p.waitForTimeout(3000)
const sets = await p.$$eval('[data-set]', (x) => [...new Set(x.map((e) => e.dataset.set))].slice(0, 12)); console.log(sets)
for (const s of sets.slice(0, 6)) { await p.goto(`${BASE}/mi-coleccion?ver=album&set=${s}`); await p.waitForTimeout(1800); console.log(s, await p.evaluate(() => [document.querySelectorAll('#mcAlbum .mc-celda').length, ...['mcAlbumRareza', 'mcAlbumEnergia', 'mcAlbumVersion'].map((i) => [...document.getElementById(i).options].map((o) => o.value).join('/')), document.getElementById('mcAlbumVer').textContent.replace(/\s+/g, ' ')])) }
await b.close()
