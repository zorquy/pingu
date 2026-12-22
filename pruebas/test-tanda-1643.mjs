// Tanda 1643 — La primera vez que se abre una parte no se ve llegar: la de antes se queda, con la
// tocada ya marcada, hasta que la nueva está llena; y las demás partes se preparan solas.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
const b = await chromium.launch()
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.evaluate(() => { PokeDocMarco.preparar = PokeDocMarco.prepararVecinas = PokeDocMarco.prepararPartes = async () => {}; PokeDocMarco.abrir('/foro') })
    await p.espera("/foro/.test(w.location.pathname) && d.querySelectorAll('.bm-burbuja > a').length && w.top.PokeDocMarco.estaLlena(w.frameElement.__tj)"); await p.waitForTimeout(700)
    const r = await p.evaluate(async () => {
      const M = PokeDocMarco, foro = M.tarjeta, fotos = []
      foro.f.contentDocument.querySelector('.bm-burbuja > a[href*="eventos"]').click()
      const t0 = performance.now()
      while (performance.now() - t0 < 5000) {
        await new Promise((ok) => requestAnimationFrame(ok))
        const n = M.tarjeta
        if (n === foro) continue
        const op = Number(getComputedStyle(n.el).opacity)
        fotos.push({ op, foro: foro.el.classList.contains('ve'), llena: M.estaLlena(n), marca: foro.f.contentDocument.querySelector('.bm-burbuja [aria-current]')?.textContent.trim() })
        if (op === 1 && !foro.el.classList.contains('ve')) break
      }
      return { n: fotos.length, primera: fotos[0], vacia: fotos.some((f) => f.op > 0 && !f.llena), sola: fotos.some((f) => f.op < 1 && !f.foro), fin: fotos.at(-1), luego: foro.f.contentDocument.querySelector('.bm-burbuja [aria-current]')?.textContent.trim() }
    })
    ck('al tocar, la de antes sigue y la parte tocada ya está marcada', r.primera?.op === 0 && r.primera.foro && /Eventos/.test(r.primera.marca), r)
    ck('la nueva no se ve hasta que está llena, y nunca hay un hueco', !r.vacia && !r.sola && r.fin.op === 1 && r.fin.llena, r)
    ck('y la de antes vuelve a marcar lo suyo', /Foro/.test(r.luego), r)
    ck('sin errores', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', prepara: true })
    await p.waitForFunction(() => [...PokeDocMarco.pestanas.values()].some((x) => x.raices.has('mis-partidas')), null, { timeout: 45000 }).catch(() => {})
    const v = await p.evaluate(() => Object.fromEntries([...PokeDocMarco.pestanas].map(([n, x]) => [n, [...x.raices.keys()]])))
    const n = Object.values(v).flat()
    ck('con el móvil quieto se preparan las partes de cada sección', n.length >= 12 && n.length <= 15 && n.includes('eventos') && n.includes('cursos') && n.includes('mazos'), v)
    ck('y ninguna está a la vista', await p.evaluate(() => document.querySelectorAll('.tj.ve').length === 1))
    const t = await p.evaluate(async () => { const t0 = performance.now(); PokeDocMarco.abrir('/eventos'); await new Promise((ok) => requestAnimationFrame(ok)); return { ms: performance.now() - t0, op: getComputedStyle(PokeDocMarco.tarjeta.el).opacity, llena: PokeDocMarco.tarjeta.llena } })
    ck('así que abrir una es inmediato', t.op === '1' && t.llena, t)
    ck('sin errores', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
