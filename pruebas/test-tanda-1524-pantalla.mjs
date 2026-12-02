// Tanda 1524 — Una expansión con «Precio» ya puesto ordena TODAS sus cartas
// (PINGU: «cuando voy a una colección y está ya marcado por ordenar por
// precio, solo está ordenando varias cartas. Si le doy otra vez a ordenar por
// precio, ya me pone el precio de todas»).
// La causa: se pintaba al momento con los precios que ya había (los de tus
// cartas) y, cuando llegaban los del resto, solo se repintaba la tira de
// arriba, no la rejilla: ni el orden ni el precio de cada casilla.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()
for (const [ancho, movil] of [[390, true], [1280, false]]) {
  const quien = movil ? 'móvil' : 'PC'
  const ctx = await b.newContext({ viewport: { width: ancho, height: 900 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript(sembrar, 'user-1')
  // «Precio», de más caras a más baratas, guardado de la vez anterior.
  await ctx.addInitScript(() => { try { localStorage.setItem('pd-orden-expansion', JSON.stringify({ orden: 'precio', sentido: null })) } catch {} })
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}/mi-coleccion?ver=album&set=sv08`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4000)
  const leer = () => page.evaluate(() => [...document.querySelectorAll('#mcAlbum .mc-bolsillo')].filter((x) => !x.closest('.mc-hoja-fantasma')).map((x) => {
    const t = x.querySelector('.mc-precio-casilla')?.textContent || ''
    const n = Number(t.replace(/[^\d,]/g, '').replace(',', '.'))
    return t ? n : null
  }))
  const al = await leer()
  const conPrecio = al.filter((p) => p !== null)
  const ordenadas = conPrecio.every((p, i) => i === 0 || conPrecio[i - 1] >= p)
  const sinHuecos = al.findIndex((p) => p === null) === -1 || al.slice(al.findIndex((p) => p === null)).every((p) => p === null)
  check(`${quien}: al abrir, cada casilla lleva su precio`, conPrecio.length >= al.length - 1 && al.length > 5, `${conPrecio.length} de ${al.length}`)
  check(`${quien}:   …y van de la más cara a la más barata, las sin precio al final`, ordenadas && sinHuecos, JSON.stringify(al))
  // Volver a elegir «Precio» no cambia nada: ya estaba bien.
  await page.evaluate(() => { const s = document.getElementById('mcAlbumOrden'); s.value = 'precio'; s.dispatchEvent(new Event('change', { bubbles: true })) })
  await page.waitForTimeout(600)
  check(`${quien}:   …igual que al volver a elegir «Precio»`, JSON.stringify(await leer()) === JSON.stringify(al))
  check(`${quien}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
