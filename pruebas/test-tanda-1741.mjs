// Tanda 1741 — la app en las tiendas: apagado no deja NADA; encendido, cada uno a su tienda. La pantalla va
// con los avisos encendidos al vuelo (dos enlaces de mentira), sin tocar el repo.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { readFileSync, readdirSync } from 'node:fs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', BASE = process.env.PD_BASE || 'http://localhost:8892', FOTOS = process.env.PD_FOTOS
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra !== '' && !ok ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const leer = (f) => readFileSync(`${RAIZ}/${f}`, 'utf8')
const { conTiendas, sinTiendas, PAGINAS, VERSION, SIN_AVISO } = await import(`${RAIZ}/generar-tiendas.mjs`)
const { enlacesValidos, enlaceAbrir } = await import(`${RAIZ}/js/tiendas-app.js`)
const { cerradaOtraVez } = await import(`${RAIZ}/js/tira-app.js`)
const V = { ios: 'https://apps.apple.com/es/app/pokedoc/id1234567890', android: 'https://play.google.com/store/apps/details?id=es.pokedoc.app' }

console.log('── 1. El interruptor ──')
const paginas = PAGINAS()
check('cada página lleva lo que sale del generador', paginas.every((f) => leer(f) === conTiendas(leer(f), f, VERSION())))
const on = paginas.map((f) => [f, conTiendas(leer(f), f, V)])
check('encender, repetir y apagar dan lo mismo', on.every(([f, h]) => conTiendas(h, f, V) === h && conTiendas(h, f, {}) === conTiendas(leer(f), f, {})))
if (!enlacesValidos(VERSION())) check('apagado: ninguna página dice nada (solo /app, que manda a Inicio)', paginas.every((f) => f === 'app.html' ? /noindex/.test(leer(f)) && /location\.replace\('\/'\)/.test(leer(f)) : leer(f) === sinTiendas(leer(f))))
check('con una sola tienda no se enciende', !enlacesValidos({ ios: V.ios }) && !enlacesValidos({ android: V.android, ios: '' }) && conTiendas(leer('index.html'), 'index.html', { ios: V.ios }) === sinTiendas(leer('index.html')))
check('ni con un enlace que no es de la tienda', !enlacesValidos({ ios: 'https://apps.apple.com/es/app/pokedoc', android: V.android }) && !enlacesValidos({ ios: V.ios, android: 'https://play.google.com/store/apps/details?id=otra' }))
check('encendido: donde se juega o se escribe, ni tira ni aviso de Apple', on.filter(([f]) => SIN_AVISO.includes(f.replace('.html', ''))).every(([, h]) => !/id="tiraApp"|apple-itunes-app/.test(h)))
check('los botones del pie, en todas las que tienen pie', on.filter(([, h]) => h.includes('id="navbar"')).every(([, h]) => h.includes('pie-tiendas') && h.includes('id="navApp"')))
check('SIN_AVISO nombra páginas que existen', SIN_AVISO.every((c) => paginas.includes(`${c}.html`)))

console.log('── 2. Lo que entienden los móviles ──')
check('«Abrir» lleva a la misma página, y sin app a la tienda', enlaceAbrir({ pathname: '/carta/x-1.html', search: '?a=1' }, V.android) === `intent://carta/x-1?a=1#Intent;scheme=es.pokedoc.app;package=es.pokedoc.app;S.browser_fallback_url=${encodeURIComponent(V.android)};end` && enlaceAbrir({ pathname: '/' }, V.android).startsWith('intent://#Intent'))
const app = JSON.parse(leer('app-movil/app.json')).expo
const { RUTAS, default: enlaces } = await import(`${RAIZ}/netlify/functions/enlaces-iphone.mjs`)
check('el iPhone abre las mismas rutas que Android', RUTAS.join() === app.android.intentFilters[0].data.map((d) => `${d.pathPrefix}*`).join())
check('y la app pide los enlaces de pokedoc.es', app.ios.associatedDomains.includes('applinks:pokedoc.es') && app.plugins.includes('./plugins/es-de-la-web'))
const r = await enlaces(null, null, { APNS_TEAM_ID: 'ABCDE12345\n' })
check('lo que lee Apple: JSON con el equipo', r.headers.get('content-type') === 'application/json' && (await r.json()).applinks.details[0].appIDs[0] === 'ABCDE12345.es.pokedoc.app')
check('sin el equipo, un error que no se guarda', (await enlaces(null, null, {})).status === 503)
check('la web dice a Chrome cuál es su app', JSON.parse(leer('manifest.webmanifest')).related_applications[0].id === app.android.package)
check('cerrar cuenta las veces', cerradaOtraVez(null, 5) === '1:5' && cerradaOtraVez('2:9', 7) === '3:7')

console.log('── 3. En pantalla ──')
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const UA = { safari: `${IOS} Version/18.0 Mobile/15E148 Safari/604.1`, insta: `${IOS} Mobile/15E148 Instagram 350.0`, android: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' }
const b = await chromium.launch()
async function abrir(quien, ruta, { antes = {}, app: tiene, v = V, ancho = 1440, oscuro = false, real = false, guardada = false } = {}) {
  const c = await b.newContext({ ...(UA[quien] ? { userAgent: UA[quien], viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true } : { viewport: { width: ancho, height: 860 } }), deviceScaleFactor: FOTOS ? 2 : 1, colorScheme: oscuro ? 'dark' : 'light', serviceWorkers: 'block' })
  const p = await c.newPage(), errores = []
  p.on('pageerror', (e) => errores.push(e.message))
  await c.addInitScript(([a, t, o]) => { try { for (const k in a) if (localStorage.getItem(k) === null) localStorage.setItem(k, a[k]); if (o) localStorage.setItem('pokedoc-theme', 'dark') } catch {} if (t !== undefined) navigator.getInstalledRelatedApps = async () => (t ? [{ platform: 'play', id: 'es.pokedoc.app' }] : []); window.__cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.sources.some((s) => s.node?.id === 'tiraApp' || s.node?.closest?.('#navbar'))) window.__cls += e.value })).observe({ type: 'layout-shift', buffered: true }) }, [antes, tiene, oscuro])
  if (guardada) await c.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  if (real) await c.route('**/js/supabase.js*', (x) => x.fulfill({ contentType: 'text/javascript', body: leer('js/supabase.js') }))
  await c.route((u) => u.origin === BASE, async (x) => {
    if (x.request().resourceType() !== 'document') return x.fallback()
    const res = await x.fetch(), h = await res.text(), n = new URL(x.request().url()).pathname
    const f = n === '/' ? 'index' : n.split('/')[1].replace('.html', '')
    await x.fulfill({ response: res, body: conTiendas(h, `${f}.html`, v) })
  })
  await c.route(/apps\.apple\.com|play\.google\.com/, (x) => x.fulfill({ contentType: 'text/html', body: '<title>tienda</title>' }))
  const ir = async (u) => { await p.goto(BASE + u, { waitUntil: 'load' }); await p.waitForTimeout(real ? 3500 : 900) }
  await ir(ruta)
  return { c, p, ir, errores }
}
const foto = (p, n) => FOTOS && p.screenshot({ path: `${FOTOS}/${n}.png` })
const seVe = (p, s) => p.locator(s).first().isVisible()

{ const { c, p, ir, errores } = await abrir('insta', '/foro')
  check('iPhone en Instagram: la tira, con App Store', await seVe(p, '#tiraApp') && (await p.locator('.tira-app-ir:visible').getAttribute('href')) === V.ios && /el App Store/.test(await p.locator('#tiraApp').innerText()))
  check('  …sin mover nada al llegar', (await p.evaluate(() => window.__cls)) < 0.01, await p.evaluate(() => window.__cls))
  check('  …y sin salirse por los lados', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  check('  …lo que se toca mide 44', await p.evaluate(() => [...document.querySelectorAll('#tiraApp a, #tiraApp button')].filter((e) => e.offsetWidth).every((e) => e.offsetHeight >= 44)))
  await foto(p, 'iphone-tira')
  await p.locator('#tiraAppNo').click()
  await ir('/aprender')
  check('cerrada, no vuelve en la página siguiente', !(await seVe(p, '#tiraApp')))
  await p.evaluate(() => localStorage.setItem('pd-tira-app', `1:${Date.now() - 31 * 864e5}`)); await ir('/aprender')
  check('  …a los 30 días, sí', await seVe(p, '#tiraApp'))
  await p.evaluate(() => localStorage.setItem('pd-tira-app', `3:${Date.now() - 400 * 864e5}`)); await ir('/aprender')
  check('  …y a la tercera, nunca más', !(await seVe(p, '#tiraApp')))
  check('  sin errores', !errores.length, errores.join()); await c.close() }
{ const { c, p } = await abrir('safari', '/foro?a=1,2')
  check('iPhone en Safari: el aviso de Apple y no el nuestro', !(await seVe(p, '#tiraApp')) && (await p.locator('meta[name="apple-itunes-app"]').getAttribute('content')) === `app-id=1234567890, app-argument=${BASE}/foro?a=1%2C2`)
  await c.close() }
{ const { c, p, errores } = await abrir('android', '/carta?id=sv08-238', { app: false, real: Boolean(FOTOS) })
  check('Android: la tira, con Google Play', /Google Play/.test(await p.locator('#tiraApp').innerText()) && (await p.locator('.tira-app-ir:visible').getAttribute('href')) === V.android)
  const arriba = () => p.evaluate(() => { const f = document.querySelector('.carta-flotantes button'); return f && f.offsetWidth ? f.getBoundingClientRect().top - Math.max(0, document.querySelector('#tiraApp').getBoundingClientRect().bottom) : null })
  const a = await arriba()
  if (FOTOS) check('  …y volver y compartir de la carta quedan debajo', a !== null && a >= 0, a)
  await foto(p, 'android-carta')
  await p.evaluate(() => scrollTo(0, 300)); await p.waitForTimeout(300)
  check('  …al bajar, vuelven a su sitio', (await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--tira').trim())) === '0px')
  check('  sin errores', !errores.length, errores.join()); await c.close() }
{ const { c, p, ir } = await abrir('android', '/foro', { app: true, oscuro: true })
  check('Android con la app: «Abrir» en la misma página', /Ábrela en la app/.test(await p.locator('#tiraApp').innerText()) && (await p.locator('.tira-app-ir:visible').getAttribute('href')).startsWith('intent://foro#Intent'))
  await foto(p, 'android-abrir')
  await ir('/quien-es'); check('jugando a un reto no sale', !(await p.locator('#tiraApp').count()))
  await c.close() }
{ const { c, p, ir, errores } = await abrir('pc', '/foro', { real: Boolean(FOTOS) })
  check('PC: el botón «App», sin tira ni tarjeta a la primera', await seVe(p, '#navApp') && !(await seVe(p, '#tiraApp')) && !(await p.locator('.app-esquina').count()))
  await ir('/')
  check('  …en la segunda página, la tarjeta', await seVe(p, '.app-esquina'))
  await foto(p, 'pc-tarjeta')
  await p.locator('.app-esquina button').click()
  await p.locator('#navApp').click(); await p.waitForTimeout(400)
  const caja = await p.locator('#navAppPop').boundingBox()
  check('  …y el botón abre el QR con las dos tiendas, dentro de la pantalla', (await p.locator('#navAppPop svg[role="img"]').count()) === 1 && (await p.locator('#navAppPop a').evaluateAll((l) => l.map((x) => x.href).join())) === `${V.ios},${V.android}` && caja.x >= 0 && caja.x + caja.width <= 1440, JSON.stringify(caja))
  await foto(p, 'pc-boton')
  await p.keyboard.press('Escape'); check('  …Escape lo cierra', !(await seVe(p, '#navAppPop')))
  await p.locator('.pie-tiendas').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await foto(p, 'pc-pie')
  await ir('/aprender'); check('  …la tarjeta no vuelve', !(await p.locator('.app-esquina').count()))
  check('  sin errores', !errores.length, errores.join()); await c.close() }
for (const ancho of [920, 1100, 1240, 1300, 1399]) {
  const { c, p } = await abrir('pc', '/foro', { ancho })
  check(`la barra de arriba cabe a ${ancho}`, await p.evaluate(() => { const n = document.querySelector('.nav-inner').getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.nav-inner > *, .nav-right > *')].filter((e) => e.offsetWidth).every((e) => e.getBoundingClientRect().right <= n.right + 1) }))
  await foto(p, `barra-${ancho}`); await c.close() }
{ const { c, p, ir, errores } = await abrir('safari', '/foro', { guardada: true })
  check('la web guardada en el iPhone: una tarjeta con su tienda, sin tira', (await p.locator('.app-real a').getAttribute('href')) === V.ios && !(await seVe(p, '#tiraApp')))
  check('  …que no tapa la burbuja ni se sale', await p.evaluate(() => { const r = document.querySelector('.app-real').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= document.querySelector('.bm-burbuja').getBoundingClientRect().top && document.querySelector('.app-real a').getBoundingClientRect().right <= r.right }))
  await foto(p, 'guardada')
  await ir('/aprender'); check('  …una vez', !(await p.locator('.app-real').count()) && !errores.length, errores.join()); await c.close() }
{ const { c, p } = await abrir('android', '/ajustes?ver=instalar')
  check('Ajustes › Instalar: las dos tiendas en vez de guardar la web', (await p.locator('main .tienda-app:visible').count()) === 2 && !/menú ⋮/.test(await p.locator('main').innerText()))
  await foto(p, 'ajustes'); await c.close() }
{ const { c, p, ir } = await abrir('android', '/app')
  check('/app en un Android: a Google Play', p.url() === V.android, p.url())
  await ir('/app'); check('  …y si vuelve, la página con sus botones', (await p.locator('#appDescarga .tienda-app').count()) === 2 && p.url().endsWith('/app'), p.url())
  check('  …sin salirse por los lados', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await foto(p, 'movil-app'); await c.close() }
{ const { c, p } = await abrir('insta', '/app'); check('  …en un iPhone: a la App Store', p.url() === V.ios, p.url()); await c.close() }
{ const { c, p } = await abrir('pc', '/app'); check('  …en el PC: el QR y los botones', await seVe(p, '.ap-qr svg') && (await p.locator('#appDescarga .tienda-app').count()) === 2); await foto(p, 'pc-app'); await c.close() }
{ const { c, p } = await abrir('pc', '/app', { v: {} }); check('apagado, /app lleva a Inicio', new URL(p.url()).pathname === '/', p.url()); await c.close() }
{ const { c, p } = await abrir('android', '/', { v: {} }); check('apagado, no sale nada', !(await p.locator('#tiraApp, #navApp, .tienda-app').count())); await c.close() }
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTODO BIEN'); process.exit(fails ? 1 : 0)
