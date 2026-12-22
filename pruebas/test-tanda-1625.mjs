// Tanda 1625 — El escáner de la app: entender lo que lee el móvil (número/total,
// código, idioma, nombre), elegir la carta, no dar dos veces la misma, y la pantalla
// entera con una cámara y un lector fingidos: añadir, deshacer, «Otra», añadir solas.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }
const m = await import(`${RAIZ}/js/mi-coleccion/escaner-leer.js`)
const L = (...a) => a.map(([texto, y, h = 0.03]) => ({ texto, y, h, x: 0.1, w: 0.5 }))
const op = { codigos: ['OBF', 'MEW', 'PAL', 'SVP', 'SIT'], promos: ['SVP'] }
const leer = (...a) => m.entenderLineas(L(...a), op)
console.log('— Entender')
let r = leer(['FASE 2', 0.03, 0.02], ['Charizardex', 0.05, 0.05], ['PS 330', 0.05, 0.04], ['Evoluciona de Charmeleon', 0.09, 0.02], ['MEWES', 0.94], ['199/165', 0.94], ['©2023 Pokémon', 0.97])
check('una moderna en español: número, total, código, idioma y nombre', r.numero === '199' && r.total === 165 && r.codigo === 'MEW' && r.idioma === 'es' && /charizard/i.test(r.nombre), JSON.stringify(r))
r = leer(['Oddish HP50', 0.04, 0.05], ['Weakness', 0.86], ['l99/l65', 0.94])
check('confunde 1 con l: se corrige; el idioma, por las palabras', r.numero === '199' && r.total === 165 && r.idioma === 'en', JSON.stringify(r))
r = leer(['リザードンex', 0.04, 0.05], ['たね ポケモン', 0.02], ['199/165', 0.95])
check('una japonesa', r.numero === '199' && r.idioma === 'ja', JSON.stringify(r))
check('galería TG05/TG30', leer(['Pikachu', 0.04], ['TG05/TG30', 0.95]).numero === 'TG05')
check('promo SVP ES 085, sin total', ((x) => x.numero === '085' && x.codigo === 'SVP' && x.idioma === 'es')(leer(['Pikachu', 0.04], ['SVP ES 085', 0.95])))
check('promo SWSH020', leer(['Pikachu', 0.04], ['SWSH 020', 0.95]).numero === 'SWSH020')
check('en una con total, un número suelto de abajo NO es el suyo', leer(['Pikachu', 0.04], ['OBF ES', 0.94], ['003', 0.95]).numero === null)
check('un «20/30» del dibujo no cuenta', leer(['Pikachu', 0.04], ['20/30', 0.4]).numero === null)
check('sin nada, nada', m.entenderLineas([]).numero === null)
console.log('— Elegir')
const C = (id, name, extra = {}) => ({ id, name, name_es: extra.es || name, name_en: name, local_id: '1', tcg_sets: { name: 's', tcg_online_code: extra.cod } })
let e = m.elegir([C('a', 'Alakazam', { cod: 'EX' }), C('b', 'Bulbasaur', { cod: 'MEW' })], { nombre: 'Bu1basaur', total: 165, numero: '1' })
check('dos con el mismo número y total: decide el nombre, aunque se lea regular', e.carta.id === 'b' && e.segura && e.otras[0].id === 'a', JSON.stringify(e))
e = m.elegir([C('c', 'Charizard ex')], { nombre: 'Glurak', total: 165, numero: '199', idioma: 'de' })
check('en alemán el nombre no se parece, pero el número es de una sola: vale', e.carta.id === 'c' && e.segura)
e = m.elegir([C('c', 'Charizard ex')], { nombre: 'Bosque', total: 165, numero: '199', idioma: 'es' })
check('en español y sin parecerse: se enseña, pero avisando', e.carta.id === 'c' && !e.segura)
check('sin total y sin parecerse: ninguna', m.elegir([C('c', 'Charizard')], { nombre: 'Bosque', numero: '199', codigo: 'SVP' }).carta === null)
check('formas de un número', JSON.stringify(m.formasDeNumero('001')) === '["1","01","001"]' && JSON.stringify(m.formasDeNumero('TG5')) === '["TG5","TG05","TG005"]')
{
  const s = m.lectorDeSeguidas()
  const x = { numero: '199', total: 165 }, y = { numero: '19', total: 165 }, n = { numero: null }
  const dadas = [x, y, x, x, x, x, n, x, x, n, n, n, x, x].map((v) => (s(v) ? 1 : 0)).join('')
  check('dos lecturas iguales seguidas; no repite hasta que sale del marco', dadas === '00010000000001', dadas)
}
console.log('— Buscar en el catálogo (lo que se pide)')
{
  globalThis.document ??= undefined
  const src = (await import('node:fs')).readFileSync(`${RAIZ}/js/mi-coleccion/escaner-vivo.js`, 'utf8')
  check('la foto solo va al lector del móvil: ni una petición con ella', !/fetch\(|\.netlify/.test(src))
}
console.log('— La pantalla')
const browser = await chromium.launch()
const dv = devices['iPhone 13']
const ctx = await browser.newContext({ ...dv, userAgent: dv.userAgent + ' PokeDocApp/1.0', locale: 'es-ES', serviceWorkers: 'block' })
await ctx.addInitScript(() => {
  const ok = () => Promise.resolve({})
  window.__E__ = { lineas: [], vibra: [], leidas: 0 }
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { App: { addListener: ok, getLaunchUrl: ok }, Haptics: { impact: (o) => { __E__.vibra.push(o.style); return ok() }, notification: (o) => { __E__.vibra.push(o.type); return ok() } }, PokeDoc: { gestoDeVolver: ok, leerTexto: async () => { __E__.leidas++; return { lineas: __E__.lineas } } } } }
  navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d'); setInterval(() => { g.fillStyle = '#446'; g.fillRect(0, 0, 1080, 1920) }, 100); __E__.camara = c.captureStream(10); return __E__.camara }
})
await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
const page = await ctx.newPage()
const errores = []
page.on('pageerror', (x) => { if (!/ViewTransition|Transition was/.test(String(x))) errores.push(String(x).slice(0, 200)) })
await page.goto(`${BASE}/mi-coleccion.html`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2500)
await page.evaluate(async () => {
  const m = await import('/js/mi-coleccion/escaner-vivo.js')
  const carta = (id, name, local_id) => ({ id, market: 'WEST', set_id: 'sv03.5', local_id, name, name_es: name, name_en: name, variants: { normal: true }, tcg_sets: { id: 'sv03.5', name: '151', tcg_online_code: 'MEW' } })
  const datos = await import('/js/mi-coleccion/datos.js')
  datos.usarColeccionLocal()
  localStorage.removeItem('pd-escaner-solas')
  window.__ctx = { mercado: 'WEST', sesion: { user: { id: 'sin-cuenta' }, local: true }, sets: [{ tcg_online_code: 'MEW', name: '151' }], columnas: 'id', nombreDe: (c) => c.name, idiomaDeLaVista: () => 'es', variantesParaEditar: () => [{ id: 'normal' }], meterLinea() { __E__.metidas = (__E__.metidas || 0) + 1 }, repintar() {}, abrirAnadir() {}, deshacerAnadida: async () => { __E__.deshechas = (__E__.deshechas || 0) + 1; return true },
    buscarLeida: async (l) => (l.numero === '199' ? [carta('sv03.5-199', 'Charizard ex', '199')] : l.numero === '001' ? [carta('ecard1-1', 'Alakazam', '1'), carta('sv03.5-001', 'Bulbasaur', '001')] : []) }
  await m.abrirEscanerVivo(window.__ctx)
})
const lee = async (l, ms = 1200) => { await page.evaluate((l) => { __E__.lineas = l }, l); await page.waitForTimeout(ms) }
// El sitio que da el lector es el de las dos franjas juntas: arriba, el nombre; abajo, el número.
const A = 0.1, B = 0.85
await lee(L(['Charizard ex', A], ['MEWES', B], ['199/165', B]))
let v = await page.evaluate(() => ({ n: document.querySelectorAll('.ev-fila').length, t: document.querySelector('.ev-fila')?.textContent.replace(/\s+/g, ' ').trim(), b: document.querySelector('.ev-fila .pv-bandera')?.dataset.idioma, e: document.querySelector('.ev-estado').textContent, vibra: __E__.vibra.slice() }))
check('la carta sale sola abajo, con su bandera, y vibra; una vez aunque siga delante', v.n === 1 && /Charizard ex.*151 · 199/.test(v.t) && v.b === 'es' && v.vibra.length === 1, JSON.stringify(v))
await lee([], 1200)
await lee(L(['Alakazan', A], ['MEW EN', B], ['001/165', B]))
v = await page.evaluate(() => ({ n: document.querySelectorAll('.ev-fila').length, t: document.querySelector('.ev-fila b').textContent, todas: document.querySelector('.ev-todas').textContent, ver: !document.querySelector('.ev-todas').hidden }))
check('la siguiente, encima; y con dos pendientes sale «Añadir las 2»', v.n === 2 && v.t === 'Alakazam' && v.todas === 'Añadir las 2' && v.ver, JSON.stringify(v))
await page.click('.ev-fila [data-ev="otra"]')
check('«Otra» cambia a la otra con ese número', await page.evaluate(() => document.querySelector('.ev-fila b').textContent) === 'Bulbasaur')
await page.click('.ev-todas'); await page.waitForTimeout(600)
v = await page.evaluate(() => ({ h: document.querySelectorAll('.ev-hecha').length, m: __E__.metidas, vb: __E__.vibra.includes('SUCCESS'), ver: !document.querySelector('.ev-todas').hidden }))
check('las añade todas y el botón se va', v.h === 2 && v.m === 2 && v.vb && !v.ver, JSON.stringify(v))
await page.click('.ev-fila [data-ev="deshacer"]'); await page.waitForTimeout(200)
check('deshacer', await page.evaluate(() => __E__.deshechas === 1 && document.querySelectorAll('.ev-hecha').length === 1))
await page.click('.ev-solas'); await lee([], 1000); await lee(L(['Charizard ex', A], ['MEWES', B], ['199/165', B]), 1500)
check('con «Añadir solas», entra sin tocar nada', await page.evaluate(() => __E__.metidas === 3 && document.querySelector('.ev-fila').classList.contains('ev-hecha')))
const botones = await page.evaluate(() => [...document.querySelectorAll('.ev button, .ev select, .ev-solas')].filter((x) => x.getClientRects().length).map((x) => [x.className, Math.round(x.getBoundingClientRect().height)]).filter(([, h]) => h < 44))
check('todo se toca bien (44 px)', botones.length === 0, JSON.stringify(botones))
await page.click('[data-ev="cerrar"]'); await page.waitForTimeout(500)
const n1 = await page.evaluate(() => __E__.leidas); await page.waitForTimeout(700)
check('al cerrar se apaga la cámara y deja de leer', await page.evaluate(() => __E__.camara.getTracks().every((t) => t.readyState === 'ended')) && await page.evaluate(() => __E__.leidas) === n1)
check('la puerta está en Mi colección', await page.evaluate(() => !!document.querySelector('.app-escanear')))
check('sin errores', errores.length === 0, errores.join(' | '))
await ctx.close()
{
  const c2 = await browser.newContext({ ...dv, serviceWorkers: 'block' }); const p2 = await c2.newPage()
  await p2.goto(`${BASE}/mi-coleccion.html`, { waitUntil: 'domcontentloaded' }); await p2.waitForTimeout(2500)
  check('en el navegador no hay puerta (sin el lector del móvil no va bien)', await p2.evaluate(() => !document.querySelector('.app-escanear')))
}
await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
