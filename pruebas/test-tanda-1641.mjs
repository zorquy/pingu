// Tanda 1641 — Meta como parte de Jugar y en una lista, el final de una guía y escribirla.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
const b = await chromium.launch()
const PARTES = "return [...d.querySelectorAll('.bm-burbuja > a')].filter((x) => x.offsetWidth).map((x) => x.innerText.trim() + (x.hasAttribute('aria-current') ? '*' : ''))"
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: () => { const R = ['Charizard', 'Dragapult', 'Lugia'].map((n, i) => ({ arquetipo: 'a' + i, nombre: n + ' ex', iconos: [n.toLowerCase()], mazos: 40 - i, top8: 2, cuota: 20 - i, cuota_anterior: 18, victorias: 50, derrotas: 40, empates: 2, porcentaje_victorias: 52, torneos: 3, listas: 4 })); window.__RPC_RESPUESTAS__ = { ...(window.__RPC_RESPUESTAS__ || {}), meta_resumen: (a) => { window.__PIDE__ = a; return R }, meta_totales: [{ torneos: 12, mazos: 480, listas: 480 }] } } })
    await p.evaluate(() => PokeDocMarco.abrir('/meta')); await p.espera("d.querySelector('.meta-fila') && d.querySelectorAll('.bm-burbuja > a').length")
    const n = await p.D(PARTES)
    ck('Jugar: Torneos, Meta, Mazos y Partidas; estás en Meta', n.join() === 'Torneos,Meta*,Mazos,Partidas', n)
    const m = await p.D("const v = (s) => d.querySelector(s)?.getBoundingClientRect().height || 0; const F = [...d.querySelectorAll('.meta-fila')].map((x) => x.getBoundingClientRect()); return { pest: v('.jugar-pestanas'), filtros: v('.meta-filtros-cab'), menus: d.querySelectorAll('.app-menus select').length, top: F[0].top, alto: F[0].height, ancho: d.documentElement.scrollWidth }")
    ck('una línea de menús y la lista empieza arriba', !m.pest && !m.filtros && m.menus === 3 && m.top < 190 && m.alto < 100 && m.ancho <= 412, m)
    await p.D("const s = d.querySelectorAll('.app-menus select')[1]; s.value = '1'; s.dispatchEvent(new w.Event('change', { bubbles: true }))"); await p.waitForTimeout(500)
    ck('cambiar de dónde salen pulsa el botón de la página', await p.D("return /fuente=oficial/.test(w.location.search) && d.querySelectorAll('.app-menus select')[1].value === '1'"), await p.D('return w.location.search'))
    await p.D("[...d.querySelectorAll('.bm-burbuja > a')].find((x) => /Mazos/.test(x.textContent)).click()"); await p.espera("/^\\/mazos/.test(w.location.pathname) && d.querySelectorAll('.bm-burbuja > a').length")
    ck('en Mazos, Mazos y no Meta', (await p.D(PARTES)).join() === 'Torneos,Meta,Mazos*,Partidas', await p.D(PARTES))
    ck('sin errores', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/guia/como-empezar'); await p.espera("d.querySelector('.app-curso') && d.querySelector('.guide-forum')")
    // La guía de la prueba no llega ni a una pantalla.
    await p.D("const x = d.createElement('div'); x.style.height = '2200px'; d.querySelector('.gf').before(x)"); await p.waitForTimeout(500)
    const an = "return d.querySelector('.app-curso').getBoundingClientRect().width"
    const antes = await p.D(an)
    await p.D("d.querySelector('.gf').scrollIntoView({ block: 'center', behavior: 'instant' })"); await p.waitForTimeout(700)
    ck('al acabar, «Hacer el curso» a lo ancho', antes < 170 && (await p.D(an)) > 340, [antes, await p.D(an)])
    const o = await p.D("const y = (s) => d.querySelector(s).getBoundingClientRect().top; return [y('.gf-servido'), y('.gf-autor'), y('.guide-forum'), d.querySelector('.guia-mas-tema:not(.hidden)') ? y('.guia-mas-tema') : 1e6]")
    ck('si te ha servido, quién la escribe, los comentarios y más', o.every((x, i) => !i || x > o[i - 1]), o)
    await p.ir('/editor-guia')
    const e = await p.D("return { nombre: d.querySelector('.bm-cab-titulo')?.dataset.nombre, bm: d.querySelector('.bm')?.offsetHeight || 0, h1: d.querySelector('#editorTitle').offsetHeight, volver: !!d.querySelector('.bm-cab-volver')?.offsetWidth }")
    ck('escribir una guía: pantalla propia, con su nombre y su «‹»', e.nombre === 'Escribir una guía' && !e.bm && !e.h1 && e.volver, e)
    ck('sin errores', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
