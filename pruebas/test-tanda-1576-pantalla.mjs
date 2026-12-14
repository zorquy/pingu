// Tanda 1576 — Creadores, ficha limpia (PINGU: «¿no lo ves como muy cargado?»; eligió
// la A con las redes como iconos sueltos):
//   · cinco filas fijas: banner fino · foto, nombre y Seguir · UNA línea (temas en gris
//     o su frase, sin pastillas) · cuatro huecos para los posts · el pie en una línea;
//   · siempre cuatro huecos: los que faltan, punteados; sin nada, «Aún nada con PokeDoc»;
//   · el porqué del de la semana va en su chapa («· N aportes»), no en una línea aparte;
//   · redes sin caja, y «N seguidores ›» a la derecha con lo hecho en el title;
//   · TODAS las tarjetas del mismo alto, también en el móvil; los temas, en una fila
//     que se desliza en el móvil.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const b = await chromium.launch()
const extra = () => {
  const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
  Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { is_creator: true, creador_temas: ['precios', 'japones', 'competitivo', 'coleccion', 'gradeo'], red_instagram: 'pingucollects', bio: 'Coleccionista de cartas japonesas y occidentales. Hago vídeos de aperturas, tops de precios y álbumes por colores cada semana en Instagram y YouTube.' })
  for (const p of window.__FAKE_PERFILES__ || []) if (p.username === 'Misty') Object.assign(p, { is_creator: true, creador_temas: ['aperturas'], red_instagram: 'misty_tcg' })
  window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), creador_posts: [
    { id: 'cp1', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C1abc/', titulo: 'Top 10 más caras de Umbreon', portada: null, publicado_el: hace(1).slice(0, 10), created_at: hace(1) },
    { id: 'cp2', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C2abc/', titulo: 'Abro una caja de Chispas', portada: null, publicado_el: hace(3).slice(0, 10), created_at: hace(3) },
    { id: 'cp3', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C3abc/', titulo: 'Lo que más ha bajado', portada: null, publicado_el: hace(4).slice(0, 10), created_at: hace(4) },
    { id: 'cp4', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C4abc/', titulo: 'Mi álbum azul', portada: null, publicado_el: hace(5).slice(0, 10), created_at: hace(5) },
    { id: 'cp5', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C5abc/', titulo: 'Sobres japoneses', portada: null, publicado_el: hace(6).slice(0, 10), created_at: hace(6) },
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

for (const movil of [false, true]) {
  console.log(`── /creadores en el ${movil ? 'móvil' : 'PC'} ──`)
  const { ctx, page, errores } = await abrir('/creadores', movil)
  const r = await page.evaluate(() => [...document.querySelectorAll('.cr-tarjeta')].filter((t) => !t.hidden).map((t) => {
    const c = t.getBoundingClientRect()
    const pie = t.querySelector('.cr-pie').getBoundingClientRect()
    const linea = t.querySelector('.cr-linea')
    return { semana: t.classList.contains('cr-de-semana'), alto: Math.round(c.height), chip: t.querySelector('.cr-semana')?.textContent.trim() || '', pastillas: t.querySelectorAll('.cr-temas span').length, linea: linea?.textContent || null, lineaAlta: linea ? linea.getBoundingClientRect().height : 0, huecos: t.querySelectorAll('.cr-ultimo .cr-mini, .cr-ultimo .cr-hueco').length, nada: t.querySelector('.cr-nada')?.textContent || '', pieAlto: Math.round(pie.height), cajas: [...t.querySelectorAll('.cr-pie .perfil-red')].filter((a) => parseFloat(getComputedStyle(a).borderTopWidth) > 0).length, cuenta: t.querySelector('.cr-cuenta')?.textContent.trim() || '', titulo: t.querySelector('.cr-cuenta')?.getAttribute('title') || '' }
  }))
  check('hay tarjetas y la primera es la de la semana', r.length >= 2 && r[0].semana, JSON.stringify(r.map((t) => t.semana)))
  check('todas del MISMO alto', r.every((t) => Math.abs(t.alto - r[0].alto) <= 1), r.map((t) => t.alto).join(', '))
  check('el porqué va en la chapa («· N aportes»)', /Creador de la semana · \d+ aportes?$/.test(r[0].chip), r[0].chip)
  check('sin pastillas de temas; una línea gris con «+N» si hay más de tres', r.every((t) => !t.pastillas && t.linea && t.lineaAlta < 26) && r.some((t) => /· \+\d+$/.test(t.linea)), JSON.stringify(r.map((t) => [t.linea, Math.round(t.lineaAlta)])))
  check('siempre cuatro huecos para los posts', r.every((t) => t.huecos === 4), JSON.stringify(r.map((t) => t.huecos)))
  check('  …y quien no ha colgado nada dice «Aún nada con PokeDoc»', r.some((t) => t.nada === 'Aún nada con PokeDoc'), JSON.stringify(r.map((t) => t.nada)))
  check('el pie en una línea, con las redes sin caja', r.every((t) => t.pieAlto <= 56 && t.cajas === 0), JSON.stringify(r.map((t) => [t.pieAlto, t.cajas])))
  check('  …y a la derecha los seguidores, con lo hecho en el title', r.some((t) => /^\d+ seguidor/.test(t.cuenta) && /post|guía/.test(t.titulo)), JSON.stringify(r.map((t) => [t.cuenta, t.titulo])))
  if (movil) {
    const f = await page.evaluate(() => { const c = document.querySelector('.cr-chips'); const h = c.getBoundingClientRect().height; return { h, desliza: c.scrollWidth > c.clientWidth } })
    check('en el móvil, los temas en UNA fila que se desliza', f.h < 56 && f.desliza, JSON.stringify(f))
  }
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check('la página no se sale por los lados', sobra <= 0, sobra)
  check('sin errores', !errores.length, errores.join(' | '))
  if (process.env.SALIDA) await page.screenshot({ path: `${process.env.SALIDA}/1576-${movil ? 'movil' : 'pc'}.png`, fullPage: true })
  await ctx.close()
}

await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
