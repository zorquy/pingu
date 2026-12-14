// Tanda 1572 — Creadores, segunda vuelta (I): el check en el azul de PokeDoc y
// más fino, y la tarjeta nueva de /creadores (PINGU eligió lo recomendado).
//   · El check (grande y pequeño) va en `--navy`, no en rosa.
//   · El pequeño mide 12 px y va pegado a la ÚLTIMA palabra del nombre en un
//     `.creador-nombre-fin` (nowrap): si el nombre cae al final de una línea,
//     el check no salta solo a la siguiente.
//   · En /creadores: foto, nombre y Seguir en una fila, con Seguir DEBAJO del
//     banner; «Lo último» en miniaturas (o «Aún no ha colgado nada») y abajo
//     redes, seguidores y cifras; el de la semana, doble en el PC y con borde.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const b = await chromium.launch()
const extra = () => {
  const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
  Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { is_creator: true, creador_temas: ['precios'], red_instagram: 'pingucollects', bio: 'Coleccionista. Hago vídeos de cartas.' })
  for (const p of window.__FAKE_PERFILES__ || []) if (p.username === 'Misty') Object.assign(p, { is_creator: true, creador_temas: ['aperturas'], red_instagram: 'misty_tcg' })
  window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), creador_posts: [
    { id: 'cp1', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C1abc/', titulo: 'Top 10 más caras de Umbreon', portada: null, publicado_el: hace(1).slice(0, 10), created_at: hace(1) },
    { id: 'cp2', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C2abc/', titulo: 'Abro una caja de Chispas', portada: null, publicado_el: hace(3).slice(0, 10), created_at: hace(3) },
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

console.log('── 1. El check pequeño, azul, de 12 px y pegado al nombre ──')
{
  const { ctx, page, errores } = await abrir('/foro.html', false)
  // Un nombre de creador al final de una línea estrecha: el check no se separa.
  const r = await page.evaluate(async () => {
    const { marcar } = await import('/js/marca-creador.js')
    const caja = document.createElement('p')
    caja.style.cssText = 'width:150px;font-size:16px'
    caja.innerHTML = 'Hoy ha escrito sobre precios <a href="/usuario/Misty">Misty</a> y más cosas'
    document.body.append(caja)
    await new Promise((r) => setTimeout(r, 400))
    marcar(caja)
    const c = caja.querySelector('.creador-check-mini')
    if (!c) return null
    const fin = c.closest('.creador-nombre-fin')
    const cs = getComputedStyle(c)
    const nav = getComputedStyle(document.documentElement).getPropertyValue('--navy').trim()
    const prueba = document.createElement('span'); prueba.style.color = nav; document.body.append(prueba)
    const navRgb = getComputedStyle(prueba).color
    const pal = document.createRange(); pal.selectNodeContents(fin.firstChild)
    const rp = pal.getBoundingClientRect(), rc = c.getBoundingClientRect()
    return { fin: Boolean(fin), texto: fin?.textContent, nowrap: fin && getComputedStyle(fin).whiteSpace, ancho: cs.width, fondo: cs.backgroundColor, navRgb, mismaLinea: Math.abs((rp.top + rp.bottom) / 2 - (rc.top + rc.bottom) / 2) < 6, enlaceTexto: caja.querySelector('a').textContent }
  })
  check('el check va dentro de .creador-nombre-fin con la última palabra', r?.fin && r.texto === 'Misty' && r.nowrap === 'nowrap', JSON.stringify(r))
  check('  …mide 12 px', r?.ancho === '12px', r?.ancho)
  check('  …es del azul de PokeDoc (--navy), no rosa', r?.fondo === r?.navRgb, `${r?.fondo} / ${r?.navRgb}`)
  check('  …y va en la misma línea que su palabra, centrado', r?.mismaLinea, JSON.stringify(r))
  check('  …sin cambiar el texto del enlace', r?.enlaceTexto === 'Misty')
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

for (const movil of [false, true]) {
  console.log(`── 2. /creadores en el ${movil ? 'móvil' : 'PC'} ──`)
  const { ctx, page, errores } = await abrir('/creadores', movil)
  const r = await page.evaluate(() => {
    const tj = [...document.querySelectorAll('.cr-tarjeta')]
    return tj.map((t) => {
      const ban = t.querySelector('.cr-ban').getBoundingClientRect()
      const seg = t.querySelector('.cr-seguir')?.getBoundingClientRect()
      const quien = t.querySelector('.cr-quien').getBoundingClientRect()
      const ch = getComputedStyle(t.querySelector('.cr-nombre .creador-check')).backgroundColor
      return { semana: t.classList.contains('cr-de-semana'), seguirBajo: seg ? seg.top >= ban.bottom - 1 : null, nombreBajo: quien.top >= ban.bottom - 1, minis: t.querySelectorAll('.cr-mini').length, nada: Boolean(t.querySelector('.cr-nada')), seguidores: t.querySelector('.cr-seguidores')?.textContent.trim() || '', ancho: Math.round(t.getBoundingClientRect().width), check: ch }
    })
  })
  const nav = await page.evaluate(() => { const s = document.createElement('span'); s.style.color = getComputedStyle(document.documentElement).getPropertyValue('--navy').trim(); document.body.append(s); return getComputedStyle(s).color })
  check('hay tarjetas, y la primera es la de la semana', r.length >= 2 && r[0].semana, JSON.stringify(r))
  check('Seguir va DEBAJO del banner (no montado encima)', r.every((t) => t.seguirBajo !== false), JSON.stringify(r.map((t) => t.seguirBajo)))
  check('  …y el nombre también', r.every((t) => t.nombreBajo))
  check('«Lo último» en miniaturas, o «Aún no ha colgado nada»', r.every((t) => t.minis > 0 || t.nada) && r.some((t) => t.minis > 0) && r.some((t) => t.nada), JSON.stringify(r.map((t) => [t.minis, t.nada])))
  check('los seguidores salen en el pie', r.some((t) => /seguidor/.test(t.seguidores)), JSON.stringify(r.map((t) => t.seguidores)))
  check('el check de la tarjeta va en el azul de PokeDoc', r.every((t) => t.check === nav), `${r[0]?.check} / ${nav}`)
  // Desde la 1575 la de la semana mide lo mismo que las demás (PINGU: «todas iguales»).
  if (!movil) check('en el PC, la de la semana mide lo mismo que las demás (1575)', Math.abs(r[0].ancho - r[1].ancho) <= 1, `${r[0].ancho} frente a ${r[1].ancho}`)
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check('la página no se sale por los lados', sobra <= 0, sobra)
  check('sin errores', !errores.length, errores.join(' | '))
  if (process.env.SALIDA) await page.screenshot({ path: `${process.env.SALIDA}/1572-${movil ? 'movil' : 'pc'}.png`, fullPage: true })
  await ctx.close()
}

await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
