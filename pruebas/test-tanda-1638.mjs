// Tanda 1638 — La regla de la app: un margen, cinco letras, la burbuja con nombres (cuatro
// como mucho), Inicio sin burbuja y deslizar entre las partes de una sección.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
console.log('— Puro')
const { cambiaDeParte } = await import(`${RAIZ}/js/app-deslizar.js`)
ck('un tercio o un golpe rápido, sí; un poco despacio, no', cambiaDeParte({ dx: -150, ms: 900, ancho: 400 }) && cambiaDeParte({ dx: 60, ms: 90, ancho: 400 }) && !cambiaDeParte({ dx: -60, ms: 600, ancho: 400 }))
const b = await chromium.launch()
// Un dedo de mentira, dentro de la página que se ve.
const DEDO = `const [de, a, ms = 80, suelta = true] = arg; const el = d.querySelector('main h1, main h2, main p') || d.querySelector('main');
  const y = 400; const T = (tipo, x) => { const t = new w.Touch({ identifier: 1, target: el, clientX: x, clientY: y }); el.dispatchEvent(new w.TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [t], changedTouches: [t] })) };
  T('touchstart', de); return (async () => { for (let i = 1; i <= 6; i++) { T('touchmove', de + (a - de) * i / 6); await new Promise((r) => setTimeout(r, ms / 6)) } if (suelta) T('touchend', a) })()`
console.log('— La app')
const NOMBRES = `return [...d.querySelectorAll('.bm-burbuja > a, .mc-pestanias > :is(a, button)')].filter((x) => x.offsetWidth).map((x) => x.innerText.trim())`
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.espera("/^Hola, /.test(d.querySelector('.app-titulo, .app-titulo-mini')?.textContent.trim())").catch(() => {})
    ck("Inicio, con tu nombre (y desde la 1658, con su burbuja)", await p.D("return Boolean(d.querySelector('.bm-burbuja')?.offsetWidth) && /^Hola, /.test(d.querySelector('.app-titulo, .app-titulo-mini')?.textContent.trim())"))
    await p.evaluate(() => PokeDocMarco.abrir('/aprender')); await p.espera("d.querySelector('.bm-burbuja a')")
    const n = await p.D(NOMBRES)
    ck('Aprender: las partes, por su nombre y sin más de cuatro', n.length >= 3 && n.length <= 4 && n.every(Boolean) && !n.includes('Guardados'), n)
    ck('con su icono encima del nombre (1643)', await p.D("return [...d.querySelectorAll('.bm-burbuja > a')].filter((x) => x.offsetWidth).every((a) => { const i = a.querySelector('svg').getBoundingClientRect(); const t = a.querySelector('.bm-texto, span')?.getBoundingClientRect(); return i.width > 15 && t && t.top >= i.bottom - 1 })"))
    const medidas = await p.D("const c = d.querySelector('main .container') || d.querySelector('main'); return { m: w.getComputedStyle(c).paddingLeft, may: [...d.querySelectorAll('main *')].filter((x) => x.offsetWidth && w.getComputedStyle(x).textTransform === 'uppercase').length }")
    ck('16 de margen y nada en mayúsculas', medidas.m === '16px' && !medidas.may, medidas)
    // Deslizar, con la pantalla ya puesta (1657: la de antes espera debajo hasta que está vestida)
    await p.waitForFunction(() => document.querySelectorAll('.tj.ve').length === 1)
    await p.D(DEDO, [300, 200, 200, false])
    const m = await p.evaluate(() => { const L = [...document.querySelectorAll('iframe')].filter((f) => f.parentElement.style.clipPath || f.parentElement.classList.contains('ve')); return { n: L.length, recorte: L.some((f) => /inset/.test(f.parentElement.style.clipPath)), mueve: PokeDocMarco.tarjeta.f.contentDocument.querySelector('main').style.transform } })
    ck('mientras se arrastra asoma la de al lado', m.n === 2 && m.recorte && /-/.test(m.mueve), m)
    await p.evaluate(() => { const d = PokeDocMarco.tarjeta.f.contentDocument, w = d.defaultView; const el = d.querySelector('main'); const t = new w.Touch({ identifier: 1, target: el, clientX: 290, clientY: 400 }); d.querySelector('main h1, main h2, main p').dispatchEvent(new w.TouchEvent('touchcancel', { bubbles: true, touches: [], changedTouches: [t] })) })
    await p.espera("!d.querySelector('main').style.transform").catch(() => {})
    ck('si se suelta sin llegar, se queda', await p.D("return /aprender/.test(w.location.pathname) && !d.querySelector('main').style.transform"))
    await p.D(DEDO, [330, 90]); await p.espera("/cursos/.test(w.location.pathname)")
    ck('de Guías a Cursos, deslizando', true)
    await p.waitForTimeout(500)
    ck('y no queda nada movido ni recortado', await p.evaluate(() => !PokeDocMarco.tarjeta.el.style.clipPath && !PokeDocMarco.tarjeta.f.contentDocument.querySelector('main').style.transform))
    await p.D(DEDO, [90, 330]); await p.espera("/aprender/.test(w.location.pathname)")
    ck('y de vuelta', true)
    await p.waitForTimeout(500); await p.D(DEDO, [90, 330]); await p.waitForTimeout(500)
    ck('en la primera no hay más a la izquierda', await p.D("return /aprender/.test(w.location.pathname) && !d.querySelector('main').style.transform"))
    await p.ir('/noticias')
    ck('Noticias, otra parte de Inicio (1658)', await p.evaluate(() => PokeDocMarco.activa === 'Inicio' && !PokeDocMarco.aqui.pila.length))
    ck('sin errores', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.evaluate(() => PokeDocMarco.abrir('/mi-coleccion')); await p.espera("d.querySelector('.mc-pestanias.bm-con-ajenas .mc-pestania.activa')"); await p.waitForTimeout(1500)
    const n = await p.D(NOMBRES)
    ck('Colección: cuatro partes con nombre, y Buscar en la lupa', n.length <= 4 && n.every(Boolean) && !n.includes('Buscar'), n)
    const antes = await p.D("return d.querySelector('.mc-pestania.activa').dataset.pestania")
    await p.D(DEDO, [330, 90]); await p.waitForTimeout(900)
    const despues = await p.D("return { a: d.querySelector('.mc-pestania.activa')?.dataset.pestania, sin: ![...d.querySelectorAll('main *')].some((x) => x.style.transform.includes('translateX(')) }")
    ck('deslizar cambia de pestaña', despues.a && despues.a !== antes && despues.sin, { antes, despues })
    ck('sin errores', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
