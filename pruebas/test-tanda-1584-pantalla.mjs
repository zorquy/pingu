// Tanda 1584 — tres arreglos de PINGU:
//   · el perfil de otra persona, en «Da / Busca», pone los idiomas con su bandera
//     (como el Mercado), no con texto;
//   · desde Creadores, el perfil se abre por «Con PokeDoc», no por «en el foro»;
//   · un post colgado sin portada coge la del propio post (YouTube por su enlace;
//     Instagram, TikTok y X por la función `portada-post`, y se guarda).
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── 1. Lo puro: la portada de un post ──')
{
  const p = await import(`${RAIZ}/js/portada-post.js`)
  check('YouTube: el ID de watch, youtu.be, shorts y live', p.idDeYoutube('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3') === 'dQw4w9WgXcQ' && p.idDeYoutube('https://youtu.be/dQw4w9WgXcQ') === 'dQw4w9WgXcQ' && p.idDeYoutube('https://youtube.com/shorts/abcDEF12345') === 'abcDEF12345' && p.idDeYoutube('https://m.youtube.com/live/abcDEF12345?x=1') === 'abcDEF12345')
  check('  …y su miniatura sin pedir nada', p.portadaDePost('https://youtu.be/dQw4w9WgXcQ', null) === 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg')
  check('  …la portada puesta manda', p.portadaDePost('https://youtu.be/dQw4w9WgXcQ', 'https://x/y.jpg') === 'https://x/y.jpg' && p.portadaDePost('https://www.instagram.com/p/abc/', null) === null)
  const html = `<html><head><meta content="https://scontent-mad1-1.cdninstagram.com/v/t51/foto.jpg?a=1&amp;b=2" property="og:image"><meta name="twitter:image" content="https://pbs.twimg.com/x.jpg"></head></html>`
  check('og:image con los atributos en cualquier orden y las &amp; deshechas', p.imagenDePagina(html) === 'https://scontent-mad1-1.cdninstagram.com/v/t51/foto.jpg?a=1&b=2', p.imagenDePagina(html))
  check('  …y si no hay og:image, twitter:image', p.imagenDePagina('<meta name="twitter:image" content="https://pbs.twimg.com/media/a.jpg">') === 'https://pbs.twimg.com/media/a.jpg')
  check('solo se bajan imágenes de los servidores de cada red', p.imagenPermitida('https://scontent.cdninstagram.com/a.jpg') && p.imagenPermitida('https://p16-sign-va.tiktokcdn.com/a.jpeg') && p.imagenPermitida('https://i.ytimg.com/vi/x/hqdefault.jpg') && !p.imagenPermitida('https://evil.com/a.jpg') && !p.imagenPermitida('http://i.ytimg.com/a.jpg') && !p.imagenPermitida('https://169.254.169.254/'))

  const f = await import(`${RAIZ}/netlify/functions/portada-post.mjs`)
  const PNG = new Uint8Array([137, 80, 78, 71, 1, 2, 3])
  const pedidas = []
  const pedir = async (url, o = {}) => {
    pedidas.push([url, o.headers?.['user-agent'] || ''])
    if (url.startsWith('https://www.instagram.com/')) return new Response(html, { headers: { 'content-type': 'text/html' } })
    if (url.startsWith('https://www.tiktok.com/oembed')) return Response.json({ thumbnail_url: 'https://p16-sign-va.tiktokcdn.com/obj/a.jpeg' })
    if (url.startsWith('https://x.com/')) return new Response('<meta property="og:image" content="https://evil.com/a.jpg">', { headers: { 'content-type': 'text/html' } })
    return new Response(PNG, { headers: { 'content-type': 'image/jpeg' } })
  }
  const ig = await f.portadaDePost('https://www.instagram.com/p/DSabc123/', { pedir })
  check('Instagram: lee la página como el robot de enlaces y baja su og:image', ig.bytes?.length === PNG.length && ig.tipo === 'image/jpeg' && /facebookexternalhit/.test(pedidas[0][1]) && pedidas[1][0].includes('cdninstagram.com'), JSON.stringify(pedidas))
  pedidas.length = 0
  const tt = await f.portadaDePost('https://www.tiktok.com/@pingu/video/7300000000000000000', { pedir })
  check('TikTok: por su oEmbed', tt.bytes?.length === PNG.length && pedidas[0][0].includes('tiktok.com/oembed') && pedidas[1][0].includes('tiktokcdn.com'), JSON.stringify(pedidas))
  const x = await f.portadaDePost('https://x.com/pingu/status/1', { pedir })
  check('una og:image de fuera de la red no se baja', x.estado === 404, JSON.stringify(x))
  const mal = await f.portadaDePost('https://evil.com/p/1', { pedir })
  check('un enlace que no es de un post se rechaza', mal.estado === 400)
}

const b = await chromium.launch()
const CREADOR = `window.__FAKE_PERFILES__ = (window.__FAKE_PERFILES__ || []).map((p) => p.id === 'user-2' ? { ...p, is_creator: true, instagram: 'misty' } : p);
  window.__FAKE_FILAS__ = Object.assign(window.__FAKE_FILAS__ || {}, { creador_posts: [
    { id: 'post-1', user_id: 'user-2', enlace: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', titulo: 'Abro una caja de Corona Astral', portada: null, publicado_el: '2026-12-10', created_at: '2026-12-10T10:00:00Z' },
    { id: 'post-2', user_id: 'user-2', enlace: 'https://www.instagram.com/p/DSabc123/', titulo: 'Las mayores caídas del mercado', portada: null, publicado_el: '2026-12-09', created_at: '2026-12-09T10:00:00Z' },
  ] });`

console.log('── 2. Las banderas en «Da / Busca» del perfil de otra persona ──')
{
  const ctx = await contexto(b, false, 'user-1', `${CREADOR}
    window.__FAKE_COLECCION__ = [
      { id: 'o1', user_id: 'user-2', card_id: 'sv08-1', market: 'WEST', cantidad: 2, cambio: 1, idioma: 'es', estado: 'NM', variante: 'holo' },
      { id: 'o2', user_id: 'user-2', card_id: 'sv08-1', market: 'WEST', cantidad: 1, cambio: 1, idioma: 'en', estado: 'NM', variante: 'holo' },
    ];
    window.__FAKE_DESEOS__ = [{ id: 'w1', user_id: 'user-2', card_id: 'sv08-3', market: 'WEST', idioma: 'ja', prioridad: 1, created_at: '2026-12-01T10:00:00Z' }, { id: 'w2', user_id: 'user-2', card_id: 'sv08-4', market: 'WEST', idioma: null, prioridad: 1, created_at: '2026-12-01T10:00:00Z' }];`)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/usuario.html?id=user-2&ver=cambios`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  const r = await page.evaluate(() => [...document.querySelectorAll('#perfilCambios .pc-carta')].map((c) => ({
    href: c.querySelector('a')?.getAttribute('href') || '',
    banderas: [...c.querySelectorAll('.pc-carta-idiomas .pv-bandera')].map((x) => x.dataset.idioma),
    pintada: c.querySelector('.pv-bandera') ? getComputedStyle(c.querySelector('.pv-bandera')).backgroundImage !== 'none' : null,
    senas: c.querySelector('.pc-carta-senas')?.textContent || '',
  })))
  const da = r.find((x) => x.href.includes('sv08-1') || /Charizard/.test(x.href))
  check('lo que da: las banderas de ES e EN, dibujadas', da && da.banderas.join() === 'es,en' && da.pintada, JSON.stringify(r))
  check('  …y las señas ya no dicen «Español, Inglés»', da && !/Español|Inglés/.test(da.senas) && /Da \d/.test(da.senas), da?.senas)
  const busca = r.find((x) => x.banderas.join() === 'ja')
  check('lo que busca en japonés: su bandera', !!busca, JSON.stringify(r))
  check('  …y lo que busca en cualquier idioma lo sigue diciendo con palabras', r.some((x) => !x.banderas.length && /[Cc]ualquier idioma/.test(x.senas)), JSON.stringify(r))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. Desde Creadores, por «Con PokeDoc» ──')
{
  const fuente = await (await fetch(`${BASE}/js/creadores.js`)).text()
  check('los enlaces de Creadores al perfil piden ?ver=conpokedoc', /ver=conpokedoc/.test(fuente) && !/profileUrl\(p\)\)}#conpokedoc/.test(fuente) && (fuente.match(/aSuContenido\(p\)/g) || []).length >= 3)
  const ctx = await contexto(b, true, 'user-1', CREADOR)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/usuario.html?id=user-2&ver=conpokedoc`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  const v = await page.evaluate(() => ({
    grupo: document.querySelector('[data-pgrupo].active')?.dataset.pgrupo,
    vis: ['ptab-conpokedoc', 'ptab-foro'].map((i) => { const e = document.getElementById(i); return e ? getComputedStyle(e).display !== 'none' : null }),
    portadas: [...document.querySelectorAll('#ptab-conpokedoc .cpk-fila img')].map((i) => i.getAttribute('src')),
  }))
  check('se abre Comunidad con «Con PokeDoc» y no el foro', v.grupo === 'comunidad' && v.vis[0] === true && v.vis[1] !== true, JSON.stringify(v))
  check('el vídeo de YouTube sin portada sale con su miniatura', v.portadas.includes('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'), JSON.stringify(v.portadas))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 4. Tu perfil: colgar sin portada coge la del post, y rellena las que faltan ──')
{
  const ctx = await contexto(b, true, 'user-2', CREADOR)
  const pedidas = []
  await ctx.route(/\/\.netlify\/functions\/portada-post/, (r) => { pedidas.push(new URL(r.request().url()).searchParams.get('url')); return r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }) })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/perfil.html?ver=conpokedoc`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4000)
  const fila2 = await page.evaluate(() => window.__TABLAS__.creador_posts.find((p) => p.id === 'post-2')?.portada || '')
  check('el post de Instagram que no tenía portada la coge al abrir tu perfil', /creadores\/user-2\//.test(fila2) && pedidas.includes('https://www.instagram.com/p/DSabc123/'), `${fila2} · ${pedidas.join()}`)
  check('  …y YouTube no se pide (sale de su enlace)', !pedidas.some((u) => /youtube/.test(u)), pedidas.join())
  const img2 = await page.evaluate(() => document.querySelector('.cpk-fila[data-post="post-2"] img')?.getAttribute('src') || '')
  check('  …y la fila la enseña sin recargar', /creadores\/user-2\//.test(img2), img2)
  await page.evaluate(() => { const d = document.querySelector('.cpk-colgar'); if (d) d.open = true })
  await page.fill('#cpkEnlace', 'https://www.tiktok.com/@pingu/video/7300000000000000001')
  await page.fill('#cpkTitulo', 'Mi Top 5 de Umbreon')
  // Desde la 1602 hay que decir cómo sale PokeDoc para colgarlo.
  await page.click('.cpk-nuevo .cpk-teja:has(input[value="datos"])').catch(() => {})
  await page.click('#cpkEnviar')
  await page.waitForTimeout(2500)
  const nuevo = await page.evaluate(() => window.__TABLAS__.creador_posts.find((p) => p.titulo === 'Mi Top 5 de Umbreon') || null)
  check('colgar uno de TikTok sin portada: se guarda con la del post', nuevo && /creadores\/user-2\//.test(nuevo.portada || ''), JSON.stringify(nuevo))
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
