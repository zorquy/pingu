// Tanda 1696 — La app 1.0: cuándo se avisa de una versión nueva y cuándo se obliga; los enlaces de pokedoc.es que abren
// la app (todos con su pantalla, y nada que no sepa abrir); el número, igual en los tres sitios; los avisos se ofrecen
// al hacer algo, no al abrir; y los errores de la app, aparte en Admin.
import { existsSync, readFileSync } from 'node:fs'
const REPO = process.env.PD_RAIZ || '/home/user/pingu', A = `${REPO}/app-movil/`
let fails = 0
const check = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && x !== '' ? ' — ' + String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 300) : ''}`) }
const lee = (p) => readFileSync(p, 'utf8')
const { queHacer } = await import(`${A}src/base/version-reglas.js`)
console.log('── Versión nueva ──')
const I = { ultima: 15, minima: 14, android: 'https://x', ios: '' }
check('con la última o una más nueva, nada', queHacer(I, 15, 'android') === null && queHacer(I, 16, 'android') === null)
check('hay una nueva: se avisa, y una vez por versión', queHacer(I, 14, 'android') === 'avisa' && queHacer(I, 14, 'android', '15') === null && queHacer({ ...I, ultima: 16 }, 14, 'android', '15') === 'avisa')
check('sin enlace en esa tienda no se avisa', queHacer(I, 14, 'ios') === null)
check('una que ya no funciona obliga, también sin enlace y aunque ya se viera', queHacer(I, 13, 'ios') === 'obliga' && queHacer(I, 13, 'android', '15') === 'obliga')
check('si no llega o llega mal, nada', [null, 'x', {}, { minima: 'a' }].every((x) => queHacer(x, 14, 'android') === null))
const web = JSON.parse(lee(`${REPO}/app-version.json`)), P = Number(lee(`${A}src/base/version.js`).match(/PAQUETE = (\d+)/)[1])
check('el de la web no pide más de lo que hay ni obliga a nadie de más', web.ultima <= P && web.minima < P, web)
const j = JSON.parse(lee(`${A}app.json`)).expo, g = lee(`${A}android/app/build.gradle`)
check('el número, igual en app.json y en Gradle', g.includes(`versionCode ${j.android.versionCode}`) && g.includes(`versionName "${j.version}"`))

console.log('── Los enlaces ──')
const E = lee(`${A}src/enlaces.js`), M = lee(`${A}android/app/src/main/AndroidManifest.xml`)
const rutas = j.android.intentFilters[0].data.map((d) => d.pathPrefix)
const deEnlaces = E.slice(E.indexOf('export function pantallaDe'), E.indexOf('export const destino'))
check('cada ruta que abre la app tiene su pantalla', rutas.length >= 10 && rutas.every((r) => deEnlaces.includes(`p[0] === '${r.replaceAll('/', '')}'`)), rutas)
check('  …y están las mismas en el Android que se compila, comprobadas', rutas.every((r) => M.includes(`android:pathPrefix="${r}"`)) && (M.match(/pathPrefix/g) || []).length === rutas.length && /<intent-filter android:autoVerify="true"[^>]*>/.test(M))
check('ni la raíz, ni /admin, ni entrar: eso es de la web', !rutas.some((r) => ['/', '/admin', '/auth', '/tienda'].includes(r.replace(/\/$/, '') || '/')))
const al = JSON.parse(lee(`${REPO}/.well-known/assetlinks.json`))
check('la web dice que esa app es la suya', al[0].target.package_name === 'es.pokedoc.app' && /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(al[0].target.sha256_cert_fingerprints[0]))
check('lo que la app no sabe abrir va a un navegador con nombre (si no, volvía a ella)', /browserPackage: navegador/.test(E) && /else if \(!p && \/\^https:/.test(lee(`${A}src/App.js`)))

console.log('── Remates ──')
check('sin «Beta»', !/beta/i.test(lee(`${A}src/base/version.js`)) && !existsSync(`${A}src/piezas/Beta.js`))
check('los avisos se ofrecen al apuntarte, escribir, proponer o pedir', ['datos/torneo.js', 'datos/mensajes.js', 'datos/tratos.js', 'piezas/Pedido.js', 'piezas/ComprarEnTienda.js'].every((p) => /ofrecerAvisos\('/.test(lee(`${A}src/${p}`))) && !/usarNoLeidos/.test(lee(`${A}src/piezas/OfrecerAvisos.js`)))
check('la isla caduca al acabar el tiempo (se quedaba en 0:00)', /staleDate: hasta\?\.addingTimeInterval\(1\)/.test(lee(`${A}modules/casa/ios/CasaModule.swift`)))
const ad = lee(`${REPO}/admin/js/admin.js`)
check('en Admin, los errores de la app aparte y con su móvil', /data-errores-de/.test(ad) && /like\('page_url', '\/app\/%'\)/.test(ad) && /movil\(\)/.test(lee(`${A}src/base/fallos.js`)))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
