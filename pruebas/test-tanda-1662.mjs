// 1662 (APK 2): cambios, álbumes, vistas del Panel y retos sin fin en la app nativa.
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil/src/'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')
// En el móvil no hay `document`: ningún módulo de la web que use la app puede tocarlo al cargarse.
const tmp = fs.mkdtempSync('/tmp/js-1662-'); fs.cpSync(R + '/js', tmp + '/js', { recursive: true }); fs.writeFileSync(tmp + '/package.json', '{"type":"module"}')
for (const f of ['supabase', 'app', 'toast', 'hoja', 'error-log', 'notifications']) {
  const n = new Set([...lee(`${R}/js/${f}.js`).matchAll(/export (?:async )?(?:const|let|function|class) (\w+)/g)].map((m) => m[1])); for (const m of lee(`${R}/js/${f}.js`).matchAll(/export \{([^}]*)\}/g)) m[1].split(',').forEach((x) => x.trim() && n.add(x.trim().split(/\s+as\s+/).pop()))
  fs.writeFileSync(`${tmp}/js/${f}.js`, [...n].filter((x) => x !== 'default').map((x) => `export const ${x} = new Proxy(function () {}, { get: () => () => ({}), apply: () => ({}) })`).join('\n'))
}
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.location = new URL('https://pokedoc.es/')
const U = new Set(); const ver = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? ver(d + f.name + '/') : [...lee(d + f.name).matchAll(/from '((?:\.\.\/)+js\/[^']+)'/g)].forEach((m) => U.add(path.resolve(d, m[1]).slice(R.length))) }
ver(A)
const caen = []; for (const f of U) try { await import(pathToFileURL(tmp + f).href) } catch (e) { caen.push(`${f}: ${e.message}`) }
ok(`los ${U.size} módulos de la web que usa la app cargan sin página`, !caen.length, caen.join(' | '))
// Los pasos de un trato, contra las funciones de verdad.
const sql = lee(R + '/supabase-esquema-actual.sql'), T = lee(A + 'datos/tratos.js')
const f = new Set([...T.matchAll(/'(cambio_\w+)'/g)].map((m) => m[1]))
ok(`las ${f.size} funciones de los tratos existen en la base`, f.size > 8 && [...f].every((x) => sql.includes(`FUNCTION public.${x}(`)), [...f].filter((x) => !sql.includes(`FUNCTION public.${x}(`)).join())
// El CSV de la web y el de la app, por el mismo sitio.
ok('el importador es uno solo', /analizarCsv/.test(lee(R + '/js/mi-coleccion/importar.js')) && /analizarCsv/.test(lee(A + 'pantallas/Vistas.js')))
// El PDF del informe se puede abrir y lleva los acentos y el euro.
fs.writeFileSync(tmp + '/pdf.js', lee(A + 'piezas/pdf.js')); const { hacerPdf, cortar, anchoTexto } = await import(pathToFileURL(tmp + '/pdf.js').href)
const B = Buffer.from(hacerPdf([[{ texto: 'Ñu (1) €', x: 9, y: 9 }], [{ caja: 1, x: 0, y: 0, ancho: 9, alto: 9, color: '#ffffff' }]])).toString('latin1')
const inicio = Number(/startxref\n(\d+)/.exec(B)[1])
ok('el PDF está bien armado', B.startsWith('%PDF-1.4') && B.slice(inicio, inicio + 4) === 'xref' && [...B.matchAll(/(\d{10}) 00000 n/g)].every((m, i) => B.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)) && B.includes('Ñu \\(1\\) \x80'))
ok('lo largo se corta donde toca', anchoTexto(cortar('Una expansión con un nombre larguísimo', 9, 80), 9) <= 80)
const reto = lee(A + 'pantallas/Retos.js')
ok('«otra» pide antes el tablero y no toca la racha', /if \(libre\) await cliente\.fetchQuery\(tablero\)/.test(reto) && /jugada && !libre\) cliente\.invalidate/.test(reto))
console.log(mal ? `❌ ${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
