// 1728 en pantalla: con la carta al lado, el botón de añadir no tapa las versiones, y se marca solo la que abres.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')
// Los datos de mentira, los de la 921.
const fuente = readFileSync(new URL('./test-tanda-921.mjs', import.meta.url), 'utf8')
const datos = new Function(fuente.match(/const SETS[\s\S]*?(?=const browser)/)[0] + 'return { SETS, CARTAS, PRECIOS, COLECCION }')()
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : JSON.stringify(extra).slice(0, 300)); if (!si) mal++ }
const b = await chromium.launch()
async function abrir(opciones, ruta) {
  const c = await b.newContext({ ...opciones, locale: 'es-ES', serviceWorkers: 'block' })
  await c.addInitScript((d) => { window.__FAKE_SESSION__ = 'admin-1'; try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}
    Object.assign(window, { __FAKE_SETS__: d.SETS, __FAKE_CARTAS__: d.CARTAS, __FAKE_PRECIOS__: d.PRECIOS, __FAKE_COLECCION__: d.COLECCION, __FAKE_DESEOS__: [], __FAKE_VERSIONES__: ['Unlimited', 'Shadowless', 'Metal'].map((etiqueta, i) => ({ tcggo_id: -900 - i, market: 'WEST', card_id: 'sv8-238', set_id: 'sv8', nombre: 'La carta', etiqueta, clase: 'impresion' })), __FAKE_PERFILES__: [{ id: 'admin-1', username: 'pingu', is_admin: true }], __FAKE_IDIOMAS_SET__: { sv8: ['en', 'es'] } }) }, datos)
  await c.route(/assets\.tcgdex\.net|images\.tcggo\.com|scrydex/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="837"/>' }))
  await c.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ json: {} }))
  const p = await c.newPage(); p.err = []; p.on('pageerror', (e) => p.err.push(String(e).slice(0, 160)))
  await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2600); return p
}
const mira = (p) => p.evaluate(() => { const d = document.getElementById('mcEditor'), r = d.getBoundingClientRect(); return { abierta: d.open, modal: d.matches(':modal'), izq: Math.round(r.left), der: Math.round(innerWidth - r.right), nombre: document.getElementById('mcEdNombre')?.textContent || d.textContent.trim().slice(0, 40), elegida: document.querySelector('.mc-elegida')?.dataset.carta || document.querySelector('.mc-elegida [data-carta]')?.dataset.carta, set: Boolean(document.querySelector('#mcAlbum [data-carta]')) } })
const PC = { viewport: { width: 1500, height: 900 } }
{
  const p = await abrir(PC, '/mi-coleccion.html?ver=album&set=sv8')
  await p.locator('#mcVistaVariantes').getByText('Separar').click(); await p.waitForTimeout(1500)
  const L = p.locator('#mcAlbum [data-carta="sv8-238"]'), n = await L.count()
  ok('separadas, la carta sale una vez por versión', n >= 3, n)
  await L.nth(n - 1).click(); await p.waitForTimeout(900)
  const d = await p.evaluate(() => { const r = (id) => { const q = document.getElementById(id).getBoundingClientRect(); return [Math.round(q.top), Math.round(q.bottom)] }; const E = [...document.querySelectorAll('.mc-elegida [data-variante], .mc-elegida[data-variante]')]; return { al: document.getElementById('mcEditor').classList.contains('mc-al-lado'), v: r('mcEdVersiones'), a: r('mcEdAcciones'), marcadas: document.querySelectorAll('.mc-elegida').length, cual: E[0]?.dataset.variante } })
  ok('la ficha está al lado', d.al, d)
  ok('las versiones se ven enteras, encima del botón', d.v[1] > d.v[0] && d.a[0] >= d.v[1], d)
  const ultima = await L.nth(n - 1).getAttribute('data-variante')
  ok('solo se marca la que has abierto', d.marcadas === 1 && d.cual === ultima, [d, ultima])
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(700)
  const e = await p.evaluate(() => [...new Set([...document.querySelectorAll('.mc-elegida [data-variante], .mc-elegida[data-variante]')].map((x) => x.dataset.variante))])
  ok('con la flecha, la marca pasa a la otra versión', e.length === 1 && e[0] !== ultima, [e, ultima])
  ok('sin errores', !p.err.length, p.err)
}
await b.close(); console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
