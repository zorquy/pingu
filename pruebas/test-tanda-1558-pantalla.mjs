// Tanda 1558 — Creadores, más sencillo (PINGU eligió la A de la segunda vuelta):
// la cabecera de una línea, una tarjeta por creador (banner fino, foto, nombre
// con check, frase, temas, redes y «N guías · N posts ›» a su «Con PokeDoc»),
// el de la semana con su chapita y el primero, sin «Lo último» ni portadas.
// Y las NOTICIAS no cuentan como suyas: ni aquí ni en «Con PokeDoc».
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()
const extra = () => {
  const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
  Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { is_creator: true, creador_temas: ['precios'], red_instagram: 'pingucollects', bio: 'Coleccionista. Hago vídeos de cartas.' })
  for (const p of window.__FAKE_PERFILES__ || []) if (p.username === 'Misty') Object.assign(p, { is_creator: true, creador_temas: ['aperturas'], red_instagram: 'misty_tcg' })
  window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), creador_posts: [
    { id: 'cp1', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C1abc/', titulo: 'Top 10 más caras de Umbreon', portada: null, publicado_el: hace(1).slice(0, 10), created_at: hace(1) },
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

console.log('── «Con PokeDoc» en tu perfil: sin noticias ──')
let mias = 0
{
  const { ctx, page, errores } = await abrir('/perfil.html#conpokedoc', false)
  await page.click('[data-pgrupo="comunidad"]').catch(() => {})
  await page.waitForTimeout(600)
  const t = await page.evaluate(() => ({ tipos: [...document.querySelectorAll('#perfilConPokedoc .cpk-fila')].map((f) => f.dataset.tipo), noticias: (window.__FAKE_NOTICIAS__ || []).filter((n) => n.author_id === 'user-1').length }))
  mias = t.tipos.length
  check('las noticias que firmas no salen como tuyas', t.noticias > 0 && !t.tipos.includes('noticia'), JSON.stringify(t))
  check('  …y sí tus posts (las guías del doble no llevan «approved»)', t.tipos.includes('post'), t.tipos.join(','))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

for (const movil of [true, false]) {
  console.log(`── Creadores, ${movil ? 'móvil' : 'PC'} ──`)
  const { ctx, page, errores } = await abrir('/creadores', movil)
  const r = await page.evaluate(() => {
    const cab = document.getElementById('creadoresCabecera')
    const yo = [...document.querySelectorAll('.cr-tarjeta')].find((t) => !t.querySelector('[data-seguir]'))
    return {
      altoCab: Math.round(cab.getBoundingClientRect().height),
      unete: getComputedStyle(cab.querySelector('.cr-unete')).display !== 'none',
      viejo: document.querySelectorAll('.cr-destacado, .cr-carril, .cr-post').length,
      tarjetas: document.querySelectorAll('.cr-rejilla > .cr-tarjeta').length,
      semana: document.querySelectorAll('.cr-semana').length,
      primera: document.querySelector('.cr-rejilla > .cr-tarjeta')?.classList.contains('cr-de-semana'),
      partes: [...document.querySelectorAll('.cr-tarjeta')].map((t) => ({ ban: Boolean(t.querySelector('.cr-ban')), foto: Boolean(t.querySelector('.cr-foto .cr-avatar')), check: Boolean(t.querySelector('.cr-nombre .creador-check')), redes: t.querySelectorAll('.cr-redes .perfil-red').length, cuenta: t.querySelector('.cr-cuenta')?.textContent.trim(), href: t.querySelector('.cr-cuenta')?.getAttribute('href') })),
      // Desde la 1576 el pie dice los seguidores; lo hecho va en el title del enlace.
      mia: yo ? (yo.querySelector('.cr-cuenta').getAttribute('title') || '').trim() : null,
      fotoEncima: (() => { const t = document.querySelector('.cr-tarjeta'); const f = t.querySelector('.cr-foto').getBoundingClientRect(); const ban = t.querySelector('.cr-ban').getBoundingClientRect(); const el = document.elementFromPoint(f.left + f.width / 2, ban.bottom - 4); return Boolean(el && el.closest('.cr-foto')) })(),
      desborda: document.documentElement.scrollWidth > innerWidth + 1,
    }
  })
  check('la cabecera, de una línea (sin la tarjeta grande)', r.altoCab < (movil ? 90 : 100), r.altoCab)
  check(movil ? '  …y «Únete» no sale en el móvil (está abajo)' : '  …y en el PC, «¿Haces contenido? Únete» a la derecha', movil ? !r.unete : r.unete)
  check('sin el destacado grande, «Lo último» ni portadas', r.viejo === 0, r.viejo)
  check('una tarjeta por creador, el de la semana el primero con su chapita', r.tarjetas === 2 && r.semana === 1 && r.primera, JSON.stringify(r))
  check('  …cada una: banner, foto, nombre con check, redes y lo que lleva hecho', r.partes.every((p) => p.ban && p.foto && p.check && p.redes >= 1 && p.cuenta && /#conpokedoc$/.test(p.href)), JSON.stringify(r.partes))
  check('  …la foto queda por encima del banner', r.fotoEncima)
  const n = (r.mia || '').match(/\d+/g)?.map(Number).reduce((a, x) => a + x, 0)
  check('  …y tu cuenta es la de «Con PokeDoc» (sin noticias)', n === mias, `${r.mia} frente a ${mias}`)
  check('nada se sale de lado', !r.desborda)
  check('sin errores', !errores.length, errores.join(' | '))
  if (!movil) await page.screenshot({ path: `${process.env.SALIDA || '/tmp'}/1558-pc.png`, fullPage: true })
  else await page.screenshot({ path: `${process.env.SALIDA || '/tmp'}/1558-movil.png`, fullPage: true })
  await ctx.close()
}
await b.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
