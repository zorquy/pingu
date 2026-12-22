// Tanda 1646 — En la app: un torneo con su día en grande y su tabla, Lanzamientos con el logo
// del que viene, y el perfil con sus partes como pantallas (js/app-vistas.js).
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
console.log('— Puro')
const { resumenDeParte } = await import(`${RAIZ}/js/app-vistas.js`)
ck('el resumen de una parte', resumenDeParte('aprender', { guides: 4, logros: 1 }) === '4 guías · 1 logro' && resumenDeParte('jugar', {}) === '' && resumenDeParte('comunidad', { foro: 2 }) === '2 en el foro')

const b = await chromium.launch()
console.log('— La app')
const ANCHO = "d.documentElement.scrollWidth <= w.innerWidth"
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/perfil'); await p.espera("d.querySelectorAll('.app-parte').length === 3 && /foro/.test(d.querySelector('.app-partes').textContent) && d.querySelector('.vitrina-carta')")
    const r = await p.D(`const c = (s) => d.querySelector(s)?.getBoundingClientRect(), a = c('#heroAvatar'), v = c('.vitrina-carta')
      return { centro: Math.abs(a.left + a.width / 2 - w.innerWidth / 2), vitrina: v.top, alto: w.innerHeight, pest: c('#profileTabs').height, partes: [...d.querySelectorAll('.app-parte')].map((x) => x.textContent.trim()), abajo: c('.app-partes').top > v.top, titulo: c('.vitrina-cabeza h2').width, ancho: ${ANCHO} }`)
    ck('la foto en el centro y la vitrina a la vista sin bajar', r.centro < 2 && r.vitrina < r.alto * 0.7 && r.titulo > 40, r)
    ck('sin fila de pestañas; las otras tres partes, en filas con sus números', !r.pest && r.abajo && /Aprender.*logros/.test(r.partes[0]) && /Jugar.*3 torneos/.test(r.partes[1]) && /Comunidad.*foro/.test(r.partes[2]) && r.ancho, r)
    await p.toca('.app-parte[data-parte="jugar"]'); await p.espera("/parte=1/.test(w.location.search) && d.documentElement?.classList.contains('app-perfil-parte')")
    await p.waitForTimeout(900)
    const q = await p.D("return { cab: d.querySelector('.bm-cab-titulo')?.dataset.nombre, hero: d.getElementById('profileHero').getBoundingClientRect().height, torneos: Boolean(d.getElementById('ptab-torneos')?.classList.contains('active')), partes: d.querySelectorAll('.app-parte').length }")
    ck('«Jugar» entra como una pantalla suya, sin la cabecera del perfil', q.cab === 'Jugar' && !q.hero && q.torneos && !q.partes, q)
    await p.evaluate(() => PokeDocMarco.volver()); await p.espera("d.querySelector('.app-parte') && !/parte=1/.test(w.location.search)").catch(() => {})
    ck('«atrás» vuelve al perfil', await p.D("return w.location.pathname === '/perfil' && !w.location.search.includes('parte')"), await p.D('return w.location.href'))
    ck('sin errores (perfil)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/usuario/Misty'); await p.espera("d.querySelector('.app-parte')")
    ck('el de otra persona: sus partes, con «Más de su perfil»', await p.D("return d.querySelector('.app-partes h2').textContent === 'Más de su perfil' && [...d.querySelectorAll('.app-parte')].every((a) => a.getAttribute('href').startsWith('/usuario/Misty?'))"), await p.D("return d.querySelector('.app-partes').outerHTML.slice(0, 300)"))
    await p.ir('/lanzamientos'); await p.espera("d.querySelector('.lanz-cartel .app-lanz-fondo') && d.querySelector('.lanz-fila')")
    const r = await p.D(`const c = (s) => d.querySelector(s).getBoundingClientRect(); return { arriba: c('.lanz-cartel').top < c('.lanz-banda').top && c('.lanz-banda').top < c('.lanz-fila').top, boton: c('.lanz-avisar').width, fila: c('.lanz-fila').height, izq: c('.lanz-fila strong').left, n: d.querySelectorAll('.lanz-fila').length, ancho: ${ANCHO} }`)
    ck('el que viene arriba, con «Avísame» a lo ancho; los demás, en filas', r.arriba && r.boton > 340 && r.fila < 96 && r.izq < 140 && r.n >= 3 && r.ancho, r)
    ck('sin errores (persona y lanzamientos)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/torneo?slug=liga-fdn-otono'); await p.espera("d.querySelectorAll('.tficha-dato').length === 4")
    const r = await p.D(`const c = (s) => d.querySelector(s).getBoundingClientRect(), f = [...d.querySelectorAll('.tficha-dato')].map((x) => Math.round(x.getBoundingClientRect().top)); return { dia: parseFloat(w.getComputedStyle(d.querySelector('.tficha-dato b')).fontSize), tres: new Set(f.slice(1)).size === 1 && f[0] < f[1], avatar: c('#torneoAvatar').width, ancho: ${ANCHO} }`)
    ck('el día en grande y las otras tres cifras, en una línea', r.dia >= 24 && r.tres && !r.avatar && r.ancho, r)
    // Con partidas jugadas, la tabla (aquí, puesta a mano): las cuatro primeras y la tuya.
    await p.D("const fila = (n, quien, pts, yo) => `<tr class=\"${yo ? 'torneo-fila-yo' : ''}\"><td><span class=\"torneo-pos\">${n}</span></td><td><span class=\"torneo-clasif-quien\"><span class=\"mini-avatar\">${quien[0]}</span><span><button data-historial=\"x\">${quien}</button> <span>Top 4</span></span></span></td><td><strong>${pts}</strong></td></tr>`; d.getElementById('clasificacionContenido').innerHTML = '<table><tbody>' + [['Misty', 12], ['Lance', 10], ['Cynthia', 9], ['Serena', 7], ['Gary', 6], ['Ash', 4]].map(([q, n], i) => fila(i + 1, q, n, q === 'Ash')).join('') + '</tbody></table>'")
    await p.espera("d.querySelectorAll('.app-tabla li').length === 5").catch(() => {})
    const t = await p.D("return [...d.querySelectorAll('.app-tabla li')].map((x) => x.className + '|' + x.textContent)")
    ck('la tabla en Resumen: cuatro y tú, sin las chapas', t.length === 5 && t[0] === '|1MMisty12 pts' && t[4] === 'yo|6AAsh4 pts', t)
    await p.D("d.querySelector('.app-tabla button').click()"); await p.waitForTimeout(400)
    ck('y «Clasificación» abre la entera', await p.D("return d.querySelector('[data-pestana=clasificacion]').getAttribute('aria-current') === 'page'"))
    ck('sin errores (torneo)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
