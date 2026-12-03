// Tanda 1532 — Los porqués de los módulos que comparte la web, a SCHEMA (la
// 1528 y la 1529 lo hicieron con Mi colección). Todo módulo que una página baja
// de entrada (sus `modulepreload`) va sin porqués de varias líneas: eran más de
// un tercio de lo que se descargaba (327 módulos, de 1.466 a 929 KB
// comprimidos) y la portada bajó de 158,6 a 130,8 KB.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
const acorn = createRequire(import.meta.url)('/opt/node-tools/node_modules/acorn')
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const leer = (f) => readFileSync(`${RAIZ}/${f}`, 'utf8')
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const paginas = [...readdirSync(RAIZ).filter((f) => f.endsWith('.html')), ...readdirSync(`${RAIZ}/admin`).filter((f) => f.endsWith('.html')).map((f) => `admin/${f}`)]
const modulos = new Set()
for (const p of paginas) for (const m of leer(p).matchAll(/modulepreload" href="\/([^"]+\.js)"/g)) modulos.add(m[1])
// Los que se quedan A PROPÓSITO junto a lo que protegen: una prueba exige que el
// aviso esté «donde se lee» (345, 486, 487). Uno nuevo se declara aquí, con su prueba.
const QUEDAN = ['plataforma vieja, que cerró en 2023', 'PISA una foto', 'MAYÚSCULAS']
// ¿La racha de `//` a la que pertenece el i-ésimo lleva la frase?
function enRachaCon(t, com, i, q) {
  let a = i, b = i
  while (a > 0 && !com[a - 1].bloque && /^\n\s*$/.test(t.slice(com[a - 1].end, com[a].start))) a--
  while (b + 1 < com.length && !com[b + 1].bloque && /^\n\s*$/.test(t.slice(com[b].end, com[b + 1].start))) b++
  return com.slice(a, b + 1).some((c) => c.valor.includes(q))
}
const largos = []
for (const f of modulos) {
  if (!existsSync(`${RAIZ}/${f}`)) continue
  const t = leer(f)
  const com = []
  acorn.parse(t, { ecmaVersion: 'latest', sourceType: 'module', onComment: (bloque, valor, start, end) => com.push({ bloque, valor, start, end }) })
  for (let i = 0; i < com.length; i++) {
    const c = com[i]
    if (QUEDAN.some((q) => c.valor.includes(q))) continue
    if (c.bloque && (c.valor.includes('\n') || c.end - c.start > 110)) largos.push(`${f}: /*${c.valor.slice(0, 50)}`)
    const s = com[i + 1]
    if (!c.bloque && s && !s.bloque && /^\n\s*$/.test(t.slice(c.end, s.start)) && /\n\s*$/.test(t.slice(0, c.start)) && !QUEDAN.some((q) => [c.valor, s.valor].some((v) => v.includes(q)) || enRachaCon(t, com, i, q))) largos.push(`${f}: //${c.valor.slice(0, 50)}`)
  }
}
check(`los ${modulos.size} módulos que las páginas bajan de entrada, sin porqués de varias líneas (van a SCHEMA con herramientas/mudar-porques.mjs)`, modulos.size > 300 && largos.length === 0, largos.slice(0, 4).join(' | '))
const schema = leer('SCHEMA.md')
check('el porqué vive en SCHEMA (S1532.1 en adelante)', /\*\*S1532\.1\*\* · `/.test(schema))
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
