// En la copia que se compila para mirar (nunca en la de verdad): la falsa base, una sesión ya abierta y sin la bienvenida.
import fs from 'node:fs'
import { SESION } from './datos.mjs'
const A = process.argv[2]
const ed = (f, L) => { let s = fs.readFileSync(`${A}/${f}`, 'utf8'); for (const [a, b] of L) { if (!s.includes(a)) throw new Error(`${f}: no está ${a}`); s = s.replace(a, () => b) } fs.writeFileSync(`${A}/${f}`, s) }
const ses = JSON.stringify(JSON.stringify(SESION))
ed('src/base/supabase.js', [
  ["createClient('https://zqamujmfavwrsqlgbead.supabase.co'", "createClient('http://127.0.0.1:8899'"],
  ['export const supabase =', `// El almacén de verdad se prueba aparte y se cuenta en el registro.
seguro.setItem('prueba', 'x'.repeat(4000)).then(() => seguro.getItem('prueba')).then((v) => console.log('LLAVERO', v?.length === 4000 ? 'bien' : 'MAL'), (e) => console.log('LLAVERO MAL', e?.message))
let guardada = ${ses}
const memoria = { getItem: async (k) => (/auth-token$/.test(k) ? guardada : null), setItem: async (k, v) => { if (/auth-token$/.test(k)) guardada = v }, removeItem: async (k) => { if (/auth-token$/.test(k)) guardada = null } }
export const supabase =`],
  ["Platform.OS === 'web' ? globalThis.localStorage : seguro", 'memoria'],
])
ed('src/App.js', [['<HolaBeta />', '{null}']])
