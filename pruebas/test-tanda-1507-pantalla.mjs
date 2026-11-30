// Tanda 1507 — Mantener el dedo en una sección de la barra de abajo saca sus
// atajos (PINGU: «todas menos la 1» de «Más app, tercera tanda»).
import { readFileSync, existsSync } from 'node:fs'
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Lo puro ──')
const { ATAJOS, atajosDe } = await import(`${RAIZ}/js/atajos-barra.js`)
check('las cinco secciones tienen atajos', ['Inicio', 'Aprender', 'Colección', 'Comunidad', 'Jugar'].every((s) => atajosDe(s, true).length >= 3))
check('sin cuenta, lo que la pide no sale (Colección se queda sin atajos)', atajosDe('Colección', false).length === 0 && atajosDe('Jugar', false).every((a) => !a.cuenta))
const paginas = Object.values(ATAJOS).flat().map((a) => a.href.split('?')[0])
const faltan = paginas.filter((p) => !existsSync(`${RAIZ}${p}.html`))
check('cada atajo lleva a una página que existe', !faltan.length, faltan.join())
const vistas = Object.values(ATAJOS).flat().filter((a) => a.href.startsWith('/mi-coleccion?ver=')).map((a) => a.href.split('ver=')[1])
const mc = readFileSync(`${RAIZ}/js/mi-coleccion.js`, 'utf8')
const pestanas = (mc.match(/const PESTANAS = \[([^\]]+)\]/) || [])[1] || ''
check('…y las pestañas de Mi colección existen', vistas.every((v) => pestanas.includes(`'${v}'`)), vistas.join())

const b = await chromium.launch()
for (const conCuenta of [true, false]) {
  const ctx = await contexto(b, true, conCuenta ? 'user-1' : 'none')
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition/.test(String(e))) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}/foro`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2800)
  const mantener = (i) => page.evaluate(async (i) => {
    const a = [...document.querySelectorAll('.bm > a')][i]
    const r = a.getBoundingClientRect()
    const t = new Touch({ identifier: 1, target: a, clientX: r.left + r.width / 2, clientY: r.top + 20 })
    a.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t], changedTouches: [t] }))
    await new Promise((ok) => setTimeout(ok, 750))
    a.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t] }))
    a.click()
    await new Promise((ok) => setTimeout(ok, 300))
    return { url: location.pathname, atajos: [...document.querySelectorAll('.bm-atajo')].map((x) => `${x.querySelector('b').textContent}|${x.getAttribute('href')}`), rotulo: document.querySelector('.bm-atajos-rotulo')?.textContent }
  }, i)
  if (conCuenta) {
    const r = await mantener(2)
    check('con cuenta: medio segundo en «Colección» saca sus atajos y no navega', r.url === '/foro' && r.rotulo === 'Colección' && r.atajos[0] === 'Añadir una carta|/mi-coleccion?ver=buscar' && r.atajos.length === 4, JSON.stringify(r))
    const caja = await page.evaluate(() => { const c = document.querySelector('.bm-atajos-caja').getBoundingClientRect(); const bm = document.querySelector('.bm').getBoundingClientRect(); return { abajo: Math.round(c.bottom), barra: Math.round(bm.top), izq: Math.round(c.left), der: Math.round(innerWidth - c.right) } })
    check('…encima de la barra y sin salirse de lado', caja.abajo <= caja.barra && caja.izq >= 8 && caja.der >= 8, JSON.stringify(caja))
    if (CAPS) await page.screenshot({ path: `${CAPS}/1507-atajos.png` })
    await page.click('.bm-atajos-velo', { position: { x: 20, y: 40 } })
    await page.waitForTimeout(200)
    check('tocar fuera lo cierra', await page.evaluate(() => !document.querySelector('.bm-atajos') && !document.querySelector('.bm-mantenida')))
    await Promise.all([page.waitForURL(/\/mi-coleccion/, { timeout: 8000 }).catch(() => {}), page.click('.bm > a:nth-child(3)')])
    check('…y un toque normal en la sección sigue llevando a ella', /mi-coleccion|cartas/.test(page.url()), page.url())
  } else {
    const r = await mantener(2).catch(() => null)
    await page.waitForTimeout(1500)
    check('sin cuenta, «Colección» no saca nada (todo pide cuenta) y el toque navega como siempre', !r?.rotulo && !/\/foro/.test(page.url()), `${JSON.stringify(r)} ${page.url()}`)
    await page.goto(`${BASE}/foro`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2500)
    const j = await mantener(4)
    check('…«Jugar» sí, solo lo que no pide cuenta', j.rotulo === 'Jugar' && j.atajos.every((x) => !/mis-partidas/.test(x)), JSON.stringify(j))
  }
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ todo bien')
process.exit(fails ? 1 : 0)
