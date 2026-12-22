// METER LA WEB DENTRO DE LA APP (tanda 1618). Copia en www/ lo que la web
// sirve —las páginas de la raíz, css/, js/ y assets/— sin lo que la app no usa
// (el panel de /admin, los dibujos de redes y de arranque del iPhone, las
// imágenes de los correos, el service worker), y escribe al lado:
//
//   rutas.json         la tabla de direcciones (herramientas/rutas-netlify.mjs)
//   huellas.json       las huellas de lo que va dentro (generar-huellas.mjs)
//   huellas-base.json  las mismas, que no se tocan nunca: con ellas la app sabe
//                      qué ha cambiado en pokedoc.es desde que se empaquetó
//
// Se corre antes de compilar: `npm run apk` (o `node empaquetar.mjs`).
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rutasDeNetlify, resolverRuta } from '../herramientas/rutas-netlify.mjs'
import { huellasDe } from '../herramientas/generar-huellas.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const WEB = join(AQUI, '..')
const DESTINO = join(AQUI, 'www')

// Lo que no va: el panel, el worker (la app no lo necesita y pisaría a la app
// sirviendo ficheros viejos) y carpetas de assets que ninguna página pide.
export const FUERA = ['assets/arranque', 'assets/social', 'assets/redes', 'assets/correo', 'assets/kit-creadores/pokedoc-kit-creadores.zip']
const RAIZ_FUERA = new Set(['sw.js', 'package.json', 'package-lock.json', 'huellas.json', 'rutas.json'])

// De cuándo es esta web (1623): la hora del último commit, o la de ahora si hay
// cambios sin guardar. Con ella la app no se «actualiza» a una web más vieja que
// la suya (un APK de prueba hecho antes de publicar bajaba la de producción).
function horaDe(web) {
  try {
    const git = (...a) => execFileSync('git', ['-C', web, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    if (!git('status', '--porcelain', '--', 'js', 'css', '*.html')) return Number(git('log', '-1', '--format=%ct'))
  } catch {}
  return Math.floor(Date.now() / 1000)
}

export function empaquetar({ web = WEB, destino = DESTINO } = {}) {
  rmSync(destino, { recursive: true, force: true })
  mkdirSync(destino, { recursive: true })
  for (const n of readdirSync(web)) {
    const p = join(web, n)
    if (!statSync(p).isFile() || RAIZ_FUERA.has(n)) continue
    if (/\.(html|json|webmanifest)$/.test(n)) cpSync(p, join(destino, n))
  }
  for (const c of ['css', 'js', 'assets']) {
    cpSync(join(web, c), join(destino, c), { recursive: true, filter: (src) => !FUERA.some((f) => src.startsWith(join(web, f))) && !/\/\./.test(src.slice(web.length)) })
  }
  const rutas = rutasDeNetlify(readFileSync(join(web, 'netlify.toml'), 'utf8'))
  // Cada destino de la tabla tiene que estar dentro, o la app daría un 404.
  const faltan = rutas.filter((r) => !r.red && !/\*|:/.test(r.a)).map((r) => resolverRuta(r.a, rutas, (x) => existsSync(join(destino, x)))).filter((x) => x === '/404.html')
  if (faltan.length) throw new Error(`destinos sin página: ${faltan.length}`)
  writeFileSync(join(destino, 'rutas.json'), JSON.stringify(rutas))
  const h = { ...huellasDe(destino), t: horaDe(web) }
  writeFileSync(join(destino, 'huellas.json'), JSON.stringify(h))
  writeFileSync(join(destino, 'huellas-base.json'), JSON.stringify(h))
  // La versión de dentro, sola: la lee el lado nativo al arrancar (Capa.java,
  // RutasRouter.swift) para no servir una versión bajada para una app anterior.
  writeFileSync(join(destino, 'version-app.txt'), h.va)
  return { ficheros: Object.keys(h.f).length + Object.keys(h.p).length, version: h.va }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = empaquetar()
  console.log(`📦 Web dentro de la app: ${r.ficheros} ficheros, versión ${r.va || r.version}.`)
}
