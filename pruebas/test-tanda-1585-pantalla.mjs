// Tanda 1585 — Las cifras de guías y cursos, a la vista (PINGU eligió lo
// recomendado de «Cursos por temas»): las lecturas de cada guía, cuántos han
// hecho su curso (función `cifras_de_cursos`, migración 1585), abrir el curso ya
// no suma lecturas, y las **negritas** de un bloque salen en negrita.
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── 0. Lo puro ──')
{
  const m = await import(`${process.env.PD_RAIZ || '/home/user/pingu'}/js/cursos-cifras.js`).catch((e) => ({ error: e }))
  if (m.textoDeCompletados) {
    check('«214 lo han completado», «1 lo ha completado» y con cero «Sé el primero»', m.textoDeCompletados({ completados: 214 }) === '214 lo han completado' && m.textoDeCompletados({ completados: 1 }) === '1 lo ha completado' && /primero/.test(m.textoDeCompletados({ completados: 0 })))
    check('las lecturas, desde 10 y con puntos de miles', m.textoDeLecturas(3412) === '3.412 lecturas' && m.textoDeLecturas(9) === '')
  } else console.log('  (cursos-cifras.js no carga en Node: se mira en la página)')
}

const CURSO = [
  { type: 'hook', emoji: 'zap', headline: '¿Listo?', subtext: 'Vamos.' },
  { type: 'concept', title: 'El mazo', body: 'Un mazo tiene exactamente **60 cartas** y [b]cuatro copias[/b].' },
  { type: 'quiz', question: '¿Cuántas cartas?', options: ['40', '60'], answer: 1 },
]
const FIX = (cifras) => `try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {};
  window.__FAKE_GUIAS__ = window.__FAKE_GUIAS__.map((g) => g.slug === 'como-empezar' ? { ...g, view_count: 3412, review_status: 'approved', blocks: ${JSON.stringify(CURSO)} } : g);
  ${cifras ? `window.__FAKE_CIFRAS_CURSOS__ = [{ guide_id: 'guia-1', completados: 214, oros: 61 }];` : ''}`

const b = await chromium.launch()
for (const movil of [true, false]) {
  console.log(`── 1. La guía y Aprender · ${movil ? 'móvil' : 'PC'} ──`)
  const ctx = await contexto(b, movil, 'user-1', FIX(true))
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await p.goto(`${BASE}/guia.html?slug=como-empezar`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(3000)
  const g = await p.evaluate(() => ({ datos: document.querySelector('.gh-datos')?.textContent.replace(/\s+/g, ' ') || '', cta: document.querySelector('.guia-cta-curso')?.textContent.replace(/\s+/g, ' ') || '' }))
  check('la guía dice sus lecturas', /3\.412 lecturas/.test(g.datos), g.datos)
  check('  …y el recuadro del curso, cuántos lo han completado', /214 lo han completado/.test(g.cta), g.cta)
  await p.goto(`${BASE}/aprender.html`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(3000)
  const a = await p.evaluate(() => {
    const fila = [...document.querySelectorAll('.guia-fila, .guia-portada')].find((x) => /como-empezar/.test(x.getAttribute('href') || ''))
    return fila ? fila.textContent.replace(/\s+/g, ' ') : ''
  })
  if (movil) check('Aprender (móvil): la fila dice lecturas y «Curso · 214 lo han hecho»', /3\.412 lecturas/.test(a) && /Curso · 214 lo han hecho/.test(a), a)
  else check('Aprender (PC): la portada lleva las lecturas junto a los minutos', /3\.412/.test(a), a)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 2. Sin la migración: sin cifra de curso, y nada roto ──')
{
  const ctx = await contexto(b, true, 'user-1', FIX(false))
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await p.goto(`${BASE}/guia.html?slug=como-empezar`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2500)
  const cta = await p.evaluate(() => document.querySelector('.guia-cta-curso')?.textContent.replace(/\s+/g, ' ') || '')
  check('el recuadro sigue, sin cifra inventada', /Hacer el curso/.test(cta) && !/completado|primero/.test(cta), cta)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. El curso: no suma lecturas y las **negritas** salen en negrita ──')
{
  const ctx = await contexto(b, true, 'user-1', FIX(true))
  const p = await ctx.newPage()
  await p.goto(`${BASE}/curso.html?slug=como-empezar`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2500)
  const vistas = await p.evaluate(() => (window.__TABLAS__?.guides || []).find((g) => g.slug === 'como-empezar')?.view_count)
  check('abrir el curso no cambia las lecturas de la guía', vistas === 3412, vistas)
  await p.locator('button:visible', { hasText: /Continuar/ }).first().click()
  await p.waitForTimeout(900)
  const negritas = await p.$$eval('.block-body strong', (xs) => xs.map((x) => x.textContent))
  const texto = await p.evaluate(() => document.querySelector('.block-body')?.textContent || '')
  check('«**60 cartas**» y «[b]cuatro copias[/b]» salen en negrita, sin asteriscos', negritas.join('|') === '60 cartas|cuatro copias' && !/\*/.test(texto), `${negritas.join('|')} · ${texto}`)
  await ctx.close()
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
