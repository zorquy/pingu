// Tanda 1691 — El estado de cada carta en un cambio (un tendero: «esos dos Charmander son uno Good y el otro Excellent.
// No dice cuál es cuál»). En la web, ya puestas en la mesa, en el precio y en el repaso; y en la app, en todo sitio que
// enseñe una copia de alguien.
import fs from 'node:fs'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra && !ok ? ' — ' + String(extra).slice(0, 280) : ''}`) }
const BASE = process.env.PD_BASE || 'http://localhost:8892', FOTOS = process.env.FOTOS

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




const senas = (page, sel) => page.$$eval(`${sel} .senas .chapa-estado, ${sel} .senas .chapa-gradeo`, (L) => L.map((x) => x.textContent.replace(/ ·.*/, '').trim()).join())
MIA[0].estado = 'GD'
MIA.push({ ...MIA[0], id: 'm4', estado: 'EX', updated_at: '2026-10-06T10:00:00Z' }, { ...MIA[0], id: 'm5', gradeo: 'PSA 9', estado: 'NM', updated_at: '2026-10-05T10:00:00Z' })
extra.__FAKE_COLECCION__ = [...MIA, ...OTRAS]
await Promise.all([true, false].map(async (movil) => {
  const q = movil ? 'movil' : 'pc', { ctx, page, errores } = await abrir({ movil, extra })
  const foto = (n) => FOTOS && page.screenshot({ path: `${FOTOS}/${q}-${n}.png` })
  await ir(page, '/mi-coleccion.html?ver=cambios')
  await page.waitForTimeout(1200)
  await page.click('[data-cruce="user-1"] [data-proponer]')
  await page.waitForTimeout(1500)
  // Las otras dos copias de la misma carta.
  await page.click('.cp-bandeja[aria-label="Le das"] .cp-tira-mas')
  await page.waitForTimeout(400)
  for (const id of ['m4', 'm5']) { await page.click(`#cpOpciones [data-cp-opcion="${id}"]`); await page.waitForTimeout(150) }
  await page.click('#cpAnadir')
  await page.waitForTimeout(400)
  const E = await senas(page, '.cp-bandeja[aria-label="Le das"]')
  check(`${q}: en la mesa, las tres copias de Mew dicen cuál es cuál`, ['GD', 'EX', 'PSA9'].every((x) => E.replace(/ /g, '').split(',').includes(x)), E)
  check(`${q}:   …sin salirse de su hueco`, await page.$$eval('.cp-tira-carta', (L) => L.every((b) => b.scrollWidth <= b.clientWidth + 1)))
  await foto('1-mesa')
  await page.click('#cpSiguiente')
  await page.waitForTimeout(300)
  await foto('2-precio')
  check(`${q}: en el precio, también`, (await senas(page, '.cp-plato')).split(',').length >= 3, await senas(page, '.cp-plato'))
  for (let k = 0; k < 4 && !(await page.$('.cp-recibo-lado')); k++) {
    const m = await page.$('[data-cp-envio="mano"], [data-cp-como="bizum"]')
    if (m) await m.click()
    await page.click('#cpSiguiente')
    await page.waitForTimeout(300)
  }
  check(`${q}: y en el repaso`, (await senas(page, '.cp-recibo-lado')).split(',').length >= 3, await senas(page, '.cp-recibo-lado'))
  await foto('3-repaso')
  check(`${q}: sin errores`, !errores.length, errores.join())
  await ctx.close()
}))
await browser.close()
// ── La app ──
const A = `${process.env.PD_RAIZ || '/home/user/pingu'}/app-movil/src/`, lee = (f) => fs.readFileSync(A + f, 'utf8')
check('app: el trato, el perfil, cambiar aquí mismo y quién la da llevan las señas', ['pantallas/Trato.js', 'pantallas/Persona.js', 'pantallas/EnPersona.js', 'pantallas/Carta.js'].every((f) => lee(f).includes('<Senas x={')))
check('app: y Cruces, su chapa', lee('pantallas/Cambios.js').includes('<Chapa estado={x.estado} gradeo={x.gradeo}'))
check('app: dos copias distintas de alguien no se juntan en una', lee('pantallas/Persona.js').includes('|${x.estado}|${x.gradeo}'))
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
