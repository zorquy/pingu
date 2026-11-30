// Tanda 1502 — PokeDoc, más app en el móvil (PINGU: «adelante con lo
// recomendado»): la franja del teléfono del color de la cabecera, la pastilla
// de la sección en la barra de abajo y la pantalla de arranque del iPhone.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Las páginas ──')
const pags = readdirSync(RAIZ).filter((f) => f.endsWith('.html'))
const html = Object.fromEntries(pags.map((f) => [f, readFileSync(`${RAIZ}/${f}`, 'utf8')]))
const sinDos = pags.filter((f) => /name="theme-color"/.test(html[f]) && !(/content="#ffffff" media="\(prefers-color-scheme: light\)"/.test(html[f]) && /content="#0b1219" media="\(prefers-color-scheme: dark\)"/.test(html[f])))
check('cada página con franja de color lleva las dos: blanca en claro y #0b1219 en oscuro', !sinDos.length && !pags.some((f) => /theme-color" content="#1e5175"/.test(html[f])), sinDos.join())
const G = await import(`${RAIZ}/herramientas/generar-arranque.mjs`)
const apps = pags.filter((f) => /apple-mobile-web-app-capable/.test(html[f]))
const sinArranque = apps.filter((f) => (html[f].match(/apple-touch-startup-image/g) || []).length !== G.IPHONES.length)
check(`las ${apps.length} páginas que se abren como app llevan sus ${G.IPHONES.length} arranques`, !sinArranque.length, sinArranque.join())
check('…y lo que escribe el generador es lo que hay (no se ha tocado a mano)', apps.every((f) => G.conArranque(html[f]) === html[f]))
const tam = (f) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)] }
const malas = G.IPHONES.filter((t) => { const f = `${RAIZ}${G.nombreDe(t)}`; if (!existsSync(f)) return true; const [w, h] = tam(f); return w !== t[0] * t[2] || h !== t[1] * t[2] })
check('cada imagen existe y mide lo de su iPhone', !malas.length, JSON.stringify(malas))
const pesos = G.IPHONES.map((t) => readFileSync(`${RAIZ}${G.nombreDe(t)}`).length)
check('…y ninguna pasa de 600 KB (a color verdadero eran 2,6 MB)', Math.max(...pesos) < 600e3, Math.max(...pesos))

console.log('── En el móvil ──')
const b = await chromium.launch()
const ctx = await contexto(b, true, 'user-1')
const page = await ctx.newPage()
const errores = []
page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
await page.goto(`${BASE}/foro`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2500)
const metas = () => page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => `${m.content}|${m.media || ''}`))
const tema = await page.evaluate(() => document.documentElement.dataset.theme)
const m1 = await metas()
check(`con el tema de la web (${tema}), la franja es la de la cabecera y sin «media»`, m1.length === 2 && m1.every((m) => m === `${tema === 'dark' ? '#0b1219' : '#ffffff'}|`), m1.join(' '))
await page.evaluate((t) => { document.documentElement.dataset.theme = t }, tema === 'dark' ? 'light' : 'dark')
await page.waitForTimeout(100)
const m2 = await metas()
check('al cambiar el tema, la franja cambia con él', m2.every((m) => m === `${tema === 'dark' ? '#ffffff' : '#0b1219'}|`), m2.join(' '))
await page.evaluate((t) => { document.documentElement.dataset.theme = t }, tema)
const p = await page.evaluate(() => [...document.querySelectorAll('.bm > a')].map((a) => { const s = getComputedStyle(a.querySelector('svg')); return { on: a.getAttribute('aria-current') === 'page', fondo: s.backgroundColor, pad: s.paddingLeft, alto: Math.round(a.getBoundingClientRect().height) } }))
const puesta = p.filter((x) => x.on)
check('la sección puesta lleva su pastilla (fondo y aire a los lados)', puesta.length === 1 && puesta[0].fondo !== 'rgba(0, 0, 0, 0)' && parseFloat(puesta[0].pad) >= 12, JSON.stringify(puesta))
check('…y las demás no', p.filter((x) => !x.on).every((x) => x.fondo === 'rgba(0, 0, 0, 0)'), JSON.stringify(p))
check('la barra no crece (cada botón, 56 px)', p.every((x) => x.alto <= 58), p.map((x) => x.alto).join())
check('sin errores', !errores.length, errores.join(' | '))
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ todo bien')
process.exit(fails ? 1 : 0)
