// Tanda 1588 — la pestaña Cursos de Aprender (la C de «Cursos por temas»).
// PINGU: «si tú entras a los cursos y lo primero que tienes es las
// categorías… que sea así dinámico… como si fuese un juego», y que las rutas
// no se mantengan a mano. Mira:
//   · lo puro: el orden del camino (nivel, colección, fecha), «hecho», «nuevo» y «te toca»;
//   · Guías ya no lleva lo de los cursos (ni «Sigue», ni «cursos/empezadas», ni «Solo cursos»);
//   · Cursos: la banda (cursos, hechos, oros), «Sigue», los mundos con su Pokémon y lo nuevo;
//   · un tema: el camino por nivel, «Te toca», las medallas; en el PC la ficha al lado;
//   · se cambia de pestaña y de tema sin recargar, y «atrás» vuelve;
//   · sin cuenta, sin «Sigue» ni hechos; nada se sale de la pantalla.
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

const q = (n) => Array.from({ length: n }, (_, i) => ({ type: 'quiz', question: `P${i}`, options: ['a', 'b'], correct_index: 0 }))
const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()

console.log('── 1. Lo puro ──')
{
  const m = await import(`${RAIZ}/js/aprender-cursos.js`)
  const guias = [
    { id: 'a', title: 'A', level: 'advanced', blocks: q(3), published_at: hace(60), category_id: 'c' },
    { id: 'b', title: 'B', level: 'beginner', blocks: q(2), published_at: hace(30), category_id: 'c' },
    { id: 'c1', title: 'C', level: 'beginner', blocks: q(2), published_at: hace(90), category_id: 'c' },
    { id: 'd', title: 'D', level: 'intermediate', blocks: q(4), published_at: hace(3), category_id: 'c' },
    { id: 'e', title: 'Sin curso', level: 'beginner', blocks: [{ type: 'text' }], published_at: hace(3), category_id: 'c' },
  ]
  const cursos = m.cursosDe(guias, { medallas: { c1: 'oro' }, progreso: { b: { status: 'completed' } } })
  check('solo las guías con preguntas son cursos', cursos.length === 4 && !cursos.some((c) => c.g.id === 'e'))
  check('el camino va por nivel y, dentro, de lo antiguo a lo nuevo', cursos.map((c) => c.g.id).join() === 'c1,b,d,a', cursos.map((c) => c.g.id).join())
  check('«hecho» con medalla o terminado; «nuevo» las dos primeras semanas y sin hacer', cursos.find((c) => c.g.id === 'c1').hecho && cursos.find((c) => c.g.id === 'b').hecho && cursos.find((c) => c.g.id === 'd').nuevo && !cursos.find((c) => c.g.id === 'a').nuevo)
  check('«te toca» el primero sin hacer del camino', m.teTocaDe(cursos)?.g.id === 'd')
  check('la banda: cursos, hechos y oros (sin cuenta, solo cuántos)', JSON.stringify(m.cifrasDeCursosPropias(cursos, true)) === '[[4,"cursos"],[2,"hechos"],[1,"oro"]]' && m.cifrasDeCursosPropias(cursos, false).length === 1)
  check('cada mundo con el color de su Pokémon', m.colorDelTema({ name: 'Mazos & Estrategia' }) === '#9b7bff' && m.colorDelTema({ name: 'Otra cosa' }) === 'var(--acento)')
}

const CATS = [
  ['primeros-pasos', 'Primeros pasos'], ['identificar', 'Identificar cartas'], ['comprar-vender', 'Comprar, vender & mercado'],
  ['historia', 'Historia & curiosidades'], ['real-fake', '¿Es real o fake?'], ['mazos', 'Mazos & estrategia'],
]
const GUIAS = [
  ['pp-1', 0, 'Qué es una carta Pokémon', 'beginner', 5, 90], ['pp-2', 0, 'Tu primer sobre', 'beginner', 4, 80], ['pp-3', 0, 'Montar tu primer mazo', 'intermediate', 6, 5],
  ['id-1', 1, 'Leer la rareza y el número', 'beginner', 8, 70], ['id-2', 1, 'Las eras de un vistazo', 'intermediate', 6, 60],
  ['cv-1', 2, 'Precios de Cardmarket', 'beginner', 5, 4],
  ['hi-1', 3, 'La primera expansión', 'beginner', 4, 100],
  ['rf-1', 4, 'Detectar cartas falsas', 'beginner', 7, 50], ['rf-2', 4, 'El brillo que delata', 'advanced', 5, 40],
  ['mz-1', 5, 'Qué es un arquetipo', 'beginner', 5, 120], ['mz-2', 5, 'Charizard ex: el plan de juego', 'intermediate', 9, 30], ['mz-3', 5, 'Gardevoir ex sin fallos', 'intermediate', 7, 2], ['mz-4', 5, 'Leer el meta de un torneo', 'advanced', 9, 1],
]
const SEMILLA = `
  window.__FAKE_CATEGORIAS__ = ${JSON.stringify(CATS.map(([slug, name]) => ({ slug, name })))};
  window.__FAKE_GUIAS__ = ${JSON.stringify(GUIAS.map(([slug, cat, title, level, n, dias]) => ({ id: slug, slug, title, level, estimated_mins: Math.ceil(n * 0.7), category_id: `cat-${cat + 1}`, review_status: 'approved', blocks: [{ type: 'hook', text: 'Hola' }, ...q(n)], published_at: hace(dias) })))}.concat([{ id: 'solo-guia', slug: 'solo-guia', title: 'Una guía sin curso', category_id: 'cat-1', review_status: 'approved', blocks: [{ type: 'text', text: 'x' }], published_at: '${hace(10)}' }]);
`
const CONMIO = `${SEMILLA}
  window.__FAKE_FILAS__ = Object.assign(window.__FAKE_FILAS__ || {}, { course_attempts: [
    { id: 'ca1', user_id: 'user-1', guide_id: 'pp-1', medal: 'oro', score: 100, correct: 5, total: 5 },
    { id: 'ca2', user_id: 'user-1', guide_id: 'pp-2', medal: 'plata', score: 60, correct: 4, total: 4 },
    { id: 'ca3', user_id: 'user-1', guide_id: 'mz-1', medal: 'oro', score: 100, correct: 5, total: 5 },
  ], user_progress: [
    { id: 'p1', user_id: 'user-1', guide_id: 'id-1', status: 'in_progress', current_block: 4, started_at: '${hace(1)}' },
  ] });`

// Las cifras de la banda suben contando (cifras-cuentan.js): se leen cuando ya no cambian.
const banda = (p) => p.waitForFunction(() => { const t = document.getElementById('apCifras')?.textContent; const ok = t && t === window.__bandaAntes; window.__bandaAntes = t; return ok }, null, { polling: 400, timeout: 6000 }).catch(() => {}).then(() => p.evaluate(() => [...document.querySelectorAll('#apCifras .banda-s-cifra')].map((x) => `${x.querySelector('b').textContent} ${x.querySelector('small').textContent}`).join('|')))
const b = await chromium.launch()
for (const movil of [true, false]) {
  const d = movil ? 'móvil' : 'PC'
  console.log(`── 2. Guías sin lo de cursos (${d}) ──`)
  const ctx = await contexto(b, movil, 'user-1', CONMIO)
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => { if (!/Transition was aborted/.test(String(e))) errores.push(String(e)) })
  await p.goto(`${BASE}/aprender.html`, { waitUntil: 'networkidle' })
  let r = await p.evaluate(() => ({
    pest: !!document.getElementById('apPestanas'),
    menu: [...document.querySelector('.nav-links .nav-grupo .nav-sub')?.querySelectorAll('a') || []].map((a) => a.textContent.trim() + ' ' + a.getAttribute('href')).join('|'),
    seguir: !!document.querySelector('.aprender-seguir, .ac-seguir'),
    solo: !!document.getElementById('apSoloCursos'),
    banda: [...document.querySelectorAll('#apCifras .banda-s-cifra')].map((x) => x.textContent.trim()).join('|'),
    ceja: document.querySelector('.ap-cab .banda-s-ceja')?.textContent,
    guias: document.querySelectorAll('#apLista .guia-portada, #apLista .guia-fila').length,
  }))
  // Desde la 1595, sin fila de pestañas: Cursos es una entrada del menú de Aprender, como Retos.
  check('sin fila de pestañas encima', !r.pest)
  check('el menú de Aprender: Guías, Cursos, Retos…', r.menu.startsWith('Guías /aprender.html|Cursos /cursos|Retos diarios /retos'), r.menu)
  check('Guías no lleva «Sigue» ni «Solo cursos»', !r.seguir && !r.solo)
  r.banda = await banda(p)
  check('la banda de Guías: guías y leídas', r.banda === '14 guías|0 leídas' && r.ceja === 'Aprender · Guías', r.banda)
  check('las 14 guías, con y sin curso', r.guias === 14, r.guias)

  console.log(`── 3. Cursos (${d}) ──`)
  await p.goto(`${BASE}/cursos`, { waitUntil: 'networkidle' })
  await p.waitForSelector('.ac-mundo', { timeout: 5000 }).catch(() => {})
  r = await p.evaluate(() => ({
    url: location.pathname + location.search,
    banda: [...document.querySelectorAll('#apCifras .banda-s-cifra')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).join('|'),
    ceja: document.querySelector('.ap-cab .banda-s-ceja')?.textContent,
    seguir: document.querySelector('.ac-seguir')?.textContent.replace(/\s+/g, ' ').trim(),
    mundos: [...document.querySelectorAll('.ac-mundo')].map((m) => ({ n: m.querySelector('.ac-mundo-texto b').textContent, sub: m.querySelector('small').textContent, aro: m.querySelector('.ac-aro')?.textContent, nuevo: m.querySelector('.ac-nuevo')?.textContent || '', arte: !!m.querySelector('img.ac-mundo-arte'), color: m.style.getPropertyValue('--c') })),
    lupa: document.getElementById('apLupa')?.hidden,
    ancho: document.documentElement.scrollWidth <= innerWidth,
  }))
  r.banda = await banda(p)
  check('Cursos tiene su dirección, /cursos', r.url === '/cursos', r.url)
  if (!movil) {
    const lat = await p.evaluate(() => [...document.querySelectorAll('.lat-paginas a[aria-current="page"]')].map((a) => a.textContent.trim()).join('|'))
    check('  …y en el menú de la izquierda la marcada es Cursos, no Guías', lat === 'Cursos', lat)
  }
  check('  …con su título', /Cursos · Aprender/.test(await p.title()), await p.title())
  check('la banda de Cursos: 13 cursos, 3 hechos, 2 oros', r.banda === '13 cursos|3 hechos|2 oros' && r.ceja === 'Aprender · Cursos', r.banda)
  check('«Sigue» con el que llevas a medias', /Sigue donde lo dejaste.*Leer la rareza y el número.*Identificar cartas.*pantalla 4 de 9/.test(r.seguir || ''), r.seguir)
  check('seis mundos, con nombre corto, su Pokémon y su color', r.mundos.length === 6 && r.mundos.map((m) => m.n).join('|') === 'Primeros pasos|Identificar cartas|Comprar y vender|Historia|¿Real o fake?|Mazos y estrategia' && r.mundos.every((m) => m.arte && m.color), JSON.stringify(r.mundos.map((m) => m.n)))
  check('cada mundo con su aro de hechos', r.mundos[0].aro === '2/3' && r.mundos[5].aro === '1/4' && r.mundos[0].sub === '3 cursos · 2 hechos', JSON.stringify(r.mundos[0]))
  check('lo nuevo de las dos últimas semanas, marcado', r.mundos[0].nuevo === 'Nuevo' && r.mundos[2].nuevo === 'Nuevo' && r.mundos[5].nuevo === '2 nuevos' && r.mundos[1].nuevo === '', JSON.stringify(r.mundos.map((m) => m.nuevo)))
  check('sin buscador en Cursos', r.lupa === true)
  check('nada se sale de la pantalla', r.ancho)

  console.log(`── 4. Un tema (${d}) ──`)
  await p.click('.ac-mundo[data-ac-tema="mazos"]')
  await p.waitForSelector('.ac-camino', { timeout: 5000 }).catch(() => {})
  await p.waitForTimeout(300)
  r = await p.evaluate(() => ({
    url: location.pathname + location.search,
    titulo: document.querySelector('.ac-tema-cab h2')?.textContent,
    cifras: document.querySelector('.ac-tema-cifras')?.textContent.replace(/\s+/g, ' ').trim(),
    tramos: [...document.querySelectorAll('.ac-tramo')].map((t) => t.textContent).join('|'),
    nodos: [...document.querySelectorAll('.ac-nivel')].map((a) => ({ t: a.querySelector('b').textContent, chip: a.querySelector('.ac-chip')?.textContent || '', bola: a.querySelector('.ac-bola').className, href: a.getAttribute('href') })),
    detalle: (() => { const d = document.getElementById('acDetalle'); return d && getComputedStyle(d).display !== 'none' ? d.textContent.replace(/\s+/g, ' ').trim() : '' })(),
    ancho: document.documentElement.scrollWidth <= innerWidth,
  }))
  check('la dirección lleva el tema', r.url === '/cursos?tema=mazos', r.url)
  check('su cabecera: nombre, hechos y oros', r.titulo === 'Mazos y estrategia' && /1 de 4\s*hechos/.test(r.cifras) && /1\s*oro/.test(r.cifras), r.cifras)
  check('el camino por nivel', r.tramos === 'Básico|Intermedio|Avanzado', r.tramos)
  check('el hecho con su medalla, el siguiente «Te toca», el nuevo marcado', r.nodos[0].chip === 'Oro' && /ac-oro/.test(r.nodos[0].bola) && r.nodos[1].chip === 'Te toca' && /ac-toca/.test(r.nodos[1].bola) && r.nodos[2].chip === 'Nuevo', JSON.stringify(r.nodos.map((n) => n.chip)))
  check('cada curso lleva a jugarlo', r.nodos.every((n) => /^\/curso\.html\?slug=mz-/.test(n.href)))
  if (movil) check('en el móvil, sin ficha al lado', r.detalle === '')
  else {
    check('en el PC, la ficha del que te toca al lado', /Charizard ex: el plan de juego.*9 preguntas.*Intermedio.*Bronce.*Plata.*Oro.*Leer la guía.*Jugar/.test(r.detalle), r.detalle)
    await p.click('.ac-nivel[data-ac-curso="mz-4"]')
    await p.waitForTimeout(200)
    const otra = await p.evaluate(() => ({ url: location.pathname + location.search, det: document.getElementById('acDetalle').textContent }))
    check('  …y tocar otro lo enseña ahí, sin irse', /Leer el meta de un torneo/.test(otra.det) && /tema=mazos/.test(otra.url))
  }
  check('nada se sale de la pantalla', r.ancho)

  console.log(`── 5. Volver (${d}) ──`)
  await p.goBack()
  await p.waitForSelector('.ac-mundo', { timeout: 4000 }).catch(() => {})
  check('«atrás» vuelve a los temas', await p.evaluate(() => document.querySelectorAll('.ac-mundo').length === 6 && location.pathname === '/cursos' && location.search === ''))
  await p.goBack()
  await p.waitForSelector('#apLista', { timeout: 4000 }).catch(() => {})
  check('  …y otra vez, a Guías', await p.evaluate(() => !!document.getElementById('apLista') && !document.querySelector('.ac-mundo') && /^\/aprender/.test(location.pathname)))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 6. Sin cuenta, y entrando directo a un tema ──')
{
  const ctx = await contexto(b, true, 'none', SEMILLA)
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => { if (!/Transition was aborted/.test(String(e))) errores.push(String(e)) })
  // El enlace de antes (?ver=cursos) entra en Cursos y se queda en /cursos.
  await p.goto(`${BASE}/aprender.html?ver=cursos`, { waitUntil: 'networkidle' })
  const r = await p.evaluate(() => ({
    pest: location.pathname === '/cursos' && document.querySelectorAll('.ac-mundo').length === 6 ? 'cursos' : location.pathname,
    seguir: !!document.querySelector('.ac-seguir'),
    aros: document.querySelectorAll('.ac-aro').length,
    banda: document.getElementById('apCifras').textContent.replace(/\s+/g, ' ').trim(),
    sub: document.querySelector('.ac-mundo small')?.textContent,
  }))
  r.banda = await banda(p)
  check('entra en Cursos, sin «Sigue» ni aros, y la banda solo cuenta cursos', r.pest === 'cursos' && !r.seguir && r.aros === 0 && r.banda === '13 cursos' && r.sub === '3 cursos', JSON.stringify(r))
  await p.goto(`${BASE}/cursos?tema=real-fake`, { waitUntil: 'networkidle' })
  const t = await p.evaluate(() => ({ h: document.querySelector('.ac-tema-cab h2')?.textContent, toca: document.querySelectorAll('.ac-chip-toca').length, n: document.querySelectorAll('.ac-nivel').length }))
  check('directo a un tema: su camino, sin «Te toca» (no sabemos qué llevas)', t.h === '¿Real o fake?' && t.n === 2 && t.toca === 0, JSON.stringify(t))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n❌ FALLAN ${fails}` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
