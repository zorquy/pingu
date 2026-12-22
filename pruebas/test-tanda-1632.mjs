// Tanda 1632 — Inicio, una expansión, los álbumes y el perfil, en la app.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(x).slice(0, 400)}`) }
const b = await chromium.launch()
const APP = `Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14) PokeDocApp/1.0' }); { const ok = () => Promise.resolve({}); window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { App: { addListener: ok, getLaunchUrl: ok }, SystemBars: { setStyle: ok } } } }`
const ctx = await contexto(b, true, 'user-1', APP)
const abrir = async (ruta, ms = 3500) => { const p = await ctx.newPage(); p.err = []; p.on('pageerror', (e) => { if (!/ViewTransition|Transition was/.test(String(e))) p.err.push(String(e).slice(0, 160)) }); await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(ms); return p }
{ // El Panel deja apuntadas las que suben, y no se queda dando vueltas.
  const p = await abrir('/mi-coleccion')
  const n = await p.evaluate(async () => { let k = 0; const o = new MutationObserver((r) => { k += r.length }); o.observe(document.documentElement, { attributes: true, subtree: true }); await new Promise((r) => setTimeout(r, 1200)); return k })
  ck('quieta: nada toca la página sin parar', n < 60, n)
  ck('el Panel apunta las que suben, de quién y sin errores', await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('pd-app-suben')); return d?.de === 'user-1' && d.cartas.length > 0 }) && !p.err.length, p.err)
  await p.close()
}
await Promise.all([
  (async () => {
    const p = await abrir('/')
    await p.waitForSelector('.hoy-rejilla')
    const m = await p.evaluate(() => ({ t: document.querySelector('.app-titulo-mini')?.textContent, suben: document.querySelectorAll('.app-suben img').length, campana: !!document.querySelector('.app-barra-boton[href="/avisos"]'), col: getComputedStyle(document.querySelector('.hoy-rejilla')).display }))
    ck('Inicio: «Hola, …», las que suben, la campana y lo de hoy en lista', /^Hola, \S/.test(m.t) && m.suben > 0 && m.campana && m.col === 'block' && !p.err.length, JSON.stringify([m, p.err]))
    // De otra persona, no se enseña.
    await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('pd-app-suben')); d.de = 'otra'; localStorage.setItem('pd-app-suben-otra', JSON.stringify(d)) })
    await p.close()
  })(),
  (async () => {
    const p = await abrir('/cartas?set=sv08')
    const m = () => p.evaluate(() => { const v = (s) => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().height > 2 }; return { n: document.querySelector('.bm-cab-titulo').dataset.nombre, lupa: v('.app-lupa-set'), campo: v('#mcAlbumBuscar'), menu: v('.nav-inner > #mcAlbumMenu > summary') } })
    const a = await m()
    ck('una expansión: su nombre, la lupa y los tres puntos en la barra', a.n && a.n !== 'Colección' && a.lupa && a.menu && !a.campo && !p.err.length, JSON.stringify([a, p.err]))
    await p.click('.app-lupa-set'); await p.waitForTimeout(300)
    ck('la lupa saca el buscador con el cursor dentro', (await m()).campo && await p.evaluate(() => document.activeElement?.id === 'mcAlbumBuscar'))
    await p.click('#mcAlbumMenu > summary'); await p.waitForTimeout(300)
    ck('en los tres puntos: apilar, la vista y seleccionar', await p.evaluate(() => ['mcVistaVariantes', 'mcAlbumVista', 'mcMarcarAbrir'].every((i) => document.getElementById(i).getBoundingClientRect().height > 30)))
    await p.click('#mcMarcarAbrir'); await p.waitForTimeout(600)
    ck('…y «Seleccionar» sigue funcionando y cierra el menú', await p.evaluate(() => document.getElementById('mcMarcarAbrir').getAttribute('aria-pressed') === 'true' && !document.getElementById('mcAlbumMenu').open))
    await p.close()
  })(),
  (async () => {
    const p = await abrir('/mi-coleccion?ver=albumes')
    const m = await p.evaluate(() => ({ crear: document.querySelector('.app-crear')?.getAttribute('aria-label'), t: [...document.querySelectorAll('#mcCartasPestanas .seg-txt')].filter((x) => x.getBoundingClientRect().width > 10).length }))
    ck('álbumes: «Nuevo álbum» en el botón redondo y las cuatro partes con su nombre', /Nuevo álbum/.test(m.crear) && m.t === 4 && !p.err.length, JSON.stringify([m, p.err]))
    await p.click('.app-crear'); await p.waitForTimeout(700)
    ck('…y lo abre', await p.evaluate(() => !!document.querySelector('dialog[open]')))
    await p.close()
  })(),
  (async () => {
    const p = await abrir('/perfil')
    const m = await p.evaluate(() => ({ arriba: Math.round(document.getElementById('heroBanner').getBoundingClientRect().top), ajustes: !!document.querySelector('.app-barra-boton[href="/ajustes"]'), lapiz: document.getElementById('btnEditBanner').getBoundingClientRect().height }))
    ck('tu perfil: el banner desde arriba, Ajustes en la barra y sin botones encima', m.arriba <= 0 && m.arriba > -12 && m.ajustes && m.lapiz === 0 && !p.err.length, JSON.stringify([m, p.err]))
    await p.click('#btnEditProfile'); await p.waitForTimeout(700)
    ck('…la foto y el banner se cambian en Editar', await p.evaluate(() => document.querySelectorAll('.app-editar-fotos button').length === 2))
    await p.close()
  })(),
])
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
