// Tanda 1596 — abrir una guía cuenta su lectura con `sumar_lectura_de_guia` (la
// base), con o sin cuenta, y ya no con un update a guides que nunca salía. Y la
// cifra sale en la cabecera desde 10 lecturas.
import { chromium, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const GUIA = { id: 'g-falsas', slug: 'falsas', title: 'Detectar cartas falsas', kind: 'guide', view_count: 1234, published_at: new Date().toISOString(), review_status: 'approved', author_id: 'user-2', reference_blocks: [{ type: 'richtext', html: '<p>Mira el borde.</p>' }], blocks: [] }
const b = await chromium.launch()
for (const sesion of ['none', 'user-1']) {
  const page = await b.newPage({ viewport: { width: 1280, height: 900 } })
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) window[k] = v }, { __FAKE_SESSION__: sesion, __FAKE_GUIAS__: [GUIA] })
  await page.goto(`${BASE}/guia/falsas`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const r = await page.evaluate(() => ({
    rpc: (window.__RPCS__ || []).filter((x) => x.nombre === 'sumar_lectura_de_guia').map((x) => x.args.p_guia),
    escrito: (window.__TABLAS__?.guides || []).find((g) => g.id === 'g-falsas')?.view_count,
    dato: [...document.querySelectorAll('.gh-dato')].map((x) => x.textContent.trim()).join(' | '),
  }))
  const quien = sesion === 'none' ? 'sin cuenta' : 'con cuenta'
  check(`${quien}: abrir la guía cuenta una lectura, una vez, por la función de la base`, r.rpc.length === 1 && r.rpc[0] === 'g-falsas', JSON.stringify(r.rpc))
  check(`${quien}: y no escribe la cifra desde el navegador`, r.escrito === 1234, r.escrito)
  check(`${quien}: la cabecera dice «1.234 lecturas»`, /1\.234 lecturas/.test(r.dato), r.dato)
  check(`${quien}: sin errores`, !errores.length, errores.join(' | '))
  await page.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
