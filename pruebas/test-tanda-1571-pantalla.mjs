// Tanda 1571 — Mis partidas: el segundo campo ya no borra el primero.
// RySTCGs en el foro: «o escoges el mazo en la primera opción que ya te pone
// los 2 pokemon o si escoges algo de la segunda opción te quita completamente
// la primera». Desde la 1461 un arquetipo es el mazo entero, y uno que se llama
// como una especie («Dragapult») ocupa su sitio en el buscador: elegirlo y
// luego algo en el segundo campo vaciaba el primero, y ya no se podía apuntar
// «Dragapult + Blaziken». Ahora:
//   · Pokémon al lado de un mazo → el mazo se queda en su Pokémon principal.
//   · Mazo en el segundo campo → pasa al primero y el segundo se vacía.
//   · Dos Pokémon que son un mazo del catálogo se guardan como ese mazo.
//   · Uno que no lo es se guarda como siempre (d:…).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

const PNG_1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const ARQUETIPOS = [
  { id: 'dragapult-dusknoir', nombre: 'Dragapult Dusknoir', iconos: [{ set: 'TWM', numero: '130', nombre: 'Dragapult ex' }, { set: 'PRE', numero: '37', nombre: 'Dusknoir' }], requiere: [], activo: true },
  { id: 'dragapult', nombre: 'Dragapult', iconos: [{ set: 'TWM', numero: '130', nombre: 'Dragapult ex' }], requiere: [], activo: true },
  { id: 'gardevoir', nombre: 'Gardevoir', iconos: [{ set: 'SVI', numero: '86', nombre: 'Gardevoir ex' }], requiere: [], activo: true },
]

const browser = await chromium.launch()
async function abrir() {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1100, height: 900 } })
  await ctx.route(/r2\.limitlesstcg\.net|cdn\.jsdelivr\.net/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG_1x1 }))
  await ctx.addInitScript((a) => { window.__FAKE_SESSION__ = 'user-1'; window.__FAKE_ARQUETIPOS__ = a }, ARQUETIPOS)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  await page.goto(`${BASE}/mis-partidas`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2400)
  await page.click('[data-vista="sueltas"]')
  await page.waitForTimeout(250)
  await page.click('#btnApuntarPartida')
  await page.waitForTimeout(200)
  return { ctx, page, errores }
}
async function elegir(page, caja, texto, nombre) {
  await page.fill(`#${caja} input`, texto)
  await page.waitForTimeout(400)
  await page.locator(`#${caja} .selector-mazo-opcion`, { hasText: nombre }).first().click()
  await page.waitForTimeout(150)
}
const texto = (page, caja) => page.locator(`#${caja} input`).inputValue()
async function guardar(page) {
  await page.click('#partidaJuegos [data-r="W"]')
  await page.click('#btnGuardarPartida')
  await page.waitForTimeout(1200)
  return page.evaluate(() => (window.__TABLAS__.match_log || []).at(-1))
}

console.log('── 0. Lo puro (en el navegador) ──')
{
  const ctx = await browser.newContext({ serviceWorkers: 'block' })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/mis-partidas`, { waitUntil: 'domcontentloaded' })
  const r = await page.evaluate(async (A) => {
    const { especieDeArquetipo, arquetipoDePareja, baseDeCarta } = await import('/js/torneos/selector-mazo.js')
    return {
      bases: [baseDeCarta('Dragapult ex'), baseDeCarta('Arceus VSTAR'), baseDeCarta('Dusknoir')],
      esp: especieDeArquetipo(A[0]),
      par: arquetipoDePareja(['Dusknoir', 'Dragapult'], A)?.id || null,
      nada: arquetipoDePareja(['Dragapult', 'Blaziken'], A),
      solo: arquetipoDePareja(['Dragapult'], A)?.id || null,
      apagado: arquetipoDePareja(['Gardevoir'], [{ ...A[2], activo: false }]),
    }
  }, ARQUETIPOS)
  check('la base de una carta quita «ex», «V», «VSTAR»…', r.bases.join() === 'Dragapult,Arceus,Dusknoir', r.bases.join())
  check('el Pokémon principal de «Dragapult Dusknoir» es Dragapult, suelto', r.esp?.tipo === 'pokemon' && r.esp.nombre === 'Dragapult' && r.esp.valor === 'd:dragapult', JSON.stringify(r.esp))
  check('Dragapult + Dusknoir es el mazo del catálogo (en cualquier orden)', r.par === 'dragapult-dusknoir')
  check('Dragapult + Blaziken no es ninguno', r.nada === null)
  check('Dragapult solo es el «Dragapult» del catálogo', r.solo === 'dragapult')
  check('un apagado no cuenta', r.apagado === null)
  await ctx.close()
}

console.log('── 1. El caso del foro: «Dragapult» y luego otro Pokémon ──')
{
  const { ctx, page, errores } = await abrir()
  await elegir(page, 'selMio1', 'gardevoir', 'Gardevoir')
  await elegir(page, 'selRival1', 'dragapult', 'Dragapult')
  await elegir(page, 'selRival2', 'blaziken', 'Blaziken')
  check('el primero sigue siendo Dragapult y el segundo Blaziken', (await texto(page, 'selRival1')) === 'Dragapult' && (await texto(page, 'selRival2')) === 'Blaziken')
  const f = await guardar(page)
  check('  …y se guarda «Dragapult Blaziken», como antes de la 1461', f?.rival_mazo === 'd:dragapult blaziken' && f?.rival_mazo_nombre === 'Dragapult Blaziken', JSON.stringify(f))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 2. Mazo de dos y luego otro Pokémon ──')
{
  const { ctx, page, errores } = await abrir()
  await elegir(page, 'selRival1', 'dragapult d', 'Dragapult Dusknoir')
  await elegir(page, 'selRival2', 'pidgeot', 'Pidgeot')
  check('el mazo se queda en su Pokémon principal y se suma el segundo', (await texto(page, 'selRival1')) === 'Dragapult' && (await texto(page, 'selRival2')) === 'Pidgeot')
  check('  …sin el segundo sprite del mazo', await page.locator('#selRival1 .selector-mazo-sprite2').evaluate((e) => e.classList.contains('hidden')))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. Un mazo en el segundo campo pasa al primero ──')
{
  const { ctx, page, errores } = await abrir()
  await elegir(page, 'selRival1', 'charizard', 'Charizard')
  await elegir(page, 'selRival2', 'dragapult d', 'Dragapult Dusknoir')
  check('el mazo va al primero y el segundo queda libre', (await texto(page, 'selRival1')) === 'Dragapult Dusknoir' && (await texto(page, 'selRival2')) === '')
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 4. Dos Pokémon que son un mazo del catálogo se guardan como él ──')
{
  const { ctx, page, errores } = await abrir()
  await elegir(page, 'selMio1', 'gardevoir', 'Gardevoir')
  await elegir(page, 'selRival1', 'dragapult d', 'Dragapult Dusknoir')
  await elegir(page, 'selRival2', 'dusknoir', 'Dusknoir')
  check('Dragapult (del mazo) + Dusknoir', (await texto(page, 'selRival1')) === 'Dragapult' && (await texto(page, 'selRival2')) === 'Dusknoir')
  const f = await guardar(page)
  check('  …se guarda como «Dragapult Dusknoir» del catálogo', f?.rival_mazo === 'a:dragapult-dusknoir' && f?.rival_mazo_nombre === 'Dragapult Dusknoir', JSON.stringify(f))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await browser.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
