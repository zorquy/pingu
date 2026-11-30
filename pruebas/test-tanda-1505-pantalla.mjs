// Tanda 1505 — Todas las hojas se cierran arrastrando y la pantalla no se
// apaga mientras juegas (PINGU: lo recomendado de «Más app, segunda tanda»).
import { chromium, contexto, BASE } from './fixtures-app.mjs'
import { datosArena, sembrarArena } from './fixture-arena.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

// Un torneo en juego con tu mesa (como la 1473): ronda 3 de 5, mesa 4 contra erika.
function datosVivo() {
  const d = datosArena()
  const ahora = Date.now()
  const IDS = ['user-1', 'user-2', 'p2', 'p3', 'p4', 'user-3', 'v7', 'v8']
  const NOM = ['pingu', 'jesus-bless', 'enege', 'srpaquito', 'soyfedeegb', 'ikergbt', 'misty', 'erika']
  d.torneos.unshift({ id: 't-vivo', slug: 'vivo', name: 'RyuCards Weekly', status: 'in_progress', format: 'standard', modalidad: 'online', swiss_rounds: 5, swiss_bo: 1, top_cut_size: 0, checkin_minutes: 5, round_time_minutes: 50, max_players: 32, start_at: new Date(ahora - 95 * 6e4).toISOString(), admin_id: 'user-3', pairing_seed: 's', image_url: '/fotos/carta2.svg', banner_url: '/fotos/foto3.svg' })
  const rv = (n, st, min) => ({ id: `rv${n}`, tournament_id: 't-vivo', round_number: n, phase: 'swiss', status: st, started_at: new Date(ahora - min * 6e4).toISOString(), ends_at: new Date(ahora - min * 6e4 + 50 * 6e4).toISOString() })
  d.RONDAS.push(rv(1, 'finished', 95), rv(2, 'finished', 48), rv(3, 'active', 19))
  IDS.forEach((u, i) => d.insc.push({ id: `iv${i}`, tournament_id: 't-vivo', user_id: u, status: 'active', tcg_live_username: `TCG_${NOM[i]}` }))
  const par = { 1: [[0, 7], [1, 6], [2, 5], [3, 4]], 2: [[0, 3], [1, 2], [4, 7], [5, 6]], 3: [[1, 3], [2, 4], [5, 6], [0, 7]] }
  for (const n of [1, 2, 3]) par[n].forEach(([a, b], k) => {
    const id = `mv${n}-${k + 1}`
    const fin = n < 3
    d.MESAS.push({ id, round_id: `rv${n}`, table_number: k + 1, player_a_id: IDS[a], player_b_id: IDS[b], status: fin ? 'finished' : 'active', check_in_a_at: new Date(ahora - 18 * 6e4).toISOString(), check_in_b_at: new Date(ahora - 17 * 6e4).toISOString() })
    if (fin) d.RES.push({ match_id: id, result: 'a_wins', winner_id: IDS[a] })
  })
  d.PERFILES = [...d.PERFILES.filter((p) => !IDS.includes(p.id)), ...IDS.map((id, i) => ({ id, username: NOM[i] }))]
  return d
}

console.log('── Lo puro ──')
{
  const { esHojaDeAbajo } = await import(`${RAIZ}/js/hoja-arrastre.js`)
  check('pegada abajo, a lo ancho y con aire arriba: hoja', esHojaDeAbajo({ top: 68, bottom: 844, left: 0, right: 390 }, 844, 390))
  check('centrada (un pop-up), a pantalla entera o sin llegar abajo: no', !esHojaDeAbajo({ top: 200, bottom: 600, left: 20, right: 370 }, 844, 390) && !esHojaDeAbajo({ top: 0, bottom: 844, left: 0, right: 390 }, 844, 390) && !esHojaDeAbajo({ top: 300, bottom: 700, left: 0, right: 390 }, 844, 390))
}

const b = await chromium.launch()
console.log('── La ficha rápida se cierra arrastrando ──')
{
  const ctx = await contexto(b, true, 'user-1')
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition/.test(String(e))) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}/foro`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('afterbegin', '<a id="prueba-carta" href="/cartas?carta=sv08-13">Terapagos</a>'))
  await page.click('#prueba-carta')
  await page.waitForTimeout(2500)
  const abierta = await page.evaluate(() => document.querySelector('dialog.ficha-rapida')?.open)
  check('la ficha rápida se abre como hoja', abierta === true)
  // El dedo: desde arriba de la hoja, 320 px hacia abajo.
  const r = await page.evaluate(async () => {
    const d = document.querySelector('dialog.ficha-rapida')
    const q = d.getBoundingClientRect()
    const x = q.left + q.width / 2
    const y = q.top + 40
    const objetivo = document.elementFromPoint(x, y) || d
    const t = (yy) => new Touch({ identifier: 1, target: objetivo, clientX: x, clientY: yy })
    const lanza = (tipo, yy) => objetivo.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [t(yy)], changedTouches: [t(yy)] }))
    lanza('touchstart', y)
    for (let i = 1; i <= 8; i++) { lanza('touchmove', y + i * 40); await new Promise((ok) => setTimeout(ok, 20)) }
    lanza('touchend', y + 320)
    await new Promise((ok) => setTimeout(ok, 500))
    return { abierta: d.open }
  })
  check('tirando hacia abajo, se cierra (antes, el dedo tiraba y no pasaba nada)', r.abierta === false, JSON.stringify(r))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── La pantalla encendida en tu mesa ──')
for (const conWakeLock of [true, false]) {
  const ctx = await contexto(b, true, 'user-1')
  await ctx.addInitScript(sembrarArena, datosVivo())
  await ctx.addInitScript((con) => {
    window.__cerrojos = { pedidos: 0, soltados: 0 }
    if (!con) { try { Object.defineProperty(navigator, 'wakeLock', { value: undefined, configurable: true }) } catch {} return }
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__cerrojos.pedidos++; const l = new EventTarget(); l.release = async () => { window.__cerrojos.soltados++; l.dispatchEvent(new Event('release')) }; return l } } })
  }, conWakeLock)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition/.test(String(e))) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}/torneo?slug=vivo`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()))
  const r = await page.evaluate(() => ({ mia: document.getElementById('torneoBarraViva')?.classList.contains('con-mia'), linea: (() => { const l = document.getElementById('torneoPantalla'); return l && !l.hidden ? l.textContent.trim() : null })(), cerrojos: window.__cerrojos }))
  if (conWakeLock) {
    check('con tu mesa en juego se pide que no se apague, y la línea lo dice', r.mia && r.cerrojos.pedidos >= 1 && /La pantalla no se apaga mientras juegas/.test(r.linea || ''), JSON.stringify(r))
    if (CAPS) await page.screenshot({ path: `${CAPS}/1505-pantalla.png` })
    await page.click('#torneoPantalla button')
    await page.waitForTimeout(300)
    const q = await page.evaluate(() => ({ linea: !document.getElementById('torneoPantalla') || document.getElementById('torneoPantalla').hidden, guardado: localStorage.getItem('pd-pantalla-libre'), cerrojos: window.__cerrojos }))
    check('«Quitar» la suelta, quita la línea y se recuerda', q.linea && q.guardado === '1' && q.cerrojos.soltados >= 1, JSON.stringify(q))
  } else {
    check('sin Wake Lock en el navegador, no se dice nada', r.mia && r.linea === null, JSON.stringify(r))
  }
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ todo bien')
process.exit(fails ? 1 : 0)
