// La app 1.3 no arrancaba (1688): un fichero de js/ que comparte con la web leía la dirección de la página nada más
// cargarse, y en un móvil hay `window` pero no `location` ni `document`. Aquí se cargan todos los que usa, igual que allí.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { registerHooks } from 'node:module'
const R = process.env.PD_RAIZ || '/home/user/pingu', APP = `${R}/app-movil/src`
globalThis.window = globalThis
delete globalThis.navigator; globalThis.navigator = { product: 'ReactNative', userAgent: '' }
const almacen = new Map(); globalThis.localStorage = { getItem: (k) => almacen.get(k) ?? null, setItem: (k, v) => void almacen.set(k, String(v)), removeItem: (k) => void almacen.delete(k) }
const metro = fs.readFileSync(`${R}/app-movil/metro.config.js`, 'utf8')
// Los que en la app son un puente nativo se cambian por uno vacío que exporta lo mismo que la web (de eso responde test-imports).
const puentes = new Set([...metro.matchAll(/path\.join\(web, '([^']+)'\)/g)].map((m) => m[1]).concat([...(metro.match(/fromEntries\(\[([^\]]+)\]/)?.[1] || '').matchAll(/'([^']+)'/g)].map((m) => m[1])))
const nombres = (f) => { const t = fs.readFileSync(f, 'utf8'), L = new Set([...t.matchAll(/^export (?:async )?(?:function\*?|const|let|class) (\w+)/gm)].map((m) => m[1])); for (const m of t.matchAll(/^export \{([^}]+)\}/gm)) for (const x of m[1].split(',')) { const n = x.trim().split(/ as /).pop().trim(); if (n) L.add(n) } return [...L] }
registerHooks({ load(url, ctx, sigue) {
  if (url.startsWith('file:') && puentes.has(path.relative(`${R}/js`, fileURLToPath(url)))) return { format: 'module', shortCircuit: true, source: nombres(fileURLToPath(url)).map((n) => `export const ${n} = new Proxy(function () {}, { get: (o, k) => (k === 'then' ? undefined : ${n}), apply: () => ${n} })`).join('\n') }
  return sigue(url, ctx)
} })
const usados = new Map()
const anda = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((f) => { const p = path.join(d, f.name); if (f.isDirectory()) return f.name === 'web' ? null : anda(p); if (!p.endsWith('.js')) return
  for (const m of fs.readFileSync(p, 'utf8').matchAll(/(?:from|import\()\s*['"]((?:\.\.\/)+js\/[^'"]+)['"]/g)) { const q = path.resolve(path.dirname(p), m[1]); if (!usados.has(q)) usados.set(q, path.relative(APP, p)) } })
anda(APP)
let mal = 0, bien = 0
for (const [f, quien] of usados) {
  const n = path.relative(`${R}/js`, f); if (puentes.has(n)) continue
  try { await import(pathToFileURL(f).href); bien++ } catch (e) { mal++; console.log('❌', n, `(la pide ${quien})`, String(e.message).slice(0, 160), String(e.stack).match(/js\/[\w/-]+\.js:\d+/)?.[0] || '') }
}
console.log(bien > 60 ? '✅' : '❌', `${bien} ficheros de la web se cargan en un móvil`); if (bien <= 60) mal++
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
