// Tanda 1742 — «Para ti» en Inicio: qué tarjetas elige la base, contra PostgreSQL.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const base = readFileSync(new URL('./test-tanda-1693.mjs', import.meta.url), 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 900) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q'], BD = 'prueba1742'
const q = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }); return r.status ? `ERROR ${r.stderr}` : r.stdout.trim() }
const f = (sql) => { const r = spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql }); if (r.status) console.log('   !', r.stderr.slice(0, 500)); return r }
const sentencias = new Function(`${base.match(/function sentencias\(texto\) \{[\s\S]*?\n\}/)[0]}; return sentencias`)()
if (q('select 1', 'postgres') !== '1') { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(base.match(/^f\(`(create extension[\s\S]*?)`\)$/m)[1])
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(readFileSync(`${RAIZ}/supabase-migration-1742-para-ti.sql`, 'utf8'))) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('la migración entra dos veces, sentencia a sentencia', !mal, mal)
const def = q(`select pg_get_functiondef('public.portada_hoy()'::regprocedure)`)
check('portada_hoy la lleva UNA vez, y las guías a medias sin las ya leídas', def.split('para_ti_de').length === 2 && /started_at is not null and read_at is null/.test(def))
check('nadie de fuera puede pedir las de otra persona', q(`select bool_or(has_function_privilege(r, p, 'execute')) from unnest(array['anon','authenticated']) r, unnest(array['para_ti_de(uuid,timestamptz)','para_ti_cruces(uuid)','para_ti_carta(text,text)']) p`) === 'f')

const T = '2027-01-13T17:07:00Z', id = (n) => `00000000-0000-0000-0000-0000000000${n}`
const ANE = id('a1'), BEA = id('b2'), CIRO = id('c3')
f(`set session_replication_role = replica;
insert into auth.users (id, email) values ('${ANE}', 'a@x'), ('${BEA}', 'b@x'), ('${CIRO}', 'c@x') on conflict do nothing;
insert into user_profiles (id, username, last_active_date) values ('${ANE}', 'ane', '2027-01-13'), ('${BEA}', 'bea', '2027-01-11'), ('${CIRO}', 'ciro', '2027-01-11') on conflict (id) do update set username = excluded.username, last_active_date = excluded.last_active_date;
insert into tcg_sets (id, name, market, card_count_official) values ('s1', '151', 'WEST', 30);
insert into tcg_cards (id, set_id, local_id, name, market, image_path, category) select 's1-' || g, 's1', lpad(g::text, 3, '0'), 'Carta ' || g, 'WEST', 'sv/s1/' || g, case when g = 9 then 'Trainer' else 'Pokemon' end from generate_series(1, 35) g;
insert into categories (id, slug, name) values ('${id('01')}', 'conceptos', 'Primeros pasos'), ('${id('02')}', 'play_pokemon', 'Mazos'), ('${id('03')}', 'history', 'Historia');
insert into guides (id, slug, title, category_id, blocks, estimated_mins, level, published_at, kind) values
 ('${id('11')}', 'empezar', 'Empezar', '${id('01')}', '[{},{},{},{}]', 8, 'beginner', '2026-01-01', 'guide'),
 ('${id('12')}', 'mazo-uno', 'Mazo uno', '${id('02')}', '[{},{}]', 5, 'beginner', '2026-01-02', 'guide'),
 ('${id('13')}', 'historia', 'Historia', '${id('03')}', '[{},{}]', 5, 'beginner', '2026-01-03', 'guide'),
 ('${id('14')}', 'noticia', 'Noticia', '${id('03')}', '[]', 5, 'beginner', '2026-01-03', 'news'),
 ('${id('15')}', 'sin-salir', 'Sin salir', '${id('03')}', '[]', 5, 'beginner', '2027-06-01', 'guide');`)
const R = (sql) => f(`set session_replication_role = replica; ${sql}`)
const para = (u = ANE, t = T) => { const x = q(`select para_ti_de('${u}', '${t}')`); try { return JSON.parse(x) } catch { return [{ tipo: x }] } }
const tipos = (L = para()) => L.map((x) => x.tipo).join()
const limpia = () => R('delete from user_collection; delete from user_wants; delete from tcg_card_history; delete from tcg_card_prices; delete from trade_offers; delete from trade_offer_items; delete from trade_offer_direcciones; delete from trade_offer_cobros; delete from user_progress; delete from user_decks; delete from tournament_registrations; delete from user_blocks')
const lee = (g, x = {}) => R(`insert into user_progress (user_id, guide_id, status, current_block, started_at, read_at) values ('${ANE}', '${id(g)}', '${x.status || 'in_progress'}', ${x.voy || 0}, '${x.desde || '2027-01-10'}', ${x.leida ? `'2027-01-11'` : 'null'})`)
const tiene = (u, c, x = {}) => R(`insert into user_collection (user_id, card_id, market, idioma, variante, cambio, gradeo) values ('${u}', '${c}', 'WEST', 'es', 'normal', ${x.cambio || 0}, ${x.gradeo ? `'${x.gradeo}'` : 'null'})`)
const quiere = (u, c) => R(`insert into user_wants (user_id, card_id) values ('${u}', '${c}')`)

console.log('── Leer ──')
let L = para()
check('recién llegado: una guía de primeros pasos y nada más', tipos(L) === 'lee' && L[0].link === '/guia/empezar' && L[0].texto === '8 min de lectura', L)
lee('11', { voy: 2 }); L = para()
check('a medias: lo primero, con lo que le queda', tipos(L) === 'sigue,lee' && L[0].texto === 'Te quedan 4 minutos' && L[0].pct === 50, L)
R(`update user_progress set read_at = '2027-01-11'`); check('LO DE PINGU: leída y sin el curso acabado, no sale', !/sigue/.test(tipos()), para())
R(`update user_progress set read_at = null, started_at = '2026-08-01'`); check('ni la que dejaste hace medio año', !/sigue/.test(tipos())); limpia()
lee('11', { leida: true }); lee('12', { leida: true }); lee('13', { leida: true }); L = para()
check('todas leídas: te invita a escribir', tipos(L) === 'escribe' && L[0].ceja === '3 de 3 guías leídas' && L[0].dex === 235, L)
R(`update user_progress set read_at = null where guide_id = '${id('13')}'`); check('con una a medias no dice que las has leído todas', tipos() === 'sigue', tipos()); limpia()
tiene(ANE, 's1-1'); check('quien colecciona: de su tema', para().at(-1).link === '/guia/historia', para())
limpia(); R(`insert into user_decks (id, user_id, name, cards, updated_at) values ('${id('d1')}', '${ANE}', 'Dragapult', '[{"id":"s1-9","n":4},{"id":"s1-2","n":48}]', '2027-01-12')`); L = para()
check('quien juega: su mazo a medias y una guía de mazos', tipos(L) === 'mazo,lee' && L[0].texto === '52 de 60 cartas' && L[0].pct === 87 && L[0].cartas[0].id === 's1-2' && L[1].link === '/guia/mazo-uno', L)
R(`update user_decks set cards = '[{"id":"s1-2","n":60}]'`); check('con 60, no está a medias', tipos() === 'lee'); limpia()

console.log('── Te toca a ti ──')
const trato = (x) => R(`delete from trade_offers; delete from trade_offer_items; insert into trade_offers (id, de, para, estado, dinero, dinero_paga, envio, envio_tipo, updated_at, dinero_como) values ('${id('e1')}', '${x.de}', '${x.para}', '${x.estado || 'enviada'}', ${x.dinero || 0}, ${x.paga ? `'${x.paga}'` : 'null'}, ${x.envio ? `'${x.envio}'` : 'null'}, ${x.envio ? `'normal'` : 'null'}, '2027-01-12', ${x.dinero ? `'bizum'` : 'null'}); ${(x.items || []).map(([u, c]) => `insert into trade_offer_items (oferta, quien, card_id) values ('${id('e1')}', '${u}', '${c}');`).join('')}`)
trato({ de: BEA, para: ANE, items: [[BEA, 's1-3'], [ANE, 's1-4'], [ANE, 's1-5']] }); L = para()
check('una propuesta sin contestar, la primera', L[0].titulo === '@bea te propone un cambio' && L[0].texto === '1 suya por 2 tuyas' && L[0].cartas[0].id === 's1-3' && L[0].link === `/mi-coleccion?ver=cambios#oferta-${id('e1')}`, L)
check('a quien la mandó, no', !/trato/.test(tipos(para(BEA))))
trato({ de: BEA, para: ANE, dinero: 12.5, paga: 'para', items: [[BEA, 's1-3']] }); L = para(); check('una venta se dice como venta', L[0].titulo === '@bea te propone una venta' && L[0].texto === 'Por 12,50 €', L)
trato({ de: BEA, para: ANE, dinero: 40, paga: 'de', items: [[ANE, 's1-3']] }); L = para(); check('y si te compra, también', L[0].titulo === '@bea te quiere comprar' && L[0].texto === 'Por 40 €' && L[0].cartas.length === 0, L)
trato({ de: BEA, para: ANE, estado: 'aceptada', envio: 'correo', items: [[BEA, 's1-3'], [ANE, 's1-4']] }); check('por correo y sin tu dirección', para()[0].titulo === 'Pon tu dirección para @bea', para())
R(`insert into trade_offer_direcciones (oferta, quien, nombre, calle, cp, ciudad, provincia) values ('${id('e1')}', '${ANE}', 'Ane Ruiz', 'Calle Mayor 1', '28001', 'Madrid', 'Madrid')`); check('sin la suya, a esperar', !/trato/.test(tipos()), para())
R(`insert into trade_offer_direcciones (oferta, quien, nombre, calle, cp, ciudad, provincia) values ('${id('e1')}', '${BEA}', 'Ane Ruiz', 'Calle Mayor 1', '28001', 'Madrid', 'Madrid')`); check('con las dos, a mandarlo', para()[0].titulo === 'Mándale lo suyo a @bea' && para()[0].cartas[0].id === 's1-4', para())
R(`update trade_offers set enviado_para_at = now()`); check('mandado, ya no', !/trato/.test(tipos()))
R(`update trade_offers set enviado_para_at = null, problema_at = now()`); check('en revisión, tampoco', !/trato/.test(tipos()))
R(`update trade_offers set problema_at = null, estado = 'aceptada', envio = 'mano', envio_tipo = 'mano'`); check('en mano no hay nada que mandar', !/trato/.test(tipos())); limpia()
trato({ de: BEA, para: ANE, estado: 'aceptada', envio: 'correo', dinero: 30, paga: 'de', items: [[ANE, 's1-4']] }); R(`insert into trade_offer_direcciones (oferta, quien, nombre, calle, cp, ciudad, provincia) values ('${id('e1')}', '${BEA}', 'Ane Ruiz', 'Calle Mayor 1', '28001', 'Madrid', 'Madrid')`)
check('vendes por correo: hasta que tengas el dinero no te dice que lo mandes', !/trato/.test(tipos()), para())
R(`update trade_offers set recibido_para_at = now()`); check('y con el dinero, sí', para()[0].titulo === 'Mándale lo suyo a @bea', para())
check('quien te compra ve que te tiene que pagar cuando hay dónde', (() => { R(`update trade_offers set recibido_para_at = null; insert into trade_offer_cobros (oferta, quien, como, dato) values ('${id('e1')}', '${ANE}', 'bizum', '600')`); const x = para(BEA)[0]; return x.titulo === 'Págale a @ane' && x.texto === 'Mira cuánto y cómo' })(), para(BEA))
R(`insert into user_blocks (user_id, bloqueado) values ('${ANE}', '${BEA}')`); check('con alguien bloqueado, nada', !/trato/.test(tipos(para(BEA)))); limpia()
R(`insert into tournaments (id, slug, name, admin_id, status, start_at, swiss_rounds, pairing_seed) values ('${id('f1')}', 'copa', 'Copa', '${CIRO}', 'in_progress', '2027-01-13T16:00Z', 3, 'x'); insert into rounds (id, tournament_id, round_number, phase, status, started_at) values ('${id('f2')}', '${id('f1')}', 2, 'swiss', 'active', '2027-01-13T17:00Z'); insert into tournament_matches (round_id, table_number, player_a_id, player_b_id, status) values ('${id('f2')}', 4, '${BEA}', '${ANE}', 'active')`); L = para()
check('tu mesa, con la ronda en marcha', L[0].tipo === 'mesa' && L[0].ceja === 'Ronda 2, mesa 4' && L[0].titulo === 'Juegas contra @bea' && L[0].link === '/torneo/copa/mesa', L)
R(`update rounds set status = 'finished'`); check('acabada la ronda, no', !/mesa/.test(tipos()))

console.log('── Tus cartas ──')
quiere(ANE, 's1-2'); tiene(BEA, 's1-2', { cambio: 1 }); check('que alguien dé una que buscas no es un cambio redondo', !/redondo/.test(tipos()))
tiene(ANE, 's1-7', { cambio: 1 }); quiere(BEA, 's1-7'); L = para(); check('cambio redondo', L[0].titulo === 'Con @bea' && L[0].cartas.map((c) => c.id).join() === 's1-2,s1-7', L)
let C = JSON.parse(q(`select para_ti_cruces('${ANE}')`)); check('tus cruces: cuántas personas, una carta y que no juegas', C.personas === 1 && C.juega === false && C.cartas[0].id === 's1-2', C)
limpia(); for (let i = 1; i <= 27; i++) tiene(ANE, `s1-${i}`); tiene(CIRO, 's1-30', { cambio: 1 }); L = para()
check('te faltan 3', L[0].ceja === 'Te faltan 3' && L[0].titulo === 'Acaba 151' && L[0].texto === 'Una persona da alguna' && L[0].pct === 90, L); limpia()
const precio = (c, fn) => R(`delete from tcg_card_history where card_id = '${c}'; delete from tcg_card_prices where card_id = '${c}'; insert into tcg_card_prices (card_id, cm_low_es) values ('${c}', 200); insert into tcg_card_history (card_id, dia, cm_low_es, cm_low_en) values ${Array.from({ length: 36 }, (_, d) => { const [es, en] = fn(d); return `('${c}', date '2027-01-13' - ${d}, ${es}, ${en})` }).join()}`)
tiene(ANE, 's1-1'); precio('s1-1', (d) => (d < 4 ? [229, 230] : [190, 195])); L = para(); check('sube una tuya', L[0].titulo === 'Tu Carta 1, 39 € más', L)
quiere(ANE, 's1-2'); precio('s1-2', (d) => (d < 4 ? [1140, 1200] : [1500, 1500])); L = para(); check('baja una que quieres, antes que la que sube', tipos(L) === 'baja,sube,lee' && L[0].titulo === 'Carta 2, 360 € menos' && L[0].texto === 'Está en 1.140 €', L)
R(`update tcg_card_history set cm_low_es = 'NaN' where card_id = 's1-1'`); check('un dato raro no tumba Inicio', Array.isArray(para()))
console.log('── Con una colección grande ──'); limpia()
R(`insert into tcg_sets (id, name, market, card_count_official) select 'g' || s, 'Set ' || s, 'WEST', 200 from generate_series(1, 60) s;
insert into tcg_cards (id, set_id, local_id, name, market) select 'g' || s || '-' || n, 'g' || s, n::text, 'C', 'WEST' from generate_series(1, 60) s, generate_series(1, 200) n;
insert into tcg_card_prices (card_id, cm_low_es) select id, 12 from tcg_cards where set_id like 'g%';
insert into tcg_card_history (card_id, dia, cm_low_es, cm_low_en) select id, date '2027-01-13' - d, 12, 12 from tcg_cards, generate_series(0, 40) d where set_id like 'g%';
insert into user_collection (user_id, card_id, market, idioma, variante, cambio) select '${ANE}', id, 'WEST', 'es', 'normal', (random() < .2)::int from tcg_cards where set_id like 'g%' and random() < .5;
insert into user_collection (user_id, card_id, market, idioma, variante, cambio) select '${BEA}', id, 'WEST', 'es', 'normal', (random() < .2)::int from tcg_cards where set_id like 'g%' and random() < .5;
insert into user_wants (user_id, card_id) select u, id from tcg_cards, unnest(array['${ANE}', '${BEA}', '${CIRO}']::uuid[]) u where set_id like 'g%' and random() < .06; analyze;`)
const ms = Number(q(`explain (analyze, format json) select para_ti_de('${ANE}', '${T}'), para_ti_cruces('${ANE}')`).match(/"Execution Time": ([\d.]+)/)[1])
console.log(`  6.000 cartas y 700 buscadas: ${Math.round(ms)} ms`); check('en menos de 250 ms', ms < 250, String(ms))
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
