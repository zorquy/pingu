// Tanda 1657 — La app al instante: cada pantalla sale con la foto de la última vez en el mismo
// toque (js/app-foto.js), nada de la web antes que lo de la app (`app-vestida`), en un móvil justo
// se prepara poco, Colección no pierde su menú y el Adviento y «Tu 2026» son dos fichas.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const { claveDeFoto, admiteFoto, caducada, Fotos } = await import(`${RAIZ}/js/app-foto.js`)
const { seccionDeLaRaiz } = await import(`${RAIZ}/js/app-marco.js`)
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
console.log('— Las reglas')
ck('la misma pantalla es una foto, se escriba como se escriba', claveDeFoto('/foro.html') === '/foro' && claveDeFoto('/index.html') === '/' && claveDeFoto('/mi-coleccion?ver=cartas&escanear=1') === '/mi-coleccion?ver=cartas')
ck('ni mensajes, ni jugando, ni entrando', !admiteFoto('/mensajes') && !admiteFoto('/curso/x') && !admiteFoto('/auth.html') && admiteFoto('/foro') && admiteFoto('/mi-coleccion') && admiteFoto('/'))
ck('a los diez días caduca', caducada({ en: Date.now() - 11 * 864e5 }) && !caducada({ en: Date.now() - 864e5 }))
let quien = 'ana'
const f = new Fotos({ location: { origin: 'https://pokedoc.es' } }, { quien: () => quien, version: '1' })
f.poner('/foro', '<html>'); const s = f.de('/foro').sello; quien = 'luis'
ck('la foto es de una cuenta', s !== f.sello && f.de('/foro.html') !== null)
f.olvidar(); ck('y al cambiar de cuenta se tiran', f.de('/foro') === null)
const SEC = [{ nombre: 'Colección', enlaces: [{ href: '/mi-coleccion' }, { href: '/cartas' }] }]
ck('con cuenta, /cartas se abre encima; sin ella, es la sección', seccionDeLaRaiz('https://pokedoc.es/cartas?q=x', SEC, undefined, true) === null && seccionDeLaRaiz('https://pokedoc.es/cartas', SEC) === 'Colección')

const b = await chromium.launch()
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.evaluate(() => { PokeDocMarco.preparar = async () => {} })
    await p.evaluate(() => PokeDocMarco.irA('Comunidad'))
    await p.waitForFunction(() => [...PokeDocMarco.fotos.vivas.keys()].includes('/foro'), null, { timeout: 12000 })
    let r = await p.evaluate(() => { const h = PokeDocMarco.fotos.de('/foro').html; return { codigo: /<script|onclick=/i.test(h), app: /class="[^"]*en-app/.test(h), kb: h.length / 1024 } })
    ck('la foto: la pantalla de la app, sin código y ligera', !r.codigo && r.app && r.kb < 120, r)
    await p.evaluate(() => PokeDocMarco.reiniciar('/')); await p.waitForTimeout(2500)
    await p.evaluate(() => PokeDocMarco.colgarFotos(PokeDocMarco.destinos)); await p.waitForTimeout(600)
    r = await p.evaluate(async () => { const M = PokeDocMarco, t = M.pestana('Comunidad').raiz, antes = { dormida: t.aplazada, src: t.f.getAttribute('src') }
      const t0 = performance.now(); M.irA('Comunidad'); await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)))
      const d = t.foto?.contentDocument
      return { ...antes, ms: performance.now() - t0, foto: Boolean(t.foto), encima: document.elementFromPoint(180, 400) === t.foto, texto: d?.body.innerText.length, alto: d?.querySelector('main')?.offsetHeight } })
    ck('ya está colgada, sin arrancar su página', r.dormida && !r.src, r)
    ck('y sale en el mismo toque', r.foto && r.encima && r.ms < 120 && r.texto > 60 && r.alto > 200, r)
    await p.waitForFunction(() => !PokeDocMarco.tarjeta.foto && PokeDocMarco.estaLlena(PokeDocMarco.tarjeta), null, { timeout: 9000 }); await p.waitForTimeout(300)
    ck('luego queda la de verdad, sin restos', await p.evaluate(() => !document.querySelector('.tj.ve .tj-foto') && PokeDocMarco.tarjeta.f.contentDocument.querySelectorAll('main a').length > 3))
    ck('sin errores (fotos)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    const partes = () => p.D("return [...d.querySelectorAll('.mc-pestanias > *')].filter((x) => x.offsetWidth).map((x) => x.textContent.trim()).join()")
    await p.waitForTimeout(800)
    await p.evaluate(() => PokeDocMarco.abrir('/cartas?ver=buscar&q=pikachu')); await p.waitForTimeout(1500)
    ck('buscar en el catálogo se abre encima', await p.evaluate(() => PokeDocMarco.aqui.pila.length === 1))
    await p.evaluate(() => PokeDocMarco.irA('Colección')); await p.espera("d.querySelector('.mc-pestanias')")
    await p.waitForTimeout(1200)
    const r = await partes()
    ck('y Colección tiene su menú entero, con el Panel', /Panel/.test(r) && r.split(',').length >= 3, r)
    ck('sin errores (Colección)', !p.err.length, p.err)
  })(),
  (async () => {
    // Nada de la web a la vista: la tarjeta no se destapa hasta estar vestida.
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.evaluate(() => { PokeDocMarco.preparar = async () => {}; PokeDocMarco.fotos.olvidar() })
    const r = await p.evaluate(async () => { const M = PokeDocMarco; M.entrar('/mis-partidas'); const t = M.tarjeta; const mal = []; const t0 = performance.now()
      while (performance.now() - t0 < 2600) { const h = t.f.contentDocument?.documentElement; if (getComputedStyle(t.f).opacity !== '0' && !t.el.classList.contains('con-previa') && h && !h.classList.contains('app-vestida')) mal.push(Math.round(performance.now() - t0)); await new Promise(requestAnimationFrame) }
      return { mal: mal.slice(0, 5), vestida: t.el.classList.contains('vestida') } })
    ck('Partidas no enseña antes la de la web', !r.mal.length && r.vestida, r)
    ck('sin errores (Partidas)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', prepara: true, previo: () => { try { localStorage.setItem('pd-app-ligera', '1') } catch {} } })
    await p.waitForTimeout(9000)
    const r = await p.evaluate(() => { const T = [...PokeDocMarco.pestanas.values()].flatMap((x) => [...x.raices.values()]); return { vivas: T.filter((t) => !t.aplazada).length, ligera: PokeDocMarco.ligera } })
    ck('en un móvil justo, como mucho una por sección', r.ligera && r.vivas >= 2 && r.vivas <= 5, r)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: () => { const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^pd-tu-anio-pop/.test(k) ? '1' : o.call(this, k) } } })
    await p.evaluate(() => PokeDocMarco.reiniciar('/?temporada=adviento')); await p.waitForTimeout(2500)
    await p.evaluate(() => { const w = PokeDocMarco.tarjeta.f.contentWindow; w.document.documentElement.setAttribute('data-tu-anio', ''); return w.eval("import('/js/tu-anio-tarjeta.js').then((m) => { history.replaceState(null, '', '/?temporada=tu-anio'); return m.montarTarjeta() })") })
    await p.espera("d.querySelectorAll('.app-fiesta').length === 2")
    let r = await p.D("const c = (s) => d.querySelector(s).getBoundingClientRect(); const a = c('.app-fiesta-adviento'), t = c('.app-fiesta-anio'), re = c('.app-hoy > .hoy-retos'); return { lado: Math.abs(a.top - t.top) < 2 && t.left > a.right, bajo: a.top >= re.bottom || d.querySelector('.hoy-retos').classList.contains('hoy-hecho'), banda: d.getElementById('tuAnio').offsetHeight, tira: d.getElementById('adviento').offsetHeight, n: d.querySelector('.app-fiesta-adviento i').textContent }")
    ck('Adviento y Tu 2026: dos fichas al lado, bajo los retos', r.lado && r.bajo && r.banda === 0 && r.tira <= 30, r)
    await p.toca('.app-fiesta-adviento'); await p.waitForTimeout(700)
    ck('la ficha abre su casilla', await p.D("return Boolean(d.querySelector('dialog[open], [aria-modal=true]:not(.hidden)'))"))
    ck('sin errores (fiestas)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Todo bien')
process.exit(fails ? 1 : 0)
