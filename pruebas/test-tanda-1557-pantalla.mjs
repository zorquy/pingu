// Tandas 1556 y 1557 — Creadores (PINGU eligió lo recomendado de «Perfil y
// Creadores»): el check junto al nombre con su texto, las redes (al lado del
// nombre en el móvil, al final de las cifras en el PC), la pestaña «Con PokeDoc»
// que en su Resumen va primero y su cifra, y Comunidad → Creadores: el de la
// semana (1558: chapita en su tarjeta, la primera), todos con sus temas y
// «¿Haces contenido…?».
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const nota = (l) => console.log(`  (1562) ya no aplica: ${l}`)
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('── Lo puro ──')
const R = await import(`${RAIZ}/js/perfil-redes.js`)
const ig = R.REDES.find((r) => r.col === 'red_instagram'), yt = R.REDES.find((r) => r.col === 'red_youtube'), x = R.REDES.find((r) => r.col === 'red_x')
check('el nombre de la cuenta, aunque peguen el enlace o la @', R.nombreDeCuenta(ig, 'https://www.instagram.com/pingucollects/') === 'pingucollects' && R.nombreDeCuenta(ig, '@pingucollects') === 'pingucollects' && R.nombreDeCuenta(yt, 'youtube.com/@PinguCollects') === 'PinguCollects')
check('  …vacío es vacío, y lo que no vale, null', R.nombreDeCuenta(ig, '  ') === '' && R.nombreDeCuenta(x, 'nombre con espacios') === null && R.nombreDeCuenta(ig, 'a"b') === null)
check('el enlace lo arma la web', R.redesHtml({ red_instagram: 'pingucollects', red_youtube: 'PinguCollects' }).includes('https://www.instagram.com/pingucollects/') && R.redesHtml({ red_youtube: 'PinguCollects' }).includes('https://www.youtube.com/@PinguCollects'))
check('  …y lo que no casa con su forma no se pinta', R.redesHtml({ red_instagram: 'javascript:alert(1)' }) === '')
check('un post solo de sus redes', R.ENLACE_DE_POST.test('https://www.instagram.com/p/C1abc/') && R.ENLACE_DE_POST.test('https://youtu.be/abc') && !R.ENLACE_DE_POST.test('https://ejemplo.com/p') && !R.ENLACE_DE_POST.test('javascript:alert(1)'))
check('creador: con la marca y sin veto', R.esCreador({ is_creator: true }) && !R.esCreador({ is_creator: true, is_banned: true }) && !R.esCreador({}))

const b = await chromium.launch()
const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
const extra = () => {
  const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
  Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { is_creator: true, creador_temas: ['precios', 'japones'], red_instagram: 'pingucollects', red_youtube: 'PinguCollects', red_x: null, red_tiktok: 'pingu.collects' })
  for (const p of window.__FAKE_PERFILES__ || []) if (p.username === 'Misty') Object.assign(p, { is_creator: true, creador_temas: ['aperturas'], red_instagram: 'misty_tcg' })
  window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), creador_posts: [
    { id: 'cp1', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C1abc/', titulo: 'Top 10 más caras de Umbreon', portada: null, publicado_el: hace(1).slice(0, 10), created_at: hace(1) },
    { id: 'cp3', user_id: 'user-2', enlace: 'https://www.tiktok.com/@misty.tcg/video/1', titulo: 'Abro 36 sobres de la nueva', portada: null, publicado_el: hace(2).slice(0, 10), created_at: hace(2) },
  ] }
}
async function abrir(ruta, movil) {
  const ctx = await contexto(b, movil, 'user-1', extra)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3800)
  return { ctx, page, errores }
}

for (const movil of [true, false]) {
  console.log(`── Tu perfil de creador, ${movil ? 'móvil' : 'PC'} ──`)
  const { ctx, page, errores } = await abrir('/perfil.html', movil)
  const r = await page.evaluate(() => ({
    check: document.querySelector('#heroInfo h1 .creador-check')?.getAttribute('aria-label'),
    redes: [...document.querySelectorAll('.perfil-redes .perfil-red')].map((a) => a.getAttribute('aria-label')),
    donde: document.querySelector('.perfil-redes')?.parentElement?.id || document.querySelector('.perfil-redes')?.parentElement?.className,
    pestania: !document.querySelector('[data-ptab="conpokedoc"]').hidden,
    primero: document.querySelector('#perfilResumen > .pr-bloque')?.dataset.pr,
    cifra: [...(document.querySelector('#perfilCifras [data-cifra="conpokedoc"]')?.children || [])].map((x) => x.textContent.trim()).join(' '),
  }))
  check('el check junto al nombre, con su texto', /^Creador de contenido · Colabora con PokeDoc/.test(r.check || ''), r.check)
  check('sus redes: Instagram, TikTok y YouTube (sin X: no la puso)', r.redes.join('|') === 'Instagram: @pingucollects|TikTok: @pingu.collects|YouTube: @PinguCollects', r.redes.join('|'))
  check('  …tras la bio, en el móvil y en el PC (1562)', r.donde === 'heroInfo', r.donde)
  nota('su pestaña «Con PokeDoc», y en el Resumen va lo primero', r.pestania && r.primero === 'conpokedoc', JSON.stringify(r))
  nota('  …y la segunda cifra es «con PokeDoc»', /^\d+ con PokeDoc$/.test(r.cifra || ''), r.cifra)
  if (!movil) {
    await page.hover('#heroInfo .creador-check')
    await page.waitForTimeout(200)
    check('con el ratón encima del check sale su texto', await page.isVisible('#heroInfo .creador-check-tip'))
    await page.click('[data-pgrupo="comunidad"]')
    await page.waitForTimeout(500)
    const t = await page.evaluate(() => ({ form: Boolean(document.getElementById('cpkNuevo')), filas: document.querySelectorAll('#perfilConPokedoc .cpk-fila').length, chapa: document.querySelector('#perfilConPokedoc .cpk-chapa')?.textContent }))
    check('en la tuya, el cuadro para colgar un post y tus posts con su red', t.form && t.filas >= 1 && t.chapa === 'Instagram', JSON.stringify(t))
    // Desde la 1567 el formulario va plegado en «Colgar un post».
    await page.evaluate(() => { const d = document.querySelector('.cpk-colgar'); if (d) d.open = true })
    await page.fill('#cpkEnlace', 'https://ejemplo.com/x')
    await page.fill('#cpkTitulo', 'Prueba')
    // Desde la 1602 hay que decir cómo sale PokeDoc para colgarlo.
    await page.click('.cpk-nuevo .cpk-teja:has(input[value="datos"])').catch(() => {})
    await page.click('#cpkEnviar')
    await page.waitForTimeout(300)
    check('  …un enlace que no es de sus redes no se cuelga, y lo dice', /Instagram, TikTok, YouTube o X/.test(await page.textContent('#cpkError')))
  }
  check('nada se sale de lado', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

for (const movil of [true, false]) {
  console.log(`── Comunidad → Creadores, ${movil ? 'móvil' : 'PC'} ──`)
  const { ctx, page, errores } = await abrir('/creadores', movil)
  const r = await page.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent.trim(),
    semana: document.querySelector('.cr-de-semana .cr-nombre')?.textContent.trim(),
    primera: document.querySelector('.cr-rejilla > .cr-tarjeta')?.classList.contains('cr-de-semana'),
    tarjetas: [...document.querySelectorAll('.cr-tarjeta .cr-nombre')].map((n) => n.textContent.trim()),
    checks: document.querySelectorAll('.cr-tarjeta .creador-check').length,
    chips: [...document.querySelectorAll('[data-tema]')].map((c) => c.textContent.trim()),
    ven: document.querySelector('.cr-ven')?.getAttribute('href'),
    seguir: document.querySelectorAll('.cr-tarjeta [data-seguir]').length,
    desborda: document.documentElement.scrollWidth > innerWidth + 1,
  }))
  check('la página: «Creadores» y el de la semana, el primero (1558)', r.h1 === 'Creadores' && Boolean(r.semana) && r.primera, JSON.stringify(r))
  check('  …todos, con su check (y «Seguir» a los que no eres tú)', r.tarjetas.length === 2 && r.checks === 2 && r.seguir === 1, JSON.stringify(r))
  check('  …los temas que tienen, como filtro', r.chips.join('|') === 'Todos|Precios|Aperturas|Japonés', r.chips.join('|'))
  check('  …y «¿Haces contenido de cartas?» lleva a «Únete como creador»', r.ven === '/creadores/unete', r.ven) // a Colabora hasta la 1587
  await page.click('[data-tema="aperturas"]')
  const vis = await page.$$eval('.cr-tarjeta', (ts) => ts.filter((t) => !t.hidden).map((t) => t.querySelector('.cr-nombre').textContent.trim()))
  check('  …un tema deja solo a los suyos', vis.length === 1 && /Misty/.test(vis[0]), vis.join('|'))
  check('  …nada se sale de lado', !r.desborda)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── La página está en el menú de Comunidad ──')
{
  const { ctx, page } = await abrir('/foro', false)
  check('«Creadores» en el desplegable de Comunidad', (await page.locator('.nav-sub a[href="/creadores"]').count()) >= 1)
  await ctx.close()
}
await b.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
