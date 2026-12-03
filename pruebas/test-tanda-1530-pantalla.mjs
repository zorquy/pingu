// Tanda 1530 — Volver con el dedo (C de la propuesta «PokeDoc como una app»).
// En el iPhone con PokeDoc instalada no hay gesto de volver: arrastrar desde el
// borde izquierdo lleva la página con el dedo y, pasado un tercio, vuelve.
// Los toques van por CDP (Input.dispatchTouchEvent), como un dedo de verdad.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('── 1. Lo puro ──')
{
  const v = await import(`${RAIZ}/js/volver-con-dedo.js`)
  check('un tercio de la pantalla: vuelve', v.tocaVolver({ dx: 140, dy: 10, ancho: 390, ms: 900 }) === true)
  check('  …poco y despacio, no', v.tocaVolver({ dx: 80, dy: 5, ancho: 390, ms: 900 }) === false)
  check('  …poco pero con un tirón, sí', v.tocaVolver({ dx: 80, dy: 5, ancho: 390, ms: 100 }) === true)
  check('  …más hacia abajo que de lado, no (es desplazar)', v.tocaVolver({ dx: 150, dy: 200, ancho: 390, ms: 300 }) === false)
  check('  …hacia la izquierda, no', v.tocaVolver({ dx: -150, dy: 0, ancho: 390, ms: 300 }) === false)
}

const b = await chromium.launch()
async function abrir({ instalada = true, quieto = false } = {}) {
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block', reducedMotion: quieto ? 'reduce' : 'no-preference' })
  await ctx.addInitScript((i) => {
    if (i) Object.defineProperty(navigator, 'standalone', { get: () => true })
    try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}
  }, instalada)
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(e.message))
  await p.goto(`${BASE}/foro`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(800)
  await p.goto(`${BASE}/aprender`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(1500)
  const cdp = await ctx.newCDPSession(p)
  const dedo = async (desde, hasta, { pasos = 8, ms = 40, fin = true } = {}) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: desde[0], y: desde[1] }] })
    for (let i = 1; i <= pasos; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: desde[0] + ((hasta[0] - desde[0]) * i) / pasos, y: desde[1] + ((hasta[1] - desde[1]) * i) / pasos }] })
      await p.waitForTimeout(ms)
    }
    if (fin) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const soltar = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  return { ctx, p, dedo, soltar, errores }
}

console.log('\n── 2. En el iPhone instalado ──')
{
  const { ctx, p, dedo, soltar, errores } = await abrir()
  check('sale la flecha (escondida hasta que tiras)', await p.locator('.bm-volver').count() === 1)
  // A medias: la página va con el dedo y la flecha asoma.
  await dedo([8, 420], [170, 424], { fin: false })
  const medio = await p.evaluate(() => ({ clase: document.documentElement.classList.contains('volviendo'), tr: getComputedStyle(document.body).transform, op: Number(getComputedStyle(document.querySelector('.bm-volver')).opacity) }))
  check('al arrastrar, la página va con el dedo y la flecha asoma', medio.clase && /matrix\(1, 0, 0, 1, 16\d/.test(medio.tr) && medio.op > 0.5, JSON.stringify(medio))
  await soltar()
  await p.waitForTimeout(900)
  check('  …soltando a un tercio, vuelve a la página de antes', /\/foro/.test(p.url()), p.url())
  await p.goto(`${BASE}/aprender`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(1500)
  await dedo([8, 420], [60, 420], { ms: 120 })
  await p.waitForTimeout(500)
  const quieta = await p.evaluate(() => ({ url: location.pathname, clase: document.documentElement.className.includes('volviendo'), tr: getComputedStyle(document.body).transform }))
  check('un poco y despacio: se queda, y la página vuelve a su sitio', /aprender/.test(quieta.url) && !quieta.clase && (quieta.tr === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(quieta.tr)), JSON.stringify(quieta))
  await dedo([120, 420], [330, 420])
  await p.waitForTimeout(700)
  check('empezando lejos del borde, nada', /aprender/.test(p.url()), p.url())
  await dedo([8, 300], [30, 700])
  await p.waitForTimeout(700)
  check('desde el borde pero hacia abajo (desplazar), nada', /aprender/.test(p.url()), p.url())
  await p.evaluate(() => { const d = document.createElement('dialog'); d.id = 'pruebaDialogo'; d.textContent = 'hoja'; document.body.append(d); d.showModal() })
  await dedo([8, 420], [300, 420])
  await p.waitForTimeout(700)
  check('con una hoja abierta, nada', /aprender/.test(p.url()), p.url())
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('\n── 3. Donde no va ──')
{
  const { ctx, p } = await abrir({ instalada: false })
  check('en Safari normal no se monta (el sistema tiene su gesto)', await p.locator('.bm-volver').count() === 0)
  await ctx.close()
}
{
  const { ctx, p, dedo, soltar } = await abrir({ quieto: true })
  await dedo([8, 420], [170, 424], { fin: false })
  const tr = await p.evaluate(() => getComputedStyle(document.body).transform)
  check('con «menos movimiento», la página no se mueve (solo la flecha)', tr === 'none', tr)
  await soltar()
  await p.waitForTimeout(900)
  check('  …y vuelve igual', /\/foro/.test(p.url()), p.url())
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
