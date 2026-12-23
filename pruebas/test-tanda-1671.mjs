// Tanda 1671 — Dos avisos de la gente. RySTCGs: las hojas de doce de un álbum son de
// cuatro a lo ancho y tres a lo alto (iban al revés). Erik: en su Android la web se
// pintaba debajo de los botones del móvil; `viewport-fit=cover` se quita en Android,
// y el iPhone y la app se quedan como estaban.
import { readFileSync, readdirSync } from 'node:fs'
import { REJILLAS, rejillaDe } from '/home/user/pingu/js/mi-coleccion/album-forma.js'
import { CLASE_MOVIL } from '/home/user/pingu/generar-barra-movil.mjs'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
// 1-12 azules (la página y alguna más), 13-16 rojas, 17-20 verdes, 21-24 azules.
const COLOR = (n) => (n <= 12 || n > 20 ? ['#2f6fb3', '#4a90d9', '#7fb8e8', '#1d4f86'][n % 4] : n <= 16 ? ['#c62828', '#e0521f', '#a3201b', '#d84315'][n % 4] : ['#2e7d32', '#55a630', '#1b5e20', '#7cb342'][n % 4])
const ES_AZUL = (n) => n <= 12 || n > 20
const svg = (n) => `<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="${COLOR(n)}"/><stop offset="1" stop-color="${COLOR(n + 1)}"/></linearGradient></defs><rect width="245" height="342" fill="url(#g)"/><circle cx="122" cy="140" r="${40 + (n % 5) * 6}" fill="#ffffff" fill-opacity="0.35"/></svg>`
const N = 24
const SETS = [{ id: 'svp', name: 'Promos Escarlata y Púrpura', serie_id: 'sv', market: 'WEST', release_date: '2023-03-31', card_count_official: 1, card_count_total: 1 }, { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: N, card_count_total: N }]
const CARTAS = Array.from({ length: N }, (_, i) => ({ id: `sv8-${i + 1}`, market: 'WEST', set_id: 'sv8', local_id: String(i + 1), name: `Chispa ${i + 1}`, name_es: `Chispa ${i + 1}`, name_search: `chispa ${i + 1}`, image_path: `sv/sv8/${i + 1}`, rarity: 'Illustration Rare', category: 'Pokemon', types: [ES_AZUL(i + 1) ? 'Water' : 'Fire'], variants: { holo: true } }))
CARTAS.push({ id: 'svp-1', market: 'WEST', set_id: 'svp', local_id: '1', name: 'Promo Pikachu', name_es: 'Promo Pikachu', name_search: 'promo pikachu', image_path: 'sv/svp/1', rarity: 'Promo' })
const COLECCION_TODA = CARTAS.map((c, i) => ({ id: `l${i}`, card_id: c.id, market: 'WEST', cantidad: 1, idioma: 'es', estado: 'NM', variante: 'holo', created_at: '2026-11-01T10:00:00Z' }))
const COLECCION = []
// Página 1: azules con el centro vacío (bolsillo 5). Página 2 vacía.
const PAGINA = [1, 2, 3, 4, null, 5, 6, 7, 8]
const ALBUMES = [
  { id: 'alb-set', user_id: 'admin-1', nombre: 'Chispas Fulgurantes', tipo: 'set', set_id: 'sv8', set_market: 'WEST', set_modo: 'todo', is_public: false, cartas: Array.from({ length: N }, (_, i) => ({ id: `sv8-${i + 1}` })), updated_at: '2026-11-21T10:00:00Z' },
  { id: 'alb-agua', user_id: 'admin-1', nombre: 'Agua y cielo', tipo: 'binder', rejilla: '3x3', paginas: 4, tapa: 'azul', is_public: false, cartas: PAGINA.map((n) => (n ? { id: `sv8-${n}` } : {})), updated_at: '2026-11-20T10:00:00Z' },
  { id: 'alb-doce', user_id: 'admin-1', nombre: 'De doce', tipo: 'binder', rejilla: '3x4', paginas: 4, tapa: 'azul', is_public: false, cartas: Array.from({ length: 24 }, (_, i) => ({ id: `sv8-${i + 1}` })), updated_at: '2026-11-20T10:00:00Z' },
  // Para ordenar: una mezcla de nueve, azules, rojas y verdes.
  { id: 'alb-mezcla', user_id: 'admin-1', nombre: 'Mezcla', tipo: 'binder', rejilla: '3x3', paginas: 2, tapa: 'roja', is_public: false, cartas: [13, 1, 17, 2, 14, 18, 3, 15, 19].map((n) => ({ id: `sv8-${n}` })), updated_at: '2026-11-19T10:00:00Z' },
]

const browser = await chromium.launch()
async function abrir(album, { movil = false, tema = 'light', VISTA = 'es' } = {}) {
  const ctx = await browser.newContext(movil ? { ...devices['iPhone 13'], locale: 'es-ES', colorScheme: tema, serviceWorkers: 'block' } : { viewport: { width: 1440, height: 1000 }, locale: 'es-ES', colorScheme: tema, serviceWorkers: 'block' })
  await ctx.addInitScript(({ SETS, CARTAS, ALBUMES, COLECCION, tema, VISTA }) => {
    window.__FAKE_SESSION__ = 'admin-1'; window.__VISTA__ = VISTA
    window.__FAKE_SETS__ = SETS; window.__FAKE_CARTAS__ = CARTAS; window.__FAKE_COLECCION__ = COLECCION; window.__FAKE_ALBUMES__ = ALBUMES
    try { localStorage.setItem('mc-vista', window.__VISTA__ || 'es'); localStorage.setItem('pokedoc-theme', tema); localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.removeItem('pd-armonia-v1') } catch {}
  }, { SETS, CARTAS, ALBUMES, COLECCION, tema, VISTA })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|pokemontcg|scrydex/, (r) => {
    const n = Number((r.request().url().match(/sv8\/(\d+)/) || [])[1] || 1)
    return r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: svg(n) })
  })
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.goto(`${BASE}/mi-coleccion.html?ver=carpetas&album=${album}`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#mcAlbArchivador .mc-hoja', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(1200)
  return { ctx, page, errores }
}

console.log('── 1. Lo puro ──')
const doce = rejillaDe('3x4')
check('la hoja de doce es de 4 × 3 y sigue llamándose 3x4 en la base', doce.columnas === 4 && doce.filas === 3 && doce.porPagina === 12)
check('las demás, cuadradas como estaban', REJILLAS.filter((r) => r.id !== '3x4').every((r) => r.id === `${r.columnas}x${r.filas}` && r.columnas === r.filas))
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const paginas = readdirSync(RAIZ).filter((f) => f.endsWith('.html')).map((f) => [f, readFileSync(`${RAIZ}/${f}`, 'utf8')]).filter(([, h]) => h.includes('PokeDocApp'))
const sin = paginas.filter(([, h]) => !h.includes("else if(/Android/.test(u))")).map(([f]) => f)
check(`las ${paginas.length} páginas lo quitan en Android`, paginas.length > 55 && !sin.length, sin.join())
check('  …y el generador escribe lo mismo que llevan', readFileSync(`${RAIZ}/index.html`, 'utf8').includes(CLASE_MOVIL))

console.log('── 2. La hoja de doce ──')
await Promise.all([true, false].map(async (movil) => {
  const lado = movil ? 'móvil' : 'PC'
  const { ctx, page, errores } = await abrir('alb-doce', { movil })
  const r = await page.evaluate(() => {
    const hoja = document.querySelector('#mcAlbArchivador .mc-hoja:has(.mc-bolsillo)'); const bs = [...hoja.querySelectorAll('.mc-bolsillo')]
    const filas = new Set(bs.map((b) => Math.round(b.getBoundingClientRect().top))).size
    return { cols: getComputedStyle(hoja).gridTemplateColumns.split(' ').length, filas, n: bs.length, ancho: Math.round(bs[0].getBoundingClientRect().width), sobra: document.documentElement.scrollWidth - innerWidth }
  })
  check(`${lado}: cuatro columnas, tres filas, doce bolsillos y nada se sale`, r.cols === 4 && r.filas === 3 && r.n === 12 && r.sobra <= 0 && r.ancho > 48, JSON.stringify(r))
  check(`${lado}: sin errores`, !errores.length, errores.join(' | '))
  if (process.env.PD_CAPS) await page.screenshot({ path: `${process.env.PD_CAPS}/doce-${movil ? 'm' : 'pc'}.png` })
  await ctx.close()
}))

console.log('── 3. El viewport de cada móvil ──')
const DE = { android: devices['Pixel 7'], iphone: devices['iPhone 13'], app: { ...devices['Pixel 7'], userAgent: devices['Pixel 7'].userAgent + ' PokeDocApp/1.0' } }
for (const [k, d] of Object.entries(DE)) {
  const ctx = await browser.newContext({ ...d, locale: 'es-ES', serviceWorkers: 'block' }); const page = await ctx.newPage()
  await page.goto(`${BASE}/index.html`, { waitUntil: 'domcontentloaded' })
  const v = await page.evaluate(() => ({ c: document.querySelector('meta[name=viewport]').content, w: innerWidth }))
  check(`${k}: ${k === 'android' ? 'sin' : 'con'} «cover» y al ancho del móvil`, /viewport-fit=cover/.test(v.c) === (k !== 'android') && v.w === d.viewport.width, JSON.stringify(v))
  await ctx.close()
}
await browser.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
