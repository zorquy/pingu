// Tanda 1654 — En la app: el álbum a pantalla completa con sus botones abajo (js/app-album.js),
// «Quiero» y «Doy» de dos en dos con quién la da (js/app-deseos.js) e ilustradores con sus cartas.
import { readFileSync } from 'node:fs'
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
console.log('— Puro')
const { fraseDelAlbum } = await import(`${RAIZ}/js/app-album.js`)
const { tituloDeDeseos, lineaDeDeseos, quienLaTiene } = await import(`${RAIZ}/js/app-deseos.js`)
ck('la línea del álbum junta lo que llevas y lo que falta', fraseDelAlbum('10 de 12', 'Te faltan 2. Completarlo costaría unos 11,50 € en Cardmarket (tendencia).') === '10 de 12 · te faltan 2, unos 11,50 €' && fraseDelAlbum('11 de 12', 'Te faltan 1. Todavía no hay precio') === '11 de 12 · te falta 1' && fraseDelAlbum('12 de 12', 'Lo tienes completo.') === '12 de 12 · completo' && fraseDelAlbum('1', '') === '1 carta')
ck('el título dice cuántas tienes a tu alcance', tituloDeDeseos('quiero', 3, 2) === '2 de 3, a tu alcance' && tituloDeDeseos('quiero', 3, 0) === 'Buscas 3 cartas' && tituloDeDeseos('quiero', 1, 1) === 'La tienes a tu alcance' && tituloDeDeseos('doy', 2, 1) === 'Alguien busca 1 de 2')
ck('si no se sabe quién las da, no se dice que nadie', lineaDeDeseos('quiero', null, '3 €') === '3 € en total' && lineaDeDeseos('quiero', 0, '') === 'Nadie las da todavía')
ck('con una persona, su nombre; con más, cuántas', quienLaTiene('quiero', 1, 'Misty') === 'La da Misty' && quienLaTiene('doy', 3, 'Misty') === 'La buscan 3')

const conAlbum = () => { if (window.__FAKE_ALBUMES__) Object.assign(window.__FAKE_ALBUMES__[0], { rejilla: '3x3', paginas: 4, tapa: 'azul', cartas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => ({ id: 'sv08-' + n })) }) }
const conCruce = eval(readFileSync(new URL('./test-tanda-1636.mjs', import.meta.url), 'utf8').match(/^const conCruce = (.*)$/m)[1])
const b = await chromium.launch()
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: conAlbum })
    await p.ir('/mi-coleccion?ver=carpetas'); await p.espera("d.querySelector('#mcAlbumesRejilla [data-album]')")
    await p.toca('#mcAlbumesRejilla [data-album]'); await p.waitForTimeout(600); await p.espera("d.querySelector('.app-alb-barra button') && /faltan 2/.test(d.querySelector('.app-alb-linea')?.textContent || '')")
    let r = await p.D("const B = [...d.querySelectorAll('.app-alb-barra button')], h = d.querySelector('.mc-hoja').getBoundingClientRect(); return { u: w.location.search, n: B.map((x) => x.textContent.trim()), alto: Math.min(...B.map((x) => x.offsetHeight)), hoja: h.width, ancho: w.innerWidth, burbuja: Boolean([...d.querySelectorAll('.mc-pestanias, .bm-burbuja, .app-crear')].find((x) => x.offsetWidth)), cab: Boolean(d.querySelector('#mcAlbHerramientas').offsetWidth), desborda: d.documentElement.scrollWidth > w.innerWidth + 1 }")
    ck('un álbum se abre como pantalla suya, con su página a lo ancho', /album=alb-1/.test(r.u) && /parte=1/.test(r.u) && r.hoja > r.ancho - 40 && !r.burbuja && !r.cab && !r.desborda, r)
    ck('abajo, tres botones con nombre y «Más»', r.n.length === 4 && r.n[0] === 'Añadir' && r.n[3] === 'Más' && r.alto >= 48, r)
    await p.D("const el = d.getElementById('mcAlbArchivador').querySelector('.mc-bolsillo'); const t = (tipo, x) => { const o = new w.Touch({ identifier: 1, target: el, clientX: x, clientY: 300 }); el.dispatchEvent(new w.TouchEvent(tipo, { bubbles: true, touches: tipo === 'touchend' ? [] : [o], changedTouches: [o] })) }; w.__t = t; t('touchstart', 300); t('touchmove', 280); t('touchmove', 180)")
    ck('la página sigue al dedo', await p.D("return d.querySelector('.mc-archivador').style.transform") === 'translateX(-120px)')
    await p.D("w.__t('touchend', 180)"); await p.waitForTimeout(500)
    r = await p.D("const h = d.querySelector('.mc-hoja'); return { h: h.getAttribute('aria-label'), t: d.querySelector('.mc-archivador').style.transform }")
    ck('y al soltar pasa a la siguiente', r.h === 'Página 2' && !r.t, r)
    await p.D("const el = d.querySelector('.mc-hoja'); const t = (tipo, x) => { const o = new w.Touch({ identifier: 1, target: el, clientX: x, clientY: 300 }); el.dispatchEvent(new w.TouchEvent(tipo, { bubbles: true, touches: tipo === 'touchend' ? [] : [o], changedTouches: [o] })) }; t('touchstart', 300); t('touchmove', 270); t('touchend', 270)"); await p.waitForTimeout(400)
    ck('un toque corto no la pasa y vuelve a su sitio', await p.D("return d.querySelector('.mc-hoja').getAttribute('aria-label') + d.querySelector('.mc-archivador').style.transform") === 'Página 2')
    await p.toca('.app-alb-barra button:last-child'); await p.waitForTimeout(400)
    r = await p.D("const V = [...d.querySelectorAll('.app-alb-hoja > *')].filter((x) => x.offsetHeight); return { open: d.querySelector('.app-alb-hoja').open, t: V.map((x) => x.textContent.replace(/\\s+/g, ' ').trim()), alto: Math.min(...V.map((x) => x.offsetHeight)) }")
    ck('en «Más», lo demás; y lo que ya está abajo no se repite', r.open && r.t.length >= 6 && !r.t.some((x) => x === 'Añadir' || /^Llenar/.test(x)) && r.alto >= 48, r)
    await p.toca('.app-alb-hoja #mcAlbSeleccionar'); await p.waitForTimeout(300)
    r = await p.D("return { hoja: d.querySelector('.app-alb-hoja').open, barra: d.querySelector('.app-alb-barra').offsetHeight, sel: Boolean(d.querySelector('#mcAlbSel .mc-sel-abajo').offsetHeight) }")
    ck('seleccionando, la barra deja sitio a la de selección', !r.hoja && !r.barra && r.sel, r)
    ck('sin errores (álbum)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: conCruce })
    await p.ir('/mi-coleccion?ver=quiero'); await p.espera("d.querySelector('.mc-deseo-quien[data-app]')")
    const mide = "const R = d.querySelector(REJ), C = [...R.querySelectorAll('.mc-merc')].map((x) => x.getBoundingClientRect()); const q = R.querySelector('.mc-deseo-quien'); return { cab: [...d.querySelectorAll('.app-des-cab')].filter((x) => x.offsetHeight).map((x) => x.textContent), dos: Math.abs(C[0].top - C[1].top) < 2 && C[0].width > w.innerWidth * 0.4, chapa: w.getComputedStyle(q, '::before').content, nota: Boolean([...d.querySelectorAll('.mc-quiero-nota, .mc-doy-nota')].find((x) => x.offsetHeight)), desborda: d.documentElement.scrollWidth > w.innerWidth + 1 }"
    let r = await p.D(mide.replace('REJ', "'#mcQuieroRejilla'"))
    ck('«Quiero»: arriba lo que tienes a tu alcance, dos por fila y con quién la da', r.cab.length === 1 && /alcance/.test(r.cab[0]) && r.dos && /La da \w+/.test(r.chapa) && !r.nota && !r.desborda, r)
    await p.toca('.mc-deseos-seg [data-deseos-vista=doy]'); await p.espera("d.querySelector('#mcDoyRejilla .mc-deseo-quien[data-app]')")
    r = await p.D(mide.replace('REJ', "'#mcDoyRejilla'"))
    ck('«Doy» igual, con quién la busca y sin el título de «Quiero»', r.cab.length === 1 && /Alguien busca/.test(r.cab[0]) && r.dos && /La busca/.test(r.chapa) && !r.nota && !r.desborda, r)
    ck('sin errores (deseos)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/mi-coleccion?ver=ilustradores&parte=1'); await p.espera("d.querySelector('.vi-app small') && /de \\d/.test(d.querySelector('.vi-app small').textContent)")
    const r = await p.D("const a = d.querySelector('.vi-app'); return { t: d.querySelector('.bm-cab-titulo').dataset.nombre, cab: d.querySelector('.app-des-cab').textContent, fotos: a.querySelectorAll('img').length, alto: a.offsetHeight, href: a.getAttribute('href'), cajas: d.querySelectorAll('.vc-cifras, .vi-cifra').length, desborda: d.documentElement.scrollWidth > w.innerWidth + 1 }")
    ck('cada ilustrador, con tres cartas suyas y la fila entera se toca', r.t === 'Tus ilustradores' && /firma \d+ de tus \d+/.test(r.cab) && r.fotos === 3 && r.alto >= 100 && /^\/ilustrador\//.test(r.href) && !r.cajas && !r.desborda, r)
    ck('sin errores (ilustradores)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
