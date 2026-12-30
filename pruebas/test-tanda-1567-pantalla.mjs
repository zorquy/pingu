// Tanda 1567 — Comunidad sin bajar (las cifras son botones) y Colección con
// los tratos una sola vez y su carita (PINGU: «ya está arriba, no hace falta
// que esté abajo… con caritas… según porcentaje»).
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const SALIDA = process.env.SALIDA || '/tmp'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── La carita, por el tanto por ciento ──')
const { caritaDe } = await import(`${RAIZ}/js/cambios-hechos.js`).catch(() => ({}))
if (caritaDe) {
  const c = (hechos, bien, problemas) => caritaDe({ hechos, bien, problemas }).clave
  check('sin tratos: «nuevo»', c(0, 0, 0) === 'nuevo')
  check('todos bien: excelente', c(10, 10, 0) === 'excelente')
  check('sin valorar ninguno cuenta como bien', c(3, 0, 0) === 'excelente')
  check('96 %: muy bien · 90 %: bien · 75 %: regular · 50 %: mal', c(25, 24, 1) === 'muybien' && c(10, 9, 1) === 'bien' && c(4, 3, 1) === 'regular' && c(2, 1, 1) === 'mal')
} else console.log('  (cambios-hechos.js no se carga en Node: se mira en la página)')

const AHORA = Date.now()
const dia = (n) => new Date(AHORA - n * 864e5).toISOString()
const CONFS = [
  { id: 'c1', user_a: 'user-1', user_b: 'user-2', hecho_a_at: dia(3), hecho_b_at: dia(3), valoracion_a: 'bien', valoracion_b: 'bien', created_at: dia(4) },
  { id: 'c2', user_a: 'user-1', user_b: 'user-3', hecho_a_at: dia(20), hecho_b_at: dia(19), valoracion_a: null, valoracion_b: 'bien', created_at: dia(21) },
]
const b = await chromium.launch()
for (const movil of [true, false]) {
  console.log(`── Tu perfil · ${movil ? 'móvil' : 'PC'} ──`)
  const ctx = await contexto(b, movil, 'user-1', `try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}; window.__FAKE_FILAS__ = ${JSON.stringify({ trade_confirmations: CONFS })};`)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/perfil.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  const col = await page.evaluate(() => ({
    carita: document.querySelector('#perfilTrueque .pt-rep-boton .carita')?.dataset.carita,
    texto: document.querySelector('#perfilTrueque .pt-rep-boton')?.innerText.replace(/\s+/g, ' ').trim(),
    escudo: !!document.querySelector('#perfilTrueque .pt-escudo'),
    repetida: !!document.querySelector('#perfilCambios .rep-tarjeta'),
    ultimos: !!document.querySelector('#perfilCambios .pc-hechos'),
  }))
  check('la franja de Cambios lleva la carita (no el escudo)', col.carita === 'excelente' && !col.escudo && /Excelente/.test(col.texto), JSON.stringify(col))
  check('  …y abajo no se repiten la reputación ni «Tus últimos cambios»', !col.repetida && !col.ultimos, JSON.stringify(col))
  await page.click('#perfilTrueque [data-pt-tratos]')
  await page.waitForTimeout(1500)
  const h = await page.evaluate(() => {
    const d = document.querySelector('dialog.pt-hoja')
    return { abierta: !!d?.open, titulo: d?.querySelector('h2')?.textContent, filas: d?.querySelectorAll('.pt-hoja-fila').length, valorar: !!d?.querySelector('[data-cv-conf="c2"] button'), fueBien: /Todo bien/.test(d?.innerText || ''), pct: /100 % fueron bien/.test(d?.innerText || ''), abajo: d ? Math.round(innerHeight - d.getBoundingClientRect().bottom) : null }
  })
  check('tocarla abre la hoja: carita grande, el %, y tus tratos', h.abierta && h.titulo === 'Excelente' && h.pct && h.filas === 2, JSON.stringify(h))
  check('  …cada uno con cómo fue o «Valorar»', h.fueBien && h.valorar, JSON.stringify(h))
  if (movil) check('  …desde abajo en el móvil', h.abajo === 0, h.abajo)
  if (movil) await page.screenshot({ path: `${SALIDA}/1567-hoja.png` })
  await page.keyboard.press('Escape')

  await page.evaluate(() => document.querySelector('[data-pgrupo="comunidad"]')?.click())
  await page.waitForTimeout(2000)
  const com = await page.evaluate(() => ({
    foroBoton: document.querySelector('[data-com-ver="foro"]')?.tagName,
    foroVisible: getComputedStyle(document.getElementById('ptab-foro')).display !== 'none',
    secciones: [...document.querySelectorAll('#foroActividad [data-foro-sec]')].filter((s) => getComputedStyle(s).display !== 'none').length,
    botones: [...document.querySelectorAll('#foroActividad [data-foro-ver]')].length,
    maxFilas: Math.max(0, ...[...document.querySelectorAll('#foroActividad .foro-act-lista')].map((l) => [...l.children].filter((li) => getComputedStyle(li).display !== 'none').length)),
    ancho: [document.documentElement.scrollWidth, innerWidth],
  }))
  check('Comunidad: «en el foro» es un botón y el foro se ve', com.foroBoton === 'BUTTON' && com.foroVisible, JSON.stringify(com))
  check('  …Temas · Mensajes · Comentarios: una lista a la vez, 3 filas', com.botones === 3 && com.secciones === 1 && com.maxFilas <= 3, JSON.stringify(com))
  check('  …sin ensanchar la página', com.ancho[0] <= com.ancho[1], JSON.stringify(com.ancho))
  if (movil) await page.screenshot({ path: `${SALIDA}/1567-foro.png` })
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── Un creador: «con PokeDoc» y «en el foro», una cosa a la vez ──')
{
  const ctx = await contexto(b, true, 'user-2', `try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {}`)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/perfil.html?ver=comunidad`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  const r = await page.evaluate(() => ({
    cpk: document.querySelector('[data-com-ver="conpokedoc"]')?.hidden === false,
    vis: ['ptab-conpokedoc', 'ptab-foro'].map((i) => getComputedStyle(document.getElementById(i)).display !== 'none'),
  }))
  if (r.cpk) {
    check('empieza por «con PokeDoc», sin el foro debajo', r.vis[0] && !r.vis[1], JSON.stringify(r))
    await page.click('[data-com-ver="foro"]')
    const otra = await page.evaluate(() => ['ptab-conpokedoc', 'ptab-foro'].map((i) => getComputedStyle(document.getElementById(i)).display !== 'none'))
    check('  …y «en el foro» cambia a lo suyo', !otra[0] && otra[1], JSON.stringify(otra))
    check('  …el formulario de colgar, plegado en un botón', await page.evaluate(() => { const d = document.querySelector('.cpk-colgar'); return !d || !d.open }))
  } else console.log('  (el doble no tiene a este usuario como creador: se mira con la 1557)')
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden')
process.exit(fails ? 1 : 0)
