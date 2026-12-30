// Tanda 1749 — Cambiar una colección de catálogo desde la mesa, desde su hoja y
// al crearla: el fallo que cometió PINGU con dos mazos japoneses.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { mkdirSync } from 'node:fs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
const FOTOS = process.env.FOTOS || ''
if (FOTOS) mkdirSync(FOTOS, { recursive: true })
let fails = 0
const dichos = new Map()
const hacerCheck = (parte) => (l, ok, extra = '') => { if (!ok) fails++; dichos.get(parte).push(`${ok ? '  ok ' : '  FALLA '} ${l}${extra && !ok ? ' — ' + String(extra).slice(0, 400) : ''}`) }
const c = (id, set_id, local_id, name, mas = {}) => ({ id, market: 'WEST', set_id, local_id, name, name_en: name, category: 'Pokemon', types: [], origen: null, ...mas })
const SETS = [
  { id: 'base1', name: 'Base Set', name_en: 'Base Set', serie_id: 'base', market: 'WEST', release_date: '1999-01-09', card_count_official: 102, card_count_total: 102 },
  { id: 'sv8', name: 'Surging Sparks', name_en: 'Surging Sparks', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191, card_count_total: 252 },
  { id: 'half', name: 'Random Half Deck', name_en: 'Random Half Deck', serie_id: 'sv', market: 'WEST', release_date: '2018-07-01', origen: 'mano', card_count_official: 3, card_count_total: 3 },
  { id: 'dp1_ja', name: '時空の創造', name_en: 'Space-Time Creation', serie_id: 'dp', market: 'JP', release_date: '2006-11-30', card_count_official: 100, card_count_total: 100 },
]
const CARTAS = [
  c('base1-4', 'base1', '4', 'Charizard', { types: ['Fire'], rarity: 'Rare Holo', dex_ids: [6] }), c('base1-58', 'base1', '58', 'Pikachu', { types: ['Lightning'], rarity: 'Common', dex_ids: [25] }),
  ...['Exeggcute', 'Exeggutor', 'Shroodle', 'Durant ex', 'Scovillain', 'Vulpix', 'Ninetales', 'Paldean Tauros'].map((n, i) => c(`sv8-${i + 1}`, 'sv8', String(i + 1), n, { types: ['Grass'], rarity: i === 3 ? 'Double rare' : 'Common' })),
  c('half-1', 'half', '001', 'B', { name_en: 'Scyther', category: null, origen: 'mano' }), c('half-2', 'half', '002', 'Bulbasaur — Planta', { name_en: 'Bulbasaur — Planta', category: null, origen: 'mano' }), c('half-3', 'half', '003', 'N', { category: 'Trainer', trainer_type: 'Supporter', origen: 'mano' }),
  c('jp-1', 'dp1_ja', '1', 'コイル', { market: 'JP', name_en: 'Magnemite', types: ['Metal'], dex_ids: [81] }), c('jp-2', 'dp1_ja', '2', 'ディアルガ', { market: 'JP', name_en: 'Dialga', types: ['Metal'], dex_ids: [483] }),
  c('jp-3', 'dp1_ja', '3', 'ダスクボール', { market: 'JP', name_en: 'Dusk Ball', category: 'Trainer', trainer_type: 'Item' }), c('x-1', 'dp1_ja', '4', 'ストライク', { market: 'JP', name_en: 'Scyther', types: ['Grass'], dex_ids: [123] }),
]
const VERSIONES = [
  { tcggo_id: 11, card_id: 'sv8-1', set_id: 'sv8', market: 'WEST', etiqueta: 'Standard', clase: null, origen: null }, { tcggo_id: 12, card_id: 'sv8-1', set_id: 'sv8', market: 'WEST', etiqueta: 'Reverse Holo', clase: 'impresion', origen: null },
  { tcggo_id: 13, card_id: 'sv8-1', set_id: 'sv8', market: 'WEST', etiqueta: 'Prerelease', clase: 'sello', origen: null },
]
const COLECCION = [{ id: 'l1', user_id: 'ane', card_id: 'sv8-2', market: 'WEST', variante: 'reverse', cantidad: 2, idioma: 'es' }, { id: 'l2', user_id: 'ane', card_id: 'sv8-3', market: 'WEST', variante: 'reverse', cantidad: 1, idioma: 'es' }]
SETS.push({ id: 'gd', name: 'Dialga Half Deck', name_en: 'Dialga Half Deck', serie_id: 'dpw', market: 'WEST', release_date: '2008-07-10', origen: 'mano', card_count_official: 2, card_count_total: 2 })
CARTAS.push(c('gd-1', 'gd', '001', 'Magnemite', { types: ['Lightning'], origen: 'mano' }), c('gd-2', 'gd', '002', 'Dialga', { types: ['Metal'], origen: 'mano' }))
VERSIONES.push({ tcggo_id: -5, card_id: 'gd-2', set_id: 'gd', market: 'WEST', etiqueta: 'Holo', clase: 'impresion', origen: 'edicion' })
const ERAS = [{ market: 'WEST', id: 'dpw', nombre: 'Diamante y Perla', orden: 1 }, { market: 'WEST', id: 'sv', nombre: 'Escarlata y Púrpura', orden: 2 }, { market: 'JP', id: 'dp', nombre: 'Diamante y Perla', orden: 1 }, { market: 'JP', id: 'neo', nombre: 'Neo', orden: 2 }]
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
const browser = await chromium.launch()
const errores = []
async function abrir(ancho, { tema = 'light', sin = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: ancho, height: ancho < 600 ? 844 : 900 }, locale: 'es-ES', hasTouch: ancho < 600 })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.setItem('pokedoc-theme', d.tema); localStorage.setItem('theme', d.tema) } catch {}
    Object.assign(window, { __FAKE_SETS__: d.SETS, __FAKE_CARTAS__: d.CARTAS, __FAKE_VERSIONES__: d.VERSIONES, __FAKE_COLECCION__: d.COLECCION, __FAKE_ERAS__: d.ERAS, __SIN_1749__: d.sin })
  }, { SETS, CARTAS, VERSIONES, COLECCION, ERAS, tema, sin })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|raw\.githubusercontent|api\.tcgdex\.net|ejemplo\.supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }))
  await ctx.route(/\/\.netlify\/functions\/leer-lista/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ texto: '001 Dialga\n002 Magnemite' }) }))
  await ctx.route(/\/\.netlify\/functions\/(?!leer-lista)/, (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }))
  const p = await ctx.newPage()
  p.setDefaultTimeout(9000)
  p.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await p.goto(`${BASE}/admin/`, { waitUntil: 'domcontentloaded' })
  await p.evaluate((t) => { if (t === 'dark') document.documentElement.dataset.theme = 'dark' }, tema)
  await p.locator('[data-section="colecciones"]').click()
  await p.waitForFunction(() => document.querySelector('#coleccionesLista')?.children.length)
  return p
}
const cerrarHoja = async (p) => { await p.evaluate(() => document.querySelector('#coleccionesHoja [data-cerrar-hoja]')?.click()) }
const mercado = async (p, m) => { await p.locator('#coleccionesMercado').selectOption(m); await p.waitForTimeout(300) }
const entrar = async (p, id) => { await p.locator('#coleccionesDesplegar').click(); await p.locator(`[data-editar="${id}"]`).click(); await p.locator('#colCartas').click(); await p.waitForSelector('.m-tabla') }
const pegar = (p, texto, html = '') => p.evaluate(([t, h]) => { const d = new DataTransfer(); d.setData('text/plain', t); if (h) d.setData('text/html', h); document.getElementById('mTexto').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) }, [texto, html])
const filas = (p) => p.evaluate(() => [...document.querySelectorAll('.m-tabla [data-fila]')].map((tr) => `${tr.querySelector('.m-n').textContent} ${tr.querySelector('.m-cn b').textContent}/${tr.querySelector('.m-cn small').textContent}/${tr.querySelector('.m-t img')?.alt || tr.querySelector('.m-clase')?.textContent || '?'}/${[...tr.querySelectorAll('.m-v[aria-pressed=true]')].map((b) => b.dataset.v).join('+')}`))
const guardado = (p) => p.evaluate(() => window.__RPCS__.filter((r) => r.nombre === 'catalogo_guardar_mesa').at(-1)?.args)
const celda = (p, n, v) => p.locator(`.m-tabla [data-fila]:has(.m-n:text-is("${n}")) .m-v[data-v="${v}"]`)
const foto = async (p, n) => { if (FOTOS) { await p.waitForTimeout(250); await p.screenshot({ path: `${FOTOS}/${n}.png` }) } }
const desborda = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth)

const cambios = (p) => p.evaluate(() => window.__RPCS__.filter((r) => r.nombre === 'catalogo_cambiar_de_catalogo').map((r) => r.args))
const PARTES = [
  ['Desde la mesa', async (check) => {
const p = await abrir(1366)
await entrar(p, 'gd')
check('dice en qué catálogo está y ofrece el otro', /Occidental/.test(await p.locator('.m-tit').textContent()) && await p.locator('[data-mudar]').textContent() === 'Pasar al japonés')
await celda(p, '001', 'holo').click()
await p.locator('[data-mudar]').click()
check('con cambios sin guardar, no', !(await p.locator('#mMudar').count()))
await p.locator('[data-deshacer]').click()
await p.locator('[data-mudar]').click()
await p.waitForSelector('#mMudar')
check('pregunta antes, con la era gemela ya puesta', await p.locator('#mMudarEra').inputValue() === 'dp' && /2 cartas pasan al catálogo japonés/.test(await p.locator('#mMudar').textContent()), await p.locator('#mMudar').textContent())
await foto(p, '1-pregunta')
await p.locator('[data-mudar-ya]').click()
await p.waitForFunction(() => /Japonés/.test(document.querySelector('.m-tit')?.textContent || '') && document.querySelectorAll('.m-tabla [data-fila]').length === 2)
await p.waitForTimeout(400)
check('se mueve una vez, a su era', JSON.stringify(await cambios(p)) === JSON.stringify([{ p_set: 'gd', p_market: 'WEST', p_destino: 'JP', p_serie: 'dp' }]), JSON.stringify(await cambios(p)))
const f = await filas(p)
check('propone los nombres en japonés, y las versiones siguen', f[0] === '001 Magnemite/コイル/Rayo/normal' && f[1] === '002 Dialga/ディアルガ/Metal/holo', f.join(' | '))
check('sin guardarlos: se pueden deshacer', await p.locator('[data-guardar]').isEnabled() && await p.locator('[data-deshacer]').isEnabled())
await foto(p, '2-ya-en-japones')
await p.locator('[data-guardar]').click()
await p.waitForTimeout(500)
const g = await guardado(p)
check('al guardar van al catálogo japonés', g?.p_market === 'JP' && g.p_datos.cartas.map((x) => x.campos?.name).join() === 'コイル,ディアルガ', JSON.stringify(g).slice(0, 300))
await p.locator('[data-salir]').first().click()
check('la lista se queda en el japonés', await p.locator('#coleccionesMercado').inputValue() === 'JP')
await p.context().close()
  }],
  ['Desde su hoja, y las que no se pueden', async (check) => {
const p = await abrir(1366)
await p.locator('#coleccionesDesplegar').click()
await p.locator('[data-editar="sv8"]').click()
check('una de la API no lo ofrece', !(await p.locator('#colMudar').count()))
await cerrarHoja(p)
await p.locator('[data-editar="gd"]').click()
check('una hecha a mano, sí', await p.locator('#colMudar').textContent() === 'Pasarla al catálogo japonés')
await foto(p, '3-hoja')
await p.locator('#colMudar').click()
await p.waitForSelector('#mMudar')
await p.locator('[data-mudar-no]').click()
check('Cancelar no mueve nada', !(await p.locator('#mMudar').count()) && !(await cambios(p)).length)
await p.context().close()
  }],
  ['Al crearla', async (check) => {
const p = await abrir(1366)
await p.locator('#coleccionesNueva').click()
await p.waitForSelector('#mTexto')
check('lo primero, de qué catálogo es', await p.locator('[data-catalogo="WEST"]').getAttribute('aria-pressed') === 'true')
await foto(p, '4-nueva')
await p.locator('#mNombre').fill('Giratina Half')
await p.locator('#mEra').selectOption('dpw')
await p.locator('#mTexto').fill('1 Magnemite Lightning\n2 Dialga Metal')
await p.locator('[data-leer]').click()
await p.waitForTimeout(300)
await p.locator('[data-catalogo="JP"]').click()
await p.waitForFunction(() => document.querySelector('[data-catalogo="JP"]')?.getAttribute('aria-pressed') === 'true')
await p.waitForTimeout(500)
check('cambiarlo a mitad no pierde nada', await p.locator('#mNombre').inputValue() === 'Giratina Half' && await p.locator('#mId').inputValue() === 'giratina-half_ja' && await p.locator('#mEra').inputValue() === 'dp', [await p.locator('#mNombre').inputValue(), await p.locator('#mId').inputValue(), await p.locator('#mEra').inputValue()].join())
let f = await filas(p)
check('y las cartas cogen su nombre japonés', f.length === 2 && /Magnemite\/コイル/.test(f[0]), f.join(' | '))
await p.locator('[data-catalogo="WEST"]').click()
await p.waitForFunction(() => document.querySelector('[data-catalogo="WEST"]')?.getAttribute('aria-pressed') === 'true')
f = await filas(p)
check('de vuelta, el occidental', /^1 Magnemite\//.test(f[0]) && !/コイル/.test(f[0]) && await p.locator('#mId').inputValue() === 'giratina-half', f.join(' | '))
await p.locator('[data-catalogo="JP"]').click()
await p.waitForTimeout(600)
await p.locator('[data-guardar]').click()
await p.waitForTimeout(500)
const g = await guardado(p)
check('se crea en el japonés', g?.p_market === 'JP' && g.p_datos.set.campos.serie_id === 'dp' && g.p_set === 'giratina-half_ja', JSON.stringify(g).slice(0, 300))
await p.context().close()
  }],
  ['Móvil y oscuro', async (check) => {
const p = await abrir(390, { tema: 'dark' })
await entrar(p, 'gd')
await p.locator('[data-mudar]').click()
await p.waitForSelector('#mMudar')
check('cabe en el móvil', (await desborda(p)) <= 0, await desborda(p))
await foto(p, '5-movil')
await p.context().close()
  }],
  ['Sin la SQL', async (check) => {
const p = await abrir(1366, { sin: true })
await entrar(p, 'gd')
await p.locator('[data-mudar]').click()
await p.locator('[data-mudar-ya]').click()
await p.waitForTimeout(300)
check('lo dice, y sigue donde estaba', /1749/.test(await p.evaluate(() => document.body.innerText)) && /Occidental/.test(await p.locator('.m-tit').textContent()))
await p.context().close()
  }],
]
// A la vez, cada parte en su navegador: seguidas se iban a los dos minutos.
await Promise.all(PARTES.map(async ([n, f]) => {
  dichos.set(n, [])
  try { await f(hacerCheck(n)) } catch (e) { hacerCheck(n)('llega hasta el final', false, String(e?.stack || e).split('\n').filter((l) => /Error|pantalla\.mjs|waiting for/.test(l)).slice(0, 4).join(' ')) }
}))
for (const [n, l] of dichos) console.log(`── ${n} ──\n${l.join('\n')}`)
dichos.set('', [])
hacerCheck('')('sin errores de JavaScript', !errores.length, errores.join(' | '))
console.log(dichos.get('').join('\n'))
await browser.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
