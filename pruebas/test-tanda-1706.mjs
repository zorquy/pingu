// Tanda 1706 — Seis avisos con algo tuyo, como mucho uno al día. La base contra PostgreSQL y las dos funciones de Netlify con dobles.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const base = readFileSync(new URL('./test-tanda-1693.mjs', import.meta.url), 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q'], BD = 'prueba1706'
const q = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }); return r.status ? `ERROR ${r.stderr}` : r.stdout.trim() }
const f = (sql) => { const r = spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql }); if (r.status) console.log('   !', r.stderr.slice(0, 400)); return r }
const sentencias = new Function(`${base.match(/function sentencias\(texto\) \{[\s\S]*?\n\}/)[0]}; return sentencias`)()
if (q('select 1', 'postgres') !== '1') { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(base.match(/^f\(`(create extension[\s\S]*?)`\)$/m)[1])
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
let mal = ''
for (const m of ['1705-avisos-en-la-base', '1706-avisos-para-volver']) for (let vez = 0; vez < 2; vez++) for (const s of sentencias(readFileSync(`${RAIZ}/supabase-migration-${m}.sql`, 'utf8'))) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('la migración entra dos veces, sentencia a sentencia', !mal, mal)
// Miércoles 13 de enero de 2027 a las 18:07 en España (17:07 UTC); el domingo es el 17.
const MIE = '2027-01-13T17:07:00Z', DOM = '2027-01-17T17:07:00Z', id = (n) => `00000000-0000-0000-0000-0000000000${n}`
const ANE = id('a1'), BEA = id('b2'), CIRO = id('c3'), DANI = id('d4')
f(`insert into auth.users (id, email) values ('${ANE}', 'a@x'), ('${BEA}', 'b@x'), ('${CIRO}', 'c@x'), ('${DANI}', 'd@x') on conflict do nothing; set session_replication_role = replica;
insert into user_profiles (id, username, last_active_date) values ('${ANE}', 'ane', '2027-01-11'), ('${BEA}', 'bea', '2027-01-11'), ('${CIRO}', 'ciro', '2026-11-01'), ('${DANI}', 'dani', '2027-01-11') on conflict (id) do update set username = excluded.username, last_active_date = excluded.last_active_date;
insert into tcg_sets (id, name, market, card_count_official) values ('s1', '151', 'WEST', 30);
insert into tcg_cards (id, set_id, local_id, name, market) select 's1-' || g, 's1', lpad(g::text, 3, '0'), 'Carta ' || g, 'WEST' from generate_series(1, 35) g;`)
const R = (sql) => f(`set session_replication_role = replica; ${sql}`)
const para = (u, t = MIE) => q(`select tipo || '|' || titulo || '|' || texto || '|' || link from aviso_para_volver('${u}', '${t}')`)
const tiene = (u, c, x = {}) => R(`insert into user_collection (user_id, card_id, market, idioma, variante, cambio, gradeo) values ('${u}', '${c}', 'WEST', '${x.idioma || 'es'}', 'normal', ${x.cambio || 0}, ${x.gradeo ? `'${x.gradeo}'` : 'null'})`)
const quiere = (u, c, idioma = null) => R(`insert into user_wants (user_id, card_id, idioma) values ('${u}', '${c}', ${idioma ? `'${idioma}'` : 'null'})`)
// precios: por día desde hoy hacia atrás.
const precio = (c, fn) => R(`delete from tcg_card_history where card_id = '${c}'; delete from tcg_card_prices where card_id = '${c}'; insert into tcg_card_prices (card_id, cm_low_es) values ('${c}', 200);
insert into tcg_card_history (card_id, dia, cm_low_es, cm_low_en) values ${Array.from({ length: 36 }, (_, d) => { const [es, en] = fn(d); return `('${c}', date '2027-01-13' - ${d}, ${es ?? 'null'}, ${en ?? 'null'})` }).join()}`)
const limpia = () => R('delete from user_collection; delete from user_wants; delete from tcg_card_history; delete from tcg_card_prices; delete from avisos_volver; delete from retos_resultados; delete from user_notifications; delete from trade_offers; delete from user_blocks')

check('sin nada tuyo, nada', para(ANE) === '')
console.log('── Precios ──')
tiene(ANE, 's1-1')
precio('s1-1', (d) => (d < 4 ? [229, 230] : [190, 195])); check('sube una tuya', para(ANE) === 'carta_sube|Tu Carta 1 ha subido 39 €|Ahora está en 229 € en español.|/carta?id=s1-1', para(ANE))
precio('s1-1', (d) => (d < 4 ? [999.95, 195] : [35, 195])); check('una copia suelta que salta sola no es una subida', para(ANE) === '', para(ANE))
precio('s1-1', (d) => (d < 4 ? [999, 300] : [35, 195])); check('ni un salto imposible, aunque otro idioma suba', para(ANE) === '')
precio('s1-1', (d) => (d === 0 ? [260, 260] : [190, 195])); check('ni un solo día', para(ANE) === '')
precio('s1-1', (d) => (d < 4 ? [12, 12] : [8, 8])); check('ni cuatro euros', para(ANE) === '')
precio('s1-1', (d) => (d < 4 ? [229, 230] : [190, 195])); R(`update user_collection set idioma = 'it'`); check('con la copia en italiano no dice el precio en español', para(ANE) === '')
R(`update user_collection set idioma = 'es', gradeo = 'PSA 9'`); check('ni con una gradeada', para(ANE) === ''); limpia()
quiere(ANE, 's1-2', 'es'); precio('s1-2', (d) => (d < 4 ? [1140, 1200] : [1500, 1500])); check('baja una que quieres', para(ANE) === 'carta_baja|Baja una que quieres: Carta 2|Está en 1.140 €, 360 € menos que hace un mes.|/carta?id=s1-2', para(ANE))
R(`insert into avisos_volver values ('${ANE}', '2027-01-01', 'carta_baja', 's1-2')`); check('la misma, no antes de un mes', para(ANE) === ''); R('delete from avisos_volver')
R(`update user_profiles set notification_prefs_disabled = '{carta_baja}' where id = '${ANE}'`); check('ni si lo tiene apagado', para(ANE) === ''); R(`update user_profiles set notification_prefs_disabled = '{}'`); limpia()

console.log('── Cambio redondo ──')
quiere(ANE, 's1-3'); tiene(BEA, 's1-3', { cambio: 1 }); check('solo una mitad no es redondo', para(ANE) === '')
tiene(ANE, 's1-4', { cambio: 1 }); quiere(BEA, 's1-4', 'es')
check('las dos, sí, y lleva a su cruce', para(ANE) === `trade_redondo|Cambio redondo con @bea|Da Carta 3, que buscas, y busca Carta 4, que das.|/mi-coleccion?ver=cambios#cruce-${BEA}`, para(ANE))
check('y a la otra persona, el suyo', /Cambio redondo con @ane\|Da Carta 4, que buscas, y busca Carta 3/.test(para(BEA)), para(BEA))
R(`update user_wants set idioma = 'en' where user_id = '${BEA}'`); check('si la busca en otro idioma, no', para(ANE) === ''); R('update user_wants set idioma = null')
R(`insert into user_blocks (user_id, bloqueado) values ('${BEA}', '${ANE}')`); check('con un bloqueo, no', para(ANE) === ''); R('delete from user_blocks')
R(`insert into trade_offers (de, para, created_at) values ('${ANE}', '${BEA}', '2027-01-05')`); check('si ya habéis hablado de un trato, no', para(ANE) === ''); limpia()

console.log('── Te faltan pocas ──')
for (let i = 1; i <= 27; i++) tiene(ANE, `s1-${i}`); tiene(ANE, 's1-33')
check('27 de 30 sin contar la secreta', para(ANE) === 'set_casi|Te faltan 3 para acabar 151|Ya tienes 27 de 30.|/cartas?set=s1', para(ANE))
tiene(BEA, 's1-28', { cambio: 1 }); tiene(BEA, 's1-29', { cambio: 1 }); tiene(DANI, 's1-34', { cambio: 1 }); check('y quién da alguna', /Una persona da alguna de ellas/.test(para(ANE)), para(ANE))
for (let i = 28; i <= 30; i++) tiene(ANE, `s1-${i}`); check('entera, ya no', para(ANE) === ''); limpia()

console.log('── Retos, racha y liga ──')
const jugo = (u, dia, xp = 10, hora = '10:00') => R(`insert into retos_resultados (user_id, juego, day, xp, created_at) values ('${u}', 'carta', '${dia}', ${xp}, '${dia} ${hora}+00') on conflict do nothing`)
check('a quien no juega no se le habla de retos', para(ANE) === ''); jugo(ANE, '2027-01-09')
check('a quien juega, sí', /^reto_dia\|.+\|Los seis retos de hoy ya están/.test(para(ANE)), para(ANE)); jugo(ANE, '2027-01-13'); check('si hoy ya ha jugado, no', para(ANE) === '')
R(`delete from retos_resultados where day = '2027-01-13'; update user_profiles set current_streak = 5, last_active_date = '2027-01-12' where id = '${ANE}'`); check('la racha va delante', para(ANE).startsWith('reto_dia|Llevas 5 días seguidos|'), para(ANE))
R('delete from retos_resultados'); jugo(ANE, '2027-01-13', 50); jugo(BEA, '2027-01-14', 80); check('la liga, el domingo: puesto y lo que falta', para(ANE, DOM) === 'liga_cierra|La liga cierra esta noche|Vas 2.º. Te faltan 31 XP para subir al 1.º.|/retos', para(ANE, DOM))
check('y al primero, que aguante', /Vas primero/.test(para(BEA, DOM))); check('un miércoles no hay liga', !/liga/.test(para(ANE)))

console.log('── La pasada ──')
limpia(); R(`update user_profiles set current_streak = 0, last_active_date = '2027-01-11'; update user_profiles set last_active_date = '2026-11-01' where id = '${CIRO}'`)
const pasada = (t = MIE) => JSON.parse(q(`select avisos_para_volver('${t}')`)), dados = () => q(`select string_agg(p.username || ':' || n.type, ',' order by p.username, n.type) from user_notifications n join user_profiles p on p.id = n.recipient_id`)
quiere(ANE, 's1-3'); tiene(BEA, 's1-3', { cambio: 1 }); tiene(ANE, 's1-4', { cambio: 1 }); quiere(BEA, 's1-4'); precio('s1-3', (d) => (d < 4 ? [100, 100] : [150, 150]))
let r = pasada('2027-01-13T08:07:00Z'); check('a las nueve no', r.mirados === 0)
r = pasada('2027-01-13T13:07:00Z'); check('a las dos, tampoco a quien no se le conoce la hora', r.mirados === 0, r)
r = pasada(); check('a las seis: tres mirados (el que lleva meses sin venir, no) y dos avisos', r.mirados === 3 && r.avisados === 2 && dados() === 'ane:trade_redondo,bea:trade_redondo', [r, dados()])
r = pasada('2027-01-13T18:07:00Z'); check('una hora después, a nadie más: uno al día', r.mirados === 0 && dados() === 'ane:trade_redondo,bea:trade_redondo', [r, dados()])
r = pasada('2027-01-14T17:07:00Z'); check('al día siguiente, otro motivo', dados() === 'ane:carta_baja,ane:trade_redondo,bea:trade_redondo', dados())
for (const [d, h] of [['2027-01-10', '19:30'], ['2027-01-11', '19:40'], ['2027-01-12', '19:50']]) jugo(DANI, d, 1, h)
r = pasada('2027-01-15T17:07:00Z'); check('a quien juega a las ocho y pico no se le avisa a las seis', !/dani/.test(dados()), dados()); r = pasada('2027-01-15T19:07:00Z'); check('sino a las ocho', /dani:reto_dia/.test(dados()), dados())
R(`delete from avisos_volver; delete from user_notifications; update user_profiles set last_active_date = '2027-01-02' where id = '${ANE}'; insert into avisos_volver select '${ANE}', date '2027-01-07' + g, 'reto_dia', null from generate_series(0, 4) g`)
pasada(); check('cinco sin que haya entrado: hoy no', !/ane/.test(dados() || ''), dados()); pasada('2027-01-18T17:07:00Z'); check('y a la semana, uno', /ane:/.test(dados()), dados())
R(`delete from user_notifications; insert into user_notifications (recipient_id, type, title, created_at) values ('${ANE}', 'reto_dia', 'viejo', '2027-01-12T17:00:00Z'), ('${ANE}', 'carta_sube', 'viejo', '2027-01-12T17:00:00Z')`); pasada('2027-01-13T20:07:00Z'); check('los retos de ayer se quitan solos; lo demás se queda', q(`select string_agg(type, ',') from user_notifications where title = 'viejo'`) === 'carta_sube')
R(`delete from avisos_volver; update user_profiles set current_streak = 9; insert into push_subscriptions values ('e1', '${ANE}', 'a', 'b'), ('e2', '${BEA}', 'a', 'b'); insert into avisos_volver values ('${ANE}', (now() at time zone 'Europe/Madrid')::date, 'carta_sube', 'x'), ('${BEA}', (now() at time zone 'Europe/Madrid')::date, 'nada', null)`)
check('la racha de la tarde: a quien no ha tenido otro y tiene dónde recibirla, una vez', q(`select racha_reservar(array['${ANE}', '${BEA}', '${DANI}']::uuid[])`) === BEA && q(`select racha_reservar(array['${BEA}']::uuid[])`) === '')
for (const rol of ['anon', 'authenticated']) check(`${rol} no lee el libro ni llama a la pasada`, ['select * from avisos_volver', 'select avisos_para_volver()', `select * from aviso_para_volver('${ANE}')`, `select racha_reservar('{}')`].every((x) => /permission denied/.test(q(`grant usage on schema public to ${rol}; set role ${rol}; ${x}`))))
q(`select cuenta_borrar('${ANE}')`); check('al borrar la cuenta se va', q(`select count(*) from avisos_volver where user_id = '${ANE}'`) === '0')
q(`drop database if exists ${BD}`, 'postgres')

console.log('── Las funciones ──')
const { procesar } = await import(`${RAIZ}/netlify/functions/avisos-recordatorio.mjs`)
const correr = async (volver) => { let n = 0, estado; const res = await procesar({ env: { SUPABASE_SERVICE_ROLE_KEY: 'x' }, fetchImpl: async (u, o) => { if (u.includes('scrydex_estado')) { estado = JSON.parse(o.body)[0].valor; return new Response('') } if (u.includes('avisos_para_volver')) { n++; return volver(n) } return new Response('0') } }); return { res, n, estado } }
const J = (x, status = 200) => new Response(JSON.stringify(x), { status })
let c = await correr((n) => J(n < 3 ? { mirados: 100, avisados: 40 } : { mirados: 12, avisados: 1 })); check('sigue mientras queden y suma', c.n === 3 && c.estado.volver.avisados === 81 && c.estado.volver.mirados === 212, c)
c = await correr(() => J({ code: 'PGRST202', message: 'Could not find' }, 404)); check('sin la migración, los demás avisos siguen y lo dice', c.res.ok && /1706/.test(c.estado.volver), c)
const racha = await import(`${RAIZ}/netlify/functions/racha-push.mjs`), correrRacha = async (reserva) => { const nav = []; await racha.procesar({ env: { SUPABASE_SERVICE_ROLE_KEY: 'x', PUSH_VAPID_PRIVATE: 'y' }, enviar: async (s) => { nav.push(s.endpoint) }, rest: async (ruta) => ruta.startsWith('site_settings') ? [{ value: { clave: 'p' } }] : ruta.startsWith('user_profiles') ? [{ id: 'u1', current_streak: 5 }, { id: 'u2', current_streak: 7 }] : ruta.startsWith('rpc/racha') ? reserva() : ruta.startsWith('push_') ? ['u1', 'u2'].filter((u) => ruta.includes(u)).map((u) => ({ endpoint: u, user_id: u, p256dh: 'a', auth: 'b' })) : [] }); return nav.join() }
check('la racha, solo a los reservados; sin la migración, a todos', await correrRacha(() => ['u2']) === 'u2' && await correrRacha(() => { throw new Error('Supabase 404: PGRST202') }) === 'u1,u2')

console.log('── La web y la app ──')
const P = await import(`${RAIZ}/js/avisos-prefs.js`), N = await import(`${RAIZ}/js/numeros-seccion.js`), nt = readFileSync(`${RAIZ}/js/notifications.js`, 'utf8'), nuevos = ['carta_sube', 'carta_baja', 'trade_redondo', 'set_casi', 'reto_dia', 'liga_cierra']
check('cada uno se apaga en Ajustes', nuevos.every((t) => nt.includes(`  ${t}: '`) && P.SECCIONES_AVISOS.some((s) => s.filas.some((x) => x.tipos.includes(t)))))
check('los de cartas van en Colección y los retos en la campana', nuevos.map(N.seccionDeAviso).join() === 'Colección,Colección,Colección,Colección,,', nuevos.map(N.seccionDeAviso))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
