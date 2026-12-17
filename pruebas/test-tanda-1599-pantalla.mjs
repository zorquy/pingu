// Tanda 1599 — dos arreglos de PINGU:
//   · «una en raw y otra en PSA»: con 2 o más copias en una línea, Editar dice que
//     cambia todas y ofrece «Separar una copia», que la saca a su propia línea y la
//     abre para editarla sola (gradearla);
//   · en Deseos y cambios, las señas de cada copia con iconos (la bandera sola, la
//     chapa del estado o la de su casa de gradeo —PSA roja—, el icono de la versión),
//     y en la miniatura del Mercado la chapa de PSA de la mejor gradeada.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const SAL = process.env.SALIDA || '/tmp'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const CARTAS = [{ id: 'mew-1', set_id: 'promo', local_id: '1', name: 'Ancient Mew' }, { id: 'mewtwo-78', set_id: 'promo', local_id: '78', name: 'Mewtwo GX' }]
const SETS = [{ id: 'promo', name: 'Promos', market: 'WEST' }]
const MERCADO = [
  { card_id: 'mew-1', market: 'WEST', personas: 1, tiendas: 0, copias: 1, idiomas: ['en'], dan: ['user-3'], gente: [{ user_id: 'user-3', username: 'gordons', display_name: 'PokeGordons' }], desde: null, ultima: new Date().toISOString(), total: 2 },
  { card_id: 'mewtwo-78', market: 'WEST', personas: 1, tiendas: 0, copias: 1, idiomas: ['es'], dan: ['user-3'], gente: [{ user_id: 'user-3', username: 'gordons', display_name: 'PokeGordons' }], desde: null, ultima: new Date().toISOString(), total: 2 },
]
const b = await chromium.launch()
async function abrir(ruta, { movil = false, rpc = {}, coleccion = [] } = {}) {
  const ctx = await b.newContext(movil ? { ...devices['iPhone 13'] } : { viewport: { width: 1360, height: 900 } })
  await ctx.addInitScript(([r, c, st, col]) => {
    window.__FAKE_SESSION__ = 'user-1'
    window.__RPC_RESPUESTAS__ = r
    window.__FAKE_FILAS__ = { user_collection: col }
    window.__FAKE_PERFILES__ = [{ id: 'user-1', username: 'Ash', display_name: 'Ash' }, { id: 'user-3', username: 'gordons', display_name: 'PokeGordons' }]
    window.__FAKE_CARTAS__ = c
    window.__FAKE_SETS__ = st
  }, [rpc, CARTAS, SETS, coleccion])
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex|ejemplo\.supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#c84"/></svg>' }))
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2500)
  return { p, ctx, errs }
}

console.log('── 1. El Mercado: PSA en la miniatura y señas con iconos ──')
{
  const OFRECIDAS = [
    { id: 'o1', user_id: 'user-3', card_id: 'mew-1', market: 'WEST', idioma: 'en', estado: 'NM', variante: 'holo', cantidad: 1, cambio: 1, gradeo: 'PSA 8' },
    { id: 'o2', user_id: 'user-3', card_id: 'mewtwo-78', market: 'WEST', idioma: 'es', estado: 'MT', variante: 'holo', cantidad: 1, cambio: 1, gradeo: null },
  ]
  const { p, ctx, errs } = await abrir('/mi-coleccion.html?ver=mercado', { rpc: { mercado_con_tiendas: MERCADO, mercado_gradeadas: [{ card_id: 'mew-1', gradeo: 'PSA 8' }], tiendas_con_mis_deseos: [] }, coleccion: OFRECIDAS })
  const chapa = await p.locator('[data-merc="mew-1"] .mc-merc-gradeo').first().evaluate((n) => ({ t: n.textContent.trim(), casa: n.dataset.casa, fondo: getComputedStyle(n).backgroundColor })).catch(() => null)
  check('la miniatura de la gradeada lleva su chapa de PSA, roja', chapa?.t === 'PSA 8' && chapa.casa === 'PSA' && chapa.fondo === 'rgb(200, 16, 46)', JSON.stringify(chapa))
  check('  …y la que no está gradeada, no', (await p.locator('[data-merc="mewtwo-78"] .mc-merc-gradeo').count()) === 0)
  await p.screenshot({ path: `${SAL}/1599-mercado.png` })
  // La ficha: las señas de cada copia.
  await p.locator('[data-merc="mewtwo-78"] [data-merc-ficha]').first().click(); await p.waitForTimeout(1800)
  let s = await p.locator('.mc-merf-copias li').first().evaluate((li) => ({ txt: li.innerText.trim(), bandera: !!li.querySelector('.pv-bandera[data-idioma="es"]'), estado: li.querySelector('.chapa-estado')?.dataset.estado, version: li.querySelector('.mc-chapa-variante')?.dataset.var, titulo: li.querySelector('.senas')?.title, visible: [...li.querySelectorAll('.senas-iconos')].map((x) => x.innerText.trim()).join(' ') })).catch(() => null)
  check('Mewtwo: la bandera sola, la chapa de Mint y el icono de holo, sin «Español»', s && s.bandera && s.estado === 'MT' && s.version === 'holo' && !/Español/.test(s.visible), JSON.stringify(s))
  check('  …y su título dice las señas en palabras (para quien no ve los iconos)', /Español · Mint · Holo/.test(s?.titulo || ''), s?.titulo)
  await p.screenshot({ path: `${SAL}/1599-ficha.png` })
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  await p.locator('[data-merc="mew-1"] [data-merc-ficha]').first().click(); await p.waitForTimeout(1800)
  s = await p.locator('.mc-merf-copias li').first().evaluate((li) => ({ txt: li.innerText.trim(), psa: li.querySelector('.chapa-gradeo')?.dataset.casa, estado: !!li.querySelector('.chapa-estado') })).catch(() => null)
  check('Ancient Mew: la chapa de PSA 8 en vez del estado', s?.psa === 'PSA' && /PSA 8/.test(s.txt) && !s.estado, JSON.stringify(s))
  check('sin errores', !errs.length, errs.join(' | '))
  await ctx.close()
}

console.log('── 2. Separar una copia para gradearla ──')
for (const movil of [false, true]) {
  const d = movil ? 'móvil' : 'PC'
  const MIAS = [{ id: 'm1', user_id: 'user-1', card_id: 'mewtwo-78', market: 'WEST', idioma: 'es', estado: 'NM', variante: 'holo', cantidad: 2, cambio: 1, gradeo: null }]
  const { p, ctx, errs } = await abrir('/mi-coleccion.html?carta=mewtwo-78', { movil, coleccion: MIAS })
  if (!(await p.locator('#mcEditor[open]').count())) {
    await p.evaluate(() => document.querySelector('[data-linea="m1"], [data-carta="mewtwo-78"]')?.click())
    await p.waitForTimeout(1500)
  }
  await p.evaluate(() => { const b = document.getElementById('mcEdEditar'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click() })
  await p.waitForTimeout(800)
  const aviso = await p.locator('#mcEdSeparar').evaluate((n) => ({ ver: !n.classList.contains('hidden') && n.offsetParent !== null, t: n.innerText.trim() })).catch(() => null)
  check(`${d}: con 2 copias, Editar avisa de que cambia las 2 y ofrece «Separar una copia»`, aviso?.ver && /tus 2 copias/.test(aviso.t) && /Separar una copia/.test(aviso.t), JSON.stringify(aviso))
  if (!movil) await p.screenshot({ path: `${SAL}/1599-separar.png` })
  await p.click('#mcEdSepararBtn')
  await p.waitForTimeout(1500)
  const r = await p.evaluate(() => {
    const filas = (window.__TABLAS__?.user_collection || []).filter((x) => x.card_id === 'mewtwo-78' && x.user_id === 'user-1')
    return { filas: filas.map((x) => ({ id: x.id, cantidad: x.cantidad, cambio: x.cambio })), abierta: document.getElementById('mcEditor')?.dataset.linea, ocultoAviso: document.getElementById('mcEdSeparar')?.classList.contains('hidden') }
  })
  const original = r.filas.find((x) => x.id === 'm1')
  const nueva = r.filas.find((x) => x.id !== 'm1')
  check(`${d}: quedan dos líneas, 1 y 1 (la que se daba se queda en la de antes)`, r.filas.length === 2 && original?.cantidad === 1 && original?.cambio === 1 && nueva?.cantidad === 1 && (nueva?.cambio ?? 0) === 0, JSON.stringify(r.filas))
  check(`${d}: y se abre la nueva, ya sin el aviso (es una sola)`, r.abierta === nueva?.id && r.ocultoAviso, JSON.stringify(r))
  // Gradearla: PSA 10 solo en esa.
  await p.selectOption('#mcEdGradeoCasa', 'PSA').catch(() => {})
  await p.waitForTimeout(300)
  await p.selectOption('#mcEdGradeoNota', '10').catch(() => {})
  await p.waitForTimeout(2200)
  const g = await p.evaluate((id) => (window.__TABLAS__?.user_collection || []).filter((x) => x.card_id === 'mewtwo-78' && x.user_id === 'user-1').map((x) => ({ id: x.id, gradeo: x.gradeo || null })), nueva?.id)
  check(`${d}: el PSA 10 va solo en la separada; la otra sigue en raw`, g.find((x) => x.id === nueva?.id)?.gradeo === 'PSA 10' && g.find((x) => x.id === 'm1')?.gradeo === null, JSON.stringify(g))
  check(`${d}: sin errores`, !errs.length, errs.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
