// Tanda 1553 — Los seis seguidos (PINGU eligió la D de «Repaso de la web»:
// «todas menos E y F»). En /retos, arriba:
//   · la semana (de lunes a domingo) con una llamita por día jugado, «Hoy»
//     marcado y lo que viene en tenue; sin cuenta, de lo que apunta el
//     navegador; con cuenta, de la base;
//   · «Empezar los seis» / «Seguir: quedan N» al siguiente reto sin hacer, con
//     su nombre debajo; con los seis hechos, no sale;
//   · en el móvil, sin ensanchar la página.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const hoy = new Date().toISOString().slice(0, 10)
const dia = (n) => new Date(Date.parse(`${hoy}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const lunes = dia(-((new Date(`${hoy}T00:00:00Z`).getUTCDay() + 6) % 7))
const enSemana = (d) => d >= lunes && d <= hoy
const browser = await chromium.launch()
async function abrir({ local = {}, sesion = 'none', rpc = {}, movil = true } = {}) {
  const ctx = await browser.newContext(movil ? { ...devices['iPhone 13'], locale: 'es-ES' } : { viewport: { width: 1280, height: 900 }, locale: 'es-ES' })
  await ctx.addInitScript(([s, l, rp]) => {
    window.__FAKE_SESSION__ = s
    window.__RPC_RESPUESTAS__ = rp
    for (const k of Object.keys(localStorage)) if (k.startsWith('pokedoc-') && k !== 'pokedoc-theme') localStorage.removeItem(k)
    for (const [k, v] of Object.entries(l)) localStorage.setItem(k, JSON.stringify(v))
  }, [sesion, local, rpc])
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/retos.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1800)
  return { ctx, page, errores }
}
const semana = (page) => page.$$eval('.rt-sem-dia', (ds) => ds.map((d) => `${d.querySelector('small').textContent}${d.classList.contains('si') ? '*' : ''}`))

console.log('── 1. Sin cuenta ──')
{
  const { ctx, page, errores } = await abrir()
  const s = await semana(page)
  check('la semana: siete días con «Hoy», sin llamitas', s.length === 7 && s.includes('Hoy') && !s.some((x) => x.endsWith('*')), s.join(' '))
  check('«Empezar los seis», al primero', (await page.locator('.rt-seguir span').textContent()) === 'Empezar los seis' && (await page.locator('.rt-seguir').getAttribute('href')) === '/carta-del-dia')
  await ctx.close()
}
{
  const ayer = dia(-1)
  const { ctx, page, errores } = await abrir({ local: { 'pokedoc-carta-del-dia': { dia: hoy, acertada: true, intentos: [{}, {}] }, 'pokedoc-carta-del-dia-acertados': [hoy], 'pokedoc-parejas-jugados': [ayer] } })
  const s = await semana(page)
  const esperadas = 1 + (enSemana(ayer) ? 1 : 0)
  check('con la carta hecha: llamita hoy (y ayer, si es de esta semana)', s.filter((x) => x.endsWith('*')).length === esperadas && s.includes('Hoy*'), s.join(' '))
  check('  …lo que viene, tenue', (await page.locator('.rt-sem-dia.luego').count()) === 7 - s.indexOf('Hoy*') - 1)
  check('«Seguir: quedan 5», a «¿Más caro?», con su nombre', (await page.locator('.rt-seguir span').textContent()) === 'Seguir: quedan 5' && (await page.locator('.rt-seguir').getAttribute('href')) === '/mas-caro' && /Más caro/.test(await page.locator('.rt-seguir small').textContent()))
  const r = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, seguir: Math.round(document.querySelector('.rt-seguir').getBoundingClientRect().bottom), lista: Math.round(document.querySelector('#rtLista').getBoundingClientRect().top) }))
  check('  …en el móvil, sin ensanchar y antes de los retos', r.ancho <= 390 && r.seguir < r.lista, JSON.stringify(r))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1553-movil.png` })
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
console.log('── 2. Con cuenta ──')
{
  const hecho = { aciertos: 1, total: 1, intentos: 1, acertada: true, xp: 20 }
  const numeros = { dias: { [hoy]: 6, [dia(-2)]: 3 }, racha: 1, mejorRacha: 3, diasPerfectos: 1, jugados: 9, xpHoy: 150, hoy: { carta: hecho, caro: { aciertos: 5, total: 5, tira: [true, true, true, true, true], xp: 30 }, silueta: hecho, ordena: hecho, expansion: { aciertos: 5, total: 5, xp: 20 }, parejas: { aciertos: 6, total: 6, intentos: 8, xp: 20 } } }
  const { ctx, page, errores } = await abrir({ sesion: 'admin-1', rpc: { retos_mis_numeros: numeros }, movil: false })
  await page.waitForTimeout(800)
  const s = await semana(page)
  check('la semana sale de la base', s.includes('Hoy*') && s.filter((x) => x.endsWith('*')).length === 1 + (enSemana(dia(-2)) ? 1 : 0), s.join(' '))
  check('con los seis hechos no hay «Seguir»', (await page.locator('.rt-seguir').count()) === 0)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1553-pc.png` })
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
