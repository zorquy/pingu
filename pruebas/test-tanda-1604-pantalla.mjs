// Tanda 1604 — La caja de escribir de una conversación, pegada abajo en el móvil
// (PINGU, capturas del iPhone: «mira cómo está lo del teclado, sigue igual»). Con el
// teclado, la caja quedaba a media pantalla: el alto del hilo restaba lo que iOS
// desplaza la página. Al cerrarlo, un hueco debajo: iOS deja `innerHeight` corto un
// rato. Lo puro es `altoDeHilo` (js/mensajes-puro.js); en pantalla se imita lo que hace
// iOS (ventana visual más baja, página desplazada, `innerHeight` corto).
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const { altoDeHilo } = await import(`${RAIZ}/js/mensajes-puro.js`)
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Lo puro ──')
check('sin teclado: la pantalla menos donde empieza el hilo', altoDeHilo({ innerHeight: 844, vvAlto: 844, pantalla: 844, rectTop: 60 }) === 844 - 60 - 8)
check('  …aunque iOS deje innerHeight y la ventana visual cortos (la pantalla manda)', altoDeHilo({ innerHeight: 600, vvAlto: 600, pantalla: 844, rectTop: 60 }) === 844 - 60 - 8)
check('con teclado: la ventana visual, y NO se resta lo que iOS desplazó la página', altoDeHilo({ escribiendo: true, vvAlto: 500, vvArriba: 0, innerHeight: 844, pantalla: 844, rectTop: -140, scrollY: 200 }) === 500 + 140 - 8)
check('  …y si iOS movió la ventana visual, desde ella', altoDeHilo({ escribiendo: true, vvAlto: 500, vvArriba: 120, innerHeight: 844, pantalla: 844, rectTop: 60 }) === 500 - (60 - 120) - 8)
check('nunca menos del mínimo', altoDeHilo({ escribiendo: true, vvAlto: 200, rectTop: 150 }) === 320)
check('lo que tapa abajo se resta', altoDeHilo({ innerHeight: 844, pantalla: 844, rectTop: 60, barra: 70 }) === 844 - 60 - 70 - 8)

const una = () => {
  const hace = (m) => new Date(Date.now() - m * 60000).toISOString()
  const q = window.__FAKE_SESSION__
  window.__FAKE_FILAS__.conversations = [{ id: 'conv-1', participants: [q, 'user-2'], updated_at: hace(1), last_message: 'Hola' }]
  window.__FAKE_FILAS__.conversation_participants = [{ conversation_id: 'conv-1', user_id: q, last_read_at: hace(0) }, { conversation_id: 'conv-1', user_id: 'user-2' }]
  window.__FAKE_FILAS__.private_messages = Array.from({ length: 30 }, (_, k) => ({ id: `pm-${k}`, conversation_id: 'conv-1', sender_id: k % 2 ? q : 'user-2', body: `Mensaje ${k}`, created_at: hace(60 - k) }))
}

const b = await chromium.launch()
console.log('── En el móvil ──')
{
  const ctx = await contexto(b, true, 'user-1', una)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/mensajes.html?c=conv-1`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.msg-compositor textarea, .msg-compositor input', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(1500)
  const abajo = () => page.evaluate(() => { const c = document.querySelector('.msg-compositor').getBoundingClientRect(); return { fin: Math.round(c.bottom), alto: innerHeight } })
  const a = await abajo()
  check('sin teclado, la caja de escribir llega abajo del todo', Math.abs(a.alto - a.fin) <= 12, JSON.stringify(a))

  // iOS al cerrar el teclado: innerHeight y la ventana visual se quedan cortos un rato.
  const corto = await page.evaluate(async () => {
    const real = innerHeight
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => real - 260 })
    const vv = window.visualViewport
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => ({ height: real - 260, offsetTop: 0, width: vv.width, addEventListener() {}, removeEventListener() {} }) })
    dispatchEvent(new Event('resize'))
    await new Promise((f) => setTimeout(f, 300))
    const c = document.querySelector('.msg-compositor').getBoundingClientRect()
    return { fin: Math.round(c.bottom), real }
  })
  check('con iOS diciendo que la pantalla es más baja tras el teclado, sin hueco debajo', Math.abs(corto.real - corto.fin) <= 12, JSON.stringify(corto))

  // El teclado: ventana visual de 420 px, y iOS desplaza la página 200 px.
  const teclado = await page.evaluate(async () => {
    const real = Object.getOwnPropertyDescriptor(Window.prototype, 'innerHeight')?.get?.call(window) ?? 844
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => real })
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => ({ height: 420, offsetTop: 0, width: innerWidth, addEventListener() {}, removeEventListener() {} }) })
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => 200 })
    const campo = document.querySelector('.msg-compositor textarea, .msg-compositor input')
    campo.focus()
    dispatchEvent(new Event('resize'))
    await new Promise((f) => setTimeout(f, 300))
    const hilo = document.querySelector('.msg-hilo').getBoundingClientRect()
    const c = document.querySelector('.msg-compositor').getBoundingClientRect()
    return { fin: Math.round(c.bottom), hiloArriba: Math.round(hilo.top), activo: document.activeElement === campo }
  })
  check('con el teclado, la caja de escribir acaba justo encima del teclado (sin el hueco de lo desplazado)', teclado.activo && Math.abs(teclado.fin - 420) <= 12, JSON.stringify(teclado))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
console.log('── En el PC, nada cambia ──')
{
  const ctx = await contexto(b, false, 'user-1', una)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/mensajes.html?c=conv-1`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.msg-compositor', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(1500)
  const a = await page.evaluate(() => { const c = document.querySelector('.msg-compositor').getBoundingClientRect(); return { fin: Math.round(c.bottom), alto: innerHeight, sobra: document.documentElement.scrollWidth - innerWidth } })
  check('la caja de escribir dentro de la pantalla, sin desbordar', a.fin <= a.alto && a.fin > a.alto - 80 && a.sobra <= 0, JSON.stringify(a))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
