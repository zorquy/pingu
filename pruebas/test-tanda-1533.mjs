// Tanda 1533 — Las noticias y los torneos salen solos por Telegram.
//
// `telegram-noticias` (280) y `telegram-torneos` (287) decían
// `schedule: CADA`, y Netlify lee el `config` SIN ejecutar el fichero: solo
// entiende el horario ESCRITO, y con una constante lo deja en nada y no avisa.
// Esta prueba lee las funciones como Netlify (el árbol, no una expresión sobre
// el texto) y comprueba que el despliegue se para si vuelve a pasar.
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const acorn = createRequire(import.meta.url)('/opt/node-tools/node_modules/acorn')
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

// El horario como lo ve Netlify (zip-it-and-ship-it, parsePrimitive): un
// texto escrito vale; cualquier otra cosa (una constante, una plantilla) es
// `undefined`. Devuelve { hay, valor }.
function horario(fichero) {
  const ast = acorn.parse(readFileSync(fichero, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' })
  for (const n of ast.body) {
    const d = n.type === 'ExportNamedDeclaration' && n.declaration?.type === 'VariableDeclaration' ? n.declaration.declarations.find((x) => x.id.name === 'config') : null
    if (!d || d.init?.type !== 'ObjectExpression') continue
    const p = d.init.properties.find((x) => (x.key?.name || x.key?.value) === 'schedule')
    if (!p) return { hay: false }
    return { hay: true, valor: p.value.type === 'Literal' && typeof p.value.value === 'string' ? p.value.value : undefined, tipo: p.value.type }
  }
  return { hay: false }
}

console.log('── 1. Las funciones, como las lee Netlify ──')
const dir = `${RAIZ}/netlify/functions`
const malas = []
let programadas = 0
for (const f of readdirSync(dir).filter((x) => /\.m?js$/.test(x))) {
  const h = horario(join(dir, f))
  if (!h.hay) continue
  programadas++
  if (h.valor === undefined) malas.push(`${f} (${h.tipo})`)
}
check(`las ${programadas} funciones con horario lo llevan escrito`, programadas > 40 && !malas.length, malas.join(', '))
check('telegram-noticias, cada cinco minutos', horario(`${dir}/telegram-noticias.mjs`).valor === '*/5 * * * *')
check('telegram-torneos, cada cinco minutos', horario(`${dir}/telegram-torneos.mjs`).valor === '*/5 * * * *')
check('x-noticias, sin horario (PINGU: a X, con su botón)', !horario(`${dir}/x-noticias.mjs`).hay)

console.log('\n── 2. El despliegue se para con un horario en una constante ──')
{
  const t = mkdtempSync(join(tmpdir(), 'pd1533-'))
  mkdirSync(join(t, 'herramientas'))
  mkdirSync(join(t, 'netlify/functions'), { recursive: true })
  copyFileSync(`${RAIZ}/herramientas/antes-de-salir.mjs`, join(t, 'herramientas/antes-de-salir.mjs'))
  const correr = () => spawnSync('node', [join(t, 'herramientas/antes-de-salir.mjs')], { encoding: 'utf8' })
  writeFileSync(join(t, 'netlify/functions/buena.mjs'), "export default () => {}\nexport const config = { schedule: '23 5,17 * * *' }\n")
  const bien = correr()
  check('con el horario escrito (y una coma dentro), sale', bien.status === 0, bien.stderr)
  writeFileSync(join(t, 'netlify/functions/mala.mjs'), "const CADA = '*/5 * * * *'\nexport default () => {}\nexport const config = { schedule: CADA }\n")
  const mal = correr()
  check('con `schedule: CADA`, se para y dice cuál', mal.status === 1 && /mala\.mjs pone el horario en «CADA»/.test(mal.stderr), mal.stderr)
}

console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
