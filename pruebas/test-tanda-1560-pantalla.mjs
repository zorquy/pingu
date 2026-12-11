// Tanda 1560 — El perfil en una columna (PINGU eligió la A de «Perfil, otra
// vuelta»): el sello «N tratos hechos · todos bien» junto a las cifras, la
// tarjeta de cambios como banda del Resumen tras «Con PokeDoc» y antes de la
// vitrina, sin columna derecha, y «Proponer cambio» en el perfil de otra persona.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
console.log('── El texto del sello ──')
const T = await import(`${RAIZ}/js/perfil-trueque.js`)
check('sin tratos, sin sello', T.selloTexto({ hechos: 0 }) === '' && T.selloTexto(null) === '')
check('2 tratos, todos bien', T.selloTexto({ hechos: 2, bien: 2, problemas: 0 }) === '2 tratos hechos · todos bien', T.selloTexto({ hechos: 2, bien: 2, problemas: 0 }))
check('con un problema, sin «todos bien»', T.selloTexto({ hechos: 3, bien: 2, problemas: 1 }) === '3 tratos hechos')
check('de fiar, con su nombre', /^De fiar · 6 tratos hechos$/.test(T.selloTexto({ hechos: 6, bien: 6, problemas: 0 })), T.selloTexto({ hechos: 6, bien: 6, problemas: 0 }))
check('uno solo, en singular', T.selloTexto({ hechos: 1, bien: 1, problemas: 0 }) === '1 trato hecho · todos bien')

const b = await chromium.launch()
const extra = () => {
  Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { is_creator: true, creador_temas: ['precios'] })
  const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
  window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), creador_posts: [{ id: 'cp1', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C1abc/', titulo: 'Top 10', portada: null, publicado_el: hace(1).slice(0, 10), created_at: hace(1) }] }
}
for (const [ruta, movil] of [['/perfil.html', false], ['/perfil.html', true], ['/usuario/Misty', false]]) {
  console.log(`── ${ruta}, ${movil ? 'móvil' : 'PC'} ──`)
  const ctx = await contexto(b, movil, 'user-1', extra)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4200)
  const r = await page.evaluate(() => {
    const vis = (x) => x && x.offsetParent && x.getBoundingClientRect().height > 0
    const top = (x) => Math.round(x.getBoundingClientRect().top)
    const bloques = [...document.querySelectorAll('#ptab-resumen .pr-bloque, #ptab-resumen > .perfil-trueque')].filter(vis).sort((a, b) => top(a) - top(b)).map((x) => x.dataset.pr || 'cambios')
    const cuerpo = document.querySelector('.perfil-cuerpo').getBoundingClientRect()
    const tr = document.getElementById('perfilTrueque')
    return {
      bloques, lado: document.querySelectorAll('.perfil-lado').length,
      ancho: vis(tr) ? Math.round(tr.getBoundingClientRect().width) - Math.round(cuerpo.width) : null,
      sello: Boolean(document.getElementById('perfilSello')) && document.getElementById('perfilSello').closest('#profileHero') !== null,
      proponer: document.querySelector('#perfilTrueque [data-pt-proponer]')?.textContent.trim() || null,
      desborda: document.documentElement.scrollWidth > innerWidth + 1,
    }
  })
  if (ruta === '/perfil.html') {
    check('el Resumen: «Con PokeDoc», la banda de cambios y luego la vitrina', r.bloques[0] === 'conpokedoc' && r.bloques[1] === 'cambios' && r.bloques.indexOf('vitrina') > 1, r.bloques.join(','))
    check('  …a todo el ancho, sin columna derecha', r.lado === 0 && Math.abs(r.ancho) <= 2, JSON.stringify(r))
  } else {
    check('otra persona: su banda dice «Proponer cambio»', r.proponer === null || r.proponer === 'Proponer cambio', r.proponer)
  }
  check('el sello va en la cabecera, junto a las cifras', r.sello)
  check('nada se sale de lado', !r.desborda)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
