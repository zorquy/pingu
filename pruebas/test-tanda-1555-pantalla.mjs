// Tanda 1555 — El perfil, más sencillo (PINGU eligió lo recomendado de «Perfil y
// Creadores»): el nivel con su icono y su color en el avatar (sin números),
// la racha junto al @, UNA fila de cifras, las pestañas justo debajo de la
// cabecera y quietas al bajar, en el móvil cinco con «Más», y el Resumen sin el
// foro. En el perfil de otra persona, una pestaña vacía no sale.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()
async function abrir(ruta, movil) {
  const ctx = await contexto(b, movil, 'user-1')
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  return { ctx, page, errores }
}

for (const movil of [true, false]) {
  console.log(`── Tu perfil, ${movil ? 'móvil' : 'PC'} ──`)
  const { ctx, page, errores } = await abrir('/perfil.html', movil)
  const r = await page.evaluate(() => {
    const top = (s) => document.querySelector(s)?.getBoundingClientRect().top
    const nivel = document.getElementById('btnLevelInfo')
    return {
      icono: Boolean(nivel?.querySelector('svg')), sinNumero: !/\d/.test(nivel?.textContent || ''), frase: nivel?.title,
      color: getComputedStyle(nivel, '::before').backgroundColor, anillo: document.getElementById('heroAvatarWrap').classList.contains('con-nivel'),
      linea: document.querySelector('#heroInfo .perfil-arroba')?.textContent.replace(/\s+/g, ' ').trim(),
      cifras: [...document.querySelectorAll('#perfilCifras .pc-cifra')].filter((c) => c.getBoundingClientRect().width > 0).length,
      unaFila: new Set([...document.querySelectorAll('#perfilCifras .pc-cifra')].filter((c) => c.getBoundingClientRect().width > 0).map((c) => Math.round(c.getBoundingClientRect().top))).size === 1,
      tabsJusto: top('#profileTabs') - document.getElementById('profileHero').getBoundingClientRect().bottom,
      pegadas: getComputedStyle(document.getElementById('profileTabs')).position,
      foro: /En el foro/.test(document.getElementById('perfilResumen').textContent),
      invitar: Boolean(document.getElementById('perfilInvitar')),
      seguidores: Boolean(document.getElementById('perfilSeguidores')),
      desborda: document.documentElement.scrollWidth > innerWidth + 1,
    }
  })
  check('el nivel: su icono, sin número, y su frase al pasar', r.icono && r.sinNumero && r.frase === 'Experto · 4.820 XP · 1.180 para As' && r.anillo, JSON.stringify(r))
  check('  …del color de Experto (el violeta de niveles.js)', r.color === 'rgb(139, 92, 246)', r.color)
  check('la línea del @: su nivel y la racha', r.linea === '@Ash · Experto · 12 días', r.linea)
  check('cuatro cifras en UNA fila', r.cifras === 4 && r.unaFila, JSON.stringify(r))
  check('las pestañas justo debajo de la cabecera, y quietas al bajar', r.tabsJusto >= -1 && r.tabsJusto < 40 && r.pegadas === 'sticky', JSON.stringify(r))
  check('el Resumen sin el foro; sin la tarjeta de invitar ni la de seguidores', !r.foro && !r.invitar && !r.seguidores, JSON.stringify(r))
  check('nada se sale de lado', !r.desborda)
  if (movil) {
    const t = await page.evaluate(() => {
      const caja = document.getElementById('profileTabs')
      const vis = [...caja.querySelectorAll('.tab-btn')].filter((x) => x.getBoundingClientRect().width > 0)
      return { n: vis.length, nombres: vis.map((x) => x.textContent.trim()), cabe: caja.scrollWidth <= caja.clientWidth + 1, mas: Boolean(caja.querySelector('.pest-mas:not([hidden])')) }
    })
    check('móvil: cinco pestañas a lo ancho, la última «Más», sin cortarse', t.n === 5 && t.mas && t.cabe && t.nombres[4] === 'Más', JSON.stringify(t))
    await page.click('#profileTabs .pest-mas')
    await page.waitForTimeout(200)
    const menu = await page.$$eval('.pest-mas-menu [data-pest-ir]', (bs) => bs.map((x) => x.dataset.pestIr))
    check('  …«Más» lleva el resto', menu.length >= 2 && menu.includes('foro') && menu.includes('guides'), menu.join(','))
    await page.click('.pest-mas-menu [data-pest-ir="foro"]')
    await page.waitForTimeout(500)
    const foro = await page.evaluate(() => ({ abierta: document.getElementById('ptab-foro').classList.contains('active'), mas: document.querySelector('#profileTabs .pest-mas').classList.contains('active'), menu: document.querySelector('.pest-mas-menu').hidden }))
    check('  …y abre la que eliges, con «Más» marcado', foro.abierta && foro.mas && foro.menu, JSON.stringify(foro))
    const bajo = await page.evaluate(async () => {
      scrollTo(0, 900)
      await new Promise((r) => setTimeout(r, 400))
      return Math.round(document.getElementById('profileTabs').getBoundingClientRect().top)
    })
    check('  …al bajar se quedan arriba (bajo la barra, o arriba del todo si se esconde)', bajo >= 0 && bajo <= 72, bajo)
  }
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── El perfil de otra persona ──')
{
  const { ctx, page, errores } = await abrir('/usuario/Misty', true)
  const vis = await page.$$eval('#profileTabs .tab-btn', (bs) => bs.filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.dataset.ptab || 'mas'))
  check('las pestañas vacías no salen (sin guías ni colección, ni «Más»)', !vis.includes('guides') && !vis.includes('vitrina') && !vis.includes('mas'), vis.join(','))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
