// Tanda 1513 — La fila de botones de Dex en TODA lista de cartas (PINGU:
// «tendrías que cambiar los filtros de toda la web… y la lógica esta para
// toda la web donde se utilice»). Cartas, Buscar, la Pokédex, un Pokémon y el
// Mercado llevan la fila de la 1512 (`montarFilaDeFiltros`), y sus opciones,
// el dibujo de la expansión.
//
//   · lo puro: `puestosEn` cuenta el PRIMER marcado de un grupo de varios (la
//     1512 se lo saltaba) y no cuenta «Todas» ni la opción vacía;
//   · en cada pantalla, en el móvil y en el PC: la fila sale, sus botones
//     miden 36 a la vista y la página NO se ensancha (la fila se desliza: sin
//     eso Buscar medía 487 px y la Pokédex 602 en un móvil de 390, y el
//     Mercado 376 en uno de 360: se mide a 360);
//   · un botón abre la hoja de la pantalla con SOLO sus grupos (en el PC,
//     colgada del botón) y Esc la cierra;
//   · marcar una opción pinta su cuenta en el botón;
//   · un desplegable de un solo grupo no repite su rótulo.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

const b = await chromium.launch()
async function abrir(ruta, movil) {
  const ctx = await b.newContext({ viewport: movil ? { width: 360, height: 760 } : { width: 1440, height: 900 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|r2\.limitlesstcg|raw\.githubusercontent|cdn\.jsdelivr|\/sprite\//, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#5b8fd1"/></svg>' }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  return { ctx, page, errores }
}

console.log('\n── Lo puro: la cuenta de un botón ──')
{
  const ctx = await b.newContext()
  const page = await ctx.newPage()
  await page.goto(`${BASE}/mi-coleccion`, { waitUntil: 'domcontentloaded' })
  const r = await page.evaluate(async () => {
    const { puestosEn } = await import('/js/mi-coleccion/fila-filtros.js')
    const caja = document.createElement('div')
    caja.innerHTML = `<div data-hoja="rareza"><div><button aria-pressed="true">Común</button><button aria-pressed="true">Rara</button><button aria-pressed="false">Holo</button></div></div>
      <div data-hoja="mostrar"><div><button role="radio" aria-checked="true">Todas</button><button role="radio" aria-checked="false">Tengo</button></div></div>
      <div data-hoja="version"><div><button data-valor="" aria-pressed="true">Todas</button><button data-valor="normal" aria-pressed="true">Normal</button></div></div>`
    const g = (h) => caja.querySelector(`[data-hoja="${h}"]`)
    return { rareza: puestosEn([g('rareza')]), mostrar: puestosEn([g('mostrar')]), version: puestosEn([g('version')]) }
  })
  check('dos rarezas marcadas cuentan dos (también la primera; la 1512 se la saltaba)', r.rareza === 2, JSON.stringify(r))
  check('«Todas» de Mostrar no cuenta', r.mostrar === 0, JSON.stringify(r))
  check('la opción vacía de un select hecho botones no cuenta', r.version === 1, JSON.stringify(r))
  await ctx.close()
}

// [nombre, ruta, caja, botones que tienen que salir con los datos de prueba,
//  hoja, botón que se marca y un selector de una opción de ese grupo]
const PANTALLAS = [
  ['Cartas', '/mi-coleccion?ver=cartas', '#mcCartasBotones', ['rareza', 'tipo', 'version', 'precio'], '#mcPanelFiltros', 'rareza', '[data-hoja="rareza"] .mc-seg-lista > button'],
  ['Buscar', '/mi-coleccion?ver=buscar', '#mcBuscarBotones', ['orden', 'rareza', 'tipo'], '#mcBuscarPanelFiltros', 'rareza', '[data-hoja="rareza"] .mc-seg-lista > button'],
  ['Pokédex', '/mi-coleccion?ver=pokedex', '#mcPdxBotones', ['orden', 'mostrar', 'tipo'], '#mcPdxPanelFiltros', 'tipo', '[data-hoja="energia"] button'],
  ['Un Pokémon', '/mi-coleccion?ver=pokedex&dex=6', '#pdxEspecieBotones', ['orden', 'mostrar'], '#mcPdxPanelFiltros', null, null],
  ['Mercado', '/mi-coleccion?ver=mercado', '#mcMercadoBotones', ['orden', 'mostrar'], '#mcMercadoHoja', null, null],
]

for (const movil of [true, false]) {
  for (const [nombre, ruta, caja, deben, hoja, marca, opcion] of PANTALLAS) {
    const quien = `${movil ? 'móvil' : 'PC'} · ${nombre}`
    const { ctx, page, errores } = await abrir(ruta, movil)
    // En el PC ancho Cartas lleva la hoja como columna fija (738): sus
    // botones sobran y no salen.
    if (!movil && nombre === 'Cartas') {
      check(`${quien}: con la columna a la vista, sin botones`, await page.$$eval(`${caja} [data-boton]`, (bs) => bs.every((x) => !x.getBoundingClientRect().width)))
      check(`${quien}: sin errores`, !errores.length, errores.join(' | '))
      await ctx.close()
      continue
    }
    const m = await page.evaluate((caja) => {
      const bs = [...document.querySelectorAll(`${caja} [data-boton]`)].filter((x) => !x.hidden)
      return { ids: bs.map((x) => x.dataset.boton), altos: bs.map((x) => Math.round(x.getBoundingClientRect().height)), ancho: document.documentElement.scrollWidth, vw: innerWidth }
    }, caja)
    check(`${quien}: salen ${deben.join(', ')}`, deben.every((id) => m.ids.includes(id)), m.ids.join(','))
    check(`${quien}: los botones miden 36 a la vista`, m.altos.every((h) => h >= 34 && h <= 38), m.altos.join(','))
    check(`${quien}: la página no se ensancha`, m.ancho <= m.vw + 1, `${m.ancho} / ${m.vw}`)

    const id = deben.find((x) => x !== 'orden') || deben[0]
    await page.click(`${caja} [data-boton="${id}"]`)
    await page.waitForTimeout(500)
    const h = await page.evaluate(({ hoja, id }) => {
      const d = document.querySelector(hoja)
      const grupos = [...d.querySelectorAll('[data-hoja]')].filter((g) => g.offsetParent && g.dataset.hoja !== 'raya').map((g) => g.dataset.hoja)
      const h3 = [...d.querySelectorAll('[data-hoja] > h3')].filter((x) => x.offsetParent).length
      return { open: d.open, boton: d.dataset.boton, pop: d.classList.contains('mc-panel-pop'), grupos, h3 }
    }, { hoja, id })
    check(`${quien}: «${id}» abre la hoja con solo lo suyo`, h.open && h.boton === id && h.grupos.length > 0, JSON.stringify(h))
    check(`${quien}:   …${movil ? 'abajo, como hoja' : 'colgada del botón'}`, movil ? !h.pop : h.pop, JSON.stringify(h))
    if (h.grupos.length === 1) check(`${quien}:   …y sin repetir el rótulo`, h.h3 === 0, JSON.stringify(h))
    if (marca && id === marca) {
      await page.locator(`${hoja} ${opcion}`).first().click()
      await page.waitForTimeout(400)
      const n = await page.$eval(`${caja} [data-boton="${marca}"] .mc-boton-cuenta`, (c) => (c.hidden ? '' : c.textContent))
      check(`${quien}:   …marcar una pinta «1» en el botón`, n === '1', n)
    }
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
    check(`${quien}:   …y Esc la cierra`, await page.$eval(hoja, (d) => !d.open))
    check(`${quien}: sin errores`, !errores.length, errores.join(' | '))
    await ctx.close()
  }
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
