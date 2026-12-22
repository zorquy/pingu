// Tanda 1624 — Cómo se mueve la app: cada sección recuerda dónde estabas, el teclado
// aparta las barras, la ficha entra y sale como una pantalla (y vuela a su hueco), el
// gesto de volver del iPhone no se lleva la página con algo abierto, y una sola flecha.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }
const mov = await import(`${RAIZ}/js/app-movimiento.js`)
console.log('— Puro')
const d = (url, t) => JSON.stringify({ url, t })
check('la sección recuerda media hora, y solo direcciones de dentro', mov.dondeEstabas(d('/foro/x', 1000), { ahoraMs: 2000 }) === '/foro/x' && mov.dondeEstabas(d('/foro/x', 0), { ahoraMs: 31 * 60000 }) === null && mov.dondeEstabas(d('https://otra.com', 1000), { ahoraMs: 2000 }) === null && mov.dondeEstabas('roto') === null)
check('ocupaLaPantalla: la ficha sí, una hoja no', mov.ocupaLaPantalla({ top: 0, left: 0, width: 390, height: 800 }, 390, 800) && !mov.ocupaLaPantalla({ top: 200, left: 0, width: 390, height: 600 }, 390, 800))

const browser = await chromium.launch()
async function abrir(plataforma, app = true) {
  const dv = devices[plataforma === 'ios' ? 'iPhone 13' : 'Pixel 7']
  const ctx = await browser.newContext({ ...dv, userAgent: dv.userAgent + (app ? ' PokeDocApp/1.0' : ''), locale: 'es-ES', serviceWorkers: 'block' })
  if (app) await ctx.addInitScript((plataforma) => {
    const oy = {}; const ok = () => Promise.resolve({})
    window.__APP__ = { oy, gesto: [] }
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plataforma, Plugins: { App: { addListener: (n, f) => { (oy[n] ||= []).push(f); return ok() }, getLaunchUrl: ok }, SystemBars: { setStyle: ok }, PokeDoc: { gestoDeVolver: (o) => { window.__APP__.gesto.push(o.activo); return ok() } } } }
  }, plataforma)
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition|Transition was/.test(String(e))) errores.push(String(e).slice(0, 200)) })
  return { ctx, page, errores }
}
const ir = async (page, r) => { await page.goto(BASE + r, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500) }
async function probar(plataforma) {
  const out = []
  const ck = (l, ok, x) => out.push([`${plataforma}: ${l}`, ok, x])
  const { ctx, page, errores } = await abrir(plataforma)
  // Las secciones
  await ir(page, '/glosario.html')
  await page.evaluate(() => window.scrollTo(0, 700))
  await page.waitForTimeout(400)
  ck('al bajar se aparta la burbuja y las barras no (sin bm-escondidas)', await page.evaluate(() => { const h = document.documentElement; return h.classList.contains('app-bajando') && !h.classList.contains('bm-escondidas') && document.querySelector('.bm').getBoundingClientRect().bottom <= innerHeight + 1 }))
  const y = await page.evaluate(() => scrollY)
  const toca = (nombre) => page.evaluate((n) => [...document.querySelectorAll('.bm > a')].find((a) => a.textContent.trim().startsWith(n)).click(), nombre)
  await toca('Comunidad'); await page.waitForURL(/foro/); await page.waitForTimeout(1200)
  await toca('Aprender'); await page.waitForURL(/glosario/, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(1500)
  const r = await page.evaluate(() => ({ u: location.pathname, y: scrollY, p: document.documentElement.dataset.paso }))
  ck('volver a una sección te deja donde estabas, y a la misma altura', /glosario/.test(r.u) && Math.abs(r.y - y) < 60 && r.p === 'pestania', JSON.stringify({ ...r, y }))
  // El teclado
  const v = page.viewportSize()
  await page.evaluate(() => { const i = [...document.querySelectorAll('main input[type="search"], main input[type="text"], main input:not([type])')].find((x) => x.offsetWidth) || document.body.appendChild(document.createElement('input')); i.focus() })
  await page.setViewportSize({ width: v.width, height: v.height - 300 }); await page.waitForTimeout(250)
  const con = await page.evaluate(() => ({ t: document.documentElement.classList.contains('app-teclado'), bm: getComputedStyle(document.querySelector('.bm')).display }))
  await page.setViewportSize(v); await page.waitForTimeout(250)
  const sin = await page.evaluate(() => document.documentElement.classList.contains('app-teclado'))
  ck('con el teclado fuera no hay barra; al irse, vuelve', con.t && con.bm === 'none' && !sin, JSON.stringify({ con, sin }))
  // Una hoja sale con movimiento
  await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<dialog id="hojaX" style="inset:auto 0 0 0;width:100%;height:300px">x</dialog>'); hojaX.showModal() })
  await page.waitForTimeout(300)
  const sale = await page.evaluate(async () => { hojaX.close(); const abierta = hojaX.open; await new Promise((r) => setTimeout(r, 90)); const a = getComputedStyle(hojaX).display; await new Promise((r) => setTimeout(r, 400)); return { abierta, a, b: getComputedStyle(hojaX).display } })
  ck('al cerrar una hoja, sale deslizando (y para el código ya está cerrada)', sale.abierta === false && sale.a !== 'none' && sale.b === 'none', JSON.stringify(sale))
  // La ficha
  await ir(page, '/mi-coleccion.html')
  const dl = await page.evaluate(async () => {
    const d = document.getElementById('mcEditor'); d.showModal(); await new Promise((r) => setTimeout(r, 600))
    const c = d.getBoundingClientRect(); const x = document.getElementById('mcEdCerrar').getBoundingClientRect()
    return { toda: c.top <= 1 && c.left <= 1 && c.width >= innerWidth - 2 && c.height >= innerHeight - 2, x: [x.left, x.top, x.width, x.height].map(Math.round), gesto: window.__APP__.gesto.slice(-1)[0] }
  })
  ck('la ficha ocupa la pantalla y lleva su botón de volver (44 px)', dl.toda && dl.x[0] < 30 && dl.x[2] >= 44 && dl.x[3] >= 44, JSON.stringify(dl))
  if (plataforma === 'ios') {
    ck('con la ficha abierta, el gesto del sistema se apaga', dl.gesto === false)
    const arrastre = async (hasta) => page.evaluate(async (hasta) => {
      const d = document.getElementById('mcEditor'); const el = document.getElementById('mcEdFoto')
      const t = (x, tipo) => { const p = new Touch({ identifier: 1, target: el, clientX: x, clientY: 400 }); el.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [p], changedTouches: [p] })) }
      t(8, 'touchstart'); for (let x = 20; x <= hasta; x += 20) { t(x, 'touchmove'); await new Promise((r) => setTimeout(r, 25)) }
      const mitad = d.style.transform; t(hasta, 'touchend'); await new Promise((r) => setTimeout(r, 450)); return { mitad, open: d.open, resto: d.style.transform }
    }, hasta)
    const poco = await arrastre(60); const mucho = await arrastre(240)
    ck('arrastrar poco desde el borde la devuelve; mucho, la cierra siguiendo el dedo', poco.open && /translateX/.test(poco.mitad) && !mucho.open && mucho.resto === '', JSON.stringify({ poco, mucho }))
    ck('y el gesto del sistema vuelve', await page.evaluate(() => window.__APP__.gesto.slice(-1)[0]) === true)
  } else {
    await page.evaluate(() => window.__APP__.oy.backButton.forEach((f) => f({ canGoBack: true }))); await page.waitForTimeout(500)
    ck('«atrás» cierra la ficha y no se va de la página', await page.evaluate(() => !document.getElementById('mcEditor').open && /mi-coleccion/.test(location.pathname)))
  }
  // Entrar
  await ir(page, '/auth.html')
  await page.click('.app-salir'); await page.waitForTimeout(900)
  ck('de «Entrar» se puede salir', !/auth/.test(page.url()), page.url())
  ck('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
  return out
}
console.log('— En la app')
for (const l of (await Promise.all(['android', 'ios'].map(probar))).flat()) check(...l)
console.log('— En el navegador, como siempre')
{
  const { page, ctx } = await abrir('android', false)
  await ir(page, '/glosario.html'); await page.evaluate(() => window.scrollTo(0, 700)); await page.waitForTimeout(400)
  const r = await page.evaluate(() => { const h = document.documentElement; document.body.insertAdjacentHTML('beforeend', '<dialog id="hojaX">x</dialog>'); return { e: h.classList.contains('bm-escondidas'), a: h.classList.contains('app-bajando'), paso: 'paso' in h.dataset, tr: getComputedStyle(hojaX).transform } })
  check('se esconden las barras y nada de la app se cuela', r.e && !r.a && !r.paso && r.tr === 'none', JSON.stringify(r))
  await ctx.close()
}
await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
