// Tanda 1506 — Mantener pulsada una carta y el doble toque (PINGU: «todas
// menos la 1» de «Más app, tercera tanda»).
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const ignorar = (e) => /ViewTransition/.test(String(e))

console.log('── Lo puro ──')
{
  globalThis.window = {}
  const { esDobleToque } = await import(`${RAIZ}/js/doble-toque.js`)
  const el = {}
  check('dos toques en 300 ms y a menos de 30 px sobre lo mismo: doble', esDobleToque({ t: 0, x: 10, y: 10, el }, { t: 250, x: 20, y: 25, el }))
  check('lentos, lejos o sobre otra cosa: no', !esDobleToque({ t: 0, x: 0, y: 0, el }, { t: 400, x: 0, y: 0, el }) && !esDobleToque({ t: 0, x: 0, y: 0, el }, { t: 100, x: 60, y: 0, el }) && !esDobleToque({ t: 0, x: 0, y: 0, el }, { t: 100, x: 0, y: 0, el: {} }) && !esDobleToque(null, { t: 0, x: 0, y: 0, el }))
}

const b = await chromium.launch()
console.log('── Móvil: mantener pulsada una carta en Buscar ──')
{
  const ctx = await contexto(b, true, 'user-1')
  await ctx.addInitScript(() => { navigator.share = async (d) => { window.__compartido = d } })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!ignorar(e)) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}/buscar`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  const larga = async (sel) => page.evaluate(async (sel) => {
    const a = document.querySelector(sel)
    const r = a.getBoundingClientRect()
    const t = new Touch({ identifier: 1, target: a, clientX: r.left + 20, clientY: r.top + 20 })
    a.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t], changedTouches: [t] }))
    await new Promise((ok) => setTimeout(ok, 800))
    a.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t] }))
  }, sel)
  await larga('.bs-baldosa')
  await page.waitForTimeout(600)
  const m = await page.evaluate(() => ({ filas: [...document.querySelectorAll('.cmenu-fila')].map((f) => f.textContent.trim()), carta: Boolean(document.querySelector('.cmenu-carta')), url: location.pathname }))
  check('medio segundo con el dedo: la carta levantada y su menú (Añadir, La quiero —o «Quitar» si ya la quieres—, La doy (1582), Compartir, Ver la ficha)', m.carta && /^Añadir a mi colección\|(La quiero|Quitar de «La quiero»)\|La doy\|Compartir\|Ver la ficha$/.test(m.filas.join('|')) && m.url === '/buscar', JSON.stringify(m))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1506-menu-movil.png` })
  await page.click('[data-cmenu="compartir"]')
  await page.waitForTimeout(400)
  const c = await page.evaluate(() => ({ compartido: window.__compartido, menu: Boolean(document.querySelector('.cmenu')) }))
  check('«Compartir» abre la hoja del teléfono con su enlace y cierra el menú', /\/cartas\?ver=buscar&carta=/.test(c.compartido?.url || '') && !c.menu, JSON.stringify(c))
  await larga('.bs-baldosa')
  await page.waitForTimeout(500)
  await page.click('.cmenu-velo', { position: { x: 10, y: 10 } })
  await page.waitForTimeout(200)
  check('tocar fuera lo cierra', await page.evaluate(() => !document.querySelector('.cmenu')))
  await page.waitForTimeout(800)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── PC: el botón derecho ──')
{
  const ctx = await contexto(b, false, 'user-1')
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!ignorar(e)) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}/buscar`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  const box = await page.locator('.bs-baldosa').first().boundingBox()
  await page.mouse.click(box.x + 30, box.y + 30, { button: 'right' })
  await page.waitForTimeout(500)
  const m = await page.evaluate(() => { const c = document.querySelector('.cmenu-caja'); const r = c?.getBoundingClientRect(); return c && { left: Math.round(r.left), top: Math.round(r.top), carta: getComputedStyle(document.querySelector('.cmenu-carta') || document.body).display, filas: document.querySelectorAll('.cmenu-fila').length } })
  check('el menú sale donde está el ratón, sin la carta grande', m && Math.abs(m.left - (box.x + 30)) < 40 && m.filas === 5 && m.carta === 'none', JSON.stringify(m))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1506-menu-pc.png` })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  check('Esc lo cierra', await page.evaluate(() => !document.querySelector('.cmenu')))
  await page.mouse.click(box.x + 30, box.y + 30)
  await page.waitForSelector('#fichaRapida[open]', { timeout: 8000 }).catch(() => {})
  check('…y el clic normal de después sigue abriendo la carta (no se lo traga; 1613: en su pop-up)', (await page.$('#fichaRapida[open]')) !== null, page.url())
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── Doble toque ──')
{
  const ctx = await contexto(b, true, 'user-1')
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!ignorar(e)) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}/foro`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('afterbegin', '<a id="prueba-carta" href="/cartas?carta=sv08-13">T</a>'))
  await page.click('#prueba-carta')
  await page.waitForTimeout(3000)
  // Si ya la quieres (la fixture la tiene en «La quiero»), se quita antes.
  if (await page.evaluate(() => document.getElementById('cmQuiero')?.getAttribute('aria-pressed') === 'true')) { await page.click('#cmQuiero'); await page.waitForTimeout(1200) }
  const antes = await page.evaluate(() => ({ q: document.getElementById('cmQuiero')?.getAttribute('aria-pressed'), oculto: document.getElementById('cmQuiero')?.classList.contains('hidden') }))
  const img = await page.locator('dialog.ficha-rapida .carta-scan img').boundingBox()
  await page.touchscreen.tap(img.x + img.width / 2, img.y + img.height / 2)
  await page.waitForTimeout(120)
  await page.touchscreen.tap(img.x + img.width / 2, img.y + img.height / 2)
  await page.waitForTimeout(900)
  const r = await page.evaluate(() => ({ lightbox: Boolean(document.querySelector('.lightbox')), dialogos: [...document.querySelectorAll('dialog[open]')].map((d) => d.className || d.id), q: document.getElementById('cmQuiero')?.getAttribute('aria-pressed') }))
  check('dos toques sobre la carta: pulsa «La quiero» (pregunta el idioma o queda puesto) y no abre la foto en grande', antes.q === 'false' && !antes.oculto && !r.lightbox && (r.q === 'true' || r.dialogos.length > 1), JSON.stringify({ antes, r }))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1506-doble.png` })
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const ctx = await contexto(b, true, 'user-1')
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!ignorar(e)) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}/foro`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2000)
  await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('afterbegin', '<a id="prueba-carta" href="/cartas?carta=sv08-13">T</a>'))
  await page.click('#prueba-carta')
  await page.waitForTimeout(3000)
  const img = await page.locator('dialog.ficha-rapida .carta-scan img').boundingBox()
  await page.touchscreen.tap(img.x + img.width / 2, img.y + img.height / 2)
  await page.waitForTimeout(800)
  check('un solo toque sigue abriendo la foto en grande (tras esperar el segundo)', await page.evaluate(() => Boolean(document.querySelector('.lightbox'))))
  await ctx.close()
}
{
  const ctx = await contexto(b, true, 'user-1')
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!ignorar(e)) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}/tema/tema-2`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  const objetivo = await page.evaluate(() => {
    const m = [...document.querySelectorAll('.foro-mensaje')].find((x) => x.querySelector('[data-reaccion][data-kind="love"]'))
    const t = m?.querySelector('.foro-mensaje-texto p, .foro-mensaje-texto') || m?.querySelector('.foro-mensaje-cuerpo')
    if (!t) return null
    t.scrollIntoView({ block: 'center' })
    const r = t.getBoundingClientRect()
    // Un punto de texto normal: una palabra del glosario o un enlace tienen su toque.
    for (let x = r.left + 4; x < r.right; x += 6) {
      const y = r.top + Math.min(10, r.height / 2)
      const el = document.elementFromPoint(x, y)
      if (el && t.contains(el) && !el.closest('a, button, .glosa')) return { id: m.dataset.mensaje, x, y }
    }
    return null
  })
  check('hay un mensaje ajeno con «me encanta»', Boolean(objetivo), JSON.stringify(objetivo))
  if (objetivo) {
    await page.touchscreen.tap(objetivo.x, objetivo.y)
    await page.waitForTimeout(120)
    await page.touchscreen.tap(objetivo.x, objetivo.y)
    await page.waitForTimeout(1200)
    const q = await page.evaluate((id) => document.querySelector(`[data-reaccion="${id}"][data-kind="love"]`)?.getAttribute('aria-pressed'), objetivo.id)
    check('dos toques con el dedo sobre un mensaje: tu ❤', q === 'true', q)
  }
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ todo bien')
process.exit(fails ? 1 : 0)
