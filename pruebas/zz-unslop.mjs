import { chromium, contexto, BASE } from './fixtures-app.mjs'
const OUT = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/unslop'
const PAGINAS = [['inicio', '/'], ['cartas', '/cartas'], ['coleccion', '/mi-coleccion'], ['perfil', '/usuario/pingu'], ['foro', '/foro'], ['aprender', '/aprender'], ['retos', '/retos'], ['torneos', '/torneos'], ['tiendas', '/tiendas'], ['creadores', '/creadores']]
const b = await chromium.launch()
for (const movil of [true, false]) {
  const ctx = await contexto(b, movil, 'user-1')
  for (const [n, ruta] of PAGINAS) {
    const page = await ctx.newPage()
    try {
      await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded', timeout: 15000 })
      await page.waitForTimeout(2500)
      await page.screenshot({ path: `${OUT}/${n}-${movil ? 'm' : 'pc'}.png`, fullPage: true })
    } catch (e) { console.log(n, String(e).slice(0, 100)) }
    await page.close()
  }
  await ctx.close()
}
await b.close()
