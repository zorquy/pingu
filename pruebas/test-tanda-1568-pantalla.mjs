// Tanda 1568 — El Glosario por temas y plegado (medía 10.700 px en el móvil).
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Todos los términos tienen tema ──')
const { readFileSync } = await import('node:fs')
const ids = [...readFileSync(`${RAIZ}/js/glosario-datos.js`, 'utf8').matchAll(/\{ id: '([a-z0-9]+)'/g)].map((m) => m[1])
const gl = readFileSync(`${RAIZ}/js/glosario-temas.js`, 'utf8')
const conTema = new Set([...gl.slice(gl.indexOf('export const TEMAS'), gl.indexOf('export const temaDe')).matchAll(/'([a-z0-9]+)'/g)].map((m) => m[1]))
const sin = ids.filter((i) => !conTema.has(i))
check('cada término está en un tema (si no, cae en «Jugar» sin querer)', sin.length === 0, sin.join(', '))

const b = await chromium.launch()
for (const movil of [true, false]) {
  console.log(`── ${movil ? 'Móvil' : 'PC'} ──`)
  const ctx = await contexto(b, movil, 'none', `try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}`)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/glosario`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1800)
  const d = await page.evaluate(() => ({
    n: document.querySelectorAll('details.glosario-termino').length,
    abiertos: document.querySelectorAll('details.glosario-termino[open]').length,
    temas: [...document.querySelectorAll('#glosarioTemas [data-tema-ver]')].map((b) => b.textContent.trim()),
    alto: document.documentElement.scrollHeight,
    ancho: [document.documentElement.scrollWidth, innerWidth],
    linea: !!document.querySelector('#banca .glosario-linea'),
    columnas: getComputedStyle(document.getElementById('glosarioLista')).gridTemplateColumns.split(' ').length,
  }))
  check('64 términos, todos plegados, con su primera línea', d.n === 64 && d.abiertos === 0 && d.linea, JSON.stringify(d))
  check('  …y los temas: Todos · Jugar · Cartas · Torneos · Coleccionar', d.temas.length === 5 && /^Todos/.test(d.temas[0]) && /Coleccionar/.test(d.temas[4]), d.temas.join(' | '))
  if (movil) check(`  …mide menos de la mitad que antes (10.700 px)`, d.alto < 5400, d.alto)
  else check('  …en dos columnas en el PC', d.columnas === 2, d.columnas)
  check('  …sin ensanchar la página', d.ancho[0] <= d.ancho[1], JSON.stringify(d.ancho))
  await page.click('#glosarioTemas [data-tema-ver="torneos"]')
  const t = await page.evaluate(() => [...document.querySelectorAll('details.glosario-termino')].filter((x) => !x.hidden).map((x) => x.dataset.tema))
  check('un tema deja solo los suyos', t.length > 5 && t.every((x) => x === 'torneos'), t.length)
  await page.click('#glosarioTemas [data-tema-ver=""]')
  await page.click('#banca summary')
  const ab = await page.evaluate(() => { const x = document.getElementById('banca'); return { open: x.open, ejemplo: !!x.querySelector('.glosa-ejemplo'), rel: x.querySelectorAll('.glosario-rel a').length } })
  check('tocar un término lo abre: explicación, ejemplo y relacionados', ab.open && ab.ejemplo && ab.rel > 0, JSON.stringify(ab))
  await page.fill('#glosarioBuscar', 'premio')
  await page.waitForTimeout(200)
  const busca = await page.evaluate(() => [...document.querySelectorAll('details.glosario-termino')].filter((x) => !x.hidden).map((x) => x.open))
  check('buscar deja lo que casa, y ya abierto', busca.length >= 1 && busca.length < 10 && busca.every(Boolean), JSON.stringify(busca))
  await page.fill('#glosarioBuscar', 'zzzz')
  check('  …y sin nada, lo dice', await page.locator('.glosario-vacio').count() === 1)
  await page.goto(`${BASE}/glosario#sir`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  check('un enlace a #sir abre ese término', await page.evaluate(() => document.getElementById('sir')?.open === true))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden')
process.exit(fails ? 1 : 0)
