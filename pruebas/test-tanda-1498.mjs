// Tanda 1498 — «Dale un toque» (PINGU eligió lo recomendado de «Los tratos en
// Mensajes»). Se mira:
//   · `puedeRecordar`: tras dos días quieto, una vez al día, y una propuesta
//     sin contestar solo la recuerda quien la mandó;
//   · el botón «Recuérdaselo» cuando esperas, el aviso y su línea en Mensajes
//     («Le has recordado el trato»), y «Se lo has recordado» después;
//   · la migración contra PostgreSQL: `cambio_toque` y `cambios_recordar`
//     (una vez por parada, solo a quien no lo ha cerrado, de 10 a 21);
//   · la función de cada hora llama a `cambios_recordar`.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { readFileSync } from 'fs'
import { spawnSync } from 'child_process'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const CAPS = process.env.PD_CAPS || ''
const OSCURO = Boolean(process.env.PD_OSCURO)
const IMG = null
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

const SETS = [{ id: 'swsh7', name: 'Cielos Evolutivos', serie_id: 'swsh', market: 'WEST', release_date: '2021-08-27', card_count_official: 203 }, { id: 'sv3pt5', name: '151', serie_id: 'sv', market: 'WEST', release_date: '2023-09-22', card_count_official: 165 }, { id: 'sv2', name: 'Evoluciones en Paldea', serie_id: 'sv', market: 'WEST', release_date: '2023-06-09', card_count_official: 193 }, { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 }]
const carta = (id, set, n, nombre) => ({ id, market: 'WEST', set_id: set, local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${id}`, rarity: 'Rare', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: set, name: SETS.find((s) => s.id === set).name, serie_id: 'sv', market: 'WEST' } })
const CARTAS = [carta('swsh7-215', 'swsh7', 215, 'Dragapult ex'), carta('sv3pt5-151', 'sv3pt5', 151, 'Garchomp ex de Cynthia'), carta('sv2-269', 'sv2', 269, 'Mega Lucario ex'), carta('sv8-238', 'sv8', 238, 'Dragapult ex'), carta('sv3pt5-199', 'sv3pt5', 199, 'Mega Absol ex')]
const FOTO = { 'swsh7-215': 'c1', 'sv8-238': 'c1', 'sv2-269': 'c2', 'sv3pt5-151': 'c3', 'sv3pt5-199': 'c4' }
const PERFILES = [{ id: 'admin-1', username: 'pingu' }, { id: 'user-1', username: 'lauyks', display_name: 'Lauyks' }, { id: 'user-2', username: 'david', display_name: 'David' }, { id: 'user-3', username: 'karumi', display_name: 'KaruMi TCG' }, { id: 'user-4', username: 'iker', display_name: 'Íker' }, { id: 'user-5', username: 'dani', display_name: 'Dani' }]
const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const oferta = (id, o) => ({ id, version: 1, anterior: null, dinero: 0, dinero_paga: null, dinero_como: null, nota: null, conversacion: `conv-${id}`, aceptada_at: null, recibido_de_at: null, recibido_para_at: null, hecha_at: null, deshacer_hasta: null, movimientos: null, confirmacion: null, envio: 'correo', envio_tipo: null, envio_precio: 0, enviado_de_at: null, enviado_para_at: null, seguimiento_de: null, seguimiento_para: null, pagado_de_at: null, pagado_para_at: null, created_at: hace(30), updated_at: hace(1), ...o })
const item = (n, of, quien, card_id, precio) => ({ id: `i${n}`, oferta: of, quien, card_id, linea: quien === 'admin-1' ? `m${n}` : null, market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1, precio })
const OFERTAS = [
  oferta('o1', { de: 'admin-1', para: 'user-1', estado: 'aceptada', aceptada_at: hace(100), dinero: 50, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06, pagado_de_at: hace(80), recibido_para_at: hace(72), updated_at: hace(72), toque_de_at: null, toque_para_at: null }),
  oferta('o2', { de: 'user-2', para: 'admin-1', estado: 'aceptada', aceptada_at: hace(50), dinero: 24, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06, pagado_de_at: hace(2) }),
  oferta('o3', { de: 'admin-1', para: 'user-3', estado: 'aceptada', aceptada_at: hace(40), envio: 'mano', envio_tipo: 'mano' }),
  oferta('o4', { de: 'user-4', para: 'admin-1', estado: 'enviada', created_at: hace(3) }),
  oferta('o5', { de: 'admin-1', para: 'user-5', estado: 'enviada', created_at: hace(26), updated_at: hace(26) }),
  oferta('o6', { de: 'admin-1', para: 'user-4', estado: 'aceptada', aceptada_at: hace(120), dinero: 18, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 1.45, pagado_de_at: hace(100), recibido_para_at: hace(90), enviado_para_at: hace(70), seguimiento_para: 'PK123456789ES', envio_tipo: 'certificado', updated_at: hace(5) }),
]
const ITEMS = [item(1, 'o1', 'user-1', 'swsh7-215', 35), item(2, 'o1', 'user-1', 'sv2-269', 15), item(3, 'o2', 'admin-1', 'sv3pt5-151', 24), item(4, 'o3', 'admin-1', 'sv3pt5-199', 40), item(5, 'o3', 'user-3', 'sv8-238', 30), item(6, 'o3', 'user-3', 'sv2-269', 12), item(7, 'o4', 'user-4', 'sv8-238', 30), item(8, 'o4', 'admin-1', 'sv3pt5-151', 32), item(9, 'o5', 'admin-1', 'sv3pt5-199', 40), item(10, 'o5', 'user-5', 'sv2-269', 38), item(11, 'o6', 'user-4', 'sv2-269', 18)]
const DIRS = [{ oferta: 'o1', quien: 'admin-1', nombre: 'Pingu', calle: 'C/ Mayor 12, 3.º B', cp: '28013', ciudad: 'Madrid', provincia: 'Madrid', telefono: '' }, { oferta: 'o2', quien: 'user-2', nombre: 'David García', calle: 'Av. Libertad 3', cp: '41002', ciudad: 'Sevilla', provincia: 'Sevilla', telefono: '' }, { oferta: 'o6', quien: 'admin-1', nombre: 'Pingu', calle: 'C/ Mayor 12, 3.º B', cp: '28013', ciudad: 'Madrid', provincia: 'Madrid', telefono: '' }]
const COBROS = [{ oferta: 'o1', quien: 'user-1', como: 'bizum', dato: '600112233' }, { oferta: 'o2', quien: 'admin-1', como: 'bizum', dato: '600998877' }, { oferta: 'o6', quien: 'user-4', como: 'bizum', dato: '611223344' }]
const CONVS = OFERTAS.map((o) => ({ id: o.conversacion, created_at: hace(30), updated_at: hace(1), last_message_at: hace(1) }))
const PARTS = OFERTAS.flatMap((o) => [{ conversation_id: o.conversacion, user_id: o.de, last_read_at: hace(1) }, { conversation_id: o.conversacion, user_id: o.para, last_read_at: hace(1) }])
const COLECCION = [{ id: 'm3', user_id: 'admin-1', card_id: 'sv3pt5-151', market: 'WEST', cantidad: 2, cambio: 2, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }, { id: 'm4', user_id: 'admin-1', card_id: 'sv3pt5-199', market: 'WEST', cantidad: 1, cambio: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: hace(100) }]


const H = (dias, h, m) => { const d = new Date(); d.setDate(d.getDate() - dias); d.setHours(h, m, 0, 0); return d.toISOString() }
let nm = 0
const msg = (quien, cuando, body, oferta = null, evento = null) => ({ id: `m${++nm}`, conversation_id: 'conv-o1', sender_id: quien, body, adjuntos: oferta ? [{ tipo: 'propuesta', oferta, evento }] : [], deleted_at: null, created_at: cuando })
const YO = 'admin-1', EL = 'user-1'
const MENSAJES = [
  msg(YO, H(32, 13, 18), 'He anulado la propuesta de cambio.', 'v1', 'cambio_anulado'),
  msg(YO, H(32, 17, 0), 'Te he mandado una propuesta de cambio: doy 1 carta y recibo 0 cartas y me pagas 38,00 €.', 'v2', 'cambio_propuesta'),
  msg(YO, H(32, 17, 1), '¡Hola! He visto que buscas esta carta, te la dejo propuesta por si te interesa :P'),
  msg(EL, H(32, 19, 42), 'Me mola, pero ahora no puedo. Si de aquí a un tiempo aún la tienes, te la pillo'),
  msg(YO, H(32, 20, 54), 'Nada, sin prisa. ¡Avísame!'),
  msg(YO, H(25, 12, 44), 'He anulado la propuesta de cambio.', 'v2', 'cambio_anulado'),
  msg(EL, H(0, 9, 15), 'Te he mandado una propuesta de cambio: doy 2 cartas y recibo 0 cartas y me pagas 50,00 €.', 'v3', 'cambio_propuesta'),
  msg(EL, H(0, 10, 27), 'He cambiado la propuesta de cambio: doy 2 cartas y recibo 0 cartas y me pagas 50,00 €.', 'v3', 'cambio_propuesta'),
  msg(YO, H(0, 11, 6), 'He aceptado tu propuesta. Cuando te llegue lo mío, confírmalo en la propuesta y las cartas se mueven solas.', 'v3', 'cambio_aceptado'),
  msg(EL, H(0, 11, 36), 'Buenas, ¿cómo hacemos para el método de pago?'),
  msg(EL, H(0, 12, 2), 'He anulado la propuesta de cambio.', 'v3', 'cambio_anulado'),
  msg(YO, H(0, 12, 3), 'Te he mandado una propuesta de cambio: doy 0 cartas y recibo 2 cartas y te pago 50,00 €.', 'o1', 'cambio_propuesta'),
  msg(EL, H(0, 12, 11), 'He aceptado tu propuesta. Cuando te llegue lo mío, confírmalo en la propuesta y las cartas se mueven solas.', 'o1', 'cambio_aceptado'),
  msg(EL, H(0, 12, 11), 'Ya tienes mi Bizum para pagarme.', 'o1', 'cambio_cobro'),
  msg(YO, H(0, 14, 43), 'Ya te he pagado 57,06 € por Bizum. Cuando te llegue, confírmalo.', 'o1', 'cambio_pagado'),
  msg(EL, H(0, 14, 46), 'Ya me ha llegado lo tuyo. Cuando te llegue lo mío, confírmalo en la propuesta y las cartas se mueven solas.', 'o1', 'cambio_recibido'),
]

const browser = await chromium.launch()
async function abrir(movil, alto = 900) {
  const vista = movil ? { ...devices['iPhone 13'], viewport: { width: 390, height: alto }, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: alto }, deviceScaleFactor: 1 }
  const ctx = await browser.newContext({ ...vista, locale: 'es-ES', serviceWorkers: 'block', colorScheme: OSCURO ? 'dark' : 'light' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = 'admin-1'
    window.__FAKE_SETS__ = d.SETS
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_COLECCION__ = d.COLECCION
    window.__FAKE_DESEOS__ = []
    window.__FAKE_PERFILES__ = d.PERFILES
    window.__FAKE_FILAS__ = d.FILAS
    // Ya ha visto la franja de la primera vez.
    try { localStorage.setItem('pd-trato-ayuda-vista', '1') } catch {}
  }, { SETS, CARTAS, COLECCION, PERFILES, FILAS: { trade_offers: OFERTAS, trade_offer_items: ITEMS, trade_offer_direcciones: DIRS, trade_offer_cobros: COBROS, conversations: CONVS, conversation_participants: PARTS, private_messages: [], trade_confirmations: [{ id: 'tc1', a: 'admin-1', b: 'user-4', hecho_a_at: hace(500), hecho_b_at: hace(500) }] } })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex|pokemontcg/, (r) => {
    const id = Object.keys(FOTO).find((k) => r.request().url().includes(k))
    return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" rx="12" fill="#63a8d6"/></svg>' })
  })
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  await page.goto(`${BASE}/mensajes.html?c=conv-o1`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  await page.evaluate(() => document.querySelectorAll('.cp-mini img').forEach((i) => { i.loading = 'eager' }))
  await page.waitForTimeout(600)
  return { ctx, page }
}



console.log('── 1. Cuándo se puede recordar (puro) ──')
const P = await import(`${RAIZ}/js/cambio-propuesta-puro.js`)
{
  const ya = Date.parse('2026-11-30T12:00:00Z')
  const d = (dias) => new Date(ya - dias * 86400000).toISOString()
  const o = { de: 'yo', para: 'el', estado: 'aceptada', updated_at: d(3), toque_de_at: null, toque_para_at: null }
  check('tres días quieto: se puede', P.puedeRecordar(o, 'yo', ya) && P.diasQuieto(o, ya) === 3)
  check('un día quieto: todavía no', !P.puedeRecordar({ ...o, updated_at: d(1) }, 'yo', ya))
  check('recordado hace unas horas: hoy ya no; mañana sí', !P.puedeRecordar({ ...o, toque_de_at: d(0.3) }, 'yo', ya) && P.puedeRecordar({ ...o, toque_de_at: d(1.2) }, 'yo', ya))
  check('una propuesta sin contestar: la recuerda quien la mandó, no quien la recibe', P.puedeRecordar({ ...o, estado: 'enviada' }, 'yo', ya) && !P.puedeRecordar({ ...o, estado: 'enviada' }, 'el', ya))
  check('sin la migración (sin columnas), nada', !P.puedeRecordar({ de: 'yo', para: 'el', estado: 'aceptada', updated_at: d(3) }, 'yo', ya))
  const M = await import(`${RAIZ}/js/mensajes-puro.js`)
  check('en Mensajes, «Le has recordado el trato» / «Lauyks te recuerda el trato»', M.propuestaDe({ body: 'Te recuerdo nuestro trato: falta lo tuyo para seguir.' })?.evento === 'cambio_toque' && M.fraseDeEvento('cambio_toque', { mia: true })[0] === 'Le has recordado el trato' && M.fraseDeEvento('cambio_toque', { mia: false, nombre: 'Lauyks' })[0] === 'Lauyks te recuerda el trato')
}

console.log('── 2. La función de cada hora ──')
{
  const { procesar } = await import(`${RAIZ}/netlify/functions/avisos-recordatorio.mjs`)
  const rutas = []
  const r = await procesar({ env: { SUPABASE_SERVICE_ROLE_KEY: 'k' }, fetchImpl: async (u) => { rutas.push(u.split('/').pop()); return new Response(u.includes('cambios_recordar') ? '2' : '0') } })
  check('llama a cambios_recordar y apunta cuántos', rutas.includes('cambios_recordar') && r.parados === 2, JSON.stringify({ rutas, r }))
  const sin = await procesar({ env: { SUPABASE_SERVICE_ROLE_KEY: 'k' }, fetchImpl: async (u) => (u.includes('cambios_recordar') ? new Response('{"code":"PGRST202"}', { status: 404 }) : new Response('0')) })
  check('  …sin la migración, lo dice sin romper lo demás', sin.ok && /1498/.test(sin.parados), JSON.stringify(sin))
}

console.log('── 3. «Recuérdaselo» en el trato ──')
{
  const { ctx, page } = await abrir(false, 900)
  const errores = []
  page.on('pageerror', (e) => { if (!/ViewTransition/.test(String(e))) errores.push(String(e).slice(0, 160)) })
  await page.goto(`${BASE}/mi-coleccion.html?ver=cambios`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
  await page.click('[data-cruces-filtro="curso"]')
  await page.waitForTimeout(1200)
  await page.locator('#oferta-o1 > summary').click()
  await page.waitForTimeout(900)
  const dlg = page.locator('#oferta-o1 dialog')
  const toque = dlg.locator('.cp-t-toque')
  check('esperando a que Lauyks lo envíe, tres días quieto: «Lleva 3 días sin moverse» y «Recuérdaselo»', /Lleva 3 días sin moverse/.test(await toque.innerText().catch(() => '')) && (await toque.locator('[data-cp-accion="toque"]').isVisible()))
  check('  …en pequeño: no baja a la barra de abajo', (await dlg.locator('.cp-t-pie [data-cp-accion="toque"]').count()) === 0)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1498-toque.png` })
  await toque.locator('[data-cp-accion="toque"]').click()
  await page.waitForTimeout(1500)
  const t = await page.evaluate(() => ({ o: window.__TABLAS__.trade_offers.find((x) => x.id === 'o1'), m: window.__TABLAS__.private_messages.at(-1), n: window.__TABLAS__.user_notifications.at(-1) }))
  check('se apunta el toque, sin contar como movimiento', Boolean(t.o.toque_de_at) && Date.now() - new Date(t.o.updated_at).getTime() > 2 * 86400000)
  check('  …a Lauyks le llega el aviso y la línea en la conversación', t.n?.type === 'cambio_toque' && t.n.recipient_id === 'user-1' && /^Te recuerdo nuestro trato/.test(t.m?.body || ''))
  check('  …y ahora dice «Se lo has recordado a Lauyks», sin el botón', /Se lo has recordado a Lauyks/.test(await page.locator('#oferta-o1 dialog').innerText()) && (await page.locator('#oferta-o1 dialog [data-cp-accion="toque"]').count()) === 0)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 4. La migración, contra PostgreSQL ──')
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
const BD = 'prueba_1498'
const q = (s) => { const r = psql(['-At', '-d', BD, '-c', s]); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() } }
const mig = readFileSync(`${RAIZ}/supabase-migration-1498-cambio-toque.sql`, 'utf8')
check('sin tablas temporales ni comillas en los comentarios', !/create\s+temp(orary)?\s+table/i.test(mig) && !/--[^\n]*['"«»]/.test(mig))
const hay = psql(['-c', 'select 1'])
check('hay un PostgreSQL en /var/tmp:5433', hay.status === 0, hay.stderr)
if (hay.status === 0) {
  psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
  const A = '00000000-0000-0000-0000-0000000000a1', B = '00000000-0000-0000-0000-0000000000b1', X = '00000000-0000-0000-0000-0000000000f1'
  const O = '00000000-0000-0000-0000-000000000001', O2 = '00000000-0000-0000-0000-000000000002', O3 = '00000000-0000-0000-0000-000000000003'
  const r = psql(['-d', BD, '-c', `do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
    create table trade_offers (id uuid primary key, de uuid, para uuid, estado text, recibido_de_at timestamptz, recibido_para_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now());
    create table user_profiles (id uuid primary key, username text, display_name text);
    create table user_notifications (recipient_id uuid, type text, title text, body text, link text);
    create table avisos_log (oferta uuid, de uuid, para uuid, tipo text, titulo text, texto text);
    create function cambio_avisar(p_oferta uuid, p_de uuid, p_para uuid, p_tipo text, p_titulo text, p_texto text) returns void language sql as $f$ insert into avisos_log values (p_oferta, p_de, p_para, p_tipo, p_titulo, p_texto) $f$;
    insert into user_profiles values ('${A}', 'pingu', 'Pingu'), ('${B}', 'lauyks', 'Lauyks');
    insert into trade_offers (id, de, para, estado, recibido_de_at, updated_at) values
      ('${O}', '${A}', '${B}', 'aceptada', null, now() - interval '3 days'),
      ('${O2}', '${A}', '${B}', 'enviada', null, now() - interval '6 days'),
      ('${O3}', '${A}', '${B}', 'aceptada', now() - interval '6 days', now() - interval '6 days');`])
  check('el andamio carga', r.status === 0, r.stderr)
  const sentencias = mig.split(/;\s*\n(?=(?:create|alter|do|grant|revoke|drop|notify|--|\s*$))/i).map((x) => x.trim()).filter((x) => x && !/^(--[^\n]*\n?)+$/.test(x))
  let todas = true
  for (let v = 0; v < 2; v++) for (const st of sentencias) { const x = psql(['-d', BD, '-c', st.endsWith(';') ? st : st + ';']); if (x.status !== 0) { todas = false; console.log(x.stderr) } }
  check('la 1498 entra sentencia a sentencia, y otra vez encima', todas, sentencias.length)
  const como = (uid, sql) => q(`set prueba.uid = '${uid}'; ${sql}`)
  const t1 = como(B, `select (cambio_toque('${O}')).toque_para_at is not null`)
  check('Lauyks le da un toque a Pingu: su columna, el aviso y sin mover updated_at', /t$/.test(t1.out) && q(`select tipo || '|' || para from avisos_log`).out === `cambio_toque|${A}` && q(`select updated_at < now() - interval '2 days' from trade_offers where id = '${O}'`).out === 't', t1.err)
  check('  …otra vez el mismo día: no', !como(B, `select cambio_toque('${O}')`).ok)
  check('  …una propuesta sin contestar no la recuerda quien la recibe', !como(B, `select cambio_toque('${O2}')`).ok && como(A, `select cambio_toque('${O2}')`).ok)
  q(`update trade_offers set updated_at = now() - interval '1 day' where id = '${O}'`)
  check('  …con menos de dos días quieto: no', !como(A, `select cambio_toque('${O}')`).ok)
  check('  …ni alguien de fuera, ni anon', !como(X, `select cambio_toque('${O3}')`).ok && !q(`set role anon; select cambio_toque('${O3}')`).ok)
  // cambios_recordar: a las horas de Madrid que toquen (se fuerza la zona para la prueba no hace falta: se comprueba que avisa o que devuelve 0 fuera de hora).
  const hora = Number(q(`select extract(hour from (now() at time zone 'Europe/Madrid'))`).out)
  const n = q(`select cambios_recordar()`).out
  if (hora >= 10 && hora <= 21) {
    check('cambios_recordar: la propuesta parada avisa a quien la recibe; el trato, solo a quien no lo ha cerrado', n === '2' && q(`select string_agg(recipient_id || ':' || title, ' | ' order by title) from user_notifications`).out === `${B}:Tienes una propuesta de Pingu sin contestar | ${B}:Tu trato con Pingu lleva cinco días parado`, q(`select string_agg(recipient_id || ':' || title, ' | ') from user_notifications`).out)
    check('  …y una vez por parada', q(`select cambios_recordar()`).out === '0')
    q(`update trade_offers set updated_at = now() - interval '5 days', recordado_at = now() - interval '6 days' where id = '${O3}'`)
    check('  …si se movió y se vuelve a parar, otra vez', q(`select cambios_recordar()`).out === '1')
  } else {
    check('cambios_recordar fuera de 10 a 21 de Madrid no avisa', n === '0')
  }
  check('cambios_recordar no la llama nadie desde la web', !q(`set role authenticated; select cambios_recordar()`).ok)
  psql(['-c', `drop database if exists ${BD}`])
}

await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
