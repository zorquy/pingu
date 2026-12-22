// Tanda 1617 — El modo app: dentro de la app (agente «PokeDocApp/» o window.Capacitor),
// la cabecera de cada página pone `en-app` y pide css/app-nativa.css ANTES del primer
// pintado; app-nativa.js pone el título grande de la sección que sube a la barra, vibra
// al cambiar de pestaña y al «pd-exito», y comparte y descarga por la hoja del sistema.
// En el navegador, nada de esto: ni la hoja ni la marca.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const browser = await chromium.launch()
async function abrir(ruta, { dev = 'Pixel 7', plataforma = 'android', app = true } = {}) {
  const d = devices[dev]
  const ctx = await browser.newContext({ ...d, userAgent: app ? d.userAgent + ' PokeDocApp/1.0' : d.userAgent, locale: 'es-ES', colorScheme: 'dark', serviceWorkers: 'block' })
  if (app) await ctx.addInitScript(({ plataforma }) => {
    try { localStorage.setItem('pd-cookies', 'ok') } catch {}
    const oy = {}
    window.__APP__ = { oy, vibra: [], escritos: [], compartidos: [] }
    window.Capacitor = {
      isNativePlatform: () => true, getPlatform: () => plataforma,
      Plugins: {
        App: { addListener: (n, f) => { (oy[n] ||= []).push(f); return Promise.resolve({ remove() {} }) }, getLaunchUrl: () => Promise.resolve({}), minimizeApp: () => Promise.resolve() },
        Browser: { open: () => Promise.resolve(), close: () => Promise.resolve() },
        SystemBars: { setStyle: () => Promise.resolve() },
        Haptics: { impact: (o) => { window.__APP__.vibra.push('impact:' + o.style); return Promise.resolve() }, notification: (o) => { window.__APP__.vibra.push('notif:' + o.type); return Promise.resolve() } },
        Filesystem: { writeFile: (o) => { window.__APP__.escritos.push({ path: o.path, largo: o.data.length, dir: o.directory }); return Promise.resolve({ uri: 'file:///cache/' + o.path }) } },
        Share: { share: (o) => { window.__APP__.compartidos.push(o); return Promise.resolve({}) } },
      },
    }
  }, { plataforma })
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  const pedidos = []
  page.on('pageerror', (e) => { if (!/ViewTransition|Transition was aborted/.test(String(e))) errores.push(String(e).slice(0, 200)) })
  page.on('request', (q) => pedidos.push(q.url()))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2000)
  return { ctx, page, errores, pedidos }
}

for (const [dev, plataforma] of [['Pixel 7', 'android'], ['iPhone 13', 'ios']]) {
  console.log(`— En la app (${plataforma}): una página de lista`)
  const { ctx, page, errores, pedidos } = await abrir('/foro.html', { dev, plataforma })
  const m = await page.evaluate(() => {
    const h = document.documentElement
    const vis = (s) => { const e = document.querySelector(s); return e ? getComputedStyle(e).display !== 'none' : null }
    return { clase: h.classList.contains('en-app'), app: h.dataset.app, hojaEnHead: !!document.head.querySelector('link[href="/css/app-nativa.css"]'), pie: vis('footer.footer'), tema: vis('#navThemeToggle'), logo: vis('.nav-logo'), titulo: document.querySelector('.app-titulo')?.textContent, mini: document.querySelector('.app-titulo-mini')?.textContent, llena: h.classList.contains('app-barra-llena') }
  })
  check('la marca, el sistema y la hoja del modo app, desde la cabecera', m.clase && m.app === plataforma && m.hojaEnHead, JSON.stringify(m))
  check('sin pie, sin botón de tema y sin logo de web', m.pie === false && m.tema === false && m.logo === false, JSON.stringify(m))
  check('título grande «Foro» arriba (1630: la parte en la que estás) y su versión pequeña en la barra (aún sin ver)', m.titulo === 'Foro' && m.mini === 'Foro' && !m.llena, JSON.stringify(m))
  await page.evaluate(() => window.scrollTo(0, 400))
  await page.waitForTimeout(300)
  check('al bajar, la barra se llena: sale el título pequeño', await page.evaluate(() => document.documentElement.classList.contains('app-barra-llena')))
  const op = await page.evaluate(() => getComputedStyle(document.querySelector('.app-titulo-mini')).opacity)
  check('…y se ve', Number(op) > 0.5, op)
  // Vibrar: al tocar una parte de la burbuja y cuando algo sale bien.
  await page.evaluate(() => { const a = document.querySelector('.bm-burbuja-item:not([aria-current="page"])'); a?.addEventListener('click', (e) => e.preventDefault(), { once: true }); a?.click(); window.dispatchEvent(new CustomEvent('pd-exito', { detail: { motivo: 'prueba' } })) })
  const vibra = await page.evaluate(() => window.__APP__.vibra)
  check('vibra al tocar la burbuja y al salir algo bien', vibra.includes('impact:LIGHT') && vibra.includes('notif:SUCCESS'), JSON.stringify(vibra))
  // Compartir una imagen y descargar un fichero: por la hoja del sistema.
  const comp = await page.evaluate(async () => {
    const f = new File([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], 'mi 2026.png', { type: 'image/png' })
    await navigator.share({ title: 'Mi 2026', files: [f] })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['a,b\n1,2'], { type: 'text/csv' }))
    a.download = 'pokedoc-doy.csv'
    a.click()
    await new Promise((r) => setTimeout(r, 400))
    return { escritos: window.__APP__.escritos, compartidos: window.__APP__.compartidos.map((c) => ({ title: c.title, files: c.files })) }
  })
  check('compartir una imagen: se guarda en la caché y sale la hoja del sistema con el fichero', comp.escritos[0]?.path === 'compartir/mi-2026.png' && comp.compartidos[0]?.files?.[0] === 'file:///cache/compartir/mi-2026.png', JSON.stringify(comp))
  check('una descarga (a.click sin meterlo en la página) también va a la hoja', comp.escritos[1]?.path === 'compartir/pokedoc-doy.csv' && comp.compartidos[1]?.files?.[0] === 'file:///cache/compartir/pokedoc-doy.csv', JSON.stringify(comp))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('— En la app: una página de detalle no lleva título grande')
{
  const { ctx, page } = await abrir('/guia.html?slug=detectar-cartas-falsas')
  const det = await page.evaluate(() => ({ detalle: document.documentElement.hasAttribute('data-detalle'), titulo: !!document.querySelector('.app-titulo') }))
  check('detalle sin título grande (lleva su cabecera de volver)', det.detalle && !det.titulo, JSON.stringify(det))
  await ctx.close()
}

console.log('— En el navegador, nada')
{
  const { ctx, page, pedidos } = await abrir('/foro.html', { app: false })
  const n = await page.evaluate(() => ({ clase: document.documentElement.classList.contains('en-app'), titulo: !!document.querySelector('.app-titulo'), pie: getComputedStyle(document.querySelector('footer.footer') || document.body).display }))
  check('ni la hoja del modo app ni la marca ni el título grande', !pedidos.some((u) => u.includes('app-nativa')) && !n.clase && !n.titulo, JSON.stringify(n))
  await ctx.close()
}
await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
