// Tanda 1630 — La cabecera de la app dice DÓNDE estás (la parte que marca la burbuja, no la
// pestaña), sin repetirlo debajo; el botón de Retos con sus dos líneas dentro; y el de
// «Añadir a mi colección» sin el velo de la barra encima.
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

const { repiteElTitulo } = await import('/home/user/pingu/js/app-nativa.js')
check('«El foro» repite «Foro», y «Noticias de Pokémon TCG», «Noticias»', repiteElTitulo('El foro', 'Foro') && repiteElTitulo('Noticias de Pokémon TCG', 'Noticias'))
check('«Tiendas de cartas» no es «Eventos», ni nada repite un título vacío', !repiteElTitulo('Tiendas de cartas', 'Eventos') && !repiteElTitulo('', ''))
await Promise.all([['Pixel 7', 'android'], ['iPhone 13', 'ios']].flatMap(([dev, plataforma]) => [
  ...[['/tiendas.html', 'Tiendas'], ['/creadores.html', 'Creadores'], ['/eventos.html', 'Eventos']].map(async ([ruta, nombre]) => {
    const { ctx, page, errores } = await abrir(ruta, { dev, plataforma })
    const m = await page.evaluate(() => ({ mini: document.querySelector('.app-titulo-mini')?.textContent, grande: document.querySelector('.app-titulo')?.textContent, h1: [...document.querySelectorAll('main h1')].filter((h) => h.offsetHeight > 2 && h.offsetWidth > 2).map((h) => h.textContent.trim()) }))
    check(`${plataforma} ${ruta}: «${nombre}», una vez`, m.mini === nombre && m.grande === nombre && !m.h1.some((h) => repiteElTitulo(h, nombre)) && !errores.length, JSON.stringify([m, errores]))
    await ctx.close()
  }),
  (async () => {
    const { ctx, page } = await abrir('/retos.html', { dev, plataforma })
    // Desde la 1645 el botón de «Empezar» es la ficha grande del reto que toca: su nombre y su estado, enteros.
    await page.waitForSelector('.app-siguiente .rt-cuerpo', { timeout: 15000 }).catch(() => {}); const m = await page.evaluate(() => { const b = document.querySelector('.app-siguiente'); if (!b) return null; const r = b.getBoundingClientRect(); return [...b.querySelectorAll('.rt-nombre, .rt-reto-estado')].map((x) => { const y = x.getBoundingClientRect(); return y.top >= r.top + 3 && y.bottom <= r.bottom - 3 }) })
    check(`${plataforma} /retos: las dos líneas caben en la ficha del que toca`, m?.length >= 2 && m.every(Boolean), JSON.stringify(m))
    await ctx.close()
  })(),
]))
{
  const { ctx, page } = await abrir('/carta.html?id=sv01-1')
  const c = await page.evaluate(() => { document.documentElement.classList.add('ficha-movil', 'con-barra-movil'); return getComputedStyle(document.body, '::after').content })
  check('la ficha de una carta no lleva el velo de la barra', c === 'none', c)
  await ctx.close()
}
await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
