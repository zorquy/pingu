// Tanda 1744 — la portada de un álbum se elige entre TODAS sus cartas. Antes la web enseñaba las 40 primeras.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892', FOTOS = process.env.FOTOS
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 260) : ''}`) }
const N = 205
const CARTAS = Array.from({ length: N }, (_, i) => ({ id: `sv8-${i + 1}`, market: 'WEST', set_id: 'sv8', local_id: String(i + 1), name: i === 203 ? 'Umbreon ex' : `Carta ${i + 1}`, name_es: i === 203 ? 'Umbreon ex' : `Carta ${i + 1}`, image_path: `x/${i + 1}`, rarity: 'Common', category: 'Pokemon', variants: { normal: true } }))
const ALBUMES = [
  { id: 'alb-1', user_id: 'admin-1', nombre: 'Muy lleno', descripcion: null, cartas: CARTAS.map((c) => ({ id: c.id })), is_public: false, tipo: 'binder', rejilla: '3x3', paginas: 25, tapa: 'azul', portada: 'sv8-150', estilo: {}, updated_at: '2026-12-20T10:00:00Z' },
  { id: 'alb-2', user_id: 'admin-1', nombre: 'Pequeño', descripcion: null, cartas: [{ id: 'sv8-1' }, { id: 'sv8-2' }], is_public: false, tipo: 'binder', rejilla: '3x3', paginas: 2, tapa: 'rojo', portada: null, estilo: {}, updated_at: '2026-12-19T10:00:00Z' },
]
const b = await chromium.launch()
async function caso(nombre, movil) {
  const ctx = await b.newContext(movil ? { ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block' } : { viewport: { width: 1280, height: 900 }, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    window.__FAKE_SETS__ = [{ id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 205, card_count_total: 205 }]
    window.__FAKE_CARTAS__ = d.CARTAS; window.__FAKE_COLECCION__ = [{ id: 'l1', user_id: 'admin-1', card_id: 'sv8-1', market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1 }]
    window.__FAKE_ALBUMES__ = d.ALBUMES; window.__FAKE_PRECIOS__ = []
    try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.setItem('pokedoc-onboarding', '1') } catch {}
  }, { CARTAS, ALBUMES })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitless|jsdelivr|githubusercontent/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#68a"/></svg>' }))
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage(); const errores = []; page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/mi-coleccion.html?ver=carpetas`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-album-menu="alb-1"]', { timeout: 9000 })
  const abrir = async (id) => { await page.click(`[data-album-menu="${id}"] > summary`); await page.click(`[data-album-menu="${id}"] [data-album-accion="editar"]`); await page.waitForSelector('#mcAlbEdit[open]'); await page.click('[data-albe-pestania="aspecto"]'); await page.waitForTimeout(250) }
  const mira = () => page.evaluate(() => { const c = document.getElementById('mcAlbEditPortadas'), t = document.getElementById('mcAlbEditPortadaTodas'), q = document.getElementById('mcAlbEditPortadaBuscar'), v = (e) => e.getClientRects().length > 0; return { ids: [...c.querySelectorAll('[data-portada]')].map((x) => x.dataset.portada), puesta: c.querySelector('[aria-pressed="true"]')?.dataset.portada, boton: v(t) ? t.textContent : null, alto: Math.round(t.getBoundingClientRect().height), buscador: v(q), ancho: document.documentElement.scrollWidth <= innerWidth, cabe: c.getBoundingClientRect().height } })
  await abrir('alb-1')
  let m = await mira()
  check(`${nombre}: la tira empieza por la puesta aunque sea la 150, y hay «Elegir entre las 205»`, m.ids[1] === 'sv8-150' && m.puesta === 'sv8-150' && m.ids.length === 13 && m.boton === 'Elegir entre las 205', JSON.stringify(m).slice(0, 200))
  check(`${nombre}: el botón mide 44 o más`, m.alto >= 44, m.alto)
  if (FOTOS) { await page.locator('#mcAlbEditPortadas').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${FOTOS}/web-${nombre}-tira.png` }) }
  await page.click('#mcAlbEditPortadaTodas'); await page.waitForTimeout(500)
  m = await mira()
  check(`${nombre}: salen las 205 y «Ninguna», con buscador, en una caja que no se sale`, m.ids.length === 206 && m.buscador && m.boton === null && m.cabe <= 425 && m.ancho, JSON.stringify({ n: m.ids.length, cabe: m.cabe }))
  if (FOTOS) { await page.locator('#mcAlbEditPortadas').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${FOTOS}/web-${nombre}-todas.png` }) }
  await page.fill('#mcAlbEditPortadaBuscar', 'umbreon'); await page.press('#mcAlbEditPortadaBuscar', 'Enter'); await page.waitForTimeout(150)
  m = await mira()
  check(`${nombre}: buscar deja la que es, y Intro no guarda`, m.ids.join() === 'sv8-204' && await page.evaluate(() => document.getElementById('mcAlbEdit').open), m.ids.join())
  await page.fill('#mcAlbEditPortadaBuscar', 'zzz'); await page.waitForTimeout(100)
  check(`${nombre}: si no hay ninguna, lo dice`, (await page.textContent('#mcAlbEditPortadas')).includes('Ninguna carta así'))
  await page.fill('#mcAlbEditPortadaBuscar', 'umbreon'); await page.click('#mcAlbEditPortadas [data-portada="sv8-204"]'); await page.waitForTimeout(200)
  m = await mira()
  check(`${nombre}: al elegir vuelve la tira con ella delante`, m.ids[1] === 'sv8-204' && m.puesta === 'sv8-204' && !m.buscador && Boolean(m.boton), JSON.stringify(m).slice(0, 160))
  await page.click('#mcAlbEditGuardar'); await page.waitForTimeout(700)
  await abrir('alb-1'); m = await mira()
  check(`${nombre}: queda guardada`, m.puesta === 'sv8-204', m.puesta)
  await page.click('#mcAlbEditCerrar'); await page.waitForTimeout(150)
  await abrir('alb-2'); m = await mira()
  check(`${nombre}: un álbum de dos cartas no lleva botón`, m.boton === null && m.ids.length === 3, JSON.stringify(m.ids))
  check(`${nombre}: sin errores`, errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await Promise.all([caso('pc', false), caso('movil', true)])
await b.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN'); process.exit(fails ? 1 : 0)
