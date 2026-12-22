// Tanda 1633 — Comunidad en la app: el foro por lo reciente, el hilo de corrido, los mensajes y los avisos.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(x).slice(0, 400)}`) }
const b = await chromium.launch()
const APP = `Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14) PokeDocApp/1.0' }); { const ok = () => Promise.resolve({}); window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { App: { addListener: ok, getLaunchUrl: ok }, SystemBars: { setStyle: ok } } } }`
const hacer = async (ruta, app = true, quien = 'user-1') => { const ctx = await contexto(b, true, quien, app ? APP : null); const p = await ctx.newPage(); p.err = []; p.on('pageerror', (e) => { if (!/ViewTransition|Transition was/.test(String(e))) p.err.push(String(e).slice(0, 160)) }); await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500); return p }
const ve = (p, s) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().height > 2 }, s)
await Promise.all([
  (async () => {
    const p = await hacer('/foro')
    const m = await p.evaluate(() => ({ v: [...document.querySelectorAll('#appForo [data-vista]')].map((x) => x.textContent), a: document.querySelector('#appForo [aria-pressed="true"]')?.textContent, n: document.querySelectorAll('#appForoLista .app-fila').length, h: document.querySelector('#appForoLista .app-fila')?.getAttribute('href') }))
    ck('el foro se abre por lo reciente, con cuatro vistas', m.v.join() === 'Recientes,Salas,Siguiendo,Sin respuesta' && m.a === 'Recientes' && m.n > 4 && /^\/tema/.test(m.h) && !(await ve(p, '#foroPrincipal')) && !p.err.length, JSON.stringify([m, p.err]))
    await p.click('[data-vista="salas"]'); await p.waitForTimeout(200)
    ck('«Salas» enseña las de siempre', await ve(p, '#foroPrincipal .foro-fila') && !(await ve(p, '#appForoLista')))
    await p.click('[data-vista="sigo"]'); await p.waitForTimeout(900)
    const s = await p.evaluate(() => [...document.querySelectorAll('#appForoLista .app-fila')].map((x) => x.getAttribute('href').split('?')[0]))
    ck('«Siguiendo», solo los que sigues', s.length === 2 && s.every((x) => /tema-(2|7)$/.test(x)), s)
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000)
    ck('y al volver, donde estabas', await p.evaluate(() => document.querySelector('#appForo [aria-pressed="true"]')?.textContent) === 'Siguiendo')
  })(),
  (async () => {
    const p = await hacer('/foro', true, 'none')
    ck('sin cuenta, sin «Siguiendo» y con temas', await p.evaluate(() => !document.querySelector('[data-vista="sigo"]') && document.querySelectorAll('#appForoLista .app-fila').length > 0) && !p.err.length, JSON.stringify([p.err, await p.evaluate(() => document.querySelector('#appForo')?.textContent.slice(0, 200) || document.querySelector('main').textContent.slice(0, 200))]))
  })(),
  (async () => {
    const p = await hacer('/foro', false)
    ck('en el navegador, por las salas', await ve(p, '#foroPrincipal .foro-fila') && !(await ve(p, '#appForo')))
  })(),
  (async () => {
    const p = await hacer('/foro/competitivo')
    ck('una sala: sin el buscador hasta la lupa', !(await ve(p, '#foroBuscador')))
    await p.click('.app-barra-boton[aria-label="Buscar en el foro"]'); await p.waitForTimeout(200)
    ck('…y la lupa lo saca', await ve(p, '#foroBuscadorTexto') && !p.err.length, p.err)
  })(),
  (async () => {
    const p = await hacer('/avisos')
    ck('los avisos: con la cara de quien es y los filtros guardados', await p.evaluate(() => document.querySelectorAll('.av-ico.con-cara').length) >= 1 && !(await ve(p, '.av-chips')) && !p.err.length, p.err)
    await p.click('.app-barra-boton[aria-label="Filtrar los avisos"]'); await p.waitForTimeout(200)
    ck('…que salen con los tres puntos', await ve(p, '.av-chips'))
  })(),
])
{
  const p = await hacer('/avisos')
  ck('de quién es un aviso', await p.evaluate(async () => { const { deQueEsElAviso: d } = await import('/js/app-avisos.js'); return d('Misty ha respondido en «x»', '/tema/1').nombre === 'Misty' && d('x', '/usuario/Misty').usuario === 'Misty' && d('x', '/carta/sv03-1').carta === 'sv03-1' && !d('Tu racha acaba hoy', '/retos').nombre }))
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
