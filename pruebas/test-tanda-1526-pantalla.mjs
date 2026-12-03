// Tanda 1526 — Carga de una vez, en toda la web (D, E y F de la propuesta
// «Carga de una vez»; la 1525 hizo el Panel, la ficha y las pestañas).
//
// PINGU: «vamos a intentar que todas las páginas carguen bien, sin romperse y
// cargando de nuevo, sin romper estructura, sensación de web app pulida».
// Esta es la GUARDIANA: en un iPhone, con datos de prueba, la base a 500 ms y
// las fotos a 500 ms, cada página
//   · no salta (CLS < 0,1) ni la primera vez ni al VOLVER (con lo guardado);
//   · al volver, no tira y rehace las zonas que ya se arreglaron (la barra de
//     abajo, los bloques de Inicio, los mazos, el Resumen de Mis partidas, las
//     noticias, la tarjeta de Cambios del perfil).
// Una zona «rehecha» es la que pierde contenido de verdad (no un esqueleto)
// para volver a ponerlo: lo cuenta igual que herramientas/medir-recargas.mjs.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { sembrar, BASE } from './fixtures-app.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const leer = (f) => readFileSync(join(RAIZ, f), 'utf8')
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('── 1. Lo que va en el código ──')
{
  const conPoner = ['js/barra-movil.js', 'js/home.js', 'js/portada-bloques.js', 'js/noticias.js', 'js/mazos.js', 'js/mis-partidas.js', 'js/perfil-trueque.js', 'js/mi-coleccion/panel.js']
  const sin = conPoner.filter((f) => !/import \{ ponerHtml \} from '\.\.?\/(\.\.\/)?pintar-sin-tirar\.js'/.test(leer(f)))
  check('las zonas que se repintan pintan con `ponerHtml`', !sin.length, sin.join(', '))
  check('  …la barra de abajo ya no compara el HTML entero', !/barra\.innerHTML !== html/.test(leer('js/barra-movil.js')))
  check('el titular de /noticias nace en esqueleto, y la página 2 lo quita', /id="noticiaTitular"><div class="noticia-titular noticia-titular-esq" aria-hidden="true">/.test(leer('noticias.html')) && /\[\?&\]p=/.test(leer('noticias.html')))
  check('sin noticias, el aviso va en el sitio del titular', /titular\.innerHTML = `<p class="empty-state">Todavía no hay noticias/.test(leer('js/noticias.js')))
  for (const f of ['perfil.html', 'usuario.html']) {
    check(`${f}: el nombre, la arroba y la descripción en esqueleto`, /id="heroInfo"><div class="perfil-nombre perfil-esq"[^>]*><h1><i class="skeleton pf-esq-txt">/.test(leer(f)) && /class="profile-bio perfil-esq"/.test(leer(f)))
    check(`${f}: la tarjeta de Cambios sin \`hidden\` (vacía no se ve por CSS)`, /<section class="perfil-trueque" id="perfilTrueque" aria-label="Cambios"><\/section>/.test(leer(f)))
  }
  check('la tarjeta de Cambios se guarda con lo demás del perfil', /'profileStats', 'perfilTrueque'/.test(leer('js/perfil.js')) && /'profileStats', 'perfilTrueque'/.test(leer('js/usuario.js')))
  check('la celda del nivel guarda su alto y Cambios vacía no se ve', /#franjaNivel:empty \{ min-height: 48px; \}/.test(leer('css/perfil.css')) && /\.perfil-trueque:empty \{ display: none; \}/.test(leer('css/perfil.css')))
  check('«Invita a tus amigos» espera con su parte de abajo, sin verse', /\.inv-abajo\[data-esperando\] \{ visibility: hidden; \}/.test(leer('css/perfil.css')) && /esperando: true/.test(leer('js/invitar.js')))
  check('el constructor nace sin «Cartas · Lista» ni sello con un mazo nuevo', /pokedoc-constructor-borrador[\s\S]{0,200}cm-sin-cartas/.test(leer('constructor.html')) && /\.cm-resumen\.cm-sin-cartas :is\(\.cm-vistas, \.cm-sello\)/.test(leer('css/constructor.css')))
  check('`ponerHtml` avisa con `pd-pintado` aunque no cambie nada, y la vigía de lo guardado lo escucha (si no, el punto de «pidiendo lo nuevo» no se apaga: la 984)', /dispatchEvent\(new Ev\('pd-pintado'\)\)/.test(leer('js/pintar-sin-tirar.js')) && /addEventListener\('pd-pintado', alDia\)/.test(leer('js/ultima-vista.js')))
  check('el Panel sin cartas no pone el esqueleto de Expansiones', /const vacia = !ctx\.pTodo\(\)\[0\]\.length/.test(leer('js/mi-coleccion/panel.js')))
}

// Las zonas que no pueden volver a tirarse al VOLVER a la página.
const PAGINAS = [
  { ruta: '/index.html', arregladas: ['nav.bm', 'div#foroVivo', 'div#noticiaPortada', 'div#retoTarjetas'] },
  { ruta: '/noticias', arregladas: ['nav.bm', 'div#noticiaTitular', 'div#noticiasRejilla'] },
  { ruta: '/perfil', arregladas: ['nav.bm', 'section#perfilTrueque'] },
  // La primera visita a OTRA persona: su tarjeta de Cambios sale o no según sus
  // datos, que llegan tras dos consultas seguidas (la persona y sus listas), y
  // no hay nada guardado aún. Empuja las pestañas ~0,09 por sí sola: tope 0,12
  // solo aquí, dicho en SCHEMA 1526 como lo que queda.
  { ruta: '/usuario?u=Ash', arregladas: ['nav.bm', 'section#perfilTrueque'], limitePrimera: 0.12 },
  { ruta: '/constructor', arregladas: ['nav.bm'] },
  { ruta: '/mazos', arregladas: ['nav.bm', 'div#mzLista'] },
  { ruta: '/mis-partidas', arregladas: ['nav.bm', 'div#partidasResumenJuego'] },
  { ruta: '/mi-coleccion', arregladas: ['nav.bm', 'div#mcResumenPanel', 'div#mcVistazos'] },
  { ruta: '/carta?id=sv08-1', arregladas: ['nav.bm'] },
  { ruta: '/torneos', arregladas: ['nav.bm'] },
  { ruta: '/foro', arregladas: ['nav.bm'] },
  { ruta: '/meta', arregladas: ['nav.bm'] },
]

function instrumentar() {
  const siempre = new Proxy({}, { get: () => 500 })
  window.__FAKE_RETRASO__ = siempre
  window.__RPC_RETRASO__ = siempre
  try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())); localStorage.setItem('sb-prueba-auth-token', JSON.stringify({ user: { id: 'user-1' } })) } catch {}
  window.__rehechos = []
  window.__cls = 0
  window.__fuentes = []
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      if (e.hadRecentInput) continue
      window.__cls += e.value
      if (e.value > 0.01) window.__fuentes.push(...(e.sources || []).map((s) => `${s.node?.tagName?.toLowerCase() || '?'}${s.node?.id ? '#' + s.node.id : ''}`))
    }
  }).observe({ type: 'layout-shift', buffered: true })
  const nombre = (n) => n && n.tagName ? `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${!n.id && n.classList?.length ? '.' + [...n.classList].slice(0, 2).join('.') : ''}` : '?'
  const esEspera = (n) => n.nodeType === 1 && (n.matches?.('.skeleton, [class*="esqueleto"], [aria-busy="true"], .cargando, .mc-cargando, [class*="-esq"]') || n.querySelector?.('.skeleton, [class*="esqueleto"]'))
  const obs = new MutationObserver((lista) => {
    for (const m of lista) {
      if (m.type !== 'childList') continue
      let quitados = 0, puestos = 0
      for (const n of m.removedNodes) if (n.nodeType === 1 && !esEspera(n)) quitados += 1 + n.getElementsByTagName('*').length
      for (const n of m.addedNodes) if (n.nodeType === 1) puestos += 1 + n.getElementsByTagName('*').length
      if (quitados < 12 || puestos < 6) continue
      window.__rehechos.push(nombre(m.target))
    }
  })
  document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, { childList: true, subtree: true }))
}

console.log('\n── 2. Ninguna página salta ni rehace lo arreglado (iPhone, datos, base y fotos a 500 ms) ──')
const b = await chromium.launch()
for (const { ruta, arregladas, limitePrimera = 0.1 } of PAGINAS) {
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.addInitScript(instrumentar)
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|r2\.limitlesstcg|raw\.githubusercontent|api\.tcgdex\.net|images\.pokemontcg|digitaloceanspaces/, (r) => setTimeout(() => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="825"/>' }).catch(() => {}), 500))
  await ctx.route(/\/\.netlify\/functions\//, (r) => setTimeout(() => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }).catch(() => {}), 500))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  for (const pasada of ['primera vez', 'al volver']) {
    if (pasada === 'primera vez') await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
    else await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(6000)
    const { cls, fuentes, rehechos } = await page.evaluate(() => ({ cls: window.__cls, fuentes: window.__fuentes, rehechos: window.__rehechos }))
    const tope = pasada === 'primera vez' ? limitePrimera : 0.1
    check(`${ruta}, ${pasada}: CLS ${cls.toFixed(3)} (< ${tope})`, cls < tope, [...new Set(fuentes)].join(', '))
    if (pasada === 'al volver') {
      const mal = rehechos.filter((z) => arregladas.includes(z))
      check(`${ruta}, al volver: no rehace ${arregladas.join(', ')}`, !mal.length, mal.join(', '))
    }
  }
  check(`${ruta}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
