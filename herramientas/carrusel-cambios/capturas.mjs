// Capturas REALES de Cruces, proponer paso a paso y la propuesta recibida en un
// móvil (390×844, oscuro), con las fotos de verdad de TCGdex, para el carrusel.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const S = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/carrusel-cambios/arte'
const BASE = 'http://localhost:8892'
const SETS = [
  { id: 'swsh7', name: 'Cielos Evolutivos', serie_id: 'swsh', market: 'WEST', release_date: '2021-08-27', card_count_official: 203 },
  { id: 'sv3pt5', name: '151', serie_id: 'sv', market: 'WEST', release_date: '2023-09-22', card_count_official: 165, tcg_online_code: 'MEW' },
  { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 },
  { id: 'sv2', name: 'Evoluciones en Paldea', serie_id: 'sv', market: 'WEST', release_date: '2023-06-09', card_count_official: 193 },
  { id: 'sv4pt5', name: 'Destino de Paldea', serie_id: 'sv', market: 'WEST', release_date: '2024-01-26', card_count_official: 91 },
]
const setDe = (id) => SETS.find((s) => s.id === id)
const carta = (id, set, n, nombre, ruta) => ({ id, market: 'WEST', set_id: set, local_id: String(n), name: nombre, name_es: nombre, image_path: ruta, rarity: 'Special Illustration Rare', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: set, name: setDe(set).name, serie_id: setDe(set).serie_id, release_date: setDe(set).release_date } })
const CARTAS = [
  carta('swsh7-215', 'swsh7', 215, 'Umbreon VMAX', 'swsh/swsh7/215'),
  carta('sv3pt5-199', 'sv3pt5', 199, 'Charizard ex', 'sv/sv03.5/199'),
  carta('sv8-238', 'sv8', 238, 'Pikachu ex', 'sv/sv08/238'),
  carta('sv2-269', 'sv2', 269, 'Iono', 'sv/sv02/269'),
  carta('sv3pt5-151', 'sv3pt5', 151, 'Mew ex', 'sv/sv03.5/151'),
  carta('sv3pt5-205', 'sv3pt5', 205, 'Mew ex', 'sv/sv03.5/205'),
  carta('sv4pt5-232', 'sv4pt5', 232, 'Mew ex', 'sv/sv04.5/232'),
]
const U = (n) => `user-${n}`
const PERFILES = [{ id: 'admin-1', username: 'pingu' }, { id: U(1), username: 'lucia_tcg', display_name: 'Lucía' }, { id: U(2), username: 'danipoke', display_name: 'Dani' }, { id: U(3), username: 'marta.jp', display_name: 'Marta' }, { id: U(4), username: 'iker_ex', display_name: 'Íker' }]
const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const linea = (id, user, card, cambio, h, o = {}) => ({ id, user_id: user, card_id: card, market: 'WEST', cantidad: Math.max(1, cambio), cambio, idioma: 'es', estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: hace(h), ...o })
const COLECCION = [
  linea('m1', 'admin-1', 'sv3pt5-205', 1, 1), linea('m2', 'admin-1', 'sv2-269', 1, 1, { cantidad: 3, estado: 'EX' }), linea('m3', 'admin-1', 'sv4pt5-232', 1, 2),
  linea('o1', U(1), 'swsh7-215', 1, 2), linea('o2', U(4), 'sv8-238', 1, 3), linea('o3', U(3), 'sv3pt5-199', 1, 5),
]
// Lucía da Umbreon y busca mi Mew (cambio); Dani busca mi Iono (te compra);
// Marta da el Charizard que busco y no busca nada mío (te vende).
const DESEOS = [
  { id: 'd1', user_id: 'admin-1', card_id: 'swsh7-215', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
  { id: 'd4', user_id: 'admin-1', card_id: 'sv3pt5-199', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
  { id: 'd2', user_id: U(1), card_id: 'sv3pt5-205', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
  { id: 'd3', user_id: U(2), card_id: 'sv2-269', idioma: 'es', prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
]
const PRECIOS = [{ card_id: 'swsh7-215', cm_low: 612 }, { card_id: 'sv3pt5-199', cm_low: 118.5 }, { card_id: 'sv8-238', cm_low: 84.9 }, { card_id: 'sv2-269', cm_low: 42 }, { card_id: 'sv3pt5-205', cm_low: 21.4 }, { card_id: 'sv3pt5-151', cm_low: 3.2 }, { card_id: 'sv4pt5-232', cm_low: 38 }]
// La propuesta que me llega: Íker me cambia su Pikachu ex por mi Mew ex dorado.
const oferta = (id, o) => ({ id, version: 1, anterior: null, dinero: 0, dinero_paga: null, dinero_como: null, nota: null, conversacion: `conv-${id}`, aceptada_at: null, recibido_de_at: null, recibido_para_at: null, hecha_at: null, deshacer_hasta: null, movimientos: null, confirmacion: null, envio: 'correo', envio_tipo: null, envio_precio: 0, enviado_de_at: null, enviado_para_at: null, seguimiento_de: null, seguimiento_para: null, updated_at: hace(1), ...o })
const OFERTAS = [oferta('o4', { de: U(4), para: 'admin-1', estado: 'enviada', created_at: hace(3), dinero: 30, dinero_paga: 'de', dinero_como: 'bizum', nota: '¿Te va? Te pongo 30 € encima y lo mando mañana' })]
const item = (n, of, quien, card_id, precio) => ({ id: `i${n}`, oferta: of, quien, card_id, linea: quien === 'admin-1' ? 'm3' : null, market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1, precio })
const ITEMS = [item(7, 'o4', U(4), 'sv8-238', 84.9), item(8, 'o4', 'admin-1', 'sv4pt5-232', 38)]
const CONVS = OFERTAS.map((o) => ({ id: o.conversacion, created_at: hace(30), updated_at: hace(1), last_message_at: hace(1) }))
const PARTS = OFERTAS.flatMap((o) => [{ conversation_id: o.conversacion, user_id: o.de, last_read_at: hace(1) }, { conversation_id: o.conversacion, user_id: o.para, last_read_at: hace(1) }])

const b = await chromium.launch()
async function abrir() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark', locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    Object.assign(window, { __FAKE_SETS__: d.SETS, __FAKE_CARTAS__: d.CARTAS, __FAKE_COLECCION__: d.COLECCION, __FAKE_DESEOS__: d.DESEOS, __FAKE_PERFILES__: d.PERFILES, __FAKE_PRECIOS__: d.PRECIOS, __FAKE_FILAS__: d.FILAS })
    try { localStorage.setItem('pokedoc-theme', 'dark') } catch {}
  }, { SETS, CARTAS, COLECCION, DESEOS, PERFILES, PRECIOS, FILAS: { trade_offers: OFERTAS, trade_offer_items: ITEMS, trade_offer_direcciones: [], trade_offer_cobros: [], conversations: CONVS, conversation_participants: PARTS, private_messages: [] } })
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 160)))
  await p.goto(`${BASE}/mi-coleccion.html?ver=cambios`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(3500)
  return { ctx, p }
}
const foto = async (p, nombre) => { await p.waitForTimeout(1200); await p.screenshot({ path: `${S}/${nombre}.png` }); console.log(nombre) }
const sig = async (p) => { await p.click('#cpSiguiente'); await p.waitForTimeout(500) }
if (!process.env.SOLO) { // Cruces
  const { ctx, p } = await abrir()
  const y = await p.evaluate(() => { const e = document.querySelector('[data-cruces-filtro]'); return e ? e.getBoundingClientRect().top + scrollY - 70 : 0 })
  await p.evaluate((y) => scrollTo(0, y), y)
  await foto(p, 'pantalla-cruces')
  // Proponer a Lucía: el cambio
  await p.click('[data-cruce="user-1"] [data-proponer]'); await p.waitForTimeout(1500)
  await foto(p, 'pantalla-cartas')
  await sig(p)
  await p.click('[data-cp-paga]').catch(() => {}); await p.waitForTimeout(400)
  await foto(p, 'pantalla-precio-cambio')
  await sig(p)
  await foto(p, 'pantalla-pago')
  await p.click('[data-cp-como="bizum"]').catch(() => {})
  await sig(p)
  await foto(p, 'pantalla-envio')
  await p.click('[data-cp-envio="correo"]').catch(() => {})
  await sig(p)
  await foto(p, 'pantalla-repasar')
  await ctx.close()
}
if (!process.env.SOLO) { // Venta a Dani: el precio con su hueco
  const { ctx, p } = await abrir()
  await p.click('[data-cruce="user-2"] [data-proponer]'); await p.waitForTimeout(1500)
  await sig(p)
  await p.click('[data-cp-pct="90"]').catch(() => {})
  await foto(p, 'pantalla-precio-venta')
  await ctx.close()
}
{ // La recibida
  const { ctx, p } = await abrir()
  await p.click('[data-cruces-filtro="curso"]'); await p.waitForTimeout(1200)
  await p.locator('#oferta-o4 > summary').click(); await p.waitForTimeout(1200)
  await p.locator('#oferta-o4 dialog button:has-text("Entendido")').click().catch(() => {}); await p.waitForTimeout(500)
  await foto(p, 'pantalla-recibida')
  await ctx.close()
}
await b.close()
