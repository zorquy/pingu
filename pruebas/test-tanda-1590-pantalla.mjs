// Tanda 1590 — el curso de la semana (la E de «Cursos por temas»: motivos para
// hacer cursos). Uno cada lunes con el doble de XP: el que elige el equipo en
// /admin (site_settings, `curso_semana`) o, si no, por turnos entre los que ya
// estaban ese lunes. Mira lo puro, la tarjeta de arriba de Cursos, la línea de
// Inicio (solo si lo eligió el equipo) y el ×2 al terminarlo.
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── 1. Lo puro ──')
const m = await import(`${RAIZ}/js/curso-semana.js`)
{
  check('el lunes de un miércoles y de un domingo', m.lunesDe(Date.parse('2026-12-16T15:00:00Z')) === '2026-12-14' && m.lunesDe(Date.parse('2026-12-20T23:00:00Z')) === '2026-12-14' && m.lunesDe(Date.parse('2026-12-14T00:00:00Z')) === '2026-12-14')
  const cursos = [{ id: 'a', published_at: '2026-10-01' }, { id: 'b', published_at: '2026-11-01' }, { id: 'c', published_at: '2026-12-01' }]
  const turno = m.porTurnos(cursos, '2026-12-14')
  check('por turnos, uno de los que había', ['a', 'b', 'c'].includes(turno), turno)
  check('  …y uno publicado esa misma semana no lo cambia', m.porTurnos([...cursos, { id: 'd', published_at: '2026-12-15' }], '2026-12-14') === turno)
  check('  …y cada semana toca otro', m.porTurnos(cursos, '2026-12-21') !== turno)
  check('lo elegido a mano vale solo su semana', m.elegidoDeLaSemana({ semana: '2026-12-14', guide_id: 'b' }, '2026-12-14') === 'b' && m.elegidoDeLaSemana({ semana: '2026-12-07', guide_id: 'b' }, '2026-12-14') === null)
  check('el elegido manda; si no existe, el turno', m.cursoDeLaSemana({ semana: '2026-12-14', guide_id: 'a' }, cursos, Date.parse('2026-12-16')) === 'a' && m.cursoDeLaSemana({ semana: '2026-12-14', guide_id: 'zzz' }, cursos, Date.parse('2026-12-16')) === turno)
  check('los días que quedan: 7 el lunes, 1 el domingo', m.diasQueQuedan(Date.parse('2026-12-14T08:00:00Z')) === 7 && m.diasQueQuedan(Date.parse('2026-12-20T20:00:00Z')) === 1)
}

const CURSO = [
  { type: 'hook', emoji: 'zap', headline: '¿Listo para tu primera partida?', subtext: 'Vamos.' },
  { type: 'concept', title: 'El mazo', body: 'Un mazo tiene **60 cartas**.' },
  { type: 'quiz', question: '¿Cuántas cartas tiene un mazo?', options: ['40', '50', '60', '75'], correct_index: 2, explanation: 'Siempre 60.' },
  { type: 'quiz', question: '¿Cuántos partidarios por turno?', options: ['Uno', 'Dos'], correct_index: 0, explanation: 'Solo uno.' },
  { type: 'reward' },
]
const LUNES = m.lunesDe()
const AJUSTE = (slug = 'como-empezar') => `window.__FAKE_AJUSTES__ = [{ key: 'curso_semana', value: { semana: '${LUNES}', guide_id: 'guia-1', slug: '${slug}', title: 'Cómo empezar a jugar Pokémon TCG' } }];`
const FIX = `try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {};
  window.__FAKE_GUIAS__ = window.__FAKE_GUIAS__.map((g) => g.slug === 'como-empezar' ? { ...g, review_status: 'approved', cover_image: 'https://images.tcggo.com/portada.webp', blocks: ${JSON.stringify(CURSO)} } : g);
  window.__FAKE_CIFRAS_CURSOS__ = [{ guide_id: 'guia-1', completados: 214, oros: 61 }];`
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')


const b = await chromium.launch()

console.log('── 2. Arriba de Cursos ──')
for (const movil of [true, false]) {
  const ctx = await contexto(b, movil, 'user-1', FIX + AJUSTE())
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await p.goto(`${BASE}/aprender.html?ver=cursos`, { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('.ac-semana', { timeout: 6000 }).catch(() => {})
  const r = await p.evaluate(() => ({ t: document.querySelector('.ac-semana')?.textContent.replace(/\s+/g, ' ').trim(), href: document.querySelector('.ac-semana')?.getAttribute('href'), primero: document.querySelector('#categoriesList > *')?.className, ancho: document.documentElement.scrollWidth <= innerWidth }))
  check(`${movil ? 'móvil' : 'PC'}: la tarjeta, arriba del todo, con el ×2, la gente y los días`, /Curso de la semana · ×2 XP/.test(r.t || '') && /Cómo empezar a jugar/.test(r.t) && /214 lo han completado/.test(r.t) && /(queda 1 día|quedan \d días)/.test(r.t) && /Jugar/.test(r.t) && r.href === '/curso.html?slug=como-empezar' && /ac-semana/.test(r.primero || ''), JSON.stringify(r))
  check('  …y nada se sale', r.ancho)
  check('  …sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const ctx = await contexto(b, false, 'user-1', FIX)
  const p = await ctx.newPage()
  await p.goto(`${BASE}/aprender.html?ver=cursos`, { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('.ac-mundo, .ac-semana', { timeout: 6000 }).catch(() => {})
  await p.waitForTimeout(500)
  check('sin elegir, por turnos: también sale (los cursos de antes de este lunes)', (await p.locator('.ac-semana').count()) === 1)
  await ctx.close()
}

console.log('── 3. En Inicio, al lado del repaso ──')
for (const [con, nombre] of [[true, 'elegido en /admin'], [false, 'sin elegir']]) {
  const ctx = await contexto(b, true, 'user-1', FIX + (con ? AJUSTE() : ''))
  const p = await ctx.newPage()
  await p.goto(`${BASE}/index.html`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(3500)
  const l = await p.evaluate(() => [...document.querySelectorAll('.tr-repaso')].map((a) => ({ t: a.textContent.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href') })).find((x) => /Curso de la semana/.test(x.t)) || null)
  if (con) check(`${nombre}: «Curso de la semana: … · ×2 XP» lleva al curso`, l && /Cómo empezar a jugar/.test(l.t) && l.href === '/curso.html?slug=como-empezar', JSON.stringify(l))
  else check(`${nombre}: no sale (el turno vive en Aprender)`, l === null, JSON.stringify(l))
  await ctx.close()
}

console.log('── 4. El doble de XP al terminarlo ──')
for (const [con, nombre] of [[true, 'el de la semana'], [false, 'otro curso']]) {
  // Sin elegir y con un solo curso publicado HOY (después del lunes), el turno no tiene ninguno: no es el de la semana.
  const ctx = await contexto(b, false, 'user-1', FIX.replace("review_status: 'approved'", `review_status: 'approved', published_at: '${new Date().toISOString()}'`) + (con ? AJUSTE() : ''))
  const p = await ctx.newPage()
  await p.goto(`${BASE}/curso.html?slug=como-empezar`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2500)
  await p.click('#btnContinue'); await p.waitForTimeout(700)
  await p.click('#btnContinue'); await p.waitForTimeout(700)
  for (let i = 0; i < 6; i++) {
    const o = p.locator('.quiz-option:not([disabled])')
    if (await o.count()) { await p.locator('.quiz-option').nth(i % 2 === 0 ? 2 : 0).click().catch(() => o.first().click()); await p.waitForTimeout(600) }
    if (await p.locator('#btnContinue:not([disabled]):visible').count()) { await p.click('#btnContinue'); await p.waitForTimeout(800) }
  }
  await p.waitForSelector('#rewardXp:not(.hidden)', { timeout: 6000 }).catch(() => {})
  const xp = await p.evaluate(() => document.getElementById('rewardXp')?.textContent || '')
  if (con) check(`${nombre}: «+40 XP por terminar» y el ×2 dicho`, /\+40 XP por terminar el curso/.test(xp) && /×2 por ser el curso de la semana/.test(xp), xp)
  else check(`${nombre}: lo de siempre, +20 y sin ×2`, /\+20 XP por terminar el curso/.test(xp) && !/×2/.test(xp), xp)
  await ctx.close()
}

await b.close()
console.log(fails ? `\n❌ FALLAN ${fails}` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
