// Tanda 1636 — Tu código (el QR del perfil, leer el de otra persona y qué os cuadra), los
// avisos del propio móvil y lo que se le deja escrito a los widgets.
import { readFileSync, existsSync } from 'node:fs'
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
console.log('— Puro')
const { planDeRecordatorios } = await import(`${RAIZ}/js/app-recordatorios.js`)
const { datosDeWidgets } = await import(`${RAIZ}/js/app-widgets.js`)
const ahora = new Date(2026, 11, 22, 18, 0)
const en = (h) => new Date(ahora.getTime() + h * 36e5).toISOString()
let pl = planDeRecordatorios({ quiere: { racha: true, torneos: true, eventos: true }, racha: 12, torneos: [{ id: 't1', slug: 'copa', nombre: 'Copa', empieza: en(24) }, { id: 't2', nombre: 'Ya', empieza: en(0.5) }], eventos: [{ slug: 'trade', nombre: 'Trade night', empieza: en(48), ciudad: 'Alicante' }] }, ahora)
ck('la racha, mañana a las 20:30', pl[0].id === 1 && pl[0].en.getDate() === 23 && pl[0].en.getHours() === 20 && /12 días/.test(pl[0].titulo), pl[0])
ck('el torneo, una hora antes; el que empieza ya, no', pl.filter((x) => x.id >= 100 && x.id < 200).length === 1 && pl[1].en.getTime() === ahora.getTime() + 23 * 36e5 && pl[1].va === '/torneo/copa', pl)
ck('el evento, la tarde de antes', pl[2].en.getDate() === 23 && pl[2].en.getHours() === 18 && pl[2].va === '/evento/trade', pl[2])
ck('sin elegir nada, nada; y con un día de racha no se avisa', !planDeRecordatorios({ racha: 9 }, ahora).length && !planDeRecordatorios({ quiere: { racha: true }, racha: 1 }, ahora).length)
const filas = Array.from({ length: 10 }, (_, i) => ({ valor: 100 + i * 10 }))
let w = datosDeWidgets({ valor: filas, extra: 5, racha: 3, retos: { hechos: 1 }, hoy: '2026-12-22' })
ck('el widget: lo que vale, lo de la semana y los puntos', /195,00/.test(w.valor) && /\+70,00.*esta semana/.test(w.cambio) && w.sube && w.puntos.length === 10 && w.retoDia === '2026-12-22', w)
w = datosDeWidgets({ valor: filas, tapado: true })
ck('con el ojo tapado o el candado, ni la cifra ni la línea', !/\d/.test(w.valor + w.cambio) && !w.puntos.length, w)
const man = readFileSync(`${RAIZ}/app-nativa/android/app/src/main/AndroidManifest.xml`, 'utf8')
ck('los tres widgets y el icono de los avisos existen', ['Coleccion', 'Carta', 'Reto'].every((x) => man.includes(`.Widgets${x}"`)) && existsSync(`${RAIZ}/app-nativa/android/app/src/main/res/drawable/ic_aviso.xml`) && /"smallIcon": "ic_aviso"/.test(readFileSync(`${RAIZ}/app-nativa/capacitor.config.json`, 'utf8')))

const b = await chromium.launch()
const conCruce = () => { const yo = window.__FAKE_SESSION__, C = window.__FAKE_COLECCION__, W = window.__FAKE_DESEOS__; const doy = C.filter((c) => c.user_id === yo && c.cambio > 0), quiero = W.filter((x) => x.user_id === yo); quiero.forEach((x, i) => C.push({ id: 'x' + i, user_id: 'user-2', card_id: x.card_id, market: 'WEST', idioma: 'es', estado: 'near_mint', variante: 'normal', cantidad: 1, cambio: 1 })); doy.forEach((c) => W.push({ user_id: 'user-2', card_id: c.card_id, market: 'WEST', idioma: null, prioridad: 1, created_at: new Date().toISOString() })) }
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: conCruce })
    await p.evaluate(() => PokeDocMarco.abrir('/perfil')); await p.espera("d.querySelector('[aria-label=\"Tu código\"]')")
    const de = await p.D("return w.eval('import(\"/js/app-codigo.js\")').then((m) => ['https://pokedoc.es/usuario/Misty', 'https://pokedoc.es/r/Misty?x=1', 'https://pokedoc.es/mi-coleccion?u=Misty', 'https://malo.es/usuario/Misty', 'https://xpokedoc.es/usuario/Misty', 'https://pokedoc.es/usuario/a%2Fb', 'hola'].map(m.usuarioDelCodigo))")
    ck('de quién es un código, y los que no son nuestros', JSON.stringify(de) === JSON.stringify(['Misty', 'Misty', 'Misty', null, null, null, null]), de)
    await p.toca('[aria-label="Tu código"]'); await p.espera("d.querySelector('.cod-qr svg') && /para cambiar/.test(d.querySelector('.cod-cuentas').textContent)")
    ck('tu código, con lo que das y buscas', /2 para cambiar\s*3 buscadas/.test(await p.D("return d.querySelector('.cod-cuentas').innerText")), await p.D("return d.querySelector('.cod-cuentas').innerText"))
    await p.evaluate(() => { __A__.codigo = 'https://pokedoc.es/usuario/Ash' }); await p.toca('[data-cod=escanear]'); await p.espera("/Ese es el tuyo/.test(d.querySelector('.cod-estado')?.textContent)")
    await p.evaluate(() => { __A__.codigo = 'https://ejemplo.com' }); await p.espera("/no es de PokeDoc/.test(d.querySelector('.cod-estado')?.textContent)")
    ck('el tuyo o uno de otra web: lo dice y sigue mirando', true)
    await p.evaluate(() => { __A__.codigo = 'https://pokedoc.es/usuario/Misty' }); await p.espera("d.querySelector('.cod footer')")
    const c = await p.D("return { t: d.querySelector('.cod-quien h2').textContent, n: [...d.querySelectorAll('.cod-bloque h3 b')].map((x) => x.textContent), cam: !!d.querySelector('.cod video') }")
    ck('el de Misty: qué os cuadra, y la cámara apagada', /Os cuadran 5 cartas/.test(c.t) && c.n.join() === '3,2' && !c.cam, c)
    await p.toca('[data-cod=proponer]'); await p.espera("[...d.querySelectorAll('dialog[open]')].some((x) => !x.classList.contains('cod'))")
    ck('«Proponer este cambio» abre la propuesta', true)
    ck('sin errores', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.waitForFunction(() => __A__.widgets, null, { timeout: 15000 })
    const x = await p.evaluate(() => __A__.widgets)
    ck('Inicio deja lo suyo a los widgets', /€/.test(x.valor) && x.racha === 12 && Array.isArray(x.puntos), x)
    await p.evaluate(() => PokeDocMarco.abrir('/ajustes?ver=avisos')); await p.espera("d.querySelector('[data-canal=push]')"); await p.toca('[data-canal=push]'); await p.espera("d.querySelector('[data-recordar=racha]')")
    ck('sin pedirlo no hay ningún aviso puesto', await p.evaluate(() => __A__.avisos.length === 0 && __A__.permiso === 'prompt'))
    await p.toca('[data-recordar=racha]'); await p.waitForFunction(() => __A__.avisos.length)
    const a = await p.evaluate(() => __A__.avisos)
    ck('al encender «Tu racha» pide permiso y lo deja puesto', a.length === 1 && a[0].id === 1 && /racha de 12/.test(a[0].title) && a[0].extra.va === '/', a)
    await p.evaluate(() => __A__.oy.localNotificationActionPerformed.forEach((f) => f({ notification: { extra: { va: '/retos' } } }))); await p.espera("/retos/.test(w.location.pathname)")
    ck('tocar un aviso abre lo suyo', true)
    await p.evaluate(() => { const k = 'sb-x-auth-token'; dispatchEvent(new StorageEvent('storage', { key: k, oldValue: JSON.stringify({ user: { id: 'user-1' } }), newValue: null })) }); await p.waitForTimeout(700)
    ck('al salir de la cuenta, ni avisos ni cifras en el móvil', await p.evaluate(() => __A__.avisos.length === 0 && !__A__.widgets.valor))
    ck('sin errores', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.evaluate(() => { __A__.niega = true; PokeDocMarco.abrir('/ajustes?ver=avisos') }); await p.espera("d.querySelector('[data-canal=push]')"); await p.toca('[data-canal=push]'); await p.espera("d.querySelector('[data-recordar=racha]')")
    await p.toca('[data-recordar=racha]'); await p.espera("/no tiene permiso/.test(d.querySelector('#ajCanal').textContent)")
    ck('si no das permiso, lo dice y no se queda encendido', await p.D("return !d.querySelector('[data-recordar=racha]').checked"))
  })(),
])
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
