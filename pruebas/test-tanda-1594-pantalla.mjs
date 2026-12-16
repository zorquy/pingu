// Tanda 1594 — /admin → Cursos: el curso de la semana arriba (el que toca, elegir
// otro y volver al turno, guardado en site_settings.curso_semana como lo leen
// Aprender, el curso e Inicio) y una ficha por curso con su embudo (lecturas →
// empiezan → acaban → oro), dónde lo deja la gente y su peor pregunta. Sin la
// migración 1594, lo que se sabe sin ella y un aviso.
import { chromium, BASE } from './fixtures-app.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const SAL = process.env.SALIDA || '/tmp'
const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
const Q1 = { type: 'quiz', question: '¿Qué mirarías primero?', options: ['El borde', 'El precio'], answer: 0 }
const Q2 = { type: 'truefalse', statement: 'Las falsas pesan igual', answer: false }
const GUIAS = [
  { id: 'g-falsas', slug: 'falsas', title: 'Detectar cartas falsas', kind: 'guide', view_count: 900, published_at: hace(60), review_status: 'approved', blocks: [{ type: 'hook', headline: 'Hola' }, { type: 'concept', title: 'El brillo' }, Q1, Q2] },
  { id: 'g-rarezas', slug: 'rarezas', title: 'Las rarezas', kind: 'guide', view_count: 300, published_at: hace(30), review_status: 'approved', blocks: [{ type: 'hook', headline: 'Hola' }, { type: 'quiz', question: '¿Cuál es más rara?', options: ['A', 'B'], answer: 1 }] },
  { id: 'g-sin', slug: 'sin-curso', title: 'Guía sin curso', kind: 'guide', view_count: 50, published_at: hace(10), review_status: 'approved', blocks: [{ type: 'concept', title: 'Solo leer' }] },
]
const PANEL = [
  { guide_id: 'g-falsas', empezados: 200, acabados: 80, intentos: 260, oros: 20, platas: 30, bronces: 25, dejan: { 0: 10, 2: 70, 3: 40 } },
  { guide_id: 'g-rarezas', empezados: 50, acabados: 45, intentos: 60, oros: 30, platas: 10, bronces: 5, dejan: {} },
]

const b = await chromium.launch()
let claves = []
{
  const p = await b.newPage()
  await p.goto(`${BASE}/aprender.html`, { waitUntil: 'domcontentloaded' })
  claves = await p.evaluate(async (bs) => { const J = await import('/js/curso-juego.js'); return bs.map((x) => J.claveDePregunta(x)) }, [Q1, Q2])
  await p.close()
}

const abrir = async ({ ancho = 1440, extra = {} } = {}) => {
  const page = await b.newPage({ viewport: { width: ancho, height: 1100 } })
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) window[k] = v }, {
    __FAKE_SESSION__: 'admin-1', __FAKE_PERFIL__: { is_admin: true }, __FAKE_GUIAS__: GUIAS,
    __FAKE_FILAS__: { question_stats: [
      { guide_id: 'g-falsas', question_key: claves[0], times_answered: 150, times_correct: 45 },
      { guide_id: 'g-falsas', question_key: claves[1], times_answered: 150, times_correct: 120 },
    ] },
    __RPC_RESPUESTAS__: { panel_de_cursos: PANEL },
    ...extra,
  })
  await page.goto(`${BASE}/admin/index.html?ver=cursos`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#cursosPanel .cur-ficha, #cursosPanel .cur-aviso', { timeout: 12000 }).catch(() => {})
  await page.waitForTimeout(700)
  return { page, errores }
}
const fichas = (page) => page.evaluate(() => [...document.querySelectorAll('.cur-ficha')].map((f) => ({
  id: f.dataset.curso, semana: f.classList.contains('de-semana'),
  fases: [...f.querySelectorAll('.cur-fase')].map((x) => x.querySelector('.cur-fase-n').textContent + ' ' + x.querySelector('.cur-fase-nombre').textContent),
  pies: [...f.querySelectorAll('.cur-pie')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
})))

console.log('── 1. Con la migración ──')
{
  const { page, errores } = await abrir()
  const f = await fichas(page)
  check('una ficha por curso (la guía sin curso no sale)', f.length === 2 && !f.some((x) => x.id === 'g-sin'), JSON.stringify(f.map((x) => x.id)))
  check('ordenadas por más abandono: primero el que acaba el 40 %', f[0]?.id === 'g-falsas', JSON.stringify(f.map((x) => x.id)))
  const a = f.find((x) => x.id === 'g-falsas')
  check('el embudo: 900 leen, 200 empiezan, 80 acaban (40 %), 20 con oro', a.fases.join('|') === '900 Leen la guía|200 Empiezan el curso|80 Lo acaban · 40 %|20 Con oro', a.fases.join('|'))
  check('dónde lo dejan: la pantalla 3 (la primera pregunta), 70 de 120 a medias', /pantalla 3 \(Pregunta: «¿Qué mirarías primero\?»\) · 70 de 120 a medias/.test(a.pies[0]), a.pies[0])
  check('su peor pregunta: 30 % con 150 respuestas, y el enlace para arreglarla', /Peor pregunta: 30 % de acierto \(150\) · «¿Qué mirarías primero\?»/.test(a.pies[1]) && await page.locator('.cur-ficha[data-curso="g-falsas"] a:has-text("arreglarla")').getAttribute('href') === 'editor-guia.html?id=g-falsas', a.pies[1])
  check('  …en rojo', await page.locator('.cur-ficha[data-curso="g-falsas"] .cur-pct').evaluate((n) => n.classList.contains('mal')))
  const r = f.find((x) => x.id === 'g-rarezas')
  check('el que nadie tiene a medias lo dice', r.pies.some((p) => /Nadie lo tiene a medias/.test(p)), r.pies.join(' | '))
  const resumen = await page.locator('.cur-resumen').innerText()
  check('el resumen: 2 cursos, 250 empezados, 125 acabados (50 %), 50 con oro', /2\s*cursos/.test(resumen) && /250\s*empezados/.test(resumen) && /125\s*acabados \(50 %\)/.test(resumen) && /50\s*con oro/.test(resumen), resumen)

  // El de la semana por turnos: el más antiguo de antes de este lunes.
  const sem = await page.locator('.cur-semana').innerText()
  check('arriba, el curso de la semana por turnos', /Detectar cartas falsas/.test(sem) && /Va por turnos/.test(sem), sem.slice(0, 200))
  check('  …y su ficha lleva la chapa', a.semana && /Curso de la semana/.test(await page.locator('.cur-ficha[data-curso="g-falsas"] .cur-chapa').innerText()))
  await page.screenshot({ path: `${SAL}/1594-pc.png`, fullPage: true })

  // Elegir otro.
  await page.selectOption('#curElegir', 'g-rarezas')
  await page.click('#curElegirBtn')
  await page.waitForTimeout(700)
  const guardado = await page.evaluate(() => (window.__TABLAS__?.site_settings || []).find((x) => x.key === 'curso_semana')?.value)
  const lunes = await page.evaluate(async () => (await import('/js/curso-semana.js')).lunesDe())
  check('elegir guarda {semana, guide_id, slug, title} en site_settings.curso_semana', guardado?.semana === lunes && guardado?.guide_id === 'g-rarezas' && guardado?.slug === 'rarezas' && guardado?.title === 'Las rarezas', JSON.stringify(guardado))
  const sem2 = await page.locator('.cur-semana').innerText()
  check('  …y arriba pasa a decir que lo has elegido tú', /Las rarezas/.test(sem2) && /Lo has elegido tú/.test(sem2), sem2.slice(0, 200))
  check('  …con la chapa en su ficha', await page.locator('.cur-ficha[data-curso="g-rarezas"].de-semana').count() === 1)
  // Lo que lee Aprender sale igual.
  const aprende = await page.evaluate(async (v) => { const S = await import('/js/curso-semana.js'); return S.cursoDeLaSemana(v, [{ id: 'g-falsas', published_at: '2020-01-01' }, { id: 'g-rarezas', published_at: '2021-01-01' }]) }, guardado)
  check('  …y es el que darán Aprender, el curso e Inicio (cursoDeLaSemana)', aprende === 'g-rarezas', aprende)
  await page.click('#curTurnoBtn')
  await page.waitForTimeout(700)
  const borrado = await page.evaluate(() => (window.__TABLAS__?.site_settings || []).some((x) => x.key === 'curso_semana'))
  check('«Volver al turno» lo borra y vuelve el de por turnos', !borrado && /Va por turnos/.test(await page.locator('.cur-semana').innerText()))

  await page.selectOption('#curOrden', 'empezados')
  await page.waitForTimeout(300)
  check('ordenar por más empezados', (await fichas(page))[0]?.id === 'g-falsas')
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check('sin desbordar a lo ancho', sobra <= 0, sobra)
  check('sin errores', !errores.length, errores.join(' | '))
  await page.close()
}

console.log('── 2. Sin la migración ──')
{
  const { page, errores } = await abrir({ extra: { __RPC_RESPUESTAS__: {}, __RPC_ERRORES__: { panel_de_cursos: { code: 'PGRST202', message: 'Could not find the function public.panel_de_cursos' } }, __FAKE_CIFRAS_CURSOS__: [{ guide_id: 'g-falsas', completados: 80, oros: 20 }, { guide_id: 'g-rarezas', completados: 45, oros: 30 }] } })
  const aviso = await page.locator('.cur-aviso').first().innerText().catch(() => '')
  check('avisa de que falta la 1594', /supabase-migration-1594-panel-de-cursos\.sql/.test(aviso), aviso)
  const f = await fichas(page)
  const a = f.find((x) => x.id === 'g-falsas')
  check('  …y enseña lo que sabe: acabados y oros de cifras_de_cursos', a && a.fases.some((x) => x === '80 Lo acaban') && a.fases.some((x) => x === '20 Con oro'), JSON.stringify(a?.fases))
  check('  …sin un «0 empiezan» falso: la ficha dice que falta la migración', !a.fases.some((x) => /Empiezan/.test(x)) && a.pies.some((p) => /falta la migración 1594/.test(p)), a.fases.join(' | ') + ' / ' + a.pies.join(' | '))
  check('sin errores', !errores.length, errores.join(' | '))
  await page.close()
}

console.log('── 3. El móvil ──')
{
  const { page, errores } = await abrir({ ancho: 390 })
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check('sin desbordar a lo ancho', sobra <= 0, sobra)
  await page.screenshot({ path: `${SAL}/1594-movil.png`, fullPage: false })
  check('sin errores', !errores.length, errores.join(' | '))
  await page.close()
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
