// Tanda 1500 — «Algo va mal» (PINGU eligió lo recomendado de «Tratos: más
// mejoras»). Se mira:
//   · `puedeAvisarProblema` (aceptado sin aviso, o hecho hace menos de 14 días)
//     y `estadoDe` en revisión;
//   · en el «⋯» del trato, «Algo va mal», su hoja con los motivos y, al
//     avisar, el reporte, la línea en la conversación y «En revisión»;
//   · la migración contra PostgreSQL: `cambio_problema`, el disparador que
//     no deja cerrar un trato en revisión y `cambio_problema_resolver` solo
//     para el admin.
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
  oferta('o1', { de: 'admin-1', para: 'user-1', estado: 'aceptada', aceptada_at: hace(100), dinero: 50, dinero_paga: 'de', dinero_como: 'bizum', envio_tipo: 'normal', envio_precio: 7.06, pagado_de_at: hace(80), recibido_para_at: hace(72), updated_at: hace(72), toque_de_at: null, toque_para_at: null, problema_at: null, problema_de: null }),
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




console.log('── 1. Cuándo se puede avisar (puro) ──')
const P = await import(`${RAIZ}/js/cambio-propuesta-puro.js`)
{
  const ya = Date.parse('2026-11-30T12:00:00Z')
  const d = (dias) => new Date(ya - dias * 86400000).toISOString()
  const o = { de: 'yo', para: 'el', estado: 'aceptada', problema_at: null, problema_de: null, items: [] }
  check('aceptado y sin avisar: sí', P.puedeAvisarProblema(o, ya))
  check('ya avisado: no (está en revisión)', !P.puedeAvisarProblema({ ...o, problema_at: d(1) }, ya))
  check('hecho hace 10 días: sí; hace 20: no', P.puedeAvisarProblema({ ...o, estado: 'hecha', hecha_at: d(10) }, ya) && !P.puedeAvisarProblema({ ...o, estado: 'hecha', hecha_at: d(20) }, ya))
  check('una propuesta sin aceptar, o sin la migración: no', !P.puedeAvisarProblema({ ...o, estado: 'enviada' }, ya) && !P.puedeAvisarProblema({ de: 'yo', para: 'el', estado: 'aceptada' }, ya))
  const e = P.estadoDe({ ...o, problema_at: d(1), problema_de: 'el' }, 'yo', 'Lauyks')
  check('en revisión: «Lauyks nos ha avisado de un problema…», solo Anular', e.corto === 'En revisión' && /^Lauyks nos ha avisado de un problema/.test(e.frase) && e.acciones.join() === 'anular', JSON.stringify(e))
  const M = await import(`${RAIZ}/js/mensajes-puro.js`)
  check('en Mensajes, «Lauyks ha avisado a PokeDoc de un problema»', M.propuestaDe({ body: 'He avisado a PokeDoc de un problema con el trato: no me ha llegado.' })?.evento === 'cambio_problema' && M.fraseDeEvento('cambio_problema', { mia: false, nombre: 'Lauyks' })[0] === 'Lauyks ha avisado a PokeDoc de un problema')
}

console.log('── 2. «Algo va mal» en el trato ──')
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
  const dlg = page.locator('#oferta-o1 dialog.cp-trato-dialogo')
  await dlg.locator('.cp-dlg-cab [data-cp-mas]').click()
  await page.waitForTimeout(200)
  check('en el «⋯», «Algo va mal»', await dlg.locator('[data-cp-problema]').isVisible())
  await dlg.locator('[data-cp-problema]').click()
  await page.waitForTimeout(400)
  const hoja = page.locator('#cpProblema')
  check('  …abre su hoja con los cinco motivos', (await hoja.evaluate((d) => d.open)) && (await hoja.locator('input[name="cpMotivo"]').count()) === 5)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1500-hoja.png` })
  await hoja.locator('input[value="no_llega"]').check()
  await hoja.locator('[data-cp-problema-texto]').fill('Hace una semana que me dijo que lo enviaba.')
  await hoja.locator('[data-r="si"]').click()
  await page.waitForTimeout(1600)
  const t = await page.evaluate(() => ({ o: window.__TABLAS__.trade_offers.find((x) => x.id === 'o1'), r: (window.__TABLAS__.content_reports || []).at(-1), m: window.__TABLAS__.private_messages.at(-1) }))
  check('el reporte llega a moderación con el motivo y la línea', t.r?.content_type === 'trade_offer' && t.r.content_id === 'o1' && t.r.reason === 'No me ha llegado: Hace una semana que me dijo que lo enviaba.', JSON.stringify(t.r))
  check('  …el trato, en revisión, y a Lauyks le llega en la conversación', Boolean(t.o.problema_at) && /^He avisado a PokeDoc de un problema con el trato: no me ha llegado/.test(t.m?.body || ''))
  await page.locator('#oferta-o1 > summary').click().catch(() => {})
  await page.waitForTimeout(900)
  const tit = (await page.locator('#oferta-o1 dialog .cp-t-ahora-tit').textContent().catch(() => '')).trim()
  check('  …y el trato dice «En revisión»', tit === 'En revisión', tit)
  check('sin errores', errores.length === 0, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. La migración, contra PostgreSQL ──')
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
const BD = 'prueba_1500'
const q = (s) => { const r = psql(['-At', '-d', BD, '-c', s]); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() } }
const mig = readFileSync(`${RAIZ}/supabase-migration-1500-cambio-problema.sql`, 'utf8')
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
    create function is_admin() returns boolean language sql stable as $f$ select coalesce(current_setting('prueba.admin', true), '') = 'si' $f$;
    create table trade_offers (id uuid primary key, de uuid, para uuid, estado text, hecha_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now());
    create table content_reports (id uuid primary key default gen_random_uuid(), reporter_id uuid not null, content_type text not null, content_id uuid not null, reason text, status text not null default 'pending', created_at timestamptz default now(),
      constraint content_reports_content_type_check check (content_type in ('guide', 'private_message')));
    create table avisos_log (oferta uuid, de uuid, para uuid, tipo text, titulo text, texto text);
    create function cambio_avisar(p_oferta uuid, p_de uuid, p_para uuid, p_tipo text, p_titulo text, p_texto text) returns void language sql as $f$ insert into avisos_log values (p_oferta, p_de, p_para, p_tipo, p_titulo, p_texto) $f$;
    insert into content_reports (reporter_id, content_type, content_id) values ('${X}', 'guide', '${X}');
    insert into trade_offers (id, de, para, estado, hecha_at) values ('${O}', '${A}', '${B}', 'aceptada', null), ('${O2}', '${A}', '${B}', 'hecha', now() - interval '5 days'), ('${O3}', '${A}', '${B}', 'enviada', null);`])
  check('el andamio carga', r.status === 0, r.stderr)
  const sentencias = mig.split(/;\s*\n(?=(?:create|alter|do|grant|revoke|drop|notify|--|\s*$))/i).map((x) => x.trim()).filter((x) => x && !/^(--[^\n]*\n?)+$/.test(x))
  let todas = true
  for (let v = 0; v < 2; v++) for (const st of sentencias) { const x = psql(['-d', BD, '-c', st.endsWith(';') ? st : st + ';']); if (x.status !== 0) { todas = false; console.log(x.stderr) } }
  check('la 1500 entra sentencia a sentencia, y otra vez encima (con reportes de antes)', todas, sentencias.length)
  const como = (uid, sql) => q(`set prueba.uid = '${uid}'; ${sql}`)
  const p1 = como(A, `select (cambio_problema('${O}', 'no_llega', 'Hace una semana')).problema_at is not null`)
  check('Pingu avisa: en revisión, su reporte y el aviso a Lauyks', /t$/.test(p1.out) && q(`select reason from content_reports where content_type = 'trade_offer'`).out === 'No me ha llegado: Hace una semana' && q(`select tipo || '|' || para from avisos_log`).out === `cambio_problema|${B}`, p1.err)
  check('  …dos veces el mismo trato en revisión: no', !como(B, `select cambio_problema('${O}', 'no_paga', null)`).ok)
  const cierra = q(`update trade_offers set estado = 'hecha' where id = '${O}'`)
  check('en revisión NO se puede cerrar (el disparador)', !cierra.ok && /revisión/.test(cierra.err), cierra.err)
  check('  …pero sí anular', q(`update trade_offers set estado = 'anulada' where id = '${O}'; update trade_offers set estado = 'aceptada' where id = '${O}'`).ok)
  check('un trato hecho hace 5 días se puede reportar, sin congelar nada', como(B, `select (cambio_problema('${O2}', 'no_es', null)).problema_at is null`).out === 't')
  check('una propuesta sin aceptar, un motivo inventado o alguien de fuera: no', !como(A, `select cambio_problema('${O3}', 'no_llega', null)`).ok && !como(A, `select cambio_problema('${O2}', 'lo_que_sea', null)`).ok && !como(X, `select cambio_problema('${O2}', 'otro', null)`).ok)
  check('sacarlo de revisión solo lo hace el admin', !como(A, `select cambio_problema_resolver('${O}')`).ok)
  const res = q(`set prueba.admin = 'si'; select cambio_problema_resolver('${O}')`)
  check('  …y el admin sí: fuera de revisión y su reporte revisado', res.ok && q(`select problema_at is null from trade_offers where id = '${O}'`).out === 't' && q(`select status from content_reports where content_id = '${O}'`).out === 'reviewed', res.err)
  check('  …ya se puede cerrar', q(`update trade_offers set estado = 'hecha' where id = '${O}'`).ok)
  check('el tipo trade_offer cabe en content_reports', q(`select count(*) from content_reports where content_type = 'trade_offer'`).out === '2')
  psql(['-c', `drop database if exists ${BD}`])
}

await browser.close()
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
