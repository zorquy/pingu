// Tandas 1270 y 1271 — el perfil nuevo (PINGU: «dale a todo lo recomendado»).
//
// 1270, la cabecera: los seguidores en caras («entre ellos…»), tres losas
// (colección, guías, torneos), la tarjeta de cambios (reputación + da/busca)
// en vez del sello y la chapa, dos columnas en el PC y, en el móvil, quién es,
// losas, tarjeta y lo demás.
// 1271, las pestañas: «Resumen» primera y abierta, «Colección» (la Vitrina),
// el logro destacado arriba de Logros, Torneos con tres cifras y las guías de
// otra persona en portadas.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
import { readFileSync } from 'node:fs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const OUT = process.env.PD_CAPS || ''
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const b = await chromium.launch()
const abrir = async (ruta, movil) => {
  const ctx = await contexto(b, movil, 'user-1')
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  if (!movil) await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3200)
  return { ctx, page, errores }
}
const texto = (page, sel) => page.locator(sel).first().innerText().then((t) => t.replace(/\s+/g, ' ').trim()).catch(() => '')

console.log('── 1. Tu perfil en el PC ──')
{
  const { ctx, page, errores } = await abrir('/perfil.html', false)
  check('sin errores', errores.length === 0, errores.join(' | '))
  // Desde la 1555 (PINGU, «Perfil y Creadores»): una fila de cifras dentro de
  // la cabecera —cartas, torneos, logros y seguidores—; los seguidores se ven al
  // tocar su cifra y su tarjeta se fue.
  const cifras = await page.$$eval('#perfilCifras .pc-cifra', (cs) => cs.filter((c) => c.getBoundingClientRect().width > 0).map((c) => [...c.children].map((x) => x.textContent.trim()).join(' ')))
  // 1562: la fila de cifras de la cabecera se fue; cada parte lleva las suyas (test-tanda-1562).
  check('  …y sin la tarjeta de seguidores ni las losas', (await page.locator('#perfilSeguidores, .perfil-losa, .perfil-franja').count()) === 0)
  const tarjeta = await texto(page, '#perfilTrueque')
  check('la tarjeta de cambios: reputación, 2 que das y 3 que buscas, y «Tus cambios»', /Nuevo en los cambios/.test(tarjeta) && /2\s*para cambiar/.test(tarjeta) && /3\s*buscas/.test(tarjeta) && /Tus cambios/.test(tarjeta), tarjeta)
  check('  …y ya no hay sello ni chapa sueltos en la cabecera', (await page.locator('.perfil-confianza, .perfil-chapa-cambia').count()) === 0)
  // La cabecera ancha y, debajo de las pestañas, la columna de la derecha (cambios).
  const col = await page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect()
    return { hero: Math.round(r('#profileHero').width), cuerpo: Math.round(r('.perfil-cuerpo').width), tr: Math.round(r('#perfilTrueque').width), lado: document.querySelectorAll('.perfil-lado').length, dentro: Boolean(document.querySelector('[data-grupo-cab="coleccion"] > #perfilTrueque')) }
  })
  // 1560 (PINGU eligió la A de «Perfil, otra vuelta»): una columna; cambios, una banda del Resumen.
  check('la cabecera a lo ancho; cambios, a todo el ancho al abrir Colección (1560, 1562)', col.hero > 1000 && col.lado === 0 && col.dentro && col.tr >= col.cuerpo - 2, JSON.stringify(col))
  // 1555: el nivel con su icono y su color en el avatar; la racha junto al @.
  const cab = await page.evaluate(() => ({
    nivel: document.getElementById('btnLevelInfo')?.title,
    icono: Boolean(document.querySelector('#btnLevelInfo svg')),
    anillo: document.getElementById('heroAvatarWrap')?.style.getPropertyValue('--nivel-pct'),
    arroba: document.querySelector('#heroInfo .perfil-arroba')?.textContent.replace(/\s+/g, ' ').trim(),
    desde: document.querySelector('#heroInfo .perfil-arroba [title]')?.title,
  }))
  check('1555: el nivel en el avatar: su icono y «Experto · 4.820 XP · 1.180 para As» al pasar', cab.icono && cab.nivel === 'Experto · 4.820 XP · 1.180 para As' && parseInt(cab.anillo) > 0, JSON.stringify(cab))
  check('  …y junto al @ su nombre y la racha; «En PokeDoc desde…» con el ratón encima del @', /@Ash · Experto · 12 días/.test(cab.arroba) && cab.desde === 'En PokeDoc desde marzo de 2026', JSON.stringify(cab))
  const letra = await page.evaluate(() => ({ tab: parseFloat(getComputedStyle(document.querySelector('#profileTabs .tab-btn')).fontSize), nombre: parseFloat(getComputedStyle(document.querySelector('#heroInfo h1')).fontSize) }))
  check('  …a tamaño de PC: pestañas a 14 y el nombre a 34', letra.tab === 14 && letra.nombre === 34, JSON.stringify(letra))
  // 1562: sin Resumen; las cuatro partes, y se entra por Colección (en tests 1562).
  await page.click('[data-pgrupo="jugar"]')
  await page.waitForTimeout(800)
  check('  …Jugar abre sus torneos, con tres cifras arriba', /torneos?/.test(await texto(page, '#misTorneos .perfil-tres-cifras')) && /mejor puesto/.test(await texto(page, '#misTorneos .perfil-tres-cifras')), await texto(page, '#misTorneos .perfil-tres-cifras'))
  if (OUT) await page.screenshot({ path: `${OUT}/1270-perfil-pc.png` })
  await ctx.close()
}

console.log('── 2. Tu perfil en el móvil ──')
{
  const { ctx, page, errores } = await abrir('/perfil.html', true)
  check('sin errores', errores.length === 0, errores.join(' | '))
  // 1555: quién es con sus cifras y las pestañas justo debajo; desde la 1560,
  // la tarjeta de cambios es una banda del Resumen, ANTES de la vitrina.
  const orden = await page.evaluate(() => ['#profileHero', '#profileTabs', '#perfilTrueque', '#ptab-vitrina'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top)))
  check('en una columna: quién es, las pestañas, la banda de cambios y la vitrina', orden.every((y, i) => i === 0 || y > orden[i - 1]), orden.join(' < '))
  check('  …sin desbordar de lado', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  // 1562: sin fila de cifras en la cabecera.
  // 
  if (OUT) await page.screenshot({ path: `${OUT}/1270-perfil-movil.png` })
  await ctx.close()
}

console.log('── 3. El perfil de otra persona ──')
{
  const { ctx, page, errores } = await abrir('/usuario/Misty', false)
  check('sin errores', errores.length === 0, errores.join(' | '))
  // 1562: sin Resumen; su último torneo está en Jugar.
  check('1273: Seguir, Mensaje y Proponer arriba; la tarjeta de cambios sin su Proponer', (await page.locator('#btnProponerCambio').isVisible()) && !(await page.locator('#perfilTrueque [data-pt-proponer]').isVisible().catch(() => false)))
  check('el logro destacado ya no va en la cabecera', (await page.locator('#heroInfo .perfil-logro-chapa').count()) === 0)
  await page.click('#profileTabs [data-pgrupo="aprender"]')
  await page.waitForTimeout(400)
  check('  …va arriba de Logros, en grande, si lo tiene', (await page.locator('#logroDestacado').isHidden()) || /Su logro destacado/.test(await texto(page, '#logroDestacado')))
  // 1555: en el perfil de otra persona, una pestaña vacía no sale.
  if (await page.locator('#profileTabs [data-ptab="guides"]').isVisible()) {
    await page.click('#profileTabs [data-pgrupo="aprender"]')
    await page.waitForTimeout(400)
    check('sus guías, en portadas', (await page.locator('#publishedGuides .guia-tarjeta').count()) > 0)
  } else check('sin guías, su pestaña no sale (1555)', (await page.locator('#publishedGuides .guia-tarjeta').count()) === 0)
  check('los títulos que repetían la pestaña, solo para el lector', await page.$eval('#ptab-torneos .section-title', (h) => h.classList.contains('sr-only')))
  await ctx.close()
}

console.log('── 4. Lo de fuera ──')
{
  const sql = readFileSync(`${RAIZ}/js/perfil-trueque.js`, 'utf8')
  check('la tarjeta usa la reputación de siempre (reputacionDe, nivelDe, textoDeConfianza)', /reputacionDe/.test(sql) && /nivelDe/.test(sql) && /textoDeConfianza/.test(sql))
  check('ponerSello y ponerChapa ya no existen', !/export async function ponerSello/.test(readFileSync(`${RAIZ}/js/cambios-hechos.js`, 'utf8')) && !/function ponerChapa/.test(readFileSync(`${RAIZ}/js/perfil-cambios.js`, 'utf8')))
}

await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
