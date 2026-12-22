// Tanda 1653 — En la app: la ficha de una carta cabe en una pantalla y lo demás va plegado
// (js/app-ficha.js), las pestañas de arriba con su icono (js/app-pestanas.js) y el modo ligero.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
console.log('— Puro')
const { datosALaVista } = await import(`${RAIZ}/js/app-ficha.js`)
const { aTirones } = await import(`${RAIZ}/js/app-marco.js`)
const { ICONOS } = await import(`${RAIZ}/js/app-pestanas.js`)
const { icons } = await import(`${RAIZ}/js/icons.js`)
ck('a la vista, solo rareza, energía e ilustrador', datosALaVista([{ rotulo: 'Salió', valor: 'x' }, { rotulo: 'Rareza', valor: 'Común' }, { rotulo: 'Ilustrador', valor: '' }]).map((x) => x.rotulo).join() === 'Rareza')
ck('a tirones: un tercio de los cuadros lentos; uno suelto, no', aTirones([50, 16, 50, 16, 50, 16]) && !aTirones([50, 16, 16, 16, 16, 16]) && !aTirones([90, 90]))
ck('todos los iconos de las pestañas existen', Object.values(ICONOS).every((n) => typeof icons[n] === 'function'), Object.values(ICONOS).filter((n) => !icons[n]))

const b = await chromium.launch()
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/cartas?set=sv08'); await p.espera("d.querySelector('.mc-bolsillo-enlace')"); await p.toca('.mc-bolsillo-enlace')
    await p.espera("d.getElementById('mcEditor')?.open && d.querySelectorAll('.app-ficha-datos span').length >= 2"); await p.waitForTimeout(900)
    let r = await p.D("const h = d.getElementById('mcEditor'), v = (s) => [...h.querySelectorAll(s)].filter((x) => x.checkVisibility({ contentVisibilityAuto: true })).length; const m = h.querySelector('.app-ficha-plegado summary').getBoundingClientRect(); return { alto: h.scrollHeight - h.clientHeight, mas: m.top < w.innerHeight, tabla: v('#mcEdTabla .mc-atrib'), ataques: v('.app-ficha-mas > *'), datos: [...h.querySelectorAll('.app-ficha-datos > span')].map((x) => x.textContent.trim()), pedido: h.querySelector('.app-ficha-mas').childElementCount }")
    ck('la ficha cabe casi entera sin bajar, y no pide lo que no se ve', r.alto < 160 && !r.tabla && !r.ataques && r.pedido === 0 && r.datos.length >= 2, r)
    await p.toca('.app-ficha-plegado summary'); await p.espera("d.querySelector('.app-ficha-mas').childElementCount > 0").catch(() => {}); await p.waitForTimeout(500)
    r = await p.D("const h = d.getElementById('mcEditor'); return { filas: [...h.querySelectorAll('#mcEdTabla .mc-atrib')].filter((x) => x.getClientRects().length).length, mas: h.querySelector('.app-ficha-mas').childElementCount }")
    ck('«Más información» trae los datos y lo de la ficha completa', r.filas >= 4 && r.mas >= 1, r)
    await p.toca('#mcEdSiguiente'); await p.waitForTimeout(900)
    ck('otra carta empieza plegada', await p.D("return !d.querySelector('.app-ficha-plegado').open"))
    ck('sin errores (la hoja)', !p.err.length, p.err)
    await p.ir('/carta/charizard-ex-sv08-1'); await p.espera("d.querySelector('.app-ficha-mas-boton')")
    r = await p.D("const v = () => [...d.querySelectorAll('.carta-datos')].some((x) => x.getClientRects().length); const a = v(); d.querySelector('.app-ficha-mas-boton').click(); return { antes: a, luego: v() }")
    ck('/carta, igual: plegada hasta que se toca', !r.antes && r.luego, r)
    ck('sin errores (/carta)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    for (const [u, sel, n] of [['/mi-coleccion?ver=pokedex', '#mcCartasPestanas .seg-btn', 4], ['/mi-coleccion?ver=quiero', '.mc-deseos-seg .seg-btn', 4]]) {
      await p.ir(u); await p.espera(`[...d.querySelectorAll('${sel}')].filter((x) => x.getClientRects().length).length === ${n}`)
      const r = await p.D(`const f = [...d.querySelectorAll('${sel}')].filter((x) => x.getClientRects().length).map((x) => { const i = x.querySelector('.seg-ico svg')?.getBoundingClientRect(), b = x.getBoundingClientRect(); const t = x.querySelector('.seg-txt') || [...x.children].find((y) => y.tagName === 'SPAN' && !/seg-ico|mc-deseos-n/.test(y.className)); const tr = t.getBoundingClientRect(); return { icono: i?.height > 18, texto: tr.width > 10, debajo: tr.top >= i?.bottom - 1, alto: b.height, cabe: b.right <= w.innerWidth + 1 } }); return f`)
      ck(`${u}: icono arriba, nombre debajo y las cuatro a la vista`, r.every((x) => x.icono && x.texto && x.debajo && x.alto >= 44 && x.cabe), r)
    }
    for (const [u, sel] of [['/foro', '.app-vistas [data-vista]'], ['/usuarios', '#communityTabs [data-ctab]'], ['/mensajes', '[data-msg-filtro]']]) {
      await p.ir(u); await p.espera(`d.querySelectorAll('${sel} > .app-pes-ico svg').length >= 3`).catch(() => {})
      ck(`${u}: sus pestañas llevan icono, una vez`, await p.D(`return [...d.querySelectorAll('${sel}')].every((x) => x.querySelectorAll('.app-pes-ico svg').length === 1)`))
    }
    ck('sin errores (pestañas)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: () => localStorage.setItem('pd-app-ligera', '1') })
    await p.ir('/cartas?set=sv08'); await p.espera("d.querySelector('.mc-bolsillo-enlace')"); await p.toca('.mc-bolsillo-enlace'); await p.espera("d.getElementById('mcEditor')?.open"); await p.waitForTimeout(500)
    const r = await p.D("const c = [...d.querySelectorAll('.navbar, .bm, .bm-burbuja, .mc-pestanias')].map((x) => w.getComputedStyle(x).backdropFilter); const f = w.getComputedStyle(d.getElementById('mcEdFondo')); return { c, ligera: d.documentElement.classList.contains('app-ligera'), borroso: f.filter, ancho: f.width }")
    ck('modo ligero: sin cristales, y el fondo se dibuja pequeño', r.ligera && r.c.every((x) => !x || x === 'none') && /blur\(5px\)/.test(r.borroso) && parseFloat(r.ancho) < 60, r)
    ck('sin errores (ligero)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
