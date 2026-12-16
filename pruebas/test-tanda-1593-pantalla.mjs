// Tanda 1593 — el editor de cursos que se ve como el curso (la F de «Cursos por
// temas»). En /admin → editor → Curso: la TIRA con las pantallas en orden (con
// el % de aciertos de cada pregunta ya respondida), la PALETA de piezas que
// añade detrás de la elegida, ordenar con el teclado (Alt + flechas) y el MÓVIL
// con la pantalla elegida tal cual, que no guarda nada (curso.html?vista=editor).
import { chromium, BASE } from './fixtures-app.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const SAL = process.env.SALIDA || '/tmp'

const BLOQUES = [
  { type: 'hook', headline: '¿Es real o fake?', text: 'Vamos a verlo' },
  { type: 'concept', title: 'El brillo', text: 'Las falsas brillan raro' },
  { type: 'quiz', question: '¿Qué mirarías primero?', options: ['El borde', 'El precio', 'La caja'], answer: 0, explanation: 'El borde dice mucho' },
  { type: 'truefalse', statement: 'Las falsas pesan igual', answer: false, explanation: 'Pesan menos' },
]
const semillas = (stats) => ({
  __FAKE_SESSION__: 'admin-1',
  __FAKE_PERFIL__: { is_admin: true },
  __FAKE_GUIAS__: [{ id: 'g-curso', slug: 'curso-prueba', title: 'Detectar cartas falsas', kind: 'guide', level: 'beginner', estimated_mins: 6, review_status: 'approved', published_at: new Date().toISOString(), author_id: 'admin-1', blocks: BLOQUES, reference_blocks: [{ type: 'richtext', html: '<p>La guía.</p>' }] }],
  __FAKE_FILAS__: { question_stats: stats },
})

const b = await chromium.launch()

// Las claves de las dos preguntas, como las calcula el curso.
let claves = []
{
  const p = await b.newPage()
  await p.goto(`${BASE}/aprender.html`, { waitUntil: 'domcontentloaded' })
  claves = await p.evaluate(async (bs) => { const J = await import('/js/curso-juego.js'); return bs.map((x) => J.claveDePregunta(x)) }, BLOQUES)
  await p.close()
}
const STATS = [
  { guide_id: 'g-curso', question_key: claves[2], times_answered: 40, times_correct: 12 }, // 30 %: en rojo
  { guide_id: 'g-curso', question_key: claves[3], times_answered: 5, times_correct: 5 }, // pocas: no se enseña
]

const abrir = async (ancho) => {
  const page = await b.newPage({ viewport: { width: ancho, height: 1000 } })
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) window[k] = v }, semillas(STATS))
  await page.goto(`${BASE}/admin/editor-guia.html?id=g-curso`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  await page.click('[data-etab="course"]')
  await page.waitForTimeout(1800)
  return { page, errores }
}
const tira = (page) => page.evaluate(() => [...document.querySelectorAll('#cevTira [data-cev-i]')].map((x) => ({ t: x.querySelector('.cev-txt b')?.textContent, on: x.classList.contains('on'), pct: x.querySelector('.cev-pct')?.textContent || '', tono: x.querySelector('.cev-pct')?.className || '' })))
const vista = async (page) => (await page.frameLocator('#cevVista').locator('#cursoStage').innerText({ timeout: 8000 }).catch((e) => 'ERR ' + e.message))

console.log('── 1. El PC ancho: tira, paleta y móvil ──')
{
  const { page, errores } = await abrir(1440)
  let t = await tira(page)
  check('la tira tiene las cuatro pantallas, en orden, y la primera elegida', t.length === 4 && t[0].on && /Gancho|Hook|Portada|Inicio/i.test(t[0].t || '') !== null, JSON.stringify(t))
  check('la pregunta respondida por 40 sale con su 30 % en rojo', /30 %/.test(t[2].pct) && /mal/.test(t[2].tono), JSON.stringify(t[2]))
  check('  …y la de 5 respuestas no dice porcentaje (pocas)', t[3].pct === '', JSON.stringify(t[3]))
  const cab = await page.locator('#blockEditorList .block-editor-item').nth(2).locator('.cev-pct').innerText().catch(() => '')
  check('  …y el formulario de esa pregunta lo dice en su cabecera', /30 % aciertos/.test(cab), cab)
  const piezas = await page.evaluate(() => [...document.querySelectorAll('#cevPaleta .cev-grupo-t')].map((x) => x.textContent))
  check('la paleta tiene «Explicar» y «Preguntar»', piezas.join() === 'Explicar,Preguntar', piezas.join())
  check('el móvil de al lado se ve', await page.locator('#cevVista').isVisible())
  let v = await vista(page)
  check('el móvil enseña la portada del curso', /Detectar cartas falsas/.test(v) && /¿Es real o fake\?/.test(v), v.slice(0, 160))
  await page.screenshot({ path: `${SAL}/1593-pc.png` })

  // Elegir la tercera: el móvil enseña la pregunta y el formulario se marca.
  await page.click('#cevTira [data-cev-i="2"]')
  await page.waitForTimeout(900)
  v = await vista(page)
  check('al tocar la pregunta, el móvil la enseña', /¿Qué mirarías primero\?/.test(v) && /El borde/.test(v), v.slice(0, 160))
  check('  …y su formulario queda marcado', await page.locator('#blockEditorList .block-editor-item').nth(2).evaluate((n) => n.classList.contains('cev-elegido')))

  // Escribir en el formulario cambia la tira y el móvil.
  const campo = page.locator('#blockEditorList .block-editor-item').nth(2).locator('.be-field[data-f="question"]')
  await campo.fill('¿Qué miras antes de nada?')
  await page.waitForTimeout(900)
  v = await vista(page)
  t = await tira(page)
  check('escribir la pregunta la cambia en el móvil', /¿Qué miras antes de nada\?/.test(v), v.slice(0, 160))

  // Añadir una pieza: va detrás de la elegida y queda elegida.
  await page.click('#cevPaleta [data-cev-anadir="tip"]')
  await page.waitForTimeout(900)
  t = await tira(page)
  check('la pieza nueva entra detrás de la elegida (la 4.ª) y queda elegida', t.length === 5 && t[3].on, JSON.stringify(t.map((x) => x.t)))

  // Ordenar con el teclado: Alt + ← la sube una.
  await page.focus('#cevTira [data-cev-i="3"]')
  await page.keyboard.press('Alt+ArrowLeft')
  await page.waitForTimeout(600)
  const orden = await page.evaluate(() => [...document.querySelectorAll('#blockEditorList .be-type')].map((s) => s.value))
  check('Alt + ← la pone delante de la pregunta (también en los formularios)', orden.join() === 'hook,concept,tip,quiz,truefalse', orden.join())
  // Quitar un bloque desde su formulario: la tira se entera sola.
  await page.locator('#blockEditorList .remove-block').first().click()
  await page.waitForTimeout(600)
  t = await tira(page)
  check('al quitar un bloque, la tira se queda en cuatro', t.length === 4, t.length)
  check('el móvil no guarda nada (ni respuestas ni progreso)', await page.frameLocator('#cevVista').locator('html').evaluate(() => document.documentElement.classList.contains('vista-editor')))
  check('sin errores', !errores.length, errores.join(' | '))
  await page.close()
}

console.log('── 2. Responder en el móvil del editor no cuenta en las cifras ──')
{
  const { page } = await abrir(1440)
  await page.click('#cevTira [data-cev-i="2"]')
  await page.waitForTimeout(900)
  const fr = page.frameLocator('#cevVista')
  await fr.locator('button:has-text("El precio")').first().click()
  await page.waitForTimeout(900)
  const r = await fr.locator('html').evaluate(() => ({
    franja: !document.getElementById('cursoFranja')?.classList.contains('hidden'),
    rpcs: (window.__RPCS__ || []).map((x) => x.nombre + JSON.stringify(x.args)),
  }))
  check('se puede responder en la vista previa (sale la franja del porqué)', r.franja, JSON.stringify(r))
  // El `xp_sumar` de 5 es la racha diaria, que suma cualquier página con sesión
  // al abrirse (gamification.js); no es de responder.
  const deResponder = r.rpcs.filter((n) => n !== 'xp_sumar{"p_cuanto":5}')
  check('  …y no llama a record_question_answer ni suma XP por responder', !deResponder.length, deResponder.join())
  await page.close()
}

console.log('── 3. Pantalla estrecha: sin móvil, sin desbordar ──')
{
  const { page, errores } = await abrir(1024)
  check('en 1024 px no sale el móvil (quitaría sitio a los formularios)', !(await page.locator('#cevVista').isVisible()))
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check('sin desbordar a lo ancho', sobra <= 0, sobra)
  check('sin errores', !errores.length, errores.join(' | '))
  await page.close()
}

await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
