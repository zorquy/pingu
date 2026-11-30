// Tanda 1504 — Lo último que has visto, en /buscar (PINGU: lo recomendado de
// «Más app, segunda tanda»). Lo que abres (cartas, hilos, torneos, guías) se
// apunta en el navegador y /buscar lo enseña antes de escribir.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
import { datosArena, sembrarArena } from './fixture-arena.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const CAPS = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Lo puro ──')
{
  const V = await import(`${RAIZ}/js/vistos.js`)
  let l = []
  l = V.conVisto(l, { tipo: 'carta', id: 'a' }, 1)
  l = V.conVisto(l, { tipo: 'hilo', id: 7, titulo: 'X', href: '/tema/7' }, 2)
  l = V.conVisto(l, { tipo: 'carta', id: 'a' }, 3)
  check('lo nuevo arriba y sin repetir (la carta vuelve arriba)', l.map((x) => `${x.tipo}:${x.id}`).join() === 'carta:a,hilo:7' && l[0].en === 3, JSON.stringify(l))
  for (let i = 0; i < 30; i++) l = V.conVisto(l, { tipo: 'carta', id: `c${i}` })
  check(`como mucho ${V.TOPE}`, l.length === V.TOPE)
  check('sin tipo o sin id, no se apunta', V.conVisto([], { tipo: 'carta' }).length === 0 && V.conVisto([], { id: 1 }).length === 0)
  const mem = new Map(); const alm = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) }
  V.apuntarVisto({ tipo: 'torneo', id: 't', titulo: 'T', href: '/torneo?slug=t' }, alm)
  check('se guarda y se lee; «Borrar» lo vacía', V.leerVistos(alm).length === 1 && (V.olvidarVistos(alm), V.leerVistos(alm).length === 0))
  check('lo roto en el almacén no rompe: lista vacía', V.leerVistos({ getItem: () => '{roto' }).length === 0 && V.leerVistos({ getItem: () => { throw new Error('bloqueado') } }).length === 0)
}

const b = await chromium.launch()
for (const movil of [true, false]) {
  const d = movil ? 'móvil' : 'PC'
  console.log(`── ${d} ──`)
  const ctx = await contexto(b, movil, 'user-1')
  await ctx.addInitScript(sembrarArena, datosArena())
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition/.test(String(e))) errores.push(String(e).slice(0, 200)) })
  const ir = async (ruta, ms = 2500) => { await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(ms) }
  await ir('/buscar')
  check(`${d}: sin nada visto, el bloque no sale`, await page.evaluate(() => !document.getElementById('bsVistos')))
  await ir('/tema/tema-2')
  await ir('/torneo?slug=liga-fdn', 3000)
  // Una carta desde la ficha rápida (un enlace a una carta en cualquier página).
  await ir('/foro')
  await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('afterbegin', '<a id="prueba-carta" href="/cartas?carta=sv08-13">Terapagos</a>'))
  await page.click('#prueba-carta')
  await page.waitForTimeout(2500)
  const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem('pd-vistos') || '[]').map((x) => `${x.tipo}:${x.titulo || x.id}`))
  check(`${d}: se apuntan la carta, el torneo y el hilo, lo último arriba`, guardado[0] === 'carta:sv08-13' && guardado.some((x) => /^torneo:Liga FDN/.test(x)) && guardado.some((x) => /^hilo:/.test(x)), guardado.join(' | '))
  await ir('/buscar', 3000)
  const r = await page.evaluate(() => {
    const s = document.getElementById('bsVistos')
    return s && {
      titulo: s.querySelector('.bs-seccion')?.firstChild?.textContent.trim(),
      cartas: [...s.querySelectorAll('.bs-baldosa')].map((a) => a.getAttribute('href')),
      filas: [...s.querySelectorAll('.bs-visto')].map((a) => `${a.querySelector('small').textContent}|${a.getAttribute('href')}`),
      antesDeAcaba: Boolean(s.compareDocumentPosition(document.getElementById('bsAcaba')) & Node.DOCUMENT_POSITION_FOLLOWING),
      ancho: document.documentElement.scrollWidth - innerWidth,
    }
  })
  check(`${d}: «Lo último que has visto» en Buscar, antes de «Acaba de salir»`, r?.titulo === 'Lo último que has visto' && r.antesDeAcaba, JSON.stringify(r))
  check(`${d}: la carta en baldosa (con su precio de hoy) y el torneo y el hilo en filas`, r?.cartas.length === 1 && /sv08-13/.test(r.cartas[0]) && r.filas.some((f) => /^Torneo\|\/torneo\?slug=liga-fdn/.test(f)) && r.filas.some((f) => /^Hilo\|\/tema\//.test(f)), JSON.stringify(r))
  check(`${d}: no ensancha la página`, r?.ancho <= 0, r?.ancho)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1504-${movil ? 'movil' : 'pc'}.png` })
  await page.click('#bsOlvidarVistos')
  await page.waitForTimeout(300)
  check(`${d}: «Borrar» lo quita`, await page.evaluate(() => !document.getElementById('bsVistos') && !localStorage.getItem('pd-vistos')))
  check(`${d}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ todo bien')
process.exit(fails ? 1 : 0)
