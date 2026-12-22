import { abrirApp, chromium } from './app-marco-fixture.mjs'
const DSF = 2, O='/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/t35/', b = await chromium.launch(), so = process.env.SO || 'android', solo = process.argv.slice(2)
const L = "__A__.lineas = [{ texto: 'Charizard ex', y: 0.1, h: 0.03, x: 0.1, w: 0.5 }, { texto: '001/191', y: 0.85, h: 0.03, x: 0.1, w: 0.2 }]"
const aEscanear = async (p) => { await p.click('[data-en=escanear]'); await p.espera("d.querySelector('.ev[open]')"); await p.evaluate(L); await p.espera("d.querySelector('.ev-grande h2')"); await p.waitForTimeout(900) }
const codigo = async (p) => { await p.ir('/perfil', 0); await p.espera("d.querySelector('[aria-label=\"Tu código\"]')"); await p.toca('[aria-label="Tu código"]'); await p.espera("d.querySelector('.cod-qr svg')"); await p.waitForTimeout(700) }
const conCruce = () => { const yo = window.__FAKE_SESSION__, C = window.__FAKE_COLECCION__, W = window.__FAKE_DESEOS__; const doy = C.filter((c) => c.user_id === yo && c.cambio > 0), quiero = W.filter((w) => w.user_id === yo); quiero.forEach((w, i) => C.push({ id: 'x' + i, user_id: 'user-2', card_id: w.card_id, market: 'WEST', idioma: 'es', estado: 'near_mint', variante: 'normal', cantidad: 1, cambio: 1 })); doy.forEach((c) => W.push({ user_id: 'user-2', card_id: c.card_id, market: 'WEST', idioma: null, prioridad: 1, created_at: new Date().toISOString() })) }
const T = {
  entrada: [{}, (p) => p.waitForTimeout(900)],
  primera: [{}, aEscanear],
  primera2: [{}, async (p) => { await aEscanear(p); await p.toca('[data-ev=guardar]'); await p.espera("d.querySelector('.ev-grande-ok')") }],
  primera3: [{}, async (p) => { await aEscanear(p); await p.toca('[data-ev=guardar]'); await p.espera("d.querySelector('.ev-grande-ok')"); await p.toca('.ev-grande [data-ev=cerrar]'); await p.waitForSelector('.en-guardar'); await p.waitForTimeout(700) }],
  auth: [{}, async (p) => { await p.click('[data-en=cuenta]'); await p.waitForTimeout(1500) }],
  ajustes: [{ quien: 'user-1' }, async (p) => { await p.ir('/ajustes', 0); await p.espera("d.querySelector('.aja-tu')"); await p.waitForTimeout(500) }],
  icono: [{ quien: 'user-1' }, async (p) => { await p.ir('/ajustes?ver=icono', 0); await p.espera("[...d.querySelectorAll('.aja-iconos img')].length === 9 && [...d.querySelectorAll('.aja-iconos img')].every((i) => i.naturalWidth)") }],
  acerca: [{ quien: 'user-1' }, async (p) => { await p.ir('/ajustes?ver=acerca', 0); await p.espera("d.querySelector('.aj-panel .aja-fila')"); await p.waitForTimeout(400) }],
  codigo: [{ quien: 'user-1' }, codigo],
  cruce: [{ quien: 'user-1', previo: conCruce }, async (p) => { await codigo(p); await p.evaluate(() => { __A__.codigo = 'https://pokedoc.es/usuario/Misty' }); await p.toca('[data-cod=escanear]'); await p.espera("d.querySelector('.cod footer')"); await p.waitForTimeout(900) }],
}
const N = Object.keys(T).filter((n) => !solo.length || solo.includes(n))
await Promise.all([0, 1, 2].map(async (k) => { for (const n of N.filter((_, i) => i % 3 === k)) { let p; try { p = await abrirApp(b, { so, dsf: DSF, ...T[n][0] }); await T[n][1](p); if (p.err.length) console.log(n, p.err) } catch (e) { console.log(n, 'MAL', String(e).slice(0, 200)) } await p?.screenshot({ path: O + n + '.png' }).catch(() => {}); await p?.context().close() } }))
await b.close(); console.log(N.join(' '))
