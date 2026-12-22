// Tanda 1628 — El marco de la app: las secciones se quedan vivas (cambiar no carga nada),
// lo que se abre entra encima, «atrás» deshace en orden, lo escrito en una pantalla renueva
// las demás por detrás, lo ya visto se pinta de la copia, y entrar o salir empieza de cero.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import fs from 'node:fs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }
const m = await import(`${RAIZ}/js/app-marco.js`)
console.log('— Puro')
const S = [{ nombre: 'Aprender', enlaces: [{ href: '/aprender.html' }, { href: '/cursos' }] }, { nombre: 'Colección', enlaces: [{ href: '/mi-coleccion' }, { href: '/tiendas' }] }, { nombre: 'Comunidad', enlaces: [{ href: '/foro.html' }] }, { nombre: 'Jugar', enlaces: [{ href: '/meta' }] }]
check('una parte de la sección, con o sin .html, y sus hermanas', m.seccionDeLaRaiz('/foro', S) === 'Comunidad' && m.seccionDeLaRaiz('/mazos', S) === 'Jugar' && m.seccionDeLaRaiz('/cartas', S) === 'Colección')
check('lo de dentro no es una sección', ['/foro/general', '/tiendas/ruta1', '/guia/x', '/auth.html', '/carta/x'].every((u) => m.seccionDeLaRaiz(u, S) === null))
check('la misma parte escrita de dos maneras es una', m.claveDeParte('/foro') === m.claveDeParte('/foro.html') && m.claveDeParte('/mi-coleccion?ver=panel') !== m.claveDeParte('/mi-coleccion'))
check('qué deja viejas a las demás', m.ensucia('POST', '/rest/v1/user_collection') && m.ensucia('PATCH', '/rest/v1/forum_posts') && m.ensucia('POST', '/rest/v1/rpc/cambio_proponer') && !m.ensucia('GET', '/rest/v1/guides') && !m.ensucia('POST', '/rest/v1/page_views') && !m.ensucia('POST', '/rest/v1/rpc/foro_resumen') && !m.ensucia('POST', '/rest/v1/rpc/latido_en_linea'))
const cfg = JSON.parse(fs.readFileSync(`${RAIZ}/app-nativa/capacitor.config.json`, 'utf8'))
check('la app arranca en el marco', cfg.server.appStartPath === '/assets/app/marco.html' && fs.existsSync(RAIZ + cfg.server.appStartPath))
check('los márgenes de la pantalla salen del marco en todo el CSS', fs.readdirSync(`${RAIZ}/css`).filter((f) => f !== 'app-marco.css').every((f) => !/(?<!--sa-(?:top|right|bottom|left), )env\(safe-area/.test(fs.readFileSync(`${RAIZ}/css/${f}`, 'utf8'))))

const browser = await chromium.launch()
async function abrir(plataforma, { sinNavegacion = false } = {}) {
  const dv = devices[plataforma === 'ios' ? 'iPhone 13' : 'Pixel 7']
  const ctx = await browser.newContext({ ...dv, userAgent: dv.userAgent + ' PokeDocApp/1.0', locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(({ plataforma, sinNavegacion }) => {
    try { localStorage.setItem('pd-app-entrada', '1') } catch {} // la entrada (1635) ya se vio
    if (sinNavegacion) Object.defineProperty(window, 'navigation', { value: undefined, configurable: true })
    if (window !== window.top) return
    const ok = () => Promise.resolve({})
    window.__A__ = { oy: {}, min: 0, gesto: [] }
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plataforma, Plugins: { App: { addListener: (n, f) => { (__A__.oy[n] ||= []).push(f); return ok() }, getLaunchUrl: ok, minimizeApp: () => { __A__.min++; return ok() } }, SplashScreen: { hide: () => { __A__.splash = true; return ok() } }, PokeDoc: { gestoDeVolver: (o) => { __A__.gesto.push(o.activo); return ok() }, margenes: () => Promise.resolve({ top: 28, right: 0, bottom: 48, left: 0 }), addListener: (n, f) => { __A__.oy[n] = [f]; return ok() } } } }
  }, { plataforma, sinNavegacion })
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  const page = await ctx.newPage()
  const errores = []
  const paginas = []
  page.on('pageerror', (e) => { if (!/ViewTransition|Transition was/.test(String(e))) errores.push(String(e.stack || e).slice(0, 300)) })
  page.on('request', (q) => { if (q.resourceType() === 'document') paginas.push(new URL(q.url()).pathname) })
  await page.goto(`${BASE}/assets/app/marco.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.PokeDocMarco?.preparadas, null, { timeout: 40000 }).catch(() => {})
  const E = () => page.evaluate(() => { const M = PokeDocMarco, w = M.tarjeta.f.contentWindow; return { s: M.activa, u: w.location.pathname + w.location.search, pila: M.aqui.pila.length, ve: document.querySelectorAll('.tj.ve').length, y: Math.round(w.scrollY), marcada: w.document.querySelector('.bm a[aria-current="page"]')?.textContent.replace(/\d+\+?$/, '').trim() } })
  const D = (js, arg) => page.evaluate(`((arg) => { const w = PokeDocMarco.tarjeta.f.contentWindow, d = w.document; ${js} })(${JSON.stringify(arg ?? null)})`)
  const ir = async (n) => { await D(`[...d.querySelectorAll('.bm > a')].find((a) => a.textContent.includes(arg)).click()`, n); await page.waitForTimeout(350) }
  const atras = async () => { await page.evaluate(() => __A__.oy.backButton.forEach((f) => f({ canGoBack: false }))); await page.waitForTimeout(550) }
  return { ctx, page, errores, paginas, E, D, ir, atras }
}
async function probar(nombre, op, plataforma) {
  const out = []
  const ck = (l, ok, x) => out.push([`${nombre}: ${l}`, ok, x])
  const { ctx, page, errores, paginas, E, D, ir, atras } = await abrir(plataforma, op)
  const prep = await page.evaluate(() => [...PokeDocMarco.pestanas].map(([n, p]) => [n, p.raiz.lista, p.raiz.f.contentDocument.prerendering, p.raiz.f.contentDocument.hidden, p.raiz.f.contentDocument.querySelector('.bm a[aria-current="page"]')?.textContent.replace(/\d+\+?$/, '').trim()]))
  ck('las cinco secciones están vivas; las que no se ven, como «prerender» y con su sección marcada', prep.length === 5 && prep.every(([n, l, p, h, mar]) => l && p === (n !== 'Inicio') && h === (n !== 'Inicio') && mar === n), JSON.stringify(prep))
  ck('la pantalla de arranque se ha quitado', await page.evaluate(() => __A__.splash === true))
  if (plataforma === 'android') {
    const mg = () => D(`const c = (s) => w.getComputedStyle(d.querySelector(s)); return [c('.navbar').paddingTop, c('.bm').paddingBottom, c('.app-titulo')?.display, c('.app-titulo-mini').opacity]`)
    const antes = await mg()
    // Con el teclado (o al girar) el móvil manda otros.
    await page.evaluate(() => __A__.oy.margenes[0]({ top: 20, right: 0, bottom: 0, left: 0 })); await page.waitForTimeout(200)
    const luego = await mg()
    await page.evaluate(() => __A__.oy.margenes[0]({ top: 28, right: 0, bottom: 48, left: 0 }))
    ck('1629: los márgenes los dice el móvil, y llegan a las pantallas (una vez, sin sumarse)', antes[0] === '28px' && antes[1] === '52px' && luego[0] === '20px' && luego[1] === '4px', JSON.stringify({ antes, luego }))
    ck('1629: en Android el nombre de la sección va en la barra, sin el grande', antes[2] === 'none' && antes[3] === '1')
  }
  // Las partes que se preparan por detrás (1643) no son de este cambio.
  await page.evaluate(() => { PokeDocMarco.prepararPartes = async () => {} }); await page.waitForTimeout(1500)
  const n0 = paginas.length
  await ir('Aprender'); const a = await E(); await D('w.scrollTo(0, 260)'); await page.waitForTimeout(150)
  await ir('Comunidad'); const c = await E()
  await ir('Aprender'); const a2 = await E()
  ck('cambiar de sección no pide ninguna página y te deja donde estabas', paginas.length === n0 && a.s === 'Aprender' && /aprender/.test(a.u) && c.s === 'Comunidad' && a2.y > 100 && a2.ve === 1 && a2.marcada === 'Aprender', JSON.stringify({ a, c, a2, mas: paginas.slice(n0) }))
  ck('al enseñarla deja de estar «prerender»', await D('return d.prerendering === false && d.hidden === false'))
  // Entrar en algo
  await D(`const a = d.createElement('a'); a.href = '/guia/' + 'prueba'; a.id = 'enl'; a.textContent = 'x'; d.body.append(a); a.click()`)
  await page.waitForTimeout(900)
  const g = await E()
  ck('un enlace entra encima; la sección marcada sigue siendo la tuya', g.pila === 1 && /guia/.test(g.u) && g.ve === 1 && g.marcada === 'Aprender', JSON.stringify(g))
  ck('sin la barra de «cargando» de la web', await page.evaluate(() => { const d = PokeDocMarco.aqui.raiz.f.contentDocument; return !d.querySelector('.progreso-pagina') && !d.documentElement.classList.contains('navegando') }))
  await atras(); const v = await E()
  ck('atrás la saca y lo de debajo sigue igual', v.pila === 0 && /aprender/.test(v.u) && v.y === a2.y, JSON.stringify(v))
  // El historial de la propia pantalla
  await D(`w.history.pushState({ x: 1 }, '', '?tema=prueba'); w.__pop = 0; w.addEventListener('popstate', () => w.__pop++)`)
  const largo = await D('return w.history.length'); await atras()
  const r = await E(); const pop = await D('return w.__pop')
  ck('lo que la página apuntó con pushState se deshace antes de salir', largo > 1 && pop === 1 && !/tema=prueba/.test(r.u) && r.s === 'Aprender', JSON.stringify({ largo, pop, r }))
  // Un enlace a otra sección, y por código
  if (!op.sinNavegacion) {
    await D(`w.location.href = '/foro.html'`); await page.waitForTimeout(500)
    const f = await E(); await atras(); const f2 = await E()
    ck('un location.href a otra sección cambia a ella, y atrás vuelve de donde se vino', f.s === 'Comunidad' && f.pila === 0 && f2.s === 'Aprender', JSON.stringify({ f, f2 }))
  }
  await atras(); const i1 = await E(); await atras()
  ck('atrás desde una sección va a Inicio, y de ahí la app al fondo', i1.s === 'Inicio' && await page.evaluate(() => __A__.min) === 1, JSON.stringify(i1))
  // Una hoja abierta
  await D(`d.body.insertAdjacentHTML('beforeend', '<dialog id="hojaZ">z</dialog>'); d.getElementById('hojaZ').showModal()`); await atras()
  ck('atrás cierra primero lo que hay abierto', await D(`return !d.getElementById('hojaZ').open`) && await page.evaluate(() => __A__.min) === 1)
  // Renovar por detrás
  await ir('Comunidad'); await D(`w.__vieja = 1; w.scrollTo(0, 120)`)
  await page.evaluate(() => { PokeDocMarco.tarjeta.sucia = true; PokeDocMarco.renovar(PokeDocMarco.tarjeta) })
  await page.waitForFunction(() => !PokeDocMarco.tarjeta.f.contentWindow.__vieja, null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(300)
  const n = await E()
  ck('una pantalla vieja se cambia por una nueva sin moverse de sitio', await D('return !w.__vieja') && n.ve === 1 && n.s === 'Comunidad' && /foro/.test(n.u) && n.y >= 100, JSON.stringify(n))
  await D(`const t = d.createElement('textarea'); t.value = 'a medias'; d.body.append(t); w.__vieja = 2`)
  await page.evaluate(() => { PokeDocMarco.renovar(PokeDocMarco.tarjeta) }); await page.waitForTimeout(3500)
  ck('…pero no con algo a medio escribir', await D('return w.__vieja === 2'))
  // Entrar o salir
  const hasta = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.tj iframe')].map((f) => f.__tj.id)))
  await page.evaluate(() => { PokeDocMarco.cambioDeCuenta(); PokeDocMarco.abrir('/foro.html') }); await page.waitForTimeout(2500)
  const z = await page.evaluate(() => [PokeDocMarco.activa, Math.min(...[...document.querySelectorAll('.tj iframe')].map((f) => f.__tj.id)), !PokeDocMarco.tarjeta.f.contentWindow.__vieja])
  ck('al cambiar de cuenta se empieza de cero', z[0] === 'Comunidad' && z[1] > hasta && z[2], JSON.stringify(z))
  ck('un aviso que abre la app entra encima', await page.evaluate(async () => { __A__.oy.appUrlOpen.forEach((f) => f({ url: 'https://pokedoc.es/usuario/Ash' })); await new Promise((ok) => setTimeout(ok, 900)); return PokeDocMarco.aqui.pila.length === 1 && /usuario/.test(PokeDocMarco.tarjeta.f.contentWindow.location.pathname) }))
  if (plataforma === 'ios') {
    ck('el gesto del sistema está apagado', await page.evaluate(() => __A__.gesto.at(-1) === false))
    const arr = (hasta) => page.evaluate(async (hasta) => {
      const t = PokeDocMarco.tarjeta, w = t.f.contentWindow, el = w.document.querySelector('main') || w.document.body
      const e = (x, tipo) => { const p = new w.Touch({ identifier: 1, target: el, clientX: x, clientY: 400 }); el.dispatchEvent(new w.TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [p], changedTouches: [p] })) }
      e(6, 'touchstart'); for (let x = 20; x <= hasta; x += 20) { e(x, 'touchmove'); await new Promise((ok) => setTimeout(ok, 20)) }
      const mitad = t.el.style.transform, debajo = document.querySelectorAll('.tj.ve').length; e(hasta, 'touchend'); await new Promise((ok) => setTimeout(ok, 600)); return { mitad, debajo, pila: PokeDocMarco.aqui.pila.length, ve: document.querySelectorAll('.tj.ve').length }
    }, hasta)
    const poco = await arr(60), mucho = await arr(260)
    ck('con el dedo desde el borde: poco la devuelve, mucho la saca, y debajo se ve la otra', /translateX/.test(poco.mitad) && poco.debajo === 2 && poco.pila === 1 && poco.ve === 1 && mucho.pila === 0 && mucho.ve === 1, JSON.stringify({ poco, mucho }))
  }
  ck('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
  return out
}
console.log('— La app')
for (const l of (await Promise.all([probar('Android', {}, 'android'), probar('iPhone sin Navigation API', { sinNavegacion: true }, 'ios')])).flat()) check(...l)

console.log('— Lo ya visto, al momento')
{
  const { ctx, page } = await abrir('android')
  const BD = 'https://zqamujmfavwrsqlgbead.supabase.co/rest/v1/'
  let valor = 'uno', vistas = 0, espera = 0
  await ctx.route(BD + '**', async (r) => { if (espera) await new Promise((ok) => setTimeout(ok, espera)); return r.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify([{ v: valor, view_count: ++vistas }]) }) })
  // Una pantalla recién nacida que pide lo mismo dos veces en dos vidas.
  const pide = () => page.evaluate(async (u) => { const M = PokeDocMarco; const t = M.entrar('/glosario?n=' + Math.random()); await M.cuandoLista(t); const h = M.hayOtra; let otra = 0; M.hayOtra = () => { otra++ }; const w = t.f.contentWindow; const t0 = performance.now(); const r = await (await w.fetch(u, { headers: { accept: 'application/json' } })).json(); const ms = Math.round(performance.now() - t0); await new Promise((ok) => setTimeout(ok, 700)); M.hayOtra = h; return { v: r[0].v, ms, otra } }, BD + 'guides?select=x')
  const a = await pide(); espera = 500; const b = await pide()
  check('la segunda vez sale de la copia, sin esperar a la red', a.v === 'uno' && b.v === 'uno' && b.ms < 200, JSON.stringify({ a, b }))
  check('y si solo cambia el contador de visitas, no se repinta', b.otra === 0)
  valor = 'dos'; const c = await pide()
  check('si ha cambiado de verdad, se avisa para renovarla por detrás', c.v === 'uno' && c.otra === 1, JSON.stringify(c))
  await page.evaluate(() => PokeDocMarco.ensuciar(null)); valor = 'tres'; const d = await pide()
  check('después de escribir tú algo, nada de copias de antes', d.v === 'tres', JSON.stringify(d))
  await ctx.close()
}
console.log('— En el navegador')
{
  const ctx = await browser.newContext({ serviceWorkers: 'block' }); const page = await ctx.newPage()
  await page.goto(`${BASE}/assets/app/marco.html`).catch(() => {}); await page.waitForTimeout(800)
  check('el marco no es para el navegador: lleva a la portada', new URL(page.url()).pathname === '/', page.url())
  await ctx.close()
}
await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
