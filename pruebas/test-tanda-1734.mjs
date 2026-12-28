// 1734: en el foro, avisar al anunciar una venta de fuera, y cerrar un tema con su motivo (web, móvil y app).
// La base, contra PostgreSQL (5433); la web, con el doble; la app, si hay una exportada (PD_APP), aparte con webcap.mjs.
import fs from 'node:fs'; import { spawnSync } from 'node:child_process'
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', BASE = process.env.PD_BASE || 'http://localhost:8892', FOTOS = process.env.FOTOS
let mal = 0; const ok = (q, s, x = '') => { console.log(`${s ? '  ✅' : '  ❌'} ${q}${s ? '' : ' · ' + String(x).slice(0, 300)}`); if (!s) mal++ }
const C = await import(RAIZ + '/js/foro-cierre.js')
ok('avisa con las páginas de venta', ['Vendo en Wallapop', 'mi VINTED: x', 'todocolección', 'lo tengo en eBay', '<p>es.wallapop.com/item/1</p>'].every(C.hablaDeVenderFuera))
ok('y no con lo demás', !['Vendo mi Charizard', 'ebayano', 'un paseo', '', null].some(C.hablaDeVenderFuera))
ok('un tema cerrado siempre dice algo', C.motivoDe({ cierre: 'venta' }).id === 'venta' && C.motivoDe({}).nota && C.motivoDe({ cierre: 'otro' }).id === null && C.motivoDe(null).nota)
{ // La base sin la columna todavía: se cierra igual.
  const pedidos = [], db = (falla) => ({ from: () => ({ update: (c) => ({ in: (_, ids) => ({ select: async () => { pedidos.push(c); return falla && 'cierre' in c ? { error: { code: falla } } : { data: ids.map((id) => ({ id })) } } }) }) }) })
  const a = await C.cerrarTemas(db('PGRST204'), ['1'], 'spam'), b = await C.cerrarTemas(db(), ['1', '2'], null), d = await C.cerrarTemas(db('42501'), ['1'], 'spam')
  ok('cierra con la base vieja y con la nueva, y un «no» es un «no»', a.data?.length === 1 && b.data?.length === 2 && d.error?.code === '42501' && pedidos.length === 4 && !('cierre' in pedidos[1]), JSON.stringify(pedidos))
}
// La base.
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA'], psql = (bd, sql) => spawnSync('psql', [...PG, '-d', bd], { input: sql, encoding: 'utf8' })
if (psql('postgres', 'select 1').status === 0) {
  psql('postgres', 'drop database if exists t1734;'); psql('postgres', 'create database t1734;')
  const T = '75b00c3a-8532-443a-8e9e-818a5156b52f', M = '5fbcde2c-8939-432a-a819-3b07d132b8d9', Y = '00000000-0000-0000-0000-000000000001'
  const antes = psql('t1734', `create schema auth; create function auth.uid() returns uuid language sql as $f$ select nullif(current_setting('t.yo', true), '')::uuid $f$;
    create function public.is_staff() returns boolean language sql as $f$ select current_setting('t.staff', true) = '1' $f$;
    create table forum_threads (id uuid primary key, board_id uuid, title text, is_pinned boolean not null default false, is_locked boolean not null default false, view_count int default 0);
    create table forum_posts (id uuid primary key, body_html text);
    create function public.forum_solo_staff_modera() returns trigger language plpgsql as $f$ begin return new; end $f$;
    create trigger trg_forum_solo_staff_modera before update on forum_threads for each row execute function forum_solo_staff_modera();
    insert into forum_threads values ('${T}', null, 'Venta', false, true), ('${Y}', null, 'Otro', false, false);
    insert into forum_posts values ('${M}', '<ul><li>Nada de spam.</li><li><strong>Una cuenta por persona.</strong></li></ul>');`)
  ok('la base de antes', antes.status === 0, antes.stderr)
  // Sentencia a sentencia, cada una en su conexión, como el SQL Editor; y dos veces.
  const sql = fs.readFileSync(RAIZ + '/supabase-migration-1734-temas-cerrados.sql', 'utf8').replace(/^--.*$/gm, ''), S = sql.split(/;\s*\n(?=\s*(?:alter|create|update|select '|$))/).map((x) => x.trim()).filter(Boolean)
  let ult, err = ''; for (let k = 0; k < 2; k++) for (const x of S) { ult = psql('t1734', x + ';'); if (ult.status) err += ult.stderr }
  ok('el SQL entra dos veces y dice ok', !err && ult.stdout.trim() === 'ok|venta|t', err || ult.stdout)
  ok('las normas llevan la línea una vez', psql('t1734', `select (length(body_html) - length(replace(body_html, 'Ventas, en Cambios', ''))) / 18, body_html like '%</li></ul>' from forum_posts`).stdout.trim() === '1|t')
  const q = (yo, staff, s) => psql('t1734', `set t.yo = '${yo}'; set t.staff = '${staff}'; ${s}`)
  const v = () => psql('t1734', `select is_locked, cierre from forum_threads where id = '${Y}'`).stdout.trim()
  q(Y, 0, `update forum_threads set is_locked = true, cierre = 'spam' where id = '${Y}'`); ok('quien no es del equipo ni cierra ni pone motivo', v() === 'f|', v())
  q(Y, 1, `update forum_threads set is_locked = true, cierre = 'repetido' where id = '${Y}'`); ok('el equipo cierra con motivo', v() === 't|repetido', v())
  q(Y, 0, `update forum_threads set title = 'x', cierre = null where id = '${Y}'`); ok('y quien lo abrió no lo borra', v() === 't|repetido', v())
  q(Y, 1, `update forum_threads set is_locked = false where id = '${Y}'`); ok('al reabrir se va solo', v() === 'f|', v())
  ok('un motivo inventado no entra', /forum_threads_cierre_valido/.test(q(Y, 1, `update forum_threads set is_locked = true, cierre = 'nada' where id = '${Y}'`).stderr))
  psql('postgres', 'drop database if exists t1734;')
} else ok('hay PostgreSQL en 5433', false)
// La web.
const FOROS = [{ id: 'f1', section_id: 's1', slug: 'general', name: 'General', position: 0, post_policy: 'todos' }]
const TEMAS = [{ id: 't1', board_id: 'f1', author_id: 'user-2', title: 'Vendo Charizard', post_count: 1 }, { id: 't2', board_id: 'f1', author_id: 'user-3', title: 'Lote de cartas', post_count: 1, is_locked: true, cierre: 'venta' }, { id: 't3', board_id: 'f1', author_id: 'user-3', title: 'Cerrado sin más', post_count: 1, is_locked: true }]
const SEM = { __FAKE_SECCIONES__: [{ id: 's1', name: 'Comunidad', position: 0 }], __FAKE_FOROS__: FOROS, __FAKE_TEMAS__: TEMAS, __FAKE_MENSAJES__: TEMAS.map((t) => ({ id: 'm-' + t.id, thread_id: t.id, author_id: t.author_id, body_html: '<p>Está en Wallapop.</p>' })) }
const b = await chromium.launch(); let nf = 0
const abrir = async (ruta, yo, movil) => { const c = await b.newContext(movil ? devices['iPhone 13'] : { viewport: { width: 1280, height: 900 } }), p = await c.newPage(); p.errores = []; p.on('pageerror', (e) => p.errores.push(String(e))); await p.addInitScript((s) => Object.assign(window, s), { ...SEM, __FAKE_SESSION__: yo }); await p.goto(BASE + ruta, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1800); return p }
const foto = async (p, n) => FOTOS && p.screenshot({ path: `${FOTOS}/${n}.png` })
const escrito = (p) => p.evaluate(() => JSON.parse(sessionStorage.getItem('__escrituras__') || '[]').filter((e) => e.tabla === 'forum_threads' && e.tipo === 'update').at(-1)?.filas)
for (const movil of [false, true]) {
  const d = movil ? 'móvil' : 'PC'
  { const p = await abrir('/foro?f=general&nuevo=1', 'user-1', movil); const caja = p.locator('#temaVenta .foro-venta')
    ok(`${d}: sin nada raro no hay aviso`, await caja.count() === 0)
    await p.fill('#temaTitulo', 'Vendo Charizard en Wallapop'); await p.waitForTimeout(200)
    ok(`${d}: al nombrar Wallapop sale, con el camino a Cambios`, await caja.count() === 1 && await caja.locator('a').getAttribute('href') === C.A_CAMBIOS)
    await caja.scrollIntoViewIfNeeded(); await foto(p, 'venta-' + (movil ? 'm' : 'pc'))
    ok(`${d}: y se puede publicar igual, sin salirse de lado`, await p.locator('#btnPublicarTema').isEnabled() && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await p.fill('#temaTitulo', 'Vendo Charizard'); await p.waitForTimeout(200); ok(`${d}: al quitarlo se va`, await caja.count() === 0)
    await p.locator('#temaCuerpo [contenteditable], #temaCuerpo').last().click(); await p.keyboard.type('lo tengo en vinted'); await p.waitForTimeout(500); ok(`${d}: también si va en el texto`, await caja.count() === 1)
    ok(`${d}: sin errores al escribir`, !p.errores.length, p.errores[0]); await p.context().close() }
  { const p = await abrir('/tema/t2', 'user-1', movil); const t = await p.locator('#temaResponder').innerText()
    ok(`${d}: un tema cerrado dice por qué y adónde ir`, /Venta fuera de PokeDoc/.test(t) && /Ir a Cambios/.test(t), t); await p.locator('#temaResponder').scrollIntoViewIfNeeded(); await foto(p, 'cerrado-' + (movil ? 'm' : 'pc')); await p.context().close() }
  { const p = await abrir('/tema/t3', 'user-1', movil); const t = await p.locator('#temaResponder').innerText(); ok(`${d}: y sin motivo, solo que está cerrado`, /^Tema cerrado\s+Ya no se puede responder/.test(t.trim()) && !/Cambios/.test(t), t); await p.context().close() }
  { const p = await abrir('/tema/t1', 'mod-1', movil)
    if (!await p.locator('#btnCerrar').isVisible()) await p.locator('#temaMasBtn').click()
    await p.locator('#btnCerrar').click(); await p.waitForTimeout(300); const op = await p.locator('.foro-elegir[open] [data-motivo]').allInnerTexts()
    ok(`${d}: al cerrar pregunta por qué`, op.length === 5 && /Venta/.test(op[0]), op.join()); await foto(p, 'motivo-' + (movil ? 'm' : 'pc'))
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); ok(`${d}: y si te echas atrás no se cierra`, !await escrito(p))
    if (!await p.locator('#btnCerrar').isVisible()) await p.locator('#temaMasBtn').click()
    await p.locator('#btnCerrar').click(); await p.locator('.foro-elegir[open] [data-motivo="1"]').click(); await p.waitForTimeout(1200); const w = await escrito(p)
    ok(`${d}: con motivo, se cierra ese tema`, w?.length === 1 && w[0].id === 't1' && w[0].is_locked === true && w[0].cierre === 'spam', JSON.stringify(w)); ok(`${d}: sin errores al cerrar`, !p.errores.length, p.errores[0]); await p.context().close() }
}
{ const p = await abrir('/foro?f=general', 'mod-1'); await p.locator('.foro-tema-fila', { hasText: 'Vendo Charizard' }).locator('[data-mod-menu]').click(); await p.locator('[data-uno="cerrar"]').click(); await p.locator('.foro-elegir[open] [data-motivo="0"]').click(); await p.waitForTimeout(1200); const w = await escrito(p)
  ok('desde la lista del foro, igual', w?.length === 1 && w[0].cierre === 'venta' && w[0].is_locked, JSON.stringify(w)); await p.context().close() }
{ const p = await abrir('/foro?f=general', 'mod-1'); for (const x of await p.locator('[data-mod-sel]').all()) await x.check(); await p.locator('[data-lote="mas"]').click(); await p.locator('[data-lote="cerrar"]').click(); await p.waitForTimeout(300); ok('y varios a la vez', /¿Por qué los cierras/.test(await p.locator('.foro-elegir[open]').innerText())); await p.locator('.foro-elegir[open] [data-motivo="4"]').click(); await p.waitForTimeout(1200); const w = await escrito(p); ok('con «sin decir por qué» no lleva motivo', w?.length === 3 && w.every((x) => x.is_locked && x.cierre == null), JSON.stringify(w)); await p.context().close() }
await b.close(); console.log(mal ? `❌ ${mal} mal` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
