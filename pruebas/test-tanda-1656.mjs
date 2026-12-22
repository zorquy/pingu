// Tanda 1656 — En la app: la bienvenida con las cartas y dos botones (js/app-entrada.js), las
// tres preguntas a pantalla completa (onboarding) y el modo evento con el código en grande y el
// brillo arriba (js/app-evento.js).
import { readFileSync } from 'node:fs'
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
console.log('— Los móviles')
const java = readFileSync(`${RAIZ}/app-nativa/android/app/src/main/java/es/pokedoc/app/PokeDocPlugin.java`, 'utf8')
const swift = readFileSync(`${RAIZ}/app-nativa/ios/App/App/PokeDocPlugin.swift`, 'utf8')
ck('el brillo está en los dos y vuelve a como estaba', /public void brillo\(PluginCall/.test(java) && /BRIGHTNESS_OVERRIDE_NONE/.test(java) && /name: "brillo"/.test(swift) && /func brillo\(/.test(swift) && /brilloDeAntes = nil/.test(swift))

const conBrillo = () => { window.__BRILLO__ = window.__BRILLO__ || []; const poner = () => { const p = window.Capacitor?.Plugins?.PokeDoc; if (p) p.brillo = (o) => { window.top.__BRILLO__.push(o.alto); return Promise.resolve() } }; poner(); setTimeout(poner, 0); document.addEventListener('DOMContentLoaded', poner) }
const b = await chromium.launch()
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b)
    await p.waitForSelector('.en-primera'); await p.waitForTimeout(1100)
    let r = await p.evaluate(() => { const B = [...document.querySelectorAll('.en-primera button')].map((x) => x.textContent.trim()), f = document.querySelectorAll('.en-abanico img')[1].getBoundingClientRect(); return { B, h: document.querySelector('.en h1').innerText, ancho: f.width, edad: !!document.querySelector('.en-edad').offsetHeight, cabe: document.querySelector('.en').scrollHeight <= innerHeight + 1 } })
    ck('la bienvenida: las cartas, una frase y dos botones', r.B.join() === 'Continuar con Google,Entrar con tu email,Entrar sin cuenta' && /en el bolsillo/.test(r.h) && r.ancho > 180 && !r.edad && r.cabe, r)
    await p.click('[data-en=google]'); await p.waitForTimeout(150)
    r = await p.evaluate(() => ({ edad: !!document.querySelector('.en-edad').offsetHeight, falta: !!document.querySelector('.en-falta').offsetHeight, nav: __A__.navegador, sigue: !!document.querySelector('.en-primera') }))
    ck('con Google, primero la edad y la Privacidad', r.edad && r.falta && !r.nav && r.sigue, r)
    await p.click('[data-en=mirar]'); await p.waitForTimeout(500)
    ck('sin cuenta se entra, y no vuelve a salir', await p.evaluate(() => !document.querySelector('.en') && localStorage.getItem('pd-app-entrada') === '1' && PokeDocMarco.pedidoDeEscaner?.primera))
    ck('sin errores (bienvenida)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/onboarding'); await p.espera("d.querySelector('#onbStep2.active')")
    let r = await p.D("const v = [...d.querySelectorAll('.onb-step')].filter((x) => x.offsetHeight).map((x) => x.id), s = d.getElementById('btnStep2Next').getBoundingClientRect(); return { v: v.join(), abajo: w.innerHeight - s.bottom, t: d.getElementById('btnStep2Next').textContent, desborda: d.documentElement.scrollWidth > w.innerWidth + 1 }")
    ck('las preguntas: empieza por tu nombre, con el botón abajo', r.v === 'onbStep2' && r.abajo < 90 && r.t === 'Siguiente' && !r.desborda, r)
    await p.toca('#btnStep2Next'); await p.toca('[data-value=jugar]'); await p.toca('#btnStep3Next'); await p.waitForTimeout(200)
    r = await p.D("const a = d.querySelector('.onb-accion'); return { v: [...d.querySelectorAll('.onb-step')].filter((x) => x.offsetHeight).map((x) => x.id).join(), p: a.dataset.para, alto: a.offsetHeight }")
    ck('una por pantalla, y el primer paso es el tuyo', r.v === 'onbStep4' && r.p === 'jugar' && r.alto >= 80, r)
    ck('sin errores (preguntas)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: conBrillo })
    await p.ir('/evento'); await p.espera("d.querySelector('.app-ev-medio svg') && d.querySelector('.app-ev footer b').textContent")
    let r = await p.D("const c = d.querySelector('.app-ev').getBoundingClientRect(), q = d.querySelector('.app-ev-medio .evento-pase-qr').getBoundingClientRect(), B = [...d.querySelectorAll('.app-ev footer button')]; return { lleno: c.top === 0 && c.width === w.innerWidth && Math.abs(c.height - w.innerHeight) < 2, vh: w.innerHeight, qr: q.width, n: B.map((x) => x.textContent), dentro: B[0].getBoundingClientRect().bottom <= w.innerHeight }")
    ck('el modo evento es tu código a pantalla completa', r.lleno && r.qr > 270 && /busco/.test(r.n[0]) && /doy/.test(r.n[1]) && r.dentro, r)
    await p.waitForTimeout(300)
    ck('sube el brillo', (await p.evaluate(() => __BRILLO__.at(-1))) === true, await p.evaluate(() => __BRILLO__))
    await p.toca('[data-ev=doy]'); await p.waitForTimeout(400)
    r = await p.D("return { capa: Boolean(d.querySelector('.app-ev').offsetHeight), doy: d.querySelector('.evento-pestanas [data-lista=doy]').getAttribute('aria-pressed'), cartas: d.querySelectorAll('#eventoLista li').length, volver: d.querySelector('.app-ev-volver').offsetHeight, titulo: d.querySelector('.bm-cab-titulo')?.dataset.nombre }")
    ck('«doy» lleva a esa lista, con el código a mano', !r.capa && r.doy === 'true' && r.cartas >= 1 && r.volver >= 48 && r.titulo === 'Tus listas', r)
    ck('y baja el brillo', (await p.evaluate(() => __BRILLO__.at(-1))) === false)
    await p.toca('.app-ev-volver'); await p.waitForTimeout(300)
    ck('«Mi código» lo vuelve a enseñar', await p.D("return Boolean(d.querySelector('.app-ev').offsetHeight)") && (await p.evaluate(() => __BRILLO__.at(-1))) === true)
    await p.toca('[data-ev=salir]'); await p.waitForTimeout(900)
    ck('al salir vuelve a como estaba', (await p.evaluate(() => __BRILLO__.at(-1))) === false && !/evento/.test(await p.D('return w.location.pathname')))
    ck('sin errores (evento)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/curso.html?slug=como-empezar'); await p.espera("d.getElementById('btnBack')")
    const r = await p.D("const x = (s) => d.querySelector(s).getBoundingClientRect(); return { salir: x('#btnBack').top, alto: x('#btnBack').height, barra: x('.curso-progress-bar').top }")
    ck('jugando un curso, «Salir» no queda debajo de la hora', r.salir >= 32 && r.alto >= 44 && r.barra >= 32, r)
  })(),
])
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
