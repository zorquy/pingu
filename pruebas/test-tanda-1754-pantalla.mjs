// Tanda 1754 — /admin → La app, tocándolo: cifras, filtros, buscador, los testers pegados y copiados, y sin la migración.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892', FOTOS = process.env.PD_FOTOS
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok ? ' — ' + JSON.stringify(extra).slice(0, 400) : ''}`) }
const hace = (h) => new Date(Date.now() - h * 36e5).toISOString()
const P = (id, username, display_name, sistema, modelo, so, numero, h, avisos, fallos, agente = null) => ({ user_id: id, username, display_name, sistema, modelo, so, numero, ultima: hace(h), avisos, fallos, agente, tipo: 'usuario', avatar_url: null })
const HOY = [P('u1', 'marta_tcg', 'Marta Ruiz', 'android', null, null, null, 0.1, true, 0), P('u2', 'leovidal', 'Leo Vidal', 'iphone', null, null, null, 3, true, 0), P('u3', 'nere.g', 'Nerea Gil', 'android', null, null, null, 30, true, 2, 'PokeDoc app 25 · motorola moto g22 android 12'), P('u4', 'danicosta', 'Dani <b>Costa', 'android', null, null, null, 210, false, 1, 'PokeDoc app 21 · Xiaomi 23021RAA2Y android 14')]
const DESPUES = [P('u1', 'marta_tcg', 'Marta Ruiz', 'android', 'samsung SM-S911B', '15', 129, 0.1, true, 0), P('u2', 'leovidal', 'Leo Vidal', 'iphone', 'iPhone16,1', '18.6', 129, 3, true, 0), P('u3', 'nere.g', 'Nerea Gil', 'android', 'motorola moto g22', '12', 129, 30, true, 2), P('u5', 'hugomarin', 'Hugo Marín', 'android', 'Google Pixel 8a', '16', 128, 60, true, 0), HOY[3], ...Array.from({ length: 70 }, (_, i) => P(`x${i}`, `gente${i}`, `Persona ${i}`, 'android', 'samsung SM-A546B', '14', 129, 100 + i, i % 2 === 0, 0))]
const TEST = { 'marta@ejemplo.com': { user_id: 'u1', username: 'marta_tcg', display_name: 'Marta Ruiz' }, 'sara@ejemplo.com': { user_id: 's1', username: 'sara', display_name: 'Sara Molina' } }
const b = await chromium.launch(), errores = []
async function abrir(ancho, app, sin = false, tema = 'light') {
  const ctx = await b.newContext({ viewport: { width: ancho, height: 860 }, locale: 'es-ES', hasTouch: ancho < 600, deviceScaleFactor: FOTOS ? 2 : 1, permissions: ['clipboard-read', 'clipboard-write'] })
  await ctx.addInitScript((d) => { window.__FAKE_SESSION__ = 'admin-1'; try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.setItem('theme', d.tema); localStorage.setItem('pokedoc-theme', d.tema) } catch {}
    Object.assign(window, { __FAKE_APP__: d.app, __FAKE_TESTERS__: d.TEST, __SIN_1754__: d.sin }) }, { app, TEST, sin, tema })
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }))
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await p.goto(`${BASE}/admin/`, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => { const s = document.getElementById('section-la-app'); if (!s?.classList.contains('active')) document.querySelector('[data-section="la-app"]')?.click(); return document.querySelector('.qa-lista, .qa-nada code') }, null, { polling: 300 })
  await p.evaluate((t) => { document.documentElement.dataset.theme = t }, tema)
  return p
}
const cabe = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
const foto = async (p, n) => { if (FOTOS) { await p.evaluate(() => { document.querySelector('.admin-nav-item.active')?.scrollIntoView({ inline: 'center', block: 'nearest' }); scrollTo(0, 0) }); await p.screenshot({ path: `${FOTOS}/${n}.png`, fullPage: true }) } }

console.log('── Hoy, antes de la 129 ──')
let p = await abrir(1366, HOY)
let t = await p.locator('#section-la-app').innerText()
check('las cifras', /4\s*personas/.test(t) && /3\s*la han abierto/.test(t) && /3 · 1/.test(t) && /se sabrá con la 129/.test(t), t)
check('lo que se sabe de cada uno, sin inventar', /Modelo sin saber/.test(t) && /Motorola moto g22/.test(t) && /127–128/.test(t) && /128 o antes/.test(t), t)
check('un nombre con etiquetas sale escrito', /Dani <b>Costa/.test(t))
check('los fallos', /2 fallos/.test(t) && /1 fallo\b/.test(t))
check('cabe en 1366', (await cabe(p)) <= 0); await foto(p, 'pc-hoy')

console.log('── Con la 129 ──')
p = await abrir(1366, DESPUES)
t = await p.locator('#section-la-app').innerText()
check('nombres de tienda', /Samsung Galaxy S23/.test(t) && /iPhone 15 Pro/.test(t), t.slice(0, 500))
check('las viejas en ámbar', await p.locator('.qa-chapa.vieja').count() === 2 && /2\s*con una versión vieja/.test(t), t.slice(0, 300))
check('sesenta y un «Ver los 75»', await p.locator('.qa-lista li').count() === 60); await p.locator('[data-todas]').click(); check('que abre el resto', await p.locator('.qa-lista li').count() === 75)
await p.locator('[data-filtro="vieja"]').click(); check('filtro de versión vieja', await p.locator('.qa-lista li').count() === 2 && await p.locator('[data-filtro="vieja"]').getAttribute('aria-pressed') === 'true')
await p.locator('[data-filtro="todos"]').click(); await p.fill('#qaBuscar', 'pixel'); check('buscar por móvil', await p.locator('.qa-lista li').count() === 1)
await p.fill('#qaBuscar', 'zzz'); check('sin nadie, lo dice', /Nadie con ese filtro/.test(await p.locator('#qaLista').innerText())); await p.fill('#qaBuscar', '')
await p.fill('#qaCorreos', 'Marta <marta@ejemplo.com>, sara@ejemplo.com; nadie@ejemplo.com\nmarta@ejemplo.com')
await p.waitForSelector('#qaMontones h3'); t = await p.locator('#qaMontones').innerText()
check('los tres montones', /1 tiene la app/.test(t) && /1 tiene cuenta y no se le ve/.test(t) && /1 no tiene cuenta/.test(t) && /Sara Molina/.test(t) && /nadie@ejemplo/.test(t), t)
await p.locator('[data-copiar="sin"]').click(); await p.waitForTimeout(150); check('copiar sus correos', await p.evaluate(() => navigator.clipboard.readText()) === 'sara@ejemplo.com')
check('no se guardan en el navegador', !(await p.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).includes('ejemplo.com')); await foto(p, 'pc-129')
await p.fill('#qaCorreos', ''); await p.waitForFunction(() => !document.querySelector('#qaMontones').innerHTML); check('al vaciar, se quitan', true)

console.log('── En el móvil ──')
for (const [w, tema] of [[390, 'dark'], [320, 'light']]) { p = await abrir(w, DESPUES.slice(0, 8), false, tema); await p.fill('#qaCorreos', 'marta@ejemplo.com, sara@ejemplo.com, nadie@ejemplo.com'); await p.waitForSelector('#qaMontones h3'); check(`cabe en ${w}`, (await cabe(p)) <= 0, await cabe(p)); await foto(p, `mv-${w}`) }
p = await abrir(390, HOY); check('cabe en 390 con lo de hoy', (await cabe(p)) <= 0); await foto(p, 'mv-hoy')
p = await abrir(1366, [], true); check('sin la migración, dice cuál falta', /1754/.test(await p.locator('#qaLista').innerText()))
check('sin errores', !errores.length, errores)
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ 1754 pantalla: todo bien')
process.exit(fails ? 1 : 0)
