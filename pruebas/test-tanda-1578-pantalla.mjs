// Tanda 1578 — Las historias de 1080×1920, bien en el iPhone (PINGU, con la de su
// «Tu 2026»: «las imágenes se suelen generar mal para stories»). `historiaDe` ponía de
// fondo la vertical ampliada con `ctx.filter = 'blur(…)'`, y Safari no aplica `filter`
// en el lienzo: el fondo salía NÍTIDO, otra copia recortada detrás de la imagen.
// Ahora el desenfoque se hace encogiendo y ampliando. Aquí se apaga `filter` como en
// Safari y se mira que el fondo sale liso (desenfocado) y la vertical, entera y nítida.
import { chromium, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const b = await chromium.launch()
const p = await b.newPage()
await p.goto(`${BASE}/index.html`, { waitUntil: 'domcontentloaded' })
const r = await p.evaluate(async () => {
  // Como en Safari: `filter` se puede escribir, pero no hace nada.
  Object.defineProperty(CanvasRenderingContext2D.prototype, 'filter', { configurable: true, get() { return 'none' }, set() {} })
  const { historiaDe } = await import('/js/compartir-hoja.js')
  // Una vertical de rayas de 8 px blanco y negro: nítida, se nota cualquier copia.
  const v = document.createElement('canvas'); v.width = 1080; v.height = 1350
  const k = v.getContext('2d')
  for (let x = 0; x < 1080; x += 16) { k.fillStyle = '#fff'; k.fillRect(x, 0, 8, 1350); k.fillStyle = '#000'; k.fillRect(x + 8, 0, 8, 1350) }
  const h = historiaDe(v, document, null)
  const c = h.getContext('2d')
  // Variación de un píxel al siguiente en una fila: con rayas nítidas, enorme; desenfocado, casi nada.
  const salto = (y) => { const d = c.getImageData(0, y, 1080, 1).data; let m = 0; for (let i = 4; i < d.length; i += 4) m = Math.max(m, Math.abs(d[i] - d[i - 4])); return m }
  return { w: h.width, h: h.height, fondo: Math.max(salto(60), salto(200), salto(1860)), centro: salto(960) }
})
check('la historia mide 1080 × 1920', r.w === 1080 && r.h === 1920, JSON.stringify(r))
check('sin `ctx.filter` (Safari), el fondo sale desenfocado, no una copia nítida', r.fondo < 40, `salto máximo en el fondo: ${r.fondo}`)
check('  …y la vertical, en medio, sigue nítida', r.centro > 200, `salto en el centro: ${r.centro}`)
await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
