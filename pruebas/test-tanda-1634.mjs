// Tanda 1634 — Aprender, Jugar y Buscar en la app.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(x).slice(0, 400)}`) }
const b = await chromium.launch()
const APP = `Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14) PokeDocApp/1.0' }); { const ok = () => Promise.resolve({}); window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { App: { addListener: ok, getLaunchUrl: ok }, SystemBars: { setStyle: ok } } } }`
const hacer = async (ruta, app = true) => { const ctx = await contexto(b, true, 'user-1', app ? APP : null); const p = await ctx.newPage(); p.err = []; p.on('pageerror', (e) => { if (!/ViewTransition|Transition was/.test(String(e))) p.err.push(String(e).slice(0, 160)) }); await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3200); return p }
const alto = (p, s) => p.evaluate((s) => Math.round(document.querySelector(s)?.getBoundingClientRect().height || 0), s)
await Promise.all([
  (async () => {
    const p = await hacer('/aprender')
    const m = await p.evaluate(() => { const f = [...document.querySelectorAll('.guia-fila')]; const v = (e) => e.getBoundingClientRect().width > 0; return { grande: f[0].querySelector('.guia-fila-arte').getBoundingClientRect().height, datos: f.map((x) => [...x.querySelectorAll('.datos > .dato')].filter(v).length), ancho: document.documentElement.scrollWidth } })
    ck('Guías: la primera en grande y dos datos por guía', m.grande > 180 && m.datos.every((n) => n === 2) && m.ancho <= 390 && !p.err.length, JSON.stringify([m, p.err]))
  })(),
  (async () => {
    const p = await hacer('/guia/como-empezar')
    const m = await p.evaluate(() => ({ arriba: Math.round(document.querySelector('.gh').getBoundingClientRect().top), curso: document.querySelector('.app-curso')?.getAttribute('href'), cta: document.querySelector('.guia-cta-curso')?.getBoundingClientRect().height, guardar: document.querySelector('.app-barra-boton')?.getAttribute('aria-label') }))
    ck('una guía: la portada hasta arriba, el curso abajo y guardar en la barra', m.arriba <= 0 && /curso/.test(m.curso) && !m.cta && /Guard/.test(m.guardar) && !p.err.length, JSON.stringify([m, p.err]))
    await p.click('.app-barra-boton'); await p.waitForTimeout(900)
    ck('…y guarda', /Quitar|Guardad/.test(await p.evaluate(() => document.getElementById('btnSave').getAttribute('aria-label'))), await p.evaluate(() => document.getElementById('btnSave').outerHTML.slice(0, 160)))
  })(),
  (async () => {
    const p = await hacer('/torneos')
    ck('Torneos: cabe en la pantalla y los filtros esperan', (await alto(p, '.torneos-filtros')) === 0 && await p.evaluate(() => document.documentElement.scrollWidth <= 390) && !p.err.length, p.err)
    await p.click('.app-barra-boton[aria-label="Filtrar los torneos"]'); await p.waitForTimeout(200)
    ck('…a los tres puntos', (await alto(p, '.torneos-filtros')) > 20)
  })(),
  (async () => {
    const p = await hacer('/buscar')
    const m = await p.evaluate(() => { const f = document.getElementById('bsForm').getBoundingClientRect(), v = document.querySelector('.bm-cab-volver').getBoundingClientRect(); return { junto: Math.abs((f.top + f.height / 2) - (v.top + v.height / 2)) < 8, alLado: f.left >= v.right - 6, cursor: document.activeElement?.id } })
    ck('Buscar: el buscador es la barra, con el cursor dentro', m.junto && m.alLado && m.cursor === 'searchInput' && !p.err.length, JSON.stringify([m, p.err]))
  })(),
  (async () => {
    const p = await hacer('/aprender', false)
    ck('en el navegador, las guías de siempre', (await alto(p, '.guia-fila-arte')) < 100 && (await alto(p, '#apTemas .ap-baldosa')) > 60)
  })(),
])
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
