// Tanda 1589 — los retos, grandes en el PC (la D de «Cursos por temas»). PINGU:
// «las imágenes de qué carta es se pone más pequeña… en el ordenador debería
// tener una interfaz más grande, más visual». Mira, a 1440 px:
//   · la imagen de cada reto crece (silueta, carta borrosa, expansión, más caro, parejas);
//   · en ¿Quién es? y ¿De qué expansión? las opciones van al lado, con su número;
//   · el 1, 2, 3… pulsan la opción (y no mientras escribes);
//   · en el móvil todo sigue igual; nada se sale de la pantalla.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { instalarRetos } from './retos-falsos.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const hoy = new Date().toISOString().slice(0, 10)
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#c33"/></svg>'
const carta = (id, n, name, extra = {}) => ({ id, market: 'WEST', set_id: 'sv8', local_id: String(n), name, name_es: name, image_path: `sv/sv8/${n}`, category: 'Pokemon', rarity: 'Rare', types: ['Fire'], tcg_sets: { name: 'Surging Sparks', tcg_online_code: 'SSP', serie_id: 'sv', release_date: '2024-11-08' }, ...extra })
const PRECIOS = [13.37, 42.42, 7.77, 99.99, 21.21, 3.33]
const SEIS = PRECIOS.map((p, i) => carta(`sv8-${i + 1}`, i + 1, `Carta ${i + 1}`, { precio: p }))
const set = (id, name) => ({ id, market: 'WEST', name, serie_id: 'sv', release_date: '2024-01-01' })
const OPC = [set('s1', 'Uno'), set('s2', 'Dos'), set('s3', 'Tres'), set('s4', 'Cuatro')]
const RETOS = {
  carta: { dia: hoy, numero: 1, carta: carta('sv8-99', 99, 'Zekromius'), ayer: null },
  caro: { dia: hoy, numero: 1, cartas: SEIS },
  ordena: { dia: hoy, numero: 1, cartas: SEIS.slice(0, 4) },
  expansion: { dia: hoy, numero: 1, rondas: [0, 1, 2, 3, 4].map((i) => ({ carta: carta(`x${i}`, 50 + i, `Ronda ${i}`, { set_id: 'secretset', image_path: `sv/secretset/${i}` }), set_id: 's3', opciones: OPC })) },
  silueta: { dia: hoy, numero: 1, buena: 445, opciones: [1, 445, 7, 133] },
  parejas: { dia: hoy, numero: 1, cartas: SEIS.slice(0, 6), mesa: [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0] },
}

const OPCIONES = {
  qe: ['Pichu', 'Pikachu', 'Raichu', 'Pawmi'].map((n) => `<button type="button" class="qe-opcion">${n}</button>`).join(''),
  qx: ['Uno', 'Dos', 'Tres', 'Cuatro'].map((n) => `<button type="button" class="qx-opcion"><span></span><b>${n}</b><span></span></button>`).join(''),
}
const browser = await chromium.launch()
async function abrir(pag, juego, ancho) {
  const ctx = await browser.newContext({ viewport: { width: ancho, height: ancho > 900 ? 900 : 844 }, serviceWorkers: 'block', isMobile: ancho < 900, hasTouch: ancho < 900 })
  await ctx.route(/assets\.tcgdex\.net|limitlesstcg|pokemontcg|official-artwork|jsdelivr|githubusercontent/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: SVG }))
  await instalarRetos(ctx, { [juego]: RETOS[juego] })
  await ctx.addInitScript(() => { window.__FAKE_SESSION__ = 'none' })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/${pag}.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  // El doble no pinta los nombres de las opciones: se ponen a mano para medir.
  await page.evaluate((o) => {
    const qe = document.getElementById('qeOpciones'); if (qe && !qe.children.length) qe.innerHTML = o.qe
    const qx = document.getElementById('qxOpciones'); if (qx && !qx.children.length) qx.innerHTML = o.qx
  }, OPCIONES)
  return { page, ctx, errores }
}
const ancho = (page, sel) => page.evaluate((s) => Math.round(document.querySelector(s)?.getBoundingClientRect().width || 0), sel)

console.log('── 1. Lo puro: qué tecla pulsa qué ──')
{
  const { page, ctx } = await abrir('quien-es', 'silueta', 1440)
  const r = await page.evaluate(async () => {
    const { opcionDeTecla } = await import('/js/retos-teclas.js')
    const bs = [...document.querySelectorAll('.qe-opcion')]
    bs[0].disabled = true
    return { dos: opcionDeTecla('2')?.textContent, tercera: bs[2].textContent, cero: opcionDeTecla('0'), letra: opcionDeTecla('a'), cinco: opcionDeTecla('5') }
  })
  check('el número cuenta solo las opciones que se pueden tocar', r.dos === r.tercera && r.cero === null && r.letra === null && r.cinco === null, JSON.stringify(r))
  await ctx.close()
}

console.log('── 2. En el PC, a 1440 px ──')
for (const [pag, juego, sel, minimo] of [['quien-es', 'silueta', '.qe-escena', 500], ['carta-del-dia', 'carta', '.cd-recorte', 400], ['que-expansion', 'expansion', '.qx-carta', 430], ['mas-caro', 'caro', '.mcr-foto', 270], ['parejas', 'parejas', '.pa-carta', 140]]) {
  const { page, ctx, errores } = await abrir(pag, juego, 1440)
  const w = await ancho(page, sel)
  check(`${pag}: la imagen crece (${sel} ≥ ${minimo} px)`, w >= minimo, `${w} px`)
  check('  …y nada se sale de la pantalla', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  check('  …y cabe sin bajar (1743): la imagen y lo que se toca, dentro de la pantalla', await page.evaluate((x) => [...document.querySelectorAll(x + ', .qe-opcion, .qx-opcion, .mcr-boton, .cd-acciones, .pa-carta')].every((e) => !e.offsetParent || e.getBoundingClientRect().bottom <= innerHeight), sel))
  check('  …sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
for (const [pag, juego, escena, opcion, num] of [['quien-es', 'silueta', '.qe-escena', '.qe-opcion', '::before'], ['que-expansion', 'expansion', '.qx-carta', '.qx-opcion', '::after']]) {
  const { page, ctx } = await abrir(pag, juego, 1440)
  const r = await page.evaluate(([e, o, n]) => {
    const a = document.querySelector(e).getBoundingClientRect(), b = document.querySelector(o).getBoundingClientRect()
    return { alLado: b.left > a.right - 2 && b.top < a.bottom, numero: getComputedStyle(document.querySelectorAll(o)[1], n).content }
  }, [escena, opcion, num])
  check(`${pag}: las opciones al lado de la imagen, con su número`, r.alLado && /counter\(q[ex]\)/.test(r.numero), JSON.stringify(r))
  let pulsada = null
  await page.evaluate((o) => document.querySelectorAll(o).forEach((b, i) => b.addEventListener('click', () => { window.__pulsada = i + 1 })), opcion)
  await page.keyboard.press('3')
  pulsada = await page.evaluate(() => window.__pulsada)
  check('  …y el 3 pulsa la tercera', pulsada === 3, String(pulsada))
  await ctx.close()
}
{
  const { page, ctx } = await abrir('carta-del-dia', 'carta', 1440)
  await page.evaluate(() => { const b = document.createElement('button'); b.className = 'qe-opcion'; b.onclick = () => { window.__pulsada = 1 }; document.body.append(b) })
  const campo = page.locator('input[type="text"], input[type="search"], input:not([type])').first()
  if (await campo.count()) { await campo.focus(); await page.keyboard.press('1') }
  check('escribiendo en un campo, el número se escribe y no pulsa nada', (await page.evaluate(() => window.__pulsada)) === undefined)
  await ctx.close()
}

console.log('── 3. En el móvil, igual que antes ──')
{
  const { page, ctx } = await abrir('quien-es', 'silueta', 390)
  const r = await page.evaluate(() => ({ cols: getComputedStyle(document.getElementById('qeOpciones')).gridTemplateColumns.split(' ').length, num: getComputedStyle(document.querySelector('.qe-opcion'), '::before').content, ancho: document.documentElement.scrollWidth <= innerWidth }))
  check('¿Quién es?: las opciones de dos en dos y sin número', r.cols === 2 && (r.num === 'none' || r.num === 'normal'), JSON.stringify(r))
  check('  …y nada se sale', r.ancho)
  await ctx.close()
  const q = await abrir('que-expansion', 'expansion', 390)
  check('¿De qué expansión?: la carta y sus cuatro opciones, sin bajar (1743)', await q.page.evaluate(() => document.querySelector('.qx-carta img').getBoundingClientRect().height > 250 && document.documentElement.scrollHeight <= innerHeight && [...document.querySelectorAll('.qx-opcion')].every((e) => e.getBoundingClientRect().bottom <= innerHeight)))
  await q.ctx.close()
}

await browser.close()
console.log(fails ? `\n❌ FALLAN ${fails}` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
