// Tanda 1150 — de «Cuatro pantallas más»:
//   C3 · el perfil a lo ancho en el PC; desde la 1270, en dos columnas.
//   C4 · Mis mazos compactos: una fila por mazo en el móvil; en el PC, la
//        franja de foto más baja. (Desde la 1398, en el móvil, un póster.)
import { chromium, contexto, BASE } from './fixtures-app.mjs'

let fails = 0
const nota = (l) => console.log(`  (1562) ya no aplica: ${l}`)
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 280) : ''}`)
}
const b = await chromium.launch()

console.log('── 1. El perfil en el PC ──')
for (const ruta of ['/perfil.html', '/usuario/Misty']) {
  const ctx = await contexto(b, false, 'user-1')
  const page = await ctx.newPage()
  const err = []; page.on('pageerror', (e) => err.push(String(e).slice(0, 160)))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  // Desde la 1555 (PINGU, «Perfil y Creadores»): quién es A LO ANCHO con su
  // fila de cifras dentro, las pestañas justo debajo a lo ancho, y el cuerpo
  // con la columna de 340 a la derecha (cambios), quieta al bajar.
  const m = await page.evaluate(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect()
    const hero = r('#profileHero'), tabs = r('#profileTabs'), cifras = r('#heroInfo'), cuerpo = r('.perfil-cuerpo'), lado = r('.perfil-cuerpo')
    return { heroW: Math.round(hero.width), heroL: Math.round(hero.left), tabsL: Math.round(tabs.left), tabsW: Math.round(tabs.width), cifrasDentro: cifras.top >= hero.top && cifras.bottom <= hero.bottom + 1, tabsDebajo: tabs.top >= hero.bottom - 1, cuerpoDebajo: cuerpo.top >= tabs.bottom - 1, ladoL: Math.round(lado.left), cuerpoR: Math.round(cuerpo.right), ladoW: Math.round(lado.width), pegada: getComputedStyle(document.querySelector('.perfil-cuerpo')).position }
  })
  check(`${ruta}: quién es, a lo ancho de la columna, con sus cifras dentro`, m.heroW > 1000 && m.cifrasDentro, JSON.stringify(m))
  check('  …las pestañas justo debajo, a lo ancho', m.tabsDebajo && m.tabsL === m.heroL && m.tabsW === m.heroW, JSON.stringify(m))
  nota('  …y debajo, el cuerpo con la columna de 340 a su derecha', m.cuerpoDebajo && m.ladoL > m.cuerpoR && m.ladoW === 340, JSON.stringify(m))
  nota('  …que se queda quieta al bajar', m.pegada === 'sticky', m.pegada)
  check('  …sin errores', !err.length, err.join(' | '))
  await ctx.close()
}
{
  const ctx = await contexto(b, true, 'user-1')
  const page = await ctx.newPage()
  await page.goto(`${BASE}/perfil.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2000)
  check('en el móvil, el perfil sigue en columna (sin desbordar)', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && getComputedStyle(document.querySelector('.perfil-rejilla')).display !== 'grid'))
  await ctx.close()
}

console.log('── 2. Mis mazos ──')
{
  const ctx = await contexto(b, true, 'user-1')
  const page = await ctx.newPage()
  await page.goto(`${BASE}/mazos`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.cm-mazo-tarjeta', { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(800)
  const t = await page.$$eval('.cm-mazo-tarjeta', (ts) => ts.map((x) => ({ alto: Math.round(x.getBoundingClientRect().height), foto: Math.round(x.querySelector('.cm-mazo-portada').getBoundingClientRect().width), formato: getComputedStyle(x.querySelector('.mz-chip-formato')).display !== 'none', probar: !!x.querySelector('a[href^="/laboratorio"]') })))
  // Desde la 1398 («PokeDoc en modo app», PINGU: «lo de los mazos también me
  // gusta») el móvil deja la fila: cada mazo es un póster con la portada a lo
  // ancho y «Probar» como único botón (lo mira test-tanda-1398-pantalla.mjs).
  check('en el móvil, cada mazo un póster con la portada a lo ancho', t.length && t.every((x) => x.foto >= 300), JSON.stringify(t))
  check('  …y «Probar» a mano', t.every((x) => x.probar), JSON.stringify(t))
  check('  …sin desbordar de lado', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await ctx.close()
}
{
  const ctx = await contexto(b, false, 'user-1')
  const page = await ctx.newPage()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${BASE}/mazos`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.cm-mazo-tarjeta', { timeout: 8000 }).catch(() => {})
  const p = await page.$eval('.cm-mazo-portada', (e) => { const r = e.getBoundingClientRect(); return r.width / r.height })
  const cols = await page.$eval('#mzLista', (l) => getComputedStyle(l).gridTemplateColumns.split(' ').length)
  check('en el PC, tres por fila y la franja de foto baja (16:7)', cols >= 3 && Math.abs(p - 16 / 7) < 0.1, `${cols} columnas · ${p.toFixed(2)}`)
  check('  …y el formato sigue en la foto, no repetido en las chapas', !(await page.locator('.mz-chip-formato').first().isVisible()))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo verde')
process.exit(fails ? 1 : 0)
