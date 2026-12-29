// LA APP ESTÁ EN LAS TIENDAS (tanda 1741). Escribe en cada página la tira del móvil, el
// botón «App» del ordenador y los dos botones del pie, y en /app el salto a la tienda.
//
// EL INTERRUPTOR son los dos enlaces de `app-version.json` (`ios` y `android`): con los
// dos puestos, todo sale; con uno o ninguno, las páginas quedan sin NADA de esto (PINGU,
// 2026-12-29: «cuando las dos estén publicadas; por ahora no liaría a la gente»).
// Encender o apagar:
//
//     1. poner (o vaciar) los dos enlaces en app-version.json
//     2. node generar-tiendas.mjs
//
// Va el último de los generadores: detrás de generar-barra-movil, generar-cartas y
// generar-precargas. La prueba 1741 comprueba que el repo lleva lo que sale de aquí.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { enlacesValidos, botonesDeTiendas, idDeApple } from './js/tiendas-app.js'
import { icons } from './js/icons.js'
import { svgQR } from './js/qr.js'

const RAIZ = dirname(fileURLToPath(import.meta.url))
const A = '<!-- tiendas: lo escribe generar-tiendas.mjs (1741) -->'
const Z = '<!-- /tiendas -->'

// Donde se juega, se escribe o se está en una mesa no sale ningún aviso (ni el de Apple).
export const SIN_AVISO = ['app', '404', 'constructor', 'laboratorio', 'editor-guia', 'mensajes', 'torneo', 'evento', 'tu-anio', 'carta-del-dia', 'mas-caro', 'quien-es', 'ordena-precio', 'que-expansion', 'parejas', 'nueve', 'curso', 'tienda']

// Antes de pintar: qué móvil es y si le toca la tira, para que nada se mueva después.
// En el iPhone con Safari sale el aviso de Apple; la nuestra, en el resto (Chrome, Instagram).
// `pd-tira-app` es «veces:cuándo»: cerrada, 30 días; a la tercera, nunca más.
const ANTES = `<script>(function(){try{var h=document.documentElement,u=navigator.userAgent,l=localStorage,i=/iPhone|iPod/.test(u),a=/Android/.test(u),m=document.querySelector('meta[name="apple-itunes-app"]');m.content+=', app-argument='+location.href.replace(/,/g,'%2C');if(!(i||a)||h.classList.contains('en-app')||navigator.standalone||matchMedia('(display-mode: standalone)').matches||!matchMedia('(max-width: 900px)').matches)return;h.dataset.movil=i?'ios':'android';if(i&&/Version\\/.*Safari\\//.test(u))return;var c=(l.getItem('pd-tira-app')||'').split(':'),n=+c[0]||0;if(n>2||n&&Date.now()-c[1]<2592e6)return;h.classList.add('con-tira');if(a&&l.getItem('pd-app-puesta'))h.classList.add('app-puesta')}catch(e){}})()</script>`
const HOJA = '<link rel="stylesheet" href="/css/tiendas-app.css">'

// /app: un solo enlace para todo. Un móvil va a su tienda; si vuelve atrás, se queda en la página.
const salto = ({ ios, android }) => `<script>(function(){try{var u=navigator.userAgent,t=/iPhone|iPod/.test(u)?${JSON.stringify(ios)}:/Android/.test(u)?${JSON.stringify(android)}:'',s=sessionStorage;if(t&&!s.getItem('pd-app-fui')){s.setItem('pd-app-fui','1');location.replace(t)}}catch(e){}})()</script>`
const APAGADA = '<meta name="robots" content="noindex"><script>location.replace(\'/\')</script>'

const tira = ({ ios, android }) => `<div class="tira-app" id="tiraApp" role="region" aria-label="La app de PokeDoc"><img src="/assets/app-icon-192.png" alt="" width="40" height="40"><span class="tira-app-txt"><b class="no-puesta">PokeDoc, la app</b><small class="no-puesta de-ios">Gratis en el App Store</small><small class="no-puesta de-android">Gratis en Google Play</small><b class="si-puesta">Ábrela en la app</b><small class="si-puesta">Ya la tienes instalada</small></span><a class="tira-app-ir de-ios" href="${ios}">Instalar</a><a class="tira-app-ir de-android no-puesta" href="${android}">Instalar</a><a class="tira-app-ir de-android si-puesta" id="tiraAppAbrir" href="${android}">Abrir</a><button type="button" class="tira-app-no" id="tiraAppNo" aria-label="Cerrar este aviso">${icons.x(18)}</button></div>`
const BOTON = `<div class="nav-app-caja"><button type="button" class="nav-app" id="navApp" aria-label="La app para el móvil" aria-expanded="false" aria-controls="navAppPop">${icons.smartphone(18)}<span>App</span></button></div>`

const bloque = (s) => `${A}${s}${Z}`
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Todo lo puesto, fuera: así encender, apagar y repetir dan siempre lo mismo.
export const sinTiendas = (html) => html.replace(new RegExp(`\\n?[ ]*${escapar(A)}[\\s\\S]*?${escapar(Z)}`, 'g'), '')

export function conTiendas(entrada, fichero, version) {
  let html = sinTiendas(entrada)
  const t = enlacesValidos(version), clave = fichero.replace(/\.html$/, '')
  const antesDe = (marca, s) => { const i = html.indexOf(marca); if (i < 0) throw new Error(`${fichero}: no encuentro ${marca}`); const c = html.lastIndexOf('\n', i); html = `${html.slice(0, c)}\n  ${bloque(s)}${html.slice(c)}` }
  if (!t) { if (clave === 'app') antesDe('</head>', APAGADA); return html }
  const tieneBarra = html.includes('id="navbar"')
  if (!tieneBarra) return html
  const conAviso = !SIN_AVISO.includes(clave)
  antesDe('</head>', `${conAviso ? `<meta name="apple-itunes-app" content="app-id=${idDeApple(t.ios)}">` : ''}${HOJA}${clave === 'app' ? salto(t) : conAviso ? ANTES : ''}`)
  if (conAviso) antesDe('<nav class="navbar', tira(t))
  antesDe('<div id="nav-user"', BOTON)
  if (html.includes('<p class="pie-redes">')) html = html.replace(/(<p class="pie-redes">.*?<\/p>)/, (m) => `${m}\n        ${bloque(`<div class="pie-tiendas">${botonesDeTiendas(t)}</div>`)}`)
  if (clave === 'app') html = html.replace('<div id="appDescarga">', (m) => `${m}\n        ${bloque(`<div class="ap-qr">${svgQR('https://pokedoc.es/app', { tam: 148 })}<p>Apunta con la cámara<br>de tu móvil</p></div>${botonesDeTiendas(t)}`)}`)
  return html
}

export const VERSION = () => JSON.parse(readFileSync(join(RAIZ, 'app-version.json'), 'utf8'))
export const PAGINAS = () => readdirSync(RAIZ).filter((f) => f.endsWith('.html'))

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let n = 0
  for (const f of PAGINAS()) {
    const ruta = join(RAIZ, f), antes = readFileSync(ruta, 'utf8'), despues = conTiendas(antes, f, VERSION())
    if (despues !== antes) { writeFileSync(ruta, despues); n++ }
  }
  console.log(`avisos de la app: ${enlacesValidos(VERSION()) ? 'ENCENDIDOS' : 'apagados'} (${n} páginas cambiadas)`)
}
