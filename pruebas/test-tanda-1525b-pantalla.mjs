// Tanda 1525b — El aviso verde no queda tapado por la ficha en el móvil
// (PINGU: «cuando agregas una carta a "la quiero", el mensaje verde que sale
// se ve tapado por la pestaña que despliega la ficha de la carta»). En el
// iPhone, un `position: fixed` dentro de la hoja (un `<dialog>` con su propio
// desplazamiento) se recortaba por el borde de la hoja. Ahora el contenedor de
// avisos es un `popover`: va en la capa de encima de todo, sin recortes, y
// sigue DENTRO del diálogo de arriba para que «Deshacer» se pueda pulsar.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { sembrar, BASE } from './fixtures-app.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()
const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block' })
await ctx.addInitScript(sembrar, 'user-1')
const page = await ctx.newPage()
const errores = []
page.on('pageerror', (e) => errores.push(e.message))
await page.goto(`${BASE}/mi-coleccion?ver=album&set=sv08`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(3500)

console.log('── «La quiero» desde la ficha ──')
await page.evaluate(() => { const a = [...document.querySelectorAll('#mcAlbum [data-carta]')].find((x) => !x.closest('.tengo')) || document.querySelector('#mcAlbum [data-carta]'); a.click() })
await page.waitForTimeout(1200)
await page.click('#mcEdQuiero')
await page.waitForTimeout(800)
// Pregunta el idioma (1064): se acepta lo que viene puesto.
await page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); [...d.querySelectorAll('button')].find((x) => /Apuntar|Guardar|Listo|Hecho|Quiero/i.test(x.textContent) && !x.disabled)?.click() })
await page.waitForTimeout(600)
const r = await page.evaluate(() => {
  const t = document.querySelector('.toast')
  if (!t) return null
  const c = t.parentElement
  const caja = t.getBoundingClientRect()
  const enMedio = document.elementFromPoint(caja.left + caja.width / 2, caja.top + 4)
  return { texto: t.textContent, arriba: c.matches(':popover-open'), padre: c.parentElement?.id, top: Math.round(caja.top), seVe: t.contains(enMedio) }
})
check('sale el aviso de «La quiero»', /La quiero/.test(r?.texto || ''), JSON.stringify(r))
check('  …en la capa de encima de todo (popover abierto)', r?.arriba === true, JSON.stringify(r))
check('  …colgado de la ficha (el diálogo de arriba), para poder pulsarlo', r?.padre === 'mcEditor', JSON.stringify(r))
check('  …y se ve entero, también su borde de arriba', r?.seVe === true && r.top >= 0, JSON.stringify(r))

console.log('\n── Un aviso con «Deshacer» dentro de un diálogo ──')
const pulsado = await page.evaluate(async () => {
  const { showToast } = await import('/js/toast.js')
  window.__deshecho = false
  showToast('Prueba', 'success', { accion: { texto: 'Deshacer', alPulsar: () => { window.__deshecho = true } } })
  return true
})
await page.waitForTimeout(300)
await page.locator('.toast-accion', { hasText: 'Deshacer' }).last().click({ timeout: 3000 }).catch((e) => errores.push('clic: ' + e.message.slice(0, 80)))
check('«Deshacer» se pulsa con la ficha abierta', pulsado && (await page.evaluate(() => window.__deshecho)) === true)

console.log('\n── Sin diálogos, en la página ──')
await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close() })
await page.waitForTimeout(300)
const sin = await page.evaluate(async () => {
  const { showToast } = await import('/js/toast.js')
  showToast('Sin diálogo', 'success')
  const c = document.querySelector('.toast-container')
  return { padre: c.parentElement?.tagName, arriba: c.matches(':popover-open'), top: Math.round(c.getBoundingClientRect().top), derecha: Math.round(innerWidth - c.getBoundingClientRect().right) }
})
check('sin diálogo va en la página, arriba a la derecha como siempre', sin.padre === 'BODY' && sin.arriba && sin.top === 20 && sin.derecha === 20, JSON.stringify(sin))
check('sin errores', !errores.length, errores.join(' | '))

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
