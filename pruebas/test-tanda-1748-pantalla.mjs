// Tanda 1748 — La mesa de cartas de /admin → Colecciones, tocándola: crear una
// colección pegando la tabla de Bulbapedia, encender y apagar versiones (una,
// una columna, arrastrando, las marcadas), quitar una que alguien tiene, fotos
// de golpe, deshacer, guardar de una vez, y completar las hechas a mano.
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
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
const browser = await chromium.launch()
const errores = []
async function abrir(ancho, { tema = 'light', sin = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: ancho, height: ancho < 600 ? 844 : 900 }, locale: 'es-ES', hasTouch: ancho < 600 })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.setItem('pokedoc-theme', d.tema); localStorage.setItem('theme', d.tema) } catch {}
    Object.assign(window, { __FAKE_SETS__: d.SETS, __FAKE_CARTAS__: d.CARTAS, __FAKE_VERSIONES__: d.VERSIONES, __FAKE_COLECCION__: d.COLECCION, __FAKE_ERAS__: [], __SIN_1748__: d.sin })
  }, { SETS, CARTAS, VERSIONES, COLECCION, tema, sin })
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

const PARTES = [
  ['Crear una colección, con números y sin ellos', async (check) => {
const p = await abrir(1366)
await mercado(p, 'JP')
await p.locator('#coleccionesNueva').click()
await p.waitForSelector('#mTexto')
check('la mesa ocupa el sitio de la lista', await p.locator('#coleccionesCaja').isHidden() && await p.locator('#mNombre').isVisible())
await foto(p, '1-nueva')
const TABLA = (f) => `<table>${f.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`
const icono = (t) => `<a href="/wiki/x"><img alt="${t}" src="x.png"></a>`
await pegar(p, 'x\ny', TABLA([['Dialga Half Deck'], ['No.', 'Card', 'Type', 'Quantity'], ['001/014', 'Magnemite', icono('Lightning'), '2×'], ['002/014', 'Dialga', icono('Metal'), '1×'], ['003/014', 'Dusk Ball', 'T', '1×'], ['004/014', 'Scyther', '', '1×'], ['—', 'Lightning Energy', `${icono('Lightning')}E`, '6×']]))
await p.waitForTimeout(500)
let f = await filas(p)
check('lee número, nombre y tipo, y no hace caso a la cantidad', f[0] === '001 Magnemite/コイル/Rayo/normal' && f[1] === '002 Dialga/ディアルガ/Metal/normal', f.join(' | '))
check('la «T» es un Objeto, y el tipo que falta lo pone el catálogo', /Objeto/.test(f[2]) && f[3] === '004 Scyther/ストライク/Planta/normal', f.join(' | '))
check('las energías con guion, fuera y con botón', f.length === 4 && /Lightning Energy/.test(await p.locator('.m-aparte').first().textContent()))
check('el nombre y el identificador salen del título', await p.inputValue('#mEn') === 'Dialga Half Deck' && await p.inputValue('#mId') === 'dialga-half-deck_ja', await p.inputValue('#mId'))
await foto(p, '2-leida')
await p.locator('[data-uso="2"]').selectOption('nada')
await p.waitForTimeout(300)
f = await filas(p)
check('cambiar una columna vuelve a leer sin duplicar', f.length === 4 && /Magnemite\/コイル\/Metal/.test(f[0]), f.join(' | '))
await p.locator('[data-uso="2"]').selectOption('tipo')
await p.waitForTimeout(300)
await celda(p, '002', 'holo').click()
await celda(p, '002', 'normal').click()
check('Dialga solo en Holo: dos clics', (await filas(p))[1].endsWith('/holo'), (await filas(p))[1])
await p.locator('[data-deshacer]').click()
check('deshacer vuelve un paso', (await filas(p))[1].endsWith('/normal+holo'))
await celda(p, '002', 'normal').click()
await p.locator('[data-guardar]').click()
await p.waitForFunction(() => window.__RPCS__.some((r) => r.nombre === 'catalogo_guardar_mesa'))
await p.waitForTimeout(600)
let g = await guardado(p)
check('una sola llamada con la colección y sus cartas', g.p_set === 'dialga-half-deck_ja' && g.p_market === 'JP' && g.p_datos.set.crear && g.p_datos.set.campos.card_count_total === 4 && g.p_datos.cartas.length === 4, JSON.stringify(g).slice(0, 500))
const dia = g.p_datos.cartas[1]
check('  …con el japonés en su sitio y las versiones marcadas', dia.campos.name === 'ディアルガ' && dia.campos.name_en === 'Dialga' && dia.campos.types.join() === 'Metal' && dia.campos.dex_ids.join() === '483' && dia.versiones.map((v) => v.etiqueta).join() === 'Holo', JSON.stringify(dia))
check('  …y sigue abierta, leída de la base', (await filas(p)).length === 4 && (await filas(p))[1].endsWith('/holo') && await p.locator('#mNombre').count() === 0, (await filas(p)).join(' | '))
await p.locator('[data-salir]').click()
await p.waitForTimeout(300)
check('al salir, la colección está en la lista', await p.locator('#coleccionesCaja').isVisible() && await p.locator('#coleccionesHoja').isVisible())

await cerrarHoja(p)
await p.locator('#coleccionesNueva').click()
await p.waitForSelector('#mTexto')
await pegar(p, 'Giratina Half Deck\n\tMagnemite\tLightning\t2×\n\tDialga\tMetal\t1×\n\tPsychic Energy\tPsychic E\t7×')
await p.waitForTimeout(400)
f = await filas(p)
check('la primera es la 001, y siguen por orden', f.length === 2 && f[0].startsWith('001 Magnemite') && f[1].startsWith('002 Dialga'), f.join(' | '))
await p.locator('[data-nueva]').click()
await p.fill('#mAlta', 'dusk')
await p.waitForSelector('#mSug [data-elegir="Dusk Ball"]')
await foto(p, '3-anadir')
await p.locator('#mSug [data-elegir="Dusk Ball"]').click()
await p.waitForTimeout(400)
f = await filas(p)
check('añadir una suelta: el número siguiente y lo que el catálogo sabe', f[2] === '003 Dusk Ball/ダスクボール/Objeto/normal', f.join(' | '))
await p.locator('[data-salir]').first().click()
check('salir con cambios, avisa', await p.locator('[data-salir-ya]').isVisible())
await p.locator('[data-salir-ya]').click()
await p.waitForTimeout(200)
  }],
  ['Versiones de una colección que ya está', async (check) => {
const p = await abrir(1366)
let f, g
await entrar(p, 'sv8')
f = await filas(p)
check('enseña lo que la web ofrece', f[0].endsWith('/normal+reverse') && f[3].endsWith('/holo'), f.join(' | '))
await p.fill('#mBuscar', 'vulp')
check('buscar por nombre deja solo la suya', (await filas(p)).length === 1)
await p.fill('#mBuscar', '')
await celda(p, '1', 'reverse').click()
await p.locator('.m-tabla [data-fila]').first().locator('.m-cn').click()
await p.locator('[data-quitar="prerelease"]').click()
await foto(p, '4-carta')
await p.locator('[data-guardar]').click()
await p.waitForTimeout(700)
g = await guardado(p)
check('quitar dos de TCGGO desde la carta', g.p_datos.cartas.length === 1 && g.p_datos.cartas[0].versiones.map((v) => v.etiqueta).join() === 'Normal' && (await filas(p))[0].endsWith('/normal'), JSON.stringify(g.p_datos))
await p.locator('[data-todas="reverse"]').click()
check('la columna entera, de una', (await filas(p)).every((x) => /reverse/.test(x)), (await filas(p)).join(' | '))
await p.locator('[data-todas="reverse"]').click()
check('quitársela a todas pregunta por las que alguien tiene', /Has quitado Reverse de 2 cartas/.test(await p.locator('#mAvisos').textContent()), await p.locator('#mAvisos').textContent())
await foto(p, '5-copias')
await p.locator('[data-guardar]').click()
check('  …y sin contestar no guarda', /Falta decir a dónde pasan/.test(await p.locator('#mFallos').textContent()))
await p.locator('[data-pasar="reverse"]').click()
await p.locator('[data-guardar]').click()
await p.waitForTimeout(700)
g = await guardado(p)
check('  …y al contestar, las copias van con ella', g.p_datos.cartas.find((x) => x.id === 'sv8-2').mover?.[0]?.a === 'normal' && (await filas(p)).every((x) => !/reverse/.test(x)), JSON.stringify(g.p_datos).slice(0, 400))
const a = await celda(p, '1', 'holo').boundingBox(), b = await celda(p, '3', 'holo').boundingBox()
await p.mouse.move(a.x + 10, a.y + 10); await p.mouse.down(); await p.mouse.move(b.x + 10, b.y + 10, { steps: 12 }); await p.mouse.up()
check('arrastrar enciende las que toca', (await filas(p)).slice(0, 3).every((x) => /holo/.test(x)) && !/holo/.test((await filas(p))[4]), (await filas(p)).join(' | '))
await p.locator('[data-deshacer]').click()
check('  …y se deshace de una vez', (await filas(p)).slice(0, 3).every((x) => !/holo/.test(x)))
await p.locator('[data-marcar]').nth(4).click()
await p.locator('[data-marcar]').nth(6).click({ modifiers: ['Shift'] })
check('con Mayúsculas se marcan las de en medio', /3 marcadas/.test(await p.locator('.m-barra').textContent()))
await foto(p, '6-marcadas')
await p.locator('[data-lote="holo"]').click()
await p.locator('#mLoteT').selectOption('Fire')
f = await filas(p)
check('versión y tipo a las marcadas', f.slice(4, 7).every((x) => /Fuego.*holo/.test(x)) && !/Fuego/.test(f[7]), f.join(' | '))
await p.locator('.m-barra [data-borrar]').click()
check('borrar las tacha hasta guardar', await p.locator('.m-tabla .borrada').count() === 3)
await p.locator('[data-deshacer]').click()
await p.locator('[data-columna=""]').click()
await p.fill('#mOtraNombre', 'Cosmos Holo')
await foto(p, '7-otra-version')
await p.locator('#mOtra .m-si').click()
await celda(p, '1', 'cosmos-holo').click()
await p.locator('[data-rareza]').nth(4).selectOption('Double rare')
await p.locator('[data-guardar]').click()
await p.waitForTimeout(700)
g = await guardado(p)
const cinco = g.p_datos.cartas.find((x) => x.id === 'sv8-5')
check('otra versión, con su clase', g.p_datos.cartas.find((x) => x.id === 'sv8-1').versiones.some((v) => v.etiqueta === 'Cosmos Holo' && v.clase === 'impresion'), JSON.stringify(g.p_datos).slice(0, 400))
check('cambiar la rareza no cambia sus versiones a escondidas', cinco.campos.rarity === 'Double rare' && cinco.versiones && (await filas(p))[4].endsWith('/normal+holo'), JSON.stringify(cinco) + (await filas(p))[4])
const sin = await p.locator('.m-tabla [data-fila]').nth(5)
await sin.locator('.m-cn').click()
await p.locator('.m-panel [data-quitar]').first().click()
while (await p.locator('.m-panel [data-quitar]').count()) await p.locator('.m-panel [data-quitar]').first().click()
await p.locator('[data-guardar]').click()
check('una sin versiones no se guarda', /sin ninguna versión/.test(await p.locator('#mFallos').textContent()))
while (await p.locator('[data-deshacer]').isEnabled()) await p.locator('[data-deshacer]').click()
  }],
  ['Fotos, ficha y borrar', async (check) => {
const p = await abrir(1366)
let g
await entrar(p, 'sv8')
await p.locator('[data-vista="fotos"]').click()
await p.setInputFiles('#mFich', [{ name: '1.png', mimeType: 'image/png', buffer: PNG }, { name: 'vulpix-006.png', mimeType: 'image/png', buffer: PNG }, { name: 'zz.png', mimeType: 'image/png', buffer: PNG }])
await p.waitForTimeout(400)
check('cada foto a su carta por el número', await p.locator('.m-gf img[src^="blob:"]').count() === 2, await p.locator('.m-gf img[src^="blob:"]').count())
await foto(p, '8-fotos')
await p.locator('[data-guardar]').click()
await p.waitForTimeout(900)
g = await guardado(p)
check('se suben al guardar, y se guarda la dirección buena', g.p_datos.cartas.length === 2 && g.p_datos.cartas.every((x) => /^https?:/.test(x.campos.image_path)), JSON.stringify(g.p_datos).slice(0, 300))
await p.locator('[data-vista="lista"]').click()
await p.locator('.m-tabla [data-fila]').nth(6).locator('.m-cn').click()
await p.locator('[data-ficha]').click()
await p.waitForSelector('#catGuardar')
check('la ficha completa se abre al lado', await p.locator('#cat_cm_id_product_propio').isVisible())
await foto(p, '9-ficha')
await p.fill('#cat_hp', '99')
await p.locator('#catGuardar').click()
await p.waitForTimeout(600)
check('  …guarda y vuelve a la mesa', await p.locator('#coleccionesHoja').isHidden() && await p.locator('.m-tabla').isVisible())
await p.locator('.m-tabla [data-fila]').nth(1).locator('.m-cn').click()
await p.locator('[data-borrar-una]').click()
await p.waitForSelector('#catBorrarYa')
check('borrar la que alguien tiene pide a qué carta pasan', await p.locator('#catDestino').isVisible())
await p.locator('#catCancelar').click()
await p.waitForTimeout(200)
await p.locator('[data-salir]').click()
  }],
  ['Pegar encima de lo que hay, y una captura', async (check) => {
const p = await abrir(1366)
let f
await entrar(p, 'base1')
await p.locator('[data-pegar]').click()
await pegar(p, '4\tCharizard\tFire\tRare Holo\n58\tRaichu\tLightning\n1\tAlakazam\tPsychic')
await p.waitForTimeout(400)
f = await filas(p)
check('la nueva entra en su sitio; la de otro nombre no se toca', f.length === 3 && f[0].startsWith('1 Alakazam') && f[2].startsWith('58 Pikachu') && /1 número ya es de otra carta/.test(await p.locator('.m-leido').textContent()), f.join(' | '))
check('en una antigua salen 1.ª edición y Unlimited', await p.locator('[data-todas="primera"]').count() === 1 && await p.locator('[data-todas="unlimited"]').count() === 1)
await p.locator('[data-pegar]').click()
await p.setInputFiles('#mCaptura', { name: 'a.png', mimeType: 'image/png', buffer: PNG })
await p.waitForFunction(() => document.getElementById('mTexto').value)
check('una captura cae en la caja para repasarla', /Dialga/.test(await p.inputValue('#mTexto')))
await p.locator('[data-salir]').first().click(); await p.locator('[data-salir-ya]').click()
  }],
  ['Completar las hechas a mano', async (check) => {
const p = await abrir(1366)
await p.locator('#coleccionesCompletar').click()
await p.waitForSelector('.mc-fila')
const t = await p.locator('.mc-lista').innerText()
check('propone el nombre y el tipo, y deja en paz a «N»', await p.locator('.mc-fila').count() >= 2 && /Scyther/.test(t) && /Bulbasaur/.test(t) && !/\nN\n/.test(t), t)
await foto(p, '10-completar')
await p.locator('#mcGuardar').click()
await p.waitForTimeout(800)
const g = await guardado(p)
check('guarda lo propuesto', g.p_set === 'half' && g.p_datos.cartas.find((x) => x.id === 'half-1').campos.name === 'Scyther' && g.p_datos.cartas.find((x) => x.id === 'half-2').campos.name === 'Bulbasaur' && g.p_datos.cartas.find((x) => x.id === 'half-2').campos.types.join() === 'Grass', JSON.stringify(g))
check('en el PC nada se sale', await desborda(p) <= 0, await desborda(p))
  }],
  ['En el móvil', async (check) => {
const p = await abrir(390)
await entrar(p, 'sv8')
check('en el móvil la página no se desliza de lado', await desborda(p) <= 0, await desborda(p))
await celda(p, '1', 'holo').tap()
check('y se enciende con el dedo', (await filas(p))[0].includes('holo'))
await foto(p, 'm1-lista')
await p.locator('.m-tabla [data-fila]').nth(1).locator('.m-cn').tap()
await p.waitForTimeout(300)
await foto(p, 'm2-carta')
await p.context().close()
  }],
  ['En oscuro', async (check) => {
const p = await abrir(1366, { tema: 'dark' })
await entrar(p, 'sv8')
await p.locator('.m-tabla [data-fila]').first().locator('.m-cn').click()
await foto(p, 'o1-oscuro')
await p.context().close()
  }],
  ['Sin la SQL', async (check) => {
const p = await abrir(1366, { sin: true })
await entrar(p, 'sv8')
await celda(p, '1', 'holo').click()
check('sin la SQL se mira, lo dice y no deja guardar', /1748/.test(await p.locator('#mAvisos').textContent()) && await p.locator('[data-guardar]').isDisabled())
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
