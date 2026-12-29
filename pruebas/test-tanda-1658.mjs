// Tanda 1658 — En la app: Inicio vuelve a llevar su burbuja (Noticias, Próximos, Novedades), con
// las noticias en carrusel y seis temas; Guías por temas en cuadraditos; y los menús de arriba,
// con icono encima del nombre y sin deslizar, en Foro, Gente, Mensajes y Torneos.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
const menu = (sel) => `const L = [...d.querySelectorAll('${sel} > button')].filter((x) => x.offsetWidth).map((x) => { const i = x.querySelector('svg').getBoundingClientRect(), r = x.getBoundingClientRect(); return { t: x.textContent.trim().replace(/\\d+$/, '').trim(), alto: r.height, der: r.right, sobre: i.bottom <= r.top + 40 && Math.abs(i.left + i.width / 2 - r.left - r.width / 2) < 3, corta: x.scrollWidth > x.clientWidth + 1 } }); return { n: L.map((x) => x.t).join(), bien: L.every((x) => x.alto >= 48 && x.sobre && !x.corta && x.der <= w.innerWidth) }`
const b = await chromium.launch()
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.espera("d.querySelector('.app-hoy') && d.querySelector('.bm-burbuja') && d.querySelectorAll('.app-noticia').length > 1 && d.querySelectorAll('#foroVivo li').length > 2")
    let r = await p.D("const t = (s) => d.querySelector(s).getBoundingClientRect().top; return { b: [...d.querySelectorAll('.bm-burbuja-item')].map((x) => x.textContent.trim()).join(), fotos: d.querySelectorAll('.app-noticia-foto').length, orden: t('.app-hoy') < t('.app-noticias') && t('.app-noticias') < t('#foroVivo'), temas: [...d.querySelectorAll('#foroVivo li')].filter((x) => x.offsetHeight).length, dos: new Set([...d.querySelectorAll('#foroVivo li a')].map((a) => a.href)).size }")
    ck('Inicio con su burbuja', r.b === 'Inicio,Noticias,Próximos,Novedades', r)
    ck('las noticias con foto, y debajo tres temas distintos (1736)', r.fotos >= 2 && r.orden && r.temas === 3 && r.dos === 3, r)
    await p.toca('.bm-burbuja-item[href*=lanzamientos]'); await p.waitForTimeout(1500)
    r = await p.evaluate(() => ({ activa: PokeDocMarco.activa, pila: PokeDocMarco.aqui.pila.length, ruta: PokeDocMarco.tarjeta.f.contentWindow.location.pathname }))
    ck('Próximos es otra parte de Inicio, no algo encima', r.activa === 'Inicio' && !r.pila && /lanzamientos/.test(r.ruta), r)
    ck('sin errores (Inicio)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/aprender'); await p.espera("d.querySelector('.app-tema-ico')")
    const r = await p.D("const L = [...d.querySelectorAll('#apTemas .ap-baldosa')].map((x) => x.getBoundingClientRect()); return { alto: L[0].height, fila: Math.abs(L[0].top - L[2].top) < 2, dentro: L.every((x) => x.right <= w.innerWidth && x.left >= 0), g: [...d.querySelectorAll('.app-guias-gente a')].map((a) => a.getAttribute('href')).join() }")
    ck('los temas, en cuadraditos de tres en tres', r.alto >= 90 && r.fila && r.dentro, r)
    ck('y al final, quién las escribe y pedir una', r.g === '/usuarios?parte=1#guides,/usuarios?parte=1#peticiones', r)
    const de = await p.evaluate(async () => { const f = PokeDocMarco.tarjeta.f.contentWindow; const { caraDeTema } = await f.eval("import('/js/app-listas.js')"); return ['Primeros pasos', 'Mazos y estrategia', 'Identificar cartas', 'Comprar, vender y mercado', '¿Es real o fake?', 'Historia y curiosidades'].map(caraDeTema) })
    ck('los seis temas, cada uno con su color y su icono', new Set(de.map((c) => c.a)).size === 6 && new Set(de.map((c) => c.icono)).size === 6, de)
    await p.ir('/usuarios?parte=1#peticiones'); await p.waitForTimeout(1200)
    ck('«Pide una guía» se abre encima, con su nombre', await p.D("return d.querySelector('.bm-cab-titulo')?.dataset.nombre === 'Pide una guía' && !d.querySelector('#communityTabs').offsetHeight"))
    ck('sin errores (Guías)', !p.err.length, p.err)
  })(),
  (async () => {
    const conCharlas = () => { const F = window.__FAKE_FILAS__; if (!F) return; const h = (x) => new Date(Date.now() - x * 36e5).toISOString()
      F.conversations = [{ id: 'c1', created_at: h(9), updated_at: h(1), last_message_at: h(1) }]
      F.conversation_participants = ['user-1', 'user-2'].map((u) => ({ conversation_id: 'c1', user_id: u, last_read_at: h(5) }))
      F.private_messages = [{ id: 'm1', conversation_id: 'c1', sender_id: 'user-2', body: 'Hola', adjuntos: [], deleted_at: null, created_at: h(1) }] }
    const p = await abrirApp(b, { quien: 'user-1', previo: conCharlas })
    for (const [ruta, sel, n] of [['/foro', '.app-vistas', 'Recientes,Salas,Siguiendo,Sin respuesta'], ['/usuarios', '#communityTabs', 'Os cruzáis,Todos,Sigues,Actividad'], ['/mensajes', '.msg-chips', 'Todas,Sin leer,Tratos,Tiendas'], ['/torneos', '#torneosSeg', 'Próximos,En juego,Terminados']]) {
      await p.ir(ruta); await p.espera(`d.querySelector('${sel} svg')`); await p.waitForTimeout(900)
      const r = await p.D(menu(sel))
      ck(`${ruta}: icono encima del nombre, y caben todas`, r.n === n && r.bien, r)
    }
    ck('sin errores (menús)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Todo bien')
process.exit(fails ? 1 : 0)
