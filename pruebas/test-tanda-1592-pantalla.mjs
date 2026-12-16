// Tanda 1592 — importar un CSV con cartas occidentales y japonesas de una vez
// (Mikel, por Telegram: «tengo tanto español como japonés… no se podría añadir
// ese propio selector al importe del CSV, sin tener que cambiar la región»).
//   · lo puro: en qué catálogo va cada línea y cuándo se prueba en el otro;
//   · «Según el idioma»: la japonesa al japonés y la española al occidental, juntas;
//   · una expansión que su catálogo no conoce se busca en el otro (Mew · SVF · 005);
//   · «Todo al occidental» deja la japonesa fuera y dice cómo traerla;
//   · se guarda cada una con su catálogo.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }

console.log('── 1. Lo puro ──')
{
  const m = await import(`${RAIZ}/js/mi-coleccion/importar-csv.js`)
  check('según el idioma: la japonesa al japonés, el resto al occidental', m.mercadoDeEntrada({ idioma: 'ja' }) === 'JP' && m.mercadoDeEntrada({ idioma: 'es' }) === 'WEST' && m.mercadoDeEntrada({ idioma: 'en' }, 'auto') === 'WEST')
  check('y forzado, todas al elegido', m.mercadoDeEntrada({ idioma: 'ja' }, 'WEST') === 'WEST' && m.mercadoDeEntrada({ idioma: 'es' }, 'JP') === 'JP')
  check('se prueba en el otro si no conoce la expansión o es japonesa; no si falta el número', m.merecePorElOtro({ motivo: 'no conozco la expansión «SVF»' }) && m.merecePorElOtro({ motivo: 'es japonesa: …' }) && !m.merecePorElOtro({ motivo: 'en 151 no hay ninguna carta con el número 999' }))
}

const SETS = [
  { id: 'sv03.5', name: '151', name_en: '151', serie_id: 'sv', market: 'WEST', tcg_online_code: 'MEW', release_date: '2023-09-22', card_count_official: 165, card_count_total: 207, logo_path: 'x/l' },
  { id: 'SV2a', name: 'ポケモンカード151', name_en: 'Pokémon Card 151', serie_id: 'sv', market: 'JP', release_date: '2023-06-16', card_count_official: 165, card_count_total: 210, logo_path: 'x/j' },
  { id: 'SVF', name: 'スターターセット', name_en: 'ex Starter Set', serie_id: 'sv', market: 'JP', release_date: '2023-01-20', card_count_official: 20, card_count_total: 20, logo_path: 'x/f' },
]
const carta = (id, set, n, name, market) => ({ id, market, set_id: set, local_id: n, name, name_es: name, name_en: name, image_path: `x/${id}`, rarity: 'Common', category: 'Pokemon', variants: { normal: true } })
const CARTAS = [
  carta('sv03.5-151', 'sv03.5', '151', 'Mew ex', 'WEST'),
  carta('SV2a-151', 'SV2a', '151', 'Mew ex', 'JP'),
  carta('SVF-005', 'SVF', '005', 'Mew', 'JP'),
]
const CSV = ['Set,Name,Card Number,Quantity,Language', '151,Mew ex,151,1,Spanish', 'Pokémon Card 151,Mew ex,151,2,Japanese', 'SVF,Mew,005,1,'].join('\n')

const browser = await chromium.launch()
async function abrir() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => Object.assign(window, { __FAKE_SESSION__: 'user-1', __FAKE_SETS__: d.SETS, __FAKE_CARTAS__: d.CARTAS, __FAKE_COLECCION__: [], __FAKE_DESEOS__: [], __FAKE_PRECIOS__: [] }), { SETS, CARTAS })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex|api\.tcgdex\.net/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"/>' }))
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 220)))
  await page.goto(`${BASE}/mi-coleccion.html?ver=resumen`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  return { ctx, page, errores }
}
async function importar(page, { catalogo = null } = {}) {
  await page.waitForSelector('#mcImportarAbrir', { state: 'attached', timeout: 10000 }).catch(() => {})
  await page.evaluate(() => document.getElementById('mcImportarAbrir')?.click())
  await page.waitForSelector('#mcImpTexto', { timeout: 8000 }).catch(() => {})
  if (catalogo) await page.selectOption('#mcImpCatalogo', catalogo)
  await page.fill('#mcImpTexto', CSV)
  await page.click('#mcImpAnalizar')
  await page.waitForSelector('#mcImpPaso2:not(.hidden)', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(400)
}

console.log('── 2. Según el idioma (lo de siempre al abrir) ──')
{
  const { ctx, page, errores } = await abrir()
  const inicial = await page.evaluate(() => { document.getElementById('mcImportarAbrir')?.click(); return document.getElementById('mcImpCatalogo')?.value })
  check('el selector «Catálogo» empieza en «Según el idioma»', inicial === 'auto', inicial)
  await page.evaluate(() => document.getElementById('mcImportarDialogo')?.close())
  await importar(page)
  const resumen = (await page.textContent('#mcImpResumen')).replace(/\s+/g, ' ')
  check('las tres encontradas, ninguna perdida', /3 cartas encontradas/.test(resumen) && !/sin encontrar/.test(resumen), resumen)
  await page.click('#mcImpConfirmar')
  await page.waitForTimeout(1500)
  const c = await page.evaluate(() => (window.__TABLAS__.user_collection || []).map((l) => `${l.card_id}@${l.market}·${l.idioma}·${l.cantidad}`).sort().join(' | '))
  check('cada una guardada en su catálogo (y la de SVF, sin idioma en el fichero, en japonés)', c === 'SV2a-151@JP·ja·2 | SVF-005@JP·ja·1 | sv03.5-151@WEST·es·1', c)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. Todo al occidental ──')
{
  const { ctx, page } = await abrir()
  await importar(page, { catalogo: 'WEST' })
  const resumen = (await page.textContent('#mcImpResumen')).replace(/\s+/g, ' ')
  const perdidas = (await page.textContent('#mcImpPerdidas')).replace(/\s+/g, ' ')
  check('solo la española; las otras dos, sin encontrar', /1 carta encontrada/.test(resumen) && /2 sin encontrar/.test(resumen), resumen)
  check('la japonesa dice cómo traerla («Catálogo» → «Según el idioma» o «Japonés»)', /Según el idioma/.test(perdidas) && /no conozco la expansión «SVF»/.test(perdidas), perdidas)
  await ctx.close()
}

await browser.close()
console.log(fails ? `\n❌ FALLAN ${fails}` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
