// Tanda 1581 — Los torneos «en la puerta» (en persona con «Solo tú los apuntas»). PINGU, con
// la Copa Tradeitto 2: «pone 0 de 32 plazas, como que falta gente por apuntarse, pero no
// puedes apuntarte». Eligió lo recomendado:
//   · hasta el día, el TAMAÑO: «Hasta 32 · jugadores, plazas en la puerta» o «Sin límite»,
//     en la ficha, en la caja de la sala, en la lista y en el destacado;
//   · en la lista y el destacado, la chapa «En la puerta» en vez de «Apuntarme»;
//   · el día, el contador de verdad: «0/32 · ya en la sala»;
//   · al crear uno «en la puerta» sin haber tocado las plazas, «Sin límite».
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const dentroDe = (dias) => new Date(Date.now() + dias * 86400e3).toISOString()
const T = (extra = {}) => ({ id: 'torneo-1', slug: 'copa', name: 'Copa Tradeitto 2', status: 'registration_open', admin_id: 'admin-1', swiss_rounds: 6, top_cut_size: 0, max_players: 32, start_at: dentroDe(4), format: 'standard', checkin_minutes: 0, round_time_minutes: 30, modalidad: 'presencial', lugar: 'Tradeitto 2', direccion: 'Hotel Occidental Bilbao', inscripcion: 'organizador', ...extra })
const browser = await chromium.launch()
async function abrir(ruta, { torneos = [T()], movil = false } = {}) {
  const page = await browser.newPage(movil ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } })
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.route(/\/sprite\/|limitlesstcg|jsdelivr|githubusercontent/, (r) => r.fulfill({ status: 404, body: '' }))
  await page.addInitScript(([t]) => {
    window.__FAKE_SESSION__ = 'user-1'
    window.__FAKE_TORNEOS__ = t
    window.__FAKE_INSCRIPCIONES__ = []
    window.__FAKE_PERFILES__ = [{ id: 'user-1', username: 'pingu', display_name: 'pingu' }, { id: 'admin-1', username: 'tienda', display_name: 'tienda' }]
    try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}
  }, [torneos])
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2600)
  return { page, errores }
}
const texto = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '), sel)

console.log('── 1. La ficha, antes del día ──')
for (const [max, espera] of [[32, 'Hasta 32'], [null, 'Sin límite']]) {
  const { page, errores } = await abrir('/torneo?slug=copa', { torneos: [T({ max_players: max })] })
  const cuerpo = await page.evaluate(() => document.body.textContent.replace(/\s+/g, ' '))
  check(`${espera}: la cifra dice el tamaño, no «0/…»`, cuerpo.includes(espera) && /plazas en la puerta/.test(cuerpo) && !/quedan 32/.test(cuerpo) && !/0\/32/.test(cuerpo), cuerpo.match(/.{0,60}plazas en la puerta.{0,30}/)?.[0])
  check('  …y la caja de la sala, que se apunta en la puerta', /Se apunta en la puerta, el mismo día/.test(cuerpo) && !/en la sala/.test(cuerpo.replace('ya en la sala', '')), cuerpo.match(/.{0,40}Se apunta en la puerta.{0,40}/)?.[0])
  check('  sin errores', !errores.length, errores.join(' | '))
  await page.close()
}

console.log('── 2. La ficha, el día ──')
{
  const { page, errores } = await abrir('/torneo?slug=copa', { torneos: [T({ start_at: new Date(Date.now() + 20 * 60e3).toISOString() })] })
  const cuerpo = await page.evaluate(() => document.body.textContent.replace(/\s+/g, ' '))
  check('el día vuelve el contador: «0/32 · ya en la sala»', /0\/32/.test(cuerpo) && /ya en la sala/.test(cuerpo) && /apuntándose ahora/.test(cuerpo), cuerpo.match(/.{0,40}ya en la sala.{0,30}/)?.[0])
  check('  sin errores', !errores.length, errores.join(' | '))
  await page.close()
}

console.log('── 3. /torneos: el destacado y la lista ──')
for (const movil of [false, true]) {
  const { page, errores } = await abrir('/torneos', { torneos: [T(), T({ id: 'torneo-2', slug: 'otra', name: 'Otra en la puerta', start_at: dentroDe(6), max_players: null })], movil })
  const acciones = await texto(page, '.torneo-pie-accion')
  const losas = await texto(page, '.tdest-losa, .tf-plazas')
  check(`${movil ? 'móvil' : 'PC'}: sin «Apuntarme», con «En la puerta»`, !/Apuntarme|Pedir plaza/.test(acciones) && /En la puerta/.test(acciones), acciones)
  check(`${movil ? 'móvil' : 'PC'}: las plazas, el tamaño («32 plazas», «Sin límite»)`, /32 ?plazas/.test(losas) && /Sin límite/.test(losas) && !/0\/32/.test(losas), losas)
  check('  sin errores', !errores.length, errores.join(' | '))
  await page.close()
}

console.log('── 4. Al crear uno «en la puerta» sin tocar las plazas, «Sin límite» ──')
{
  const { page, errores } = await abrir('/torneos', { torneos: [] })
  const espera = () => page.waitForTimeout(320)
  await page.click('#btnNuevoTorneo')
  await page.waitForSelector('#torneoCrear[open]')
  await page.fill('#torneoNombre', 'Copa de la Tienda'); await page.keyboard.press('Enter'); await espera()
  await page.click('.tc-opcion[data-campo="torneoModalidad"][data-valor="presencial"]'); await espera()
  await page.fill('#torneoLugar', 'Cartas Bilbao'); await page.fill('#torneoDireccion', 'Calle Ercilla 12, Bilbao')
  await page.click('#btnPasoSiguiente'); await espera()
  await page.click('.tc-opcion[data-campo="torneoTipo"][data-valor="standard"]'); await espera()
  await page.click('[data-chips="dia"] [data-dia]:nth-child(2)')
  await page.click('#btnPasoSiguiente'); await espera()
  // Las plazas, sin tocar.
  await page.click('#btnPasoSiguiente'); await espera()
  await page.click('#btnPasoSiguiente'); await espera()
  await page.click('.tc-opcion[data-campo="torneoMinutos"][data-valor="50"]'); await espera()
  await page.click('.tc-opcion[data-campo="torneoInscripcion"][data-valor="organizador"]'); await espera()
  check('«Solo tú los apuntas» deja «Sin límite»', await page.evaluate(() => document.getElementById('torneoSinLimite').checked))
  check('  sin errores', !errores.length, errores.join(' | '))
  await page.close()
}
await browser.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
