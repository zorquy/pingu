import { chromium, contexto, BASE } from './fixtures-app.mjs'
const OUT = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/unslop'
// 1) Una sola barra abajo: la burbuja de la sección pasa a pestañas arriba.
const TABS = `.bm-burbuja { display: none !important; }
 .zz-tabs { display: flex; gap: 6px; overflow-x: auto; padding: 8px 16px 10px; border-bottom: 1px solid var(--border); background: var(--bg); position: sticky; top: 56px; z-index: 5; scrollbar-width: none; }
 .zz-tabs a { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border-radius: 999px; color: var(--text-mid); font-weight: 600; font-size: 14px; text-decoration: none; }
 .zz-tabs a.on { background: var(--white); color: var(--text); box-shadow: inset 0 0 0 1px var(--border); }
 .zz-tabs svg { width: 18px; height: 18px; }`
const ponerTabs = () => {
  const b = document.querySelector('.bm-burbuja'); if (!b) return 'sin burbuja'
  const t = document.createElement('nav'); t.className = 'zz-tabs'
  t.innerHTML = [...b.querySelectorAll('a')].map((a) => `<a class="${a.getAttribute('aria-current') ? 'on' : ''}" href="#">${a.innerHTML}</a>`).join('')
  t.querySelectorAll('.bm-texto').forEach((s) => { s.style.cssText = 'position:static;width:auto;height:auto;clip-path:none;display:inline' })
  const main = document.querySelector('main'); main.parentNode.insertBefore(t, main); return 'ok'
}
// 2) Menos tarjetas, sin rayas de colores ni MAYÚSCULAS: superficies planas, un solo acento.
const PLANO = `main * { text-transform: none !important; letter-spacing: normal !important; }
 .hoy-rejilla > a, .hoy-rejilla > * { background: transparent !important; box-shadow: none !important; border: 1px solid var(--border) !important; border-top-width: 1px !important; }
 .hoy-rejilla > *::before, .hoy-rejilla > *::after { display: none !important; }
 .banda, #banda { background: transparent !important; box-shadow: none !important; border: 0 !important; }`
// 3) Retos sin arcoíris: el dibujo sobre fondo neutro, el color solo en el icono.
const RETOS = `.rt-reto { background: var(--white) !important; }
 .rt-arte { background: var(--bg) !important; }
 main * { text-transform: none !important; letter-spacing: normal !important; }`
const b = await chromium.launch()
for (const movil of [true, false]) {
  const ctx = await contexto(b, movil, 'user-1')
  for (const [n, ruta, css, tabs] of [['inicio', '/', PLANO, true], ['retos', '/retos', RETOS, true], ['foro', '/foro', PLANO, true]]) {
    const p = await ctx.newPage()
    await p.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500)
    await p.addStyleTag({ content: css + (movil && tabs ? TABS : '') })
    if (movil && tabs) console.log(n, await p.evaluate(ponerTabs))
    await p.waitForTimeout(400)
    await p.screenshot({ path: `${OUT}/${n}-${movil ? 'm' : 'pc'}-despues.png` })
    await p.close()
  }
  await ctx.close()
}
await b.close()
