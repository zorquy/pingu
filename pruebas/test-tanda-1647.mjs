// Tanda 1647 — Gente, Mazos, Partidas y Torneos en la app (js/app-listas.js).
import { readFileSync } from 'node:fs'
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
const b = await chromium.launch()
const conCruce = eval(readFileSync(new URL('./test-tanda-1636.mjs', import.meta.url), 'utf8').match(/^const conCruce = (.*)$/m)[1])
const ANCHO = 'd.documentElement.scrollWidth <= w.innerWidth'
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: conCruce })
    const puro = await p.evaluate(async () => {
      const { personasQueCruzan, fraseDePersona } = await import('/js/app-listas.js')
      const l = personasQueCruzan([{ user_id: 'a', card_id: '1' }, { user_id: 'a', card_id: '1' }, { user_id: 'b', card_id: '1' }, { user_id: 'b', card_id: '2' }, { user_id: 'b', card_id: '3' }, { user_id: 'yo', card_id: '1' }], [{ user_id: 'a', card_id: '9' }], 'yo')
      return [l.map((x) => x.id).join(), fraseDePersona(l[0]), fraseDePersona(l[1])]
    })
    ck('primero quien da y busca; las repetidas y tú, fuera', puro[0] === 'a,b' && puro[1] === 'Da 1 que buscas · busca 1 de las tuyas' && puro[2] === 'Da 3 que buscas', puro)
    await p.ir('/usuarios'); await p.espera("d.querySelectorAll('.app-gente-lista .com-persona-vitrina img').length === 3")
    let r = await p.D(`return { cruza: d.querySelector('[data-app-gente=cruza]').classList.contains('active'), quien: d.querySelector('.app-gente-lista').textContent.replace(/\\s+/g, ' ').trim(), todos: d.getElementById('userDirectoryGrid').getClientRects().length, busca: d.querySelector('#ctab-users .search-input-wrap').getClientRects().length, ancho: ${ANCHO} }`)
    ck('se abre por quien se cruza contigo', r.cruza && /Misty ?Da 3 que buscas · busca 2 de las tuyas/.test(r.quien) && !r.todos && !r.busca && r.ancho, r)
    await p.toca('[data-ctab=users]'); await p.D("d.getElementById('userSearchInput').value = 'lan'; d.getElementById('userSearchInput').dispatchEvent(new w.Event('input', { bubbles: true }))"); await p.waitForTimeout(500)
    r = await p.D("const v = [...d.querySelectorAll('#userDirectoryGrid .com-persona')].filter((x) => x.getClientRects().length); return { n: v.length, quien: v[0]?.textContent.replace(/\\s+/g, ' ').trim(), aro: v[0]?.style.getPropertyValue('--aro'), chapa: v[0]?.querySelector('.nivel-chapa')?.getClientRects().length }")
    ck('«Gente» y el buscador, como siempre; el nivel, en el aro', r.n === 1 && /Lance/.test(r.quien) && r.aro && !r.chapa, r)
    ck('sin errores (gente)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/mazos'); await p.espera("d.querySelectorAll('.app-primero .app-abanico img').length >= 2")
    const r = await p.D(`const t = [...d.querySelectorAll('.cm-mazo-tarjeta')], c = (e) => e.getBoundingClientRect(); return { uno: d.querySelectorAll('.app-primero').length, alto: t.map((x) => Math.round(c(x).height)), letra: parseFloat(w.getComputedStyle(t[0].querySelector('.cm-mazo-nombre')).fontSize), probar: t.map((x) => c(x.querySelector('.cm-mazo-probar')).width > 0), pisa: c(t[0].querySelector('.cm-mazo-nombre')).top - Math.max(...[...t[0].querySelectorAll('.app-abanico img')].map((x) => c(x).top + x.offsetHeight)), ancho: ${ANCHO} }`)
    ck('el primero en grande y los demás en una línea', r.uno === 1 && r.alto[0] > 300 && r.alto[1] < 110 && r.letra >= 30 && r.probar[0] && !r.probar[1] && r.ancho, r)
    ck('sin errores (mazos)', !p.err.length, p.err)
    await p.ir('/torneos'); await p.espera("d.querySelector('.tdest') && d.querySelector('.tf')")
    const t = await p.D(`const s = d.querySelector('.tdest-nombre'), f = d.querySelector('.tf-fecha').getBoundingClientRect(); return { letra: parseFloat(w.getComputedStyle(s.querySelector('a')).fontSize), seg: d.getElementById('torneosSeg').getClientRects().length, fecha: f.width, fila: d.querySelector('.tf').getBoundingClientRect().height, ancho: ${ANCHO} }`)
    ck('tu próximo en grande, la agenda en filas y las vistas a mano (1658)', t.letra >= 30 && t.seg && t.fecha === 52 && t.fila < 120 && t.ancho, t)
    await p.D("d.querySelector('[data-vista-lista=hechos]').click()"); await p.waitForTimeout(500)
    ck('en «Terminados», las vistas se ven para poder volver', await p.D("return d.getElementById('torneosSeg').getClientRects().length > 0"))
    ck('sin errores (torneos)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/mis-partidas'); await p.espera("d.querySelector('.pr-anillo') && d.querySelectorAll('.app-parte').length === 4")
    const r = await p.D(`const v = (s) => d.querySelector(s)?.getClientRects().length || 0; return { pct: parseFloat(w.getComputedStyle(d.querySelector('.pr-anillo b')).fontSize), pest: v('#partidasTabs'), estrella: v('.pr-estrella'), empates: v('.pr-e'), rivales: d.querySelectorAll('.pr-rival').length, ancho: ${ANCHO} }`)
    ck('el porcentaje en grande, sin pestañas y sin contar cero empates', r.pct >= 60 && !r.pest && !r.estrella && !r.empates && r.rivales >= 4 && r.ancho, r)
    const antes = await p.evaluate(() => PokeDocMarco.aqui.pila.length)
    await p.toca('.app-parte[href*="ver=stats"]'); await p.espera("/ver=stats/.test(w.location.search)")
    await p.espera("d.getElementById('vista-stats')?.classList.contains('active') && d.querySelector('.bm-cab-titulo')?.dataset.nombre").catch(() => {})
    const q = await p.D("return { cab: d.querySelector('.bm-cab-titulo')?.dataset.nombre, volver: d.querySelector('.bm-cab-volver')?.getClientRects().length, stats: d.getElementById('vista-stats').classList.contains('active'), pest: d.getElementById('partidasTabs').getClientRects().length, burbuja: d.querySelector('.bm-burbuja')?.getClientRects().length || 0 }")
    ck('«Estadísticas» entra encima, con su nombre y su «‹»', q.cab === 'Estadísticas' && q.volver && q.stats && !q.pest && !q.burbuja && (await p.evaluate(() => PokeDocMarco.aqui.pila.length)) === antes + 1, q)
    await p.evaluate(() => PokeDocMarco.volver()); await p.espera("d.querySelector('.app-parte')").catch(() => {})
    ck('«atrás» vuelve al resumen', await p.D("return !/parte=1/.test(w.location.search)"))
    ck('sin errores (partidas)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
