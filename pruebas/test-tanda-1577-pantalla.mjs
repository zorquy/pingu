// Tanda 1577 — «Tu 2026» en producción (PINGU, el día 15: «Aún no hay cartas este año, y
// es mentira»; la carta del año en el dorso; «333 coleccionistas», ¿quiénes?):
//   · si no se pueden leer tus cartas, NO dice «Aún no hay cartas»: dice que no se ha
//     podido calcular, con el detalle y «Reintentar»;
//   · con tus cartas, sale tu año;
//   · la carta del año de todos se completa con la del catálogo (la pasada nocturna solo
//     trae `image_path`, y la foto puede vivir en TCGGO o Scrydex);
//   · «coleccionistas añadieron cartas», que no son todas las cuentas.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'

let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const COM = {
  anio: 2026, coleccionistas: 333, cartas: 92294,
  cortes: { mediana: 12, top25: 40, top10: 90, top5: 150, top3: 200, top1: 400 },
  pokemon: [{ dex: 25, cartas: 4703 }], energias: [{ tipo: 'Lightning', cartas: 600 }],
  expansiones: [{ set_id: 'sv08', nombre: 'Corona Astral', cartas: 900 }],
  meses: [0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 300, 120],
  // Como la deja la pasada nocturna: sin foto propia.
  carta: { id: 'sv08-1', market: 'WEST', set_id: 'sv08', local_id: '1', name: 'Carta', name_es: 'Carta', image_path: null, cartas: 134 },
}
const b = await chromium.launch()
async function abrir({ falla = null } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-ES', serviceWorkers: 'block', reducedMotion: 'reduce' })
  await ctx.addInitScript(sembrar, 'user-1')
  await ctx.addInitScript(([com, falla]) => { window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), tu_anio_comunidad: [{ anio: 2026, datos: com }] }; if (falla) window.__FAKE_FALLA__ = falla }, [COM, falla])
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}/tu-anio.html?probar=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4000)
  return { ctx, page, errores }
}

console.log('── 1. Si no se pueden leer tus cartas ──')
{
  const { ctx, page, errores } = await abrir({ falla: { user_collection: true } })
  const r = await page.evaluate(() => { const c = document.getElementById('taEntrada'); return { estado: c.dataset.estado, texto: c.textContent.replace(/\s+/g, ' '), boton: Boolean(c.querySelector('[data-ta-reintentar]')), detalle: c.querySelector('.ta-detalle')?.textContent || '' } })
  check('no dice «Aún no hay cartas»: dice que no se ha podido calcular', r.estado === 'error' && /No hemos podido calcular tu año/.test(r.texto) && !/Aún no hay cartas/.test(r.texto), JSON.stringify(r))
  check('  …con el detalle del fallo y «Reintentar»', r.boton && r.detalle.length > 0, JSON.stringify(r))
  check('sin errores sin atrapar', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 2. Con tus cartas, tu año ──')
{
  const { ctx, page, errores } = await abrir()
  const est = await page.$eval('#taEntrada', (c) => c.dataset.estado)
  check('sale tu año', est === 'listo', est)
  const p = await page.evaluate(() => {
    const s = document.getElementById('taPokedoc')
    const img = s?.querySelector('.ta-pd-carta img')
    return { visible: s && !s.hidden, img: img ? img.outerHTML : '', texto: s?.textContent.replace(/\s+/g, ' ') || '' }
  })
  // El nombre de la del catálogo («Charizard ex») y no el de la fila nocturna («Carta») prueba
  // que se ha completado con la carta entera (fotos de TCGGO y Scrydex incluidas).
  check('la carta del año, completada con la del catálogo', p.visible && Boolean(p.img) && /Charizard ex ?134 copias/.test(p.texto), p.texto.slice(0, 300))
  check('«333 coleccionistas añadieron cartas»', /333 ?coleccionistas añadieron cartas/.test(p.texto), p.texto.slice(0, 300))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
