// Tanda 1645 — Lo que toca, en grande, en la app: el reto siguiente, la carta que buscas y
// los cruces (js/app-vistas.js).
import { readFileSync } from 'node:fs'
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
console.log('— Puro')
const { fraseDeRetos } = await import(`${RAIZ}/js/app-vistas.js`)
ck('la frase de los retos', fraseDeRetos(6) === 'Seis retos para hoy' && fraseDeRetos(4) === 'Te quedan cuatro' && fraseDeRetos(1) === 'Te queda uno' && /hechos/.test(fraseDeRetos(0)))
const tablon = readFileSync(`${RAIZ}/js/mi-coleccion/tablon.js`, 'utf8')
ck('la web no enseña la frase: solo la lleva escrita', /data-frase/.test(tablon) && !/data-frase/.test(readFileSync(`${RAIZ}/css/mi-coleccion.css`, 'utf8')))

const b = await chromium.launch()
const conCruce = eval(readFileSync(new URL('./test-tanda-1636.mjs', import.meta.url), 'utf8').match(/^const conCruce = (.*)$/m)[1])
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/retos'); await p.espera("d.querySelector('.app-siguiente')")
    const mirar = `const c = (s) => d.querySelector(s)?.getBoundingClientRect(), g = c('.app-siguiente'), o = [...d.querySelectorAll('.rt-reto:not(.app-siguiente, .app-hecho)')].map((x) => x.getBoundingClientRect()), h = [...d.querySelectorAll('.app-hecho')].map((x) => x.getBoundingClientRect().top)
      return { frase: d.querySelector('.app-rt-frase b').textContent, id: d.querySelector('.app-siguiente')?.id, alto: g?.height, otros: o.map((x) => Math.round(x.height)), primero: g && o.every((x) => x.top > g.top), abajo: h.every((t) => o.every((x) => x.top < t)), boton: d.querySelector('.app-siguiente') && w.getComputedStyle(d.querySelector('.app-siguiente'), '::after').content, uno: d.querySelectorAll('.app-siguiente').length }`
    let r = await p.D(mirar)
    ck('el primero, en grande con «Jugar», y los otros cinco en filas', r.uno === 1 && r.id === 'rtCarta' && r.alto > 220 && r.otros.length === 5 && r.otros.every((x) => x < 100) && r.primero && r.boton === '"Jugar"', r)
    ck('los seis por hacer', r.frase === 'Seis retos para hoy', r)
    await p.D("for (const i of ['rtCartaEstado', 'rtOrdenaEstado']) { const e = d.getElementById(i); e.classList.add('hecho'); e.textContent = 'Hecho · 4 intentos' } d.getElementById('rtSiluetaEstado').textContent = 'A medias · 1 intento'")
    await p.espera("d.querySelector('.app-siguiente')?.id === 'rtSilueta'").catch(() => {})
    r = await p.D(mirar)
    ck('el que dejaste a medias manda; los hechos, abajo', r.id === 'rtSilueta' && r.boton === '"Seguir"' && r.abajo && r.frase === 'Te quedan cuatro', r)
    await p.D("for (const e of d.querySelectorAll('.rt-reto-estado')) e.classList.add('hecho')"); await p.espera("!d.querySelector('.app-siguiente')").catch(() => {})
    ck('con los seis hechos no hay uno en grande', !(await p.D("return d.querySelectorAll('.app-siguiente').length")) && /hechos/.test(await p.D("return d.querySelector('.app-rt-frase b').textContent")))
    ck('sin errores (retos)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/buscar?q=ex'); await p.espera("/Tienes/.test(d.querySelector('.app-primera-anadir')?.textContent || '')")
    const r = await p.D(`const f = d.querySelector('.app-primera-caja .bs-foto').getBoundingClientRect(), i = [...d.querySelectorAll('.bs-rejilla .bs-baldosa')].filter((x) => x.getBoundingClientRect().width).map((x) => Math.round(x.getBoundingClientRect().top))
      return { ancho: f.width, datos: d.querySelector('.app-primera-datos').textContent, boton: d.querySelector('.app-primera-anadir').textContent, fila: new Set(i).size === 1 && i.length, tambien: d.querySelectorAll('.app-tambien').length, primeras: d.querySelectorAll('.app-primera').length }`)
    ck('la primera carta, en grande con su precio y «Tienes 2 · Añadir»', r.ancho > 140 && /Charizard ex.*173,38/.test(r.datos) && r.boton === 'Tienes 2 · Añadir' && r.primeras === 1, r)
    ck('las demás, en una fila; y lo que no son cartas, bajo «También»', r.fila >= 3 && r.tambien === 1, r)
    await p.toca('.app-primera-anadir'); await p.espera("d.querySelector('dialog[open]')").catch(() => {})
    ck('«Añadir» abre la hoja sin salir de Buscar', await p.D("return Boolean(d.querySelector('dialog[open]')) && w.location.pathname === '/buscar'"), await p.D('return w.location.href'))
    await p.D("const i = d.getElementById('searchInput'); d.querySelector('dialog[open]')?.close(); i.value = 'pikachu'; i.dispatchEvent(new w.Event('input', { bubbles: true }))")
    await p.espera("/Pikachu/.test(d.querySelector('.app-primera-datos')?.textContent || '')").catch(() => {})
    ck('al escribir otra cosa cambia la grande', await p.D("return d.querySelectorAll('.app-primera').length === 1 && /Pikachu/.test(d.querySelector('.app-primera-datos')?.textContent || '')"))
    ck('sin errores (buscar)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: conCruce })
    await p.ir('/mi-coleccion?ver=mercado'); await p.espera("[...d.querySelectorAll('[data-deseos-vista=cruces]')].some((x) => x.getClientRects().length)"); await p.D("[...d.querySelectorAll('[data-deseos-vista=cruces]')].find((x) => x.getClientRects().length).click()"); await p.espera("d.querySelector('.mc-cruce-t .mc-cruce-carta')?.getClientRects().length")
    const r = await p.D(`const f = d.querySelector('.mc-cruce-t'), v = (s) => { const x = f.querySelector(s).getBoundingClientRect(); return x.width > 2 && x.height > 2 }
      return { frase: w.getComputedStyle(f.querySelector('.mc-cruce-cabeza'), '::after').content, carta: f.querySelector('.mc-cruce-carta').getBoundingClientRect().width, proponer: v('[data-proponer]'), sobre: v('[data-escribir]'), pild: [...d.querySelectorAll('.mc-deseos-seg .seg-btn')].filter((x) => x.getClientRects().length).map((x) => x.textContent.trim().replace(/\\s+/g, ' ')), ancho: d.documentElement.scrollWidth <= w.innerWidth }`)
    ck('las cartas a su tamaño y una frase', r.carta > 85 && /Ganas 17,27/.test(r.frase) && r.sobre && !r.proponer && r.ancho, r)
    await p.toca('.mc-cruce-t .mc-cruce-carta'); await p.espera("d.querySelector('dialog[open]')").catch(() => {})
    ck('tocar la fila, también en una carta, propone', await p.D("return /[Pp]ropon|Cartas/.test(d.querySelector('dialog[open]')?.textContent || '') && !/\\/carta\\//.test(w.location.pathname)"), await p.D("return d.querySelector('dialog[open]')?.id + ' ' + w.location.href"))
    ck('sin errores (cruces)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
