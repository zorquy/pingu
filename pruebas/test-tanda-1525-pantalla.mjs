// Tanda 1525 — Carga de una vez: el Panel, la ficha de una carta y las
// pestañas de Mi colección se pintan UNA vez y no se mueven (PINGU: «el panel
// carga el gráfico y todas las cartas y después hace como otra carga… que
// todas las páginas carguen bien, sin romperse y cargando de nuevo»).
//   · `ponerHtml` (js/pintar-sin-tirar.js): lo igual se queda (el mismo nodo,
//     sus fotos), lo que espera no pisa lo que ya se ve, las clases fijas se
//     quedan, un bloque movido se trae sin crearlo otra vez;
//   · el Panel de la vez anterior sale en el PRIMER pintado (el HTML), no
//     vuelve a esqueleto, «Movimientos» está en su sitio desde el principio y
//     no salta nada; con otra sesión, lo guardado no se enseña;
//   · la primera visita del Panel tampoco salta (esqueletos del mismo alto);
//   · entrando a Cartas (o a Cambios) la pestaña buena está puesta desde el
//     primer pintado, Cartas enseña su barra y su rejilla en esqueleto, y la
//     rejilla de Cartas no se pinta mientras no se ve;
//   · la ficha de una carta en el móvil no salta (tenga o no la carta).
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { sembrar, BASE } from './fixtures-app.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()

// La base contesta a los 500 ms, como en `medir-saltos` (981); la sesión
// guardada como la tiene un navegador de verdad; y una vigía de saltos, de
// imágenes que se vuelven a meter y de la gráfica en esqueleto.
function vigia(ms) {
  const siempre = new Proxy({}, { get: () => ms })
  window.__FAKE_RETRASO__ = siempre
  window.__RPC_RETRASO__ = siempre
  try {
    localStorage.setItem('pokedoc-instalar-no', String(Date.now()))
    if (!localStorage.getItem('sb-prueba-auth-token')) localStorage.setItem('sb-prueba-auth-token', JSON.stringify({ user: { id: 'user-1' } }))
  } catch {}
  window.__v = { cls: 0, imgs: 0, graficaEnEspera: 0, conGrafica: false }
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value }).observe({ type: 'layout-shift', buffered: true })
  document.addEventListener('DOMContentLoaded', () => {
    new MutationObserver((ms2) => {
      for (const m of ms2) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1 || !n.closest?.('#mcResumenPanel, #mcVistazos, #mcMovidasSitio')) continue
          window.__v.imgs += (n.tagName === 'IMG' ? 1 : 0) + n.getElementsByTagName('img').length
        }
      }
      const g = document.getElementById('mcCarteraGrafica')
      if (g && g.querySelector('.mc-valor-lienzo')) window.__v.conGrafica = true
      if (window.__v.conGrafica && g?.getAttribute('aria-busy') === 'true') window.__v.graficaEnEspera++
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy'] })
  })
}
const IMAGENES = /assets\.tcgdex\.net|images\.tcggo\.com|r2\.limitlesstcg|raw\.githubusercontent|api\.tcgdex\.net|images\.pokemontcg|digitaloceanspaces/
async function contexto({ movil = true, quien = 'user-1', token = 'user-1' } = {}) {
  const ctx = await b.newContext(movil ? { ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block' } : { viewport: { width: 1280, height: 900 }, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, quien)
  if (token) await ctx.addInitScript((t) => { try { localStorage.setItem('sb-prueba-auth-token', JSON.stringify({ user: { id: t } })) } catch {} }, token)
  await ctx.addInitScript(vigia, 500)
  await ctx.route(IMAGENES, (r) => setTimeout(() => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="825"/>' }).catch(() => {}), 500))
  await ctx.route(/\/\.netlify\/functions\//, (r) => setTimeout(() => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }).catch(() => {}), 500))
  return ctx
}
const v = (page) => page.evaluate(() => window.__v)

console.log('── 1. ponerHtml: cambia solo lo que cambia ──')
{
  const ctx = await contexto({ movil: false })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/glosario`, { waitUntil: 'domcontentloaded' })
  const r = await page.evaluate(async () => {
    const { ponerHtml } = await import('/js/pintar-sin-tirar.js')
    const caja = document.createElement('div')
    document.body.append(caja)
    const out = {}
    ponerHtml(caja, '<p id="a">Hola</p><img src="/favicon.ico" alt=""><div id="g"><svg></svg></div>')
    const p = caja.querySelector('#a'), img = caja.querySelector('img'), g = caja.querySelector('#g')
    ponerHtml(caja, '<p id="a">Adiós</p><img src="/favicon.ico" alt=""><div id="g"><svg></svg></div>')
    out.mismoNodo = caja.querySelector('#a') === p && caja.querySelector('#a').textContent === 'Adiós'
    out.mismaFoto = caja.querySelector('img') === img
    // Lo que espera no pisa lo que ya se ve.
    ponerHtml(caja, '<p id="a">Adiós</p><img src="/favicon.ico" alt=""><div id="g" aria-busy="true"><span class="skeleton"></span></div>')
    out.sinEspera = caja.querySelector('#g') === g && !!caja.querySelector('#g svg')
    // Las clases fijas se quedan.
    caja.querySelector('#a').classList.add('fija')
    ponerHtml(caja, '<p id="a" class="otra">Adiós</p><img src="/favicon.ico" alt=""><div id="g"><svg></svg></div>', { clasesFijas: ['fija'] })
    out.fija = caja.querySelector('#a').className.split(' ').sort().join() === 'fija,otra'
    // Un bloque con id que cambia de sitio se trae, no se crea.
    ponerHtml(caja, '<div id="g"><svg></svg></div><p id="a" class="otra">Adiós</p><img src="/favicon.ico" alt="">')
    out.movido = caja.firstElementChild === g && caja.querySelector('img') === img
    // Si otro la reescribió, se vuelve a mirar aunque el HTML pedido sea el de antes.
    const ultimo = '<p>uno</p>'
    ponerHtml(caja, ultimo)
    caja.innerHTML = '<p>otro</p>'
    ponerHtml(caja, ultimo)
    out.reescrita = caja.innerHTML === '<p>uno</p>'
    return out
  })
  check('lo igual se queda (el mismo nodo) y el texto cambia en su sitio', r.mismoNodo)
  check('  …una foto con la misma dirección no se vuelve a meter', r.mismaFoto)
  check('  …un hueco en espera no pisa lo que ya se ve', r.sinEspera)
  check('  …las clases fijas se quedan', r.fija)
  check('  …un bloque movido se trae sin crearlo otra vez', r.movido)
  check('  …y si otro la reescribió, se vuelve a mirar', r.reescrita)
  await ctx.close()
}

console.log('\n── 2. El Panel, al volver ──')
{
  const ctx = await contexto()
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}/mi-coleccion`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(6500)
  const guardado = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('pokedoc-uv-panel|user-1') || '{}').partes || {}))
  check('se guarda con «Movimientos»', guardado.includes('mcMovidasSitio'), guardado.join())
  await page.reload({ waitUntil: 'commit' })
  await page.waitForSelector('#mcResumenPanel .mc-cartera', { timeout: 5000 }).catch(() => {})
  const pronto = await page.evaluate(() => ({
    marca: document.documentElement.dataset.uvPanel,
    cartera: !!document.querySelector('#mcResumenPanel .mc-cartera'),
    grafica: !!document.querySelector('#mcCarteraGrafica .mc-valor-lienzo'),
    movidas: !!document.querySelector('#mcMovidasSitio #mcMovidas'),
    esqueleto: !document.getElementById('mcCargando').classList.contains('hidden'),
  }))
  check('lo de la vez anterior sale en el primer pintado (lo pinta el HTML)', pronto.marca === 'user-1' && pronto.cartera && pronto.grafica && !pronto.esqueleto, JSON.stringify(pronto))
  check('  …con «Movimientos» ya en su sitio', pronto.movidas, JSON.stringify(pronto))
  await page.waitForTimeout(6500)
  const fin = await v(page)
  check('la gráfica no vuelve a esqueleto', fin.graficaEnEspera === 0, JSON.stringify(fin))
  check('  …casi ninguna foto se vuelve a meter (lo igual se queda)', fin.imgs <= 3, JSON.stringify(fin))
  check('  …y no salta (CLS < 0,05)', fin.cls < 0.05, fin.cls.toFixed(3))
  const orden = await page.evaluate(() => ['mcMovidas', 'mcValiosas'].map((id) => Math.round(document.getElementById(id)?.getBoundingClientRect().top ?? -1)))
  check('«Movimientos» encima de Ranking', orden[0] >= 0 && orden[0] < orden[1], orden.join())
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('\n── 3. Lo guardado es de quien lo guardó ──')
{
  const ctx = await contexto({ quien: 'user-2', token: 'user-1' })
  const page = await ctx.newPage()
  await page.addInitScript(() => {
    try { localStorage.setItem('pokedoc-uv-panel|user-1', JSON.stringify({ t: Date.now(), partes: { mcResumenPanel: '<section class="mc-cartera" id="mcValorCaja"><p class="mc-cartera-cifra">De user-1</p></section>' } })) } catch {}
  })
  await page.goto(`${BASE}/mi-coleccion`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(5000)
  const r = await page.evaluate(() => ({ marca: document.documentElement.dataset.uvPanel || '', texto: document.getElementById('mcResumenPanel').textContent }))
  check('con otra sesión, lo de la cuenta anterior no se queda en pantalla', !r.marca && !/De user-1/.test(r.texto), JSON.stringify(r).slice(0, 200))
  await ctx.close()
}

console.log('\n── 4. El Panel, la primera vez ──')
{
  const ctx = await contexto()
  const page = await ctx.newPage()
  await page.goto(`${BASE}/mi-coleccion`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(6500)
  const fin = await v(page)
  check('sin nada guardado tampoco salta (los esqueletos miden lo de verdad)', fin.cls < 0.05, fin.cls.toFixed(3))
  await ctx.close()
}

console.log('\n── 5. Las pestañas, desde el primer pintado ──')
for (const [ver, boton] of [['cartas', ''], ['mercado', 'mercado'], ['pokedex', 'album']]) {
  const ctx = await contexto()
  const page = await ctx.newPage()
  await page.goto(`${BASE}/mi-coleccion?ver=${ver}`, { waitUntil: 'commit' })
  await page.waitForSelector('#mcMenu', { timeout: 5000 })
  const pronto = await page.evaluate(() => [...document.querySelectorAll('#mcMenu .activa')].map((x) => x.dataset.pestania).join())
  check(`?ver=${ver}: la pestaña buena puesta antes de que llegue el JS («Panel» no se enciende)`, pronto === boton, `«${pronto}»`)
  if (ver === 'cartas') {
    await page.waitForTimeout(300)
    const esq = await page.evaluate(() => ({
      barra: !!document.getElementById('mcFiltros').offsetParent,
      teselas: [...document.querySelectorAll('#mcCartas > .mc-esq-tesela')].filter((x) => x.offsetParent).length,
      cartas: document.querySelectorAll('#mcCartas .mc-carta[data-linea]').length,
    }))
    check('  …Cartas enseña su barra y la rejilla en esqueleto mientras llegan tus cartas', esq.barra && esq.teselas >= 9 && !esq.cartas, JSON.stringify(esq))
    await page.waitForTimeout(5500)
    const fin = await page.evaluate(() => ({ teselas: document.querySelectorAll('#mcCartas > .mc-esq-tesela').length, cartas: document.querySelectorAll('#mcCartas .mc-carta[data-linea]').length, cls: window.__v.cls }))
    check('  …y las cartas caen en su sitio, sin saltar', !fin.teselas && fin.cartas > 0 && fin.cls < 0.05, JSON.stringify(fin))
  }
  if (ver === 'pokedex') {
    await page.waitForTimeout(5500)
    check('  …y la rejilla de Cartas, que no se ve, no se pinta', !(await page.$$eval('#mcCartas .mc-carta[data-linea]', (xs) => xs.length)))
  }
  await ctx.close()
}
{
  // La rejilla que no se pintó se pinta al abrir Cartas.
  const ctx = await contexto()
  const page = await ctx.newPage()
  await page.goto(`${BASE}/mi-coleccion`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(6000)
  const antes = await page.$$eval('#mcCartas .mc-carta[data-linea]', (xs) => xs.length)
  await page.evaluate(() => document.querySelector('[data-ir-a="cartas"]')?.click())
  await page.waitForTimeout(800)
  const despues = await page.$$eval('#mcCartas .mc-carta[data-linea]', (xs) => xs.filter((x) => x.offsetParent).length)
  check('desde el Panel, «Todas tus cartas» la pinta al abrirla', antes === 0 && despues > 0, `${antes} → ${despues}`)
  await ctx.close()
}

console.log('\n── 6. La ficha de una carta en el móvil ──')
for (const [id, que] of [['sv08-1', 'tuya'], ['sv08-30', 'que no tienes']]) {
  const ctx = await contexto()
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}/carta?id=${id}`, { waitUntil: 'commit' })
  await page.waitForSelector('#cartaNucleo', { timeout: 5000 })
  const pronto = await page.evaluate(() => document.documentElement.classList.contains('ficha-movil'))
  check(`${que}: con su forma del móvil desde el primer pintado`, pronto)
  await page.waitForTimeout(6000)
  const fin = await page.evaluate(() => ({ cls: window.__v.cls, esperando: document.getElementById('cartaAcciones')?.hasAttribute('data-esperando') }))
  check(`  …no salta al llegar la foto, el precio y tus copias (CLS < 0,05)`, fin.cls < 0.05, fin.cls.toFixed(3))
  check('  …y los pasos de abajo ya se ven', fin.esperando === false, JSON.stringify(fin))
  check('  …sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
