// Tanda 1512 — Los filtros de una expansión, como Dex (PINGU: «el ordenar
// debería ir fuera… mira cómo es en Dex»; «las rarezas no tienen el sello de
// cada rareza»; «los botones son más finos… los filtros desplazables hacia un
// lado»). Comprueba:
//   · lo puro: el orden de Dex (precio, rareza, copias, tipo, Pokédex,
//     ilustrador), su sentido y lo que no se sabe SIEMPRE al final;
//   · los sellos (la Híper Mega, estrella de cuatro puntas; las de Scrydex
//     con apellido, con la marca de su familia) y las energías redondas;
//   · la fila: en el móvil los iconos delante (1053) y luego Ordenar, Mostrar,
//     Rareza, Tipo, Versión y Precio; en el PC, los botones primero; nada se
//     sale de la pantalla y la fila se desliza;
//   · cada botón abre SOLO lo suyo: hoja de abajo en el móvil (a su medida),
//     desplegable colgado del botón en el PC (se cierra fuera y con Esc, y Esc
//     no saca de la expansión);
//   · Rareza en filas con su sello y su cuenta, y se marcan VARIAS;
//   · Tipo: tipo de carta primero, energías con su nombre, Fase y tipo de
//     entrenador; Versión con la chapa de la web;
//   · Ordenar por precio: las más caras arriba, el precio en la casilla, el
//     botón dice «Más caras», el sentido se da la vuelta y se recuerda;
//   · la rueda sigue abriendo la hoja entera;
//   · el buscador busca también por ilustrador.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('\n── Lo puro ──')
{
  const { ordenar, ORDENES_DEX, sentidoDe } = await import(`${RAIZ}/js/mi-coleccion/orden.js`)
  const c = [
    { id: 'a', local_id: '3', name: 'Charmander', rarity: 'Common', types: ['Fire'], dex_ids: [4], illustrator: 'Saya' },
    { id: 'b', local_id: '1', name: 'Bulbasaur', rarity: 'Rare', types: ['Grass'], dex_ids: [1], illustrator: 'Arita' },
    { id: 'c', local_id: '2', name: 'Aerodactyl', rarity: 'Ultra Rare', types: null, dex_ids: null, illustrator: null },
  ]
  const precio = { a: 5, b: null, c: 9 }
  const ids = (l) => l.map((x) => x.id).join('')
  check('por precio: las más caras primero y la que no tiene precio al final', ids(ordenar(c, 'precio', { precio: (x) => precio[x.id] })) === 'cab')
  check('…y al revés, la que no tiene precio SIGUE al final', ids(ordenar(c, 'precio', { precio: (x) => precio[x.id], sentido: 'asc' })) === 'acb')
  check('por rareza: la más rara primero', ids(ordenar(c, 'rareza')) === 'cba')
  check('por número y por número al revés', ids(ordenar(c, 'numero')) === 'bca' && ids(ordenar(c, 'numero', { sentido: 'desc' })) === 'acb')
  check('por copias: las que más tienes', ids(ordenar(c, 'copias', { tengo: (id) => ({ a: 1, b: 3, c: 0 }[id]) })) === 'bac')
  check('por tipo: Planta antes que Fuego, sin tipo al final', ids(ordenar(c, 'tipo')) === 'bac')
  check('por Pokédex y por ilustrador, sin dato al final', ids(ordenar(c, 'dex')) === 'bac' && ids(ordenar(c, 'ilustrador')) === 'bac')
  check('los cuatro de antes ordenan igual (nombre y falta)', ids(ordenar(c, 'nombre')) === 'cba' && ids(ordenar(c, 'falta', { tengo: (id) => (id === 'c' ? 1 : 0) })) === 'bac')
  check('cada orden con su sentido útil (precio: más caras) y sus frases', sentidoDe('precio', null) === 'desc' && sentidoDe('numero', null) === 'asc' && ORDENES_DEX.every((o) => o.frases.asc && o.frases.desc && o.corto.asc && o.corto.desc))
  const { marcaDeRarezaHtml } = await import(`${RAIZ}/js/rarezas.js`)
  const mh = marcaDeRarezaHtml('Mega hyper rare')
  check('la Híper Mega es la estrella de cuatro puntas (oro y negro)', /data-acabado="megahiper"/.test(mh) && (mh.match(/<path/g) || []).length === 2)
  check('«Rara Holo VSTAR», en un filtro, lleva la marca de la Holo', /data-acabado="holo"/.test(marcaDeRarezaHtml('Rare Holo VSTAR', { familia: true })))
  check('  …pero solo si se pide: en una carta manda la gruesa (la 525)', marcaDeRarezaHtml('Rare Holo VSTAR') === '')
  check('una promo sigue sin marca', marcaDeRarezaHtml('Promo') === '')
  const { simboloDeTipoHtml } = await import(`${RAIZ}/js/mi-coleccion/energias.js`)
  check('las energías son las redondas', /energias-redondas\/R\.svg/.test(simboloDeTipoHtml('Fire')))
  const fs = await import('node:fs')
  check('hay símbolo redondo para los once tipos', 'GRWLPFDMNCY'.split('').every((l) => fs.existsSync(`${RAIZ}/assets/energias-redondas/${l}.svg`)))
}

const b = await chromium.launch()
async function abrir(movil, { tema = 'dark', antes = null } = {}) {
  const ctx = await b.newContext({ viewport: movil ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.addInitScript(({ tema, antes }) => {
    try { localStorage.setItem('pokedoc-theme', tema) } catch {}
    if (antes) for (const [k, v] of Object.entries(antes)) localStorage.setItem(k, v)
    // Fase y tipo de entrenador, que el fixture común no trae.
    for (const c of window.__FAKE_CARTAS__ || []) {
      if (c.category === 'Pokemon') c.stage = Number(c.local_id) % 3 ? 'Basic' : 'Stage1'
      else c.trainer_type = Number(c.local_id) % 2 ? 'Item' : 'Supporter'
    }
  }, { tema, antes })
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}/mi-coleccion?ver=album&set=sv08&catalogo=WEST`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#mcAlbumBotones [data-boton]', { timeout: 15000 })
  await page.waitForTimeout(1800)
  return { ctx, page, errores }
}
const ids = (page) => page.$$eval('#mcAlbum a[data-carta]', (as) => as.map((a) => a.dataset.carta))
const chip = (page, id) => page.locator(`#mcAlbumBotones [data-boton="${id}"]`)
const panel = '#mcAlbumPanelFiltros'
const gruposVisibles = (page) => page.$$eval(`${panel} .mc-panel-cuerpo > [data-hoja]`, (gs) => gs.filter((g) => g.offsetParent).map((g) => g.dataset.hoja))

for (const movil of [true, false]) {
  const quien = movil ? 'móvil' : 'PC'
  console.log(`\n── ${quien} ──`)
  const { ctx, page, errores } = await abrir(movil)
  // La fila.
  const fila = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('#mcAlbumFiltros > *, #mcAlbumBotones > *')].filter((e) => e.offsetParent && e.getBoundingClientRect().width > 2)
    const orden = vis.map((e) => ({ e, x: e.getBoundingClientRect().left })).sort((a, b) => a.x - b.x).map(({ e }) => e.dataset.boton || e.id || e.className.split(' ')[0])
    const caja = document.querySelector('#mcAlbumFiltros')
    return { orden, ancho: document.documentElement.scrollWidth, pantalla: innerWidth, desliza: getComputedStyle(caja).overflowX }
  })
  const botones = fila.orden.filter((x) => ['orden', 'mostrar', 'rareza', 'tipo', 'version', 'precio'].includes(x))
  check(`${quien}: los seis botones, en su orden`, botones.join() === 'orden,mostrar,rareza,tipo,version,precio', fila.orden.join())
  if (movil) check('móvil: vista, Apilar y la rueda delante de los botones (1053)', fila.orden.indexOf('mcAlbumVista') < fila.orden.indexOf('orden') && fila.orden.indexOf('mcAlbumAbrirFiltros') < fila.orden.indexOf('orden'), fila.orden.join())
  else check('PC: los botones delante y los iconos detrás', fila.orden.indexOf('precio') < fila.orden.indexOf('mcAlbumVista'), fila.orden.join())
  check(`${quien}: nada ensancha la página y la fila se desliza`, fila.ancho <= fila.pantalla + 1 && fila.desliza === 'auto', JSON.stringify(fila))
  const alto = await chip(page, 'rareza').evaluate((b) => b.getBoundingClientRect().height)
  check(`${quien}: los botones son finos (36 px)`, Math.round(alto) === 36, alto)
  if (!movil) check('PC: el buscador sube a la línea del nombre', await page.$eval('#mcAlbumBuscar', (i) => Boolean(i.closest('.mc-album-barra'))))
  check(`${quien}: el buscador dice lo que busca`, (await page.getAttribute('#mcAlbumBuscar', 'placeholder')) === 'Nombre, número o ilustrador')

  // Rareza: solo lo suyo, en filas con sello y cuenta, y varias a la vez.
  await chip(page, 'rareza').click()
  await page.waitForTimeout(400)
  check(`${quien}: Rareza abre solo la rareza`, JSON.stringify(await gruposVisibles(page)) === '["rareza"]', JSON.stringify(await gruposVisibles(page)))
  check(`${quien}: la hoja se titula «Rareza»`, (await page.textContent(`${panel} .mc-panel-cabecera h2`)).trim() === 'Rareza')
  const filas = await page.$$eval(`${panel} #mcAlbumGrupoRareza .mc-seg-lista > button`, (bs) => bs.map((x) => ({ t: x.querySelector('.mc-seg-txt').textContent, sello: Boolean(x.querySelector('.rareza-marca')), n: x.querySelector('.mc-seg-cuenta')?.textContent })))
  check(`${quien}: una fila por rareza, cada una con su sello y su cuenta`, filas.length >= 5 && filas.every((f) => f.sello && f.n), JSON.stringify(filas))
  check(`${quien}: de la más común a la más rara`, filas[0].t === 'Común' && filas[1].t === 'Infrecuente', filas.map((f) => f.t).join())
  check(`${quien}: sin «Cualquier rareza» (no marcar nada es todas)`, !filas.some((f) => /Cualquier/.test(f.t)))
  if (movil) {
    const h = await page.$eval(panel, (p) => p.getBoundingClientRect().height)
    check('móvil: la hoja mide lo que lleva, no la pantalla entera', h < 640, h)
  } else {
    const pos = await page.evaluate(() => {
      const p = document.querySelector('#mcAlbumPanelFiltros').getBoundingClientRect()
      const c = document.querySelector('#mcAlbumBotones [data-boton="rareza"]').getBoundingClientRect()
      return { arriba: Math.round(p.top - c.bottom), izq: Math.round(p.left - c.left), modal: Boolean(document.querySelector('dialog:modal')) }
    })
    check('PC: es un desplegable pegado debajo de su botón, sin modal', pos.arriba >= 4 && pos.arriba <= 12 && Math.abs(pos.izq) <= 2 && !pos.modal, JSON.stringify(pos))
  }
  const antes = (await ids(page)).length
  await page.click(`${panel} #mcAlbumGrupoRareza [data-valor="Rara Doble"]`)
  await page.click(`${panel} #mcAlbumGrupoRareza [data-valor="Rara ACE SPEC"]`)
  await page.waitForTimeout(300)
  const tras = await ids(page)
  check(`${quien}: se marcan DOS rarezas y salen las de las dos`, tras.length === 11 && tras.includes('sv08-30') && tras.includes('sv08-1') && tras.length < antes, `${antes} → ${tras.length}`)
  check(`${quien}: el botón Rareza se pinta y cuenta 2`, (await chip(page, 'rareza').getAttribute('class')).includes('mc-boton-puesto') && (await chip(page, 'rareza').locator('.mc-boton-cuenta').textContent()) === '2')
  if (movil) {
    await page.click('#mcAlbumFiltrosVer')
  } else {
    await page.mouse.click(1300, 40)
    await page.waitForTimeout(250)
    check('PC: tocar fuera cierra el desplegable', !(await page.$eval(panel, (p) => p.open)))
  }
  await page.waitForTimeout(300)
  // La rueda: la hoja entera, con Limpiar.
  await page.click('#mcAlbumAbrirFiltros')
  await page.waitForTimeout(400)
  const todos = await gruposVisibles(page)
  check(`${quien}: la rueda abre la hoja entera`, todos.includes('rareza') && todos.includes('mostrar') && todos.includes('precio') && (await page.textContent(`${panel} .mc-panel-cabecera h2`)).trim() === 'Filtros', todos.join())
  await page.click('#mcAlbumFiltrosLimpiar')
  await page.waitForTimeout(300)
  check(`${quien}: Limpiar quita las dos rarezas`, (await ids(page)).length === antes && !(await chip(page, 'rareza').getAttribute('class')).includes('mc-boton-puesto'))
  await page.evaluate(() => document.querySelector('#mcAlbumPanelFiltros').close())
  await page.waitForTimeout(300)

  // Tipo: tipo de carta primero, energías redondas con nombre, fase y entrenador.
  await chip(page, 'tipo').click()
  await page.waitForTimeout(400)
  const tipo = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('#mcAlbumPanelFiltros .mc-panel-cuerpo > [data-hoja]')].filter((g) => g.offsetParent)
    const enOrden = vis.map((g) => ({ h: g.dataset.hoja, y: g.getBoundingClientRect().top })).sort((a, b) => a.y - b.y).map((x) => x.h)
    const ene = [...document.querySelectorAll('#mcAlbumGrupoEnergia button[data-valor]')]
    return { enOrden, energias: ene.length, redondas: ene.every((b) => b.querySelector('img')?.src.includes('energias-redondas') && b.textContent.trim().length > 2), titulo: document.querySelector('#mcAlbumGrupoEnergia h3').textContent }
  })
  check(`${quien}: Tipo junta tipo de carta (primero), energía, fase y entrenador`, tipo.enOrden.join() === 'tipo,energia,fase,entrenador', tipo.enOrden.join())
  check(`${quien}: energías redondas y con su nombre`, tipo.energias >= 5 && tipo.redondas, JSON.stringify(tipo))
  check(`${quien}: el grupo se llama «Tipo de energía»`, tipo.titulo === 'Tipo de energía')
  await page.click(`${panel} #mcAlbumGrupoFase [data-valor="Fase 1"]`)
  await page.waitForTimeout(300)
  const fase1 = await ids(page)
  check(`${quien}: la fase filtra`, fase1.length > 0 && fase1.length < antes, fase1.length)
  check(`${quien}: el botón Tipo cuenta 1`, (await chip(page, 'tipo').locator('.mc-boton-cuenta').textContent()) === '1')
  await page.click(`${panel} #mcAlbumGrupoFase [data-valor="Fase 1"]`)
  if (movil) await page.evaluate(() => document.querySelector('#mcAlbumPanelFiltros').close())
  else await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  if (!movil) check('PC: Esc cierra el desplegable y NO saca de la expansión', !(await page.$eval(panel, (p) => p.open)) && (await page.isVisible('#mcAlbumBuscar')))

  // Versión, con la chapa de la web.
  await chip(page, 'version').click()
  await page.waitForTimeout(400)
  const vers = await page.$$eval('#mcAlbumGrupoVersion .mc-seg-lista > button', (bs) => bs.map((x) => Boolean(x.querySelector('.mc-chapa-variante.en-linea'))))
  check(`${quien}: Versión en filas con la chapa de la web`, vers.length >= 2 && vers.every(Boolean), JSON.stringify(vers))
  await page.evaluate(() => document.querySelector('#mcAlbumPanelFiltros').close())
  await page.waitForTimeout(300)

  // Ordenar por precio.
  await chip(page, 'orden').click()
  await page.waitForTimeout(400)
  check(`${quien}: Ordenar abre solo el orden`, JSON.stringify(await gruposVisibles(page)) === '["orden"]')
  await page.click(`${panel} #mcAlbumGrupoOrden [data-valor="precio"]`)
  await page.waitForTimeout(400)
  const sentido = await page.$$eval('#mcAlbumSentido [data-sentido]', (bs) => bs.map((x) => `${x.textContent}:${x.getAttribute('aria-checked')}`))
  check(`${quien}: el sentido dice «Más caras primero» (puesto, y delante)`, sentido[0] === 'Más caras primero:true' && sentido[1] === 'Más baratas primero:false', sentido.join())
  const primeras = (await ids(page)).slice(0, 3)
  const precios = await page.$$eval('#mcAlbum .mc-precio-casilla', (ps) => ps.slice(0, 3).map((p) => p.textContent))
  check(`${quien}: las más caras arriba`, primeras[0] === 'sv08-1', primeras.join())
  check(`${quien}: cada casilla lleva su precio encima`, precios.length === 3 && precios.every((p) => /€/.test(p)), precios.join())
  check(`${quien}: el botón dice «Más caras»`, (await chip(page, 'orden').locator('.mc-boton-txt').textContent()) === 'Más caras')
  await page.click('#mcAlbumSentido [data-sentido="asc"]')
  await page.waitForTimeout(300)
  check(`${quien}: dado la vuelta, «Más baratas»`, (await chip(page, 'orden').locator('.mc-boton-txt').textContent()) === 'Más baratas' && (await ids(page))[0] !== 'sv08-1')
  await page.evaluate(() => document.querySelector('#mcAlbumPanelFiltros').close())
  const guardado = await page.evaluate(() => localStorage.getItem('pd-orden-expansion'))
  check(`${quien}: el orden se recuerda`, guardado === '{"orden":"precio","sentido":"asc"}', guardado)

  // El buscador también por ilustrador.
  await page.fill('#mcAlbumBuscar', 'arita')
  await page.waitForTimeout(300)
  const arita = await ids(page)
  check(`${quien}: «arita» encuentra las de Mitsuhiro Arita`, arita.length === 10, arita.length)
  check(`${quien}: sin errores`, !errores.length, errores[0])
  await ctx.close()
}

console.log('\n── Se recuerda al volver ──')
{
  const { ctx, page } = await abrir(true, { antes: { 'pd-orden-expansion': '{"orden":"precio","sentido":null}' } })
  check('al abrir otra vez, sale ordenada por precio', (await chip(page, 'orden').locator('.mc-boton-txt').textContent()) === 'Más caras' && (await ids(page))[0] === 'sv08-1')
  await ctx.close()
}

console.log('\n── Tema claro ──')
{
  const { ctx, page } = await abrir(true, { tema: 'light' })
  await chip(page, 'rareza').click()
  await page.waitForTimeout(400)
  const negro = await page.$eval('#mcAlbumGrupoRareza [data-valor="Común"] .rareza-marca', (m) => getComputedStyle(m).color)
  check('claro: el sello de la común es oscuro', /rgb\((\d+), (\d+), (\d+)\)/.test(negro) && negro.match(/\d+/g).slice(0, 3).every((n) => Number(n) < 90), negro)
  await page.screenshot({ path: '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/caps-tandas/1512-rareza-claro.png' }).catch(() => {})
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
