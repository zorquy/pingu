// Tanda 1707 — Tapar lo que vale tu colección vale en toda la app a la vez, y el ojo no se mueve.
import { readFileSync, readdirSync, mkdtempSync, writeFileSync } from 'node:fs'
const R = `${process.env.PD_RAIZ || '/home/user/pingu'}/app-movil/src`, lee = (f) => readFileSync(`${R}/${f}`, 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + JSON.stringify(extra).slice(0, 400) : ''}`) }
const d = mkdtempSync('/tmp/ojo-')
writeFileSync(`${d}/o.mjs`, `const g = new Map(); const leerPreferencia = (k) => g.get(k) ?? null, guardarPreferencia = (k, v) => g.set(k, v); export const oyen = []; const useSyncExternalStore = (s, f) => { s(() => oyen.push(f())); return f() }\n` + lee('datos/oculto.js').replace(/^import .*$/gm, '') + '\nexport { g }')
const O = await import(`${d}/o.mjs`), [antes, alternar] = O.usarOculto(); O.usarOculto()
alternar(); check('dos pantallas abiertas se enteran a la vez, y se guarda', antes === false && O.oyen.join() === 'true,true' && O.g.get('valor-oculto') === '1' && O.estaOculto(), O.oyen)
const todos = ['pantallas', 'piezas', 'datos', 'tienda'].flatMap((c) => readdirSync(`${R}/${c}`).filter((f) => f.endsWith('.js')).map((f) => `${c}/${f}`))
check('nadie guarda su propia respuesta', todos.filter((f) => /valor-oculto/.test(lee(f))).join() === 'datos/oculto.js', todos.filter((f) => /valor-oculto/.test(lee(f))))
// Quien enseñe el total lo tapa: `v.total` en euros sin mirar si está tapado es el fallo que encontró PINGU.
const sueltos = todos.flatMap((f) => [...lee(f).matchAll(/.{0,90}euros\(v\.total\)/g)].filter((m) => !/oculto \?|TAPADO :|euro &&/.test(m[0])).map((m) => `${f}: ${m[0]}`))
check('ningún total en euros sin tapar', !sueltos.length, sueltos)
check('el ojo es una pieza y está en Inicio, Colección y el Panel de tienda', ['pantallas/Inicio.js', 'pantallas/Coleccion.js', 'tienda/Panel.js'].every((f) => lee(f).includes('<Ojo />')))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
