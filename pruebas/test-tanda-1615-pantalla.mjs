// Tanda 1615 — «Añadir» en un álbum de set (RySTCGs en el foro: «añadir más cartas,
// por la gente que pone las promos de esa colección»). Ya se podía, pero en el móvil
// era una lupa sola y parecía «buscar»: ahora «+ Añadir», con la palabra, y la carta
// va detrás del set.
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

for (const movil of [true, false]) {
  const lado = movil ? 'móvil' : 'PC'
  const { ctx, page, errores } = await abrir('alb-set', { movil })
  const b = await page.evaluate(() => { const x = document.getElementById('mcAlbBuscarAbrir'); const t = x?.querySelector('.mc-chip-texto'); return x && { texto: t?.textContent, vePalabra: t ? getComputedStyle(t).display !== 'none' && t.getBoundingClientRect().width > 0 : false, icono: x.dataset.icono, svg: !!x.querySelector('svg') } })
  check(`${lado}: en el álbum de set, «Añadir» con su «+» y la palabra a la vista`, b && b.texto === 'Añadir' && b.vePalabra && b.icono === 'plus' && b.svg, JSON.stringify(b))
  await page.click('#mcAlbBuscarAbrir')
  await page.waitForTimeout(500)
  await page.fill('#mcBuscarTodo', 'promo')
  await page.waitForTimeout(1300)
  await page.click('#mcBuscarResultados [data-carta="svp-1"]').catch(() => {})
  await page.waitForTimeout(900)
  const ids = await page.evaluate(() => (window.__TABLAS__?.user_albums || []).find((a) => a.id === 'alb-set')?.cartas?.map((c) => c?.id || null) || [])
  check(`${lado}: la promo va al final, detrás de las ${N} del set`, ids.length === N + 1 && ids[N] === 'svp-1' && ids[0] === 'sv8-1', ids.slice(-3).join(','))
  check(`${lado}: …y el aviso dice dónde ha caído`, /al final del álbum, detrás del set/.test(await page.textContent('body')))
  check(`${lado}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
await browser.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
