// Mira la app (versión de ordenador) con datos reales de la base y, para lo privado, una cuenta de prueba.
import { createRequire } from 'module'
import http from 'http'; import fs from 'fs'; import path from 'path'
const { chromium } = createRequire(import.meta.url)('playwright')
import { PRIVADO, SESION, RPC } from './webcap-datos.mjs'
const DIR = process.env.WEB || path.dirname(new URL(import.meta.url).pathname) + '/' + (process.env.WEBDIR || 'web'), SAL = process.env.SAL || path.dirname(new URL(import.meta.url).pathname) + '/webcap'
fs.mkdirSync(SAL, { recursive: true })
const T = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf', '.webp': 'image/webp', '.png': 'image/png' }
const srv = http.createServer((q, r) => { let f = path.join(DIR, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = DIR + '/index.html'; r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }).listen(0)
await new Promise((r) => srv.on('listening', r)); const BASE = `http://localhost:${srv.address().port}`
const b = await chromium.launch({ args: ['--ignore-certificate-errors'] })
const hacer = process.argv.slice(2)
const una = async (arg) => {
  const [nombre, ...pasos] = arg.split('@@')
  const c = await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: Number(process.env.DSF || 1.5), colorScheme: process.env.CLARO ? 'light' : 'dark', hasTouch: true, ignoreHTTPSErrors: true, locale: 'es-ES', timezoneId: 'Europe/Madrid' })
  await c.grantPermissions(['camera']).catch(() => {}); await c.addInitScript(() => { globalThis.__LECTOR = 1; try { if (!location.hash.includes('hola')) localStorage.setItem('pd-hola-beta', '1') } catch {}; addEventListener('dragstart', (e) => e.preventDefault(), true) })
  const p = await c.newPage(); const err = []; if (process.env.NAV) { await p.addInitScript(() => { window.addEventListener('beforeunload', () => { console.log('ADIOS ' + new Error().stack) }) }); p.on('console', (m) => { if (/ADIOS|rror/.test(m.text())) console.log(nombre, m.text().slice(0, 900)) }); p.on('framenavigated', (f) => console.log(nombre, 'NAV', f.url(), Math.round(performance.now()))); p.on('crash', () => console.log(nombre, 'CRASH')) }
  p.on('pageerror', (e) => err.push(e.message.slice(0, 260) + (process.env.PILA ? e.stack.slice(0, 900) : ''))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|WebSocket|useNativeDriver|shadow\*|not wrapped/.test(m.text())) err.push('c: ' + m.text().slice(0, 260)) })
  const log = !nombre.startsWith('v-')
  if (log) await c.addInitScript(([k, s]) => { localStorage.setItem(k, s) }, ['sb-zqamujmfavwrsqlgbead-auth-token', JSON.stringify(SESION)])
  await c.route('**/zqamujmfavwrsqlgbead.supabase.co/**', async (r) => {
    const u = new URL(r.request().url()), cab = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*' }
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { ...cab, 'access-control-allow-methods': '*' } })
    if (u.pathname.startsWith('/auth')) return r.fulfill({ json: u.pathname.includes('token') ? SESION : SESION.user, headers: cab })
    if (u.pathname.startsWith('/realtime')) return r.abort()
    const tabla = u.pathname.split('/rest/v1/')[1]
    if (process.env.APUNTA && tabla && !/^(GET|HEAD)$/.test(r.request().method()) && !/^(sumar|forum_ver|latido)/.test(tabla.replace('rpc/', ''))) console.log('MANDA', nombre, r.request().method(), tabla, r.request().postData() || u.search)
    if (tabla?.startsWith('rpc/')) { const f = RPC[tabla.slice(4)]; if (log && f) return r.fulfill({ json: f(JSON.parse(r.request().postData() || '{}')), headers: cab }) }
    else if (log && tabla && PRIVADO[tabla]) { const uno = /pgrst\.object/.test(r.request().headers().accept || ''); let L = PRIVADO[tabla](u, r.request()); if (L) { if (r.request().method() !== 'GET' && r.request().method() !== 'HEAD') return r.fulfill({ status: 201, json: uno ? { id: 'nuevo' } : [], headers: cab }); return r.fulfill({ json: uno ? L[0] ?? null : L, headers: { ...cab, 'content-range': `0-${L.length}/${L.length}` } }) } }
    else if (r.request().method() !== 'GET' && r.request().method() !== 'HEAD') return r.fulfill({ status: 201, json: [], headers: cab })
    // Nada que escriba sale de aquí: ni aunque la base lo fuera a rechazar.
    if (!tabla?.startsWith('rpc/') && !/^(GET|HEAD)$/.test(r.request().method())) return r.fulfill({ status: 201, json: [], headers: cab })
    // Las funciones que apuntan algo (una lectura, un latido, una vista) tampoco salen: la base cuenta visitas de verdad.
    if (tabla?.startsWith('rpc/') && /^(sumar|forum_ver|latido|contar|xp_|torneos_(?!lista)|tienda_(apartar|apuntar|avisar|borrar|cambio|cobros|comprar|deshacer|lote|oferta_|pedir|poner|publicar|reserva)|cambio_(envio_poner|proponer|valorar)|cuenta_|evento_voy|retos_jugar)/.test(tabla.slice(4))) return r.fulfill({ status: 200, json: null, headers: cab })
    const h = { ...r.request().headers() }; delete h.authorization; h.authorization = `Bearer ${h.apikey}`
    try { const x = await r.fetch({ headers: h }); await r.fulfill({ response: x, headers: { ...x.headers(), ...cab } }) } catch { await r.abort().catch(() => {}) }
  })
  await c.route('https://pokedoc.es/**', async (r) => { const pp = new URL(r.request().url()).pathname; if (/^\/(novedades\.json|assets\/novedades\/)/.test(pp) && fs.existsSync('/home/user/pingu' + pp)) return r.fulfill({ path: '/home/user/pingu' + pp, headers: { 'access-control-allow-origin': '*' } }); try { const x = await r.fetch(); await r.fulfill({ response: x, headers: { ...x.headers(), 'access-control-allow-origin': '*' } }) } catch { await r.abort().catch(() => {}) } })
  await p.goto(BASE + '/'); await p.waitForFunction(() => { try { return globalThis.__nav?.isReady?.() && !document.querySelector('[aria-label="PokeDoc"]') } catch { return false } }, null, { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(900)
  let i = 0
  for (const x of pasos) {
    try {
      if (x === 'foto') { await p.waitForTimeout(900); await p.screenshot({ path: `${SAL}/${nombre}${i ? '-' + i : ''}.png` }); i++ }
      else if (/^\d+$/.test(x)) await p.waitForTimeout(Number(x))
      else if (x.startsWith('baja')) { await p.mouse.move(195, 500); await p.mouse.wheel(0, Number(x.slice(4)) || 700) }
      else if (x.startsWith('escribe:')) await p.keyboard.type(x.slice(8), { delay: 30 })
      else if (x.startsWith('js:')) console.log(nombre, String(JSON.stringify(await p.evaluate(x.slice(3)))).slice(0, 1500))
      else if (x.startsWith('lleva:')) { const [a, d, a2, d2, espera = 0] = x.slice(6).split(',').map(Number); await p.mouse.move(a, d); await p.mouse.down(); await p.waitForTimeout(espera); for (let k = 1; k <= 12; k++) { await p.mouse.move(a + (a2 - a) * k / 12, d + (d2 - d) * k / 12); await p.waitForTimeout(16) } }
      else if (x === 'sinred') await c.setOffline(true)
      else if (x === 'conred') await c.setOffline(false)
      else if (x === 'recarga') { await p.reload(); await p.waitForTimeout(3000) }
      else if (x === 'intro') { await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.querySelector('[aria-label="PokeDoc"]'), null, { polling: 30, timeout: 20000 }); for (let k = 0; k < 14; k++) await p.screenshot({ path: `${SAL}/${nombre}-i${String(k).padStart(2, '0')}.png` }) }
      else if (x === 'suelta') await p.mouse.up()
      else if (x === 'dos') { await p.mouse.dblclick(195, 300); }
      else if (x.startsWith('arrastra:')) { const [a, d, e, f] = x.slice(9).split(',').map(Number); await p.mouse.move(a, d); await p.mouse.down(); await p.waitForTimeout(700); for (let i = 1; i <= 12; i++) { await p.mouse.move(a + ((e - a) * i) / 12, d + ((f - d) * i) / 12); await p.waitForTimeout(30) } await p.mouse.up(); await p.waitForTimeout(500) }
      else if (x.startsWith('xy:')) { const [a, d] = x.slice(3).split(',').map(Number); await p.mouse.click(a, d); await p.waitForTimeout(700) }
      else { const l = x.startsWith('=') ? p.getByLabel(x.slice(1), { exact: true }) : p.getByText(x, { exact: false }); const n = await l.count(); let ok = false; for (let j = n - 1; j >= 0 && !ok; j--) if (await l.nth(j).isVisible()) { const q = await l.nth(j).boundingBox(); if (q && q.x < 390 && q.x + q.width > 0) { await l.nth(j).click({ timeout: 2500, force: true }); ok = true } } if (!ok) throw new Error('no está'); await p.waitForTimeout(900) }
    } catch (e) { err.push(`[${x}] ${e.message.split('\n')[0]}`) }
  }
  await p.screenshot({ path: `${SAL}/${nombre}${i ? '-' + i : ''}.png` })
  if (err.length) console.log('!!', nombre, [...new Set(err)].slice(0, 6).join('\n   '))
  await c.close()
}
const cola = [...hacer]; await Promise.all(Array.from({ length: 5 }, async () => { while (cola.length) await una(cola.shift()) }))
await b.close(); srv.close()
