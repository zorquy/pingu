// Tanda 1639 — Colección y la carta en la app: una sola ficha, la expansión con su color,
// «Filtrar» y la cifra del Panel al pasar el dedo.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
const b = await chromium.launch()
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/cartas?set=sv08'); await p.espera("d.querySelector('.mc-bolsillo-enlace')")
    const e = await p.D("const v = (s) => { const x = d.querySelector(s); return x ? x.getBoundingClientRect().height > 2 : false }; return { logo: v('#mcAlbumLogo img') || v('#mcAlbumLogo'), burbuja: v('.mc-pestanias') || v('.bm-burbuja'), chips: [...d.querySelectorAll('#mcAlbumFiltros .mc-boton-filtro')].filter((x) => x.offsetWidth).map((x) => x.textContent.trim()), titulo: w.getComputedStyle(d.querySelector('.bm-cab-titulo')).opacity }")
    ck('la expansión: sin burbuja y con Filtrar · Todas · Tengo · Me faltan', !e.burbuja && e.chips.join() === 'Filtrar,Todas,Tengo,Me faltan', e)
    const antes = await p.D("return d.querySelectorAll('#mcAlbum .mc-bolsillo').length")
    await p.D("[...d.querySelectorAll('.app-rapidos button')][1].click()"); await p.waitForTimeout(600)
    const t = await p.D("return { n: d.querySelectorAll('#mcAlbum .mc-bolsillo').length, puesto: d.querySelector('.app-rapidos .puesto').textContent, cuenta: d.querySelector('#mcAlbumFiltros [data-todo] b').textContent }")
    ck('«Tengo» deja las que tienes y lo marca', t.n < antes && t.puesto === 'Tengo' && t.cuenta === '1', { antes, t })
    await p.D("d.querySelector('#mcAlbumFiltros [data-todo]').click()"); await p.waitForTimeout(400)
    ck('«Filtrar» abre la hoja entera', await p.D("const h = d.querySelector('#mcAlbumPanelFiltros'); return h.open && [...h.querySelectorAll('[data-hoja]')].filter((x) => x.offsetHeight).length >= 4"))
    await p.D("d.querySelector('#mcAlbumPanelFiltros').close(); d.querySelector('.app-rapidos button').click()"); await p.waitForTimeout(500)
    await p.D("d.querySelector('.mc-bolsillo-enlace').click()"); await p.espera("d.querySelector('#mcEditor').open"); await p.D("d.querySelector('.app-ficha-plegado').open = true"); await p.espera("d.querySelector('.app-ficha-mas .carta-legal, .app-ficha-mas .carta-ataques')")
    await p.waitForTimeout(600)
    const f = await p.D("const r = (s) => d.querySelector(s)?.getBoundingClientRect(); return { completa: r('#mcEdFicha').height, pie: r('.app-ficha-pie').bottom, alto: w.innerHeight, botones: [...d.querySelectorAll('.app-ficha-pie button')].filter((x) => x.offsetWidth).length, precio: r('#mcEdPrecioBloque .pv-tarjeta-tuya .pv-cifra'), ancho: w.innerWidth, chapa: d.querySelector('#mcEditor').scrollWidth <= w.innerWidth + 1 }")
    ck('la ficha: sin «Ficha completa», con lo que la carta hace dentro', f.completa === 0, f)
    ck('los botones, fijos abajo', Math.abs(f.pie - f.alto) < 24 && f.botones >= 4 && f.chapa, f)
    ck('el precio, en el centro', Math.abs((f.precio.left + f.precio.right) / 2 - f.ancho / 2) < 4, f)
    await p.D("d.querySelector('#mcEdMas').click()"); await p.waitForTimeout(700)
    ck('y siguen haciendo lo suyo: suma una', /Tienes 3/.test(await p.D("return d.querySelector('#mcEdTienes').textContent")), await p.D("return d.querySelector('#mcEdTienes').textContent"))
    ck('sin errores', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.evaluate(() => PokeDocMarco.abrir('/mi-coleccion')); await p.espera("d.querySelector('.mc-valor-lienzo[data-lectura]')"); await p.waitForTimeout(1500)
    const LEE = "return d.querySelector('.mc-cartera-cifra').textContent"
    const antes = await p.D(LEE)
    const M = "const l = d.querySelector('.mc-valor-lienzo'), r = l.getBoundingClientRect(); l.dispatchEvent(new w.PointerEvent(arg, { bubbles: true, clientX: r.left + 60, clientY: r.top + 20 }))"
    await p.D(M, 'pointermove'); const dentro = await p.D(LEE)
    await p.D(M, 'pointerup'); const luego = await p.D(LEE)
    ck('al pasar el dedo, la cifra grande dice la de ese día, y al soltar vuelve', dentro !== antes && /€/.test(dentro) && luego === antes, { antes, dentro, luego })
    await p.ir('/carta/charizard-ex-sv08-1'); await p.espera("d.querySelector('.app-ficha-mas-boton')"); await p.toca('.app-ficha-mas-boton'); await p.espera("d.querySelector('#cmPrecios .pv-cifra') && d.querySelector('.carta-datos')?.offsetHeight > 50")
    const c = await p.D("const y = (s) => d.querySelector(s).getBoundingClientRect().top; return { pest: d.querySelector('.carta-pestanas')?.offsetHeight || 0, orden: y('.carta-scan') < y('.carta-cabecera') && y('.carta-cabecera') < y('#cmPrecios') && y('#cmPrecios') < y('.carta-datos') }")
    ck('/carta es la misma ficha: sin pestañas y todo hacia abajo', !c.pest && c.orden, c)
    await p.ir('/foro')
    await p.D("const a = d.createElement('a'); a.href = '/carta/charizard-ex-sv08-1'; a.id = 'pruebaCarta'; a.textContent = 'x'; d.querySelector('main').append(a); a.click()")
    await p.espera("/^\\/carta\\//.test(w.location.pathname)")
    ck('desde el foro, la carta se abre encima y no en otro pop-up', await p.evaluate(() => PokeDocMarco.aqui.pila.length >= 1))
    ck('sin errores', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
