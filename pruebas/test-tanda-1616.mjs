// Tanda 1616 — La app de Android e iPhone (app-nativa/, Capacitor) abre pokedoc.es con
// `window.Capacitor`. Aquí se finge esa app en el navegador de pruebas y se mira lo que la
// web hace distinto SOLO dentro: la marca en-app, no ofrecer instalar, el botón «atrás»
// cierra primero lo abierto, los enlaces de fuera van a la pestaña del navegador, la barra
// del sistema sigue al tema y «Entrar con Google» sale por el navegador y vuelve con sesión.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import fs from 'node:fs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const { sesionDeLaVuelta, VUELTA_DE_ENTRAR } = await import(`${RAIZ}/js/app-nativa.js`)
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('— La vuelta de Google (pura)')
check('implícito: el hash trae las dos llaves', JSON.stringify(sesionDeLaVuelta(`${VUELTA_DE_ENTRAR}#access_token=a1&refresh_token=r1&expires_in=3600`)) === '{"access_token":"a1","refresh_token":"r1"}')
check('PKCE: ?code=', sesionDeLaVuelta(`${VUELTA_DE_ENTRAR}?code=c9`)?.code === 'c9')
check('un error de Google se dice', sesionDeLaVuelta(`${VUELTA_DE_ENTRAR}#error=access_denied&error_description=Cancelado`)?.error === 'Cancelado')
check('otra dirección no es la vuelta', sesionDeLaVuelta('https://pokedoc.es/') === null && sesionDeLaVuelta(undefined) === null)

console.log('— El proyecto de la app')
const cfg = JSON.parse(fs.readFileSync(`${RAIZ}/app-nativa/capacitor.config.json`, 'utf8'))
// Desde la 1618 la web va dentro: la app se sirve a sí misma como pokedoc.es (test-tanda-1618).
check('se sirve como pokedoc.es, con la web dentro', cfg.server?.hostname === 'pokedoc.es' && !cfg.server?.url && fs.existsSync(`${RAIZ}/app-nativa/www/index.html`))
const manifest = fs.readFileSync(`${RAIZ}/app-nativa/android/app/src/main/AndroidManifest.xml`, 'utf8')
check('Android recibe la vuelta de Google y los enlaces de pokedoc.es', manifest.includes('android:scheme="es.pokedoc.app"') && /autoVerify="true"[\s\S]*android:host="pokedoc.es"/.test(manifest))
check('iPhone recibe la vuelta de Google', fs.readFileSync(`${RAIZ}/app-nativa/ios/App/App/Info.plist`, 'utf8').includes('<string>es.pokedoc.app</string>'))
const internos = fs.readFileSync(`${RAIZ}/netlify/edge-functions/internos.js`, 'utf8')
check('la carpeta de la app no se sirve en la web', internos.includes("'/app-nativa/*'"))

const browser = await chromium.launch()
async function abrir(ruta, { plataforma = 'android', tema = 'dark', sesion = null } = {}) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'es-ES', colorScheme: tema, serviceWorkers: 'block' })
  await ctx.addInitScript(({ plataforma, tema, sesion }) => {
    if (sesion) window.__FAKE_SESSION__ = sesion
    try { localStorage.setItem('pokedoc-theme', tema); localStorage.setItem('pd-cookies', 'ok') } catch {}
    const oyentes = {}
    window.__APP__ = { oyentes, abiertas: [], cerradas: 0, estilos: [], minimizada: 0 }
    window.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => plataforma,
      Plugins: {
        App: { addListener: (n, f) => { (oyentes[n] ||= []).push(f); return Promise.resolve({ remove() {} }) }, getLaunchUrl: () => Promise.resolve({}), minimizeApp: () => { window.__APP__.minimizada++; return Promise.resolve() }, exitApp: () => {} },
        Browser: { open: (o) => { window.__APP__.abiertas.push(o.url); return Promise.resolve() }, close: () => { window.__APP__.cerradas++; return Promise.resolve() } },
        SystemBars: { setStyle: (o) => { window.__APP__.estilos.push(o.style); return Promise.resolve() } },
      },
    }
    window.__pulsar = (n, d) => (oyentes[n] || []).forEach((f) => f(d))
  }, { plataforma, tema, sesion })
  await ctx.route(/\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition|Transition was aborted/.test(String(e))) errores.push(String(e).slice(0, 200)) })
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1800)
  return { ctx, page, errores }
}

console.log('— Dentro de la app (Android)')
{
  const { ctx, page, errores } = await abrir('/index.html')
  const m = await page.evaluate(() => ({ clase: document.documentElement.classList.contains('en-app'), app: document.documentElement.dataset.app, atras: (window.__APP__.oyentes.backButton || []).length, url: (window.__APP__.oyentes.appUrlOpen || []).length, estilos: window.__APP__.estilos }))
  check('la página lleva la marca en-app y sabe que es Android', m.clase && m.app === 'android', JSON.stringify(m))
  check('escucha el «atrás» y los enlaces que abren la app', m.atras === 1 && m.url === 1, JSON.stringify(m))
  check('tema oscuro: la barra del sistema con letra clara', m.estilos.at(-1) === 'DARK', JSON.stringify(m.estilos))
  const instalada = await page.evaluate(() => import('/js/instalar.js').then((x) => x.estaInstalada(window)))
  check('no se ofrece instalar: ya es la app', instalada === true)
  // Un pop-up abierto: el «atrás» lo cierra a él y no cambia de página.
  await page.evaluate(() => { const d = document.createElement('dialog'); d.id = 'pruebaDialogo'; d.textContent = 'Hola'; document.body.appendChild(d); d.showModal(); history.pushState({}, '', '#otra') })
  await page.evaluate(() => window.__pulsar('backButton', { canGoBack: true }))
  await page.waitForTimeout(300)
  const tras = await page.evaluate(() => ({ abierto: document.getElementById('pruebaDialogo')?.open, hash: location.hash }))
  check('«atrás» con un pop-up abierto: se cierra el pop-up y sigues en la página', tras.abierto === false && tras.hash === '#otra', JSON.stringify(tras))
  await page.evaluate(() => window.__pulsar('backButton', { canGoBack: true }))
  await page.waitForTimeout(400)
  check('«atrás» sin nada abierto: la página de antes', await page.evaluate(() => location.hash === ''))
  // Un enlace a otra web: a la pestaña del navegador, sin salir de PokeDoc.
  await page.evaluate(() => { const a = document.createElement('a'); a.href = 'https://www.cardmarket.com/es/Pokemon'; a.id = 'fuera'; a.textContent = 'CM'; document.body.appendChild(a); const b = document.createElement('a'); b.href = '/novedades'; b.id = 'dentro'; b.textContent = 'N'; document.body.appendChild(b) })
  await page.click('#fuera')
  await page.waitForTimeout(300)
  const ab = await page.evaluate(() => ({ abiertas: window.__APP__.abiertas, aqui: location.host }))
  check('un enlace a Cardmarket se abre en la pestaña del navegador y PokeDoc sigue', ab.abiertas.includes('https://www.cardmarket.com/es/Pokemon') && ab.aqui === new URL(BASE).host, JSON.stringify(ab))
  // El tema claro cambia la barra del sistema.
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
  await page.waitForTimeout(200)
  check('al pasar a tema claro, la barra del sistema con letra oscura', (await page.evaluate(() => window.__APP__.estilos.at(-1))) === 'LIGHT')
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('— Entrar con Google desde la app')
{
  const { ctx, page, errores } = await abrir('/auth.html')
  // Lo que pide a Supabase: sin saltar, con la vuelta a la app y eligiendo cuenta.
  const r = await page.evaluate(async () => {
    const { supabase } = await import('/js/supabase.js')
    const pedido = {}
    supabase.auth.signInWithOAuth = async (o) => { Object.assign(pedido, o); return { data: { url: 'https://accounts.google.com/o/oauth2/auth?x=1' }, error: null } }
    let puesta = null
    supabase.auth.setSession = async (s) => { puesta = s; return { error: null } }
    const m = await import('/js/app-nativa.js')
    const { error } = await m.entrarConGoogleEnLaApp(supabase, { volver: '/novedades' })
    window.__puesta = () => puesta
    return { error, pedido, abiertas: window.__APP__.abiertas }
  })
  check('pide la dirección sin saltar, con la vuelta a la app y «elige cuenta»', r.pedido.options?.skipBrowserRedirect === true && r.pedido.options?.redirectTo === 'es.pokedoc.app://auth' && r.pedido.options?.queryParams?.prompt === 'select_account', JSON.stringify(r.pedido))
  check('y la abre en el navegador del sistema', r.abiertas.includes('https://accounts.google.com/o/oauth2/auth?x=1'), JSON.stringify(r.abiertas))
  await page.evaluate(() => window.__pulsar('appUrlOpen', { url: 'es.pokedoc.app://auth#access_token=AT&refresh_token=RT&expires_in=3600' }))
  await page.waitForURL(/novedades/, { timeout: 5000 }).catch(() => {})
  check('a la vuelta: cierra el navegador, guarda la sesión y te lleva a donde ibas', /\/novedades/.test(page.url()), page.url())
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('— En el navegador normal, nada cambia')
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'es-ES', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  const pedidos = []
  page.on('request', (q) => pedidos.push(q.url()))
  await page.goto(`${BASE}/index.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  check('sin la app no se baja app-nativa.js ni sale la marca', !pedidos.some((u) => u.includes('app-nativa.js')) && !(await page.evaluate(() => document.documentElement.classList.contains('en-app'))))
  await ctx.close()
}

await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
