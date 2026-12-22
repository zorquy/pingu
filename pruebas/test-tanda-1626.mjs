// Tanda 1626 — Lo que la app necesita antes que nada (js/app-temprano.js): en el iPhone,
// las funciones de la web van a pokedoc.es desde la PRIMERA petición; y sin conexión, cada
// pantalla enseña lo último que cargó, por persona y solo lecturas.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import fs from 'node:fs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }
const { textoSinConexion } = await import(`${RAIZ}/js/app-nativa.js`)
const M = 60000
check('la franja dice de cuándo es', textoSinConexion(null) === 'Sin conexión' && textoSinConexion(1000, 1000) === 'Sin conexión · ves lo de ahora mismo' && textoSinConexion(1, 20 * M) === 'Sin conexión · ves lo de hace 20 min' && textoSinConexion(1, 300 * M) === 'Sin conexión · ves lo de hace 5 h' && textoSinConexion(1, 4320 * M) === 'Sin conexión · ves lo de hace 3 días')
const paginas = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && /CLASE|en-app/.test(fs.readFileSync(`${RAIZ}/${f}`, 'utf8')))
check('todas las páginas de la app lo llevan en la cabecera', paginas.length > 45 && paginas.every((f) => fs.readFileSync(`${RAIZ}/${f}`, 'utf8').includes('/js/app-temprano.js')), paginas.length)

const browser = await chromium.launch()
const BD = 'https://zqamujmfavwrsqlgbead.supabase.co'
const jwt = (sub) => `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.y`
async function abrir(plataforma, app = true) {
  const dv = devices[plataforma === 'ios' ? 'iPhone 13' : 'Pixel 7']
  const ctx = await browser.newContext({ ...dv, userAgent: dv.userAgent + (app ? ' PokeDocApp/1.0' : ''), locale: 'es-ES', serviceWorkers: 'block' })
  const red = { cae: false, pedidas: [] }
  if (app) await ctx.addInitScript((plataforma) => {
    const ok = () => Promise.resolve({})
    window.__H__ = []
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plataforma, Plugins: { App: { addListener: ok, getLaunchUrl: ok }, CapacitorHttp: { get: () => Promise.resolve({ data: '' }), request: (o) => { __H__.push(o.url); return Promise.resolve({ status: 200, data: '[]', headers: { 'content-type': 'application/json' } }) } } } }
  }, plataforma)
  await ctx.route(/\/\.netlify\/functions\//, (r) => { red.pedidas.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) })
  await ctx.route(BD + '/**', (r) => (red.cae ? r.abort('internetdisconnected') : r.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'content-range': '0-1/2', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', 'access-control-allow-headers': '*' }, body: JSON.stringify([{ de: r.request().url().split('/').pop(), n: Date.now() }]) })))
  const page = await ctx.newPage()
  return { ctx, page, red }
}
console.log('— El iPhone, desde la primera petición')
{
  const { ctx, page, red } = await abrir('ios')
  // Una página que pide a una función nada más empezar, como /cartas con los sets.
  await ctx.route(BASE + '/tempranera.html', async (r) => { const h = fs.readFileSync(`${RAIZ}/novedades.html`, 'utf8').replace('</head>', '<script type="module">window.__R__ = await (await fetch("https://pokedoc.es/.netlify/functions/sets?market=WEST")).json()</script></head>'); return r.fulfill({ contentType: 'text/html', body: h }) })
  await page.goto(`${BASE}/tempranera.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  const x = await page.evaluate(() => ({ h: window.__H__, r: window.__R__ }))
  check('una función pedida al cargar va por CapacitorHttp a https://pokedoc.es', x.h[0] === 'https://pokedoc.es/.netlify/functions/sets?market=WEST' && Array.isArray(x.r) && red.pedidas.filter((u) => /sets/.test(u)).length === 0, JSON.stringify(x))
  await ctx.close()
}
console.log('— Sin conexión')
{
  const { ctx, page, red } = await abrir('android')
  await page.goto(`${BASE}/novedades.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  const pide = (ruta, { quien = 'ana', metodo = 'GET' } = {}) => page.evaluate(async ([u, a, metodo]) => {
    try { const r = await fetch(u, { method: metodo, headers: { authorization: 'Bearer ' + a, accept: 'application/json' }, ...(metodo === 'POST' ? { body: '{}' } : {}) }); return { ok: r.ok, rango: r.headers.get('content-range'), n: (await r.json())[0].n } } catch (e) { return { error: e.name } }
  }, [`${BD}/rest/v1/${ruta}`, jwt(quien), metodo])
  const a = await pide('guides?select=id')
  await pide('rpc/sumar', { metodo: 'POST' })
  await page.waitForTimeout(200)
  red.cae = true
  const b = await pide('guides?select=id')
  check('sin red, la misma lectura da lo último que llegó, con su cuenta', b.ok && b.n === a.n && b.rango === '0-1/2', JSON.stringify({ a, b }))
  check('otra persona en el mismo móvil no ve lo de la primera', (await pide('guides?select=id', { quien: 'luis' })).error === 'TypeError')
  check('lo que escribe no se finge', (await pide('rpc/sumar', { metodo: 'POST' })).error === 'TypeError')
  check('lo que nunca se cargó, falla como siempre', (await pide('threads?select=id')).error === 'TypeError')
  check('la franja lo dice', /Sin conexión · ves lo de/.test(await page.evaluate(() => document.querySelector('.app-sin-conexion')?.textContent || '')))
  check('y no sale además la de la web', await page.evaluate(() => { window.dispatchEvent(new Event('offline')); return !document.getElementById('sinRedAviso') }))
  await page.evaluate(() => import('/js/mi-coleccion/sin-red.js').then((m) => m.olvidarCopias()))
  check('al cerrar sesión se borra', (await pide('guides?select=id')).error === 'TypeError')
  await ctx.close()
}
console.log('— En el navegador')
{
  const { ctx, page } = await abrir('android', false)
  const pedidos = []
  page.on('request', (q) => pedidos.push(q.url()))
  await page.goto(`${BASE}/novedades.html`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500)
  check('no se baja nada de esto', !pedidos.some((u) => /app-temprano|app-nativa|app-movimiento/.test(u)) && await page.evaluate(() => !window.PokeDocApp))
  await ctx.close()
}
await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
