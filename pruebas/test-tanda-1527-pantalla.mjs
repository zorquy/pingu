// Tanda 1527 en el navegador: /admin → Analítica → Técnico, «Lo que tarda de
// verdad», solo móvil, de peor a mejor y con lo que empeora arriba.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const MOVIL = [
  { path: '/foro', visitas: 300, lcp_p75: 1800, inp_p75: 90, cls_p75: 0.02, visitas_antes: 280, lcp_antes: 1750, inp_antes: 90, cls_antes: 0.02 },
  { path: '/mi-coleccion', visitas: 120, lcp_p75: 4300, inp_p75: 320, cls_p75: 0.12, visitas_antes: 110, lcp_antes: 3500, inp_antes: 300, cls_antes: 0.03 },
  { path: '/rara', visitas: 3, lcp_p75: 9000, inp_p75: 900, cls_p75: 0.5, visitas_antes: 0, lcp_antes: null, inp_antes: null, cls_antes: null },
  { path: '/carta', visitas: 200, lcp_p75: 3100, inp_p75: 150, cls_p75: 0.01, visitas_antes: 190, lcp_antes: 3200, inp_antes: 150, cls_antes: 0.01 },
]
const PC = [{ path: '/torneos', visitas: 90, lcp_p75: 1200, inp_p75: 60, cls_p75: 0, visitas_antes: 80, lcp_antes: 1200, inp_antes: 60, cls_antes: 0 }]

async function abrir({ sinMigracion = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } })
  await ctx.addInitScript(([m, pc, sin]) => {
    window.__FAKE_SESSION__ = 'admin-1'
    window.__PEDIDAS_1527__ = []
    window.__RPC_RESPUESTAS__ = {
      vitales_comparar: (a) => { window.__PEDIDAS_1527__.push(a); return a.p_movil === true ? m : a.p_movil === false ? pc : [...m, ...pc] },
      vitales_resumen: [{ path: '/foro', visitas: 9, lcp_p75: 1800, inp_p75: 90, cls_p75: 0.02, movil_pct: 70 }],
    }
    if (sin) window.__RPC_ERRORES__ = { vitales_comparar: { code: 'PGRST202', message: 'Could not find the function public.vitales_comparar' } }
    try { localStorage.setItem('pd-admin-analitica', 'tecnico') } catch {}
  }, [MOVIL, PC, sinMigracion])
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await p.goto(`${BASE}/admin/`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2200)
  await p.locator('[data-section="analytics"]').click()
  await p.waitForTimeout(500)
  await p.locator('[data-an-pestana="tecnico"]').click().catch(() => {})
  await p.waitForTimeout(800)
  return { p, ctx, errores }
}

const b = await chromium.launch()
console.log('── 1. Con la migración ──')
{
  const { p, ctx, errores } = await abrir()
  check('sin errores', !errores.length, errores.join(' | '))
  const pedidas = await p.evaluate(() => window.__PEDIDAS_1527__)
  check('pide solo móvil, con el periodo del panel', pedidas[0]?.p_movil === true && Number.isInteger(pedidas[0]?.p_dias), JSON.stringify(pedidas))
  const filas = await p.$$eval('#analyticsVitales tbody tr td:first-child', (t) => t.map((x) => x.textContent.trim()))
  check('de peor a mejor, y la de pocas medidas al final', filas.join(' ') === '/mi-coleccion /carta /foro /rara', filas.join(' '))
  check('  …la de pocas medidas, en gris', await p.locator('#analyticsVitales tr.vitales-pocas').count() === 1)
  const aviso = await p.locator('.vitales-aviso').innerText().catch(() => '')
  check('el aviso de arriba dice qué ha empeorado y cuánto', /Va peor/.test(aviso) && /\/mi-coleccion tarda más en verse \(\+0,8 s\) y salta más al cargar \(\+0,09\)/.test(aviso) && !/\/carta|\/foro/.test(aviso), aviso)
  const cambio = await p.locator('#analyticsVitales tbody tr').first().locator('.vital-peor').allInnerTexts()
  check('  …y en la tabla, el cambio en rojo debajo de la cifra', cambio.join(' ') === '+0,8 s +0,09', cambio.join(' '))
  check('el chip «Móvil» empieza puesto', (await p.locator('[data-vitales-ver="movil"]').getAttribute('aria-pressed')) === 'true')
  await p.locator('[data-vitales-ver="pc"]').click()
  await p.waitForTimeout(400)
  const pc = await p.$$eval('#analyticsVitales tbody tr td:first-child', (t) => t.map((x) => x.textContent.trim()))
  check('«PC» pide lo de PC y lo pinta, sin aviso', pc.join(' ') === '/torneos' && !(await p.locator('.vitales-aviso').count()) && (await p.evaluate(() => window.__PEDIDAS_1527__.at(-1).p_movil)) === false, pc.join(' '))
  await p.locator('[data-vitales-ver="todo"]').click()
  await p.waitForTimeout(400)
  check('«Todo» pide sin filtro (nulo)', (await p.evaluate(() => window.__PEDIDAS_1527__.at(-1).p_movil)) === null)
  await ctx.close()
}
console.log('\n── 2. Sin la migración ──')
{
  const { p, ctx, errores } = await abrir({ sinMigracion: true })
  check('sin errores', !errores.length, errores.join(' | '))
  const txt = await p.locator('#analyticsVitales').innerText()
  check('la tabla de antes, y dice qué migración falta', /\/foro/.test(txt) && /supabase-migration-1527-velocidad-movil\.sql/.test(txt), txt.slice(0, 200))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
