// Tanda 1499 — El precio de mercado, a la vista (PINGU eligió lo recomendado
// de «Tratos: más mejoras»). Se mira:
//   · `mercadoDe`, `diferencia` y `fraseDeMercado`: «Pagas 50,00 € · en
//     Cardmarket, 46,10 €: un 8 % más»; sin porcentaje si falta algún precio;
//   · en el trato abierto, «Cardmarket hoy» al lado de cada carta y la frase
//     debajo del detalle.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const SETS = [{ id: 'swsh7', name: 'Cielos Evolutivos', serie_id: 'swsh', market: 'WEST', release_date: '2021-08-27', card_count_official: 203 }, { id: 'sv3pt5', name: '151', serie_id: 'sv', market: 'WEST', release_date: '2023-09-22', card_count_official: 165 }, { id: 'sv2', name: 'Evoluciones en Paldea', serie_id: 'sv', market: 'WEST', release_date: '2023-06-09', card_count_official: 193 }, { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 }]
const carta = (id, set, n, nombre) => ({ id, market: 'WEST', set_id: set, local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${id}`, rarity: 'Rare', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: set, name: SETS.find((s) => s.id === set).name, serie_id: 'sv', market: 'WEST' } })
const CARTAS = [carta('swsh7-215', 'swsh7', 215, 'Umbreon VMAX'), carta('sv3pt5-151', 'sv3pt5', 151, 'Mew ex'), carta('sv2-269', 'sv2', 269, 'Iono'), carta('sv8-238', 'sv8', 238, 'Pikachu ex'), carta('sv3pt5-199', 'sv3pt5', 199, 'Charizard ex')]
const PERFILES = [{ id: 'admin-1', username: 'pingu' }, { id: 'user-1', username: 'lauyks', display_name: 'Lauyks' }, { id: 'user-2', username: 'david', display_name: 'David' }, { id: 'user-3', username: 'karumi', display_name: 'KaruMi TCG' }, { id: 'user-4', username: 'iker', display_name: 'Íker' }]
const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const oferta = (id, o) => ({ id, version: 1, anterior: null, dinero: 0, dinero_paga: null, dinero_como: null, nota: null, conversacion: `conv-${id}`, aceptada_at: null, recibido_de_at: null, recibido_para_at: null, hecha_at: null, deshacer_hasta: null, movimientos: null, confirmacion: null, envio: 'correo', envio_tipo: null, envio_precio: 0, enviado_de_at: null, enviado_para_at: null, seguimiento_de: null, seguimiento_para: null, pagado_de_at: null, pagado_para_at: null, created_at: hace(30), updated_at: hace(1), ...o })
const item = (n, of, quien, card_id, precio) => ({ id: `i${n}`, oferta: of, quien, card_id, linea: quien === 'admin-1' ? `m${n}` : null, market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1, precio })
const OFERTAS = [
  // Le compro a Lauyks dos cartas: me toca pagar.
  oferta('o1', { de: 'admin-1', para: 'user-1', estado: 'aceptada', aceptada_at: hace(18), dinero: 50, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06 }),
  // Le vendo a David: me ha pagado, me toca mandarlo.
  oferta('o2', { de: 'user-2', para: 'admin-1', estado: 'aceptada', aceptada_at: hace(50), dinero: 24, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06, pagado_de_at: hace(2) }),
  // Un cambio en mano con KaruMi.
  oferta('o3', { de: 'admin-1', para: 'user-3', estado: 'aceptada', aceptada_at: hace(40), envio: 'mano', envio_tipo: 'mano' }),
  // Una que me manda Íker, sin contestar.
  oferta('o4', { de: 'user-4', para: 'admin-1', estado: 'enviada', created_at: hace(3) }),
]
const ITEMS = [item(1, 'o1', 'user-1', 'swsh7-215', 35), item(2, 'o1', 'user-1', 'sv2-269', 15), item(3, 'o2', 'admin-1', 'sv3pt5-151', 24), item(4, 'o3', 'admin-1', 'sv3pt5-199', 40), item(5, 'o3', 'user-3', 'sv8-238', 30), item(6, 'o3', 'user-3', 'sv2-269', 12), item(7, 'o4', 'user-4', 'sv8-238', 30), item(8, 'o4', 'admin-1', 'sv3pt5-151', 32)]
const DIRS = [{ oferta: 'o1', quien: 'admin-1', nombre: 'Pingu', calle: 'C/ Mayor 12, 3.º B', cp: '28013', ciudad: 'Madrid', provincia: 'Madrid', telefono: '' }, { oferta: 'o2', quien: 'user-2', nombre: 'David García', calle: 'Av. Libertad 3', cp: '41002', ciudad: 'Sevilla', provincia: 'Sevilla', telefono: '' }]
const COBROS = [{ oferta: 'o1', quien: 'user-1', como: 'bizum', dato: '600112233' }, { oferta: 'o2', quien: 'admin-1', como: 'bizum', dato: '600998877' }]
const CONVS = OFERTAS.map((o) => ({ id: o.conversacion, created_at: hace(30), updated_at: hace(1), last_message_at: hace(1) }))
const PARTS = OFERTAS.flatMap((o) => [{ conversation_id: o.conversacion, user_id: o.de, last_read_at: hace(1) }, { conversation_id: o.conversacion, user_id: o.para, last_read_at: hace(1) }])
const COLECCION = [{ id: 'm3', user_id: 'admin-1', card_id: 'sv3pt5-151', market: 'WEST', cantidad: 2, cambio: 2, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }, { id: 'm4', user_id: 'admin-1', card_id: 'sv3pt5-199', market: 'WEST', cantidad: 1, cambio: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }]

// Lo de hoy en Cardmarket: Umbreon 32,40 €; Iono, sin precio (1499).
const PRECIOS = [{ card_id: 'swsh7-215', cm_low: 32.4 }, { card_id: 'sv2-269', cm_low: 13.7 }, { card_id: 'sv3pt5-151', cm_low: 26 }, { card_id: 'sv3pt5-199', cm_low: 38 }]
const browser = await chromium.launch()
async function abrir({ movil = false, ancho = 1440 } = {}) {
  const ctx = await browser.newContext({ ...(movil ? { ...devices['iPhone 13'] } : { viewport: { width: ancho, height: 900 } }), locale: 'es-ES', serviceWorkers: 'block', colorScheme: process.env.PD_OSCURO ? 'dark' : 'light' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    window.__FAKE_SETS__ = d.SETS
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_COLECCION__ = d.COLECCION
    window.__FAKE_DESEOS__ = []
    window.__FAKE_PERFILES__ = d.PERFILES
    window.__FAKE_FILAS__ = d.FILAS
    window.__FAKE_PRECIOS__ = d.PRECIOS
  }, { SETS, CARTAS, COLECCION, PERFILES, PRECIOS, FILAS: { trade_offers: OFERTAS, trade_offer_items: ITEMS, trade_offer_direcciones: DIRS, trade_offer_cobros: COBROS, conversations: CONVS, conversation_participants: PARTS, private_messages: [] } })
  // Las cartas, de colores, para ver el abanico.
  const colores = ['#c084fc', '#34d399', '#f0c048', '#63a8d6', '#f87171']
  let n = 0
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex|pokemontcg/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" rx="12" fill="${colores[n++ % colores.length]}"/></svg>` }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => {
    // Importar un módulo sin el `?v=` de la página carga otro app.js: su
    // ViewTransition del tema solo falla en la prueba.
    if (!/ViewTransition|startViewTransition/.test(String(e))) errores.push(String(e).slice(0, 180))
  })
  return { ctx, page, errores }
}
const texto = (loc) => loc.innerText().then((x) => x.replace(/\s+/g, ' ')).catch(() => '')
// Los rótulos van en versalitas (`text-transform`): su texto, sin ellas.
const letras = (loc) => loc.textContent().then((x) => x.replace(/\s+/g, ' ').trim()).catch(() => '')
async function enCurso(page) {
  await page.goto(`${BASE}/mi-coleccion.html?ver=cambios`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  await page.click('[data-cruces-filtro="curso"]')
  await page.waitForTimeout(1200)
}


console.log('── 1. La cuenta (puro) ──')
const P = await import(`${RAIZ}/js/cambio-propuesta-puro.js`)
const cm = (it) => ({ a: 32.4, b: 13.7 }[it.card_id] ?? null)
check('una compra: «Pagas 50,00 € · en Cardmarket, 46,10 €: un 8 % más»', P.fraseDeMercado({ tipo: 'compro', recibes: [{ card_id: 'a' }, { card_id: 'b' }], dinero: 50, cmDe: cm }) === 'Pagas 50,00 € · en Cardmarket, 46,10 €: un 8 % más.')
check('una venta por lo que vale: «casi lo mismo»', /casi lo mismo/.test(P.fraseDeMercado({ tipo: 'vendo', das: [{ card_id: 'a' }], dinero: 32, cmDe: cm })))
check('con una sin precio, sin porcentaje (engañaría)', P.fraseDeMercado({ tipo: 'vendo', das: [{ card_id: 'a' }, { card_id: 'x' }], dinero: 30, cmDe: cm }) === 'Te pagan 30,00 € · en Cardmarket, 32,40 € (sin precio para 1 carta).')
check('un cambio: lo que vale cada lado, con las copias', P.fraseDeMercado({ tipo: 'cambio', das: [{ card_id: 'a' }], recibes: [{ card_id: 'b', cantidad: 2 }], cmDe: cm }) === 'En Cardmarket, lo que das vale 32,40 € y lo que recibes, 27,40 €.')
check('sin ningún precio, nada', P.fraseDeMercado({ tipo: 'compro', recibes: [{ card_id: 'x' }], dinero: 5, cmDe: cm }) === null)

console.log('── 2. En el trato ──')
{
  const { ctx, page, errores } = await abrir({ ancho: 1440 })
  await enCurso(page)
  await page.locator('#oferta-o1 > summary').click()
  await page.waitForTimeout(900)
  const dlg = page.locator('#oferta-o1 dialog.cp-trato-dialogo')
  const detalle = (await dlg.locator('.cp-t-lados').innerText()).replace(/\s+/g, ' ')
  check('al lado de cada carta, «Cardmarket hoy»', /Cardmarket hoy 32,40 €/.test(detalle) && /Cardmarket hoy 13,70 €/.test(detalle), detalle)
  const frase = (await dlg.locator('.cp-t-mercado').innerText()).trim()
  check('y debajo, «Pagas 50,00 € · en Cardmarket, 46,10 €: un 8 % más.»', frase === 'Pagas 50,00 € · en Cardmarket, 46,10 €: un 8 % más.', frase)
  if (CAPS) await dlg.screenshot({ path: `${CAPS}/1499-mercado.png` })
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
