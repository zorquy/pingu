// 1687 en pantalla: la carta al lado en un ordenador grande, y el pop-up en los demás.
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
    Object.assign(window, { __FAKE_SETS__: d.SETS, __FAKE_CARTAS__: d.CARTAS, __FAKE_PRECIOS__: d.PRECIOS, __FAKE_COLECCION__: d.COLECCION, __FAKE_DESEOS__: [], __FAKE_PERFILES__: [{ id: 'admin-1', username: 'pingu', is_admin: true }], __FAKE_IDIOMAS_SET__: { sv8: ['en', 'es'] } }) }, datos)
  await c.route(/assets\.tcgdex\.net|images\.tcggo\.com|scrydex/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="837"/>' }))
  await c.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ json: {} }))
  const p = await c.newPage(); p.err = []; p.on('pageerror', (e) => p.err.push(String(e).slice(0, 160)))
  await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2600); return p
}
const mira = (p) => p.evaluate(() => { const d = document.getElementById('mcEditor'), r = d.getBoundingClientRect(); return { abierta: d.open, modal: d.matches(':modal'), izq: Math.round(r.left), der: Math.round(innerWidth - r.right), nombre: document.getElementById('mcEdNombre')?.textContent || d.textContent.trim().slice(0, 40), elegida: document.querySelector('.mc-elegida')?.dataset.carta || document.querySelector('.mc-elegida [data-carta]')?.dataset.carta, set: Boolean(document.querySelector('#mcAlbum [data-carta]')) } })
const SET = '/mi-coleccion.html?ver=album&set=sv8', PC = { viewport: { width: 1500, height: 900 } }
await Promise.all([(async () => {
  const p = await abrir(PC, SET)
  await p.locator('#mcAlbum [data-carta="sv8-238"]').first().click(); await p.waitForTimeout(700)
  let d = await mira(p); ok('en un PC grande la ficha va a la derecha y no tapa', d.abierta && !d.modal && d.izq > 700 && d.der < 60, d)
  await p.locator('#mcAlbum [data-carta="sv8-240"]').first().click(); await p.waitForTimeout(600)
  const d2 = await mira(p); ok('tocar otra la cambia', d2.abierta && d2.nombre !== d.nombre, [d, d2])
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600)
  const d3 = await mira(p); ok('la flecha pasa a la siguiente', d3.nombre !== d2.nombre, [d2, d3])
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  d = await mira(p); ok('Escape cierra la carta y te deja en la expansión', !d.abierta && d.set, d)
  ok('sin errores', !p.err.length, p.err)
})(), (async () => {
  const p = await abrir({ ...devices['iPhone 13'] }, SET)
  await p.locator('#mcAlbum [data-carta="sv8-238"]').first().tap(); await p.waitForTimeout(900)
  const d = await mira(p); ok('en el móvil, la hoja de siempre', d.abierta && d.modal, d)
  ok('en el móvil no sale el botón de escanear con el móvil', !(await p.$('#mcEscanerMovil')))
})(), (async () => {
  const p = await abrir(PC, '/mi-coleccion.html')
  const boton = await p.waitForSelector('#mcEscanerMovil', { timeout: 15000 }).catch(() => null)
  ok('en el Panel del equipo está «Escanear con el móvil»', boton); if (!boton) return
  await boton.click(); await p.waitForSelector('.em-caja[open] .em-qr svg', { timeout: 5000 }).catch(() => {})
  const d = await p.evaluate(() => { const c = document.querySelector('.em-caja'), r = c?.getBoundingClientRect(); return r && { centro: Math.abs(r.left - (innerWidth - r.right)) < 20, qr: Boolean(c.querySelector('.em-qr svg')), pie: c.querySelector('[data-pie]').hidden } })
  ok('sale el QR, en medio y sin pie vacío', d?.centro && d.qr && d.pie, d)
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok('Escape lo cierra del todo', !(await p.$('.em-caja'))); ok('sin errores en el Panel', !p.err.length, p.err)
})()])
await b.close(); console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
