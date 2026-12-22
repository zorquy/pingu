// La app entera (el marco y sus pantallas) con un móvil fingido: el plugin PokeDoc, los
// avisos del móvil y la cámara. Lo usan las pruebas 1635 y 1636.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'
import { devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
export { chromium, BASE }
export async function abrirApp(b, { quien = 'none', so = 'android', previo = null, dsf = 1, prepara = false } = {}) {
  const d = devices[so === 'ios' ? 'iPhone 13' : 'Pixel 7']
  const ctx = await b.newContext({ ...d, viewport: { width: 412, height: 892 }, deviceScaleFactor: dsf, userAgent: d.userAgent + ' PokeDocApp/1.0', locale: 'es-ES', timezoneId: 'Europe/Madrid', colorScheme: 'dark', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, quien)
  if (quien !== 'none') await ctx.addInitScript(() => localStorage.setItem('pd-app-entrada', '1'))
  if (previo) await ctx.addInitScript(previo)
  await ctx.addInitScript((so) => {
    localStorage.setItem('pd-cookies', 'ok')
    navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d'); setInterval(() => { g.fillStyle = '#4a6a86'; g.fillRect(0, 0, 1080, 1920) }, 50); return c.captureStream(20) }
    if (window !== window.top) return
    const ok = () => Promise.resolve({})
    const A = (window.__A__ = { oy: {}, icono: 'pokedoc', pedidas: [], deja: true, avisos: [], permiso: 'prompt', widgets: null, lineas: [], codigo: null, min: 0, navegador: null })
    const oir = (n, f) => { (A.oy[n] ||= []).push(f); return ok() }
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => so, Plugins: {
      App: { addListener: oir, getLaunchUrl: ok, minimizeApp: () => { A.min++; return ok() } }, SplashScreen: { hide: ok }, Haptics: { impact: ok, notification: ok }, Browser: { open: (o) => { A.navegador = o.url; return ok() }, close: ok },
      PokeDoc: { gestoDeVolver: ok, addListener: oir, margenes: () => Promise.resolve({ top: 32, right: 0, bottom: 24, left: 0 }), icono: async () => ({ nombre: A.icono }), ponerIcono: async ({ nombre }) => { A.icono = nombre }, puedeAutenticar: async () => ({ puede: true }), autenticar: async ({ titulo }) => { A.pedidas.push(titulo); if (!A.deja) throw new Error('no') }, compartida: async () => ({ imagen: A.foto }), leerTexto: async () => ({ lineas: A.lineas }), leerCodigo: async () => (A.codigo ? { texto: A.codigo } : {}), ponerWidgets: async (d) => { A.widgets = d } },
      LocalNotifications: { addListener: oir, checkPermissions: async () => ({ display: A.permiso }), requestPermissions: async () => { A.permiso = A.niega ? 'denied' : 'granted'; return { display: A.permiso } }, getPending: async () => ({ notifications: A.avisos.map(({ id }) => ({ id })) }), cancel: async ({ notifications }) => { A.avisos = A.avisos.filter((x) => !notifications.some((n) => n.id === x.id)) }, schedule: async ({ notifications }) => { A.avisos.push(...notifications) } },
    } }
  }, so)
  await ctx.route(/\/\.netlify\/functions\/|api\.tcgdex\.net/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|images\.scrydex\.com|pokemontcg\.io|digitaloceanspaces/, (r) => r.fulfill({ path: new URL('../../../home/user/pingu/assets/app/entrada/sv035-199.webp', import.meta.url).pathname, contentType: 'image/webp' }).catch(() => r.abort()))
  const p = await ctx.newPage()
  p.err = []
  p.on('pageerror', (e) => { if (!/ViewTransition|Transition was/.test(String(e))) p.err.push(String(e.stack || e).slice(0, 300)) })
  await p.goto(`${BASE}/assets/app/marco.html`, { waitUntil: 'domcontentloaded' })
  // Las quince partes que el marco prepara por detrás (1643) no las quiere cada prueba: cargan la máquina.
  if (!prepara) { await p.waitForFunction(() => window.PokeDocMarco); await p.evaluate(() => { PokeDocMarco.preparar = PokeDocMarco.prepararPartes = async () => {} }) }
  await p.waitForFunction(() => window.PokeDocMarco?.tarjeta?.lista, null, { timeout: 30000 })
  p.D = (js, arg) => p.evaluate(`((arg) => { const w = PokeDocMarco.tarjeta.f.contentWindow, d = w.document; ${js} })(${JSON.stringify(arg ?? null)})`)
  p.ir = async (u, ms = 1800) => { await p.evaluate((u) => PokeDocMarco.abrir(u), u); await p.waitForTimeout(300); await p.waitForFunction(() => PokeDocMarco.tarjeta.lista); await p.waitForTimeout(ms) }
  p.espera = (js, ms = 12000) => p.waitForFunction(`(() => { const w = PokeDocMarco.tarjeta?.f.contentWindow, d = w?.document; return d && (${js}) })()`, null, { timeout: ms })
  p.toca = (sel) => p.D('d.querySelector(arg).click()', sel)
  return p
}
