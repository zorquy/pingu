// Tanda 1509 — El doble toque en Mensajes (PINGU: «solo lo del doble toque en
// mensajes»). Dos toques sobre un mensaje que te mandan le dan tu ❤, como en
// el foro (1506). En el tuyo, no; con el ratón, no; si ya era tu ❤, se queda.
import { chromium, contexto, BASE } from './fixtures-app.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 280) : ''}`)
}
const CAPS = process.env.PD_CAPS

const conMensajes = () => {
  const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
  const F = (window.__FAKE_FILAS__ ||= {})
  const extra = { fijada_at: null, archivada_at: null }
  F.conversation_participants = [
    { conversation_id: 'conv-1', user_id: 'user-1', last_read_at: hace(1), ...extra }, { conversation_id: 'conv-1', user_id: 'user-2', last_read_at: hace(1), ...extra },
  ]
  F.private_message_reactions = []
}
const abrir = async (b, movil) => {
  const ctx = await contexto(b, movil, 'user-1', `(${conMensajes.toString()})()`)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/mensajes.html?c=conv-1`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-reaccionar]', { timeout: 8000 })
  await page.waitForTimeout(600)
  return { ctx, page, errores }
}
const mias = (page) => page.evaluate(() => (window.__TABLAS__.private_message_reactions || []).filter((r) => r.user_id === 'user-1'))
// Un punto sobre el texto del mensaje (no sobre sus botones).
const punto = (page, sel) => page.$eval(sel, (b) => {
  const t = [...b.querySelectorAll('*')].find((n) => n.childNodes.length && [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && !n.closest('button, a, .msg-acciones, .msg-reacciones'))
  const r = (t || b).getBoundingClientRect()
  return { x: r.left + Math.min(20, r.width / 2), y: r.top + r.height / 2 }
})

const b = await chromium.launch()
console.log('── 1. Móvil: dos toques en uno de Misty ──')
{
  const { ctx, page, errores } = await abrir(b, true)
  const ajeno = await page.$eval('.msg-burbuja:not(.mia):not(.msg-eliminado)', (e) => e.id)
  const p = await punto(page, `#${ajeno}`)
  await page.touchscreen.tap(p.x, p.y)
  await page.waitForTimeout(500)
  check('un toque no reacciona', (await mias(page)).length === 0)
  await page.touchscreen.tap(p.x, p.y)
  await page.waitForTimeout(80)
  await page.touchscreen.tap(p.x, p.y)
  await page.waitForTimeout(150)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1509-doble.png` })
  await page.waitForTimeout(500)
  let r = await mias(page)
  check('dos toques le dan tu ❤ (guardada con su conversación)', r.length === 1 && r[0].kind === 'love' && `msg-${r[0].message_id}` === ajeno && r[0].conversation_id === 'conv-1', JSON.stringify(r))
  check('  …y sale resaltada en el mensaje', !!(await page.$(`#${ajeno} .msg-reaccion.mia[data-kind="love"]`)))
  await page.waitForTimeout(400)
  const p2 = await punto(page, `#${ajeno}`)
  await page.touchscreen.tap(p2.x, p2.y)
  await page.waitForTimeout(80)
  await page.touchscreen.tap(p2.x, p2.y)
  await page.waitForTimeout(700)
  r = await mias(page)
  check('otros dos toques no la quitan', r.length === 1 && r[0].kind === 'love', JSON.stringify(r))
  const mio = await page.$eval('.msg-burbuja.mia:not(.msg-eliminado)', (e) => e.id).catch(() => null)
  if (mio) {
    const q = await punto(page, `#${mio}`)
    await page.touchscreen.tap(q.x, q.y)
    await page.waitForTimeout(80)
    await page.touchscreen.tap(q.x, q.y)
    await page.waitForTimeout(700)
    check('en tu propio mensaje no hace nada', (await mias(page)).length === 1)
  }
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
console.log('── 2. PC: dos clics no reaccionan (es seleccionar una palabra) ──')
{
  const { ctx, page, errores } = await abrir(b, false)
  const ajeno = await page.$eval('.msg-burbuja:not(.mia):not(.msg-eliminado)', (e) => e.id)
  const p = await punto(page, `#${ajeno}`)
  await page.mouse.dblclick(p.x, p.y)
  await page.waitForTimeout(700)
  check('con el ratón, nada', (await mias(page)).length === 0)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
