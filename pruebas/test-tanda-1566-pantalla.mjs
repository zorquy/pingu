// Tanda 1566 — Aprender con las guías en portadas (PINGU: «las guías se
// muestran así como una lista. Está horrible») y Jugar con los torneos como en
// Terminados, 3 y el resto en un desplegable.
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

const b = await chromium.launch()
for (const movil of [true, false]) {
  console.log(`── Tu perfil · ${movil ? 'móvil' : 'PC'} ──`)
  const ctx = await contexto(b, movil, 'user-1', () => { try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {} })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/perfil.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.evaluate(() => document.querySelector('[data-pgrupo="aprender"]')?.click())
  await page.waitForTimeout(1000)
  const g = await page.evaluate(() => {
    const tarjetas = [...document.querySelectorAll('#myGuidesList .mi-guia')]
    const vistas = tarjetas.filter((t) => t.getBoundingClientRect().width > 0)
    const cols = new Set(vistas.map((t) => Math.round(t.getBoundingClientRect().left))).size
    return { n: tarjetas.length, vistas: vistas.length, cols, portada: vistas.every((t) => t.querySelector('.guia-tarjeta .guia-arte')), menuOculto: vistas.every((t) => t.querySelector('.mi-guia-menu')?.hidden), filasViejas: document.querySelectorAll('.my-guide-row').length, ver: !!document.querySelector('[data-mis-guias-todas]'), ancho: [document.documentElement.scrollWidth, innerWidth] }
  })
  check('tus guías, en portadas', g.n > 0 && g.portada && g.filasViejas === 0, JSON.stringify(g))
  check(`  …${movil ? 'dos' : 'cuatro'} por fila`, g.cols === Math.min(movil ? 2 : 4, g.vistas), JSON.stringify(g))
  check('  …4 a la vista y «Ver las N» si hay más', g.vistas === Math.min(4, g.n) && g.ver === g.n > 4, JSON.stringify(g))
  check('  …con el menú «⋯» cerrado', g.menuOculto)
  await page.click('#myGuidesList [data-mi-guia-menu]')
  const menu = await page.evaluate(() => { const m = document.querySelector('#myGuidesList .mi-guia-menu'); return { abierto: !m.hidden, texto: m.innerText.replace(/\s+/g, ' ').trim(), aria: document.querySelector('#myGuidesList [data-mi-guia-menu]').getAttribute('aria-expanded') } })
  check('«⋯» abre Ver / Editar', menu.abierto && /Ver|Vista previa/.test(menu.texto) && menu.aria === 'true', JSON.stringify(menu))
  await page.click('#myGuidesList [data-mi-guia-menu]')
  check('  …y se cierra al tocarlo otra vez', await page.evaluate(() => document.querySelector('#myGuidesList .mi-guia-menu').hidden))
  check('sin ensanchar la página', g.ancho[0] <= g.ancho[1], JSON.stringify(g.ancho))

  await page.evaluate(() => document.querySelector('[data-pgrupo="jugar"]')?.click())
  await page.waitForTimeout(1500)
  const j = await page.evaluate(() => {
    const filas = [...document.querySelectorAll('.ptf')]
    const jugados = [...document.querySelectorAll('.mis-torneos-grupo')].find((h) => /Jugados/.test(h.textContent))
    const despl = document.querySelector('.ptf-mas')
    return { filas: filas.length, conFecha: filas.every((f) => f.querySelector('.ptf-fecha b')), conLogo: filas.every((f) => f.querySelector('.ptf-logo')), enlaces: filas.every((f) => /\/torneo\?slug=/.test(f.getAttribute('href'))), jugados: !!jugados, desplegable: !!despl, visiblesJugados: jugados ? jugados.nextElementSibling.querySelectorAll('.ptf').length : 0, viejas: document.querySelectorAll('.mis-torneos-fila').length, ancho: [document.documentElement.scrollWidth, innerWidth] }
  })
  check('los torneos en filas con fecha, logo y enlace', j.filas > 0 && j.conFecha && j.conLogo && j.enlaces && j.viejas === 0, JSON.stringify(j))
  check('  …de los jugados, 3 a la vista como mucho', !j.jugados || j.visiblesJugados <= 3, JSON.stringify(j))
  check('  …sin ensanchar la página', j.ancho[0] <= j.ancho[1], JSON.stringify(j.ancho))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden')
process.exit(fails ? 1 : 0)
