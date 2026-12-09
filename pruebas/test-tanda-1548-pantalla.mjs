// Tanda 1548 — Cruces: cada tarjeta dice lo que es (PINGU con la captura:
// «hay un problema: le das…», y eligió lo recomendado de «Proponer un trato,
// paso a paso»). Una chapa «Te compra / Te vende / Cambiáis»; la venta y la
// compra son UN lado con sus cartas y lo que se pagaría (no «Nada de tu
// lista» al lado ni «Le das 25 € más»); el cambio, los dos lados y una frase
// de qué cartas valen más. Un filtro por tipo, solo los que tienen a alguien.
// Datos: los de la 1208 (Lucía cambia, Dani compra, Íker vende).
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



const ver = (page) => page.evaluate(() => [...document.querySelectorAll('#mcCambiosPanel .mc-cruces-rejilla > [data-cruce]')].map((c) => ({
  quien: c.dataset.cruce,
  tipo: c.dataset.tipo,
  chapa: c.querySelector('.mc-cruce-tipo')?.textContent.trim(),
  lados: c.querySelectorAll('.mc-cruce-lado').length,
  nada: Boolean(c.querySelector('.mc-cruce-nada')),
  barra: Boolean(c.querySelector('.mc-balanza-barra')),
  cifra: c.querySelector('.mc-cruce-cifra')?.innerText.replace(/\s+/g, ' ').trim(),
  frase: c.querySelector('.mc-cruce-balanza')?.textContent.replace(/\s+/g, ' ').trim(),
  boton: c.querySelector('[data-proponer]')?.textContent.trim(),
  h: Math.round(c.getBoundingClientRect().height),
  pie: Math.round(c.getBoundingClientRect().bottom - c.querySelector('.mc-cruce-acciones').getBoundingClientRect().bottom),
})))

for (const movil of [false, true]) {
  console.log(`── ${movil ? 'Móvil' : 'PC'} ──`)
  const { ctx, page, errores } = await abrir({ movil, extra })
  await ir(page, '/mi-coleccion.html?ver=cambios')
  await page.waitForTimeout(1200)
  if (!movil) {
    // Lo puro, en el navegador: tablon.js importa app.js, que quiere un documento.
    const r = await page.evaluate(async () => {
      const { balanzaDe, tipoDeCruce, verboDe } = await import('/js/mi-coleccion/tablon.js')
      const eur = (n) => `${n.toFixed(2).replace('.', ',')} €`
      const p = (teDa, leDas) => ({ teDa: Array(teDa).fill({}), leDas: Array(leDas).fill({}), perfecto: teDa > 0 && leDas > 0 })
      return {
        sinLado: [balanzaDe(0, 25, eur), balanzaDe(30, 0, eur)],
        frases: [balanzaDe(2, 25, eur)?.texto, balanzaDe(25, 2, eur)?.texto],
        tipos: [p(1, 1), p(2, 0), p(0, 1)].map(tipoDeCruce).join(),
        verbos: [p(1, 1), p(1, 0), p(2, 0), p(0, 1), p(0, 3)].map((x) => verboDe(x)).join(),
      }
    })
    check('una venta no tiene balanza (era «Le das 25 € más»)', r.sinLado.every((x) => x === null), JSON.stringify(r.sinLado))
    check('un cambio dice qué cartas valen más', r.frases.join('|') === 'Tus cartas valen <b>23,00 €</b> más|Las suyas valen <b>23,00 €</b> más', r.frases.join('|'))
    check('el tipo: cambio, compra (te vende) y venta (te compra)', r.tipos === 'cambio,compra,venta', r.tipos)
    check('el verbo, en singular y en plural', r.verbos === 'Proponer cambio,Comprársela,Comprárselas,Vendérsela,Vendérselas', r.verbos)
  }
  const t = await ver(page)
  const de = (id) => t.find((x) => x.quien === id) || {}
  check('tres tarjetas, cada una con su chapa', t.map((x) => `${x.quien}:${x.chapa}`).join() === 'user-1:Cambiáis,user-2:Te compra,user-4:Te vende', JSON.stringify(t))
  check('  …la venta: un lado, sin «Nada de…» ni barra, y «te pagaría»', de('user-2').lados === 1 && !de('user-2').nada && !de('user-2').barra && de('user-2').cifra === '≈ 42,00 € te pagaría', JSON.stringify(de('user-2')))
  check('  …la compra: un lado y «le pagarías»', de('user-4').lados === 1 && !de('user-4').nada && de('user-4').cifra === '≈ 612,00 € le pagarías', JSON.stringify(de('user-4')))
  check('  …el cambio: dos lados, sin barra, y de quién son las que valen más', de('user-1').lados === 2 && !de('user-1').barra && de('user-1').frase === 'Las suyas valen 590,60 € más', JSON.stringify(de('user-1')))
  check('  …y cada botón dice lo que haces', t.map((x) => x.boton).join() === 'Proponer cambio,Vendérsela,Comprársela', t.map((x) => x.boton).join())
  // La 1208 estiraba todas las filas a la más alta: la venta quedaba con un hueco vacío.
  check('  …sin hueco vacío dentro de la tarjeta', t.every((x) => x.pie <= 24), JSON.stringify(t.map((x) => x.pie)))
  check('los filtros: Todos, uno por tipo y En curso', (await page.$$eval('[data-cruces-filtro]', (bs) => bs.map((b) => b.dataset.crucesFiltro))).join() === 'todos,cambio,venta,compra,curso')
  const fila = await page.$eval('.mc-cruces-filtros', (f) => ({ desliza: getComputedStyle(f).overflowX, cortados: [...f.children].filter((b) => b.scrollWidth > b.clientWidth + 1).length }))
  check('  …ninguno cortado (en el móvil la fila se desliza)', fila.cortados === 0 && (!movil || fila.desliza === 'auto'), JSON.stringify(fila))
  await page.click('[data-cruces-filtro="venta"]')
  await page.waitForTimeout(400)
  check('«Te compran» deja solo a Dani', (await ver(page)).map((x) => x.quien).join() === 'user-2')
  await page.click('[data-cruces-filtro="compra"]')
  await page.waitForTimeout(400)
  check('«Te venden» deja solo a Íker', (await ver(page)).map((x) => x.quien).join() === 'user-4')
  check('sin desplazamiento de lado', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
