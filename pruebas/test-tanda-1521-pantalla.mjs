// Tanda 1521 — Los filtros, iguales en todo buscador de cartas (PINGU: «falta
// el precio… tiene que ser para todo»), y lo que faltaba de dibujo:
//   · lo puro: las rarezas de Japón con sus letras (AR negra, SAR de oro) y la
//     Estrella dorada con la suya, en su escalón; el tipo de entrenador con
//     su dibujo; `ordenarLista` (expansión y número, fecha, precio con lo que
//     no se sabe al final);
//   · Buscar: Ordenar con los diez de Dex y el sentido en palabras; por
//     precio, la lista entera (sin grupos) con el precio en cada carta;
//   · un Pokémon: el mismo Ordenar;
//   · Mostrar en filas con su dibujo y su redondel, y cada idioma con su
//     bandera, en la expansión, Buscar y el Mercado;
//   · y la hoja de un botón, apoyada abajo en el móvil (la 1520).
import { chromium, sembrar, BASE } from './fixtures-app.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('\n── Lo puro ──')
{
  const { marcaDeRarezaHtml } = await import(`${RAIZ}/js/rarezas.js`)
  const { rarezaEs } = await import(`${RAIZ}/js/rarezas-nombres.js`)
  const { rangoDeRareza } = await import(`${RAIZ}/js/rareza-escala.js`)
  check('Art Rare: sus letras AR, en negro', /data-acabado="negro"/.test(marcaDeRarezaHtml('Art Rare')) && />AR</.test(marcaDeRarezaHtml('Art Rare')))
  check('Special Art Rare: SAR, de oro', /data-acabado="oro"/.test(marcaDeRarezaHtml('Special Art Rare')) && />SAR</.test(marcaDeRarezaHtml('Special Art Rare')))
  check('las japonesas, en inglés tal cual (no tienen nombre oficial en español)', rarezaEs('Art Rare') === 'Art Rare')
  check('Rare Holo Star es la Estrella dorada, con su sello', rarezaEs('Rare Holo Star') === 'Rara Estrella Dorada' && marcaDeRarezaHtml('Rare Holo Star') !== '')
  check('su escalón: AR como una ilustración, SAR como una especial', rangoDeRareza('Art Rare') === rangoDeRareza('Illustration rare') && rangoDeRareza('Special Art Rare') === rangoDeRareza('Special illustration rare'))
  const { dibujoDeEntrenador, dibujoDeOpcion } = await import(`${RAIZ}/js/mi-coleccion/iconos-filtro.js`)
  const distintos = new Set(['Partidario', 'Objeto', 'Herramienta Pokémon', 'Estadio'].map(dibujoDeEntrenador))
  check('el tipo de entrenador con su dibujo, uno distinto cada uno', distintos.size === 4 && dibujoDeOpcion('entrenador', 'Estadio') !== '')
  const { ordenarLista, ORDENES_LISTA } = await import(`${RAIZ}/js/mi-coleccion/orden-hoja.js`)
  check('Ordenar trae los de Dex y Fecha de salida', ['numero', 'precio', 'rareza', 'nombre', 'copias', 'falta', 'tipo', 'dex', 'ilustrador', 'salida'].every((id) => ORDENES_LISTA.some((o) => o.id === id)))
  const C = [{ id: 'a', set_id: 'x', local_id: '5', name: 'B', tcg_sets: { release_date: '2020-01-01' } }, { id: 'b', set_id: 'y', local_id: '1', name: 'A', tcg_sets: { release_date: '2024-01-01' } }, { id: 'c', set_id: 'x', local_id: '2', name: 'C', tcg_sets: { release_date: '2020-01-01' } }]
  const ids = (l) => l.map((c) => c.id).join('')
  check('Número: expansión (de vieja a nueva) y número', ids(ordenarLista(C, 'numero')) === 'cab')
  check('Fecha de salida: las más nuevas primero', ids(ordenarLista(C, 'salida')) === 'bca')
  check('Precio: las más caras y lo que no se sabe al final', ids(ordenarLista(C, 'precio', null, { precio: (c) => ({ a: 3, b: null, c: 9 })[c.id] })) === 'cab')
}

const b = await chromium.launch()
async function abrir(ruta, { movil = true } = {}) {
  const ctx = await b.newContext({ viewport: movil ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  return { ctx, page, errores }
}

console.log('\n── Buscar ──')
{
  const { ctx, page, errores } = await abrir('/mi-coleccion?ver=buscar&q=char')
  await page.click('#mcBuscarBotones [data-boton="orden"]')
  await page.waitForTimeout(500)
  const filas = await page.$$eval('[data-bus-orden]', (bs) => bs.map((x) => x.dataset.busOrden))
  check('Ordenar con los diez (los de una expansión y Fecha de salida)', filas.length === 10 && filas.includes('precio') && filas.includes('copias'), filas.join(','))
  check('  …puesto Fecha de salida (lo de siempre: por expansión, la más nueva primero), y el sentido en palabras', (await page.$$eval('[data-bus-sentido]', (bs) => bs.map((x) => x.textContent))).join('|') === 'Las más nuevas primero|Las más antiguas primero')
  const hoja = await page.evaluate(() => { const d = document.querySelector('dialog[open][data-boton]'); const r = d.getBoundingClientRect(); return { abajo: Math.round(innerHeight - r.bottom), cuerpo: Math.round(d.querySelector('.mc-panel-cuerpo').getBoundingClientRect().height) } })
  check('la hoja, apoyada abajo y con su cuerpo a la vista (1520)', hoja.abajo === 0 && hoja.cuerpo > 100, JSON.stringify(hoja))
  await page.click('[data-bus-orden="precio"]')
  await page.waitForTimeout(1500)
  await page.evaluate(() => document.querySelector('dialog[open]')?.close())
  await page.waitForTimeout(400)
  check('por precio: el botón dice «Más caras»', /Más caras/.test(await page.textContent('#mcBuscarBotones [data-boton="orden"]')))
  check('  …la lista entera, sin grupos por expansión', (await page.$$('.mc-bus-grupo')).length === 0 && (await page.$$('#mcBuscarResultados .mc-resultado')).length > 0)
  check('  …y el precio en las que lo tienen', (await page.$$('#mcBuscarResultados .mc-precio-casilla')).length > 0)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('\n── Un Pokémon ──')
{
  const { ctx, page, errores } = await abrir('/mi-coleccion?ver=pokedex&dex=6')
  await page.click('#pdxEspecieBotones [data-boton="orden"]')
  await page.waitForTimeout(500)
  const filas = await page.$$eval('[data-pdx-orden]', (bs) => bs.map((x) => x.dataset.pdxOrden))
  check('el mismo Ordenar (diez), por defecto Fecha de salida', filas.length === 10 && (await page.getAttribute('[data-pdx-orden="salida"]', 'aria-checked')) === 'true', filas.join(','))
  await page.click('[data-pdx-sentido="asc"]')
  await page.waitForTimeout(500)
  check('  …y el sentido se cambia', (await page.getAttribute('[data-pdx-sentido="asc"]', 'aria-checked')) === 'true')
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('\n── Mostrar e Idioma con su dibujo ──')
for (const [nombre, ruta, caja] of [['expansión', '/mi-coleccion?ver=album&set=sv08', '#mcAlbumBotones'], ['Buscar', '/mi-coleccion?ver=buscar&q=char', '#mcBuscarBotones'], ['Mercado', '/mi-coleccion?ver=mercado', '#mcMercadoBotones']]) {
  const { ctx, page, errores } = await abrir(ruta)
  await page.click(`${caja} [data-boton="mostrar"]`)
  await page.waitForTimeout(500)
  const m = await page.evaluate(() => {
    const d = document.querySelector('dialog[open][data-boton]')
    const bs = [...d.querySelectorAll('.mc-mostrar-filas button')].filter((x) => x.offsetParent)
    const idiomas = [...d.querySelectorAll('[data-hoja="idioma"] button')].filter((x) => x.offsetParent)
    return { filas: bs.length, conDibujo: bs.filter((x) => x.querySelector('.mc-seg-ico svg') && x.querySelector('.mc-seg-casilla')).length, ancho: bs[0] ? Math.round(bs[0].getBoundingClientRect().width / d.getBoundingClientRect().width * 100) : 0, idiomas: idiomas.length, banderas: idiomas.filter((x) => x.querySelector('.pv-bandera, .mc-seg-ico svg')).length }
  })
  check(`${nombre}: Mostrar en filas a lo ancho, cada una con su dibujo y su redondel`, m.filas >= (nombre === 'expansión' ? 1 : 2) && m.conDibujo === m.filas && m.ancho > 80, JSON.stringify(m))
  if (m.idiomas) check(`${nombre}: cada idioma con su bandera (o el mundo para «todos»)`, m.banderas === m.idiomas, JSON.stringify(m))
  check(`${nombre}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
