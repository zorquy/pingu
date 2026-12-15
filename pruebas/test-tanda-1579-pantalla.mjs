// Tanda 1579 — «Tu 2026»: la imagen de compartir es el PÓSTER (PINGU eligió la B: «no
// hablas de la carta más cara, sino de cuántas cartas tienes, tu Pokémon, tu tipo, tu
// forma de coleccionar y el gráfico»). Una sola imagen en tres medidas: la historia la
// dibuja el póster entero (no la vertical sobre ella misma), la publicación y la de X.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-ES', serviceWorkers: 'block' })
await ctx.addInitScript(sembrar, 'user-1')
await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
const p = await ctx.newPage()
const errores = []
p.on('pageerror', (e) => errores.push(e.message))
await p.goto(`${BASE}/tu-anio.html?probar=1`, { waitUntil: 'domcontentloaded' })
await p.waitForTimeout(3500)
const r = await p.evaluate(async () => {
  // Como en Safari: `filter` no hace nada (1578).
  Object.defineProperty(CanvasRenderingContext2D.prototype, 'filter', { configurable: true, get() { return 'none' }, set() {} })
  const { datosDeTuAnio } = await import('/js/tu-anio-datos.js')
  const d = await datosDeTuAnio()
  const marco = await import('/js/redes-marco.js')
  const poster = await import('/js/tu-anio-imagen.js')
  await marco.prepararMarco()
  const medidas = {}
  for (const f of ['larga', 'historia', 'apaisada']) {
    const c = poster.pintarPoster(document.createElement('canvas'), d, { formato: f, piezas: {}, el: {}, marco })
    // El fondo, del color de la energía (no el azul de siempre) y sin píxeles vacíos.
    const px = c.getContext('2d').getImageData(c.width / 2, 8, 1, 1).data
    medidas[f] = { w: c.width, h: c.height, alfa: px[3] }
  }
  // Y la hoja: la historia de 1080×1920 la dibuja el póster (historiaPropia).
  const { compartirTuAnio } = await import('/js/tu-anio-compartir.js')
  compartirTuAnio(d)
  await new Promise((res) => setTimeout(res, 2500))
  const previa = document.querySelector('#chPrevia canvas, #chPrevia img')
  return { abanico: (d.abanico || []).length, portada: (d.portada || []).length, medidas, previa: previa ? (previa.width + '×' + previa.height) : null, texto: document.querySelector('.ch-nota, #chNota')?.textContent || '' }
})
check('las cinco del año para el abanico (y la portada sigue con tres)', r.abanico > 0 && r.abanico <= 5 && r.portada <= 3, JSON.stringify(r))
check('historia 1080×1920, publicación 1080×1350 y X 1200×630', r.medidas.larga.w === 1080 && r.medidas.larga.h === 1920 && r.medidas.historia.h === 1350 && r.medidas.apaisada.w === 1200 && r.medidas.apaisada.h === 630, JSON.stringify(r.medidas))
check('  …pintadas enteras, sin huecos transparentes', Object.values(r.medidas).every((m) => m.alfa === 255), JSON.stringify(r.medidas))
check('la hoja de compartir enseña la historia del póster', Boolean(r.previa), r.previa)
check('sin errores', !errores.length, errores.join(' | '))
await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
