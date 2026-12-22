import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const OUT = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/app-apk/local'
import fs from 'node:fs'; fs.mkdirSync(OUT, { recursive: true })
const b = await chromium.launch()
for (const [dev, plat] of [['iPhone 13', 'ios'], ['Pixel 7', 'android']]) {
  const d = devices[dev]
  const ctx = await b.newContext({ ...d, userAgent: d.userAgent + ' PokeDocApp/1.0', locale: 'es-ES', colorScheme: 'dark', serviceWorkers: 'block' })
  await ctx.addInitScript((plat) => { try { localStorage.setItem('pd-cookies', 'ok'); localStorage.setItem('pokedoc-theme', 'dark') } catch {}; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, Plugins: { App: { addListener: () => Promise.resolve({}), getLaunchUrl: () => Promise.resolve({}) }, Haptics: { impact: () => Promise.resolve() }, SystemBars: { setStyle: () => Promise.resolve() }, Share: { share: () => Promise.resolve() }, Filesystem: {}, Browser: { open: () => Promise.resolve() } } } }, plat)
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  for (const [n, ruta, y] of (process.env.PAGS ? JSON.parse(process.env.PAGS) : [['foro', '/foro.html', 0]])) {
    const p = await ctx.newPage()
    await p.goto('http://localhost:8892' + ruta, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2200)
    if (y) { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(500) }
    await p.screenshot({ path: `${OUT}/${n}-${plat}.png` })
    await p.close()
  }
  await ctx.close()
}
await b.close()
