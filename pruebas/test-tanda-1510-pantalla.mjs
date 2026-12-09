// Tanda 1510 — Lo nuevo, marcado (PINGU: «dale con lo recomendado» de «Lo
// nuevo, marcado»). Se mira:
//   · lo puro: `cruces-nuevos.js` (lo nuevo desde la última vez y lo que
//     señalan los avisos), el número de Colección con `trade_busca`, la
//     campana que los junta y lo que entra en la franja;
//   · la migración contra PostgreSQL: el aviso de siempre con el nombre y
//     `#cruce-<id>`, el nuevo `trade_busca` (uno por carta sin leer, se
//     apaga, ni a baneados ni del mismo idioma distinto) y que un fallo del
//     aviso no tumba apuntar la carta;
//   · Cruces en el móvil y el PC: la franja con «Ver», «Nuevo» en Íker (por
//     el aviso) y en Dani (no estaba la última vez), y nada la segunda vez;
//   · la franja en otra página, arriba del main, y el foro fuera.
import { spawnSync } from 'child_process'
import { readFileSync } from 'fs'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const CAPS = process.env.PD_CAPS || ''

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 280) : ''}`)
}
const BASE = process.env.PD_BASE || 'http://localhost:8892'

const SETS = [
  { id: 'swsh7', name: 'Cielos Evolutivos', serie_id: 'swsh', market: 'WEST', release_date: '2021-08-27', card_count_official: 203 },
  { id: 'sv3pt5', name: '151', serie_id: 'sv', market: 'WEST', release_date: '2023-09-22', card_count_official: 165, tcg_online_code: 'MEW' },
  { id: 'sv8', name: 'Chispas Fulgurantes', serie_id: 'sv', market: 'WEST', release_date: '2024-11-08', card_count_official: 191 },
  { id: 'sv2', name: 'Evoluciones en Paldea', serie_id: 'sv', market: 'WEST', release_date: '2023-06-09', card_count_official: 193 },
  { id: 'SV2a', name: 'ポケモンカード151', name_en: 'Pokémon Card 151', serie_id: 'sv', market: 'JP', release_date: '2023-06-16', card_count_official: 165 },
]
const setDe = (id) => SETS.find((s) => s.id === id)
const carta = (id, set, n, nombre, extra = {}) => ({ id, market: setDe(set).market, set_id: set, local_id: String(n), name: nombre, name_es: nombre, image_path: `x/${id}`, rarity: 'Rare', category: 'Pokemon', variants: { normal: true }, tcg_sets: { id: set, name: setDe(set).name, serie_id: setDe(set).serie_id, release_date: setDe(set).release_date }, ...extra })
const CARTAS = [carta('swsh7-215', 'swsh7', 215, 'Umbreon VMAX'), carta('sv3pt5-199', 'sv3pt5', 199, 'Charizard ex'), carta('sv8-238', 'sv8', 238, 'Pikachu ex'), carta('sv2-269', 'sv2', 269, 'Iono'), carta('sv3pt5-151', 'sv3pt5', 151, 'Mew ex'), carta('swsh7-1', 'swsh7', 1, 'Mew'), carta('SV2a-201', 'SV2a', 201, 'リザードン', { name_en: 'Charizard' })]
const U = (n) => `user-${n}`
const PERFILES = [{ id: 'admin-1', username: 'pingu' }, { id: U(1), username: 'lucia_tcg', display_name: 'Lucía' }, { id: U(2), username: 'danipoke', display_name: 'Dani' }, { id: U(3), username: 'marta.jp', display_name: 'Marta' }, { id: U(4), username: 'iker_ex', display_name: 'Íker' }, { id: U(5), username: 'malo', is_banned: true }]
const hace = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const linea = (id, user, card, idioma, cambio, h, o = {}) => ({ id, user_id: user, card_id: card, market: card.startsWith('SV2a') ? 'JP' : 'WEST', cantidad: Math.max(1, cambio), cambio, idioma, estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: hace(h), ...o })
// Yo (admin-1) doy Mew ex; Lucía busca Mew ex, así que con ella hay cruce.
const COLECCION = [
  linea('m1', 'admin-1', 'sv3pt5-151', 'es', 1, 1),
  linea('o1', U(1), 'swsh7-215', 'es', 1, 2), linea('o2', U(4), 'swsh7-215', 'en', 1, 3), linea('o3', U(2), 'sv3pt5-199', 'es', 1, 5),
  linea('o4', U(2), 'sv2-269', 'es', 1, 6), linea('o5', U(3), 'sv2-269', 'fr', 2, 7), linea('o6', U(1), 'sv2-269', 'es', 1, 8),
  linea('o7', U(4), 'sv8-238', 'es', 1, 9), linea('o8', U(3), 'SV2a-201', 'ja', 1, 1),
  // La da un baneado y otra con cambio 0: ninguna de las dos sale.
  linea('o9', U(5), 'swsh7-1', 'es', 1, 1), linea('o10', U(4), 'swsh7-1', 'es', 0, 1),
]
const DESEOS = [{ id: 'd1', user_id: 'admin-1', card_id: 'swsh7-215', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' }, { id: 'd2', user_id: U(1), card_id: 'sv3pt5-151', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' }]
const PRECIOS = [{ card_id: 'swsh7-215', cm_low: 612 }, { card_id: 'sv3pt5-199', cm_low: 118.5 }, { card_id: 'sv8-238', cm_low: 84.9 }, { card_id: 'sv2-269', cm_low: 42 }]

const browser = await chromium.launch()
async function abrir({ movil = false, sesion = true, ancho = 1440, extra = {} } = {}) {
  // Sin service worker: el de la web (745) contesta antes que `route` y la
  // prueba no vería a dónde se va al escribir.
  const ctx = await browser.newContext({ ...(movil ? { ...devices['iPhone 13'] } : { viewport: { width: ancho, height: 900 } }), locale: 'es-ES', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    window.__FAKE_SESSION__ = d.sesion ? 'admin-1' : 'none'
    window.__FAKE_SETS__ = d.SETS
    window.__FAKE_CARTAS__ = d.CARTAS
    window.__FAKE_COLECCION__ = d.COLECCION
    window.__FAKE_DESEOS__ = d.DESEOS
    window.__FAKE_PERFILES__ = d.PERFILES
    window.__FAKE_PRECIOS__ = d.PRECIOS
    Object.assign(window, d.extra)
  }, { SETS, CARTAS, COLECCION, DESEOS, PERFILES, PRECIOS, sesion, extra })
  await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="#5b8fd1"/></svg>' }))
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  // A dónde se va al escribir o al registrarse, sin irse de verdad.
  await ctx.route(/\/(mensajes|auth)\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>fuera</title>' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  return { ctx, page, errores }
}
const ir = async (page, ruta = '/mi-coleccion.html?ver=mercado') => {
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2200)
}

const MIA = [
  { id: 'm1', user_id: 'admin-1', card_id: 'sv3pt5-151', market: 'WEST', cantidad: 1, cambio: 1, idioma: 'es', estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-07T10:00:00Z' },
  { id: 'm2', user_id: 'admin-1', card_id: 'sv2-269', market: 'WEST', cantidad: 3, cambio: 1, idioma: 'es', estado: 'EX', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-07T09:00:00Z' },
  { id: 'm3', user_id: 'admin-1', card_id: 'sv8-238', market: 'WEST', cantidad: 2, cambio: 0, idioma: 'es', estado: 'NM', variante: 'normal', created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-07T09:00:00Z' },
]
const OTRAS = COLECCION.filter((l) => l.user_id !== 'admin-1')
const BUSCAN = [
  { id: 'd1', user_id: 'admin-1', card_id: 'swsh7-215', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
  { id: 'd2', user_id: 'user-1', card_id: 'sv3pt5-151', idioma: null, prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
  { id: 'd3', user_id: 'user-2', card_id: 'sv2-269', idioma: 'es', prioridad: 1, created_at: '2026-10-05T10:00:00Z' },
]
const extra = { __FAKE_PRECIOS__: [...PRECIOS, { card_id: 'sv3pt5-151', cm_low: 21.4 }], __FAKE_COLECCION__: [...MIA, ...OTRAS], __FAKE_DESEOS__: BUSCAN, __FAKE_SEGUIDOS__: [{ following_id: 'user-2' }] }



console.log('── 1. Lo puro ──')
{
  const N = await import(`${RAIZ}/js/mi-coleccion/cruces-nuevos.js`)
  const f = (card_id, idioma = 'es', variante = 'normal') => ({ card_id, idioma, variante })
  const gente = [
    { user_id: 'a', teDa: [f('c1')], leDas: [f('c2')] },
    { user_id: 'b', teDa: [], leDas: [f('c3'), f('c4')] },
    { user_id: 'c', teDa: [f('c1', 'en')], leDas: [] },
  ]
  const foto = N.fotoDeCruces(gente)
  check('la foto guarda cada carta con su lado, idioma y versión', JSON.stringify(foto.a) === '["da:c1:es:normal","busca:c2:es:normal"]', JSON.stringify(foto))
  check('la primera vez (sin foto) no hay nada nuevo', N.nuevosDesde(gente, null).size === 0)
  const antes = { a: foto.a, b: ['busca:c3:es:normal'] }
  const d = N.nuevosDesde(gente, antes)
  check('lo nuevo desde la última vez: la carta nueva de b y c entera; a nada', !d.has('a') && [...d.get('b')].join() === 'busca:c4:es:normal' && [...d.get('c')].join() === 'da:c1:en:normal', JSON.stringify([...d].map(([k, v]) => [k, [...v]])))
  const nombre = (x) => ({ c1: 'Umbreon VMAX', c2: 'Mew ex', c3: 'Iono', c4: 'Pikachu ex' })[x.card_id]
  const conAncla = N.nuevosPorAvisos(gente, [{ type: 'trade_match', body: 'Umbreon VMAX', link: '/mi-coleccion?ver=cambios#cruce-c' }], nombre)
  check('un aviso con #cruce-<id> marca a ESA persona y su carta (no a quien también la da)', conAncla.size === 1 && [...conAncla.get('c')].join() === 'da:c1:en:normal')
  const viejo = N.nuevosPorAvisos(gente, [{ type: 'trade_match_seguido', body: 'Umbreon VMAX', link: '/mi-coleccion?ver=cambios' }], nombre)
  check('  …uno de antes (sin ancla) marca a quien la da en ese lado', [...viejo.keys()].sort().join() === 'a,c')
  const busca = N.nuevosPorAvisos(gente, [{ type: 'trade_busca', body: 'Pikachu ex', link: '/mi-coleccion?ver=cambios#cruce-b' }, { type: 'forum_reply', body: 'x', link: '/tema/1' }], nombre)
  check('  …«busca una carta que das» marca su lado; lo que no es de cruces, nada', busca.size === 1 && [...busca.get('b')].join() === 'busca:c4:es:normal')
  const sola = N.nuevosPorAvisos(gente, [{ type: 'trade_busca', body: 'Otra', link: '#cruce-a' }], nombre)
  check('  …con la persona y sin carta que case, la persona sola', sola.has('a') && sola.get('a').size === 0)
  const m = N.marcarNuevos(gente, d, conAncla)
  check('marcar: los nuevos arriba, en su orden; los demás igual', m.map((p) => p.user_id).join() === 'b,c,a' && m[0].nuevo && !m[2].nuevo)
  check('  …y la carta nueva delante en su lado (no se esconde en el «+N»)', m[0].leDas[0].card_id === 'c4')
  check('  …sin nada nuevo, la misma lista', N.marcarNuevos(gente, new Map()) === gente)
  const S = await import(`${RAIZ}/js/numeros-seccion.js`)
  check('trade_busca es de Colección y cuenta en Cruces (el ancla no estorba)', S.seccionDeAviso('trade_busca') === 'Colección' && S.cuentasDeSecciones([{ type: 'trade_busca', link: '/mi-coleccion?ver=cambios#cruce-b' }]).paginas.cruces === 1)
  check('  …y se da por leído en Cruces', S.casaConLaPagina('/mi-coleccion?ver=cambios#cruce-b', { pathname: '/mi-coleccion', search: '?ver=cambios', host: 'x' }))
  check('a la franja va todo menos el foro, los torneos y los privados (ya lo enseñan en su sitio)', S.entraEnLoNuevo({ type: 'trade_busca' }) && S.entraEnLoNuevo({ type: 'cambio_aceptado' }) && S.entraEnLoNuevo({ type: 'aviso_equipo' }) && !S.entraEnLoNuevo({ type: 'forum_reply' }) && !S.entraEnLoNuevo({ type: 'torneo_ronda' }) && !S.entraEnLoNuevo({ type: 'private_message' }))
  const G = await import(`${RAIZ}/js/avisos-grupos.js`)
  const ahora = new Date().toISOString()
  const g = G.agruparAvisos([{ id: 1, type: 'trade_busca', title: '@a busca una carta que das', body: 'Iono', link: '/mi-coleccion?ver=cambios#cruce-a', created_at: ahora }, { id: 2, type: 'trade_busca', title: '@b busca una carta que das', body: 'Mew', link: '/mi-coleccion?ver=cambios#cruce-b', created_at: ahora }])
  check('la campana junta los «busca» aunque cada uno lleve su ancla', g[0].grupos.length === 1 && g[0].grupos[0].titulo === '2 personas buscan cartas que das', JSON.stringify(g[0].grupos.map((x) => x.titulo)))
  const P = await import(`${RAIZ}/js/avisos-prefs.js`)
  check('se apaga en Ajustes (campanita y tabla de avisos)', P.GRUPOS_CAMPANITA.some((x) => x.tipos.includes('trade_busca')) && P.SECCIONES_AVISOS.flatMap((s) => s.filas).some((x) => x.tipos.includes('trade_busca')) && /trade_busca:/.test(readFileSync(`${RAIZ}/js/notifications.js`, 'utf8')))
  const L = await import(`${RAIZ}/js/lo-nuevo.js`)
  check('la franja: el ancla del enlace y la línea con el @nombre en negrita, escapada', L.anclaDe('/x?ver=cambios#cruce-u1') === 'cruce-u1' && L.anclaDe('/torneos') === '' && L.lineaHtml({ title: '@iker da una carta que buscas', body: 'Umbreon <VMAX>' }) === '<b>@iker</b> da una carta que buscas: Umbreon &lt;VMAX&gt;', L.lineaHtml({ title: '@iker da una carta que buscas', body: 'Umbreon <VMAX>' }))
}

console.log('── 2. La migración, contra PostgreSQL ──')
{
  const mig = readFileSync(`${RAIZ}/supabase-migration-1510-cruces-con-nombre.sql`, 'utf8')
  check('sin comillas en los comentarios (el editor de Supabase)', !mig.split('\n').filter((l) => /^\s*--/.test(l)).some((l) => /['"«»]/.test(l)))
  const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
  const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
  const BD = 'prueba_1510'
  const q = (s) => { const r = psql(['-At', '-d', BD, '-c', s]); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() } }
  const hay = psql(['-c', 'select 1'])
  check('hay un PostgreSQL en /var/tmp:5433 (si no: pg_ctl -D /var/tmp/pg364 -o "-p 5433 -k /var/tmp" start)', hay.status === 0, hay.stderr)
  if (hay.status === 0) {
    psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
    const PI = '00000000-0000-0000-0000-0000000000a1', IK = '00000000-0000-0000-0000-0000000000a2', DA = '00000000-0000-0000-0000-0000000000a3', MA = '00000000-0000-0000-0000-0000000000a4', LU = '00000000-0000-0000-0000-0000000000a5'
    const r = psql(['-d', BD, '-c', `do $$ begin create role anon; exception when duplicate_object then null; end $$;
      do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
      create table tcg_cards (id text, market text default 'WEST', name text, name_es text);
      create table user_profiles (id uuid primary key, username text, is_banned boolean default false, notification_prefs_disabled text[] default '{}');
      create table user_follows (follower_id uuid, following_id uuid);
      create table user_wants (id uuid primary key default gen_random_uuid(), user_id uuid, card_id text, idioma text, variante text, prioridad int default 1, created_at timestamptz default now());
      create table user_collection (id uuid primary key default gen_random_uuid(), user_id uuid, card_id text, idioma text default 'es', variante text default 'normal', cambio int default 0);
      create table user_notifications (id uuid primary key default gen_random_uuid(), recipient_id uuid, type text, title text, body text, link text, read_at timestamptz, created_at timestamptz default now());
      insert into tcg_cards values ('swsh7-215', 'WEST', 'Umbreon VMAX', null), ('sv2-269', 'WEST', 'Iono', 'Iono'), ('sv8-238', 'WEST', 'Pikachu ex', null);
      insert into user_profiles (id, username) values ('${PI}', 'pingu'), ('${IK}', 'iker'), ('${DA}', 'dani'), ('${LU}', 'lucia');
      insert into user_profiles (id, username, is_banned) values ('${MA}', 'malo', true);`])
    check('el andamio carga', r.status === 0, r.stderr)
    const sentencias = mig.split(/;\s*\n(?=(?:create|alter|do|grant|revoke|drop|notify|--|\s*$))/i).map((x) => x.trim()).filter((x) => x && !/^(--[^\n]*\n?)+$/.test(x))
    let todas = true
    for (let v = 0; v < 2; v++) for (const st of sentencias) { const x = psql(['-d', BD, '-c', st.endsWith(';') ? st : st + ';']); if (x.status !== 0) { todas = false; console.log(x.stderr) } }
    check('la 1510 entra sentencia a sentencia, y otra vez encima', todas, sentencias.length)
    // El disparador de siempre ya existe en la base real; aquí se crea tras la migración.
    q('create trigger intercambios_avisar after insert or update of cambio on user_collection for each row execute function public.intercambios_avisar()')
    // Pingu busca Umbreon; Íker la pone para cambio.
    q(`insert into user_wants (user_id, card_id) values ('${PI}', 'swsh7-215')`)
    q(`insert into user_collection (user_id, card_id, cambio) values ('${IK}', 'swsh7-215', 1)`)
    const a1 = q(`select type || '|' || title || '|' || body || '|' || link from user_notifications where recipient_id = '${PI}'`)
    check('el aviso de siempre dice quién y lleva #cruce-<id>', a1.out === `trade_match|@iker da una carta que buscas|Umbreon VMAX|/mi-coleccion?ver=cambios#cruce-${IK}`, a1.out || a1.err)
    q(`delete from user_notifications`)
    q(`insert into user_follows values ('${PI}', '${LU}')`)
    q(`insert into user_collection (user_id, card_id, cambio) values ('${LU}', 'swsh7-215', 1)`)
    check('  …y a quien sigues, como antes pero con su nombre', q(`select type || '|' || title from user_notifications`).out === 'trade_match_seguido|@lucia, a quien sigues, da una carta que buscas')
    q(`delete from user_notifications`)
    // Pingu da Iono; Dani la apunta.
    q(`insert into user_collection (user_id, card_id, cambio) values ('${PI}', 'sv2-269', 1)`)
    q(`insert into user_wants (user_id, card_id) values ('${DA}', 'sv2-269')`)
    const a2 = q(`select type || '|' || title || '|' || body || '|' || link from user_notifications where recipient_id = '${PI}'`)
    check('trade_busca: «@dani busca una carta que das», la carta y #cruce-<id>', a2.out === `trade_busca|@dani busca una carta que das|Iono|/mi-coleccion?ver=cambios#cruce-${DA}`, a2.out || a2.err)
    q(`insert into user_wants (user_id, card_id) values ('${LU}', 'sv2-269')`)
    check('  …otra persona con la misma carta y el aviso sin leer: no se repite', q(`select count(*) from user_notifications where type = 'trade_busca'`).out === '1')
    q(`update user_notifications set read_at = now()`)
    q(`delete from user_wants where user_id = '${LU}'`)
    q(`insert into user_wants (user_id, card_id) values ('${LU}', 'sv2-269')`)
    check('  …leído, el siguiente sí avisa', q(`select count(*) from user_notifications where type = 'trade_busca' and read_at is null`).out === '1')
    q(`delete from user_notifications`)
    q(`insert into user_wants (user_id, card_id) values ('${MA}', 'sv2-269')`)
    q(`insert into user_wants (user_id, card_id, idioma) values ('${IK}', 'sv2-269', 'ja')`)
    q(`insert into user_wants (user_id, card_id) values ('${PI}', 'sv2-269')`)
    check('  …ni si quien la busca está baneado, ni en otro idioma, ni la tuya propia', q(`select count(*) from user_notifications`).out === '0')
    q(`update user_profiles set notification_prefs_disabled = '{trade_busca}' where id = '${PI}'`)
    q(`delete from user_wants where user_id = '${DA}'`)
    q(`insert into user_wants (user_id, card_id) values ('${DA}', 'sv2-269')`)
    check('  …y apagado en Ajustes, nada', q(`select count(*) from user_notifications`).out === '0')
    q('alter table user_notifications rename to user_notifications_fuera')
    q(`update user_profiles set notification_prefs_disabled = '{}'`)
    const w = q(`insert into user_wants (user_id, card_id) values ('${LU}', 'sv8-238'); insert into user_wants (user_id, card_id) values ('${IK}', 'sv2-269') returning 1`)
    const c = q(`insert into user_collection (user_id, card_id, cambio) values ('${DA}', 'sv8-238', 2) returning 1`)
    check('si el aviso falla, apuntar o dar la carta sale igual', w.ok && c.ok, w.err || c.err)
    psql(['-c', `drop database if exists ${BD}`])
  }
}

const NOTI = (o) => ({ id: `n-${o.id}`, recipient_id: 'admin-1', read_at: null, created_at: new Date().toISOString(), ...o })
// Lo que vio la última vez: todo menos Dani (user-2). Íker ya estaba: a él lo
// marca solo el aviso.
const ANTES = { 'user-1': ['da:swsh7-215:es:normal', 'busca:sv3pt5-151:es:holo'], 'user-4': ['da:swsh7-215:en:normal'] }
const sembrarAntes = (antes) => {
  if (localStorage.getItem('pd-semilla-1510')) return
  localStorage.setItem('pd-semilla-1510', '1')
  if (antes) localStorage.setItem('pd-cruces-vistos:admin-1', JSON.stringify(antes))
}
const marcas = (page) => page.evaluate(() => ({
  franja: Boolean(document.querySelector('#mcCambiosPanel [data-lo-nuevo-sitio] .lo-nuevo')),
  lineas: [...document.querySelectorAll('.lo-nuevo-lista li')].map((li) => ({ html: li.querySelector('.lo-nuevo-texto')?.innerHTML, ir: li.querySelector('[data-lo-nuevo-ir]')?.dataset.loNuevoIr || '' })),
  orden: [...document.querySelectorAll('.mc-cruces-rejilla > [data-cruce]')].map((c) => c.dataset.cruce + (c.classList.contains('es-nuevo') ? '*' : '')),
  chapas: [...document.querySelectorAll('.mc-cruce-nuevo')].length,
  nuevas: [...document.querySelectorAll('.mc-cruce-carta.es-nueva')].map((a) => a.closest('[data-cruce]').dataset.cruce + ':' + a.dataset.carta),
  ancho: document.documentElement.scrollWidth - innerWidth,
}))

for (const movil of [false, true]) {
  console.log(`── ${movil ? '4' : '3'}. Cruces (${movil ? 'móvil' : 'PC'}) ──`)
  const { ctx, page, errores } = await abrir({ movil, extra: { ...extra, __FAKE_NOTIFICACIONES__: [NOTI({ id: 1, type: 'trade_match', title: '@iker_ex da una carta que buscas', body: 'Umbreon VMAX', link: '/mi-coleccion?ver=cambios#cruce-user-4' })] } })
  await page.addInitScript(sembrarAntes, ANTES)
  await ir(page, '/mi-coleccion.html?ver=cambios')
  await page.waitForTimeout(1500)
  let m = await marcas(page)
  check('la franja de lo nuevo, en su sitio de Cruces, con el aviso y su «Ver»', m.franja && m.lineas.length === 1 && m.lineas[0].html === '<b>@iker_ex</b> da una carta que buscas: Umbreon VMAX' && m.lineas[0].ir === 'cruce-user-4', JSON.stringify(m.lineas))
  check('Íker (el aviso) y Dani (no estaba la última vez) arriba con «Nuevo»; Lucía, no', m.orden.join() === 'user-2*,user-4*,user-1' && m.chapas === 2, m.orden.join())
  check('  …y la carta concreta de cada uno, «Nueva»', m.nuevas.sort().join() === 'user-2:sv2-269,user-4:swsh7-215', m.nuevas.join())
  check('el aviso se ha dado por leído', await page.evaluate(() => window.__TABLAS__.user_notifications.find((n) => n.id === 'n-1')?.read_at != null) || await page.evaluate(() => !(window.__pdAvisos || []).some((n) => n.id === 'n-1')))
  check('lo de ahora queda apuntado para la próxima vez', await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('pd-cruces-vistos:admin-1') || '{}')).sort().join()) === 'user-1,user-2,user-4')
  if (movil) check('en el móvil no se sale por los lados', m.ancho <= 0, m.ancho)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1510-cruces-${movil ? 'movil' : 'pc'}.png` })
  // «Ver» con la persona escondida por un filtro: vuelve a Todos y la ilumina.
  await page.locator('[data-cruces-filtro="cambio"]:visible').first().click()
  await page.waitForTimeout(600)
  m = await marcas(page)
  check('al repintar (Cambiáis, que era Perfectos hasta la 1548), la franja sigue y «Nuevo» también', m.franja && m.orden.join() === 'user-1', m.orden.join())
  await page.locator('[data-lo-nuevo-ir]').first().click()
  await page.waitForTimeout(900)
  const luz = await page.evaluate(() => ({ filtro: document.querySelector('[data-cruces-filtro="todos"]')?.getAttribute('aria-pressed'), luz: document.querySelector('[data-cruce="user-4"]')?.classList.contains('lo-nuevo-luz') }))
  check('«Ver» vuelve a Todos e ilumina a Íker', luz.filtro === 'true' && luz.luz, JSON.stringify(luz))
  await page.click('[data-lo-nuevo-vale]')
  await page.locator('[data-cruces-filtro="todos"]:visible').first().click()
  await page.waitForTimeout(500)
  check('«Entendido» la quita, y repintar no la trae', !(await page.$('.lo-nuevo')))
  check('sin errores', !errores.length, errores.join(' | '))
  // Otra visita: lo de antes ya es lo que había, y sin aviso.
  await page.evaluate(() => { window.__FAKE_NOTIFICACIONES__ = [] })
  await ctx.addInitScript(() => { window.__FAKE_NOTIFICACIONES__ = [] })
  await ir(page, '/mi-coleccion.html?ver=cambios')
  await page.waitForTimeout(1200)
  m = await marcas(page)
  check('la vez siguiente, sin nada nuevo: ni franja ni «Nuevo»', !m.franja && m.chapas === 0 && !m.nuevas.length, JSON.stringify(m))
  await ctx.close()
}

console.log('── 5. La primera vez, sin aviso: nada marcado ──')
{
  const { ctx, page, errores } = await abrir({ extra })
  await ir(page, '/mi-coleccion.html?ver=cambios')
  await page.waitForTimeout(1200)
  const m = await marcas(page)
  check('sin foto de antes no hay nada «Nuevo» (todo lo sería)', m.chapas === 0 && !m.franja && m.orden.length === 3, JSON.stringify(m))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 6. La franja en otra página, y el foro y los torneos fuera ──')
{
  const { ctx, page, errores } = await abrir({ movil: true, extra: { ...extra, __FAKE_NOTIFICACIONES__: [NOTI({ id: 7, type: 'aviso_equipo', title: 'Ya puedes guardar tus lanzamientos', body: 'Te avisamos el día que salen', link: '/lanzamientos' }), NOTI({ id: 8, type: 'forum_reply', title: 'Te han respondido', body: null, link: '/lanzamientos' }), NOTI({ id: 9, type: 'torneo_apertura', title: 'Inscripciones abiertas', body: null, link: '/lanzamientos' })] } })
  await ir(page, '/lanzamientos')
  await page.waitForTimeout(1500)
  const f = await page.evaluate(() => {
    const c = document.querySelector('.lo-nuevo')
    return c && { arriba: c.parentElement?.tagName === 'MAIN' && c.parentElement.firstElementChild === c, lineas: [...c.querySelectorAll('.lo-nuevo-texto')].map((x) => x.textContent), ver: c.querySelectorAll('[data-lo-nuevo-ir]').length, alto: Math.round(c.getBoundingClientRect().height) }
  })
  check('arriba del main, con su línea y sin «Ver» (el enlace no lleva ancla)', f && f.arriba && f.lineas.join('|') === 'Ya puedes guardar tus lanzamientos: Te avisamos el día que salen' && f.ver === 0, JSON.stringify(f))
  check('  …y lo del foro y de torneos no sale (ya lo marcan en su sitio)', f && f.lineas.length === 1)
  if (CAPS) await page.screenshot({ path: `${CAPS}/1510-otra-pagina.png` })
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await browser.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
