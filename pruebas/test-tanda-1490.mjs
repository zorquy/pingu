// Tanda 1490 — El dibujo de un mazo Mega (salía la losa vacía).
//   Una mega lleva un número inventado (20000 + la base) y el dibujo oficial
//   se pedía con él: 404, la <img> se quitaba y «Mega Lucario ex» salía sin
//   dibujo en Tus mazos (lo vio el carrusel de Mis partidas). `idDeArte` lo
//   pasa al número de PokeAPI.
//   1. Lo puro: megas, X/Y, una sin número en PokeAPI y las formas.
//   2. Cada sitio que pinta el dibujo de un mazo pasa por idDeArte.
//   3. En pantalla: Estadísticas › Tus mazos con Mega Lucario lleva su dibujo.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { readFileSync } from 'node:fs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const RAIZ = process.env.RAIZ || process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || process.env.BASE || 'http://localhost:8893'
const SP = await import(`${RAIZ}/js/torneos/sprites-pokemon.js`)
const AR = await import(`${RAIZ}/js/torneos/arquetipos.js`)

console.log('\n── 1. Lo puro ──')
{
  const de = (nombre) => SP.idDeArte(AR.dexesDeNombre(nombre)[0])
  check('Mega Lucario ex → 10059 (su dibujo en PokeAPI)', de('Mega Lucario ex') === 10059, de('Mega Lucario ex'))
  check('  …Mega Absol → 10057 y Mega Lopunny → 10088', de('Mega Absol Box') === 10057 && de('Mega Lopunny ex') === 10088)
  check('  …las dos de Charizard, cada una la suya', de('Mega Charizard X ex') === 10034 && de('Mega Charizard Y ex') === 10035)
  check('  …una mega sin número en PokeAPI cae en su especie (Zygarde, 718)', de('Mega Zygarde ex') === 718, de('Mega Zygarde ex'))
  check('una especie pasa tal cual (Dragapult, 887)', de('Dragapult Dusknoir') === 887)
  check('una forma con número de PokeAPI pasa tal cual (Máscara Fuente, 10273)', SP.idDeArte(10273) === 10273)
  check('nada no es un número', SP.idDeArte(null) === null && SP.idDeArte(0) === null && SP.idDeArte('x') === null)
}

console.log('\n── 2. Todos los sitios pasan por idDeArte ──')
{
  const SITIOS = ['js/partidas-estadisticas.js', 'js/partidas-resumen.js', 'js/mis-partidas.js', 'js/perfil-resumen.js', 'js/perfil-torneos.js', 'js/torneos/torneo.js', 'js/mazos.js']
  for (const f of SITIOS) {
    const s = readFileSync(`${RAIZ}/${f}`, 'utf8')
    const llamadas = [...s.matchAll(/artePokemonHtml\(([^,]+),/g)].map((m) => m[1].trim())
    check(`${f}: el dibujo del mazo con idDeArte`, llamadas.length > 0 && llamadas.every((a) => a.startsWith('idDeArte(')), llamadas.join(' | '))
  }
}

console.log('\n── 3. En pantalla ──')
{
  const PE = await import(`${RAIZ}/js/partidas-estadisticas.js`)
  const html = PE.mazosHtml([{ mio: 'd:mega lucario ex', mioNombre: 'Mega Lucario ex', resultado: 'win', fecha: '2026-11-20' }])
  check('Tus mazos: Mega Lucario pide official-artwork/10059', /official-artwork\/10059\.png/.test(html) && !/20448/.test(html), html.replace(/\s+/g, ' ').slice(0, 300))

  const PARTIDAS = Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, user_id: 'user-1', mi_mazo: 'd:mega lucario ex', mi_mazo_nombre: 'Mega Lucario ex', rival_mazo: "d:n's zoroark ex", rival_mazo_nombre: "N's Zoroark", resultado: i % 2 ? 'win' : 'loss', jugada_el: '2026-11-2' + i, donde: 'TCG Live', created_at: new Date(Date.now() - i * 864e5).toISOString() }))
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  // Un PNG de 1×1 para el dibujo: lo que se mira es QUÉ se pide y que no se quita.
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
  // La que se registra DESPUÉS manda: primero el 404 de todo, luego el dibujo.
  await page.route(/cdn\.jsdelivr|limitlesstcg|githubusercontent/, (r) => r.fulfill({ status: 404, body: '' }))
  await page.route(/official-artwork/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }))
  await page.addInitScript((p) => { window.__FAKE_SESSION__ = 'user-1'; window.__FAKE_PARTIDAS__ = p; window.__FAKE_LOG_TORNEOS__ = [] }, PARTIDAS)
  await page.goto(`${BASE}/mis-partidas`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1800)
  await page.click('#partidasTabs [data-vista="stats"]').catch(() => {})
  await page.waitForTimeout(1500)
  const src = await page.evaluate(() => [...document.querySelectorAll('.pe-mazo .pe-mazo-arte')].map((i) => i.getAttribute('src')))
  check('Estadísticas › Tus mazos: la losa de Mega Lucario lleva su dibujo', src.length === 1 && /official-artwork\/10059\.png/.test(src[0]), JSON.stringify(src))
  check('sin errores de JavaScript', !errores.length, errores.join(' | '))
  await browser.close()
}

console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
