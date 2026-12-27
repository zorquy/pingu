// Tanda 1709 — «Tus colores» congelaba la app: casar una hoja probaba 362.880 órdenes de golpe.
import { readFileSync } from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + JSON.stringify(extra).slice(0, 300) : ''}`) }
const { ordenarPagina, costeDePagina } = await import(`${R}/js/mi-coleccion/armonia.js`)
// El módulo es de una pantalla: al cargarse pide `document`. Aquí solo se usa su cuenta.
const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => "" : nada), apply: () => nada, construct: () => nada, set: () => true })
for (const k of ["document", "window", "localStorage", "location", "MutationObserver", "matchMedia", "addEventListener"]) globalThis[k] ??= nada
const { casarHoja, paredDe } = await import(`${R}/js/mi-coleccion/tus-colores.js`)
let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647
const lab = () => [az(), az() * 0.4 - 0.2, az() * 0.4 - 0.2]
const huella = () => ({ labs: [lab(), lab(), lab()], pesos: [0.5, 0.3, 0.2], croma: az() * 0.2, luz: az(), bordes: { izq: lab(), der: lab(), arr: lab(), aba: lab() } })
// A lo bruto, para comparar: en 2×3 son 720 órdenes.
const todos = (n) => { const o = []; const ir = (h, q) => (q.length ? q.forEach((x, i) => ir([...h, x], q.filter((_, j) => j !== i))) : o.push(h)); ir([], [...Array(n).keys()]); return o }
let malas = 0
for (let v = 0; v < 12; v++) {
  const H = Array.from({ length: 6 }, huella), { orden } = ordenarPagina(H, 2)
  const coste = (o) => costeDePagina(o.map((i) => H[i]), 2)
  if (Math.abs(coste(orden) - Math.min(...todos(6).map(coste))) > 1e-9) malas++
}
check('sigue dando EL MEJOR orden, no uno parecido', malas === 0, malas)
const id = Array.from({ length: 300 }, (_, i) => ({ carta: { id: `c${i}` }, color: 'azul' })), H = new Map(id.map((f) => [f.carta.id, huella()]))
const t0 = performance.now(); let n = 0; for (let i = 0; i < 300; i += 9) n += casarHoja(id.slice(i, i + 9), (x) => H.get(x)).length
const ms = performance.now() - t0
check('300 cartas se casan en menos de 1,5 s (eran 9,3) sin perder ninguna', n === 300 && ms < 1500, { n, ms })
check('una hoja casada son las mismas cartas', casarHoja(id.slice(0, 9), (x) => H.get(x)).map((f) => f.carta.id).sort().join() === id.slice(0, 9).map((f) => f.carta.id).sort().join())
check('la web usa la misma cuenta', typeof paredDe === 'function' && /casarHoja\(/.test(readFileSync(`${R}/js/mi-coleccion/tus-colores.js`, 'utf8').split('export function paredDe')[1] || ''))
const V = readFileSync(`${R}/app-movil/src/pantallas/Vistas.js`, 'utf8'), C = V.slice(V.indexOf('export function Colores'), V.indexOf('export function Ilustradores'))
check('la app casa hoja a hoja, cede el paso y para al salir', /await new Promise\(\(x\) => setTimeout\(x, 0\)\); if \(!vive\) return/.test(C) && /return \(\) => \{ vive = false \}/.test(C) && !/useMemo\([^\n]*(paredDe|casarHoja)/.test(C))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
