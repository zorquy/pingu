// Tanda 1508 — Esqueletos en vez de «Cargando…» (PINGU: «todas menos la 1»
// de «Más app, tercera tanda»).
import { readFileSync, readdirSync } from 'node:fs'
import { chromium, contexto, BASE } from './fixtures-app.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── Lo que queda ──')
{
  const ficheros = [...readdirSync(`${RAIZ}/js`).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`), ...readdirSync(`${RAIZ}/js/torneos`).map((f) => `js/torneos/${f}`), ...readdirSync(`${RAIZ}/js/mi-coleccion`).map((f) => `js/mi-coleccion/${f}`), ...readdirSync(RAIZ).filter((f) => f.endsWith('.html'))]
  // Los que se quedan a propósito: un aviso de Ajustes que luego dice otra
  // cosa, el botón «cargar más» de /meta y un comentario.
  const PERMITIDOS = ['js/ajustes.js:ajPlayAviso', 'js/meta/torneos-lista.js', 'js/meta-mazo.js', 'js/html.js']
  const quedan = []
  for (const f of ficheros) {
    let t = ''
    try { t = readFileSync(`${RAIZ}/${f}`, 'utf8') } catch { continue }
    t.split('\n').forEach((l, i) => { if (/Cargando…/.test(l) && !PERMITIDOS.some((p) => p.includes(':') ? f === p.split(':')[0] && l.includes(p.split(':')[1]) : f === p)) quedan.push(`${f}:${i + 1}`) })
  }
  check('ya no queda ningún «Cargando…» de espera (salvo los tres a propósito)', !quedan.length, quedan.join(', '))
}

console.log('── La pieza ──')
{
  const { esqueletoFilas } = await import(`${RAIZ}/js/html.js`)
  const h = esqueletoFilas(3)
  check('tres filas grises, con «Cargando» para el lector de pantalla y aria-busy', (h.match(/skeleton esq-fila/g) || []).length === 3 && /role="status" aria-busy="true"/.test(h) && /sr-only">Cargando</.test(h))
  check('en una lista, un <li>', /^<li class="esq-filas"/.test(esqueletoFilas(2, { etiqueta: 'li' })))
}
const b = await chromium.launch()
for (const quieto of [false, true]) {
  const ctx = await contexto(b, false, 'user-1')
  const page = await ctx.newPage()
  if (quieto) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`${BASE}/foro`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2000)
  const r = await page.evaluate(async () => {
    const { esqueletoFilas } = await import('/js/html.js')
    document.querySelector('main').insertAdjacentHTML('afterbegin', `<div id="prueba">${esqueletoFilas(3)}</div>`)
    const f = [...document.querySelectorAll('#prueba .esq-fila')]
    return { altos: f.map((x) => Math.round(x.getBoundingClientRect().height)), anima: getComputedStyle(f[0]).animationName, fondo: getComputedStyle(f[0]).backgroundImage.slice(0, 15) }
  })
  check(quieto ? 'con «menos movimiento», quietas' : 'las filas miden 44 px y brillan', quieto ? r.anima === 'none' : r.altos.every((a) => a === 44) && r.anima !== 'none' && /gradient/.test(r.fondo), JSON.stringify(r))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ todo bien')
process.exit(fails ? 1 : 0)
