// Tanda 1631 — La base del «más app y menos web»: una barra con el nombre, sin franjas de
// cifras, lo de crear en un botón redondo que pulsa el de la página, y la pantalla completa
// al leer o jugar. En el navegador, nada de esto.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
import { devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(x).slice(0, 300)}`) }
const b = await chromium.launch()
const enApp = (so) => `Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14) PokeDocApp/1.0' }); { const ok = () => Promise.resolve({}); window.Capacitor = { isNativePlatform: () => true, getPlatform: () => '${so}', Plugins: { App: { addListener: ok, getLaunchUrl: ok }, SystemBars: { setStyle: ok } } } }`
async function ver(ruta, so) {
  const ctx = await contexto(b, true, 'user-1', so ? enApp(so) : null)
  const p = await ctx.newPage(); const err = []
  p.on('pageerror', (e) => { if (!/ViewTransition|Transition was/.test(String(e))) err.push(String(e).slice(0, 160)) })
  await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500)
  const m = await p.evaluate(() => {
    const v = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden' }
    const c = document.querySelector('.bm-cab-titulo')
    return { cifras: v('.banda-s-cifras'), crear: document.querySelector('.app-crear')?.getAttribute('aria-label') || null, nombre: c?.dataset.nombre || null, mini: document.querySelector('.app-titulo-mini')?.textContent || null, abajo: v('body > .bm'), tu: v('#navUserBtn'), barra: [...document.querySelectorAll('.app-barra-boton')].map((x) => x.getAttribute('aria-label')), ancho: document.documentElement.scrollWidth }
  })
  return { ctx, p, m, err }
}
await Promise.all(['android', 'ios'].map(async (so) => {
  for (const [ruta, crear] of [['/aprender', 'Escribir una guía'], ['/foro', 'Abrir un tema'], ['/mazos', 'Nuevo mazo']]) {
    const { ctx, m, err } = await ver(ruta, so)
    ck(`${so} ${ruta}: sin cifras, con «${crear}» y tu foto`, !m.cifras && m.crear === crear && m.tu && m.abajo && !err.length && m.ancho <= 390, JSON.stringify([m, err]))
    await ctx.close()
  }
  for (const [ruta, nombre] of [['/avisos', 'Avisos'], ['/ajustes', 'Ajustes'], ['/mensajes', 'Mensajes'], ['/buscar', 'Buscar'], ['/foro/competitivo', 'Competitivo']]) {
    const { ctx, m, err } = await ver(ruta, so)
    ck(`${so} ${ruta}: la barra dice «${nombre}», sin tu foto`, m.nombre === nombre && !m.tu && !err.length, JSON.stringify([m, err]))
    await ctx.close()
  }
  for (const ruta of ['/tema/tema-2', '/guia/como-empezar', '/mas-caro']) {
    const { ctx, m, err } = await ver(ruta, so)
    ck(`${so} ${ruta}: a pantalla completa`, m.abajo === false && !err.length, JSON.stringify([m, err]))
    await ctx.close()
  }
}))
{
  const { ctx, p } = await ver('/foro', 'android')
  await p.click('.app-crear'); await p.waitForTimeout(700)
  ck('el botón redondo pulsa el de la página', await p.evaluate(() => Boolean(document.querySelector('dialog[open], .foro-elegir, form textarea, [aria-modal="true"]')) || /nuevo/.test(location.href)))
  await ctx.close()
  const a = await ver('/ajustes', 'android')
  ck('dentro de la app no se ofrece instalar', await a.p.evaluate(() => !/Instalar PokeDoc/.test(document.getElementById('ajLista').textContent)))
  await a.ctx.close()
  const w = await ver('/aprender', null)
  ck('en el navegador, la web de siempre', w.m.crear === null && w.m.cifras === true && w.m.abajo, JSON.stringify(w.m))
  await w.ctx.close()
  const i = await ver('/ajustes', null)
  ck('y en Ajustes sigue «Instalar PokeDoc»', await i.p.evaluate(() => /Instalar PokeDoc/.test(document.getElementById('ajLista').textContent)))
  await i.ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
