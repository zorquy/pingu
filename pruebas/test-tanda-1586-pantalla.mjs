// Tanda 1586 — El curso como juego (tanda B de «Cursos por temas», PINGU eligió lo
// recomendado): la portada con lo que te llevas, sin «Anterior», opciones grandes
// que se eligen con el teclado, la franja verde o roja al responder, la escena en
// dos columnas en el PC y, al final, el siguiente curso del tema.
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

const CURSO = [
  { type: 'hook', emoji: 'zap', headline: '¿Listo para tu primera partida?', subtext: 'Vamos.' },
  { type: 'concept', title: 'El mazo', body: 'Un mazo tiene **60 cartas**.' },
  { type: 'quiz', question: '¿Cuántas cartas tiene un mazo?', options: ['40', '50', '60', '75'], correct_index: 2, explanation: 'Siempre 60.' },
  { type: 'quiz', question: '¿Cuántos partidarios por turno?', options: ['Uno', 'Dos'], correct_index: 0, explanation: 'Solo uno.' },
  { type: 'reward' },
]
const FIX = `try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {};
  window.__FAKE_GUIAS__ = window.__FAKE_GUIAS__.map((g) => g.slug === 'como-empezar' ? { ...g, review_status: 'approved', cover_image: 'https://images.tcggo.com/portada.webp', blocks: ${JSON.stringify(CURSO)} } : g);
  window.__FAKE_CIFRAS_CURSOS__ = [{ guide_id: 'guia-1', completados: 214, oros: 61 }];`
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

const b = await chromium.launch()
for (const movil of [true, false]) {
  console.log(`── ${movil ? 'Móvil' : 'PC'} ──`)
  const ctx = await contexto(b, movil, 'user-1', FIX)
  await ctx.route(/images\.tcggo\.com/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }))
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await p.goto(`${BASE}/curso.html?slug=como-empezar`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2500)
  const port = await p.evaluate(() => ({
    titulo: document.querySelector('.curso-portada-titulo')?.textContent,
    chips: [...document.querySelectorAll('.curso-chips span')].map((x) => x.textContent),
    medallas: document.querySelectorAll('.curso-medallas span').length,
    gente: document.querySelector('.curso-portada-gente')?.textContent,
    boton: document.getElementById('btnContinue').textContent.trim(),
  }))
  check('la portada: título de la guía, chips, tres medallas y «Empezar»', port.titulo === 'Cómo empezar a jugar Pokémon TCG' && port.chips.includes('2 preguntas') && port.medallas === 3 && port.boton === 'Empezar', JSON.stringify(port))
  check('  …con cuántos lo han completado', port.gente === '214 lo han completado', port.gente)
  if (!movil) {
    const esc = await p.evaluate(() => { const v = document.querySelector('.curso-vis')?.getBoundingClientRect(); const c = document.querySelector('.curso-col')?.getBoundingClientRect(); return v && c && { v: [Math.round(v.x), Math.round(v.width)], c: [Math.round(c.x), Math.round(c.width)] } })
    check('PC: dos columnas, la imagen a la izquierda y grande', esc && esc.v[1] >= 400 && esc.c[0] > esc.v[0] + esc.v[1] - 10, JSON.stringify(esc))
  }
  await p.click('#btnContinue'); await p.waitForTimeout(800)
  await p.click('#btnContinue'); await p.waitForTimeout(800)
  const anterior = await p.evaluate(() => { const b = document.getElementById('btnPrevious'); return b && b.offsetParent !== null })
  check('sin «Anterior»', !anterior)
  await p.keyboard.press('3'); await p.waitForTimeout(600)
  const bien = await p.evaluate(() => ({ elegida: document.querySelector('.quiz-option.correct')?.textContent.trim(), franja: document.getElementById('cursoFranja')?.className, texto: document.getElementById('cursoFranja')?.textContent.replace(/\s+/g, ' ').trim(), dentro: getComputedStyle(document.querySelector('.quiz-explanation')).display }))
  check('la tecla 3 elige la tercera, y sale la franja verde con el porqué', bien.elegida === '60' && /bien/.test(bien.franja) && /¡Eso es!/.test(bien.texto) && /Siempre 60/.test(bien.texto), JSON.stringify(bien))
  check('  …sin repetir el porqué dentro de la tarjeta', bien.dentro === 'none', bien.dentro)
  await p.click('#btnContinue'); await p.waitForTimeout(800)
  const limpia = await p.evaluate(() => document.getElementById('cursoFranja')?.classList.contains('hidden'))
  check('la franja se va al pasar', limpia)
  await p.locator('.quiz-option').nth(1).click(); await p.waitForTimeout(600)
  const mal = await p.evaluate(() => ({ franja: document.getElementById('cursoFranja')?.className, texto: document.getElementById('cursoFranja')?.textContent }))
  check('fallar: la franja roja con «¡Casi!»', /mal/.test(mal.franja) && /¡Casi!/.test(mal.texto), JSON.stringify(mal))
  for (let i = 0; i < 4; i++) {
    if (await p.locator('#btnContinue:not([disabled]):visible').count()) { await p.click('#btnContinue'); await p.waitForTimeout(900) }
    const o = p.locator('.quiz-option:not([disabled])')
    if (await o.count()) { await o.first().click(); await p.waitForTimeout(600) }
  }
  await p.waitForTimeout(1500)
  const sig = await p.evaluate(() => document.querySelector('#rewardSiguiente a')?.getAttribute('href') || '')
  check('al final, el siguiente curso del tema', /\/curso\.html\?slug=/.test(sig) && !/como-empezar/.test(sig), sig)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
