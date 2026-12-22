// Tanda 1651 — En la app: Estadísticas con la ganancia en grande y Movimientos con la que más
// se mueve arriba (js/app-cifras.js), como pantallas suyas.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
console.log('— Puro')
const { conOtras, anchosDeBalance, estadisticasHtml, primeraMovidaHtml, filaDeMovidaDeLaApp } = await import(`${RAIZ}/js/app-cifras.js`)
const euros = (n) => `${n} €`
ck('más de seis se juntan en «Otras», y no se pierde ninguna', conOtras([['a', 5], ['b', 4], ['c', 3], ['d', 2], ['e', 1], ['f', 1], ['g', 1]]).at(-1).join() === 'Otras,2' && conOtras([['a', 1], ['b', 1]]).length === 2)
ck('las barras van a escala, y la pequeña deja sitio a su cifra', anchosDeBalance(50, 100).pagado === 50 && anchosDeBalance(1, 100).pagado === 38 && anchosDeBalance(200, 100).valor === 50)
const vacio = estadisticasHtml({ balance: { hayBalance: false }, nombreDe: () => '', euros })
ck('sin nada apuntado, dice cómo hacerlo en vez de un cero', /Apuntar lo que pagué/.test(vacio) && !/gordo/.test(vacio))
const pierde = estadisticasHtml({ balance: { hayBalance: true, copias: 1, pagado: 10, valor: 4, diferencia: -6 }, nombreDe: () => '', euros })
ck('si pierdes, se dice', /−6 €/.test(pierde) && /has perdido con la carta/.test(pierde))
const mala = { carta: { id: 'x-1', name: '<b>x</b>' }, cambio: 2, pct: null, antes: 1, ahora: 3 }
ck('un nombre raro no se cuela, y sin porcentaje sale en euros', !/<b>x<\/b>/.test(primeraMovidaHtml(mala, { nombre: '<b>x</b>', euros, cuando: 'este mes' }) + filaDeMovidaDeLaApp(mala, { nombre: '<b>x</b>', euros })) && /\+2 €/.test(filaDeMovidaDeLaApp(mala, { nombre: 'x', euros })))

const b = await chromium.launch()
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/mi-coleccion?ver=resumen'); await p.espera("d.querySelector('[data-ir-a=estadisticas], [data-ir-pestania=estadisticas]')")
    await p.toca('[data-ir-a=estadisticas], [data-ir-pestania=estadisticas]'); await p.waitForTimeout(600); await p.espera("d.querySelector('.app-cif-gordo')")
    let r = await p.D("const f = [...d.querySelectorAll('.app-cif-carta img')].map((x) => x.getBoundingClientRect()); return { u: w.location.search, gordo: d.querySelector('.app-cif-gordo').textContent, tam: parseFloat(w.getComputedStyle(d.querySelector('.app-cif-gordo')).fontSize), tres: f.length, fila: new Set(f.map((x) => Math.round(x.top))).size, trozos: d.querySelectorAll('.app-cif-cinta i').length, ley: d.querySelectorAll('.app-cif-ley li').length, viejas: d.querySelectorAll('.mc-diapo, .mc-resumen-caja').length, ancho: d.documentElement.scrollWidth <= w.innerWidth, titulo: d.querySelector('.bm-cab-titulo')?.dataset.nombre, miga: d.querySelectorAll('#mcVistaVolver').length ? d.querySelector('#mcVistaVolver').getClientRects().length + d.querySelector('.mc-pestanias').getClientRects().length : 9 }")
    ck('desde el Panel se abre como pantalla suya, con lo ganado en grande', /ver=estadisticas/.test(r.u) && /parte=1/.test(r.u) && /^[+−]\d/.test(r.gordo) && r.tam >= 40 && r.titulo === 'Estadísticas' && !r.miga, r)
    ck('tres cartas a la vista y una sola barra, con su leyenda', r.tres === 3 && r.fila === 1 && r.trozos === r.ley && r.trozos >= 2 && !r.viejas && r.ancho, r)
    await p.D('w.scrollTo(0, 700)'); await p.waitForTimeout(600)
    ck('al bajar, el título sigue siendo el suyo', await p.D("return d.querySelector('.bm-cab-titulo').dataset.nombre") === 'Estadísticas')
    await p.toca('.app-cif-carta'); await p.espera("d.getElementById('mcEditor')?.open || d.querySelector('.fr-dialogo[open], dialog[open]')").catch(() => {})
    ck('una carta abre su ficha', await p.D("return Boolean(d.querySelector('dialog[open]'))"))
    ck('sin errores (estadísticas)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/mi-coleccion?ver=movimientos&parte=1'); await p.espera("d.querySelector('.app-mov-primera')")
    let r = await p.D("const c = d.querySelector('.app-mov-primera img').getBoundingClientRect(); return { ancho: c.width, filas: d.querySelectorAll('.app-mov-fila').length, viejas: d.querySelectorAll('.mc-movida-foto').length, mandos: d.getElementById('mcMovMandos').getClientRects().length, sale: d.documentElement.scrollWidth <= w.innerWidth, alto: Math.min(...[...d.querySelectorAll('.app-mov-fila, .mc-valor-rango, .app-mov-mas')].map((x) => x.getBoundingClientRect().height)), repetida: [...d.querySelectorAll('.app-mov-fila')].some((x) => x.dataset.carta === d.querySelector('.app-mov-primera').dataset.carta) }")
    ck('la que más se mueve en grande y las demás en filas, sin repetirla', r.ancho >= 130 && r.filas >= 1 && !r.viejas && !r.mandos && r.sale && r.alto >= 44 && !r.repetida, r)
    await p.toca('[data-mov-mas]'); await p.waitForTimeout(200)
    ck('los tres puntos sacan los filtros', await p.D("return d.getElementById('mcMovMandos').getClientRects().length") === 1)
    await p.toca('[data-filtro=bajan]'); await p.waitForTimeout(300)
    r = await p.D("return { primera: d.querySelectorAll('.app-mov-primera').length, texto: d.getElementById('mcMovLista').textContent.trim() }")
    ck('sin ninguna que baje no se queda la de antes', r.primera === 0 && /Ninguna/.test(r.texto), r)
    ck('sin errores (movimientos)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
