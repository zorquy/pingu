// Tanda 1561 — Una noticia firmada como creador, en pantalla (PINGU). El editor
// enseña «Firma: Equipo PokeDoc / Como creador de contenido» solo a quien es
// creador y solo en una noticia; la noticia firmada así sale con su nombre, la
// chapa «Creador de contenido» y su tarjeta al final, y la del equipo, como
// siempre («Noticia de PokeDoc», sin nombre). Y cuenta en Creadores.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 200) : ''}`) }
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const b = await chromium.launch()
const abrir = async (ruta, semillas, { ancho = 1200, alto = 1000 } = {}) => {
  const page = await b.newPage({ viewport: { width: ancho, height: alto } })
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) window[k] = v }, { __FAKE_CATEGORIAS__: [{ id: 'cat-1', name: 'Estrategia', slug: 'estrategia' }], ...semillas })
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2600)
  return { page, errores }
}

console.log('── Lo puro ──')
const C = await import(`${RAIZ}/js/perfil-creador.js`)
check('una guía cuenta como suya', C.cuentaComoSuya({ kind: 'guide' }))
check('una noticia del equipo, no', !C.cuentaComoSuya({ kind: 'news', firma: 'equipo' }) && !C.cuentaComoSuya({ kind: 'news' }))
check('una noticia firmada como creador, sí', C.cuentaComoSuya({ kind: 'news', firma: 'creador' }))

console.log('── El editor ──')
{
  const { page, errores } = await abrir('/editor-guia', { __FAKE_SESSION__: 'user-2', __FAKE_PERFIL__: { is_writer: true, is_admin: false, is_creator: true } }, { ancho: 390, alto: 844 })
  check('sin errores', !errores.length, errores[0])
  check('en una guía no sale la firma', !(await page.locator('#mgFirmaCampo').isVisible()))
  await page.selectOption('#mgKind', 'news')
  check('en una noticia, un creador elige la firma', await page.locator('#mgFirmaCampo').isVisible())
  check('  …y empieza en «Equipo PokeDoc»', (await page.getAttribute('[data-firma="equipo"]', 'aria-pressed')) === 'true')
  await page.click('[data-firma="creador"]')
  check('  …y se cambia a «Como creador de contenido»', (await page.getAttribute('[data-firma="creador"]', 'aria-pressed')) === 'true' && (await page.getAttribute('[data-firma="equipo"]', 'aria-pressed')) === 'false')
  const r = await page.locator('[data-firma="creador"]').boundingBox()
  check('  …con botones de 40 px o más', r && r.height >= 40, r && r.height)
  check('  …y no se sale de lado', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await page.close()
}
{
  const { page } = await abrir('/editor-guia', { __FAKE_SESSION__: 'user-2', __FAKE_PERFIL__: { is_writer: true, is_admin: false, is_creator: false } })
  await page.selectOption('#mgKind', 'news')
  check('sin la marca de creador, no hay firma que elegir', !(await page.locator('#mgFirmaCampo').isVisible()))
  await page.close()
}

console.log('── La noticia ──')
const noticia = (extra = {}) => ({
  id: 'n-1', slug: 'mas-caidas-2026', title: 'Las cartas que más han caído en 2026', description: 'El repaso del año.', kind: 'news',
  author_id: 'user-2', review_status: 'approved', published_at: '2026-12-10T10:00:00Z', category_id: 'cat-1',
  reference_blocks: [{ type: 'paragraph', text: 'Diez cartas.' }], ...extra,
})
const perfiles = [{ id: 'user-2', username: 'pingu', display_name: 'PINGU', is_writer: true, is_creator: true }]
{
  const { page, errores } = await abrir('/guia?slug=mas-caidas-2026', { __FAKE_SESSION__: 'none', __FAKE_PERFILES__: perfiles, __FAKE_GUIAS__: [noticia({ firma: 'creador' })] })
  check('sin errores', !errores.length, errores[0])
  const firma = await page.locator('.guide-author').textContent().catch(() => '')
  check('firmada como creador: su nombre arriba con la chapa', /PINGU/.test(firma) && (await page.locator('.guide-author .guia-chapa-creador').textContent().catch(() => '')) === 'Creador de contenido', firma.replace(/\s+/g, ' '))
  check('  …su nombre lleva a su perfil', /\/usuario\/pingu/.test((await page.locator('.guide-author a[href*="/usuario/"]').first().getAttribute('href').catch(() => '')) || ''))
  check('  …y su tarjeta al final', await page.locator('#guiaAutor').count() === 1)
  await page.close()
}
{
  const { page } = await abrir('/guia?slug=mas-caidas-2026', { __FAKE_SESSION__: 'none', __FAKE_PERFILES__: perfiles, __FAKE_GUIAS__: [noticia({ firma: 'equipo' })] })
  const firma = await page.locator('.guide-author').textContent().catch(() => '')
  check('del equipo: «Noticia de PokeDoc», sin nombre ni tarjeta', !/PINGU/.test(firma) && (await page.locator('#guiaAutor').count()) === 0, firma.replace(/\s+/g, ' '))
  await page.close()
}
await b.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
