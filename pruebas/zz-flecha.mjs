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
const N = 72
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

const OUT = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/flecha'
const PROP = {
  hoy: '',
  // A: una barra fija debajo del álbum, botones grandes, nada encima de las cartas.
  a: `
    .mc-archivador-caja .mc-tira-flecha { display: none !important; }
    .zz-barra { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; margin: 0 auto 10px; max-width: 560px; }
    .zz-barra button { height: 48px; border-radius: 999px; border: 1px solid var(--border); background: var(--white); color: var(--text); font: inherit; font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 0 14px; }
    .zz-barra button.sig { background: var(--acento); color: var(--acento-texto); border-color: transparent; }
    .zz-barra .pag { font-weight: 800; font-size: 14px; color: var(--text-mid); text-align: center; white-space: nowrap; }
    .mc-album-paginas { display: none !important; }
  `,
  // B: flechas FUERA del álbum, en el margen, fijas a media altura de la pantalla.
  b: `
    .mc-archivador-caja { padding: 0 26px; } .mc-archivador-caja .mc-tira-flecha { display: grid !important; }
    .mc-archivador-caja .mc-tira-flecha { position: fixed; top: 50%; width: 24px !important; height: 88px !important; border-radius: 999px; font-size: 26px !important; background: var(--acento) !important; color: var(--acento-texto) !important; border: 0 !important; box-shadow: none !important; }
    .mc-archivador-caja .mc-tira-izq { left: max(4px, calc(50% - 300px)) !important; }
    .mc-archivador-caja .mc-tira-der { right: max(4px, calc(50% - 300px)) !important; }
  `,
}
const BARRA = `<div class="zz-barra"><button type="button">‹ Anterior</button><span class="pag">Página 2 de 8</span><button type="button" class="sig">Siguiente ›</button></div>`
for (const movil of [true, false]) {
  for (const [k, css] of Object.entries(PROP)) {
    if (process.env.SOLO && process.env.SOLO !== `${k}-${movil ? 'movil' : 'pc'}`) continue
    const { ctx, page } = await abrir('alb-set', { movil, tema: 'dark' })
    // A la página 2, como en la captura (las fotos tardan: un respiro).
    await page.evaluate(() => document.getElementById('mcAlbSiguiente')?.click())
    await page.waitForTimeout(1500)
    if (css) await page.addStyleTag({ content: css })
    if (k === 'b' && !movil) await page.addStyleTag({ content: '.mc-archivador-caja { padding: 0 !important; overflow: visible; } .mc-archivador-caja .mc-tira-flecha { position: absolute !important; top: 50% !important; } .mc-archivador-caja .mc-tira-izq { left: -40px !important; } .mc-archivador-caja .mc-tira-der { right: -40px !important; }' })
    if (k === 'a') await page.evaluate((h) => document.querySelector('.mc-archivador-caja')?.insertAdjacentHTML('beforebegin', h), BARRA)
    await page.waitForTimeout(500)
    const caja = await page.$('#mcAlbumesDetalle')
    await page.evaluate((m) => document.querySelector('.mc-archivador-caja')?.scrollIntoView({ block: 'start' }), movil)
    await page.evaluate(() => window.scrollBy(0, -150))
    await page.screenshot({ path: `${OUT}/${k}-${movil ? 'movil' : 'pc'}.png` })
    await ctx.close()
  }
}
await browser.close()
