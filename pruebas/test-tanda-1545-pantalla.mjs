// Tanda 1545 — Sin zoom en el iPhone instalado. PINGU pellizcó en Mercado y
// la página entera se encogía con hueco negro alrededor. En la app instalada
// se paran los gestos de pellizco de WebKit (`gesturestart`…) y el doble toque
// (`touch-action: pan-x pan-y`); en Safari se deja ampliar. Chromium no tiene
// esos gestos: se mandan a mano y se mira que la página los cancela.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('── 1. Lo puro ──')
{
  const z = await import(`${RAIZ}/js/sin-zoom.js`)
  const oidos = {}
  const clases = new Set()
  const doc = { addEventListener: (t, f, o) => { oidos[t] = { f, o } }, documentElement: { classList: { add: (c) => clases.add(c) } } }
  z.montarSinZoom({ doc })
  check('escucha los tres gestos de pellizco de WebKit, sin «passive»', z.GESTOS.every((t) => oidos[t] && oidos[t].o?.passive === false), Object.keys(oidos).join())
  let parado = false
  oidos.gesturestart.f({ cancelable: true, preventDefault: () => { parado = true } })
  check('  …y los cancela', parado)
  check('  …y marca la página (para el CSS)', clases.has('sin-zoom'))
}

const b = await chromium.launch()
async function mirar(instalada) {
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript((i) => {
    if (i) Object.defineProperty(navigator, 'standalone', { get: () => true })
    try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}
  }, instalada)
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(e.message))
  await p.goto(`${BASE}/mi-coleccion.html?ver=mercado`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2500)
  const r = await p.evaluate(() => {
    const ev = new Event('gesturestart', { cancelable: true, bubbles: true })
    document.body.dispatchEvent(ev)
    return { clase: document.documentElement.classList.contains('sin-zoom'), accion: getComputedStyle(document.documentElement).touchAction, parado: ev.defaultPrevented }
  })
  await ctx.close()
  return { ...r, errores }
}

console.log('\n── 2. En el iPhone instalado ──')
{
  const r = await mirar(true)
  check('pellizcar no amplía ni encoge la página', r.clase && r.parado, JSON.stringify(r))
  check('  …ni el doble toque (solo desplazar)', r.accion === 'pan-x pan-y', r.accion)
  check('  …sin errores', r.errores.length === 0, r.errores.join(' | '))
}

console.log('\n── 3. En Safari, sin instalar ──')
{
  const r = await mirar(false)
  check('se puede ampliar como siempre', !r.clase && !r.parado && !/pan-x pan-y/.test(r.accion), JSON.stringify(r))
}

await b.close()
console.log(fails ? `\n❌ ${fails} fallo(s)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
