// En la copia que se compila para mirar (nunca en la de verdad): la falsa base, una sesión ya abierta y sin la bienvenida.
import fs from 'node:fs'
import { SESION } from './datos.mjs'
const A = process.argv[2]
const ed = (f, L) => { let s = fs.readFileSync(`${A}/${f}`, 'utf8'); for (const [a, b] of L) { if (!s.includes(a)) throw new Error(`${f}: no está ${a}`); s = s.replace(a, () => b) } fs.writeFileSync(`${A}/${f}`, s) }
const ses = JSON.stringify(JSON.stringify(SESION))
ed('src/base/supabase.js', [
  ["createClient('https://zqamujmfavwrsqlgbead.supabase.co'", "createClient('http://127.0.0.1:8899'"],
  ['export const supabase =', `// El almacén de verdad se prueba aparte. En una app de verdad los console.log no llegan al registro del iPhone: se le
// cuentan a la falsa base, y los fallos de JavaScript también.
const anota = (t) => fetch('http://127.0.0.1:8899/anota?t=' + encodeURIComponent(String(t).slice(0, 600))).catch(() => {})
const antes = console.error; console.error = (...x) => { anota('ERROR ' + x.map((y) => y?.stack || y).join(' ')); antes(...x) }
const manda = globalThis.ErrorUtils?.getGlobalHandler?.(); globalThis.ErrorUtils?.setGlobalHandler?.((e, f) => { anota('FALLO ' + (e?.stack || e)); manda?.(e, f) })
seguro.setItem('prueba', 'x'.repeat(4000)).then(() => seguro.getItem('prueba')).then((v) => anota('LLAVERO ' + (v?.length === 4000 ? 'bien' : 'MAL')), (e) => anota('LLAVERO MAL ' + e?.message))
let guardada = ${ses}
const memoria = { getItem: async (k) => (/auth-token$/.test(k) ? guardada : null), setItem: async (k, v) => { if (/auth-token$/.test(k)) guardada = v }, removeItem: async (k) => { if (/auth-token$/.test(k)) guardada = null } }
export const supabase =`],
  ["Platform.OS === 'web' ? globalThis.localStorage : seguro", 'memoria'],
])
// Abrir por enlace (`simctl openurl`) saca «¿Abrir en PokeDoc?» encima de todo y nadie lo pulsa (tanda 1675): la ruta la
// pide la app a la falsa base y entra por el mismo `ir` que un enlace de verdad.
ed('src/App.js', [['<HolaBeta />', '{null}'], ["const s = Linking.addEventListener('url', (e) => ir(e.url))", `const s = Linking.addEventListener('url', (e) => ir(e.url))
    setInterval(() => fetch('http://127.0.0.1:8899/ruta').then((x) => x.text()).then((u) => u && (u.startsWith('nav:') ? nav.navigate(u.slice(4)) : ir('es.pokedoc.app://' + u))).catch(() => {}), 700)`]])
