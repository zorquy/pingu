// Tanda 1637 — El título del constructor en la app: el suyo, no «function Object()».
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const b = await chromium.launch(), p = await abrirApp(b, { quien: 'user-1' })
await p.ir('/constructor', 1500)
const t = await p.D("return d.querySelector('.bm-cab-titulo')?.dataset.nombre || d.querySelector('.bm-cab-titulo')?.textContent || ''")
const ok = !/function|native/.test(t) && !p.err.length
console.log(ok ? '  ok  el constructor no pone código de título' : `  FALLA  ${t} ${p.err}`); await b.close(); console.log(ok ? 'TODO BIEN' : '1 FALLAN'); process.exit(ok ? 0 : 1)
