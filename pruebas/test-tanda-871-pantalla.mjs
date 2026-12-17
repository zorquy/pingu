// Tanda 871 — la hoja de compartir común (desde la 988: Instagram, con
// Historia y Publicación, y X) y «Compartir mi día» en pantalla.
//
// Se juega «¿Más caro o más barato?» entero (como la 583) y de ahí se abre
// la hoja: las tres pestañas, la vista previa de cada una, los dos
// formatos de imagen (1080×1350 y 1200×630), compartir y descargar, y el
// cierre. Luego «Compartir mi día» desde el bloque del siguiente reto y
// desde /retos.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { numeroDelDia } from '/home/user/pingu/js/reto-compartir.js'
import { textoParaCompartir } from '/home/user/pingu/js/mas-caro.js'
// 1268: el reto del día se sirve sin respuestas y lo corrige el árbitro.
import { instalarRetos } from './retos-falsos.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 220) : ''}`)
}
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const hoy = new Date().toISOString().slice(0, 10)
const CARTAS = [5, 12, 3, 40, 7, 9].map((precio, i) => ({
  id: `sv8-${i + 1}`, market: 'WEST', set_id: 'sv8', local_id: String(i + 1), name: `Carta ${i + 1}`, name_es: `Carta ${i + 1}`,
  image_path: `sv/sv8/${i + 1}`, precio, tcg_sets: { name: 'Mega Evolution', name_en: 'Mega Evolution', tcg_online_code: 'MEG' },
}))
const CARTA_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#c33"/></svg>'

const browser = await chromium.launch()
async function contexto({ movil = true, conPartidas = true } = {}) {
  const ctx = await browser.newContext({ viewport: movil ? { width: 390, height: 844 } : { width: 1280, height: 900 }, hasTouch: movil })
  await ctx.addInitScript(({ hoy, conPartidas }) => {
    window.__FAKE_SESSION__ = 'none'
    navigator.share = async (d) => { window.__compartido = { text: d.text, ficheros: (d.files || []).map((f) => f.name) }; return true }
    navigator.canShare = () => true
    try {
      localStorage.setItem('pokedoc-instalar-no', String(Date.now()))
      if (conPartidas) {
        localStorage.setItem('pokedoc-reto-hoy', JSON.stringify({ dia: hoy, tira: [true, false, true, true, true] }))
        localStorage.setItem('pokedoc-carta-del-dia', JSON.stringify({ dia: hoy, intentos: [1, 2, 3, 4, 5, 6].map(() => ({ id: 'x' })), acertada: false }))
        localStorage.setItem('pokedoc-quien-es', JSON.stringify({ dia: hoy, elegidos: [1, 2], acertada: true }))
      }
    } catch {}
  }, { hoy, conPartidas })
  await instalarRetos(ctx, { caro: { dia: hoy, numero: numeroDelDia(hoy), cartas: CARTAS } })
  await ctx.route('**/assets.tcgdex.net/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: CARTA_SVG }))
  await ctx.route('**/limitlesstcg.nyc3.cdn.digitaloceanspaces.com/**', (r) => r.abort())
  await ctx.route('**/.netlify/functions/imagen-carta**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: CARTA_SVG }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  return { ctx, page, errores }
}

async function jugarMasCaro(page) {
  await page.goto(`${BASE}/mas-caro.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  for (const r of ['mas', 'menos', 'menos', 'menos', 'mas']) {
    await page.click(`#mcrAcciones button[data-respuesta="${r}"]`)
    await page.waitForTimeout(1800)
  }
}
const medida = (page) => page.locator('#chPrevia img').evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight })).catch(() => null)

console.log('── 1. La hoja desde un reto (móvil) ──')
{
  const { ctx, page, errores } = await contexto()
  await jugarMasCaro(page)
  check('sin errores al jugar', errores.length === 0, errores.join(' | '))
  check('un solo «Compartir» (sin «Como imagen» aparte)', (await page.locator('#mcrCompartir').count()) === 1 && (await page.locator('#mcrImagen').count()) === 0)
  await page.click('#mcrCompartir')
  await page.waitForTimeout(1200)
  const hoja = page.locator('.ch-hoja[open]')
  check('se abre la hoja, modal', (await hoja.count()) === 1 && (await hoja.evaluate((d) => d.matches(':modal'))))
  check('  …con el título del reto', (await page.locator('#chTitulo').innerText()) === '¿Más caro o más barato?')
  // 988: dos redes, sin pestaña de texto.
  // Desde la 1598, tres: Enviar (la de entrada), Instagram y X.
  check('  …y tres pestañas: Enviar, Instagram y X (1598)', (await page.locator('[data-ch-red]').count()) === 3 && (await page.locator('[data-ch-red="enviar"]').getAttribute('aria-pressed')) === 'true' && /Instagram/.test(await page.locator('[data-ch-red="instagram"]').innerText()) && (await page.locator('[data-ch-red="x"]').getAttribute('aria-label')) === 'X' && (await page.locator('[data-ch-pestana]').count()) === 0)
  await page.click('[data-ch-red="instagram"]')
  await page.waitForTimeout(1200)
  check('  …e Instagram abre en Historia', (await page.locator('[data-ch-red="instagram"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-ch-forma="historia"]').getAttribute('aria-pressed')) === 'true')
  check('la historia es de verdad: 1080×1920', JSON.stringify(await medida(page)) === '{"w":1080,"h":1920}', JSON.stringify(await medida(page)))
  check('  …y la nota lo dice', /1080 × 1920/.test(await page.locator('#chNota').innerText()))
  const alto = await page.locator('#chPrevia img').evaluate((i) => i.getBoundingClientRect().height)
  check('  …y en el móvil la vertical no se come la pantalla (≤ 40 vh)', alto <= 844 * 0.4 + 1, String(alto))
  const caja = await hoja.evaluate((d) => d.getBoundingClientRect().toJSON())
  check('en el móvil sale desde abajo, a lo ancho', caja && caja.width >= 380 && Math.abs(caja.y + caja.height - 844) < 2, JSON.stringify(caja))
  const botones = await page.locator('.ch-acciones > :not([hidden])').evaluateAll((bs) => bs.map((b) => ({ t: b.innerText.trim(), h: b.getBoundingClientRect().height })))
  check('dos botones de 44 px: «Compartir…» y «Descargar»', botones.length === 2 && botones.every((b) => b.h >= 44) && botones[0].t.includes('Compartir') && botones[1].t === 'Descargar', JSON.stringify(botones))
  // Las respuestas de arriba: 12>5 ✓, 3<12 ✓, 40>3 ✗ («menos»), 7<40 ✓, 9>7 ✓.
  const esperado = textoParaCompartir({ dia: hoy, tira: [true, true, false, true, true], rachaDias: 0 })
  check('  …con la cabecera única (870)', esperado.startsWith(`PokeDoc #${numeroDelDia(hoy)} · Más caro o barato · 4/5`))
  await page.click('[data-ch-compartir]')
  await page.waitForFunction(() => window.__compartido, null, { timeout: 8000 }).catch(() => {})
  const c = await page.evaluate(() => window.__compartido)
  check('«Compartir…» manda la historia en PNG con el texto', c?.ficheros?.[0] === `mas-caro-${numeroDelDia(hoy)}-historia.png` && c?.text === esperado, JSON.stringify(c))
  // Publicación.
  await page.click('[data-ch-red="instagram"]').catch(() => {}) // 1598: Historia y Publicación están en Instagram
  await page.waitForTimeout(300)
  await page.click('[data-ch-forma="publicacion"]')
  await page.waitForTimeout(900)
  check('«Publicación» la dibuja a 1080×1350', JSON.stringify(await medida(page)) === '{"w":1080,"h":1350}', JSON.stringify(await medida(page)))
  await page.click('[data-ch-compartir]')
  await page.waitForFunction((n) => window.__compartido?.ficheros?.[0] === n, `mas-caro-${numeroDelDia(hoy)}.png`, { timeout: 8000 }).catch(() => {})
  check('  …y «Compartir…» manda «mas-caro-N.png»', (await page.evaluate(() => window.__compartido))?.ficheros?.[0] === `mas-caro-${numeroDelDia(hoy)}.png`)
  // X.
  await page.click('[data-ch-red="x"]')
  await page.waitForTimeout(900)
  check('X la dibuja apaisada, 1200×630', JSON.stringify(await medida(page)) === '{"w":1200,"h":630}', JSON.stringify(await medida(page)))
  check('  …sin las formas de Instagram', await page.locator('#chFormas').isHidden())
  check('  …con el texto que se publica a la vista', (await page.locator('#chTextoX').innerText()) === esperado, await page.locator('#chTextoX').innerText())
  const x = page.locator('[data-ch-x]')
  check('  …y «Publicar en X» abre su cuadro con ese texto', await x.isVisible() && decodeURIComponent(new URL(await x.getAttribute('href')).searchParams.get('text') || '') === esperado)
  await page.evaluate(() => { navigator.share = undefined; navigator.canShare = undefined })
  const [descarga] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('[data-ch-descargar]')])
  check('  …y «Descargar» baja «mas-caro-N-x.png»', descarga?.suggestedFilename() === `mas-caro-${numeroDelDia(hoy)}-x.png`, descarga?.suggestedFilename())
  const [descarga2] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('[data-ch-compartir]')])
  check('sin hoja del sistema (el PC), «Compartir…» descarga', descarga2?.suggestedFilename() === `mas-caro-${numeroDelDia(hoy)}-x.png`, descarga2?.suggestedFilename())
  await page.click('[data-ch-cerrar]')
  await page.waitForTimeout(300)
  check('la X cierra', (await page.locator('.ch-hoja[open]').count()) === 0)
  check('sin errores', errores.length === 0, errores.join(' | '))

  console.log('── 2. El final: tres salidas, sin «Compartir mi día» (988) ──')
  check('ya no hay «Compartir mi día» al acabar', (await page.locator('#mcrFinal .rj-mi-dia, #mcrFinal [data-mi-dia]').count()) === 0)
  const salidas = await page.locator('#mcrFinal .rj-salidas a, #mcrFinal .rj-salidas button').evaluateAll((es) => es.map((e) => e.innerText.trim()))
  check('  …el siguiente, «Retar a un amigo» (1493), Compartir y Jugar otra vez', salidas.length === 4 && /^Siguiente: /.test(salidas[0]) && salidas.slice(1).join() === 'Retar,Compartir,Otra vez', JSON.stringify(salidas))
  await ctx.close()
}

console.log('── 3. En el ordenador, centrada ──')
{
  const { ctx, page, errores } = await contexto({ movil: false })
  await jugarMasCaro(page)
  await page.click('#mcrCompartir')
  await page.waitForTimeout(900)
  const caja = await page.locator('.ch-hoja[open]').evaluate((d) => d.getBoundingClientRect().toJSON())
  check('la hoja va centrada y no a lo ancho (ni pegada a la esquina)', caja && caja.width <= 520 && Math.abs(caja.x + caja.width / 2 - 640) < 4 && caja.y > 40, JSON.stringify(caja))
  check('  …sin tirador', !(await page.locator('.ch-tirador').isVisible()))
  // Tocar el velo cierra.
  await page.mouse.click(20, 20)
  await page.waitForTimeout(300)
  check('tocar fuera cierra', (await page.locator('.ch-hoja[open]').count()) === 0)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 4. /retos: sin «Compartir mi día» (989) ──')
{
  // PINGU: «compartir mi día lo quitaría directamente». Se comparte cada reto.
  const { ctx, page, errores } = await contexto()
  await page.goto(`${BASE}/retos.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  check('con retos hechos, el menú ya no ofrece «Compartir mi día»', (await page.locator('.rt-compartir-dia, [data-mi-dia]').count()) === 0)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 5. Los otros cuatro retos y el cuestionario van por la misma hoja ──')
{
  const { readFileSync } = await import('node:fs')
  const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
  for (const f of ['carta-del-dia-juego', 'quien-es-juego', 'ordena-precio-juego', 'que-expansion-juego', 'curso']) {
    const s = readFileSync(`${RAIZ}/js/${f}.js`, 'utf8')
    check(`${f}: abre compartir-hoja.js con texto e imagen, sin su propio navigator.share`, /import\('\.\/compartir-hoja\.js'\)/.test(s) && /imagen: (imagenDelResultado|async \(formato\))/.test(s) && !/navigator\.share\(/.test(s))
  }
  const quien = readFileSync(`${RAIZ}/js/quien-es-juego.js`, 'utf8')
  check('«¿Quién es?» pinta el dibujo del Pokémon cuadrado (fotoProporcion: 1)', /fotoProporcion: 1/.test(quien) && /urlsDelDibujo\(buena\)/.test(quien))
  const ordena = readFileSync(`${RAIZ}/js/ordena-precio-juego.js`, 'utf8')
  check('«Ordena» pinta una fila de cuatro por intento (lo que dijo el árbitro de cada uno, 1268)', /filas: estado\.intentos\.map\(\(_, n\) => bienes\[n\] \|\| \[\]\)/.test(ordena))
}

await browser.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK')
process.exit(fails ? 1 : 0)
