// Tanda 1575 — Creadores, todas iguales (PINGU: «no me gusta que sea irregular…
// yo pondría todos los tamaños para todas las tarjetas iguales. Y cada post de ahí
// pequeñito»). Eligió la A con 4 posts pequeños:
//   · todas las tarjetas del mismo ancho y, en una fila, del mismo alto; la de la
//     semana va la primera con su borde, pero no es doble;
//   · «Lo último» son cuadraditos de 56 px, como mucho 4, sin chapa a la vista, y
//     quedan a la misma altura en todas las tarjetas de una fila (pegados al pie);
//   · la frase de cada creador, en una línea.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const b = await chromium.launch()
const extra = () => {
  const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
  Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { is_creator: true, creador_temas: ['precios'], red_instagram: 'pingucollects', bio: 'Coleccionista de cartas japonesas y occidentales. Hago vídeos de aperturas, tops de precios y álbumes por colores cada semana en Instagram y YouTube.' })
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
    const minis = [...t.querySelectorAll('.cr-mini')].map((m) => m.getBoundingClientRect())
    const ult = t.querySelector('.cr-ultimo, .cr-nada')?.getBoundingClientRect()
    const chapas = [...t.querySelectorAll('.cr-mini-chapa')].filter((x) => x.offsetParent).length
    const bio = t.querySelector('.cr-bio')
    return { semana: t.classList.contains('cr-de-semana'), top: Math.round(c.top), ancho: Math.round(c.width), alto: Math.round(c.height), minis: minis.map((m) => [Math.round(m.width), Math.round(m.height)]), bajoUlt: ult ? Math.round(c.bottom - ult.bottom) : null, chapas, bioLineas: bio ? (bio.getBoundingClientRect().height <= parseFloat(getComputedStyle(bio).fontSize) * 1.8 ? 1 : 2) : 0 }
  }))
  check('hay tarjetas y la primera es la de la semana', r.length >= 2 && r[0].semana, JSON.stringify(r.map((t) => t.semana)))
  const anchos = new Set(r.map((t) => t.ancho))
  check('todas del mismo ancho', [...anchos].every((a) => Math.abs(a - r[0].ancho) <= 1), [...anchos].join(', '))
  const filas = {}
  for (const t of r) (filas[t.top] ||= []).push(t)
  if (!movil) {
    check('en el PC, varias por fila', Object.values(filas).some((f) => f.length >= 2), JSON.stringify(Object.keys(filas)))
    check('  …y en cada fila, todas del mismo alto', Object.values(filas).every((f) => f.every((t) => Math.abs(t.alto - f[0].alto) <= 1)), JSON.stringify(Object.values(filas).map((f) => f.map((t) => t.alto))))
    check('  …con «Lo último» a la misma altura (pegado al pie)', Object.values(filas).every((f) => f.every((t) => Math.abs(t.bajoUlt - f[0].bajoUlt) <= 1)), JSON.stringify(r.map((t) => t.bajoUlt)))
  }
  const todas = r.flatMap((t) => t.minis)
  check('los posts son cuadraditos de 56 px', todas.length > 0 && todas.every(([w, h]) => w === 56 && h === 56), JSON.stringify(todas.slice(0, 6)))
  check('  …como mucho 4 por tarjeta, también la de la semana', r.every((t) => t.minis.length <= 4) && r[0].minis.length === 4, JSON.stringify(r.map((t) => t.minis.length)))
  check('  …sin chapa a la vista', r.every((t) => t.chapas === 0))
  check('la frase de cada uno, en una línea', r.every((t) => t.bioLineas <= 1), JSON.stringify(r.map((t) => t.bioLineas)))
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check('la página no se sale por los lados', sobra <= 0, sobra)
  check('sin errores', !errores.length, errores.join(' | '))
  if (process.env.SALIDA) await page.screenshot({ path: `${process.env.SALIDA}/1575-${movil ? 'movil' : 'pc'}.png`, fullPage: true })
  await ctx.close()
}

await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
