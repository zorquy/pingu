// Tanda 1660 — En la app: un curso como un juego, una partida con la mesa a pantalla completa, un
// ilustrador con sus cartas en abanico (js/app-cartas.js) y envío y pagos en tres filas.
import { readFileSync } from 'node:fs'
import { abrirApp, chromium } from './app-marco-fixture.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const { columnasDe, turnoDeLaCuenta } = await import(`${RAIZ}/js/app-cartas.js`)
ck('respuestas cortas de dos en dos; largas, una debajo de otra', columnasDe(['4', '6', '7', '10']) === 2 && columnasDe(['Verdadero', 'Falso']) === 2 && columnasDe(['Corta', 'Una respuesta que no cabe en medio móvil']) === 1 && columnasDe(['a', 'b', 'c', 'd', 'e']) === 1)
ck('por qué turno va', turnoDeLaCuenta('Turno 6 · jugada 80 de 177', '13 turnos · 177 jugadas') === 'Turno 6 de 13' && turnoDeLaCuenta('Preparación · jugada 4 de 177', '') === 'Preparación')
const curso = () => {
  const q = { type: 'quiz', question: '¿Cuántas cartas de Premio pones al empezar la partida?', options: ['4 cartas', '6 cartas', '7 cartas', '10 cartas'], correct_index: 1, explanation: 'Seis, boca abajo.' }
  for (const g of window.__FAKE_GUIAS__ || []) { g.blocks = [q, { ...q, question: '¿Qué robas al empezar tu turno?', options: ['Una carta de tu mazo, siempre que te quede alguna', 'Dos cartas'], correct_index: 0 }]; g.course_blocks = g.blocks; g.course = g.blocks }
  try { localStorage.setItem('pd-app-abanico-172', JSON.stringify([1, 2, 3, 4, 5].map((n) => `https://assets.tcgdex.net/en/sv/sv08/${n}/low.webp`))) } catch {}
}
const b = await chromium.launch()
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: curso })
    await p.evaluate(() => { window.__V__ = 0 })
    await p.ir('/curso.html?slug=como-empezar', 1200); await p.espera("d.querySelector('.quiz-option')"); await p.waitForTimeout(900)
    let r = await p.D("const R = (s) => d.querySelector(s).getBoundingClientRect(); const O = [...d.querySelectorAll('.quiz-option')].map((x) => x.getBoundingClientRect()); return { dos: Math.abs(O[0].top - O[1].top) < 2 && O[2].top > O[0].bottom, alto: O[0].height, cabe: O[3].bottom <= R('.curso-footer').top + 2, preg: R('.block-question').bottom <= O[0].top, salir: d.getElementById('btnBack').getAttribute('aria-label'), abanico: d.querySelectorAll('.app-abanico img').length, bien: (() => { const F = [...d.querySelectorAll('.app-abanico img')].map((x) => x.getBoundingClientRect()); return F.every((x, i) => (!i || x.left > F[i - 1].left + 30) && x.top > R('#btnBack').bottom - 14 && x.bottom <= R('.block-question').top + 12) })(), desborda: d.documentElement.scrollWidth > w.innerWidth }")
    ck('el curso: cartas, pregunta y cuatro respuestas grandes, sin bajar', r.dos && r.alto >= 96 && r.cabe && r.preg && r.salir === 'Salir' && r.abanico === 5 && r.bien && !r.desborda, r)
    const arriba = await p.D("return d.querySelector('.quiz-option').getBoundingClientRect().top")
    await p.toca('.quiz-option[data-index="1"]'); await p.waitForTimeout(700)
    ck('las respuestas no se mueven al contestar', Math.abs(arriba - await p.D("return d.querySelector('.quiz-option').getBoundingClientRect().top")) < 2)
    r = await p.D("const f = d.querySelector('.curso-footer'); return { bien: d.querySelector('.quiz-option.correct').dataset.index, fondo: w.getComputedStyle(f).backgroundColor, texto: d.getElementById('cursoFranja').innerText, seguir: d.getElementById('btnContinue').disabled }")
    ck('al acertar, la tira verde con el porqué y seguir', r.bien === '1' && r.fondo === 'rgb(23, 112, 74)' && /Seis, boca abajo/.test(r.texto) && !r.seguir, r)
    await p.toca('#btnContinue'); await p.waitForTimeout(700)
    ck('las respuestas largas, una debajo de otra', await p.D("const O = [...d.querySelectorAll('.quiz-option')].map((x) => x.getBoundingClientRect()); return O.length === 2 && O[1].top >= O[0].bottom"))
    ck('sin errores (curso)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/repeticiones', 1500); await p.D("[...d.querySelectorAll('button')].find((x) => /Ejemplo/.test(x.textContent)).click()"); await p.espera("d.documentElement.classList.contains('app-rep')"); await p.waitForTimeout(1200)
    let r = await p.D("const j = d.querySelector('.rep-juego').getBoundingClientRect(), c = d.querySelector('.rep-controles').getBoundingClientRect(), t = d.getElementById('repTapete').getBoundingClientRect(); return { llena: j.top === 0 && j.height === w.innerHeight && j.width === w.innerWidth, mandos: c.bottom <= w.innerHeight && c.top >= t.bottom - 1, t: d.querySelector('.app-rep-cab b').textContent, menu: d.querySelector('.bm')?.offsetHeight || 0, nav: d.querySelector('.navbar').offsetHeight, jugar: d.querySelector('.rep-ctrl-principal').offsetWidth }")
    ck('la mesa llena la pantalla, con los mandos debajo', r.llena && r.mandos && !r.menu && !r.nav && r.jugar >= 64 && /^(Preparación|Turno \d+ de \d+)$/.test(r.t), r)
    await p.D("const a = d.querySelector('[data-accion=\"reproducir\"][aria-label=\"Pausa\"]'); a?.click()"); await p.waitForTimeout(200)
    const antes = await p.D("return Number(d.getElementById('repProgreso').value)")
    await p.D("const m = d.getElementById('repTapete'); const T = (x) => new w.Touch({ identifier: 1, target: m, clientX: x, clientY: 300 }); m.dispatchEvent(new w.TouchEvent('touchstart', { touches: [T(300)], changedTouches: [T(300)], bubbles: true })); m.dispatchEvent(new w.TouchEvent('touchend', { touches: [], changedTouches: [T(180)], bubbles: true }))"); await p.waitForTimeout(200)
    ck('deslizar pasa a la jugada siguiente', await p.D(`return Number(d.getElementById('repProgreso').value) === ${antes} + 1`))
    await p.toca('.app-rep-cab [data-que=mas]'); await p.waitForTimeout(300)
    r = await p.D("return { mesa: d.getElementById('repTapete').offsetHeight, guardar: [...d.querySelectorAll('.rep-cab-acciones button')].filter((x) => x.offsetHeight).length, numeros: d.getElementById('repNumeros').offsetHeight, volver: d.querySelector('.app-rep-vuelta').offsetHeight }")
    ck('en los tres puntos, guardar, compartir y los números', !r.mesa && r.guardar >= 2 && r.numeros > 0 && r.volver >= 50, r)
    await p.toca('.app-rep-vuelta'); await p.waitForTimeout(200); await p.toca('.app-rep-cab [data-que=cerrar]'); await p.waitForTimeout(500)
    ck('la equis vuelve a la lista', await p.D("return !d.documentElement.classList.contains('app-rep') && d.getElementById('repPegar').offsetHeight > 0"))
    ck('sin errores (partida)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/ilustrador/5ban-graphics', 1200); await p.espera("d.querySelector('.app-il-abanico img')")
    let r = await p.D("return { t: d.getElementById('ilCifras').textContent, n: d.querySelectorAll('.app-il-abanico img').length, boton: d.getElementById('ilAlbum')?.textContent, gris: [...d.querySelectorAll('.il-carta:not(.tengo) img')].every((x) => /grayscale\\(1\\)/.test(w.getComputedStyle(x).filter)), color: [...d.querySelectorAll('.il-carta.tengo img')].every((x) => w.getComputedStyle(x).filter === 'none'), cab: d.querySelector('.bm-cab-titulo').dataset.nombre }")
    ck('el ilustrador: abanico, cuántas tienes y las que faltan en gris', /^Tienes \d+ de sus \d+ cartas$/.test(r.t) && r.n === 3 && r.boton === 'Hacer su álbum' && r.gris && r.color && r.cab === 'Ilustrador', r)
    await p.ir('/ajustes?ver=direccion', 1200); await p.espera("d.querySelectorAll('.aja-envio-fila').length === 3 && d.getElementById('ajDirForm') && d.getElementById('ajCobroForm')")
    const v = "[...d.querySelectorAll('.aja-envio input')].filter((x) => x.offsetHeight).length"
    r = await p.D(`return { campos: ${v}, filas: [...d.querySelectorAll('.aja-envio-fila b')].map((x) => x.textContent).join() }`)
    ck('envío y pagos: tres filas y ningún formulario abierto', r.campos === 0 && r.filas === 'Dirección,Bizum,PayPal', r)
    await p.toca('[data-pago=bizum]'); await p.waitForTimeout(200)
    ck('Bizum abre solo lo suyo', await p.D(`return ${v} === 1 && d.querySelector('[data-cobro-ajuste="bizum"]').offsetHeight > 0`))
    await p.D("const i = d.querySelector('[data-cobro-ajuste=\"bizum\"]'); i.value = '600112233'; d.getElementById('ajCobroForm').requestSubmit()"); await p.waitForTimeout(900)
    r = await p.D(`const f = d.querySelector('[data-pago=bizum]'); return { t: f.innerText.replace(/\\s+/g, ' '), campos: ${v} }`)
    ck('al guardar se cierra y la fila lo dice, tapado', /600 ··· ·33/.test(r.t) && /Cambiar/.test(r.t) && r.campos === 0, r)
    ck('sin errores (ilustrador y envío)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Todo bien')
process.exit(fails ? 1 : 0)
