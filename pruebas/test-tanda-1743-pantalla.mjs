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
async function abrir(pag, juego, ancho, alto, { q = '', claro = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, colorScheme: claro ? 'light' : 'dark', serviceWorkers: 'block', isMobile: ancho < 900, hasTouch: ancho < 900 })
  await ctx.route(/assets\.tcgdex\.net|limitlesstcg|pokemontcg|official-artwork|jsdelivr|githubusercontent/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: SVG }))
  await instalarRetos(ctx, { [juego]: RETOS[juego] })
  await ctx.addInitScript(() => { window.__FAKE_SESSION__ = 'none' })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/${pag}.html${q}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  // El doble no pinta los nombres de las opciones: se ponen a mano para medir.
  await page.evaluate((o) => {
    const qe = document.getElementById('qeOpciones'); if (qe && !qe.children.length) qe.innerHTML = o.qe
    const qx = document.getElementById('qxOpciones'); if (qx && !qx.children.length) qx.innerHTML = o.qx
  }, OPCIONES)
  return { page, ctx, errores }
}
const ancho = (page, sel) => page.evaluate((s) => Math.round(document.querySelector(s)?.getBoundingClientRect().width || 0), sel)


const CAPTURAS = process.env.CAPTURAS
// Todo lo que se toca o se lee, dentro de la pantalla y sin barra de desplazamiento.
const cabe = (page) => page.evaluate(() => {
  const movil = innerWidth <= 900
  const fuera = [...document.querySelectorAll('.rj-dice b, .rj-dice span, .cd-recorte, .cd-pista, .cd-acciones input, .cd-ranura, .mcr-foto, .mcr-boton, .qe-escena, .qe-opcion, .op-foto, .op-acciones button, .qx-carta img, .qx-opcion, .pa-carta')]
    .filter((e) => e.offsetParent).filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1 || !r.width })
    .map((e) => e.className || e.tagName)
  return { fuera: [...new Set(fuera)], baja: movil ? document.documentElement.scrollHeight - innerHeight : 0, dice: document.querySelector('#rjDice b')?.textContent || '', barra: Boolean(document.querySelector('.bm')?.offsetParent), titulo: document.querySelector('.bm-cab-titulo span')?.offsetParent ? document.querySelector('.bm-cab-titulo span').textContent : '' }
})
const JUEGOS = [['carta-del-dia', 'carta', 'Di una carta'], ['mas-caro', 'caro', '¿Más cara o más barata?'], ['quien-es', 'silueta', '¿Quién es?'], ['ordena-precio', 'ordena', 'De la más barata a la más cara'], ['que-expansion', 'expansion', '¿De dónde es?'], ['parejas', 'parejas', 'Encuentra las 6 parejas']]
for (const [w, h, q, n] of [[390, 664, '', 'móvil'], [360, 600, '?reta=ana&p=5&c=5%2F5&d=' + hoy, 'móvil pequeño y retado'], [390, 664, '?libre=3', 'móvil, uno libre'], [1440, 800, '', 'PC'], [1280, 660, '', 'portátil bajo']]) {
  console.log(`── ${n} (${w}×${h}) ──`)
  await Promise.all(JUEGOS.map(async ([pag, juego, frase]) => {
    const { page, ctx, errores } = await abrir(pag, juego, w, h, { q, claro: n === 'PC' })
    const r = await cabe(page)
    if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/${pag}-${w}x${h}${q ? '-' + q.slice(1, 4) : ''}.png` })
    check(`${pag}: cabe entero`, !r.fuera.length && r.baja <= 1, JSON.stringify(r))
    check(`  ${pag}: su frase`, r.dice === frase, r.dice)
    if (w <= 900) check(`  ${pag}: sin barra de abajo y con su título arriba`, !r.barra && r.titulo.length > 3, JSON.stringify(r))
    check(`  ${pag}: sin errores`, !errores.length, errores.join(' | '))
    await ctx.close()
  }))
}
await browser.close()
console.log(fails ? `\n❌ FALLAN ${fails}` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
