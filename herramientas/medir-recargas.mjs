// Cuántas veces una página TIRA y REHACE lo que ya enseñaba al cargar
// (PINGU: «el panel carga el gráfico y todas las cartas y después hace como
// otra carga»). Un salto (CLS) solo mide lo que se mueve; esto mide lo que se
// pinta dos veces aunque no se mueva: una zona que ya tenía contenido de
// verdad (no esqueleto) y lo pierde para volver a ponerlo, y las imágenes que
// se vuelven a meter (en el móvil, un parpadeo en blanco).
// Dos pasadas por página: la primera visita y la VUELTA (con lo guardado en
// el navegador, que es lo que ve quien entra cada día). Tanda 1525.
//
//   node medir-recargas.mjs                 # todas
//   node medir-recargas.mjs /mi-coleccion   # solo esa
//   PD_JSON=salida.json node medir-recargas.mjs
import { writeFileSync } from 'node:fs'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { sembrar } from '../pruebas/fixtures-app.mjs'
const PAGINAS = [
  '/index.html', '/aprender', '/guia?slug=guia-0', '/curso', '/noticias', '/foro', '/tema?id=tema-1', '/torneos', '/torneo?slug=torneo-0',
  '/mis-partidas', '/mazos', '/constructor', '/meta', '/cartas', '/cartas?ver=album', '/mi-coleccion', '/mi-coleccion?ver=cartas',
  '/mi-coleccion?ver=album&set=sv08', '/mi-coleccion?ver=pokedex', '/mi-coleccion?ver=carpetas', '/carta?id=sv08-1', '/perfil', '/usuario?u=Ash',
  '/usuarios', '/mensajes', '/retos', '/carta-del-dia', '/lanzamientos', '/buscar?q=pikachu', '/ajustes', '/novedades', '/glosario',
  '/mi-coleccion?ver=buscar&q=char', '/mi-coleccion?ver=mercado', '/mi-coleccion?ver=deseos', '/tu-2026',
]

const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RETRASO = Number(process.env.PD_RETRASO || 500)
const ESPERA = Number(process.env.PD_ESPERA || 6000)
const rutas = process.argv.slice(2).length ? process.argv.slice(2) : PAGINAS
const b = await chromium.launch()
const res = []
function instrumentar(ms) {
  const siempre = new Proxy({}, { get: () => ms })
  window.__FAKE_RETRASO__ = siempre
  window.__RPC_RETRASO__ = siempre
  try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.setItem('sb-prueba-auth-token', JSON.stringify({ user: { id: 'user-1' } })) } catch {}
  window.__rehechos = []
  window.__saltos = 0
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__saltos += e.value }).observe({ type: 'layout-shift', buffered: true })
  const nombre = (n) => n && n.tagName ? `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${!n.id && n.classList?.length ? '.' + [...n.classList].slice(0, 2).join('.') : ''}` : '?'
  // Esqueletos y avisos de «cargando» no cuentan: quitarlos es lo que toca.
  const esEspera = (n) => n.nodeType === 1 && (n.matches?.('.skeleton, [class*="esqueleto"], [aria-busy="true"], .cargando, .mc-cargando') || n.querySelector?.('.skeleton, [class*="esqueleto"]'))
  const obs = new MutationObserver((lista) => {
    const porSitio = new Map()
    for (const m of lista) {
      if (m.type !== 'childList') continue
      let quitados = 0, imgs = 0, puestos = 0
      for (const n of m.removedNodes) if (n.nodeType === 1 && !esEspera(n)) quitados += 1 + n.getElementsByTagName('*').length
      for (const n of m.addedNodes) if (n.nodeType === 1) { puestos += 1 + n.getElementsByTagName('*').length; imgs += (n.tagName === 'IMG' ? 1 : 0) + n.getElementsByTagName('img').length }
      if (quitados < 12 || puestos < 6) continue
      const k = nombre(m.target)
      const v = porSitio.get(k) || { quitados: 0, puestos: 0, imgs: 0 }
      v.quitados += quitados; v.puestos += puestos; v.imgs += imgs
      porSitio.set(k, v)
    }
    const t = Math.round(performance.now())
    for (const [sitio, v] of porSitio) window.__rehechos.push({ t, sitio, ...v })
  })
  document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, { childList: true, subtree: true }))
}
for (const ruta of rutas) {
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.addInitScript(instrumentar, RETRASO)
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|r2\.limitlesstcg|raw\.githubusercontent|api\.tcgdex\.net|images\.pokemontcg|digitaloceanspaces/, (r) => setTimeout(() => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="825"/>' }).catch(() => {}), RETRASO))
  await ctx.route(/\/\.netlify\/functions\//, (r) => setTimeout(() => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }).catch(() => {}), RETRASO))
  const page = await ctx.newPage()
  const fila = { ruta }
  for (const pasada of ['primera', 'vuelta']) {
    const errores = []
    const onErr = (e) => errores.push(String(e).slice(0, 100))
    page.on('pageerror', onErr)
    try {
      if (pasada === 'primera') await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded', timeout: 15000 })
      else await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 })
      await page.waitForTimeout(ESPERA)
      const { rehechos, saltos } = await page.evaluate(() => ({ rehechos: window.__rehechos, saltos: window.__saltos }))
      // Una zona «rehecha» es la que tira contenido de verdad DESPUÉS de haber
      // pintado: el primer relleno no cuenta (es lo normal).
      const visto = new Map()
      for (const r of rehechos) visto.set(r.sitio, [...(visto.get(r.sitio) || []), r])
      const zonas = [...visto.entries()].map(([sitio, rs]) => ({ sitio, veces: rs.length, quitados: rs.reduce((n, r) => n + r.quitados, 0), imgs: rs.reduce((n, r) => n + r.imgs, 0), tiempos: rs.map((r) => r.t) }))
        .sort((a, b2) => b2.quitados - a.quitados)
      fila[pasada] = { repintados: rehechos.length, imgsOtraVez: rehechos.reduce((n, r) => n + r.imgs, 0), cls: Number(saltos.toFixed(3)), zonas: zonas.slice(0, 5), errores }
    } catch (e) { fila[pasada] = { error: String(e.message).slice(0, 100) } }
    page.off('pageerror', onErr)
  }
  res.push(fila)
  const f = (p) => p?.error ? `ERROR` : `${String(p.repintados).padStart(3)} rehechos ${String(p.imgsOtraVez).padStart(4)} imgs  cls ${p.cls.toFixed(3)}`
  console.log(`${ruta.padEnd(28)} 1ª: ${f(fila.primera)} | vuelta: ${f(fila.vuelta)}  ${(fila.vuelta?.zonas || []).slice(0, 3).map((z) => `${z.sitio}×${z.veces}`).join(' ')}`)
  await ctx.close()
}
await b.close()
if (process.env.PD_JSON) writeFileSync(process.env.PD_JSON, JSON.stringify(res, null, 1))
