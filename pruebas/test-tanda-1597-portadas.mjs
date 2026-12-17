// Tanda 1597 (portadas) — los posts de Instagram sin portada: a la función le llega
// a menudo la página de entrar, sin og:image. Entonces prueba la página de INSERTAR
// el post (/embed/captioned/), que sí trae la foto. Y en tu perfil, un post sin
// portada lleva «Poner portada» para elegirla a mano, como al colgarlo.
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── 1. Lo puro ──')
const p = await import(`${RAIZ}/js/portada-post.js`)
check('la página de insertar de un post, un reel o con el usuario delante', p.embedDeInstagram('https://www.instagram.com/p/DSa1b2C3d4e/?igsh=abc') === 'https://www.instagram.com/p/DSa1b2C3d4e/embed/captioned/' && p.embedDeInstagram('https://instagram.com/pingucollects/reel/XyZ_12/') === 'https://www.instagram.com/reel/XyZ_12/embed/captioned/' && p.embedDeInstagram('https://www.instagram.com/reels/Ab1/') === 'https://www.instagram.com/reel/Ab1/embed/captioned/')
check('  …y de un perfil o de otra web, ninguna', p.embedDeInstagram('https://www.instagram.com/pingucollects/') === null && p.embedDeInstagram('https://evil.com/p/abc/') === null)
check('la foto: la <img class="EmbeddedMediaImage">', p.imagenDeEmbed('<img alt="x" class="EmbeddedMediaImage" src="https://scontent-mad1-1.cdninstagram.com/v/a.jpg?x=1&amp;y=2">') === 'https://scontent-mad1-1.cdninstagram.com/v/a.jpg?x=1&y=2')
check('  …o el display_url de sus datos, escapado', p.imagenDeEmbed('{"display_url":"https:\\/\\/scontent.cdninstagram.com\\/v\\/b.jpg?x=1\\u0026y=2"}') === 'https://scontent.cdninstagram.com/v/b.jpg?x=1&y=2', p.imagenDeEmbed('{"display_url":"https:\\/\\/scontent.cdninstagram.com\\/v\\/b.jpg?x=1\\u0026y=2"}'))

console.log('── 2. La función ──')
const f = await import(`${RAIZ}/netlify/functions/portada-post.mjs`)
const PNG = new Uint8Array([137, 80, 78, 71, 1, 2, 3])
const pedidas = []
const pedir = async (url, o = {}) => {
  pedidas.push([url, o.headers?.['user-agent'] || ''])
  if (url.includes('/embed/captioned/')) return new Response('<div><img class="EmbeddedMediaImage" src="https://scontent.cdninstagram.com/v/embed.jpg?a=1&amp;b=2"></div>', { headers: { 'content-type': 'text/html' } })
  if (url.startsWith('https://www.instagram.com/')) return new Response('<html><head><title>Instagram</title><meta property="og:title" content="Entrar"></head></html>', { headers: { 'content-type': 'text/html' } })
  if (url.startsWith('https://x.com/')) return new Response('<html></html>', { headers: { 'content-type': 'text/html' } })
  return new Response(PNG, { headers: { 'content-type': 'image/jpeg' } })
}
const ig = await f.portadaDePost('https://www.instagram.com/p/DSabc123/', { pedir })
check('Instagram sin vista previa: prueba la página de insertar y baja su foto', ig.bytes?.length === PNG.length && pedidas[1][0] === 'https://www.instagram.com/p/DSabc123/embed/captioned/' && /Mozilla/.test(pedidas[1][1]) && pedidas[2][0] === 'https://scontent.cdninstagram.com/v/embed.jpg?a=1&b=2', JSON.stringify(pedidas))
pedidas.length = 0
const x = await f.portadaDePost('https://x.com/pingu/status/1', { pedir })
check('X sin vista previa: no hay página de insertar, se queda sin portada', x.estado === 404 && pedidas.length === 1, JSON.stringify(pedidas))

console.log('── 3. «Poner portada» en tu perfil ──')
const b = await chromium.launch()
const CREADOR = `window.__FAKE_PERFILES__ = (window.__FAKE_PERFILES__ || []).map((p) => p.id === 'user-2' ? { ...p, is_creator: true, instagram: 'misty' } : p);
  window.__FAKE_FILAS__ = Object.assign(window.__FAKE_FILAS__ || {}, { creador_posts: [
    { id: 'post-1', user_id: 'user-2', enlace: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', titulo: 'Abro una caja', portada: null, publicado_el: '2026-12-10', created_at: '2026-12-10T10:00:00Z' },
    { id: 'post-2', user_id: 'user-2', enlace: 'https://www.instagram.com/p/DSabc123/', titulo: 'Tinder de cartas Pokémon', portada: null, publicado_el: '2026-12-09', created_at: '2026-12-09T10:00:00Z' },
  ] });`
for (const movil of [true, false]) {
  const ctx = await contexto(b, movil, 'user-2', CREADOR)
  // La red no da portada (lo que pasaba con Instagram).
  await ctx.route(/\/\.netlify\/functions\/portada-post/, (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"Esa red no da portada para este post."}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/perfil.html?ver=conpokedoc`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  const d = movil ? 'móvil' : 'PC'
  const r = await page.evaluate(() => ({
    ig: !!document.querySelector('.cpk-fila[data-post="post-2"] .cpk-poner'),
    yt: !!document.querySelector('.cpk-fila[data-post="post-1"] .cpk-poner'),
  }))
  check(`${d}: el de Instagram sin portada lleva «Poner portada»; el de YouTube, no (tiene su miniatura)`, r.ig && !r.yt, JSON.stringify(r))
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
  await page.setInputFiles('.cpk-fila[data-post="post-2"] [data-cpk-portada]', { name: 'portada.png', mimeType: 'image/png', buffer: png })
  await page.waitForTimeout(2500)
  const fila = await page.evaluate(() => ({ db: window.__TABLAS__.creador_posts.find((p) => p.id === 'post-2')?.portada || '', img: document.querySelector('.cpk-fila[data-post="post-2"] .cpk-portada img')?.getAttribute('src') || '', boton: !!document.querySelector('.cpk-fila[data-post="post-2"] .cpk-poner') }))
  check(`${d}: elegir una imagen la guarda como su portada y la enseña, sin el botón`, /creadores\/user-2\//.test(fila.db) && fila.img === fila.db && !fila.boton, JSON.stringify(fila))
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check(`${d}: sin desbordar`, sobra <= 0, sobra)
  check(`${d}: sin errores`, !errores.length, errores.join(' | '))
  await page.screenshot({ path: `/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/compartir/poner-${movil ? 'movil' : 'pc'}.png` })
  await ctx.close()
}
// Y otra persona no lo ve.
{
  const ctx = await contexto(b, true, 'user-1', CREADOR)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/usuario/misty#conpokedoc`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  check('en el perfil de otra persona no sale «Poner portada»', (await page.locator('.cpk-poner').count()) === 0)
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
