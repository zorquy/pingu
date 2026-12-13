// Tanda 1565 — Los logros del perfil, como en Steam (PINGU: «en Steam van por
// filas, es más visual… que te muestre el icono del logro, solo que en gris…
// que se vea qué hay que hacer para desbloquear ese logro»).
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Lo puro ──')
const { avanceDeLogro, ordenarLogros } = await import(`${RAIZ}/js/logro-objetivo.js`)
if (avanceDeLogro) {
  check('el avance de uno que se cuenta', JSON.stringify(avanceDeLogro({ condition: { type: 'total_xp', count: 1000 } }, { total_xp: 420 })) === '{"lleva":420,"meta":1000}')
  check('  …sin pasar de la meta', avanceDeLogro({ condition: { type: 'total_xp', count: 1000 } }, { total_xp: 5000 }).lleva === 1000)
  check('  …y nada si no se sabe la cifra o es de una vez', avanceDeLogro({ condition: { type: 'total_xp', count: 1000 } }, {}) === null && avanceDeLogro({ condition: { type: 'x', count: 1 } }, { x: 0 }) === null)
  const o = ordenarLogros([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], ['b', 'a'], { c: 2, d: 40 })
  check('conseguidos del más nuevo al más viejo; los que faltan, los más a mano primero', o.mios.map((l) => l.id).join() === 'a,b' && o.faltan.map((l) => l.id).join() === 'd,c')
} else console.log('  (lo puro se mira en el navegador)')

const b = await chromium.launch()
async function abrir(ruta, { movil = true, sesion = 'user-1' } = {}) {
  const ctx = await contexto(b, movil, sesion, () => { try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {} })
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.evaluate(() => document.querySelector('[data-pgrupo="aprender"]')?.click())
  await page.waitForTimeout(1000)
  return { ctx, page, errores }
}
const tarjeta = (page) => page.evaluate(() => {
  const g = document.getElementById('achievementsGrid')
  const meds = [...g.querySelectorAll('.pl-med')]
  return {
    clase: g.className,
    cuenta: g.querySelector('.pl-cuenta')?.textContent.trim(),
    barra: !!g.querySelector('.pl-barra i'),
    mias: meds.filter((m) => !m.classList.contains('apagada')).length,
    apagadas: meds.filter((m) => m.classList.contains('apagada')).length,
    // Las que faltan llevan SU icono, no el candado.
    sinCandado: meds.filter((m) => m.classList.contains('apagada')).every((m) => !/rect x="3" y="11"/.test(m.innerHTML)),
    gris: meds.filter((m) => m.classList.contains('apagada')).every((m) => getComputedStyle(m).filter.includes('grayscale')),
    destacadoDentro: !!g.querySelector('#logroDestacado'),
    ver: !!g.querySelector('.pl-ver'),
    ancho: [document.documentElement.scrollWidth, innerWidth],
  }
})

for (const [nombre, ruta, sesion] of [['Tu perfil', '/perfil.html', 'user-1'], ['El de otra persona', '/usuario.html?u=Ash', 'user-2']]) {
  for (const movil of [true, false]) {
    console.log(`── ${nombre} · ${movil ? 'móvil' : 'PC'} ──`)
    const { ctx, page, errores } = await abrir(ruta, { movil, sesion })
    const t = await tarjeta(page)
    check('la tarjeta: cuenta, barra y «Ver todos»', /pl-tarjeta/.test(t.clase) && /\d+ de \d+/.test(t.cuenta) && t.barra && t.ver, JSON.stringify(t))
    check('  …las suyas en color y las que faltan con su icono en gris', t.mias > 0 && t.apagadas > 0 && t.sinCandado && t.gris, JSON.stringify(t))
    check('  …el destacado, dentro de la tarjeta', t.destacadoDentro)
    check('  …sin ensanchar la página', t.ancho[0] <= t.ancho[1], JSON.stringify(t.ancho))
    await page.click('#achievementsGrid .pl-ver')
    await page.waitForTimeout(800)
    const h = await page.evaluate(() => {
      const d = document.querySelector('dialog.pl-hoja')
      const filas = [...(d?.querySelectorAll('.pl-fila-logro') || [])]
      return { abierta: !!d?.open, filas: filas.length, conTexto: filas.every((f) => f.querySelector('.pl-fila-t span')?.textContent.trim().length > 3), conseguidos: filas.filter((f) => /Conseguido/.test(f.textContent)).length, abajo: d ? Math.round(innerHeight - d.getBoundingClientRect().bottom) : null }
    })
    check('«Ver todos» abre la hoja con una fila por logro y lo que hay que hacer', h.abierta && h.filas >= t.mias + t.apagadas && h.conTexto && h.conseguidos === t.mias, JSON.stringify(h))
    if (movil) check('  …desde abajo en el móvil', h.abajo === 0, h.abajo)
    await page.click('dialog.pl-hoja [data-pl-filtro="faltan"]')
    const faltan = await page.evaluate(() => [...document.querySelectorAll('dialog.pl-hoja .pl-fila-logro')].every((f) => f.classList.contains('falta')))
    check('  …«Por conseguir» enseña solo las que faltan', faltan)
    await page.click('dialog.pl-hoja .pl-fila-logro')
    await page.waitForTimeout(600)
    check('  …y tocar una abre su ficha', await page.evaluate(() => !!document.querySelector('dialog.logro-ficha')?.open && !document.querySelector('dialog.pl-hoja')?.open))
    check('sin errores', errores.length === 0, errores.join(' | '))
    await ctx.close()
  }
}
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden')
process.exit(fails ? 1 : 0)
