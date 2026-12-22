// Tanda 1618 — La web va DENTRO de la app (la C de verdad). La app sirve la web desde el
// móvil como pokedoc.es (RutasWebViewClient.java / RutasRouter.swift) con la tabla de
// direcciones de netlify.toml, se baja sola lo que cambie en pokedoc.es (huellas-app.txt +
// huellas.json → Documents|files/pd-web/<versión>) y, en el iPhone, manda a pokedoc.es lo
// que es de una función. Aquí: lo puro en Node, el empaquetado de verdad, una actualización
// fingida de principio a fin y la página fingiendo la app.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const { rutasDeNetlify, resolverRuta, casa } = await import(`${RAIZ}/herramientas/rutas-netlify.mjs`)
const app = { ...(await import(`${RAIZ}/js/app-nativa.js`)) }
// Desde la 1626 esto corre antes que los módulos, en app-temprano.js.
{ const w = { fetch: async () => ({}), Capacitor: { isNativePlatform: () => true, Plugins: {} } }; (await import('node:vm')).default.runInNewContext(fs.readFileSync(`${RAIZ}/js/app-temprano.js`, 'utf8'), { window: w, URL }); app.esDeRed = w.PokeDocApp.esDeRed }

console.log('— Las direcciones (las de Netlify, en la app)')
const rutas = rutasDeNetlify(fs.readFileSync(`${RAIZ}/netlify.toml`, 'utf8'))
const existe = (p) => fs.existsSync(path.join(RAIZ, p))
const casos = { '/': '/index.html', '/foro': '/foro.html', '/foro/general': '/foro.html', '/carta/ninetales-sv03-199': '/carta.html', '/usuario/pingu': '/usuario.html', '/cursos': '/aprender.html', '/aprender': '/aprender.html', '/reto': '/retos.html', '/creadores/unete': '/creadores-unete.html', '/guia/detectar-cartas-falsas': '/guia.html', '/js/app.js': '/js/app.js', '/no-existe-nada': '/404.html', '/mi-coleccion/': '/mi-coleccion.html' }
const mal = Object.entries(casos).filter(([de, a]) => resolverRuta(de, rutas, existe) !== a)
check('cada dirección sirve su página', mal.length === 0, JSON.stringify(mal.map(([d]) => [d, resolverRuta(d, rutas, existe)])))
check('lo de una función va a la red (/sprite/25, /tarjeta/x)', resolverRuta('/sprite/25', rutas, existe)?.red && resolverRuta('/tarjeta/abc', rutas, existe)?.red)
check('casa: :param es un trozo, * es el resto', casa('/usuario/:u', '/usuario/pingu') && !casa('/usuario/:u', '/usuario/a/b') && casa('/tu-2026/*', '/tu-2026/x/y'))
check('ningún dominio de fuera ni el /* final', !rutas.some((r) => r.de === '/*' || /^https?:/.test(r.de)))

console.log('— Android resuelve igual que esto (RutasTabla.java con Java a secas)')
{
  const { execFileSync } = await import('node:child_process')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-java-'))
  const src = fs.readFileSync(`${RAIZ}/app-nativa/android/app/src/main/java/es/pokedoc/app/RutasTabla.java`, 'utf8').replace(/^package [^;]+;/m, '')
  fs.writeFileSync(path.join(dir, 'RutasTabla.java'), src)
  const lista = rutas.map((r) => `new String[]{${JSON.stringify(r.de)}, ${r.red ? 'null' : JSON.stringify(r.a)}}`).join(',\n')
  const pruebas = [...Object.keys(casos), '/sprite/25', '/tarjeta/x', '/r/pingu', '/tu-2026/a/b', '/meta/torneo/9', '/noticias', '/noticias/hola']
  fs.writeFileSync(path.join(dir, 'Paridad.java'), `import java.util.*;\nimport java.io.File;\npublic class Paridad { public static void main(String[] a) { List<String[]> r = new ArrayList<>(Arrays.asList(new String[][]{${lista}})); RutasTabla t = new RutasTabla(r, p -> new File(${JSON.stringify(RAIZ)} + p).isFile()); for (String p : new String[]{${pruebas.map((x) => JSON.stringify(x)).join(',')}}) { String d = t.resolver(p); System.out.println(p + " " + (d == null ? "RED" : d)); } } }`)
  try {
    execFileSync('javac', ['-d', dir, path.join(dir, 'RutasTabla.java'), path.join(dir, 'Paridad.java')], { stdio: 'pipe' })
    const salida = execFileSync('java', ['-cp', dir, 'Paridad'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n')
    const distintos = salida.filter((l) => { const [p, d] = l.split(' '); const js = resolverRuta(p, rutas, existe); return (js?.red ? 'RED' : js) !== d })
    check(`las ${salida.length} direcciones dan lo mismo en Java y en JS`, salida.length === pruebas.length && distintos.length === 0, distintos.join(' | '))
  } catch (e) {
    check('Java compila y corre RutasTabla', false, String(e.stderr || e).slice(0, 300))
  }
  fs.rmSync(dir, { recursive: true, force: true })
}

console.log('— Empaquetar (la web dentro de la app)')
const { empaquetar } = await import(`${RAIZ}/app-nativa/empaquetar.mjs`)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-paquete-'))
const r = empaquetar({ destino: tmp })
const h = JSON.parse(fs.readFileSync(path.join(tmp, 'huellas.json'), 'utf8'))
check('lleva las páginas, css, js, assets, la tabla y las huellas', fs.existsSync(path.join(tmp, 'index.html')) && fs.existsSync(path.join(tmp, 'js/app.js')) && fs.existsSync(path.join(tmp, 'rutas.json')) && fs.existsSync(path.join(tmp, 'huellas-base.json')) && h.va === r.version, JSON.stringify(r))
check('sin el panel, el worker ni lo que ninguna página pide', !fs.existsSync(path.join(tmp, 'admin')) && !fs.existsSync(path.join(tmp, 'sw.js')) && !fs.existsSync(path.join(tmp, 'assets/social')) && !fs.existsSync(path.join(tmp, 'assets/arranque')))
check('las huellas cuentan las páginas (p) y la versión de todo (va)', h.p['/index.html'] && h.p['/rutas.json'] && /^[0-9a-f]{12}$/.test(h.va))
fs.rmSync(tmp, { recursive: true, force: true })

console.log('— El plan de una actualización (puro)')
{
  const base = { f: { '/js/a.js': '1', '/js/b.js': '1' }, p: { '/index.html': '1' } }
  const ahora = { f: { '/js/a.js': '2', '/js/b.js': '1' }, p: { '/index.html': '1' } }
  const nueva = { f: { '/js/a.js': '2', '/js/b.js': '3', '/js/c.js': '1', '/assets/social/x.png': '9' }, p: { '/index.html': '1' } }
  const pl = app.planDeActualizacion({ base, ahora, nueva, capaActual: 'v1' })
  check('baja lo nuevo, copia lo que ya tenía bajado y no toca lo que trae la app', JSON.stringify(pl) === JSON.stringify({ bajar: ['/js/b.js', '/js/c.js'], copiar: ['/js/a.js'] }), JSON.stringify(pl))
  const pl2 = app.planDeActualizacion({ base, ahora: base, nueva, capaActual: null })
  check('sin versión bajada antes, se baja todo lo distinto', JSON.stringify(pl2.bajar) === JSON.stringify(['/js/a.js', '/js/b.js', '/js/c.js']) && pl2.copiar.length === 0, JSON.stringify(pl2))
}
check('esDeRed: funciones y rutas de la tabla', app.esDeRed('/.netlify/functions/x') && app.esDeRed('/sprite/25', ['/sprite/:n']) && !app.esDeRed('/js/app.js', ['/sprite/:n']))
check('vibrar: corto ligero, medio, largo fuerte y un patrón es error', JSON.stringify([10, 20, 60, [40, 60, 40], 0].map(app.estiloDeVibracion)) === JSON.stringify([{ impact: 'LIGHT' }, { impact: 'MEDIUM' }, { impact: 'HEAVY' }, { notification: 'ERROR' }, null]))
check('aDireccionPublica: capacitor:// y localhost pasan a pokedoc.es', app.aDireccionPublica('Mira capacitor://pokedoc.es/carta/x y https://localhost/foro') === 'Mira https://pokedoc.es/carta/x y https://pokedoc.es/foro')

console.log('— Una actualización de principio a fin (fingida)')
{
  const local = { '/huellas.json': { v: 'x', va: '111111111111', f: { '/js/a.js': '1', '/js/b.js': '1' }, p: { '/index.html': '1' } }, '/huellas-base.json': { v: 'x', va: '111111111111', f: { '/js/a.js': '1', '/js/b.js': '1' }, p: { '/index.html': '1' } } }
  const remoto = { v: 'y', va: '222222222222', f: { '/js/a.js': '1', '/js/b.js': '2' }, p: { '/index.html': '5' } }
  const disco = {}
  const pasos = []
  const win = {
    atob: (x) => Buffer.from(x, 'base64').toString('latin1'),
    fetch: async (u) => ({ json: async () => local[u.split('?')[0]] }),
    localStorage: { getItem: () => null, setItem() {} },
    Capacitor: { isNativePlatform: () => true, Plugins: {
      CapacitorHttp: { get: async ({ url }) => ({ data: url.includes('huellas-app.txt') ? '222222222222\n' : JSON.stringify(remoto) }) },
      Filesystem: {
        readFile: async ({ path: p, encoding }) => { if (!(p in disco)) throw new Error('no'); return { data: encoding ? disco[p] : Buffer.from(/html/.test(p) ? '</html>' : disco[p]).toString('base64') } },
        writeFile: async ({ path: p, data }) => { disco[p] = data; pasos.push('escribe ' + p) },
        // Desde la 1623 se baja con otro nombre, se comprueba y se renombra.
        downloadFile: async ({ url, path: p }) => { disco[p] = 'bajado:' + url },
        rename: async ({ from, to }) => { disco[to] = disco[from]; delete disco[from]; pasos.push('baja ' + to) },
        stat: async ({ path: p }) => { if (!(p in disco)) throw new Error('no') },
        copy: async () => {}, deleteFile: async () => {}, readdir: async () => ({ files: [] }),
      },
    } },
  }
  const res = await app.buscarActualizacion({ win, ahoraMs: 1 })
  check('baja solo lo distinto (b.js e index.html) a pd-web/<versión>', res.hecho && res.bajados === 2 && disco['pd-web/222222222222/js/b.js'] === 'bajado:https://pokedoc.es/js/b.js' && disco['pd-web/222222222222/index.html'], JSON.stringify(res))
  check('apunta la versión nueva lo ÚLTIMO, cuando ya está todo', pasos.at(-1) === 'escribe pd-web/actual.txt' && disco['pd-web/actual.txt'] === '222222222222', JSON.stringify(pasos))
  const otra = await app.buscarActualizacion({ win, ahoraMs: 2 })
  check('la segunda vez no vuelve a bajarla', !otra.hecho && otra.motivo === 'ya bajada', JSON.stringify(otra))
}

console.log('— La página, fingiendo la app')
const browser = await chromium.launch()
for (const plataforma of ['ios', 'android']) {
  const d = devices[plataforma === 'ios' ? 'iPhone 13' : 'Pixel 7']
  const ctx = await browser.newContext({ ...d, userAgent: d.userAgent + ' PokeDocApp/1.0', locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript((plataforma) => {
    window.__APP__ = { http: [], copiado: [] }
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plataforma, Plugins: {
      App: { addListener: () => Promise.resolve({}), getLaunchUrl: () => Promise.resolve({}) },
      CapacitorHttp: { request: (o) => { window.__APP__.http.push(o); return Promise.resolve({ status: 200, data: { ok: true }, headers: { 'content-type': 'application/json' } }) }, get: () => Promise.resolve({ data: '' }) },
      Browser: { open: () => Promise.resolve() }, Share: { share: () => Promise.resolve() }, Filesystem: {}, SystemBars: { setStyle: () => Promise.resolve() },
    } }
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__APP__.copiado.push(t); return Promise.resolve() } }, configurable: true }) } catch {}
  }, plataforma)
  await ctx.route(/\/\.netlify\/functions\/|pokedoc\.es\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition|Transition was aborted/.test(String(e))) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}/novedades.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1800)
  const res = await page.evaluate(async () => {
    const j = await (await fetch('https://pokedoc.es/.netlify/functions/prueba?x=1', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"a":1}' })).json()
    const img = document.createElement('img'); img.setAttribute('src', '/sprite/25'); document.body.appendChild(img)
    await new Promise((r) => setTimeout(r, 100))
    await navigator.clipboard.writeText('capacitor://pokedoc.es/carta/x')
    return { j, http: window.__APP__.http.map((o) => ({ url: o.url, method: o.method, data: o.data })), src: img.getAttribute('src'), copiado: window.__APP__.copiado }
  })
  if (plataforma === 'ios') {
    check('iPhone: una función va por CapacitorHttp a pokedoc.es, con su método y su cuerpo', res.http[0]?.url === 'https://pokedoc.es/.netlify/functions/prueba?x=1' && res.http[0]?.method === 'POST' && res.http[0]?.data === '{"a":1}' && res.j.ok === true, JSON.stringify(res))
    check('iPhone: una imagen de /sprite/ pasa a pokedoc.es', res.src === 'https://pokedoc.es/sprite/25', res.src)
  } else {
    check('Android: las funciones van solas por la red (nada por CapacitorHttp)', res.http.length === 0, JSON.stringify(res.http))
  }
  check(`${plataforma}: lo que se copia sale con la dirección de la web`, res.copiado[0] === 'https://pokedoc.es/carta/x', JSON.stringify(res.copiado))
  // Un enlace a https://pokedoc.es/… escrito entero se abre dentro.
  await page.evaluate(() => { const a = document.createElement('a'); a.href = 'https://pokedoc.es/foro'; a.id = 'abs'; a.textContent = 'foro'; document.body.appendChild(a) })
  await page.click('#abs')
  await page.waitForTimeout(800)
  check(`${plataforma}: un enlace a https://pokedoc.es/foro se abre dentro de la app`, new URL(page.url()).host === new URL(BASE).host && /\/foro/.test(page.url()), page.url())
  // 1622: sin conexión, una franja arriba; al volver, se va.
  await ctx.setOffline(true)
  await page.waitForTimeout(300)
  const sin = await page.evaluate(() => document.querySelector('.app-sin-conexion')?.textContent || '')
  await ctx.setOffline(false)
  await page.waitForTimeout(300)
  const con = await page.evaluate(() => !!document.querySelector('.app-sin-conexion'))
  check(`${plataforma}: sin conexión sale la franja y se va al volver`, /Sin conexión/.test(sin) && !con, JSON.stringify({ sin, con }))
  // 1622: en Ajustes, la versión de la web y «Buscar actualización».
  const aj = await page.evaluate(() => import('/js/ajustes-instalar.js').then((m) => m.instalarHtml()))
  check(`${plataforma}: Ajustes enseña la versión de la web y el botón de actualizar`, /La app de PokeDoc/.test(aj) && /data-app-actualizar/.test(aj) && /ajAppVersion/.test(aj))
  check(`${plataforma}: sin errores`, errores.length === 0, errores.join(' | '))
  await ctx.close()
}
await browser.close()

console.log('— La web: sin worker en la app; el resto, igual')
const appjs = fs.readFileSync(`${RAIZ}/js/app.js`, 'utf8')
check('app.js no registra el worker dentro de la app', /serviceWorker' in navigator && !window\.Capacitor\?\.isNativePlatform\?\.\(\)\) navigator\.serviceWorker\.register/.test(appjs))
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
