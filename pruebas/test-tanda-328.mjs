// Tanda 328 — mismo nombre no es la misma carta.
//
// PINGU, con dos capturas: en la ficha de Primeape salían trece
// «otras versiones» que no eran versiones de nada —otros Primeapes, de
// otros sets, con otros ataques—, y en la lista de su mazo un Mew ex de
// 30th Celebration salía marcado en ROJO como fuera de reglamento.
//
// Las dos cosas son el mismo fallo: comparar por NOMBRE y tratar el
// resultado como si fuera la carta. Lo primero enseña datos falsos; lo
// segundo acusa a alguien de llevar una carta prohibida en un torneo,
// que es bastante peor.
//
// Y por debajo, la lección de la 319 otra vez: «no sé qué carta es»
// convertido en una afirmación.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { readFileSync } from 'node:fs'
import { esLaMismaCarta, huellaDeCarta, idiomaDeFicha } from '/home/user/pingu/js/carta-nucleo.js'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 220) : ''}`)
}
const RAIZ = '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const limpio = (t) => String(t || '').replace(/\s+/g, ' ').trim()
const browser = await chromium.launch()

const PRIMEAPE = {
  id: 'pbl-43', set_id: 'pbl', market: 'WEST', local_id: '43', name: 'Primeape',
  image_path: 'sv/pbl/43', category: 'Pokemon', stage: 'Stage1', evolve_from: 'Mankey',
  hp: 110, types: ['Fighting'], rarity: 'Uncommon', regulation_mark: 'J', retreat: 2,
  detalle_at: 'x', weaknesses: [{ type: 'Psychic', value: '×2' }], resistances: [],
  attacks: [{ name: 'Corkscrew Punch', cost: ['Colorless', 'Colorless'], damage: '50' }],
}

// ═════════════════════════════════════════════════════════════════════
console.log('\n── 1. La huella: qué es «la misma carta» ──')
{
  // Una reimpresión comparte el TEXTO DE REGLAS. Cambia el dibujo, el
  // set y el número; no cambian la vida, la fase ni los ataques.
  const reimpresa = { ...PRIMEAPE, id: 'otro-9', set_id: 'otro', local_id: '9', rarity: 'Rare' }
  check('una reimpresión es la misma carta', esLaMismaCarta(PRIMEAPE, reimpresa))

  // Y esto es lo que salía mal: otro Primeape cualquiera.
  const otroPrimeape = {
    ...PRIMEAPE, id: 'jungle-43', hp: 70,
    attacks: [{ name: 'Tantrum', cost: ['Fighting'], damage: '50' }],
  }
  check('otro Primeape NO lo es', !esLaMismaCarta(PRIMEAPE, otroPrimeape))
  // Los casos de al lado, que es donde se cuela una comparación floja.
  check('…ni uno con la misma vida y otro ataque',
    !esLaMismaCarta(PRIMEAPE, { ...PRIMEAPE, attacks: [{ name: 'Low Kick', cost: ['Colorless', 'Colorless'], damage: '50' }] }))
  check('…ni uno con el mismo ataque y otro daño',
    !esLaMismaCarta(PRIMEAPE, { ...PRIMEAPE, attacks: [{ name: 'Corkscrew Punch', cost: ['Colorless', 'Colorless'], damage: '60' }] }))
  check('…ni uno con el mismo ataque y otro coste',
    !esLaMismaCarta(PRIMEAPE, { ...PRIMEAPE, attacks: [{ name: 'Corkscrew Punch', cost: ['Fighting'], damage: '50' }] }))

  // El efecto NO entra en la huella a propósito: se reescribe entre
  // erratas y entre idiomas, y dos impresiones de la misma carta pueden
  // traerlo distinto. Si entrara, una reimpresión dejaría de reconocerse.
  // Y los casos que aíslan cada campo por separado. Con un ejemplo que
  // cambia varios a la vez, quitar uno de la huella no se nota: el
  // rigor lo cazó y tenía razón.
  check('…ni uno que solo cambia los PS',
    !esLaMismaCarta(PRIMEAPE, { ...PRIMEAPE, hp: 90 }))
  check('…ni uno que solo cambia de fase',
    !esLaMismaCarta(PRIMEAPE, { ...PRIMEAPE, stage: 'Basic' }))
  check('…ni uno que solo cambia de tipo',
    !esLaMismaCarta(PRIMEAPE, { ...PRIMEAPE, types: ['Darkness'] }))

  // El ORDEN de los ataques no puede contar: la misma carta dejaría de
  // reconocerse solo porque la API los devuelva al revés.
  const DOS = { ...PRIMEAPE, attacks: [
    { name: 'Corkscrew Punch', cost: ['Colorless', 'Colorless'], damage: '50' },
    { name: 'Rage', cost: ['Fighting'], damage: '20' },
  ] }
  const DOS_AL_REVES = { ...DOS, attacks: [...DOS.attacks].reverse() }
  check('el orden de los ataques da igual', esLaMismaCarta(DOS, DOS_AL_REVES))
  check('…pero cambiar uno de los dos, no', !esLaMismaCarta(DOS, {
    ...DOS, attacks: [DOS.attacks[0], { name: 'Rage', cost: ['Fighting'], damage: '30' }],
  }))

  check('el texto del efecto no rompe la huella',
    esLaMismaCarta(PRIMEAPE, { ...PRIMEAPE, attacks: [{ ...PRIMEAPE.attacks[0], effect: 'Otra redacción.' }] }))

  // Sin ataques no hay huella, y sin huella no se afirma nada: si no,
  // dos cartas sin engordar se parecerían entre ellas.
  check('una carta sin engordar no tiene huella', huellaDeCarta({ category: 'Pokemon', name: 'Primeape' }) === null)
  check('dos sin engordar no son «la misma»',
    !esLaMismaCarta({ category: 'Pokemon', name: 'X' }, { category: 'Pokemon', name: 'X' }))
  check('un Entrenador tampoco tiene huella', huellaDeCarta({ category: 'Trainer', name: 'Iono' }) === null)

  // ── Y LA HUELLA CRUZANDO IDIOMAS (tanda 333) ──
  //
  // Esto se me escapó entero al juntar la 328 con la 330. La huella
  // compara los NOMBRES de los ataques, y desde que el catálogo se
  // engorda en español conviven fichas en los dos idiomas: «Hackeo
  // Genoma» no casa jamás con «Genome Hacking» aunque sean el mismo
  // ataque. Con el catálogo entero por reengordar, casi todas las
  // parejas iban a cruzar idioma — así que la sección salía vacía y
  // parecía que el arreglo de la 328 no funcionaba. Lo encontró la
  // sesión de IBAI.
  const ES = { ...PRIMEAPE, detalle_lang: 'es',
    attacks: [{ name: 'Puñetazo Sacacorchos', cost: ['Colorless', 'Colorless'], damage: '50' }] }
  const EN = { ...PRIMEAPE, detalle_lang: 'en' }
  check('la misma carta en español y en inglés SÍ es la misma', esLaMismaCarta(ES, EN))

  // Pero sin pasarse: entre idiomas distintos la huella se queda con lo
  // que no se traduce, y eso tiene que seguir distinguiendo cartas.
  check('…pero dos cartas distintas siguen sin serlo, aunque crucen idioma',
    !esLaMismaCarta(ES, { ...EN, hp: 70 }))
  check('…ni con otro coste', !esLaMismaCarta(ES, { ...EN, attacks: [{ name: 'Rage', cost: ['Fighting'], damage: '50' }] }))
  check('…ni con otro daño', !esLaMismaCarta(ES, { ...EN, attacks: [{ name: 'Rage', cost: ['Colorless', 'Colorless'], damage: '90' }] }))
  // Y el nombre de la CARTA sigue contando siempre: Pokémon no traduce
  // los nombres de especie, así que no perderlo es gratis.
  check('…ni si son especies distintas', !esLaMismaCarta(ES, { ...EN, name: 'Mankey' }))

  // Dentro de un mismo idioma, la huella sigue siendo la fina: si no,
  // dos cartas que solo se diferencian en el NOMBRE del ataque —mismo
  // coste, mismo daño— pasarían por la misma.
  const MISMO_COSTE_OTRO_ATAQUE = { ...EN,
    attacks: [{ name: 'Rage', cost: ['Colorless', 'Colorless'], damage: '50' }] }
  check('en el mismo idioma, el nombre del ataque sigue contando',
    !esLaMismaCarta(EN, MISMO_COSTE_OTRO_ATAQUE))
  check('…y cruzando idioma, esas dos ya no se pueden distinguir (es el precio)',
    esLaMismaCarta(ES, MISMO_COSTE_OTRO_ATAQUE))

  // Una ficha de antes de la 330 no lleva idioma: es inglés.
  check('sin `detalle_lang` se cuenta como inglés', idiomaDeFicha({}) === 'en')
  check('…y con él, lo que diga', idiomaDeFicha({ detalle_lang: 'es' }) === 'es')
}

// ═════════════════════════════════════════════════════════════════════
console.log('\n── 2. «Otras versiones», en la página ──')
{
  const page = await browser.newPage({ viewport: { width: 1150, height: 1100 } })
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.addInitScript((pr) => {
    window.__FAKE_SETS__ = [
      { id: 'pbl', name: 'Pitch Black', market: 'WEST', serie_id: 'mega', release_date: '2026-07-17', card_count_official: 84 },
      { id: 'jungle', name: 'Jungle', market: 'WEST', serie_id: 'base', release_date: '1999-06-16' },
      // Sin serie, como está de verdad en la base: es lo que hacía que
      // el filtro no la echara.
      { id: 'A1a', name: 'Mythical Island', market: 'WEST', serie_id: null, release_date: '2024-12-17' },
      { id: 'pbl2', name: 'Pitch Black promo', market: 'WEST', serie_id: 'mega', release_date: '2026-07-20' },
    ]
    window.__FAKE_CARTAS__ = [
      pr,
      { ...pr, id: 'pbl2-9', set_id: 'pbl2', local_id: '9', image_path: 'sv/pbl2/9' },
      { ...pr, id: 'jungle-43', set_id: 'jungle', local_id: '43', hp: 70,
        attacks: [{ name: 'Tantrum', cost: ['Fighting'], damage: '50' }], image_path: 'base/jungle/43' },
      { ...pr, id: 'A1a-142', set_id: 'A1a', local_id: '142', image_path: 'tcgp/A1a/142' },
    ]
  }, PRIMEAPE)
  await page.goto(`${BASE}/carta/primeape-pbl-43`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  check('sin errores', errores.length === 0, errores.join(' | '))

  const versiones = (await page.locator('.carta-version').allTextContents()).map(limpio)
  check('sale la reimpresión de verdad', versiones.some((t) => t.includes('Pitch Black promo')), versiones.join(' | '))
  check('NO sale el otro Primeape', !versiones.some((t) => t.includes('Jungle')), versiones.join(' | '))
  // Pokémon TCG Pocket es otro juego, y aquí se colaba por el nombre.
  check('NO sale la de Pocket', !versiones.some((t) => t.includes('Mythical Island')), versiones.join(' | '))
  check('y solo sale esa', versiones.length === 1, versiones.join(' | '))
  await page.close()

  // Y una carta sin engordar: la sección entera no sale. Antes habría
  // enseñado todas sus homónimas.
  const p2 = await browser.newPage()
  await p2.addInitScript((pr) => {
    window.__FAKE_SETS__ = [{ id: 'pbl', name: 'Pitch Black', market: 'WEST', serie_id: 'mega' }]
    window.__FAKE_CARTAS__ = [
      { id: pr.id, set_id: 'pbl', market: 'WEST', local_id: '43', name: 'Primeape', image_path: 'sv/pbl/43' },
      { id: 'jungle-43', set_id: 'pbl', market: 'WEST', local_id: '99', name: 'Primeape', image_path: 'base/jungle/43' },
    ]
  }, PRIMEAPE)
  await p2.goto(`${BASE}/carta/primeape-pbl-43`, { waitUntil: 'domcontentloaded' })
  await p2.waitForTimeout(2000)
  check('sin datos, no se afirma que haya versiones',
    ((await p2.locator('#cartaVersiones').getAttribute('class')) || '').includes('hidden'))
  await p2.close()
}

// ═════════════════════════════════════════════════════════════════════
console.log('\n── 2 bis. La debilidad se dibuja, no se escribe ──')
{
  // «Pone debilidad fuego x2, pero debería salir el icono del tipo, ¿no?»
  // (PINGU). En la carta de verdad es un símbolo, no la palabra.
  const page = await browser.newPage({ viewport: { width: 1150, height: 1000 } })
  await page.addInitScript((pr) => {
    window.__FAKE_SETS__ = [{ id: 'pbl', name: 'Pitch Black', market: 'WEST', serie_id: 'mega' }]
    window.__FAKE_CARTAS__ = [pr]
  }, PRIMEAPE)
  await page.goto(`${BASE}/carta/primeape-pbl-43`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)

  const punto = page.locator('.carta-combate div').first().locator('.carta-energia')
  check('la debilidad lleva su icono', (await punto.count()) === 1,
    limpio(await page.locator('.carta-combate div').first().textContent()))
  check('…del tipo que toca', (await punto.getAttribute('data-tipo')) === 'Psychic')
  // Y el nombre no se pierde: quien no ve el color lo oye.
  check('…con su nombre traducido para quien no ve el color',
    (await punto.getAttribute('aria-label')) === 'Psíquico',
    await punto.getAttribute('aria-label'))
  check('…y también en el title', (await punto.getAttribute('title')) === 'Psíquico')
  check('el multiplicador sigue escrito',
    limpio(await page.locator('.carta-combate div').first().textContent()).includes('×2'))
  // La retirada, en puntos incoloros: tantos como cuesta.
  const retirada = page.locator('.carta-combate div').nth(2).locator('.carta-energia')
  check('la retirada son 2 puntos, como su coste', (await retirada.count()) === 2)
  check('…y son incoloros', (await retirada.first().getAttribute('aria-label')) === 'Incolora')
  await page.close()
}

// ═════════════════════════════════════════════════════════════════════
console.log('\n── 3. Una carta sin identificar NO se acusa ──')
{
  // El fallo de PINGU, y el peor de los dos. La lista trae un set que no
  // está en nuestro catálogo, así que la carta se busca por nombre y sale
  // una gemela vieja… cuya marca de regulación se usaba para marcarla en
  // ROJO como fuera de reglamento. Se acusaba a una carta basándose en
  // OTRA carta.
  const page = await browser.newPage({ viewport: { width: 1150, height: 900 } })
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.addInitScript(() => {
    window.__FAKE_SETS__ = [
      // El set viejo SÍ está, con su código. El nuevo (30C) NO — que es
      // justo lo que pasa cuando el catálogo lleva semanas sin
      // reimportarse.
      { id: 'sv3', name: 'Obsidian Flames', market: 'WEST', serie_id: 'sv', tcg_online_code: 'OBF' },
    ]
    window.__FAKE_CARTAS__ = [
      { id: 'sv3-151', set_id: 'sv3', market: 'WEST', local_id: '151', name: 'Mew ex',
        image_path: 'sv/sv3/151', name_search: 'mew ex', regulation_mark: 'G' },
    ]
    window.__FAKE_AJUSTES__ = [{ key: 'marcas_legales', value: { marcas: ['H', 'I', 'J'] } }]
  })
  await page.goto(`${BASE}/carta.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)

  const r = await page.evaluate(async () => {
    const { pintarDecklistVisual } = await import('/js/torneos/cartas-decklist.js')
    const caja = document.createElement('div')
    document.body.appendChild(caja)
    await pintarDecklistVisual(caja, {
      // La línea dice 30C, que no conocemos.
      pokemon: [{ quantity: 1, name: 'Mew ex', set: '30C', number: '25' }],
      trainer: [], energy: [],
    })
    const aviso = caja.querySelector('[data-reglamento]')
    return {
      ilegales: caja.querySelectorAll('.torneo-carta-ilegal').length,
      marcas: caja.querySelectorAll('.torneo-carta-marca').length,
      aviso: (aviso && !aviso.classList.contains('hidden') && aviso.textContent) || '',
    }
  })
  check('sin errores', errores.length === 0, errores.join(' | '))
  check('la carta NO se marca en rojo', r.ilegales === 0, `${r.ilegales} marcadas`)
  check('…ni se le cuelga una marca de regulación que no es suya', r.marcas === 0)
  check('pero tampoco se calla: dice que no la ha identificado',
    /no he podido identificar/i.test(r.aviso), r.aviso || '(sin aviso)')
  check('…y dice POR QUÉ, que es lo accionable',
    /catálogo/i.test(r.aviso), r.aviso)
  check('…sin llamarla fuera de reglamento', !/fuera del reglamento/i.test(r.aviso), r.aviso)

  // El caso de al lado, que es donde se cuela un «exacta = true» de más:
  // el SET sí está en el catálogo, pero ese número no. Un dedazo en la
  // lista, o una carta que no se importó. Tampoco se ha identificado
  // nada, así que tampoco se puede acusar.
  const r15 = await page.evaluate(async () => {
    const { pintarDecklistVisual } = await import('/js/torneos/cartas-decklist.js')
    const caja = document.createElement('div')
    document.body.appendChild(caja)
    await pintarDecklistVisual(caja, {
      // OBF sí lo conocemos; el número 999 no existe.
      pokemon: [{ quantity: 1, name: 'Mew ex', set: 'OBF', number: '999' }],
      trainer: [], energy: [],
    })
    const aviso = caja.querySelector('[data-reglamento]')
    return {
      ilegales: caja.querySelectorAll('.torneo-carta-ilegal').length,
      aviso: (aviso && !aviso.classList.contains('hidden') && aviso.textContent) || '',
    }
  })
  check('un set conocido con un número que no existe tampoco se acusa',
    r15.ilegales === 0, `${r15.ilegales} marcadas`)
  check('…y se cuenta como no identificada', /no he podido identificar/i.test(r15.aviso),
    r15.aviso || '(sin aviso)')

  // Y el contrario, para que el arreglo no apague el comprobador: una
  // carta que SÍ identificamos y que sí está fuera, se marca.
  const r2 = await page.evaluate(async () => {
    const { pintarDecklistVisual } = await import('/js/torneos/cartas-decklist.js')
    const caja = document.createElement('div')
    document.body.appendChild(caja)
    await pintarDecklistVisual(caja, {
      // Esta lleva su set de verdad, el que sí conocemos.
      pokemon: [{ quantity: 1, name: 'Mew ex', set: 'OBF', number: '151' }],
      trainer: [], energy: [],
    })
    const aviso = caja.querySelector('[data-reglamento]')
    return {
      ilegales: caja.querySelectorAll('.torneo-carta-ilegal').length,
      aviso: (aviso && !aviso.classList.contains('hidden') && aviso.textContent) || '',
    }
  })
  check('la que sí identificamos y está fuera, se marca', r2.ilegales === 1, `${r2.ilegales} marcadas`)
  check('…y el aviso lo dice', /fuera del reglamento/i.test(r2.aviso), r2.aviso || '(sin aviso)')
  await page.close()
}

// ═════════════════════════════════════════════════════════════════════
console.log('\n── 4. La marca de una gemela no sale del resolutor ──')
{
  // El cinturón, por si alguien vuelve a usar la carta resuelta para
  // otra cosa: cuando no es exacta, la marca viaja a null. Así no se
  // puede juzgar aunque se quiera.
  //
  // Desde la tanda 413 el resolutor vive en js/lista-canonica.js (lo usa
  // también la imagen exportada) y el comprobador sigue en la rejilla:
  // se leen los dos, y el `?.` vale igual que el punto.
  const fuente = ['js/torneos/cartas-decklist.js', 'js/lista-canonica.js'].map((f) => readFileSync(`${RAIZ}/${f}`, 'utf8')).join('\n')
  // Desde la 1532 lo que lo contaba en un comentario vive en SCHEMA: se mira el código que lo devuelve.
  check('el resolutor dice si el hallazgo es exacto', /\{ \.\.\.carta, exacta,/.test(fuente) || /exacta:? *(true|false|exacta)/.test(fuente))
  check('…y borra la marca cuando no lo es',
    /regulation_mark: exacta \? carta\.regulation_mark : null/.test(fuente))
  check('…y el comprobador lo mira antes que nada',
    /if \(\s*carta\??\.exacta &&/.test(fuente), 'el comprobador no exige que la carta sea la que es')
}

console.log(fails === 0 ? '\n✅ TODO BIEN' : `\n❌ ${fails} fallan`)
await browser.close()
process.exit(fails === 0 ? 0 : 1)
