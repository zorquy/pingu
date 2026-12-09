// Tanda 1549 — Proponer paso a paso (PINGU: «mejor ir eligiendo paso a paso
// en vez de una pantalla gigante… ¿qué tipo de pago? Bizum, PayPal, en mano,
// con iconos… después, ¿qué tipo de envío?»; eligió lo recomendado de
// «Proponer un trato, paso a paso»). Cartas, Precio, Pago (si hay dinero),
// Envío y Repasar, sin pestañas Cambio/Le vendo/Le compro: lo dicen las
// cartas. El precio de una venta mantiene su hueco y los % son atajos.
// Datos: los de la 1208 (Lucía cambia, Dani compra).
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 280) : ''}`)
}
const BASE = process.env.PD_BASE || 'http://localhost:8892'

const SETS = [
  { id: 'swsh7', name: 'Cielos Evolutivos', serie_id: 'swsh', market: 'WEST', release_date: '2021-08-27', card_count_official: 203 },
  { id: 'sv3pt5', name: '151', serie_id: 'sv', market: 'WEST', release_date: '2023-09-22', card_count_official: 165, tcg_online_code: 'MEW' },
  { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 },
  { id: 'sv2', name: 'Evoluciones en Paldea', serie_id: 'sv', market: 'WEST', release_date: '2023-06-09', card_count_official: 193 },
  { id: 'SV2a', name: 'ポケモンカード151', name_en: 'Pokémon Card 151', serie_id: 'sv', market: 'JP', release_date: '2023-06-16', card_count_official: 165 },
]
const setDe = (id) => SETS.find((s) => s.id === id)
const carta = (id, set, n, nombre, extra = {}) => ({ id, market: setDe(set).market, set_id: set, local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${id}`, rarity: 'Rare', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: set, name: setDe(set).name, serie_id: setDe(set).serie_id, release_date: setDe(set).release_date }, ...extra })
const CARTAS = [carta('swsh7-215', 'swsh7', 215, 'Umbreon VMAX'), carta('sv3pt5-199', 'sv3pt5', 199, 'Charizard ex'), carta('sv8-238', 'sv8', 238, 'Pikachu ex'), carta('sv2-269', 'sv2', 269, 'Iono'), carta('sv3pt5-151', 'sv3pt5', 151, 'Mew ex'), carta('swsh7-1', 'swsh7', 1, 'Mew'), carta('SV2a-201', 'SV2a', 201, 'リザードン', { name_en: 'Charizard' })]
const U = (n) => `user-${n}`
const PERFILES = [{ id: 'admin-1', username: 'pingu' }, { id: U(1), username: 'lucia_tcg', display_name: 'Lucía' }, { id: U(2), username: 'danipoke', display_name: 'Dani' }, { id: U(3), username: 'marta.jp', display_name: 'Marta' }, { id: U(4), username: 'iker_ex', display_name: 'Íker' }, { id: U(5), username: 'malo', is_banned: true }]
const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const linea = (id, user, card, idioma, cambio, h, o = {}) => ({ id, user_id: user, card_id: card, market: card.startsWith('SV2a') ? 'JP' : 'WEST', cantidad: Math.max(1, cambio), cambio, idioma, estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: hace(h), ...o })
// Yo (admin-1) doy Mew ex; Lucía busca Mew ex, así que con ella hay cruce.
const COLECCION = [
  linea('m1', 'admin-1', 'sv3pt5-151', 'es', 1, 1),
  linea('o1', U(1), 'swsh7-215', 'es', 1, 2), linea('o2', U(4), 'swsh7-215', 'en', 1, 3), linea('o3', U(2), 'sv3pt5-199', 'es', 1, 5),
  linea('o4', U(2), 'sv2-269', 'es', 1, 6), linea('o5', U(3), 'sv2-269', 'fr', 2, 7), linea('o6', U(1), 'sv2-269', 'es', 1, 8),
  linea('o7', U(4), 'sv8-238', 'es', 1, 9), linea('o8', U(3), 'SV2a-201', 'ja', 1, 1),
  // La da un baneado y otra con cambio 0: ninguna de las dos sale.
  linea('o9', U(5), 'swsh7-1', 'es', 1, 1), linea('o10', U(4), 'swsh7-1', 'es', 0, 1),
]
const DESEOS = [{ id: 'd1', user_id: 'admin-1', card_id: 'swsh7-215', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' }, { id: 'd2', user_id: U(1), card_id: 'sv3pt5-151', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' }]
const PRECIOS = [{ card_id: 'swsh7-215', cm_low: 612 }, { card_id: 'sv3pt5-199', cm_low: 118.5 }, { card_id: 'sv8-238', cm_low: 84.9 }, { card_id: 'sv2-269', cm_low: 42 }]

const browser = await chromium.launch()
async function abrir({ movil = false, sesion = true, ancho = 1440, extra = {} } = {}) {
  // Sin service worker: el de la web (745) contesta antes que `route` y la
  // prueba no vería a dónde se va al escribir.
  const ctx = await browser.newContext({ ...(movil ? { ...devices['iPhone 13'] } : { viewport: { width: ancho, height: 900 } }), locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = d.sesion ? 'admin-1' : 'none'
    window.__FAKE_SETS__ = d.SETS
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_COLECCION__ = d.COLECCION
    window.__FAKE_DESEOS__ = d.DESEOS
    window.__FAKE_PERFILES__ = d.PERFILES
    window.__FAKE_PRECIOS__ = d.PRECIOS
    Object.assign(window, d.extra)
  }, { SETS, CARTAS, COLECCION, DESEOS, PERFILES, PRECIOS, sesion, extra })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#5b8fd1"/></svg>' }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  // A dónde se va al escribir o al registrarse, sin irse de verdad.
  await ctx.route(/\/(mensajes|auth)\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>fuera</title>' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  return { ctx, page, errores }
}
const ir = async (page, ruta = '/mi-coleccion.html?ver=mercado') => {
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
}

const MIA = [
  { id: 'm1', user_id: 'admin-1', card_id: 'sv3pt5-151', market: 'WEST', cantidad: 1, cambio: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-07T10:00:00Z' },
  { id: 'm2', user_id: 'admin-1', card_id: 'sv2-269', market: 'WEST', cantidad: 3, cambio: 1, idioma: 'es', estado: 'EX', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-07T09:00:00Z' },
  { id: 'm3', user_id: 'admin-1', card_id: 'sv8-238', market: 'WEST', cantidad: 2, cambio: 0, idioma: 'es', estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-07T09:00:00Z' },
]
const OTRAS = COLECCION.filter((l) => l.user_id !== 'admin-1')
const BUSCAN = [
  { id: 'd1', user_id: 'admin-1', card_id: 'swsh7-215', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
  { id: 'd2', user_id: 'user-1', card_id: 'sv3pt5-151', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
  { id: 'd3', user_id: 'user-2', card_id: 'sv2-269', idioma: 'es', prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
]
const extra = { __FAKE_PRECIOS__: [...PRECIOS, { card_id: 'sv3pt5-151', cm_low: 21.4 }], __FAKE_COLECCION__: [...MIA, ...OTRAS], __FAKE_DESEOS__: BUSCAN, __FAKE_SEGUIDOS__: [{ following_id: 'user-2' }] }



const texto = (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '')
const pasos = (page) => page.$$eval('.cp-prog [data-cp-ir]', (bs) => bs.map((b) => b.dataset.cpIr + (b.getAttribute('aria-current') ? '*' : '')).join())
const siguiente = async (page) => { await page.click('#cpSiguiente'); await page.waitForTimeout(250) }

for (const movil of [true, false]) {
  console.log(`── ${movil ? 'Móvil' : 'PC'} ──`)
  const { ctx, page, errores } = await abrir({ movil, extra })
  await ir(page, '/mi-coleccion.html?ver=cambios')
  await page.waitForTimeout(1200)

  // ── Un cambio con Lucía ──
  await page.click('[data-cruce="user-1"] [data-proponer]')
  await page.waitForTimeout(1500)
  check('se abre en «Cartas», con tres pasos (sin dinero, sin Pago)', (await pasos(page)) === 'cartas*,precio,envio', await pasos(page))
  check('  …la pregunta y las dos bandejas, con «Es un cambio»', /¿Qué os dais\?/.test(await texto(page, '#cpPaso')) && (await page.$$('.cp-bandeja')).length === 2 && (await texto(page, '.cp-es-chapa')) === 'Es un cambio', await texto(page, '#cpPaso'))
  check('  …sin pestañas Cambio · Le vendo · Le compro', !(await page.$('[data-cp-modo]')))
  check('  …y un solo «+» por lado', (await page.$$('.cp-bandeja [data-cp-elegir]')).length === 2)
  // Tocar una carta: su hoja con el precio, y cambiarlo.
  await page.click('.cp-bandeja[aria-label="Te da"] [data-cp-carta]')
  await page.waitForTimeout(250)
  check('tocar una carta abre su hoja con el precio y «Quitar del trato»', Boolean(await page.$('.cp-carta-hoja [data-cp-precio]')) && /Quitar del trato/.test(await texto(page, '#cpCuerpo')))
  await page.fill('.cp-carta-hoja [data-cp-precio]', '600')
  await page.click('.cp-pie [data-cp="volver"]')
  await page.waitForTimeout(250)
  check('  …y el precio nuevo sale en la bandeja', /600,00/.test(await texto(page, '.cp-bandeja[aria-label="Te da"]')), await texto(page, '.cp-bandeja[aria-label="Te da"]'))
  await siguiente(page)
  check('Precio: «¿Cuadra el cambio?» y de quién son las que valen más', /¿Cuadra el cambio\?/.test(await texto(page, '#cpPaso')) && /Las suyas valen 578,60 € más/.test(await texto(page, '.cp-frase')), await texto(page, '.cp-frase'))
  check('  …primero, pagar tú la diferencia (sus cartas valen más)', (await page.$eval('.cp-opcs [data-cp-paga]', (b) => b.dataset.cpPaga)) === 'yo' && /La diferencia: 578,60/.test(await texto(page, '.cp-opcs .cp-opc')))
  await page.click('[data-cp-paga="yo"]')
  await page.waitForTimeout(250)
  check('  …elegirlo pone la cantidad (que se puede escribir) y aparece el paso Pago', (await page.$eval('#cpDinero', (i) => i.value)) === '578.60' && (await pasos(page)) === 'cartas,precio*,pago,envio', await pasos(page))
  await siguiente(page)
  const losas = await page.$$eval('.cp-losa[data-cp-como]', (bs) => bs.map((b) => `${b.dataset.cpComo}:${Boolean(b.querySelector('svg'))}`).join())
  check('Pago: «¿Cómo le pagas…?» con cuatro losas con icono', /¿Cómo le pagas los 578,60 €\?/.test(await texto(page, '#cpPaso')) && losas === 'bizum:true,mano:true,paypal:true,otro:true', losas)
  await page.click('[data-cp-como="bizum"]')
  await siguiente(page)
  check('Envío: «¿Cómo os lo dais?», por correo o en mano', /¿Cómo os lo dais\?/.test(await texto(page, '#cpPaso')) && (await page.$$('.cp-losa[data-cp-envio]')).length === 2)
  await page.click('[data-cp-envio="mano"]')
  await page.waitForTimeout(200)
  check('  …y el botón dice «Repasar»', /Repasar/.test(await texto(page, '#cpSiguiente')))
  await siguiente(page)
  const lineas = await page.$$eval('.cp-recibo-linea', (ls) => ls.map((l) => [...l.querySelectorAll('span, b')].map((x) => x.textContent.trim()).join(':')).join(' | '))
  check('Repasar: cartas, dinero, pago y envío, cada uno con «Cambiar»', lineas === 'Cartas:2 cartas | Dinero:Le pagas 578,60 € | Pago:Bizum | Envío:En mano' && (await page.$$('.cp-recibo-linea [data-cp-ir]')).length === 4, lineas)
  await page.click('.cp-recibo-linea [data-cp-ir="pago"]')
  await page.waitForTimeout(200)
  check('  …«Cambiar» vuelve a su paso', (await pasos(page)).includes('pago*'), await pasos(page))
  await page.click('[data-cp-ir="envio"]')
  await siguiente(page)
  await page.fill('#cpNota', 'Quedamos el sábado')
  await page.click('#cpEnviar')
  await page.waitForTimeout(1200)
  const o = await page.evaluate(() => window.__TABLAS__?.trade_offers?.at(-1))
  check('se envía con lo elegido en los pasos', o && o.para === 'user-1' && o.dinero === 578.6 && o.dinero_paga === 'de' && o.dinero_como === 'bizum' && o.nota === 'Quedamos el sábado', JSON.stringify(o))

  // ── Una venta a Dani ──
  await page.click('[data-cruce="user-2"] [data-proponer]')
  await page.waitForTimeout(1500)
  check('Dani: «Es una venta» y su lado vacío invita a pedirle una carta', (await texto(page, '.cp-es-chapa')) === 'Es una venta' && /Toca para pedirle una carta/.test(await texto(page, '.cp-bandeja[aria-label="Te da"]')))
  await siguiente(page)
  check('Precio: «¿Por cuánto se la vendes?» con el hueco y tres atajos', /¿Por cuánto se la vendes\?/.test(await texto(page, '#cpPaso')) && (await page.$eval('#cpTotal', (i) => i.value)) === '42' && (await page.$$('.cp-atajos [data-cp-pct]')).length === 3)
  await page.click('[data-cp-pct="90"]')
  await page.waitForTimeout(200)
  check('  …un atajo pone el precio', (await page.$eval('#cpTotal', (i) => i.value)) === '37.80', await page.$eval('#cpTotal', (i) => i.value))
  // Escribir y pulsar «Siguiente» sin salir del campo: el precio va igual.
  await page.fill('#cpTotal', '40')
  await page.click('#cpSiguiente')
  await page.waitForTimeout(300)
  check('  …y escribir y pulsar «Siguiente» sin salir del campo lo lleva', /¿Cómo te paga los 40,00 €\?/.test(await texto(page, '#cpPaso')), await texto(page, '.cp-preg'))
  await siguiente(page)
  check('Envío: «¿Cómo se la das?» y el correo, calculado y pagado por Dani', /¿Cómo se la das\?/.test(await texto(page, '#cpPaso')) && /(Certificado|Ordinario) · .* · lo paga Dani/.test(await texto(page, '[data-cp-envio="correo"]')), await texto(page, '[data-cp-envio="correo"]'))
  await siguiente(page)
  check('Repasar: el botón dice lo que mandas', /^Ofrecer por 40,00 € \+ .* de envío$/.test(await texto(page, '#cpEnviar')), await texto(page, '#cpEnviar'))
  // Quitarle la carta deja el trato vacío: no deja seguir.
  await page.click('[data-cp-ir="cartas"]')
  await page.click('[data-cp-carta]')
  await page.click('[data-cp-quitar]')
  await page.waitForTimeout(200)
  await page.click('#cpSiguiente')
  await page.waitForTimeout(200)
  check('sin cartas, «Siguiente» avisa y no pasa', (await texto(page, '#cpError')) === 'Añade al menos una carta.' && (await pasos(page)).startsWith('cartas*'), await texto(page, '#cpError'))
  if (movil) {
    const r = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth <= innerWidth + 1, cuerpo: document.querySelector('.cp-cuerpo').scrollWidth <= document.querySelector('.cp-cuerpo').clientWidth + 1 }))
    check('en el móvil, nada se sale de lado', r.ancho && r.cuerpo, JSON.stringify(r))
  }
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
