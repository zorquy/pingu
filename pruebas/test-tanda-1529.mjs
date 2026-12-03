// Tanda 1529 — Mi colección, más ligera (A2): los porqués largos del JS de Mi
// colección (js/mi-coleccion.js y js/mi-coleccion/*.js), a SCHEMA, como la 1528
// con su hoja. mi-coleccion.js comprimido: de 134,6 a 66,3 KB.
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createRequire } from 'node:module'
const acorn = createRequire(import.meta.url)('/opt/node-tools/node_modules/acorn')
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const leer = (f) => readFileSync(`${RAIZ}/${f}`, 'utf8')
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 240) : ''}`)
}
const ficheros = ['js/mi-coleccion.js', ...readdirSync(`${RAIZ}/js/mi-coleccion`).filter((f) => f.endsWith('.js')).map((f) => `js/mi-coleccion/${f}`)]
const largos = []
for (const f of ficheros) {
  const t = leer(f)
  const com = []
  acorn.parse(t, { ecmaVersion: 'latest', sourceType: 'module', onComment: (bloque, valor, start, end) => com.push({ bloque, valor, start, end }) })
  // Un bloque de varias líneas, o dos `//` seguidos solos en su renglón.
  for (let i = 0; i < com.length; i++) {
    const c = com[i]
    if (c.bloque && (c.valor.includes('\n') || c.end - c.start > 110)) largos.push(`${f}: ${c.valor.slice(0, 60)}`)
    const s = com[i + 1]
    if (!c.bloque && s && !s.bloque && /^\n\s*$/.test(t.slice(c.end, s.start)) && /\n\s*$/.test(t.slice(0, c.start))) largos.push(`${f}: //${c.valor.slice(0, 60)}`)
  }
}
check(`los ${ficheros.length} ficheros de Mi colección, sin porqués de varias líneas`, largos.length === 0, largos.slice(0, 3).join(' | '))
const kb = gzipSync(leer('js/mi-coleccion.js')).length / 1024
check(`js/mi-coleccion.js pesa ${kb.toFixed(1)} KB comprimido (tope: 72; con los porqués eran 134,6)`, kb <= 72)
const schema = leer('SCHEMA.md')
check('el porqué vive en SCHEMA (S1529.1 … S1529.1631)', /\*\*S1529\.1\*\* · `js\/mi-coleccion\.js`/.test(schema) && /\*\*S1529\.1631\*\*/.test(schema))
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
