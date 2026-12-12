// Tanda 1564 — Cada catálogo, sus rarezas (PINGU: «si cambio al catálogo
// japonés, las rarezas se mantienen las occidentales… las rarezas asiáticas
// y occidentales son distintas»). Y la lupa encuentra por rareza: «si busco
// una rareza, no sale».
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Lo puro ──')
const { rarezaEnBusqueda, RAREZAS_JP, formasDeRarezaJp } = await import(`${RAIZ}/js/rarezas-nombres.js`)
for (const k of ['Art Rare', 'Special Art Rare', 'Super Rare', 'Triple Rare', 'Character Rare', 'Character Super Rare', 'Shiny Super Rare']) check(`el japonés tiene ${k}`, k in RAREZAS_JP)
check('…y no las occidentales que allí no existen', !('Special illustration rare' in RAREZAS_JP) && !('Illustration rare' in RAREZAS_JP))
check('la AR también casa con «Illustration rare» (como la escribe TCGdex)', formasDeRarezaJp('Art Rare').includes('Illustration rare'))
const p = (t, m) => rarezaEnBusqueda(t, m)
check('«Pikachu SAR» en el japonés: Pikachu + SAR', p('Pikachu SAR', 'JP')?.clave === 'Special Art Rare' && p('Pikachu SAR', 'JP')?.resto === 'pikachu')
check('«charizard sir» en el occidental', p('charizard sir', 'WEST')?.clave === 'Special illustration rare' && p('charizard sir', 'WEST')?.resto === 'charizard')
check('«rara ilustración especial» sola: todas, sin nombre', p('rara ilustración especial', 'WEST')?.resto === '' && p('rara ilustración especial', 'WEST')?.formas.includes('Special illustration rare'))
check('«AR» no es rareza en el occidental', p('umbreon ar', 'WEST') === null)
check('las letras sueltas no cuentan («Mew S»)', p('mew s', 'JP') === null && p('pikachu c', 'WEST') === null)
check('un nombre sin rareza sigue siendo un nombre', p('pikachu', 'WEST') === null && p('rare candy', 'WEST') === null)

console.log('── /cartas: el filtro de Rareza cambia con el catálogo ──')
const b = await chromium.launch()
for (const movil of [true, false]) {
  const ctx = await contexto(b, movil, null, () => { try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.setItem('mc-vista', 'es') } catch {} })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/cartas`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const rarezas = () => page.evaluate(() => [...document.querySelectorAll('#mcBuscarGrupos [data-cgrupo="rarity"]')].map((e) => ({ v: e.dataset.cvalor, t: e.textContent.trim(), sello: !!e.querySelector('.rareza-marca') })))
  const occ = await rarezas()
  check(`${movil ? 'móvil' : 'PC'}: en el occidental, las occidentales`, occ.some((r) => r.v === 'Special illustration rare') && !occ.some((r) => r.v === 'Art Rare'), occ.map((r) => r.v).join(', '))
  // Una occidental puesta antes de cambiar.
  await page.evaluate(() => document.querySelector('#mcBuscarGrupos [data-cvalor="Special illustration rare"]')?.click())
  await page.evaluate(() => { const s = document.querySelector('.mc-mercado'); s.value = 'ja'; s.dispatchEvent(new Event('change', { bubbles: true })) })
  await page.waitForTimeout(1500)
  const jp = await rarezas()
  check('  …en el japonés, las japonesas: AR, SAR, SR, CHR…', ['Art Rare', 'Special Art Rare', 'Super Rare', 'Character Rare'].every((k) => jp.some((r) => r.v === k)) && !jp.some((r) => r.v === 'Special illustration rare'), jp.map((r) => r.t).join(', '))
  check('  …con sus letras: en el sello (SAR) o en el rótulo (UR)', jp.find((r) => r.v === 'Special Art Rare')?.sello && jp.find((r) => r.v === 'Special Art Rare')?.t === 'SARSpecial Art Rare' && jp.find((r) => r.v === 'Ultra Rare')?.t.includes('(UR)'), jp.map((r) => r.t).join(', '))
  check('  …y la SIR que estaba puesta se ha quitado (no existe aquí)', !jp.some((r) => r.v === 'Special illustration rare') && !(await page.evaluate(() => document.querySelector('#mcBuscarGrupos [aria-pressed="true"][data-cgrupo="rarity"]'))))
  await page.evaluate(() => { const s = document.querySelector('.mc-mercado'); s.value = 'es'; s.dispatchEvent(new Event('change', { bubbles: true })) })
  await page.waitForTimeout(1500)
  const otraVez = await rarezas()
  check('  …y al volver al occidental, vuelven las suyas', otraVez.some((r) => r.v === 'Special illustration rare') && !otraVez.some((r) => r.v === 'Art Rare'))
  check('  …sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await b.close()

console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden')
process.exit(fails ? 1 : 0)
