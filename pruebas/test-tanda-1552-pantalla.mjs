// Tanda 1552 — El final de un reto, en una pantalla (PINGU eligió la C de
// «Repaso de la web»: «todas menos E y F»). Se mira, en el móvil y sin cuenta:
//   · al acabar, la página lo sabe (`rj-acabado`) y esconde lo que ya no se
//     juega: la pareja grande de «¿Más caro?», las opciones de «¿Quién es?»,
//     la mesa de Parejas; Ordena pone sus cuatro en una fila;
//   · el botón de seguir se ve SIN bajar (encima de la barra de abajo);
//   · debajo, tres iconos con su palabra: Retar, Compartir y Otra vez;
//   · «Guarda tu día» es una franja de una línea con su botón;
//   · el repaso de «¿Más caro?» son tarjetas con las dos fotos que se deslizan;
//   · nada ensancha la página.
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { instalarRetos, fichaFalsa } from './retos-falsos.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
const hoy = new Date().toISOString().slice(0, 10)
const qe = await import(`${RAIZ}/js/quien-es.js`)
const FOTO = '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#a78bfa"/></svg>'
const carta = (id, n, extra = {}) => ({ id, market: 'WEST', set_id: extra.set || 'll1', local_id: String(n), name: extra.name || `Carta ${n}`, name_es: extra.name || `Carta ${n}`, image_path: `hgss/ll1/${n}`, category: 'Pokemon', rarity: 'Rare', rarity_en: 'Rare', types: ['Psychic'], precio: extra.precio ?? null, tcg_sets: { id: extra.set || 'll1', name: extra.setName || 'Lost Link', serie_id: 'hgss', market: 'WEST' } })
const SEIS = [carta('a1', 1, { precio: 10 }), carta('a2', 2, { precio: 20 }), carta('a3', 3, { precio: 15 }), carta('a4', 4, { precio: 40 }), carta('a5', 5, { precio: 30 }), carta('a6', 6, { precio: 50 })]
const SETS_X = [['gym2', 'Gym Challenge'], ['gym1', 'Gym Heroes'], ['base5', 'Team Rocket'], ['neo1', 'Neo Genesis']].map(([id, name]) => ({ id, market: 'WEST', name, serie_id: 'base', release_date: '2000-01-01' }))
const RONDAS_X = [0, 1, 2, 3, 4].map((i) => ({ carta: carta(`x${i}`, 10 + i, { set: 'gym2', setName: 'Gym Challenge' }), opciones: SETS_X }))
const browser = await chromium.launch()
const JUEGOS = (process.env.JUEGOS || 'mas-caro,que-expansion,quien-es,ordena-precio,parejas').split(',')
const buena = qe.pokemonDelDia?.(hoy)
const ESTADOS = {
  'mas-caro': ['caro', { respuestas: [true, true, false, true, true] }],
  'que-expansion': ['expansion', { tira: [true, true, false, true, true], elegidas: ['gym2', 'gym2', 'gym1', 'gym2', 'gym2'] }],
  'quien-es': ['silueta', { elegidos: [buena?.id ?? buena], acertada: true }],
  'ordena-precio': ['ordena', { intentos: [['a1', 'a2', 'a3', 'a4'], ['a4', 'a2', 'a3', 'a1']], acertada: true }],
  'carta-del-dia': ['carta', { intentos: [{ id: 'a1', det: {} }, { id: 'a4', det: {} }], acertada: true }],
  parejas: ['parejas', { mesa: ['a1','a2','a3','a4','a5','a6','a1','a2','a3','a4','a5','a6'], hechas: ['a1','a2','a3','a4','a5','a6'], movimientos: 9, tira: [], terminada: true }],
}
for (const j of JUEGOS) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'es-ES' })
  await ctx.route('**/assets.tcgdex.net/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: FOTO }))
  await ctx.route('**/official-artwork/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: FOTO }))
  await instalarRetos(ctx, { caro: { dia: hoy, numero: 11, cartas: SEIS } })
  await instalarRetos(ctx, { ordena: { dia: hoy, numero: 1, cartas: SEIS.slice(0, 4) } })
  await instalarRetos(ctx, { expansion: { dia: hoy, numero: 1, rondas: RONDAS_X } })
  await instalarRetos(ctx, { carta: { dia: hoy, numero: 1, carta: SEIS[3], ayer: null } }).catch((e) => console.log('carta', e.message))
  await instalarRetos(ctx, { parejas: { dia: hoy, numero: 1, cartas: SEIS, mesa: ['a1','a2','a3','a4','a5','a6','a1','a2','a3','a4','a5','a6'] } }).catch((e) => console.log('parejas', e.message))
  if (qe.opcionesDelDia) await instalarRetos(ctx, { silueta: { dia: hoy, numero: 1, buena: qe.pokemonDelDia(hoy), opciones: qe.opcionesDelDia(hoy) } })
  const [juego, e] = ESTADOS[j]
  const local = { [`pokedoc-${j}`]: { dia: hoy, ...e }, ...fichaFalsa(juego, hoy, e) }
  await ctx.addInitScript((l) => { window.__FAKE_SESSION__ = 'none'; for (const [k, v] of Object.entries(l)) localStorage.setItem(k, JSON.stringify(v)) }, local)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (er) => errores.push(String(er).slice(0, 160)))
  await page.goto(`${BASE}/${j}.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2000)
  const r = await page.evaluate(() => {
    const sig = document.querySelector('.rj-final:not(.hidden) .rj-siguiente, .mcr-final:not(.hidden) .rj-siguiente')
    const bm = document.querySelector('body > .bm')
    return { acabado: document.body.classList.contains('rj-acabado'), sig: Math.round(sig?.getBoundingClientRect().bottom || 9999), techo: Math.round(bm && getComputedStyle(bm).display !== 'none' ? bm.getBoundingClientRect().top : innerHeight), ancho: document.documentElement.scrollWidth, iconos: [...document.querySelectorAll('.rj-salidas-iconos .rj-ico')].map((b) => b.textContent.trim() + '/' + b.getAttribute('aria-label')), guarda: Math.round(document.querySelector('.rj-cuenta[data-guarda]')?.getBoundingClientRect().height || 0) }
  })
  check(`${j}: acabado, el botón de seguir se ve sin bajar`, r.acabado && r.sig <= r.techo, JSON.stringify(r))
  check(`${j}:   …tres iconos: Retar, Compartir y Otra vez`, r.iconos.join(' | ') === 'Retar/Retar a un amigo | Compartir/Compartir | Otra vez/Jugar otra vez', r.iconos.join(' | '))
  check(`${j}:   …«Guarda tu día» en una franja baja y sin ensanchar la página`, r.guarda > 0 && r.guarda < 90 && r.ancho <= 390, JSON.stringify(r))
  if (j === 'mas-caro') {
    check('Más caro: la pareja grande se esconde y el repaso son cinco tarjetas con dos fotos', !(await page.locator('.mcr-par').isVisible()) && (await page.locator('.mcr-ronda').count()) === 5 && (await page.locator('.mcr-ronda').first().locator('img').count()) === 2)
    check('  …que se deslizan de lado dentro de su fila', await page.locator('.mcr-rondas').evaluate((o) => o.scrollWidth > o.clientWidth && getComputedStyle(o).overflowX === 'auto'))
  }
  if (j === 'quien-es') check('Quién es: las opciones se esconden', !(await page.locator('#qeOpciones').isVisible()))
  if (j === 'parejas') check('Parejas: la mesa se esconde y las seis van en una fila', !(await page.locator('#paMesa').isVisible()) && await page.locator('.pa-repaso li').evaluateAll((ls) => new Set(ls.map((l) => Math.round(l.getBoundingClientRect().top))).size === 1))
  if (j === 'ordena-precio') check('Ordena: las cuatro, en una fila', await page.locator('.op-carta').evaluateAll((ls) => ls.length === 4 && new Set(ls.map((l) => Math.round(l.getBoundingClientRect().top))).size === 1))
  check(`${j}: sin errores`, errores.length === 0, errores.join(' | '))
  if (CAPS) await page.screenshot({ path: `${CAPS}/1552-${j}.png` })
  await ctx.close()
}
await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
