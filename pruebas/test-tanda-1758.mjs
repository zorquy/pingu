// Tanda 1758 — «¿Qué carta es?»: la carta borrosa sigue a la vista mientras buscas.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { instalarRetos } from './retos-falsos.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const hoy = new Date().toISOString().slice(0, 10)
const carta = { id: 'sv8-99', market: 'WEST', set_id: 'sv8', local_id: '99', name: 'Zekromius', name_es: 'Zekromius', image_path: 'sv/sv8/99', category: 'Pokemon', rarity: 'Rare', types: ['Fire'], tcg_sets: { name: 'Surging Sparks', serie_id: 'sv' } }
// En el PC la ventana mide lo que su contenido y el doble no trae cartas: ahí se mide el sitio que podría tener.
const b = await chromium.launch()
await Promise.all([[390, 664, ''], [1366, 768, ''], [390, 664, '?libre=3']].map(async ([w, h, q]) => {
  const n = `${w}${q}`
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: 'dark' })
  await instalarRetos(ctx, { carta: { dia: hoy, numero: 1, carta, ayer: null } })
  await ctx.addInitScript(() => { window.__FAKE_SESSION__ = 'none' })
  const p = await ctx.newPage(); const errores = []
  p.on('pageerror', (e) => errores.push(String(e)))
  await p.goto(`${BASE}/carta-del-dia.html${q}`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2200)
  await p.click('#cdAdivinar'); await p.fill('#nvBuscar', 'char'); await p.waitForTimeout(900)
  const ver = () => p.evaluate(() => {
    const f = document.getElementById('cdMirarFoto').getBoundingClientRect(), r = document.getElementById('nvResultados').getBoundingClientRect(), i = document.getElementById('cdMirarImg')
    return { ancho: Math.round(f.width), dentro: f.top >= 0 && f.bottom <= innerHeight && f.left >= 0, encima: f.bottom <= r.top + 1, cargada: i.naturalWidth > 0, misma: i.getAttribute('src') === document.getElementById('cdFoto').getAttribute('src'), bote: document.getElementById('cdMirarBote').textContent, sitio: Math.round(Math.max(r.height, innerWidth > 900 ? innerHeight - (r.top - document.getElementById('nvElegir').getBoundingClientRect().top) : 0)), sobra: document.documentElement.scrollWidth - innerWidth }
  })
  const a = await ver()
  check(`${n}: la carta se ve encima de los resultados`, a.dentro && a.encima && a.cargada && a.misma, JSON.stringify(a))
  check(`${n}: dice lo que vale o el intento`, q ? /Intento 1 de/.test(a.bote) : /\d+ XP/.test(a.bote), a.bote)
  check(`${n}: queda sitio para los resultados`, a.sitio > 200 && a.sobra <= 0, a.sitio)
  await p.click('#cdMirarFoto'); await p.waitForTimeout(350)
  const g = await ver()
  check(`${n}: al tocarla crece y sigue cabiendo`, g.ancho > a.ancho * 1.6 && g.dentro && g.sitio > 90, JSON.stringify(g))
  await p.click('#cdMirarFoto'); await p.waitForTimeout(350)
  check(`${n}: y vuelve a su tamaño`, (await ver()).ancho === a.ancho)
  if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/${w}${q ? 'l' : ''}.png` })
  check(`${n}: sin errores`, !errores.length, errores[0])
}))
await b.close()
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
