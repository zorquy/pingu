// Tanda 1523 — Las filas de filtros, todas iguales (PINGU, con la captura de
// una expansión en el móvil: «la rueda es los filtros, pero ya los tenemos a
// la derecha… el de apilar… con su icono y en vez de que un desplegable sea
// un clicable y ya está… el mosaico o lista, lo mismo… igualarlos todos»).
//   · sin rueda en ninguna fila (la de Cartas solo abre la columna del PC
//     ancho); lo que solo abría ella tiene botón (Expansión, Más);
//   · cada mando de la fila es la misma pieza (`.mc-boton-filtro`), con su
//     icono y su palabra, a la misma altura;
//   · la vista CAMBIA al tocarla (Cuadrícula → Lista → Archivador) y «Páginas»
//     sale solo con el archivador; Apilar cambia al tocarlo;
//   · con algo puesto, la fila acaba en «Limpiar», que lo quita todo;
//   · la página no se ensancha;
//   · sin rueda, ningún grupo de la hoja se queda sin su botón (el idioma
//     de Cartas se quedó así en el primer intento).
import { chromium, sembrar, BASE } from './fixtures-app.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const { BOTONES_DE_FILTRO } = await import(`${RAIZ}/js/mi-coleccion/fila-filtros.js`)

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()
async function abrir(ruta, { ancho = 390, movil = true } = {}) {
  const ctx = await b.newContext({ viewport: { width: ancho, height: 844 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  return { ctx, page, errores }
}
// Los mandos visibles de una fila: qué pieza son, si llevan icono y palabra, y su alto.
const mandos = (page, sel) => page.evaluate((sel) => {
  const fila = document.querySelector(sel)?.closest('.mc-mandos')
  if (!fila) return null
  return [...fila.querySelectorAll(':scope > button, :scope > .mc-botones-filtro > button')].filter((x) => x.offsetParent && getComputedStyle(x).display !== 'none').map((x) => ({
    id: x.id || x.dataset.boton || (x.matches('[data-limpiar]') ? 'limpiar' : ''),
    pieza: x.classList.contains('mc-boton-filtro'),
    icono: !!x.querySelector('svg, .rareza-marca'),
    palabra: (x.querySelector('.mc-boton-txt, .mc-chip-texto, .mc-mitad')?.textContent || '').trim(),
    alto: Math.round(x.getBoundingClientRect().height),
  }))
}, sel)

const PANTALLAS = [
  ['Cartas', '/mi-coleccion?ver=cartas', '#mcCartasBotones', 'mcPanelFiltros'],
  ['expansión', '/mi-coleccion?ver=album&set=sv08', '#mcAlbumBotones', 'mcAlbumPanelFiltros'],
  ['Buscar', '/mi-coleccion?ver=buscar&q=char', '#mcBuscarBotones', 'mcBuscarPanelFiltros'],
  ['Pokédex', '/mi-coleccion?ver=pokedex', '#mcPdxBotones', 'mcPdxPanelFiltros'],
  ['un Pokémon', '/mi-coleccion?ver=pokedex&dex=6', '#pdxEspecieBotones', 'mcPdxPanelFiltros'],
  ['Mercado', '/mi-coleccion?ver=mercado', '#mcMercadoBotones', 'mcMercadoHoja'],
]
for (const [ancho, movil] of [[390, true], [1024, false]]) {
  console.log(`\n── Las filas, a ${ancho} ──`)
  for (const [nombre, ruta, sel, hoja] of PANTALLAS) {
    const { ctx, page, errores } = await abrir(ruta, { ancho, movil })
    const m = await mandos(page, sel)
    check(`${nombre}: sin rueda`, !(await page.$$eval('.mc-rueda-filtros, .mc-rueda-columna, #pdxAbrirFiltros', (xs) => xs.filter((x) => x.offsetParent).length)))
    check(`${nombre}: cada mando, la misma pieza con su icono y su palabra`, m?.length >= 2 && m.every((x) => x.pieza && x.icono && x.palabra), JSON.stringify(m?.filter((x) => !(x.pieza && x.icono && x.palabra))))
    check(`${nombre}: todos a la misma altura`, m?.length && new Set(m.map((x) => x.alto)).size === 1, JSON.stringify(m?.map((x) => `${x.id}:${x.alto}`)))
    if (movil) {
      const { botones, grupos } = await page.evaluate(([sel, hoja]) => ({
        botones: [...document.querySelectorAll(`${sel} [data-boton]`)].map((x) => x.dataset.boton),
        grupos: [...document.getElementById(hoja).querySelectorAll('[data-hoja]')].filter((g) => !g.classList.contains('hidden') && !g.hidden && g.dataset.hoja !== 'raya').map((g) => g.dataset.hoja),
      }), [sel, hoja])
      const suyos = new Set(botones.flatMap((id) => BOTONES_DE_FILTRO[id]?.grupos || []))
      const huerfanos = grupos.filter((g) => !suyos.has(g))
      check(`${nombre}: cada grupo de la hoja tiene su botón`, grupos.length && !huerfanos.length, huerfanos.join())
    }
    check(`${nombre}: la página no se ensancha`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    check(`${nombre}: sin errores`, !errores.length, errores.join(' | '))
    await ctx.close()
  }
}

console.log('\n── Cartas: lo que solo abría la rueda tiene botón ──')
{
  const { ctx, page, errores } = await abrir('/mi-coleccion?ver=cartas')
  check('«Expansión» está y abre su grupo', !!(await page.$('#mcCartasBotones [data-boton="expansion"]')))
  await page.click('#mcCartasBotones [data-boton="expansion"]')
  await page.waitForTimeout(500)
  check('  …con la expansión dentro, sola', await page.evaluate(() => { const d = document.querySelector('dialog[open][data-boton="expansion"]'); return !!d && !!d.querySelector('#mcFiltroSet') }))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page } = await abrir('/mi-coleccion?ver=cartas', { ancho: 1440, movil: false })
  check('en el PC ancho, la columna se sigue abriendo y cerrando con su botón', await page.$eval('#mcAbrirFiltros', (x) => !!x.offsetParent))
  await ctx.close()
}

console.log('\n── La expansión: la vista y Apilar cambian al tocarlos ──')
{
  const { ctx, page, errores } = await abrir('/mi-coleccion?ver=album&set=sv08')
  const rotulo = () => page.textContent('#mcAlbumVistaRotulo').then((t) => t.trim())
  const vistas = [await rotulo()]
  for (let i = 0; i < 3; i++) {
    await page.click('#mcAlbumVista')
    await page.waitForTimeout(500)
    vistas.push(await rotulo())
    if (vistas.at(-1) === 'Archivador') {
      check('con el Archivador sale «Páginas», que abre sus bolsillos', await page.$eval('#mcAlbumPaginas', (x) => !!x.offsetParent))
      await page.click('#mcAlbumPaginas')
      await page.waitForTimeout(400)
      check('  …en su hoja, sin el menú de vistas (se fue)', await page.evaluate(() => { const d = document.getElementById('mcAlbumVistaHoja'); return d.open && !!d.querySelector('#mcAlbumBolsillos button') && !d.querySelector('[data-vista]') }))
      await page.evaluate(() => document.getElementById('mcAlbumVistaHoja').close())
    }
  }
  check('un toque, la siguiente: Cuadrícula → Lista → Archivador → Cuadrícula', vistas.join(' → ') === 'Cuadrícula → Lista → Archivador → Cuadrícula', vistas.join(' → '))
  check('  …y sin archivador, «Páginas» no está', !(await page.$eval('#mcAlbumPaginas', (x) => !!x.offsetParent)))
  check('  …y ningún desplegable se abre al tocar la vista', !(await page.$('dialog[open]')))
  const antes = await page.getAttribute('#mcVistaVariantes', 'aria-pressed')
  await page.evaluate(() => document.getElementById('mcVistaVariantes').click())
  await page.waitForTimeout(500)
  check('Apilar cambia al tocarlo, y lo dice', (await page.getAttribute('#mcVistaVariantes', 'aria-pressed')) !== antes && /Separar|Apilar/.test(await page.textContent('#mcVistaVariantesRotulo')))
  await page.evaluate(() => document.getElementById('mcVistaVariantes').click())
  await page.waitForTimeout(300)

  console.log('\n── «Limpiar», al final de la fila ──')
  check('sin nada puesto, no está', !(await page.$eval('#mcAlbumBotones [data-limpiar]', (x) => !!x.offsetParent)))
  await page.click('#mcAlbumBotones [data-boton="rareza"]')
  await page.waitForTimeout(500)
  await page.click('dialog[open] [data-hoja="rareza"] button')
  await page.waitForTimeout(500)
  await page.evaluate(() => document.querySelector('dialog[open]')?.close())
  await page.waitForTimeout(400)
  check('con una rareza puesta, sale', await page.$eval('#mcAlbumBotones [data-limpiar]', (x) => !!x.offsetParent))
  await page.click('#mcAlbumBotones [data-limpiar]')
  await page.waitForTimeout(600)
  check('  …y lo quita todo (y se va)', !(await page.$eval('#mcAlbumBotones [data-limpiar]', (x) => !!x.offsetParent)) && (await page.$eval('#mcAlbumBotones [data-boton="rareza"] .mc-boton-cuenta', (x) => x.hidden)))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
