// Las huellas de la web (tanda 1311, C4 del plan). Corre en el despliegue,
// detrás de antes-de-salir.mjs (`[build] command` de netlify.toml), y escribe
// en la raíz:
//
//   huellas.txt   — la huella de TODO (doce cifras): lo único que el service
//                   worker pregunta, como mucho una vez por minuto.
//   huellas.json  — { v, f: { "/js/app.js": "a1b2c3d4e5f6", … } }: la de cada
//                   fichero de css/, js/ y assets/. Se baja solo cuando
//                   huellas.txt cambia, es decir, tras un despliegue.
//
// Con eso el worker deja de preguntar fichero a fichero «¿ha cambiado?» en
// cada visita (eran 25 o 30 peticiones por pantalla) y, tras un despliegue,
// baja solo lo que ha cambiado de verdad.
//
// Se escribe EN EL DESPLIEGUE y no en un commit a propósito: unas huellas
// viejas dirían «no ha cambiado» de un fichero que sí, y el worker serviría
// el de antes. Generadas al publicar, son siempre las de lo publicado. Por eso
// tampoco van en el repo (.gitignore).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'

const RAIZ = process.argv[2] ? resolve(process.argv[2]) : resolve(dirname(new URL(import.meta.url).pathname), '..')
export const CARPETAS = ['css', 'js', 'assets']
export const huella = (contenido) => createHash('sha1').update(contenido).digest('hex').slice(0, 12)

function ficheros(dir, fuera = []) {
  if (!existsSync(dir)) return fuera
  for (const n of readdirSync(dir).sort()) {
    if (n.startsWith('.')) continue
    const p = join(dir, n)
    if (statSync(p).isDirectory()) ficheros(p, fuera)
    else fuera.push(p)
  }
  return fuera
}

export function huellasDe(raiz) {
  const f = {}
  for (const c of CARPETAS) for (const p of ficheros(join(raiz, c))) f[p.slice(raiz.length).replace(/\\/g, '/')] = huella(readFileSync(p))
  const v = huella(Object.entries(f).map(([k, h]) => `${k} ${h}`).join('\n'))
  // LA APP (1618): además, las páginas y los .json de la raíz (`p`) y una
  // versión de TODO (`va`, también en huellas-app.txt). La app lleva la web
  // dentro y, con esto, se baja de pokedoc.es solo lo que ha cambiado. El
  // worker de la web sigue mirando `v` y `f`, como antes.
  const p = paginasDe(raiz)
  const va = huella([v, ...Object.entries(p).map(([k, h]) => `${k} ${h}`)].join('\n'))
  return { v, f, p, va }
}

export const FUERA_DE_LA_APP = new Set(['package.json', 'package-lock.json', 'huellas.json'])
export function paginasDe(raiz) {
  const p = {}
  for (const n of readdirSync(raiz).sort()) {
    if (!/\.(html|json|webmanifest)$/.test(n) || FUERA_DE_LA_APP.has(n) || n.startsWith('.')) continue
    if (statSync(join(raiz, n)).isFile()) p[`/${n}`] = huella(readFileSync(join(raiz, n)))
  }
  return p
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  // La tabla de direcciones de la app (1618), antes de las huellas para que
  // entre en ellas: si cambia netlify.toml, la app la recibe con lo demás.
  const { rutasDeNetlify } = await import('./rutas-netlify.mjs')
  writeFileSync(join(RAIZ, 'rutas.json'), JSON.stringify(rutasDeNetlify(readFileSync(join(RAIZ, 'netlify.toml'), 'utf8'))))
  const h = huellasDe(RAIZ)
  // De cuándo es (1623): la app no se baja una web más vieja que la que trae.
  h.t = Math.floor(Date.now() / 1000)
  try { h.t = Number(execFileSync('git', ['-C', RAIZ, 'log', '-1', '--format=%ct'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()) || h.t } catch {}
  writeFileSync(join(RAIZ, 'huellas.json'), JSON.stringify(h))
  writeFileSync(join(RAIZ, 'huellas.txt'), h.v)
  writeFileSync(join(RAIZ, 'huellas-app.txt'), h.va)
  console.log(`🔎 Huellas: ${Object.keys(h.f).length} ficheros, versión ${h.v}.`)
}
