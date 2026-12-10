// Tanda 1554 — Un torneo que no empieza, en pantalla. Se mira:
//   · en /torneos, pasada su hora: la chapa «Sin empezar · debía ser…» en
//     ámbar, sin «Pedir plaza»; a quien lo organiza, «Decidir»; y no sale
//     destacado arriba;
//   · en la ficha, a quien lo organiza: la caja con Cambiar la fecha y
//     Cancelar (que pulsan los de siempre); a quien mira: «Ya no se piden
//     plazas», sin el formulario;
//   · al crear uno a las 00:00, la primera vez pregunta «¿Seguro que a
//     medianoche?» y la segunda sigue.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
const haceH = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const dentroDe = (dias) => new Date(Date.now() + dias * 86400e3).toISOString()
const T = (extra = {}) => ({ id: 'torneo-1', slug: 'mega-bob', name: 'Mega bob', status: 'registration_open', admin_id: 'admin-1', swiss_rounds: 3, top_cut_size: 0, max_players: 8, start_at: haceH(0.5), format: 'standard', checkin_minutes: 0, round_time_minutes: 25, modalidad: 'presencial', lugar: 'Dopa', direccion: 'Calle villa', inscripcion: 'pedir', ...extra })
const OTRO = T({ id: 'torneo-2', slug: 'copa-sabado', name: 'Copa del sábado', start_at: dentroDe(3), banner_url: 'https://ejemplo.supabase.co/storage/v1/object/public/x/b.png' })

const browser = await chromium.launch()
async function abrir(ruta, { sesion = 'admin-1', torneos = [T(), OTRO], movil = false } = {}) {
  const ctx = await browser.newContext(movil ? { ...devices['iPhone 13'], locale: 'es-ES' } : { viewport: { width: 1280, height: 900 }, locale: 'es-ES' })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.route(/\/sprite\/|limitlesstcg|jsdelivr|githubusercontent|supabase\.co\/storage/, (r) => r.fulfill({ status: 404, body: '' }))
  await page.addInitScript(([s, t]) => {
    window.__FAKE_SESSION__ = s
    window.__FAKE_TORNEOS__ = t
    window.__FAKE_INSCRIPCIONES__ = []
    window.__FAKE_PERFILES__ = [{ id: 'user-1', username: 'pingu', display_name: 'pingu' }, { id: 'admin-1', username: 'fazesergiodiaz2008', display_name: 'fazesergiodiaz2008' }]
    try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}
  }, [sesion, torneos])
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2600)
  return { ctx, page, errores }
}

console.log('── 1. La lista ──')
{
  const { ctx, page, errores } = await abrir('/torneos', { sesion: 'user-1' })
  const fila = page.locator('article.tf[data-torneo-id="torneo-1"]').first()
  check('la fila dice «Sin empezar · debía ser a las …»', /^Sin empezar · debía ser a las \d\d:\d\d$/.test((await fila.locator('.tf-chapa.sin-empezar').textContent().catch(() => '')) || ''), await fila.innerText().catch(() => ''))
  check('  …sin «Pedir plaza» (un «Ver»)', (await fila.locator('.torneo-btn-apuntarse').count()) === 0 && (await fila.locator('.torneo-pie-accion').textContent()).trim() === 'Ver')
  check('  …con su borde en ámbar', await fila.evaluate((f) => getComputedStyle(f).getPropertyValue('--c').trim() !== '' && getComputedStyle(f).boxShadow.includes('inset')))
  check('  …y no sale destacado arriba (el destacado es el otro)', (await page.locator('.tf-destacado, .torneo-destacado, [data-destacado]').evaluateAll((ds) => ds.map((d) => d.textContent).join(' '))).indexOf('Mega bob') < 0)
  const otro = page.locator('article.tf[data-torneo-id="torneo-2"]').first()
  check('el que viene sigue con su botón de apuntarse', (await otro.count()) === 0 || (await otro.locator('.tf-chapa.sin-empezar').count()) === 0)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1554-lista.png` })
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page } = await abrir('/torneos', { sesion: 'admin-1' })
  const fila = page.locator('article.tf[data-torneo-id="torneo-1"]').first()
  check('a quien lo organiza, «Decidir» (a la ficha)', (await fila.locator('.torneo-pie-accion').textContent()).trim() === 'Decidir' && /ver=torneo/.test(await fila.locator('.torneo-pie-accion').getAttribute('href')))
  await ctx.close()
}

console.log('── 2. La ficha ──')
{
  const { ctx, page, errores } = await abrir('/torneo?slug=mega-bob&ver=torneo', { sesion: 'admin-1', movil: true })
  const caja = page.locator('#torneoSinEmpezar')
  check('al organizador, la caja «Tu torneo debía ser a las …»', (await caja.isVisible()) && /^Tu torneo debía ser a las \d\d:\d\d/.test(await caja.locator('b').first().textContent()), await caja.innerText().catch(() => ''))
  const datos = await page.locator('#torneoDatos').innerText()
  const horaCab = (/· (\d\d:\d\d)/.exec(datos) || [])[1]
  check('  …con la misma hora que la cabecera', Boolean(horaCab) && (await caja.locator('b').first().textContent()).endsWith(horaCab), `${horaCab} / ${await caja.locator('b').first().textContent()}`)
  check('  …la cabecera dice «Sin empezar», y sin «Cerrar inscripciones»', /Sin empezar/.test(datos) && !/Abierto/.test(datos) && (await page.locator('#btnCerrarInscripciones').count()) === 0, datos.replace(/\s+/g, ' '))
  check('  …con «Cambiar la fecha» y «Cancelar»', (await caja.locator('[data-sin-empezar="fecha"]').count()) === 1 && (await caja.locator('[data-sin-empezar="cancelar"]').count()) === 1)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1554-organizador.png` })
  await caja.locator('[data-sin-empezar="fecha"]').click()
  await page.waitForSelector('#torneoEditor, #editarInscripcion', { timeout: 6000 }).catch(() => {})
  check('  …«Cambiar la fecha» abre el editor de siempre', (await page.locator('#torneoEditor, #editarInscripcion').count()) > 0)
  check('  …sin errores ni scroll de lado', !errores.length && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/torneo?slug=mega-bob&ver=torneo', { sesion: 'user-1', movil: true })
  check('a quien mira: «Ya no se piden plazas», sin el formulario', (await page.locator('.torneo-sin-empezar-jugador').count()) === 1 && /Ya no se piden plazas/.test(await page.locator('.torneo-sin-empezar-jugador').textContent()) && (await page.locator('#btnInscribirme').count()) === 0)
  check('  …y sin la caja del organizador', (await page.locator('#torneoSinEmpezar').count()) === 0)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1554-jugador.png` })
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page } = await abrir('/torneo?slug=copa-sabado&ver=torneo', { sesion: 'user-1' })
  check('uno que aún no ha llegado sigue con «Pedir plaza»', (await page.locator('#btnInscribirme').count()) === 1 && (await page.locator('.torneo-sin-empezar-jugador').count()) === 0)
  await ctx.close()
}

console.log('── 3. Crear uno a medianoche ──')
{
  const { ctx, page, errores } = await abrir('/torneos', { sesion: 'admin-1', torneos: [] })
  await page.click('#btnNuevoTorneo')
  await page.waitForSelector('#torneoCrear[open]', { timeout: 6000 })
  await page.fill('#torneoNombre', 'Mega bob')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  await page.click('.tc-opcion[data-campo="torneoModalidad"][data-valor="online"]')
  await page.waitForTimeout(400)
  await page.click('.tc-opcion[data-campo="torneoTipo"][data-valor="standard"]')
  await page.waitForTimeout(400)
  const fecha = new Date(Date.now() + 3 * 86400e3)
  const v = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}T00:00`
  await page.fill('#torneoFecha', v)
  await page.click('#btnPasoSiguiente')
  await page.waitForTimeout(400)
  check('a las 00:00, la primera vez se queda y pregunta', (await page.locator('#torneoFecha').isVisible()) && (await page.locator('#torneoMedianoche').isVisible()))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1554-crear.png` })
  await page.click('#btnPasoSiguiente')
  await page.waitForTimeout(400)
  check('  …y la segunda sigue', !(await page.locator('#torneoFecha').isVisible()))
  await page.click('#btnPasoAtras, #btnPasoAnterior, [data-tc="atras"]').catch(() => {})
  await page.waitForTimeout(300)
  if (await page.locator('#torneoFecha').isVisible()) {
    await page.click('[data-hora="18:00"]')
    await page.waitForTimeout(200)
    check('  …y con otra hora el aviso se va', !(await page.locator('#torneoMedianoche').isVisible()), await page.evaluate(() => [document.getElementById('torneoFecha').value, document.getElementById('torneoMedianoche').hidden, getComputedStyle(document.getElementById('torneoMedianoche')).display].join(' ')))
  }
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
