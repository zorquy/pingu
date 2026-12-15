// Tanda 1517 — «Tu 2026 en PokeDoc», las historias y la tarjeta de Inicio
// (PINGU eligió lo recomendado: sale el 15 de diciembre, el 31 «ya está
// completo» y se recoge el 15 de enero; la tarjeta, arriba del todo, y el
// pop-up una vez por ola).
//   · lo puro: las fechas, las cifras del año, la forma de coleccionar y qué
//     historias salen (solo las que tienen algo que contar);
//   · /tu-anio.html antes del 15 dice «muy pronto» y con `?probar=1` enseña
//     tu año; sin cuenta, invita a crearla;
//   · las historias: pasan con la flecha y el teclado, cada una con su fondo,
//     y la última vuelve a empezar; en el móvil ocupan la pantalla, en el PC
//     son un teléfono en el centro con flechas;
//   · Inicio (con `?temporada=tu-anio`): la tarjeta arriba del todo, del alto
//     del hueco reservado; con cuenta, el pop-up una vez (y no la segunda).
import { chromium, sembrar, BASE } from './fixtures-app.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('\n── Lo puro ──')
{
  const { fase } = await import(`${RAIZ}/js/tu-anio-fecha.js`)
  check('las fechas: antes del 15, abierto, el 31 completo, después del 15 de enero cerrado',
    fase(new Date('2026-12-14T22:30:00Z')) === 'antes' && fase(new Date('2026-12-14T23:30:00Z')) === 'abierto' && fase(new Date('2026-12-31T10:00:00Z')) === 'completo' && fase(new Date('2027-01-15T20:00:00Z')) === 'completo' && fase(new Date('2027-01-16T10:00:00Z')) === 'cerrado')
  const t = await import(`${RAIZ}/js/tu-anio-puro.js`)
  const C = {
    a: { id: 'a', set_id: 'sv8', name: 'Pikachu ex', category: 'Pokemon', types: ['Lightning'], dex_ids: [25], rarity_en: 'Special illustration rare', tcg_sets: { name: 'Chispas Fulgurantes', card_count_official: 191, release_date: '2024-11-08' } },
    b: { id: 'b', set_id: 'sv3pt5', name: 'Charizard ex', category: 'Pokemon', types: ['Fire'], dex_ids: [6], rarity_en: 'Double rare', tcg_sets: { name: '151', card_count_official: 165, release_date: '2023-09-22' } },
    c: { id: 'c', set_id: 'base1', name: 'Charmander', category: 'Pokemon', types: ['Fire'], dex_ids: [4], rarity_en: 'Common', tcg_sets: { name: 'Base', card_count_official: 102, release_date: '1999-01-09' } },
  }
  const L = [
    { card_id: 'a', cantidad: 1, created_at: '2026-08-03T10:00:00Z' },
    { card_id: 'b', cantidad: 2, created_at: '2026-08-20T10:00:00Z' },
    { card_id: 'c', cantidad: 1, created_at: '2025-05-01T10:00:00Z' },
    { card_id: 'b', cantidad: 1, created_at: '2026-03-01T10:00:00Z' },
    // Apuntada a las 00:30 del 1 de enero en Madrid: es de 2026, no de 2025.
    { card_id: 'c', cantidad: 1, created_at: '2025-12-31T23:30:00Z' },
  ]
  const r = t.resumenDelAnio({ lineas: L, busca: (l) => C[l.card_id], valorDe: (l) => ({ a: 90, b: 40, c: 2 })[l.card_id] * (l.cantidad || 1), historico: [{ dia: '2026-01-02', valor: 100 }, { dia: '2026-06-30', valor: 150 }, { dia: '2026-08-31', valor: 260 }], valorHoy: 300 })
  check('cuenta las copias del año, en hora de España', r.cartas === 5, r.cartas)
  check('el mes que más (agosto) y su expansión', r.mesTop === 7 && r.setDelMes === '151', `${r.mesTop} ${r.setDelMes}`)
  check('la más cara del año, por copia', r.masCara?.carta.id === 'a' && r.masCara.precio === 90)
  check('el Pokémon del año (por copias) y la energía', r.pokemon?.nombre === 'Charizard' && r.pokemon.cartas === 3 && r.energia?.nombre === 'Fuego')
  check('el valor: de la primera foto del año a hoy, y el mes que más subió', r.valor?.desde === 100 && r.valor.hoy === 300 && r.valor.pct === 200 && r.mesSubida === 7, JSON.stringify(r.valor))
  check('una forma de coleccionar con su nombre y sus rasgos', !!r.forma?.nombre && r.forma.rasgos.length >= 1, JSON.stringify(r.forma))
  check('las historias: portada y final siempre; las demás si hay qué contar', t.historias(r).map((h) => h.tipo).join() === 'portada,cartas,cara,pokemon,energia,valor,forma,final', t.historias(r).map((h) => h.tipo).join())
  const vacio = t.resumenDelAnio({ lineas: [], busca: () => null })
  check('sin nada, solo portada y final (nada inventado)', t.historias(vacio).map((h) => h.tipo).join() === 'portada,final' && vacio.valor === null && vacio.masCara === null)
  check('las cifras de fuera: solo las que no son cero', t.cifrasDeFuera({ retos: 3, mejorRacha: 0, mensajes: null, guias: 1 }).map((c) => c.texto).join() === 'retos jugados,guía leída')
}

const b = await chromium.launch()
async function abrir(ruta, { movil = true, sesion = 'user-1', ancho = null } = {}) {
  const ctx = await b.newContext({ viewport: movil ? { width: ancho || 390, height: 844 } : { width: 1440, height: 900 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block', reducedMotion: 'reduce' })
  await ctx.addInitScript(sembrar, sesion)
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  return { ctx, page, errores }
}

console.log('\n── /tu-anio.html ──')
{
  const { ctx, page, errores } = await abrir('/tu-anio.html')
  // Desde el 15 de diciembre ya no es «antes» (1577: la prueba dependía del día de hoy).
  const yaAbierto = Date.now() >= Date.parse('2026-12-15T00:00:00+01:00')
  const est = await page.$eval('#taEntrada', (e) => e.dataset.estado)
  check(yaAbierto ? 'desde el 15, ya no dice «muy pronto»' : 'antes del 15 (hoy), «muy pronto»', yaAbierto ? est !== 'antes' : est === 'antes', est)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/tu-anio.html?probar=1', { sesion: 'none' })
  check('sin cuenta: invita a crearla y vuelve aquí', (await page.$eval('#taEntrada', (e) => e.dataset.estado)) === 'sin-cuenta' && (await page.$$eval('#taEntrada a', (as) => as.some((a) => /registro=1/.test(a.href) && /volver=%2Ftu-2026/.test(a.href)))))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
for (const movil of [true, false]) {
  const quien = movil ? 'móvil' : 'PC'
  const { ctx, page, errores } = await abrir('/tu-anio.html?probar=1', { movil })
  check(`${quien}: con cuenta, tu año listo`, (await page.$eval('#taEntrada', (e) => e.dataset.estado)) === 'listo')
  check(`${quien}: la página no se ensancha`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await page.click('[data-ta-ver]')
  await page.waitForTimeout(500)
  const tipos = []
  for (let i = 0; i < 12; i++) {
    const t = await page.$eval('.ta-historias .ta-cuerpo', (e) => e.dataset.tipo).catch(() => null)
    if (!t) break
    tipos.push(t)
    if (t === 'final') break
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(250)
  }
  check(`${quien}: las historias, de la portada al final, con la flecha del teclado`, tipos[0] === 'portada' && tipos.at(-1) === 'final' && tipos.length >= 5, tipos.join(','))
  check(`${quien}: cada una con su fondo`, await page.$eval('.ta-historias', (d) => !!d.dataset.fondo))
  const t = await page.evaluate(() => { const r = document.querySelector('.ta-telefono').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight, flecha: getComputedStyle(document.querySelector('.ta-flecha')).display } })
  check(`${quien}: ${movil ? 'a pantalla completa' : 'un teléfono en el centro, con flechas'}`, movil ? t.w === t.vw && t.h === t.vh : t.w <= 420 && t.flecha !== 'none', JSON.stringify(t))
  await page.click('[data-ta-otra-vez]')
  await page.waitForTimeout(300)
  check(`${quien}: «Verlo otra vez» vuelve a la portada`, (await page.$eval('.ta-historias .ta-cuerpo', (e) => e.dataset.tipo)) === 'portada')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  check(`${quien}: Esc la cierra`, !(await page.$('.ta-historias')))
  check(`${quien}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('\n── Inicio ──')
{
  const { ctx, page, errores } = await abrir('/')
  check('sin `?temporada=tu-anio` (hoy es antes del 15, y las pruebas no ven fiestas), sin tarjeta ni hueco', !(await page.$('#tuAnio .tat')) && (await page.$eval('#tuAnio', (e) => e.getBoundingClientRect().height)) === 0)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
for (const [ancho, sesion] of [[360, 'user-1'], [390, 'none'], [1440, 'user-1']]) {
  const movil = ancho < 700
  const quien = `${movil ? 'móvil' : 'PC'} ${ancho} ${sesion === 'none' ? 'sin cuenta' : 'con cuenta'}`
  const { ctx, page, errores } = await abrir('/?temporada=tu-anio', { movil, sesion, ancho })
  const m = await page.evaluate(() => {
    const s = document.getElementById('tuAnio')
    const primero = [...document.querySelectorAll('main#contenido > *')].find((e) => e.getBoundingClientRect().height > 0)
    return { primero: primero?.id, alto: Math.round(s.querySelector('.tat')?.getBoundingClientRect().height || 0), hueco: parseInt(getComputedStyle(s).minHeight, 10), href: s.querySelector('.tat')?.getAttribute('href'), pop: !!document.querySelector('.tat-pop[open]') }
  })
  check(`${quien}: la tarjeta, lo primero de Inicio`, m.primero === 'tuAnio' && m.alto > 0, JSON.stringify(m))
  check(`${quien}: mide lo que el hueco (no salta)`, Math.abs(m.alto - m.hueco) <= 1, JSON.stringify(m))
  check(`${quien}: ${sesion === 'none' ? 'lleva a /tu-2026 y sin pop-up' : 'lleva a tus historias y sale el pop-up'}`, sesion === 'none' ? m.href === '/tu-2026' && !m.pop : m.href === '/tu-2026?ver=1' && m.pop, JSON.stringify(m))
  if (m.pop) {
    await page.click('[data-tat-cerrar]')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(3000)
    check(`${quien}: el pop-up no vuelve a salir`, !(await page.$('.tat-pop[open]')))
  }
  check(`${quien}: la página no se ensancha`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  check(`${quien}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
