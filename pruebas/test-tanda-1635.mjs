// Tanda 1635 — La entrada de la app, el escáner en grande, «Guarda tus cartas», Ajustes por
// grupos, el icono, el candado y la foto que llega de otra app.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { abrirApp, chromium, BASE } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }

console.log('— Sin navegador')
const paginas = readdirSync(RAIZ).filter((f) => f.endsWith('.html'))
const sin = paginas.filter((f) => !/PokeDocApp\\\//.test(readFileSync(`${RAIZ}/${f}`, 'utf8')))
ck('todas las páginas saben que están en la app (entrar, registrarse y los cursos no lo sabían)', !sin.length, sin)
const v = await import(`${RAIZ}/js/mi-coleccion/escaner-leer.js`)
{
  const e = v.lineasDeFoto([{ y: 0.3 }, { y: 0.7 }])
  ck('una foto con la carta en medio: lo leído se estira de arriba abajo', e[0].y < 0.05 && e[1].y > 0.94, e)
}
const plist = readFileSync(`${RAIZ}/app-nativa/ios/App/App/Info.plist`, 'utf8')
const pbx = readFileSync(`${RAIZ}/app-nativa/ios/App/App.xcodeproj/project.pbxproj`, 'utf8')
const man = readFileSync(`${RAIZ}/app-nativa/android/app/src/main/AndroidManifest.xml`, 'utf8')
const IC = ['fuego', 'agua', 'planta', 'rayo', 'psiquico', 'lucha', 'oscura', 'metal']
ck('cada icono está en los dos sistemas y en la pantalla de elegir', IC.every((n) => plist.includes(`<key>Icono-${n}</key>`) && pbx.includes(`Icono-${n}@3x.png in Resources`) && existsSync(`${RAIZ}/app-nativa/ios/App/App/Iconos/Icono-${n}@3x.png`) && man.includes(`Icono_${n}"`) && existsSync(`${RAIZ}/assets/app/iconos/${n}.webp`)))

const b = await chromium.launch()
const LEE = "__A__.lineas = [{ texto: 'Charizard ex', y: 0.1, h: 0.03, x: 0.1, w: 0.5 }, { texto: '001/191', y: 0.85, h: 0.03, x: 0.1, w: 0.2 }]"
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b)
    await p.waitForSelector('.en-primera')
    ck('la primera vez y sin cuenta, la entrada', (await p.textContent('.en h1')).includes('en el bolsillo'))
    await p.evaluate(() => __A__.oy.backButton.forEach((f) => f({})))
    ck('«atrás» ahí deja la app en segundo plano', await p.evaluate(() => __A__.min === 1 && !!document.querySelector('.en-primera')))
    // Desde la 1656 se entra sin cuenta y se escanea desde el botón de siempre: la primera sale igual, en grande.
    await p.click('[data-en=mirar]'); await p.waitForTimeout(500); await p.evaluate(() => PokeDocMarco.abrir('/cartas?escanear=1'))
    await p.espera("d.querySelector('.ev[open]')"); await p.evaluate(LEE)
    await p.espera("d.querySelector('.ev-grande-precio small')")
    const g = await p.D("const i = d.querySelector('.ev-grande-foto img').getBoundingClientRect(); const h = d.querySelector('.ev-grande h2').getBoundingClientRect(); return { t: d.querySelector('.ev-grande').innerText.replace(/\\s+/g, ' '), centro: Math.round(i.left + i.width / 2), pisa: i.bottom > h.top, bandeja: d.querySelector('.ev-bandeja').offsetHeight }")
    ck('la carta sale en grande, centrada y con su precio', /Charizard ex.*€.*Guardarla/.test(g.t) && Math.abs(g.centro - 206) < 3 && !g.pisa && g.bandeja === 0, g)
    await p.toca('[data-ev=guardar]'); await p.espera("d.querySelector('.ev-grande-ok')")
    ck('se guarda en este móvil, sin cuenta', (await p.D("return JSON.parse(w.localStorage.getItem('pd-coleccion-local') || '[]').length")) === 1)
    await p.toca('.ev-grande [data-ev=cerrar]'); await p.waitForSelector('.en-guardar')
    ck('y al terminar pide la cuenta para guardarla', /Guarda tu carta/.test(await p.textContent('.en-guardar h2')))
    await p.click('[data-en=google]')
    ck('sin la casilla de la edad no sigue', await p.isVisible('.en-falta') && await p.evaluate(() => !__A__.navegador))
    await p.click('.en-edad input'); await p.click('[data-en=google]').catch(() => {})
    await p.waitForFunction(() => __A__.navegador || !document.querySelector('.en-falta').hidden, null, { timeout: 5000 }).catch(() => {})
    await p.evaluate(() => __A__.oy.backButton.forEach((f) => f({}))); await p.waitForTimeout(500)
    ck('«atrás» la cierra', await p.evaluate(() => !document.querySelector('.en')))
    ck('sin errores', !p.err.length, p.err)
    await p.reload(); await p.waitForFunction(() => window.PokeDocMarco?.tarjeta?.lista); await p.waitForTimeout(600)
    ck('la segunda vez, directo a Inicio', await p.evaluate(() => !document.querySelector('.en')))
  })(),
  (async () => {
    const p = await abrirApp(b)
    await p.click('[data-en=email]'); await p.waitForTimeout(400); await p.espera("d.querySelector('#loginEmail')?.offsetHeight > 40")
    const m = await p.D("const c = w.getComputedStyle(d.querySelector('.auth-box')); return { app: d.documentElement.classList.contains('en-app'), cap: !!w.Capacitor, borde: c.borderTopWidth, h2: Math.round(d.querySelector('#stepLogin h2').getBoundingClientRect().top) }")
    ck('entrar: pantalla de app, sin caja y con el puente al móvil', m.app && m.cap && m.borde === '0px' && m.h2 > 60, m)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.evaluate(() => PokeDocMarco.abrir('/ajustes')); await p.espera("d.querySelector('.aja-tu') && !d.querySelector('#ajaCandado')?.hidden")
    const m = await p.D("return { filas: [...d.querySelectorAll('.aja-fila')].map((x) => x.querySelector('span')?.firstChild?.textContent || x.textContent), chicas: [...d.querySelectorAll('.aja-fila')].filter((x) => x.offsetHeight && x.offsetHeight < 48).length, ancho: d.documentElement.scrollWidth }")
    ck('Ajustes por grupos, con el icono, la huella y cerrar sesión', ['Avisos', 'Icono de la app', 'Pedir la huella', 'Cerrar sesión', 'Acerca de PokeDoc'].every((x) => m.filas.includes(x)) && !m.filas.includes('Instalar PokeDoc') && !m.chicas && m.ancho <= 412, m)
    await p.toca('[data-ver=icono]'); await p.espera("d.querySelectorAll('[data-icono]').length === 9")
    await p.toca('[data-icono=fuego]'); await p.waitForTimeout(200)
    ck('elegir el icono lo cambia en el móvil', await p.evaluate(() => __A__.icono === 'fuego') && await p.D("return d.querySelector('[data-icono=fuego]').getAttribute('aria-pressed') === 'true'"))
    ck('sin errores', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.evaluate(() => PokeDocMarco.abrir('/ajustes')); await p.espera("d.querySelector('#ajaCandado') && !d.querySelector('#ajaCandado').hidden")
    await p.evaluate(() => { __A__.deja = false }); await p.toca('#ajaCandado input'); await p.waitForTimeout(300)
    ck('sin la huella, el candado no se pone', !(await p.D("return w.localStorage.getItem('pd-app-cerrojo')")))
    await p.evaluate(() => { __A__.deja = true }); await p.toca('#ajaCandado input'); await p.waitForTimeout(300)
    ck('con ella, sí', (await p.D("return w.localStorage.getItem('pd-app-cerrojo')")) === '1')
    await p.evaluate(() => { __A__.deja = false; __A__.pedidas = [] })
    await p.reload(); await p.waitForFunction(() => window.PokeDocMarco?.tarjeta?.lista); await p.espera("d.querySelector('.hoy-valor b')")
    ck('al abrir la app, lo que vales sale difuminado', await p.D("return /blur/.test(w.getComputedStyle(d.querySelector('.hoy-valor b')).filter)"))
    await p.evaluate(() => { __A__.deja = false }); await p.evaluate(() => PokeDocMarco.abrir('/mi-coleccion')); await p.espera("d.querySelector('.app-candado')"); await p.waitForTimeout(600)
    ck('tu colección, tapada; y pregunta una vez', await p.evaluate(() => __A__.pedidas.length) === 1, await p.evaluate(() => __A__.pedidas))
    await p.evaluate(() => { __A__.deja = true }); await p.toca('.app-candado button'); await p.waitForTimeout(400)
    ck('con la huella se abre en todas', await p.D("return !d.querySelector('.app-candado')") && await p.evaluate(() => [...PokeDocMarco.pestanas.values()].every((x) => !x.raiz || !x.raiz.f.contentDocument?.documentElement?.classList.contains('app-cerrada'))))
    ck('sin errores', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.waitForFunction(() => __A__.oy.compartida)
    await p.evaluate((l) => { eval(l); __A__.lineas = __A__.lineas.map((x) => ({ ...x, y: 0.3 + x.y * 0.4 })); const c = document.createElement('canvas'); c.width = c.height = 40; __A__.foto = c.toDataURL('image/jpeg').split(',')[1]; __A__.oy.compartida.forEach((f) => f({})) }, LEE)
    await p.espera("d.querySelector('.ev-grande h2')")
    ck('una foto de otra app: se lee sin cámara y sale la carta', await p.D("return !!d.querySelector('.ev-la-foto') && d.querySelector('.ev-grande h2').textContent === 'Charizard ex'"))
    await p.toca('[data-ev=siguiente]'); await p.waitForTimeout(500)
    ck('«Escanear otra» enciende la cámara', await p.D("return !d.querySelector('.ev-la-foto') && !!d.querySelector('.ev-video').srcObject"))
    ck('sin errores', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
