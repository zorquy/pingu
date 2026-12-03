// Tanda 1528 — Mi colección, más ligera (A1 de la propuesta «PokeDoc como una
// app»): los porqués largos de css/mi-coleccion.css, a SCHEMA. Eran 105 KB de
// comentarios en una hoja de 423, y comprimida bajaba de 98 a 53 KB. La regla
// es la de la 489 y la 780 (que lo hizo con la portada), ahora también para la
// hoja más pesada de la web.
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const leer = (f) => readFileSync(`${RAIZ}/${f}`, 'utf8')
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 240) : ''}`)
}
const css = leer('css/mi-coleccion.css')
const largos = (css.match(/\/\*[\s\S]*?\*\//g) || []).filter((c) => c.includes('\n') || c.length > 110)
check('css/mi-coleccion.css: ningún comentario de más de una línea (o de más de 110)', largos.length === 0, largos[0])
const kb = gzipSync(css).length / 1024
// El tope deja sitio a lo que venga, no a que vuelvan los porqués: con ellos eran 98.
check(`  …y pesa ${kb.toFixed(1)} KB comprimida (tope: 60)`, kb <= 60)
const schema = leer('SCHEMA.md')
check('el porqué vive en SCHEMA (S1528.1 en adelante), con su fichero y su sitio', /\*\*S1528\.1\*\* · `css\/mi-coleccion\.css` · antes de `\.mc-pagina \{`/.test(schema) && /\*\*S1528\.450\*\*/.test(schema))
check('la regla está en las normas', /mudar-porques\.mjs/.test(leer('normas/interfaz.md')))
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
