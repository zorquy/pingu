// 1732: las cuatro mejoras de las cuentas de tienda (lo último en «Sellado», en PC y móvil; en la app, lo que mandan
// «Elegir» y «Comprado»), y que la base cuente un sellado en SU idioma. Lo de la base, contra PostgreSQL (5433).
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { PRELUDIO } from '../herramientas/esquema-actual.mjs'
import { precioDeProductoEnIdioma } from '/home/user/pingu/js/productos.js'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const img = (n) => 'http://localhost:8892/carrusel-arte/real-' + n + '.webp'
const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
const hoy = new Date().toISOString()
const CARTAS = [
  { id: 'carta-1', set_id: 'obf', market: 'WEST', local_id: '223', name: 'Charizard ex', image_path: img('charizard'), rarity: 'Special Illustration Rare' },
  { id: 'carta-2', set_id: 'ssp', market: 'WEST', local_id: '238', name: 'Pikachu ex', image_path: img('pikachu'), rarity: 'Special Illustration Rare' },
  { id: 'carta-3', set_id: 'pre', market: 'WEST', local_id: '161', name: 'Umbreon ex', image_path: img('umbreon'), rarity: 'Special Illustration Rare' },
  { id: 'carta-4', set_id: 'svp', market: 'WEST', local_id: '53', name: 'Mew ex', image_path: img('mew'), rarity: 'Promo' },
]
const SETS = [
  { id: 'obf', name: 'Obsidian Flames', market: 'WEST', tcg_online_code: 'OBF' }, { id: 'ssp', name: 'Surging Sparks', market: 'WEST', tcg_online_code: 'SSP' },
  { id: 'pre', name: 'Prismatic Evolutions', market: 'WEST', tcg_online_code: 'PRE' }, { id: 'svp', name: 'SV Black Star Promos', market: 'WEST', tcg_online_code: 'SVP' },
]
const NOM = { 'carta-1': ['Charizard ex', 'obf', '223'], 'carta-2': ['Pikachu ex', 'ssp', '238'], 'carta-3': ['Umbreon ex', 'pre', '161'], 'carta-4': ['Mew ex', 'svp', '53'] }
const S = (id, card, o) => ({ id, card_id: card, market: 'WEST', nombre: NOM[card][0], set_id: NOM[card][1], numero: NOM[card][2], rareza: 'Special Illustration Rare', idioma: 'en', estado: 'NM', variante: 'holo', unidades: 1, visible: true, entro_el: hace(4), ...o })
const STOCK = [
  S('st-1', 'carta-3', { coste: 820, precio: 1150, cm: 1120, ubicacion: 'Vitrina 1', entro_el: hace(12) }),
  S('st-2', 'carta-3', { gradeo: 'PSA 10', coste: 1700, precio: 2400, cm: 2350, ubicacion: 'Vitrina 1', entro_el: hace(30) }),
  S('st-3', 'carta-2', { unidades: 2, coste: 290, precio: 420, cm: 395, ubicacion: 'Vitrina 2', entro_el: hace(6) }),
  S('st-4', 'carta-2', { idioma: 'es', estado: 'EX', coste: 240, precio: 360, cm: 350, ubicacion: 'Carpeta A', entro_el: hace(2) }),
  S('st-5', 'carta-1', { unidades: 3, coste: 52, precio: 79.9, precio_antes: 95, oferta_hasta: hace(-14), cm: 72, ubicacion: 'Carpeta A', entro_el: hace(20) }),
  S('st-6', 'carta-1', { idioma: 'es', coste: 50, precio: 84, cm: 80, ubicacion: 'Carpeta A', entro_el: hace(100) }),
  S('st-7', 'carta-4', { rareza: 'Promo', unidades: 6, coste: 6, precio: 14.9, cm: 12, ubicacion: 'Caja promos', entro_el: hace(9) }),
  S('st-8', 'carta-4', { rareza: 'Promo', idioma: 'es', unidades: 4, coste: 5, precio: 13.5, cm: 11, ubicacion: 'Caja promos', visible: false, entro_el: hace(1) }),
]
const sumas = { unidades: STOCK.reduce((a, s) => a + s.unidades, 0), coste: STOCK.reduce((a, s) => a + s.unidades * s.coste, 0), valor: STOCK.reduce((a, s) => a + s.unidades * s.precio, 0), cm: STOCK.reduce((a, s) => a + s.unidades * s.cm, 0) }
const LISTA = { total: STOCK.length, en_stock: sumas.unidades, sumas, facetas: { catalogo: { WEST: 8 }, sets: { pre: 2, ssp: 2, obf: 2, svp: 2 }, idioma: { en: 5, es: 3 }, estado: { NM: 7, EX: 1 }, rareza: { 'Special Illustration Rare': 6, Promo: 2 }, ubicacion: { 'Vitrina 1': 2, 'Vitrina 2': 1, 'Carpeta A': 3, 'Caja promos': 2 } }, filas: STOCK }
const TS = STOCK.map((s) => ({ id: s.id, tienda_id: 'user-2', card_id: s.card_id, market: 'WEST', idioma: s.idioma, estado: s.estado, variante: s.variante, gradeo: s.gradeo || null, unidades: s.unidades, coste: s.coste, precio: s.precio, por_poner: false, visible: s.visible, ubicacion: s.ubicacion, entro_el: s.entro_el }))
TS.push({ id: 'pp1', tienda_id: 'user-2', card_id: 'carta-4', market: 'WEST', idioma: 'en', estado: 'NM', variante: 'holo', unidades: 2, coste: 8, valorado: 12, precio: null, por_poner: true, visible: false, entro_el: hoy })
const VENTAS = [['a', 'carta-3', 1150, 'bizum', 820], ['b', 'carta-2', 420, 'efectivo', 290], ['c', 'carta-1', 79.9, 'tarjeta', 52], ['d', 'carta-4', 14.9, 'efectivo', 6]]
  .map(([t, id, pr, pago, co], i) => ({ ticket: t, tienda_id: 'user-2', card_id: id, market: 'WEST', idioma: 'en', estado: 'NM', variante: 'holo', unidades: 1, precio: pr, coste: co, pago, precio_lista: pr, donde: i === 0 ? 'pokedoc' : 'mostrador', vendida_el: new Date(Date.now() - i * 2400000).toISOString(), created_at: hoy }))
const COMPRAS = [{ ticket: 'e', tienda_id: 'user-2', card_id: 'carta-4', market: 'WEST', idioma: 'en', estado: 'NM', variante: 'holo', unidades: 2, coste: 8, pago: 'efectivo', comprada_el: hoy, created_at: hoy }]
const HOY = { actual: { importe: 1664.8, ventas: 4, beneficio: 496.7, coste: 1168, sin_coste: 0 }, anterior: { importe: 980, ventas: 3, beneficio: 300 }, serie: [0, 0, 79.9, 0, 14.9, 420, 0, 1150, 0, 0].map((v, i) => ({ t: new Date().toISOString().slice(0, 10) + 'T' + String(10 + i).padStart(2, '0') + ':00:00', importe: v })), paso: 'hour', stock: { valor: 18450, unidades: 312, lineas: 248, coste: 12900 }, visitas: { actual: 86, anterior: 61 }, avisos: { bajo_cm: 1, viejas: 1 },
  demanda: [{ card_id: 'carta-3', market: 'WEST', nombre: 'Umbreon ex', set_id: 'pre', numero: '161', quieren: 14, tienes: 2 }, { card_id: 'carta-2', market: 'WEST', nombre: 'Pikachu ex', set_id: 'ssp', numero: '238', quieren: 9, tienes: 3 }, { card_id: 'carta-1', market: 'WEST', nombre: 'Charizard ex', set_id: 'obf', numero: '223', quieren: 6, tienes: 4 }] }
const PRECIOS = [['carta-3', 1120, 1180], ['carta-2', 395, 410], ['carta-1', 72, 78], ['carta-4', 12, 13.5]].map(([id, lo, tr]) => ({ card_id: id, market: 'WEST', cm_low: lo, cm_trend: tr, cm_avg30: tr, cm_low_holo: lo, cm_trend_holo: tr, updated_at: hoy }))

let mal = 0
const ok = (x, n, d = '') => { if (!x) mal++; console.log(`${x ? 'ok ' : 'NO '} ${n}${x ? '' : ' · ' + JSON.stringify(d)}`) }

const REPO = process.env.PD_RAIZ || '/home/user/pingu'
// ── La app: qué manda ──
const app = (f) => fs.readFileSync(`${REPO}/app-movil/src/tienda/${f}`, 'utf8')
const varias = app('Stock.js').split('function DeVarias')[1].split('\n}')[0]
ok(/ids = F\.map/.test(varias), 'solo toca las elegidas que se ven: si cambias el filtro, las de antes no')
ok(/tienda_stock_precio_bloque/.test(varias) && /tienda_poner_a_la_venta/.test(varias), 'poner precio a varias las saca de «Por poner»')
ok(/tienda_deshacer_compra/.test(app('Panel.js')), 'una compra se puede deshacer')
ok(/ultimosProductos\(/.test(app('Mostrador.js')) && /tienda_quieren/.test(app('Mostrador.js')), 'lo último y cuántos la buscan')

// ── La base ──
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-q', '-At']
const psql = (a, entrada) => spawnSync('psql', [...PG, ...a], { encoding: 'utf8', input: entrada, maxBuffer: 1 << 27, timeout: 90000 })
const BD = 'prueba_1732', T = '00000000-0000-0000-0000-000000000001'
psql(['-c', `drop database if exists ${BD}`]); const hay = psql(['-c', `create database ${BD}`]).status === 0
ok(hay, 'hay un PostgreSQL en /var/tmp:5433')
if (hay) {
  psql(['-d', BD], PRELUDIO); psql(['-d', BD, '-f', `${REPO}/supabase-esquema-actual.sql`])
  const M = `${REPO}/supabase-migration-1732-sellado-en-su-idioma.sql`
  for (const v of ['la primera vez', 'la segunda']) { const r = psql(['-d', BD, '-v', 'ON_ERROR_STOP=1', '-f', M]); ok(r.status === 0 && r.stdout.trim().endsWith('ok|4'), `la migración entra ${v}`, r.stderr || r.stdout) }
  const P = [{ id: 1, lang: 'en', cm_lowest_es: 189, cm_lowest_eu: 159, cm_lowest_de: 162 }, { id: 2, lang: 'en', cm_lowest: 40 }, { id: 3, lang: 'ja', cm_lowest: 80, cm_lowest_eu: 75 }, { id: 4, lang: 'en' }]
  const n = (v) => v ?? 'null'
  const pre = `select set_config('request.jwt.claim.sub', '${T}', false);`
  const q = (s) => { const r = psql(['-d', BD, '-v', 'ON_ERROR_STOP=1'], pre + s); return r.status ? r.stderr : r.stdout.trim().split('\n').slice(1).join('\n') }
  const mete = q(`insert into auth.users (id) values ('${T}') on conflict do nothing; insert into user_profiles (id, username, tipo) values ('${T}', 'tutienda', 'tienda') on conflict (id) do update set tipo = 'tienda';
    ${P.map((p) => `insert into tcg_products (id, lang, name, cm_lowest, cm_lowest_eu, cm_lowest_es, cm_lowest_de) values (${p.id}, '${p.lang}', 'Caja ${p.id}', ${n(p.cm_lowest)}, ${n(p.cm_lowest_eu)}, ${n(p.cm_lowest_es)}, ${n(p.cm_lowest_de)});`).join('')}
    insert into tienda_stock (product_id, idioma, estado, unidades, coste, precio, por_poner, visible) values (1, 'es', 'sellado', 1, 100, 150, false, true), (1, 'en', 'sellado', 1, 100, 150, false, true), (1, 'de', 'sellado', 1, 100, 150, true, false), (4, 'en', 'sellado', 1, 9, 12, false, true);`)
  ok(!mete, 'el stock de ejemplo entra', mete)
  const casos = P.flatMap((p) => ['es', 'en', 'de', 'fr', 'ja'].map((i) => [p, i]))
  const base = q(casos.map(([p, i]) => `select coalesce(valor_de_sellado(${p.id}, '${i}')::text, '-');`).join('')).split('\n')
  const js = casos.map(([p, i]) => String(precioDeProductoEnIdioma(p, i)?.valor ?? '-'))
  ok(base.join() === js.join(), 'la base y la web dan el mismo precio a un sellado, idioma a idioma', { base, js })
  const lista = q(`select string_agg((x->>'idioma') || (x->>'cm'), ',' order by x->>'idioma') from jsonb_array_elements(tienda_stock_lista()->'filas') x where (x->>'product_id') = '1';`)
  ok(/en159/.test(lista) && /es189/.test(lista), 'el stock enseña el precio de su idioma', lista)
  const r = q(`select tienda_stock_precio_bloque((select array_agg(id) from tienda_stock), 10)::text; select tienda_poner_a_la_venta((select array_agg(id) from tienda_stock), null)::text; select string_agg(idioma || product_id || '=' || precio || case when por_poner or not visible then '?' else '' end, ' ' order by idioma, product_id) from tienda_stock;`)
  ok(r.includes('"cambiadas": 3') && r.includes('"sin_cardmarket": 1'), 'precio a varias: tres sí, y la que no está en Cardmarket se queda', r)
  ok(r.endsWith('de1=178.20 en1=174.90 en4=12.00 es1=207.90'), 'cada una, el de su idioma +10 %, y la que esperaba sale a la venta', r)
  psql(['-c', `drop database if exists ${BD}`])
}

const b = await chromium.launch()
async function abrir(ruta, { movil = false, oscuro = false, ancho = 1280, alto = 800 } = {}) {
  const base = movil ? { ...devices['iPhone 13'], viewport: { width: 390, height: 797 } } : { viewport: { width: ancho, height: alto }, deviceScaleFactor: 2 }
  const ctx = await b.newContext({ ...base, colorScheme: oscuro ? 'dark' : 'light', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'user-2'
    window.__FAKE_PERFIL__ = { tipo: 'tienda', display_name: 'Tu tienda', username: 'tutienda' }
    try { localStorage.setItem('pd-tienda', '{"u":"tutienda","id":"user-2"}'); localStorage.setItem('pokedoc-theme', d.oscuro ? 'dark' : 'light') } catch {}
    window.__FAKE_PERFILES__ = [{ id: 'user-2', username: 'tutienda', display_name: 'Tu tienda', tipo: 'tienda' }]
    window.__FAKE_FILAS__ = { tiendas: [{ user_id: 'user-2', ciudad: 'Bilbao', direccion: 'Calle Mayor 12', con_local: true, precio_visible: true }], tienda_stock: d.TS, tienda_ventas: d.VENTAS, tcg_products: [{ id: 9001, name: 'Prismatic Evolutions Elite Trainer Box', lang: 'en', market: 'WEST', tipo: 'etb', image: 'https://images.tcggo.com/tcggo/storage/27430/prismatic-evolutions-elite-trainer-box.png', cm_lowest: 159, cm_lowest_es: 189, cm_lowest_eu: 159, cm_lowest_de: 162, cardmarket_id: 800877, release_date: '2025-01-17' }, { id: 9002, name: 'Surging Sparks Booster Box', lang: 'en', market: 'WEST', tipo: 'caja', image: null, cm_lowest: null, release_date: '2024-11-08' }], tienda_compras: d.COMPRAS, tcg_card_prices: d.PRECIOS }
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_SETS__ = d.SETS
    window.__RPC_RESPUESTAS__ = {
      tienda_stock_lista: d.LISTA, tienda_hoy: d.HOY, tienda_reservas_al_dia: 0,
      tienda_vender: { ticket: 'z', lineas: 1, total: 1150, beneficio: 330, sin_coste: 0, rebaja: 0, pago: 'bizum' },
    }
  }, { TS, VENTAS, COMPRAS, PRECIOS, CARTAS, SETS, LISTA, HOY, oscuro })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => ok(false, 'sin errores de página', e.message))
  await p.goto('http://localhost:8892' + ruta)
  return { p, ctx }
}
await Promise.all([false, true].map(async (movil) => {
  const k = movil ? 'móvil' : 'PC'
  const { p, ctx } = await abrir('/tienda?ver=stock', { movil })
  await p.locator('main button', { hasText: /Añadir/ }).first().click()
  await p.waitForTimeout(400)
  if (!await p.locator('#tdsAnadir[open]').count()) await p.locator('[role=menuitem]:visible').first().click()
  await p.click('#tdsAnadir [data-que="sellado"]')
  await p.waitForSelector('#tdsAnadir [data-producto]')
  const v = await p.evaluate(() => [document.querySelector('#tdsAnadirLista h3')?.textContent, document.querySelectorAll('#tdsAnadirLista [data-producto]').length])
  ok(v[0] === 'Lo último' && v[1] === 1, k + ': «Sellado» empieza con lo último, y solo lo que tiene foto y precio', v)
  await p.fill('#tdsAnadirQ', 'surging')
  await p.waitForFunction(() => /Surging/.test(document.querySelector('#tdsAnadirLista').textContent))
  ok(!await p.locator('#tdsAnadirLista h3').count(), k + ': al escribir, lo que buscas')
  await p.fill('#tdsAnadirQ', ''); await p.click('#tdsAnadir [data-que="WEST"]'); await p.waitForTimeout(200)
  ok(/al menos dos letras/.test(await p.textContent('#tdsAnadirLista')), k + ': en cartas, como siempre')
  await p.click('#tdsAnadir [data-que="sellado"]'); await p.locator('#tdsAnadir [data-producto]').first().click(); await p.waitForSelector('.tds-idiomas')
  ok(true, k + ': y de ahí, a ponerle precio')
  await ctx.close()
}))
await b.close()
console.log(mal ? `${mal} MAL` : 'TODO BIEN')
process.exit(mal ? 1 : 0)
