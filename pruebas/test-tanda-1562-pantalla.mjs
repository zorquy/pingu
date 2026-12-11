// Tanda 1562 — El perfil en cuatro partes (PINGU eligió la 1 de «Perfil desde
// cero»: «todo lo que tenemos lo podemos hacer en esas 4 pestañas… colección,
// aprende, jugar y comunidad»). Sustituye a las pruebas de la 1555 y la 1560.
// Se mira: arriba solo quién es (sin fila de cifras ni sello, las redes tras la
// bio); cuatro pestañas de color y nada más (sin «Más»); cada parte abre su
// cabecera y sus paneles; la confianza a lo ancho en Colección (PINGU: «queda un
// poco raro ahí… ladeado»); la de otra persona, sin las partes vacías y abierta
// por la que tenga más; y ?ver= de antes lleva a su parte.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()
const extra = () => Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { is_creator: true, red_instagram: 'pingucollects', red_youtube: 'PinguCollects' })
async function abrir(ruta, movil) {
  const ctx = await contexto(b, movil, 'user-1', extra)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4000)
  return { ctx, page, errores }
}
const estado = (page) => page.evaluate(() => ({
  partes: [...document.querySelectorAll('#profileTabs .tab-btn')].filter((x) => x.offsetParent).map((x) => x.dataset.pgrupo || x.dataset.ptab),
  activa: document.querySelector('#profileTabs [data-pgrupo].active')?.dataset.pgrupo,
  paneles: [...document.querySelectorAll('.perfil-cuerpo > .tab-panel.active')].map((x) => x.id || `cab-${x.dataset.grupoCab}`),
  desborda: document.documentElement.scrollWidth > innerWidth + 1,
}))

for (const movil of [true, false]) {
  console.log(`── Tu perfil, ${movil ? 'móvil' : 'PC'} ──`)
  const { ctx, page, errores } = await abrir('/perfil.html', movil)
  const cab = await page.evaluate(() => ({
    cifras: Boolean(document.querySelector('#profileHero #perfilCifras, #profileHero .pc-cifra')),
    sello: Boolean(document.getElementById('perfilSello')),
    redes: document.querySelector('.perfil-redes')?.parentElement?.id,
    bio: Boolean(document.querySelector('#heroInfo .profile-bio')),
  }))
  check('arriba solo quién es: sin fila de cifras ni sello', !cab.cifras && !cab.sello, JSON.stringify(cab))
  check('  …y las redes, tras la bio', cab.redes === 'heroInfo', cab.redes)
  let e = await estado(page)
  check('cuatro pestañas: Colección, Aprender, Jugar y Comunidad (sin «Más»)', e.partes.join(',') === 'coleccion,aprender,jugar,comunidad' && !(await page.locator('.pest-mas:visible').count()), e.partes.join(','))
  check('la tuya abre por Colección: su cabecera, la vitrina y los cambios', e.activa === 'coleccion' && e.paneles.join(',') === 'cab-coleccion,ptab-vitrina,ptab-cambios', e.paneles.join(','))
  const tr = await page.evaluate(() => {
    const t = document.getElementById('perfilTrueque'), rep = t.querySelector('.pt-rep')
    return { ancho: rep && Math.round(rep.getBoundingClientRect().width) >= Math.round(t.getBoundingClientRect().width) - 40, cifras: [...t.querySelectorAll('.pt-dabusca small')].map((x) => x.textContent.trim()) }
  })
  check('la confianza a lo ancho, y debajo cartas, para cambiar y busca', tr.ancho && tr.cifras.join('|') === 'cartas|para cambiar|buscas', JSON.stringify(tr))
  await page.click('[data-pgrupo="jugar"]')
  await page.waitForTimeout(900)
  e = await estado(page)
  check('Jugar: sus torneos', e.activa === 'jugar' && e.paneles.join(',') === 'ptab-torneos', e.paneles.join(','))
  await page.click('[data-pgrupo="aprender"]')
  await page.waitForTimeout(600)
  e = await estado(page)
  const guias = await page.textContent('[data-cifra-de="guides"]').catch(() => '')
  check('Aprender: sus cifras (guías y logros), sus guías y sus logros', e.paneles.join(',') === 'cab-aprender,ptab-guides,ptab-logros' && /guías/.test(guias), `${e.paneles.join(',')} · ${guias}`)
  await page.click('[data-pgrupo="comunidad"]')
  await page.waitForTimeout(900)
  e = await estado(page)
  const com = await page.evaluate(() => [...document.querySelectorAll('[data-grupo-cab="comunidad"] .pc-cifra')].filter((x) => !x.hidden).map((x) => x.querySelector('small').textContent.trim()))
  check('Comunidad: seguidores, foro y «con PokeDoc» (es creador), y sus paneles', e.paneles.join(',') === 'cab-comunidad,ptab-conpokedoc,ptab-foro' && com.includes('seguidores') && com.includes('en el foro') && com.includes('con PokeDoc'), `${e.paneles.join(',')} · ${com.join('|')}`)
  check('  …y la dirección dice la parte', new URL(page.url()).searchParams.get('ver') === 'comunidad', page.url())
  const alto = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#profileTabs [data-pgrupo]')].map((x) => x.getBoundingClientRect().height)))
  check('pestañas de 44 px o más', alto >= 44, alto)
  check('nada se sale de lado', !e.desborda)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── Lo de antes lleva a su parte ──')
for (const [ver, parte] of [['foro', 'comunidad'], ['torneos', 'jugar'], ['logros', 'aprender'], ['cambios', 'coleccion'], ['resumen', 'coleccion']]) {
  const { ctx, page } = await abrir(`/perfil.html?ver=${ver}`, true)
  check(`?ver=${ver} abre ${parte}`, (await estado(page)).activa === parte)
  await ctx.close()
}

console.log('── La de otra persona ──')
{
  const { ctx, page, errores } = await abrir('/usuario/Misty', true)
  const e = await estado(page)
  check('sin las partes vacías, y abierta por una que tiene algo', e.partes.length >= 1 && e.partes.includes(e.activa) && e.paneles.length >= 1, JSON.stringify(e))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
