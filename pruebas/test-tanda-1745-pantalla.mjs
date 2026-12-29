// Tanda 1745 — Los álbumes de una tienda en el navegador (PC y móvil), con una base de mentira que guarda los huecos:
// la estantería, crear, meter varias y en un hueco, arrastrar, mover, ordenar, editar, el QR, el límite del plan,
// «Sácala del álbum» al vender y lo que ve quien lo hojea. Con FOTOS=carpeta deja capturas con las cartas de verdad.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
const FOTOS = process.env.FOTOS
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }

console.log('── Las cuentas ──')
const P = await import(`${REPO}/js/tienda-albumes-puro.js`)
check('el sitio de un hueco se dice como delante del álbum', P.textoDeLugar(0, '3x3') === 'Página 1 · fila 1, hueco 1' && P.textoDeLugar(13, '3x3') === 'Página 2 · fila 2, hueco 2' && P.textoDeLugar(5, '3x4') === 'Página 1 · fila 2, hueco 2')
check('por número va por colección y número, no por texto', P.ordenarPara([{ set_id: 'a', numero: '10' }, { set_id: 'a', numero: '9' }, { set_id: 'a', numero: 'TG2' }], 'numero').map((x) => x.numero).join() === 'TG2,9,10')
check('la vendida dice cuándo y a cuánto', P.textoDeVendida({ el: new Date().toISOString(), precio: 64 }, (n) => `${n} €`) === 'hoy, 64 €' && P.textoDeVendida(null, String) === 'Ya no te quedan')
check('gratis, un álbum', P.ALBUMES_GRATIS === 1)

const TIENDA = { id: 'tienda-1', username: 'ryu', display_name: 'RyuCards', tipo: 'tienda', avatar_url: null }
const CARTAS = [['144', 'Leafeon ex'], ['146', 'Flareon ex'], ['149', 'Vaporeon ex'], ['150', 'Glaceon ex'], ['153', 'Jolteon ex'], ['155', 'Espeon ex'], ['156', 'Sylveon ex'], ['161', 'Umbreon ex'], ['74', 'Eevee'], ['1', 'Exeggcute'], ['3', 'Snivy'], ['7', 'Hoppip']]
  .map(([n, name]) => ({ id: `sv08.5-${n.padStart(3, '0')}`, set_id: 'sv08.5', market: 'WEST', local_id: n.padStart(3, '0'), name, image_path: `sv/sv08.5/${n.padStart(3, '0')}`, rarity_en: 'Special illustration rare' }))
const STOCK = CARTAS.map((c, i) => ({ id: `s${i + 1}`, card_id: c.id, market: 'WEST', product_id: null, idioma: i % 3 ? 'en' : 'es', estado: 'NM', variante: 'normal', gradeo: i === 7 ? 'PSA 10' : null, unidades: i === 8 ? 3 : 1, precio: [69, 75, 82, 88, 64, 140, 219, 1150, 4.5, 1, 2, 3][i], nombre: c.name, numero: c.local_id, set_id: 'sv08.5', ubicacion: i > 8 ? 'Carpeta A' : null, visible: true, por_poner: false, reservadas: 0 }))
const SETS = [{ id: 'sv08.5', name: 'Prismatic Evolutions', market: 'WEST', tcg_online_code: 'PRE' }]
const ALBUMES = [{ id: 'al1', nombre: 'Eeveelutions', rejilla: '3x3', paginas: 2, tapa: 'azul', portada: null, visible: true, huecos: { 0: 's1', 1: 's2', 2: 's3', 3: 's4', 5: 's6', 6: 's7', 9: 's9' } }]

const b = await chromium.launch()
async function abrir(ruta, { movil = false, tienda = true, albumes = ALBUMES, plan = 'tienda_mas', sinMig = false, claro = false } = {}) {
  const ctx = await b.newContext({ viewport: movil ? { width: 390, height: 844 } : { width: 1360, height: 900 }, ...(movil ? { isMobile: true, hasTouch: true } : {}), deviceScaleFactor: FOTOS ? 2 : 1, colorScheme: claro ? 'light' : 'dark', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = d.tienda ? 'tienda-1' : null
    if (d.tienda) { window.__FAKE_PERFIL__ = d.TIENDA; localStorage.setItem('pd-tienda', '{"u":"ryu","id":"tienda-1"}') }
    localStorage.setItem('pokedoc-theme', d.claro ? 'light' : 'dark')
    window.__FAKE_PERFILES__ = [d.TIENDA]
    window.__FAKE_FILAS__ = { tiendas: [{ user_id: 'tienda-1', precio_visible: true }], tienda_stock: d.STOCK, tienda_albumes: [], tienda_album_huecos: [] }
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_SETS__ = d.SETS
    const S = window.__TIENDA__ = { stock: structuredClone(d.STOCK), albumes: structuredClone(d.albumes), vendidas: {} }
    const linea = (id) => S.stock.find((x) => x.id === id)
    const donde = (id) => { for (const a of S.albumes) for (const [p, s] of Object.entries(a.huecos)) if (s === id) return { a, p: Number(p) }; return null }
    const por = (a) => ({ '2x2': 4, '3x3': 9, '3x4': 12, '4x4': 16 })[a.rejilla]
    const hueco = ([p, id]) => ({ posicion: Number(p), ...linea(id), vendida: linea(id).unidades ? null : S.vendidas[id] || null })
    const ficha = (a) => ({ id: a.id, nombre: a.nombre, rejilla: a.rejilla, paginas: a.paginas, tapa: a.tapa, portada: a.portada, visible: a.visible })
    const R = {
      tienda_mi_plan: { plan: d.plan },
      tienda_albumes_lista: () => ({ albumes: S.albumes.map((a) => { const v = Object.values(a.huecos).map(linea).filter((x) => x.unidades); return { ...ficha(a), cartas: v.length, valor: v.reduce((s, x) => s + x.precio * x.unidades, 0), muestra: v.slice(0, 4) } }), sueltas: 3, sitios: S.stock.some((x) => x.ubicacion && !donde(x.id)) ? [{ sitio: 'Carpeta A', cartas: 3 }] : [] }),
      tienda_album_abrir: (x) => { const a = S.albumes.find((y) => y.id === x.p_album); return a ? { ...ficha(a), huecos: Object.entries(a.huecos).map(hueco) } : null },
      tienda_album_candidatas: (x) => { const f = S.stock.filter((s) => s.unidades && (x.p_todas || !donde(s.id)) && (!x.p_q || `${s.nombre} ${s.ubicacion || ''}`.toLowerCase().includes(x.p_q.toLowerCase()))).map((s) => ({ ...s, album: donde(s.id)?.a.nombre || null })); return { total: f.length, filas: f } },
      tienda_album_meter: (x) => {
        const a = S.albumes.find((y) => y.id === x.p_album)
        for (const id of x.p_stock) { const s = donde(id); if (s) delete s.a.huecos[s.p] }
        let p = x.p_pagina_nueva ? Math.ceil((Math.max(-1, ...Object.keys(a.huecos).map(Number)) + 1) / por(a)) * por(a) : 0
        const puestas = x.p_stock.map((id, i) => { if (x.p_posiciones) p = x.p_posiciones[i]; else while (a.huecos[p] && linea(a.huecos[p]).unidades) p++; a.huecos[p] = id; return p++ })
        a.paginas = Math.max(a.paginas, Math.floor(Math.max(...puestas) / por(a)) + 1)
        return { metidas: puestas.length, primera: Math.min(...puestas), paginas: a.paginas }
      },
      tienda_album_mover: (x) => { const h = S.albumes.find((y) => y.id === x.p_album).huecos; const [de, al] = [h[x.p_de], h[x.p_a]]; delete h[x.p_de]; h[x.p_a] = de; if (al) h[x.p_de] = al; return true },
      tienda_album_sitios: (x) => x.p_stock.map((id) => ({ id, s: donde(id) })).filter((y) => y.s).map(({ id, s }) => ({ stock_id: id, album_id: s.a.id, album: s.a.nombre, tapa: s.a.tapa, rejilla: s.a.rejilla, posicion: s.p, quedan: linea(id).unidades, ...(({ card_id, market, nombre, numero, idioma }) => ({ card_id, market, nombre, numero, idioma }))(linea(id)) })),
      tienda_albumes_publicos: () => S.albumes.filter((a) => a.visible).map((a) => ({ id: a.id, nombre: a.nombre, tapa: a.tapa, rejilla: a.rejilla, cartas: Object.keys(a.huecos).length, muestra: Object.values(a.huecos).map(linea) })),
      tienda_album_ver: (x) => { const a = S.albumes.find((y) => y.id === x.p_album); return a ? { ...ficha(a), tienda_id: 'tienda-1', precios: true, cartas: 7, de_tu_lista: 1, huecos: Object.entries(a.huecos).map(hueco).map((h) => (h.id === 's3' ? { posicion: h.posicion, card_id: h.card_id, market: 'WEST', nombre: h.nombre, pasa: 'vendida' } : { ...h, de_tu_lista: h.id === 's7' })) } : null },
      tienda_vender: (x) => { for (const l of x.p_lineas) { linea(l.stock_id).unidades -= l.unidades; S.vendidas[l.stock_id] = { el: new Date().toISOString(), precio: l.precio } } return { ticket: 't1', total: x.p_lineas.reduce((s, l) => s + l.precio * l.unidades, 0), pago: 'efectivo' } },
      tienda_stock_lista: (x) => { const f = S.stock.filter((s) => s.unidades && (!x.p_filtros?.q || s.nombre.toLowerCase().includes(x.p_filtros.q.toLowerCase()))); return { total: f.length, en_stock: f.length, filas: f.map((s) => ({ ...s, entro_el: new Date().toISOString(), coste: 1, cm: s.precio })), facetas: {}, sumas: {} } },
      tienda_escaparate: (x) => { const f = S.stock.filter((s) => s.unidades && (!x.p_filtros?.carta || s.card_id === x.p_filtros.carta)); return { total: f.length, en_escaparate: f.length, de_tu_lista: 0, precios: true, facetas: {}, filas: f } },
    }
    if (d.sinMig) for (const k of Object.keys(R)) if (/album/.test(k)) R[k] = () => ({ __error: { code: 'PGRST202', message: `Could not find the function public.${k} in the schema cache` } })
    window.__RPC_RESPUESTAS__ = R
  }, { TIENDA, STOCK, CARTAS, SETS, albumes, tienda, plan, sinMig, claro })
  if (!FOTOS) await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"/>' }))
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(FOTOS ? 4500 : 2600)
  return { p, ctx, errs }
}
const huecos = (p, i = 0) => p.evaluate((n) => Object.entries(window.__TIENDA__.albumes[n].huecos).map(([k, v]) => `${k}:${v}`).join(' '), i)
const llamadas = (p, n) => p.evaluate((nombre) => (window.__RPCS__ || []).filter((r) => r.nombre === nombre).map((r) => r.args), n)
const foto = async (p, n, op = {}) => { if (FOTOS) { await p.waitForTimeout(1500); await p.screenshot({ path: `${FOTOS}/${n}.png`, ...op }) } }
const ancho = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
const tareas = []
const tarea = (f) => tareas.push(f)

for (const movil of [false, true]) tarea(async () => {
  const d = movil ? 'móvil' : 'PC'
  const { p, ctx, errs } = await abrir('/tienda.html?ver=stock', { movil })
  check(`(${d}) Stock tiene dos partes`, (await p.locator('[data-stock-parte]').count()) === 2 && await p.locator('#tdStock').isVisible())
  await p.click('[data-stock-parte="albumes"]'); await p.waitForTimeout(900)
  check(`(${d}) la estantería: el álbum con sus cartas, su valor y sus huecos`, /Eeveelutions/.test(await p.textContent('.tal-lista')) && /7 cartas/.test(await p.textContent('.tal-lista')) && /11 huecos/.test(await p.textContent('.tal-lista')) && !(await p.locator('#tdStock').isVisible()), await p.textContent('#tdAlbumes'))
  check('  …y la dirección lo dice', /parte=albumes/.test(p.url()))
  await foto(p, `${d}-1-lista`)
  await p.click('[data-tal-abrir="al1"]'); await p.waitForTimeout(900)
  check(`(${d}) abierto: ${movil ? 'una página' : 'dos páginas y el stock al lado'}`, (await p.locator('.tal-hoja').count()) === (movil ? 1 : 2) && (await p.locator('.tal-abierto > .tal-panel').isVisible()) === !movil && await ancho(p))
  check('  …cada hueco con su precio, las tres iguales en uno', /1\.150|219/.test(await p.textContent('.tal-hojas')) && (movil || /×3/.test(await p.textContent('.tal-hojas'))))
  check('  …todos los huecos miden lo mismo, vacíos o no', await p.evaluate(() => { const w = [...document.querySelectorAll('.tal-hueco')].map((h) => Math.round(h.getBoundingClientRect().width)); return Math.max(...w) - Math.min(...w) <= 1 }))
  if (!movil) check('  …y el libro cabe con sus flechas', await p.evaluate(() => document.querySelector('.tal-pie').getBoundingClientRect().bottom <= innerHeight), await p.evaluate(() => document.querySelector('.tal-pie').getBoundingClientRect().bottom))
  await foto(p, `${d}-2-album`)
  // Un hueco vacío y una carta: va ahí.
  await p.click('[data-hueco="4"]'); await p.waitForTimeout(movil ? 900 : 300)
  if (movil) check('tocar un hueco vacío abre tu stock', await p.locator('dialog[open] .tal-cand').first().isVisible())
  else check('tocar un hueco vacío lo marca y dice qué hacer', /fila 2, hueco 2/.test(await p.textContent('.tal-aviso')))
  const panel = movil ? 'dialog[open]' : '.tal-abierto > .tal-panel'
  await foto(p, `${d}-3-elegir`)
  await p.click(`${panel} [data-c-fila="s5"]`); await p.waitForTimeout(700)
  check('  …y la que tocas va a ese hueco', /4:s5/.test(await huecos(p)), await huecos(p))
  // Varias, por precio, en una página nueva.
  if (movil) { await p.click('[data-tal-meter]'); await p.waitForTimeout(800) }
  check('solo salen las que no están en ningún álbum', (await p.locator(`${panel} [data-c-fila]`).count()) === 4)
  await p.click(`${panel} [data-c-fila="s10"]`); await p.click(`${panel} [data-c-fila="s12"]`); await p.click(`${panel} [data-c-fila="s11"]`)
  await p.selectOption(`${panel} [data-c-orden]`, 'precio')
  await p.selectOption(`${panel} [data-c-nueva]`, '1')
  await foto(p, `${d}-4-varias`)
  await p.click(`${panel} [data-c-meter]`); await p.waitForTimeout(800)
  check('varias a la vez: por precio y desde una página nueva', /18:s12 19:s11 20:s10/.test(await huecos(p)), await huecos(p))
  check('  …y se ve esa página', /Página 3/.test(await p.textContent('.tal-pie')), await p.textContent('.tal-pie'))
  await p.click('[data-tal-pasar="-1"]'); if (movil) await p.click('[data-tal-pasar="-1"]')
  // Mover sin arrastrar.
  await p.click('[data-hueco="0"]'); await p.waitForTimeout(500)
  await foto(p, `${d}-5-carta`)
  await p.click('dialog[open] [data-h="mover"]'); await p.waitForTimeout(200)
  await p.click('[data-hueco="1"]'); await p.waitForTimeout(400)
  check('cambiar de hueco: si está ocupado, se cambian', /0:s2 1:s1/.test(await huecos(p)), await huecos(p))
  if (!movil) {
    await p.dragAndDrop('[data-hueco="2"]', '[data-hueco="8"]'); await p.waitForTimeout(400)
    check('arrastrar de un hueco a otro', /8:s3/.test(await huecos(p)), await huecos(p))
    await p.evaluate(() => { const S = window.__TIENDA__; S.albumes[0].huecos = Object.fromEntries(Object.entries(S.albumes[0].huecos).filter(([, v]) => v !== 's8')) })
    await p.dragAndDrop('[data-c-fila="s8"]', '[data-hueco="2"]'); await p.waitForTimeout(700)
    check('arrastrar del stock a un hueco', /2:s8/.test(await huecos(p)), await huecos(p))
  }
  // Vender desde el hueco.
  await p.click('[data-hueco="5"]'); await p.waitForTimeout(400)
  await p.click('dialog[open] [data-h="vender"]'); await p.waitForTimeout(1200)
  await p.click('#tdvVendida'); await p.waitForTimeout(1200)
  check('al vender: «Sácala del álbum», con su página y su hueco', /Sácala del álbum/.test(await p.textContent('.tal-sacar[open]').catch(() => '')) && /Página 1 · fila 2, hueco 3/.test(await p.textContent('.tal-sacar[open]')) && (await p.locator('.tal-sacar .tal-mini i.es').count()) === 1)
  await foto(p, `${d}-6-sacala`)
  await p.click('.tal-sacar [data-tal-cerrar]'); await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  check('  …y su hueco queda vacío, con cuándo y a cuánto', /Vendida/.test(await p.textContent('[data-hueco="5"]')) && /hoy, 140/.test(await p.textContent('[data-hueco="5"]')), await p.textContent('[data-hueco="5"]').catch(() => ''))
  await foto(p, `${d}-7-vendida`)
  // El QR y los ajustes.
  await p.click('[data-tal-qr]'); await p.waitForTimeout(500)
  check('su QR, para imprimir, bajar o copiar', (await p.locator('dialog[open] .tal-cartel svg').count()) === 1 && (await p.locator('dialog[open] [data-qr]').count()) === 3)
  await foto(p, `${d}-8-qr`)
  await p.keyboard.press('Escape'); await p.waitForTimeout(200)
  await p.click('[data-tal-ajustes]'); await p.waitForTimeout(400)
  await foto(p, `${d}-9-editar`)
  await p.fill('dialog[open] [name="paginas"]', '1'); await p.click('dialog[open] [type="submit"]'); await p.waitForTimeout(200)
  check('no deja quitar páginas con cartas', /Hay cartas hasta la página 3/.test(await p.textContent('dialog[open] .tal-error')))
  await p.click('dialog[open] [data-tal-borrar]')
  check('borrar pide un segundo toque y dice que las cartas se quedan', /Toca otra vez/.test(await p.textContent('dialog[open] [data-tal-borrar]')) && /se quedan en el stock/.test(await p.textContent('dialog[open] .tal-error')))
  await p.keyboard.press('Escape')
  check(`(${d}) sin errores y sin salirse de ancho`, !errs.length && await ancho(p), errs.join(' | '))
  await ctx.close()
})

tarea(async () => {
  const { p, ctx } = await abrir('/tienda.html?ver=stock&parte=albumes', { plan: 'gratis' })
  await p.click('[data-tal-nuevo]'); await p.waitForTimeout(800)
  check('Gratis: el segundo es de Puesto', /álbumes sin límite son de Puesto/i.test(await p.textContent('body')) && (await p.locator('.tal-form').count()) === 0)
  await foto(p, 'gratis')
  await ctx.close()
  const u = await abrir('/tienda.html?ver=stock&parte=albumes', { plan: 'gratis', albumes: [] })
  check('sin ninguno: se explica, y «Dónde está» se convierte en álbum', /Crear tu primer álbum/.test(await u.p.textContent('#tdAlbumes')) && /Carpeta A/.test(await u.p.textContent('.tal-sitios')))
  await foto(u.p, 'primero')
  await u.p.click('[data-tal-nuevo]'); await u.p.waitForTimeout(400)
  check('  …y el primero, sí', (await u.p.locator('dialog[open] .tal-form').count()) === 1)
  await foto(u.p, 'nuevo')
  await u.ctx.close()
  const s = await abrir('/tienda.html?ver=stock&parte=albumes', { sinMig: true })
  check('sin la migración lo dice', /falta un paso en la base|álbumes/i.test(await s.p.textContent('#tdAlbumes')) && !s.errs.length, s.errs.join())
  await s.ctx.close()
})
for (const movil of [false, true]) tarea(async () => {
  const d = movil ? 'móvil' : 'PC'
  const { p, ctx, errs } = await abrir('/usuario.html?u=ryu', { movil, tienda: false })
  check(`(${d}) el escaparate enseña sus álbumes`, /Sus álbumes/.test(await p.textContent('.pt-albumes')) && await p.locator('.pt-stock').isVisible(), errs.join())
  await foto(p, `${d}-c1-escaparate`)
  await p.click('[data-pta-abrir="al1"]'); await p.waitForTimeout(900)
  check('abierto: el resto de la tienda se aparta y la dirección es la suya', !(await p.locator('.pt-stock').isVisible()) && /album=al1/.test(p.url()))
  check('  …la que buscas, marcada; la vendida hoy, dicha; un hueco vacío no es un botón', (await p.locator('.tal-hueco.tuya').count()) === 1 && (await p.locator('.tal-hueco.vendida').count()) === 1 && (await p.locator('button.tal-hueco.libre').count()) === 0)
  await foto(p, `${d}-c2-album`)
  await p.click('[data-hueco="0"]'); await p.waitForTimeout(1200)
  check('tocar una carta abre su pop-up de la tienda', (await p.locator('dialog[open]').count()) >= 1 && /Leafeon/.test(await p.textContent('dialog[open]')))
  await foto(p, `${d}-c3-carta`)
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  await p.click('[data-pta-cerrar]'); await p.waitForTimeout(300)
  check('  …y la flecha vuelve a toda la tienda', await p.locator('.pt-stock').isVisible() && !/album=/.test(p.url()) && !errs.length && await ancho(p), errs.join())
  await ctx.close()
  const q = await abrir('/usuario.html?u=ryu&album=al1&utm_source=qr', { movil, tienda: false })
  check(`(${d}) desde el QR llega al álbum abierto`, await q.p.locator('.tal-publico').isVisible() && !(await q.p.locator('.pt-stock').isVisible()))
  await foto(q.p, `${d}-c4-qr`)
  await q.ctx.close()
})
await Promise.all(tareas.map((f) => f().catch((e) => check('una tarea entera', false, e.stack || e))))
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
