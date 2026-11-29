// Capturas REALES de Mis partidas en un móvil (390×844), para el carrusel.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const S = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/carrusel-partidas'
const E = await import('/home/user/pingu/js/estadisticas-partidas.js')
const hoy = E.hoyLocal(); const hace = (d) => E.sumarDias(hoy, -d)
// Arquetipos de la temporada de ahora (tras la rotación de 2026; nombres de Limitless, tanda 1460).
const MIOS = [['d:dragapult ex|dusknoir', 'Dragapult Dusknoir'], ['d:mega lucario ex', 'Mega Lucario ex'], ['d:alakazam|dusknoir', 'Alakazam Dusknoir']]
const RIVALES = [['d:raging bolt ex|teal mask ogerpon ex', 'Raging Bolt Ogerpon'], ["d:cynthia's garchomp ex", "Cynthia's Garchomp ex"], ['d:mega absol ex', 'Mega Absol Box'], ['d:dragapult ex|dusknoir', 'Dragapult Dusknoir'], ["d:n's zoroark ex", "N's Zoroark"], ['d:mega lopunny ex', 'Mega Lopunny ex'], ["d:marnie's grimmsnarl ex|froslass", 'Grimmsnarl Froslass']]
// 30 partidas en cuatro semanas, sin azar (siempre las mismas).
const RES = 'wwlwlwwdwlwwlwwlwwwlwlwwlwwdlw'
const PARTIDAS = Array.from({ length: 30 }, (_, i) => {
  const [mk, mn] = MIOS[i % 7 < 4 ? 0 : i % 7 < 6 ? 1 : 2]
  const [rk, rn] = RIVALES[(i * 3) % RIVALES.length]
  const r = { w: 'win', l: 'loss', d: 'draw' }[RES[i]]
  return { id: `p${i}`, user_id: 'user-1', mi_mazo: mk, mi_mazo_nombre: mn, rival_mazo: rk, rival_mazo_nombre: rn, resultado: r, jugada_el: hace(Math.floor(i * 0.9)), donde: i % 3 ? 'TCG Live' : 'En persona', created_at: new Date(Date.now() - i * 0.9 * 864e5).toISOString() }
})
const RIV = [['d:raging bolt ex|teal mask ogerpon ex', 'Raging Bolt Ogerpon', 'win'], ["d:cynthia's garchomp ex", "Cynthia's Garchomp ex", 'win'], ['d:mega absol ex', 'Mega Absol Box', 'loss'], ["d:n's zoroark ex", "N's Zoroark", 'win']]
const RONDAS = RIV.map(([k, n, r], i) => ({ id: `r${i}`, user_id: 'user-1', torneo_id: 'lt1', mi_mazo: 'd:dragapult ex|dusknoir', mi_mazo_nombre: 'Dragapult Dusknoir', rival_mazo: k, rival_mazo_nombre: n, resultado: r, jugada_el: hace(1), donde: 'Torneo local', created_at: new Date(Date.now() - 864e5 + i * 6e5).toISOString() }))
const TORNEOS = [{ id: 'lt1', user_id: 'user-1', nombre: 'Copa de la tienda', donde: 'Cartas Bilbao', mi_mazo: 'd:dragapult ex|dusknoir', mi_mazo_nombre: 'Dragapult Dusknoir', jugado_el: hace(1), cerrado_el: hace(1), puesto: 2, jugadores: 16 }]

const b = await chromium.launch()
async function abrir() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
  await ctx.route(/cdn\.jsdelivr\.net\/gh\/PokeAPI\/sprites|raw\.githubusercontent\.com\/PokeAPI\/sprites/, async (r) => {
    const camino = r.request().url().replace(/^.*PokeAPI\/sprites(@[^/]+|\/master)?\//, '')
    const f = `${S}/cache/${camino.replace(/[^a-z0-9.]+/gi, '_')}`
    if (!existsSync(f)) { try { execFileSync('curl', ['-s', '-f', '-m', '20', '-o', f, `https://raw.githubusercontent.com/PokeAPI/sprites/master/${camino}`]) } catch { return r.fulfill({ status: 404, body: '' }) } }
    return r.fulfill({ status: 200, contentType: 'image/png', body: readFileSync(f) })
  })
  await ctx.route(/limitlesstcg/, (r) => r.fulfill({ status: 404, body: '' }))
  await ctx.addInitScript(([pp, t]) => { window.__FAKE_SESSION__ = 'user-1'; window.__FAKE_PARTIDAS__ = pp; window.__FAKE_LOG_TORNEOS__ = t; try { localStorage.setItem('pokedoc-theme', 'dark'); localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.setItem('pd-bienvenida-jugar', '1') } catch {} }, [[...PARTIDAS, ...RONDAS], TORNEOS])
  const p = await ctx.newPage()
  await p.goto('http://localhost:8892/mis-partidas', { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2500)
  return { ctx, p }
}
const vista = async (p, v) => { await p.click(`#partidasTabs [data-vista="${v}"]`); await p.waitForTimeout(1500) }
const foto = async (p, nombre, desde = 0) => { await p.evaluate((y) => scrollTo(0, y), desde); await p.waitForTimeout(900); await p.screenshot({ path: `${S}/arte/${nombre}.png` }); console.log(nombre) }
{ // 1. Apuntar una partida
  const { ctx, p } = await abrir()
  await vista(p, 'sueltas')
  await p.click('#btnApuntarPartida'); await p.waitForTimeout(1200)
  await foto(p, 'pantalla-apuntar', 0)
  await ctx.close()
}
{ // 2. Las sueltas en tarjetas
  const { ctx, p } = await abrir()
  await vista(p, 'sueltas')
  await foto(p, 'pantalla-sueltas', 120)
  await ctx.close()
}
{ // 3. Estadísticas
  const { ctx, p } = await abrir()
  await vista(p, 'stats')
  await foto(p, 'pantalla-stats', 160)
  const y = await p.evaluate(() => { const e = document.querySelector('#partidasMatriz, [aria-label="Contra cada mazo"]'); return e ? e.getBoundingClientRect().top + scrollY - 70 : 900 })
  await foto(p, 'pantalla-cruces', y)
  await ctx.close()
}
{ // 4. El torneo, ronda a ronda
  const { ctx, p } = await abrir()
  await vista(p, 'torneos')
  await p.locator('.pt-rejilla >> text=Copa de la tienda').first().click().catch(() => {})
  await p.waitForTimeout(1000)
  const y = await p.evaluate(() => { const e = document.querySelector('.pt-abierto'); return e ? e.getBoundingClientRect().top + scrollY - 80 : 0 })
  await foto(p, 'pantalla-torneo', y)
  await ctx.close()
}
await b.close()
