// Tanda 1514 — Navegar más fácil y más visual (PINGU eligió todo lo
// recomendado: A–F, el nivel con tres barras y el dibujo de cada sala fijo
// por su nombre):
//   A · pestañas y chips con su icono (Deseos y cambios, Cruces, Tiendas,
//       Torneos, Eventos), sin esconder su nombre;
//   B · cada sala del foro con su dibujo (`iconoDeSala`), y «Lo último» con
//       su reloj;
//   C · los datos de una guía con su iconito y el nivel con tres barras;
//   D · los títulos de tramo con su icono (Lanzamientos, Noticias);
//   E · en el PC, las migas en botones con icono (foro, tema y las del HTML);
//   F · el pie con el icono de cada sección.
// Y nada de esto ensancha la página en un móvil de 360.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('\n── Lo puro ──')
{
  const { iconoDeSala } = await import(`${RAIZ}/js/foro-salas.js`)
  check('Presentaciones: la cara', iconoDeSala({ slug: 'presentaciones', name: 'Presentaciones' }) === 'smile')
  check('Competitivo: la copa', iconoDeSala({ slug: 'competitivo', name: 'Competitivo' }) === 'trophy')
  check('Colección: las cartas', iconoDeSala({ slug: 'coleccion', name: 'Colección' }) === 'cards')
  check('Eventos y quedadas: el calendario', iconoDeSala({ slug: 'eventos', name: 'Eventos y quedadas' }) === 'calendar')
  check('lo que no casa: el bocadillo de siempre', iconoDeSala({ slug: 'zzz', name: 'Otra cosa' }) === 'messageSquare')
  const { iconoDeMiga, migasHtml } = await import(`${RAIZ}/js/migas.js`)
  check('la miga de Inicio es la casa y la del foro el bocadillo', iconoDeMiga('/') === 'home' && iconoDeMiga('/foro.html') === 'messageSquare')
  const m = migasHtml([{ texto: 'Inicio', url: '/' }, { texto: 'General', url: '/foro/general', icono: 'messageSquare' }, { texto: 'Un tema' }])
  check('migasHtml: dos enlaces con icono y el último sin enlace', (m.match(/class="miga-ico"/g) || []).length === 2 && /<span aria-current="page">Un tema<\/span>/.test(m), m.slice(0, 200))
  const { barrasDeNivel, datoHtml } = await import(`${RAIZ}/js/datos-icono.js`)
  check('el nivel son tres barras con las suyas llenas', /data-nivel="2"/.test(barrasDeNivel('intermediate')) && (barrasDeNivel('intermediate').match(/<i>/g) || []).length === 3 && barrasDeNivel('raro') === '')
  check('un dato sin texto no se pinta', datoHtml('clock', '') === '' && /class="dato"/.test(datoHtml('clock', '8 min')))
}

const b = await chromium.launch()
async function abrir(ruta, movil) {
  const ctx = await b.newContext({ viewport: movil ? { width: 360, height: 760 } : { width: 1440, height: 900 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2600)
  return { ctx, page, errores }
}
const ancho = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
// Cada pestaña o chip de la fila lleva su dibujo (un `svg`) y su nombre.
const conIcono = (page, sel) => page.$$eval(sel, (bs) => bs.length > 0 && bs.every((x) => x.querySelector('svg') && x.textContent.trim().length > 1))

console.log('\n── A · Pestañas y chips con su icono (móvil de 360) ──')
for (const [ruta, sel, nombre] of [
  ['/mi-coleccion?ver=mercado', '#mcPanelMercado [data-deseos-vista]', 'Deseos y cambios'],
  ['/mi-coleccion?ver=cambios', '[data-cruces-filtro]', 'Cruces'],
  ['/tiendas', '.tag-chip:not([hidden])', 'Tiendas'],
  ['/torneos', '.tseg-btn', 'Torneos'],
  ['/torneos', '[data-filtro-lista="todos"]', 'Torneos · Todos'],
]) {
  const { ctx, page, errores } = await abrir(ruta, true)
  check(`${nombre}: cada una con su icono y su nombre`, await conIcono(page, sel), sel)
  check(`${nombre}: la página no se ensancha`, await ancho(page))
  check(`${nombre}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page } = await abrir('/torneos', true)
  const lineas = await page.$$eval('.tseg-btn', (bs) => bs.map((x) => new Set([...x.children].map((c) => Math.round(c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2))).size))
  check('Torneos en el móvil: las tres pestañas igual (icono encima, nombre y número debajo)', lineas.every((n) => n === lineas[0]), lineas.join(','))
  await ctx.close()
}

console.log('\n── B · El foro ──')
{
  const { ctx, page, errores } = await abrir('/foro', true)
  const dibujos = await page.$$eval('.foro-fila .foro-fila-icono svg', (ss) => new Set(ss.map((s) => s.innerHTML)).size)
  check('las salas llevan dibujos distintos', dibujos >= 3, dibujos)
  check('la página no se ensancha', await ancho(page))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/foro', false)
  check('«Lo último» con su reloj', await page.$eval('#foroLouTitulo', (h) => !!h.querySelector('.tramo-ico svg')).catch(() => false))
  check('el pie: el icono de cada sección en sus cuatro columnas', (await page.$$eval('.pie-col .pie-titulo .pie-ico svg', (s) => s.length)) === 4)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/foro/general', false)
  check('la sala: su nombre con su dibujo', await page.$eval('#foroTitulo', (h) => !!h.querySelector('.tramo-ico svg') && h.textContent.trim() === 'General'))
  const migas = await page.$$eval('.foro-migas a', (as) => as.map((a) => ({ ico: !!a.querySelector('.miga-ico svg'), borde: getComputedStyle(a).borderTopWidth, alto: Math.round(a.getBoundingClientRect().height) })))
  check('E · migas del PC: cada escalón es un botón con su icono', migas.length >= 2 && migas.every((m) => m.ico && m.borde === '1px' && m.alto >= 30), JSON.stringify(migas))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/tema/tema-1', false)
  check('E · en un tema, la sala con su dibujo en las migas', (await page.$$eval('.foro-migas a .miga-ico svg', (s) => s.length)) >= 3)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/usuario.html?u=ash', false)
  check('E · las migas del HTML (un perfil) también llevan su icono', (await page.$$eval('.breadcrumb a .miga-ico svg', (s) => s.length)) >= 2)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('\n── C · Los datos de una guía ──')
{
  const { ctx, page, errores } = await abrir('/aprender', true)
  const d = await page.$$eval('.guia-fila .datos', (ds) => ds.map((x) => ({ datos: x.querySelectorAll('.dato').length, barras: x.querySelectorAll('.dato-nivel i').length, iconos: x.querySelectorAll('.dato-ico svg').length })))
  check('cada fila con sus datos dibujados y el nivel en tres barras', d.length > 0 && d.every((x) => x.datos >= 2 && x.barras === 3 && x.iconos >= 1), JSON.stringify(d.slice(0, 3)))
  check('la página no se ensancha', await ancho(page))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('\n── D · Los títulos de tramo ──')
{
  const { ctx, page, errores } = await abrir('/lanzamientos', true)
  check('Lanzamientos: «Lo que viene» y «Ya en tiendas» con su icono', (await page.$$eval('h2.lanz-sub .tramo-ico svg', (s) => s.length)) === 2)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/noticias', true)
  check('Noticias: cada semana con su reloj', await page.$$eval('h2.noticias-grupo', (hs) => hs.length > 0 && hs.every((h) => h.querySelector('.tramo-ico svg'))))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
